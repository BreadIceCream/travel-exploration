import { BoxGeometry, Group, Mesh, PlaneGeometry, type Texture } from "three";
import { randomGenerator, roundedBox, solid, surface, texture } from "./geometry";
import { linen } from "./materials";

export type Photo = { caption: string; url: string; print?: boolean };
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

export function standingAlbum(album: Album, weave: Texture, thickness: number, height: number, depth: number, cover: HTMLImageElement | null) {
  const book = new Group();
  book.name = `${album.title}相册`;
  const cloth = linen(album.cloth, weave);

  const paper = texture(256, 256, (ctx) => {
    const random = randomGenerator(782);
    ctx.fillStyle = "#cebc9b";
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 3) {
      ctx.fillStyle = random() > 0.35 ? "#ece0be" : "#a69375";
      ctx.fillRect(x, 0, 0.75 + random() * 0.8, 256);
    }
  });
  roundedBox(book, surface("#ffffff", { map: paper, roughness: 0.96 }),
    thickness - 0.009, height - 0.009, depth - 0.014, 0.0022, 0, height / 2, -0.004);
  for (const side of [-1, 1]) {
    roundedBox(book, cloth, 0.0032, height, depth, 0.0019,
      side * (thickness - 0.0032) / 2, height / 2);
  }
  roundedBox(book, cloth, thickness, height, 0.022, 0.006, 0, height / 2, (depth - 0.022) / 2);
  const printedSpine = solid(book, new PlaneGeometry(thickness - 0.005, height - 0.013),
    surface("#ffffff", { map: spineLabel(album, cover), transparent: true, depthWrite: false, roughness: 0.8 }),
    0, height / 2, depth / 2 + 0.00025);
  printedSpine.castShadow = false;
  // Mount the cover print inside a raised linen-and-board window.
  const face = new Group();
  face.position.set(thickness / 2, height * 0.60, -0.011);
  face.rotation.y = Math.PI / 2;
  book.add(face);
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
  return book;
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
    ctx.fillStyle = "#f4e8d1";
    ctx.fillRect(0, 0, mapWidth, mapHeight);
    drawPhoto(ctx, image, 18, 17, mapWidth - 36, mapHeight - 63);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#655044";
    ctx.font = '25px "SimSun", serif';
    ctx.fillText(caption, mapWidth / 2, mapHeight - 23, mapWidth - 20);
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
  const stock = surface("#e6ddcc", { roughness: 0.91 });
  const face = surface("#ffffff", { map, roughness: 0.73 });
  const sheet = new Mesh(geometry, [stock, stock, face, stock, stock, stock]);
  sheet.name = "相纸";
  sheet.position.y = layer * (paperThickness + pressedCurl + 0.00001) + 0.00001;
  sheet.castShadow = sheet.receiveShadow = true;
  print.add(sheet);
  return print;
}
