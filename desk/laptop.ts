import {
  CircleGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, Shape,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { drawPhoto } from "./albums";
import { horizontal, roundedBox, solid, surface, texture } from "./geometry";

function screenTexture(art: HTMLImageElement | null) {
  return texture(1400, 890, (ctx) => {
    const base = ctx.createLinearGradient(180, 0, 1340, 870);
    base.addColorStop(0, "#252b2b");
    base.addColorStop(1, "#111417");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1400, 890);
    ctx.fillStyle = "#161a1d";
    ctx.fillRect(0, 747, 1400, 143);
    ctx.fillStyle = "#424646";
    ctx.fillRect(0, 746, 1400, 2);

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#e8bb81";
    ctx.font = '600 36px "Microsoft YaHei", sans-serif';
    ctx.fillText("正在播放", 82, 92);
    ctx.fillStyle = "#303839";
    ctx.fillRect(75, 144, 424, 424);
    drawPhoto(ctx, art, 82, 151, 410, 410);
    ctx.fillStyle = "#f3e6d2";
    ctx.font = 'bold 63px "Microsoft YaHei", sans-serif';
    ctx.fillText("往西的夜车", 79, 657);

    const lyrics = [
      "车窗尽头还有一点亮",
      "一路的风留在旧衣裳",
      "把地图折回灯光里",
      "明天再说去了哪里",
    ];
    const lineColors = ["#959a98", "#aeb0ac", "#f8deb1", "#aeb0ac"];
    for (const [index, lyric] of lyrics.entries()) {
      ctx.fillStyle = lineColors[index];
      ctx.font = `${index === 2 ? "bold 72" : "53"}px "Microsoft YaHei", sans-serif`;
      ctx.fillText(lyric, 601, 272 + 112 * index);
    }
    ctx.fillStyle = "#efbb77";
    ctx.fillRect(569, 449, 5, 54);

    ctx.font = "28px Arial, sans-serif";
    ctx.fillStyle = "#c5c9c6";
    ctx.fillText("1:42", 81, 812);
    ctx.fillText("3:56", 1276, 812);
    ctx.fillStyle = "#505650";
    ctx.fillRect(155, 790, 1091, 9);
    ctx.fillStyle = "#e9b77a";
    ctx.fillRect(155, 790, 472, 9);
    ctx.beginPath();
    ctx.arc(627, 795, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e6e6dc";
    ctx.fillRect(688, 830, 8, 29);
    ctx.fillRect(704, 830, 8, 29);
    for (const direction of [-1, 1]) {
      const x = 700 + direction * 76;
      ctx.beginPath();
      ctx.moveTo(x - direction * 11, 832);
      ctx.lineTo(x + direction * 9, 844);
      ctx.lineTo(x - direction * 11, 858);
      ctx.fill();
      ctx.fillRect(x + direction * 11 - 2, 831, 4, 27);
    }
  });
}

const keyRows = [
  ["ESC", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "◉"],
  ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "DEL"],
  ["TAB", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"],
  ["CAPS", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "ENTER"],
  ["SHIFT", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "SHIFT"],
  ["fn", "control", "option", "⌘", "", "⌘", "option", "◀", "↕", "▶"],
];

function keyboard(group: Group) {
  const width = 0.274;
  const depth = 0.102;
  const centerZ = -0.038;
  const rows = keyRows.map((row, index) => {
    const units = row.map((key) => key === "" ? 5.3 : key.length > 3 && !key.startsWith("F") ? 1.42 : 1);
    const pitch = width / units.reduce((sum, unit) => sum + unit, 0);
    let x = -width / 2;
    return row.map((label, i) => {
      const cell = pitch * units[i];
      const key = { label, x: x + cell / 2, z: ((index + 0.5) / keyRows.length - 0.5) * depth, width: cell - 0.0026 };
      x += cell;
      return key;
    });
  }).flat();

  roundedBox(group, surface("#242322"), width + 0.005, 0.0012, depth + 0.005, 0.0006, 0, 0.00825, centerZ);
  const keycaps = new InstancedMesh(
    new RoundedBoxGeometry(1, 0.0016, depth / keyRows.length - 0.0032, 2, 0.0011),
    surface("#252727", { roughness: 0.65 }), rows.length,
  );
  const transform = new Object3D();
  for (const [index, key] of rows.entries()) {
    transform.position.set(key.x, 0.0090, centerZ + key.z);
    transform.scale.set(key.width, 1, 1);
    transform.updateMatrix();
    keycaps.setMatrixAt(index, transform.matrix);
  }
  keycaps.receiveShadow = true;
  group.add(keycaps);
  const legends = horizontal(group, new PlaneGeometry(width, depth), surface("#ffffff", {
    map: texture(1296, 520, (ctx) => {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#c9d1cd";
      for (const key of rows) {
        ctx.font = `${key.label.length > 2 ? 18 : 24}px Arial`;
        ctx.fillText(key.label, (key.x / width + 0.5) * 1296, (key.z / depth + 0.5) * 520);
      }
    }),
    transparent: true, depthWrite: false,
  }), 0, 0.00985, centerZ);
  legends.castShadow = false;
}

// Extruding the rounded plan preserves the large corner radius on the thin enclosure.
function enclosure(width: number, height: number, thickness: number, radius: number) {
  const outline = new Shape();
  const x=width/2, y=height/2, r=radius;
  outline.moveTo(-x+r,-y);
  outline.lineTo(x-r,-y); outline.quadraticCurveTo(x,-y,x,-y+r);
  outline.lineTo(x,y-r); outline.quadraticCurveTo(x,y,x-r,y);
  outline.lineTo(-x+r,y); outline.quadraticCurveTo(-x,y,-x,y-r);
  outline.lineTo(-x,-y+r); outline.quadraticCurveTo(-x,-y,-x+r,-y);
  const bevel=0.00025;
  const geometry=new ExtrudeGeometry(outline,{depth:thickness-2*bevel,bevelEnabled:true,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:8});
  geometry.translate(0,0,bevel);
  return geometry;
}

export function createLaptop(cover: HTMLImageElement | null) {
  const laptop = new Group();
  laptop.name = "13 英寸 MacBook Air";
  // 2025 M4 Air enclosure, measured in metres. The base and lid share the hinge line.
  const width = 0.3041, depth = 0.215;
  const feetHeight = 0.0006, baseHeight = 0.0079, lidThickness = 0.0028;
  const deckY = feetHeight + baseHeight;
  const alloy = surface("#aeb2b5", { metalness: 0.66, roughness: 0.35 });
  const bottom = surface("#404348", { roughness: 0.65 });
  const trim = surface("#17191b", { metalness: 0.12, roughness: 0.4 });
  for (const x of [-0.128, 0.128]) {
    for (const z of [-0.082, 0.082]) {
      solid(laptop, new CylinderGeometry(0.0075, 0.0068, feetHeight, 24), bottom, x, feetHeight / 2, z);
    }
  }
  const base = enclosure(width - 0.0005, depth - 0.0005, baseHeight, 0.013);
  base.rotateX(-Math.PI / 2);
  solid(laptop, base, alloy, 0, feetHeight);
  roundedBox(laptop, bottom, 0.113, 0.0007, 0.070, 0.00032, 0, deckY, 0.054);
  roundedBox(laptop, alloy, 0.1118, 0.0007, 0.0688, 0.00032, 0, deckY + 0.00017, 0.054);
  roundedBox(laptop, bottom, 0.049, 0.0017, 0.0013, 0.0006, 0, deckY - 0.0008, depth / 2 - 0.0006);

  // MagSafe and both USB-C ports sit on the left; the headphone jack is on the right.
  for (const [z, length] of [[-0.087, 0.015], [-0.066, 0.0085], [-0.053, 0.0085]]) {
    roundedBox(laptop, trim, 0.0009, 0.0025, length, 0.00044, -width / 2, 0.0051, z);
  }
  const jack = solid(laptop, new CircleGeometry(0.0018, 20), trim, width / 2 + 0.0001, 0.0048, -0.06);
  jack.rotation.y = Math.PI / 2;
  const hinge = solid(laptop, new CylinderGeometry(0.003, 0.003, 0.243, 28), trim, 0, deckY, -0.099);
  hinge.rotation.z = Math.PI / 2;
  const keybed = new Group();
  keybed.position.y = deckY - 0.0085;
  laptop.add(keybed);
  keyboard(keybed);

  const lid = new Group();
  lid.name = "正在播放的歌词屏幕";
  lid.position.set(0, deckY, -0.103);
  lid.rotation.x = -0.20;
  laptop.add(lid);
  const lidHeight = 0.206;
  solid(lid, enclosure(width - 0.0005, lidHeight, lidThickness, 0.011), alloy, 0, lidHeight / 2);
  solid(lid, enclosure(width - 0.0024, lidHeight - 0.002, 0.0006, 0.010),
    trim, 0, lidHeight / 2, lidThickness - 0.00025);
  const screenZ = lidThickness + 0.00065;
  const displayWidth = 0.2897, displayHeight = displayWidth * 1664 / 2560;
  const screenTop = lidHeight - 0.004;
  const display = solid(lid, new PlaneGeometry(displayWidth, displayHeight),
    new MeshBasicMaterial({ map: screenTexture(cover), toneMapped: false }),
    0, screenTop - displayHeight / 2, screenZ);
  display.castShadow = false;
  const notch = roundedBox(lid, trim, 0.027, 0.0054, 0.00065, 0.00032,
    0, screenTop - 0.0022, screenZ + 0.00018);
  notch.castShadow = false;
  solid(lid, new CircleGeometry(0.0010, 16), surface("#394551", { metalness: 0.46, roughness: 0.19 }),
    0, screenTop - 0.002, screenZ + 0.00055);
  return laptop;
}
