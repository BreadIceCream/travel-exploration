import { deskWidth } from "./dimensions";
import {
  BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Group, PlaneGeometry,
  RepeatWrapping, TubeGeometry, Vector3, type Material, type Texture,
} from "three";
import { roundedBox, solid, surface } from "./geometry";

const mattressTop = 0.584;
const mattressWidth = 1.80;
const mattressLength = 2.00;
const gaussian = (x: number) => Math.exp(-x * x);

// Sew the two fabric panels together around their actual perimeter. A pillow
// pinches almost flat at the seam, while a filled duvet retains a rounded edge.
function sewnPanel(
  columns: number, rows: number, sample: (x: number, y: number, upper: boolean) => Vector3,
  shade: (x: number, y: number) => number,
) {
  const template = new PlaneGeometry(2, 1, columns, rows);
  const grid = template.getAttribute("position");
  const positions: number[] = [], uvs: number[] = [], colors: number[] = [], faces: number[] = [];
  for (const upper of [true, false]) {
    for (let i = 0; i < grid.count; i++) {
      const x = grid.getX(i), y = 0.5 - grid.getY(i);
      const p = sample(x, y, upper);
      const tint = upper ? shade(x, y) : 0.74;
      positions.push(p.x, p.y, p.z);
      uvs.push((x + 1) / 2, 1 - y);
      colors.push(tint, tint, tint);
    }
  }
  const triangles = template.index!.array;
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2];
    faces.push(a, b, c, c + grid.count, b + grid.count, a + grid.count);
  }
  const border: number[] = [];
  for (let i = 0; i <= columns; i++) border.push(i);
  for (let j = 1; j <= rows; j++) border.push(j * (columns + 1) + columns);
  for (let i = columns - 1; i >= 0; i--) border.push(rows * (columns + 1) + i);
  for (let j = rows - 1; j > 0; j--) border.push(j * (columns + 1));
  for (let i = 0; i < border.length; i++) {
    const a = border[i], b = border[(i + 1) % border.length];
    faces.push(a, b, b + grid.count, a, b + grid.count, a + grid.count);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  template.dispose();
  return geometry;
}

function makePillow(bed: Group, weave: Texture, x: number, z: number, yaw: number) {
  const pillow = new Group();
  pillow.name = "小枕头";
  pillow.position.set(x, mattressTop + 0.036, z);
  pillow.rotation.y = yaw;
  bed.add(pillow);
  const cotton = surface("#e3d7bf", { roughness: 0.99, map: weave, bumpMap: weave, bumpScale: 0.00022, vertexColors: true });
  function sample(u: number, v: number, upper: boolean) {
    const t = 2 * v - 1;
    const edgeX = 1 - Math.abs(u), edgeZ = 1 - Math.abs(t);
    const loft = Math.pow(Math.max(0, (1 - u ** 4) * (1 - t ** 4)), 0.73);
    const endPleats = Math.exp(-edgeX * 5) *
      (gaussian((t - 0.49 + 0.9 * edgeX) / 0.075) + gaussian((t + 0.53 - 0.55 * edgeX) / 0.065));
    const sidePleats = Math.exp(-edgeZ * 6.5) * gaussian((u - 0.52 + 0.85 * edgeZ) / 0.05);
    const hollow = 0.027 * gaussian((u - 0.13) / 0.36) * gaussian((t + 0.12) / 0.56);
    const cornerFan = gaussian((u - 0.75) / 0.36) * gaussian((t - 0.63) / 0.53) *
      (0.011 * gaussian((t - 0.14 - 0.72*u) / 0.055) + 0.008 * gaussian((t + 0.19 - 1.16*u) / 0.05));
    const seamY = 0.013 * u * t - 0.012 * t + 0.0028 * Math.sin(17*u + 2*t) * Math.abs(t) ** 7;
    const top = 0.066 * loft - (hollow + cornerFan) * loft - 0.014 * (endPleats + sidePleats) * Math.sqrt(loft);
    return new Vector3(u * (0.263 + 0.007 * t ** 4),
      seamY + (upper ? top + 0.0014 : -0.034 * loft - 0.0014),
      t * (0.156 + 0.009 * u ** 4));
  }
  solid(pillow, sewnPanel(80, 52, sample, (u,v) =>
    0.99 - 0.10 * gaussian((u - 0.13) / 0.36) * gaussian((2*v - 0.88) / 0.56)), cotton);
  const edge: Vector3[] = [];
  for (let i = 0; i < 32; i++) edge.push(sample(i / 16 - 1, 0, true));
  for (let i = 0; i < 20; i++) edge.push(sample(1, i / 20, true));
  for (let i = 0; i < 32; i++) edge.push(sample(1 - i / 16, 1, true));
  for (let i = 0; i < 20; i++) edge.push(sample(-1, 1 - i / 20, true));
  solid(pillow, new TubeGeometry(new CatmullRomCurve3(edge, true), 144, 0.0018, 6, true),
    surface("#b5a78e", { roughness: 0.98 }));
}

function makeDuvet(bed: Group, weave: Texture) {
  // Local ridges fan out from the turned hem and from the hanging edge.
  // A shallow trough beside each ridge gives it a compressed and a loose side.
  const folds = [
    [0.67, 0.14, 0.46, 0.055, 0.25, 0.048], [0.22, 0.12, -0.6, 0.10, 0.28, 0.027],
    [0.82, 0.48, -0.51, 0.040, 0.27, 0.032], [0.48, 0.69, 0.82, 0.075, 0.30, 0.031],
    [-0.38, 0.32, 0.79, 0.11, 0.32, 0.044], [-0.62, 0.8, -0.7, 0.08, 0.25, 0.030],
  ];
  function relief(u: number, v: number) {
    let lift = 0;
    for (const [x, y, slope, radius, run, height] of folds) {
      const dy = v - y, dx = (u - x - slope * dy - 0.22 * dy * dy) / radius;
      lift += height * gaussian(dy / run) * (gaussian(dx) - 0.32 * gaussian(dx - 1.65));
    }
    const sideCrease = u - 0.91 + 0.16 * Math.sin(7*v) + 0.25*v;
    lift += 0.016 * gaussian(sideCrease / 0.035) * gaussian((v - 0.31) / 0.34);
    return lift;
  }
  function panel(u: number, v: number, upper: boolean) {
    const side = Math.max(0, (Math.abs(u) - 0.82) / 0.18);
    const hem = Math.max(0, (v - 0.954) / 0.046);
    const x = Math.sign(u) * ((mattressWidth / 2 - 0.014) * Math.min(Math.abs(u) / 0.82, 1)
      + 0.028 * Math.sin(side * Math.PI / 2));
    const head = -mattressLength / 2 + 0.49 + 0.035 * u + 0.035 * Math.sin(4 * u);
    const z = head + (mattressLength / 2 + 0.026 - head) * v - 0.023 * hem * hem;
    const broad = 0.020 * gaussian((u + 0.23 - 0.38*v) / 0.56) + 0.005 * Math.sin(9*u + 4*v);
    const height = mattressTop + 0.035 + broad + relief(u,v) - 0.112 * side ** 1.2 - 0.065 * hem;
    return new Vector3(x, height - (upper ? 0 : 0.017 - 0.011 * side), z);
  }
  const linen = surface("#9baea8", { map: weave, bumpMap: weave, bumpScale: 0.00032, roughness: 0.98, vertexColors: true });
  solid(bed, sewnPanel(108, 96, panel, (u,v) => 0.90 + 1.6 * relief(u,v)), linen);

  // Fold a separate lip back onto the duvet. Its rounded nose and free edge
  // cast real shadows over the bedding underneath.
  const cuff = new PlaneGeometry(2, 1, 100, 32);
  const verts = cuff.getAttribute("position");
  for (let i = 0; i < verts.count; i++) {
    const u = verts.getX(i), v = 0.5 - verts.getY(i);
    const extent = 0.12 + 0.041 * Math.sin(3*u - 0.4) + 0.019 * u;
    const p = panel(u, v * extent, true);
    p.z -= 0.014 * Math.sin(Math.PI * (1 - v) ** 5);
    p.y += 0.002 + 0.024 * Math.sin(Math.PI * v) ** 0.68 + 0.007 * v;
    verts.setXYZ(i, p.x, p.y, p.z);
  }
  cuff.computeVertexNormals();
  solid(bed, cuff, surface("#bbc6bd", { map: weave, side: DoubleSide, roughness: 1, bumpMap: weave, bumpScale: 0.0003 }));
}

export function bedroomBed(frame: Material, weave: Texture, wallZ: number, floorY: number) {
  const bed = new Group();
  bed.name = "靠墙的双人床";
  const rail = 0.047;
  const width = mattressWidth + 2 * rail + 0.006, length = mattressLength + 2 * rail + 0.030;
  bed.position.set(-deskWidth / 2 - 0.026 - width / 2, floorY, wallZ + length / 2 + 0.012);
  for (const side of [-1, 1]) {
    const x = side * (width - rail) / 2;
    roundedBox(bed, frame, rail, 0.160, length, 0.008, x, 0.355);
    roundedBox(bed, frame, rail + 0.022, 0.022, length - 0.014, 0.005, x, 0.432);
    for (const end of [-1, 1]) {
      const postHeight = end < 0 ? 0.825 : 0.432;
      roundedBox(bed, frame, 0.061, postHeight, 0.061, 0.007,
        x, postHeight / 2, end * (length / 2 - 0.0305));
    }
    roundedBox(bed, frame, width - 2 * rail, 0.15, rail, 0.006, 0, 0.353, side * (length - rail) / 2);
  }
  for (const height of [0.584, 0.729]) {
    roundedBox(bed, frame, width - 0.088, 0.127, 0.031, 0.006, 0, height, -length / 2 + 0.025);
  }
  const thread = weave.clone();
  thread.wrapS = thread.wrapT = RepeatWrapping;
  thread.repeat.set(8, 10);
  thread.needsUpdate = true;
  const sheet = surface("#bcb1a0", { roughness: 0.98, bumpMap: thread, bumpScale: 0.00023 });
  roundedBox(bed, sheet, mattressWidth, 0.180, mattressLength, 0.035, 0, mattressTop - 0.09, 0.012).name = "床垫";
  makePillow(bed, thread, -0.43, -0.74, 0.07);
  makePillow(bed, thread, 0.54, -0.71, -0.12);
  makeDuvet(bed, thread);
  return bed;
}
