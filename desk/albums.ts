import {
  BoxGeometry, Color, ExtrudeGeometry, Group, InstancedMesh, Mesh, Object3D,
  PlaneGeometry, QuadraticBezierCurve3, Shape, TubeGeometry, Vector3, type Texture,
} from "three";
import { randomGenerator, roundedBox, solid, surface, texture } from "./geometry";
import { linen } from "./materials";
import { registerTurnFace, turnAlbumPages } from "./album-turn";
import type { Spread } from "./album-spreads";
import { registerAlbumPhoto } from "./album-photo";
import { albumPageInset, albumPrintSize, printMargin, printPaper, printThickness } from "./dimensions";

export type Photo = { caption: string; url: string; print?: boolean; openingPage?: "left" | "right" };
export type Album = { title: string; date: string; cloth: string; photos: Photo[] };

export async function loadImage(url: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

export function drawPhoto(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement | null,
  x: number, y: number, width: number, height: number,
) {
  if (!image) {
    ctx.save();
    ctx.fillStyle = "#c8bca7";
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = "#625348";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "24px 'Microsoft YaHei', sans-serif";
    ctx.fillText("照片待补", x + width / 2, y + height / 2, width - 12);
    ctx.restore();
    return;
  }
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  ctx.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2,
    sourceWidth, sourceHeight, x, y, width, height);
}

function spineLabel(album: Album, cover: HTMLImageElement | null) {
  return texture(192, 768, (ctx) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f3d4a1";
    if (cover) {
      ctx.fillStyle = "#eee1c7";
      ctx.fillRect(31, 72, 130, 98);
      drawPhoto(ctx, cover, 36, 77, 120, 88);
    }
    ctx.fillStyle = "#f3d4a1";
    const chars = [...album.title].slice(0, 7);
    const spacing = Math.min(92, 442 / Math.max(1, chars.length));
    ctx.font = `bold ${Math.min(81, spacing - 7)}px "SimSun", "Microsoft YaHei", serif`;
    chars.forEach((character, i) => ctx.fillText(character, 96, 386 + (i - (chars.length - 1) / 2) * spacing));
    ctx.font = "25px Georgia, serif";
    ctx.fillText(album.date, 96, 667, 154);
    ctx.font = '26px "Microsoft YaHei", sans-serif';
    ctx.fillText("摄影相册", 96, 596, 144);
    for (const y of [44, 622, 721]) ctx.fillRect(30, y, 132, y === 70 ? 3 : 1);
  });
}

function pagePrint(album: Album, index: number, caption: string, pageNumber: number | undefined, pageWidth: number, pageHeight: number,
  captionY: number) {
  const width = 960, height = Math.round(width * pageHeight / pageWidth);
  return texture(width, height, (ctx) => {
    ctx.fillStyle = "#e6d8b9";
    ctx.fillRect(0, 0, width, height);
    const grain = randomGenerator(63 + index);
    ctx.fillStyle = "#9d886225";
    for (let i = 0; i < 4200; i++) ctx.fillRect(grain() * width, grain() * height, 1 + 2 * grain(), 1);
    ctx.fillStyle = "#3e3024";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.font = 'bold 37px "KaiTi", "Microsoft YaHei", serif';
    ctx.fillText(index === 0 ? album.title : album.date, width / 2, height * 0.098, width * 0.82);
    ctx.font = 'bold 32px "KaiTi", "Microsoft YaHei", serif';
    ctx.fillText(caption, width / 2, height * (0.5 - captionY / pageHeight), width * 0.84);
    if (pageNumber !== undefined) {
      ctx.font = '23px Georgia, serif';
      ctx.fillText(String(pageNumber), width * (index === 0 ? 0.085 : 0.915), height * 0.945);
    }
  });
}

function cardstockStack(parent: Group, thickness: number, width: number, height: number, z: number, side: number) {
  const leafCount = 16;
  const step = (thickness / 2 - 0.0068) / leafCount;
  const stack = new InstancedMesh(new BoxGeometry(1, 1, 1), surface("#ffffff", { roughness: 0.97 }), leafCount);
  stack.name = "卡纸与隔页的纸叠";
  stack.castShadow = stack.receiveShadow = true;
  const leaf = new Object3D();
  const colors = ["#d9c8a3", "#e1d2b0", "#cbb990", "#e8d9b8"];
  for (let i = 0; i < leafCount; i++) {
    leaf.position.set(side * (0.0032 + (i + 0.5) * step), height / 2, z);
    leaf.scale.set(step * 0.98, height - 0.011 - 0.00055 * (i % 3), width - 0.00065 * (i % 4));
    leaf.updateMatrix();
    stack.setMatrixAt(i, leaf.matrix);
    stack.setColorAt(i, new Color(colors[i % colors.length]));
  }
  parent.add(stack);
}

function albumLeaf(
  album: Album, index: number, entry: Photo | undefined, image: HTMLImageElement | null,
  width: number, height: number, pageNumber: number | undefined, upload?: (texture: Texture) => void,
) {
  const leaf = new Group();
  const caption = entry?.caption ?? "";
  const ratio = image ? image.naturalWidth / image.naturalHeight : 1.44;
  const { width: printWidth, height: printHeight } = albumPrintSize(ratio, width, height);
  const photoY = height * 0.026;
  function contour(x: number, y: number) {
    const distanceFromGutter = 0.5 + x / width * (index === 0 ? -1 : 1);
    const gutter = 0.0019 * Math.exp(-((distanceFromGutter / 0.14) ** 2));
    const edges = 0.00055 * (0.5 + 0.5 * Math.cos(y * 31)) * Math.abs(2 * x / width) ** 8;
    return gutter + edges;
  }
  const paper = new PlaneGeometry(width, height, 26, 18);
  const vertices = paper.attributes.position;
  for (let i = 0; i < vertices.count; i++) vertices.setZ(i, contour(vertices.getX(i), vertices.getY(i)));
  paper.computeVertexNormals();
  const lettering = pagePrint(album, index, caption, pageNumber, width, height, photoY - printHeight / 2 - 0.009);
  upload?.(lettering);
  const surfacePage = solid(leaf, paper, surface("#ffffff", { map: lettering, roughness: 0.98 }));
  surfacePage.name = index === 0 ? "相册左页" : "相册右页";
  surfacePage.castShadow = false;

  // A tucked glassine separator projects just past the edge of the top leaf.
  const glassine = solid(leaf, new PlaneGeometry(width + 0.003, height - 0.002, 16, 6),
    surface("#eee1c6", { roughness: 0.74, transparent: true, opacity: 0.57, depthWrite: false }),
    0.0008 * (index === 0 ? -1 : 1), 0, -0.0004);
  glassine.name = "半透明保护隔页";
  glassine.castShadow = false;

  const cornerLength = 0.012;
  const triangle = new Shape();
  triangle.moveTo(0, 0);
  triangle.lineTo(-cornerLength, 0);
  triangle.lineTo(0, -cornerLength);
  triangle.closePath();
  const corner = new ExtrudeGeometry(triangle, { depth: 0.00024, bevelEnabled: false });
  const kraft = surface("#816146", { roughness: 0.96 });
  const stock = surface(printPaper, { roughness: 0.83 });
  const nearGutter = printWidth / 2 * (index === 0 ? 1 : -1);
  const mount = new Group();
  mount.name = "冲印相片与固定相角";
  mount.userData.caption = caption;
  mount.position.set(0, photoY, contour(nearGutter, photoY) + 0.00032);
  leaf.add(mount);

  const print = new Group();
  print.name = "可取出的相纸";
  mount.add(print);
  if (image && entry) registerAlbumPhoto(print, entry, printWidth, printHeight);
  const scale = 1536 / Math.max(printWidth, printHeight);
  const tw = Math.round(printWidth * scale), th = Math.round(printHeight * scale);
  const photoMap = texture(tw, th, ctx => {
    ctx.fillStyle = printPaper;
    ctx.fillRect(0, 0, tw, th);
    const mx = tw * printMargin / printWidth, my = th * printMargin / printHeight;
    if (image) ctx.drawImage(image, mx, my, tw - 2 * mx, th - 2 * my);
    else drawPhoto(ctx, null, mx, my, tw - 2 * mx, th - 2 * my);
  });
  upload?.(photoMap);
  // The photograph and its border share the same face so the white stock cannot
  // cut through the picture when their vertices bend during a turn.
  const front = surface("#ffffff", { map: photoMap, roughness: 0.88 });
  const sheet = new Mesh(new BoxGeometry(printWidth, printHeight, printThickness, 14, 8, 1),
    [stock, stock, stock, stock, front, stock]);
  sheet.name = "相片与相纸一体表面";
  sheet.position.z = printThickness / 2;
  sheet.receiveShadow = true;
  print.add(sheet);
  for (const horizontal of [-1, 1]) for (const vertical of [-1, 1]) {
    const tab = solid(mount, corner, kraft, horizontal * (printWidth / 2 + 0.0012),
      vertical * (printHeight / 2 + 0.0012), printThickness + 0.00004);
    tab.scale.set(horizontal, vertical, 1);
  }
  const pagePixels = lettering.image as HTMLCanvasElement;
  const turnFace = texture(pagePixels.width, pagePixels.height, (ctx) => {
    const scaleX = pagePixels.width / width, scaleY = pagePixels.height / height;
    const pw = printWidth * scaleX, ph = printHeight * scaleY;
    const x = (pagePixels.width - pw) / 2;
    const y = pagePixels.height / 2 - photoY * scaleY - ph / 2;
    ctx.drawImage(pagePixels, 0, 0);
    ctx.fillStyle = "#6a503022";
    ctx.fillRect(x + 1, y + 2, pw + 1, ph);
    ctx.drawImage(photoMap.image as CanvasImageSource, x, y, pw, ph);
    ctx.fillStyle = "#816146";
    for (const horizontal of [-1, 1]) for (const vertical of [-1, 1]) {
      const cornerX = x + pw * (1 + horizontal) / 2 + 0.0012 * scaleX * horizontal;
      const cornerY = y + ph * (1 + vertical) / 2 + 0.0012 * scaleY * vertical;
      ctx.beginPath();
      ctx.moveTo(cornerX, cornerY);
      ctx.lineTo(cornerX - horizontal * cornerLength * scaleX, cornerY);
      ctx.lineTo(cornerX, cornerY - vertical * cornerLength * scaleY);
      ctx.fill();
    }
  });
  upload?.(turnFace);
  registerTurnFace(leaf, turnFace);
  return leaf;
}

function assembleWhenIdle<T>(assemble: () => T) {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      try { resolve(assemble()); } catch (error) { reject(error); }
    };
    if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 240 });
    else setTimeout(run, 0);
  });
}

export function standingAlbum(
  album: Album, weave: Texture, thickness: number, height: number, depth: number,
  images: ReadonlyMap<string, HTMLImageElement | null>, spreads: Spread[], upload: (texture: Texture) => void,
) {
  const root = new Group();
  root.name = `${album.title}相册`;
  const book = new Group();
  book.position.y = -height / 2;
  root.add(book);
  const cachedImage = (entry: Photo | undefined) => entry ? images.get(entry.url) ?? null : null;
  const cover = cachedImage(album.photos[0]);
  const cloth = linen(album.cloth, weave);

  const hinge = new Group();
  hinge.name = "相册封面转轴";
  hinge.position.z = depth / 2 - 0.011;
  book.add(hinge);
  const pageHeight = height - albumPageInset.height, pageWidth = depth - albumPageInset.width;
  const pageZ = -0.006;
  cardstockStack(book, thickness, pageWidth, height, pageZ, -1);
  cardstockStack(hinge, thickness, pageWidth, height, pageZ - hinge.position.z, 1);
  const leftSeat = new Group();
  leftSeat.position.set(0.0025, height / 2, pageZ - hinge.position.z);
  leftSeat.rotation.y = -Math.PI / 2;
  hinge.add(leftSeat);
  const rightSeat = new Group();
  rightSeat.position.set(-0.0025, height / 2, pageZ);
  rightSeat.rotation.y = Math.PI / 2;
  book.add(rightSeat);
  const makeLeaf = (entry: Photo | undefined, image: HTMLImageElement | null, side: number, spreadIndex: number,
    uploadTexture?: (texture: Texture) => void) =>
    albumLeaf(album, side, entry, image, pageWidth, pageHeight,
      spreads.length > 1 ? spreadIndex * 2 + side + 1 : undefined, uploadTexture);
  const first = spreads[0];
  const paging = turnAlbumPages(book, [leftSeat, rightSeat], hinge.position.z, pageWidth, pageHeight, spreads.length,
    [makeLeaf(first[0], cachedImage(first[0]), 0, 0),
      makeLeaf(first[1], cachedImage(first[1]), 1, 0)],
    async index => {
      const [left, right] = spreads[index];
      async function loadLeaf(entry: Photo | undefined, side: number) {
        const decoded = entry && !images.has(entry.url) ? await loadImage(entry.url) : cachedImage(entry);
        return assembleWhenIdle(() => makeLeaf(entry, decoded, side, index, upload));
      }
      return Promise.all([loadLeaf(left, 0), loadLeaf(right, 1)]);
    });
  roundedBox(book, cloth, 0.0032, height, depth, 0.0019, -(thickness - 0.0032) / 2, height / 2);
  roundedBox(hinge, cloth, 0.0032, height, depth, 0.0019,
    (thickness - 0.0032) / 2, height / 2, -hinge.position.z);
  const liner = surface("#cdbd9e", { roughness: 0.98, bumpMap: weave, bumpScale: 0.00008 });
  roundedBox(book, liner, 0.00095, height - 0.007, depth - 0.008, 0.0004,
    -thickness / 2 + 0.00345, height / 2);
  roundedBox(hinge, liner, 0.00095, height - 0.007, depth - 0.008, 0.0004,
    thickness / 2 - 0.00345, height / 2, -hinge.position.z);
  const spine = new Group();
  book.add(spine);
  roundedBox(spine, cloth, thickness, height, 0.022, 0.006, 0, height / 2, (depth - 0.022) / 2);
  const printedSpine = solid(spine, new PlaneGeometry(thickness - 0.005, height - 0.013),
    surface("#ffffff", { map: spineLabel(album, cover), transparent: true, depthWrite: false, roughness: 0.8 }),
    0, height / 2, depth / 2 + 0.00025);
  printedSpine.castShadow = false;
  const sewing = surface("#bead89", { roughness: 0.99 });
  const seam = hinge.position.z;
  const endband = surface("#c6ad81", { roughness: 0.93 });
  const endbandThread = surface("#887054", { roughness: 0.95 });
  for (const y of [0.0042, height - 0.0042]) {
    roundedBox(spine, endband, thickness * 0.73, 0.0034, 0.012, 0.0011, -0.001, y, seam - 0.0035);
    for (let i = -4; i <= 4; i++) {
      roundedBox(spine, endbandThread, 0.00072, 0.0036, 0.0095, 0.00031, i * 0.0024 - 0.001, y, seam - 0.0035);
    }
  }
  for (let i = 0; i < 5; i++) {
    const y = height * (0.13 + 0.185 * i);
    const stitch = new QuadraticBezierCurve3(new Vector3(-0.006, y, seam - 0.005),
      new Vector3(-0.002, y + 0.0008, seam), new Vector3(-0.006, y + 0.0015, seam + 0.005));
    solid(book, new TubeGeometry(stitch, 12, 0.00036, 6, false), sewing).castShadow = false;
  }
  // Mount the cover print inside a raised linen-and-board window.
  const face = new Group();
  face.position.set(thickness / 2, height * 0.60, -0.011 - hinge.position.z);
  face.rotation.y = Math.PI / 2;
  hinge.add(face);
  const mat = surface("#d0bd97", { roughness: 0.96 });
  const frameWidth = depth * 0.60, frameHeight = frameWidth * 0.72, rail = 0.004;
  for (const side of [-1,1]) {
    roundedBox(face, mat, frameWidth, rail, 0.0024, 0.0007, 0, side*(frameHeight-rail)/2, 0.0012);
    roundedBox(face, mat, rail, frameHeight-rail*2, 0.0024, 0.0007, side*(frameWidth-rail)/2, 0, 0.0012);
  }
  const inset = texture(540,380,(ctx) => {
    if (cover) drawPhoto(ctx,cover,0,0,540,380);
    else {
      ctx.fillStyle="#cebfa6"; ctx.fillRect(0,0,540,380);
      ctx.fillStyle="#665a4a"; ctx.textAlign="center"; ctx.font='44px "SimSun", serif';
      ctx.fillText(album.title,270,205);
    }
  });
  const photograph = solid(face,new PlaneGeometry(frameWidth-rail*2,frameHeight-rail*2),
    surface("#ffffff",{map:inset,roughness:0.56}),0,0,0.0006);
  photograph.castShadow=false;
  const imprint = texture(512,112,ctx => {
    ctx.textAlign="center"; ctx.fillStyle="#dfc8a2"; ctx.font='bold 48px "SimSun",serif';
    ctx.fillText(album.title,256,53);
    ctx.font="20px Georgia"; ctx.fillText(album.date,256,91);
  });
  solid(face,new PlaneGeometry(0.115,height * 0.12),surface("#fff",{map:imprint,transparent:true,depthWrite:false}),
    0,-frameHeight/2-0.024,0.0006).castShadow=false;
  return {
    book: root,
    height,
    depth,
    thickness,
    paging,
    gallery: {
      title: album.title,
      photos: spreads.flatMap((pages, spread) => pages.flatMap(photo => photo ? [{ ...photo, spread }] : [])),
    },
    hingeOffset: hinge.position.z,
    setOpening(amount: number) {
      hinge.rotation.y = -Math.PI * amount;
      paging.setOpen(amount === 1);
      // The cloth spine yields into the gutter as the covers lie flat.
      spine.scale.x = 1 - 0.70 * amount;
      spine.position.x = -thickness * 0.31 * amount;
    },
  };
}

const paperThickness = 0.00034;
const pressedCurl = 0.00009;

export function loosePrint(image: HTMLImageElement | null, caption: string, layer: number, pressed: boolean) {
  const print = new Group();
  print.name = caption;
  const portrait = image && image.naturalWidth < image.naturalHeight;
  const [width, depth] = portrait ? [0.0889, 0.127] : [0.127, 0.0889];
  const mapWidth = portrait ? 432 : 648;
  const mapHeight = Math.round(mapWidth * depth / width);
  const map = texture(mapWidth, mapHeight, (ctx) => {
    ctx.fillStyle = printPaper;
    ctx.fillRect(0, 0, mapWidth, mapHeight);
    const mx = mapWidth * printMargin / width;
    const my = mapHeight * printMargin / depth;
    const imageWidth = mapWidth - 2 * mx, imageHeight = mapHeight - 2 * my;
    if (image) drawPhoto(ctx, image, mx, my, imageWidth, imageHeight);
    else {
      ctx.fillStyle = "#c8bca7";
      ctx.fillRect(mx, my, imageWidth, imageHeight);
    }
  });
  const geometry = new BoxGeometry(width, paperThickness, depth, 12, 1, 12);
  const vertices = geometry.getAttribute("position");
  for (let index = 0; index < vertices.count; index++) {
    const u = vertices.getX(index) / width + 0.5;
    const v = vertices.getZ(index) / depth + 0.5;
    const curl = (pressed ? pressedCurl : 0.0024) * u ** 4 * v ** 2;
    vertices.setY(index, vertices.getY(index) + paperThickness / 2 + curl);
  }
  geometry.computeVertexNormals();
  const stock = surface(printPaper, { roughness: 0.91 });
  const face = surface("#ffffff", { map, roughness: 0.73 });
  const sheet = new Mesh(geometry, [stock, stock, face, stock, stock, stock]);
  sheet.name = "相纸";
  sheet.position.y = layer * (paperThickness + pressedCurl + 0.00001) + 0.00001;
  sheet.castShadow = sheet.receiveShadow = true;
  print.add(sheet);
  return print;
}
