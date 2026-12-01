import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";

const config = JSON.parse(readFileSync("config/albums.json", "utf8"));
const source = realpathSync(config.photoRoot);
const output = "dist-pages";
mkdirSync(resolve(output, "photos"), { recursive: true });

const albums = config.albums.map(({ title, date, cloth, photos }, albumIndex) => ({
  title,
  date,
  cloth,
  photos: photos.map(({ file, caption, print, openingPage }, photoIndex) => {
    const path = realpathSync(resolve(source, file));
    const fromRoot = relative(source, path);
    if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`)) {
      throw new Error(`Photo is outside photoRoot: ${file}`);
    }

    const jpeg = readFileSync(path);
    if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) {
      throw new Error(`Expected a JPEG photo: ${file}. Run git lfs pull if the photo is a Git LFS pointer.`);
    }
    const url = `photos/${albumIndex + 1}-${photoIndex + 1}.jpg`;
    writeFileSync(resolve(output, url), jpeg);
    return { url, caption, print, openingPage };
  }),
}));

writeFileSync(resolve(output, "trip-albums.json"), JSON.stringify(albums) + "\n");
writeFileSync(resolve(output, ".nojekyll"), "");
const photoCount = albums.reduce((total, album) => total + album.photos.length, 0);
console.log(`Prepared ${photoCount} original JPEGs and the static album manifest in ${output}.`);
