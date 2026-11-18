import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, Shape,
  Object3D, PlaneGeometry, Vector3, type MeshStandardMaterial, type Texture,
} from "three";
import { randomGenerator, roundedBox, solid, surface, texture } from "./geometry";

import { bedroomBed } from "./bed";
import { backWallZ, deskDepth, deskWidth, rightWallX } from "./dimensions";

const floorTop = -0.746;
const roomWidth = 4.0;
const roomDepth = 4.2;

function floorboards(room: Group, wood: MeshStandardMaterial) {
  const pitch = 0.147;
  const length = 0.84;
  const random = randomGenerator(207);
  const shades = ["#786050", "#8f7360", "#826b59", "#967a63", "#705b4e"];
  const boardMaterial = shades.map((color) => {
    const material = wood.clone();
    material.color.set(color);
    material.roughness = 0.98;
    return material;
  });

  const boards = shades.map(() => [] as Vector3[]);
  for (let row = Math.floor((rightWallX - roomWidth) / pitch); row <= Math.ceil(rightWallX / pitch); row++) {
    const offset = ((row % 3 + 3) % 3) * length / 3;
    for (let column = -1; column < 6; column++) {
      const shade = Math.floor(random() * shades.length);
      boards[shade].push(new Vector3(row * pitch, floorTop - 0.009, backWallZ + offset + column * length + length / 2));
    }
  }
  const plank = new BoxGeometry(pitch - 0.0026, 0.018, length - 0.0029);
  plank.rotateY(Math.PI / 2);
  plank.scale((pitch - 0.0026) / (length - 0.0029), 1, (length - 0.0029) / (pitch - 0.0026));
  const stamp = new Object3D();
  for (const [index, positions] of boards.entries()) {
    const floor = new InstancedMesh(plank, boardMaterial[index], positions.length);
    floor.name = "错缝拼接木地板";
    floor.receiveShadow = true;
    for (const [i, position] of positions.entries()) {
      stamp.position.copy(position);
      stamp.updateMatrix();
      floor.setMatrixAt(i, stamp.matrix);
    }
    room.add(floor);
  }
  roundedBox(room, surface("#241710"), 4.5, 0.033, 4.9, 0.005, 0, floorTop - 0.026, 1.30);
  const skirting = surface("#4b3a2e", { roughness: 0.82 });
  roundedBox(room, skirting, roomWidth, 0.058, 0.012, 0.002,
    rightWallX - roomWidth / 2, floorTop + 0.029, backWallZ + 0.006);
  roundedBox(room, skirting, 0.012, 0.058, roomDepth - 0.012, 0.002,
    rightWallX - 0.006, floorTop + 0.029, backWallZ + roomDepth / 2 + 0.006);
}

function shelf(room: Group, finish: MeshStandardMaterial) {
  const shelves = new Group();
  shelves.name = "墙上的书架";
  const depth = 0.20;
  shelves.position.set(-0.018, 0.550, backWallZ + depth/2);
  room.add(shelves);
  const bracket = surface("#8a7763", { roughness: 0.73 });
  const screw = surface("#857d70", { metalness: 0.72, roughness: 0.37 });
  roundedBox(shelves, finish, 0.99, 0.025, depth, 0.0035);
  roundedBox(shelves, finish, 0.988, 0.008, 0.009, 0.0032, 0, -0.009, depth/2 - 0.001);
  // Side profile of a curved corbel, measured from the mounting face.
  const outline = new Shape();
  outline.moveTo(0,0);
  outline.lineTo(0.169,0);
  outline.quadraticCurveTo(0.170,-0.016,0.151,-0.019);
  outline.bezierCurveTo(0.080,-0.025,0.050,-0.055,0.025,-0.126);
  outline.quadraticCurveTo(0.019,-0.144,0,-0.142);
  outline.closePath();
  const corbel = new ExtrudeGeometry(outline, {depth:0.025, bevelThickness:0.0012, bevelSize:0.0012, bevelSegments:2, steps:1});
  corbel.rotateY(-Math.PI/2);
  for (const x of [-0.42,0.42]) {
    solid(shelves,corbel,bracket,x+0.0125,-0.014,-depth/2+0.006);
    roundedBox(shelves,bracket,0.043,0.157,0.012,0.003,x,-0.087,-depth/2+0.006);
    const head = solid(shelves,new CylinderGeometry(0.0032,0.0032,0.0016,16),screw,
      x,-0.155,-depth/2+0.0125);
    head.rotation.x=Math.PI/2;
  }

  const books = [
    [0.040, 0.192, "计算机网络", "#34545c"], [0.041, 0.187, "算法分析与设计", "#934d3e"],
    [0.047, 0.199, "Java核心技术 卷Ⅰ", "#425871"], [0.041, 0.199, "Java核心技术 卷Ⅱ", "#37495e"],
    [0.035, 0.182, "Java并发编程实战", "#735637"], [0.042, 0.190, "操作系统", "#485b48"],
    [0.033, 0.174, "摄影构图", "#835943"], [0.034, 0.167, "光与影", "#4c545e"],
    [0.027, 0.158, "摄影的艺术", "#6a4a49"], [0.036, 0.202, "AI Agents in Action", "#31585a"],
    [0.038, 0.198, "机器学习", "#526646"], [0.042, 0.195, "动手学深度学习", "#455368"],
  ] as const;
  let x = -0.459;
  const pages = surface("#ab9271", { roughness: 0.97 });
  for (const [index, [width, height, title, color]] of books.entries()) {
    if (index === 6 || index === 9) x += 0.042;
    const cover = surface(color, { roughness: 0.88 });
    const book = new Group();
    book.name = title;
    book.position.set(x + width / 2, 0.014, -0.020 + 0.005 * (index % 3));
    book.rotation.y = index % 3 === 1 ? -0.045 : 0.035;
    if (index === books.length - 1) {
      book.rotation.z = 0.13;
      book.position.x += Math.sin(0.13) * height;
      book.position.y += Math.sin(0.13) * width / 2;
    }
    roundedBox(book, pages, width - 0.005, height - 0.004, 0.117, 0.0014, 0, height / 2, -0.006);
    for (const side of [-1, 1]) {
      roundedBox(book, cover, 0.0027, height, 0.124, 0.0009, side * (width - 0.0027) / 2, height / 2);
    }
    roundedBox(book, cover, width, height, 0.013, 0.0022, 0, height / 2, 0.057);
    const spine = texture(192, 768, (ctx) => {
      ctx.fillStyle = "#e7dbc2";
      ctx.fillRect(32, 45, 128, 4);
      ctx.fillRect(32, 686, 128, 3);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (/^[A-Za-z ]+$/.test(title)) {
        ctx.save();
        ctx.translate(96, 358);
        ctx.rotate(Math.PI / 2);
        ctx.font = 'bold 63px Georgia, serif';
        ctx.fillText(title, 0, 0, 568);
        ctx.restore();
      } else {
        const latin = title.startsWith("Java");
        let top = latin ? 191 : 107;
        if (latin) {
          ctx.font = 'bold 54px Georgia, serif';
          ctx.fillText("Java", 96, 111);
        }
        ctx.font = 'bold 60px "SimSun", serif';
        for (const character of (latin ? title.slice(4) : title).replace(/ /g, "")) {
          ctx.fillText(character, 96, top);
          top += 73;
        }
      }
      ctx.font = '26px Georgia, serif';
      const imprint = ["M. LANHAM", "周志华", "张阿斯顿 等"];
      ctx.fillText(index < 6 ? "CS" : index < 9 ? "PHOTO" : imprint[index - 9], 96, 725, 162);
    });
    const stamp = solid(book, new PlaneGeometry(width - 0.004, height - 0.008),
      surface("#ffffff", { map: spine, transparent: true, depthWrite: false }), 0, height / 2, 0.0637);
    stamp.castShadow = false;
    shelves.add(book);
    x += width + 0.001;
  }
  // Paperbacks lying on their sides reveal text blocks and printed jackets.
  for (const [i,color] of ["#34606a","#bc9a74","#b76240"].entries()) {
    const volume = new Group();
    const cover = surface(color, { roughness:0.78 });
    const w = 0.167 - 0.007*i, h = 0.020, d = 0.126;
    volume.position.set(0.32 + 0.008*i,0.013+i*(h+0.003),0.007);
    volume.rotation.y=[0.03,-0.07,0.08][i];
    roundedBox(volume,pages,w-0.004,h,d-0.005,0.0009,0,h/2);
    for (const y of [0.001,h+0.001]) roundedBox(volume,cover,w,0.002,d,0.0008,0,y);
    roundedBox(volume,cover,0.003,h,d,0.001,-w/2,h/2);
    shelves.add(volume);
  }
}

export function createRoom(grain: Texture, wood: MeshStandardMaterial, weave: Texture) {
  const room = new Group();
  room.name = "夜晚的房间";
  const plasterGrain = grain.clone();
  plasterGrain.repeat.set(26, 16);
  const plaster = surface("#c9beb5", {
    roughness: 0.97, bumpMap: plasterGrain, bumpScale: 0.00035,
  });
  const wallY = floorTop + 1.55;
  const back = solid(room, new PlaneGeometry(roomWidth, 3.1), plaster,
    rightWallX - roomWidth / 2, wallY, backWallZ);
  back.name = "后墙";
  back.castShadow = false;
  const right = solid(room, new PlaneGeometry(roomDepth, 3.1), plaster,
    rightWallX, wallY, backWallZ + roomDepth / 2);
  right.name = "右墙";
  right.rotation.y = -Math.PI / 2;
  right.castShadow = false;
  floorboards(room, wood);
  const darkWood = wood.clone();
  darkWood.color.set("#a18060");
  shelf(room, darkWood);
  const bedOak = wood.clone();
  bedOak.color.set("#fff0d4");
  room.add(bedroomBed(bedOak, weave, backWallZ, floorTop));
  const centreZ = backWallZ + deskDepth / 2;
  const topThickness = 0.030, legWidth = 0.046;
  const tabletop = roundedBox(room, wood, deskWidth, topThickness, deskDepth, 0.0055,
    0, -topThickness / 2, centreZ);
  tabletop.name = "木桌面";
  const legX = deskWidth / 2 - 0.058, legZ = deskDepth / 2 - 0.052;
  const legHeight = -floorTop - topThickness;
  for (const side of [-1, 1]) {
    const x = side * legX;
    for (const end of [-1, 1]) {
      roundedBox(room, darkWood, legWidth, legHeight, legWidth, 0.003,
        x, floorTop + legHeight / 2, centreZ + end * legZ);
    }
    roundedBox(room, darkWood, 0.022, 0.052, 2 * legZ - legWidth, 0.002,
      x, -topThickness - 0.026, centreZ);
    roundedBox(room, darkWood, 2 * legX - legWidth, 0.052, 0.022, 0.002,
      0, -topThickness - 0.026, centreZ + side * legZ);
  }

  // Low diffuse room fill; all direct illumination originates inside the desk lamp.
  room.add(new HemisphereLight("#b4beca", "#80634d", 0.34));
  return { room, tabletop };
}
export function memoryCard() {
  const card = new Group();
  card.name = "SD 存储卡";
  roundedBox(card, surface("#262722"), 0.024, 0.0024, 0.032, 0.0006, 0, 0.0015);
  const print = texture(210, 275, (ctx) => {
    ctx.fillStyle = "#73745b";
    ctx.fillRect(6, 9, 198, 215);
    ctx.fillStyle = "#e7dac0";
    ctx.font = "bold 42px Arial";
    ctx.fillText("SDXC", 17, 73);
    ctx.font = "bold 47px Arial";
    ctx.fillText("64 GB", 17, 136);
    ctx.font = "23px Arial";
    ctx.fillText("UHS-I", 17, 190);
  });
  const sticker = solid(card, new PlaneGeometry(0.020, 0.026),
    surface("#ffffff", { map: print, transparent: true, depthWrite: false }), 0, 0.0028);
  sticker.castShadow = false;
  sticker.rotation.x = -Math.PI / 2;
  return card;
}




