import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, sep } from "node:path";

function* jpegHeaders(jpeg) {
  if (jpeg.readUInt16BE(0) !== 0xffd8) throw new Error("Expected a JPEG image");
  let offset = 2;
  while (offset < jpeg.length && jpeg[offset] === 0xff) {
    while (jpeg[offset] === 0xff) offset++;
    const marker = jpeg[offset++];
    if (marker === 0xda) return;
    const size = jpeg.readUInt16BE(offset);
    if (size < 2 || offset + size > jpeg.length) break;
    yield { marker, data: jpeg.subarray(offset + 2, offset + size) };
    offset += size;
  }
  throw new Error("Invalid JPEG header");
}

function orientation(jpeg) {
  for (const { marker, data } of jpegHeaders(jpeg)) {
    if (marker !== 0xe1 || data.subarray(0, 6).toString("binary") !== "Exif\0\0") continue;
    const tiff = data.subarray(6);
    const littleEndian = tiff.toString("ascii", 0, 2) === "II";
    const short = littleEndian ? offset => tiff.readUInt16LE(offset) : offset => tiff.readUInt16BE(offset);
    const long = littleEndian ? offset => tiff.readUInt32LE(offset) : offset => tiff.readUInt32BE(offset);
    const table = long(4);
    for (let i = 0, count = short(table); i < count; i++) {
      const entry = table + 2 + 12 * i;
      if (short(entry) === 0x0112) return short(entry + 8);
    }
  }
  return 1;
}

const transforms = new Map([
  [1, []],
  [2, ["-flip", "horizontal"]],
  [3, ["-rotate", "180"]],
  [4, ["-flip", "vertical"]],
  [5, ["-transpose"]],
  [6, ["-rotate", "90"]],
  [7, ["-transverse"]],
  [8, ["-rotate", "270"]],
]);

const config = JSON.parse(readFileSync("config/albums.json", "utf8"));
const source = realpathSync(config.photoRoot);
mkdirSync("dist-pages/photos", { recursive: true });
const scratch = mkdtempSync(resolve(tmpdir(), "travel-pages-"));
const input = resolve(scratch, "input.jpg");
let photoCount = 0;
try {
  const albums = config.albums.map(({ title, date, cloth, photos }, albumIndex) => ({
    title,
    date,
    cloth,
    photos: photos.map(({ file, caption, print, openingPage }, photoIndex) => {
      const path = realpathSync(resolve(source, file));
      if (!path.startsWith(source + sep)) throw new Error(`Photo is outside photoRoot: ${file}`);
      const original = readFileSync(path);
      const transform = transforms.get(orientation(original));
      if (!transform) throw new Error(`Unsupported JPEG orientation: ${file}`);
      // Preserve all image pixels. Abort if a lossless orientation correction would crop an edge.
      const url = `photos/${albumIndex + 1}-${photoIndex + 1}.jpg`;
      const output = `dist-pages/${url}`;
      writeFileSync(input, original);
      try {
        execFileSync("jpegtran", ["-copy", "none", "-perfect", "-optimize", ...transform, "-outfile", output, input]);
      } finally {
        unlinkSync(input);
      }
      const jpeg = readFileSync(output);
      for (const { marker } of jpegHeaders(jpeg)) {
        if (marker === 0xfe || (marker >= 0xe1 && marker <= 0xef && marker !== 0xee)) {
          throw new Error(`Unexpected metadata in public JPEG: ${file}`);
        }
      }
      photoCount++;
      return { url, caption, print, openingPage };
    }),
  }));
  writeFileSync("dist-pages/trip-albums.json", JSON.stringify(albums) + "\n");
  writeFileSync("dist-pages/.nojekyll", "");
} finally {
  rmdirSync(scratch);
}
console.log(`Prepared ${photoCount} lossless JPEGs and the static album manifest in dist-pages.`);
