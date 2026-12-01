import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Mesh,
  MeshPhysicalMaterial, Object3D, PlaneGeometry, Shape, SphereGeometry,
  Vector2, type Material, type Texture,
} from "three";
import { horizontal, randomGenerator, roundedBox, solid, surface, texture } from "./geometry";

import { addShoulderStrap } from "./strap";

type Profile = readonly (readonly [radius: number, depth: number])[];

function barrel(group: Group, profile: Profile, material: Material) {
  const geometry = new LatheGeometry(profile.map(([r, z]) => new Vector2(r, z)), 72);
  geometry.rotateX(Math.PI / 2);
  return solid(group, geometry, material);
}

function wheel(group: Group, material: Material, radius: number, thickness: number, x: number, y: number, z: number) {
  return solid(group, new CylinderGeometry(radius, radius, thickness, 40), material, x, y, z);
}

function serrations(group: Group, material: Material, radius: number, length: number, depth: number, count: number) {
  const mesh = new InstancedMesh(new BoxGeometry(0.00086, 0.0013, length), material, count);
  const rib = new Object3D();
  for (let index = 0; index < count; index++) {
    const angle = index * 2 * Math.PI / count;
    rib.position.set(-Math.sin(angle) * radius, Math.cos(angle) * radius, depth);
    rib.rotation.z = angle;
    rib.updateMatrix();
    mesh.setMatrixAt(index, rib.matrix);
  }
  mesh.receiveShadow = true;
  group.add(mesh);
}

function marking(text: string, font = '700 78px Arial', color = "#e9e6df") {
  return surface("#ffffff", {
    map: texture(480, 120, (ctx) => {
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = font;
      ctx.fillText(text, 240, 60, 465);
    }),
    transparent: true, depthWrite: false, roughness: 0.74,
  });
}

function frontMark(group: Group, mark: string, width: number, height: number, x: number, y: number, z: number) {
  const label = new Mesh(new PlaneGeometry(width, height), marking(mark));
  label.position.set(x, y, z);
  group.add(label);
}

function lensGlass(group: Group, at: number, radius: number) {
  const glass = solid(group, new SphereGeometry(radius, 48, 20), new MeshPhysicalMaterial({
    color: "#212b2a", metalness: 0.48, roughness: 0.11, clearcoat: 0.86, clearcoatRoughness: 0.08,
    iridescence: 0.49, iridescenceIOR: 1.6,
  }), 0, 0, at);
  glass.scale.z = 0.21;
  glass.castShadow = false;

  const reflection = new Mesh(
    new PlaneGeometry(radius * 1.82, radius * 1.82),
    surface("#ffffff", {
      map: texture(128, 128, (ctx) => {
        for (const [x, y, size, tint] of [
          [38, 31, 32, "#cdd8b6"], [84, 79, 37, "#315f73"], [57, 50, 16, "#aa755b"],
        ] as const) {
          const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
          gradient.addColorStop(0, tint + "9a");
          gradient.addColorStop(0.36, tint + "49");
          gradient.addColorStop(1, tint + "00");
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(64, 64, 63, 0, 2 * Math.PI);
          ctx.fill();
        }
      }),
      transparent: true, roughness: 0.2, depthWrite: false,
    }),
  );
  reflection.position.z = at + radius * 0.22;
  group.add(reflection);
}

function frontRing(group: Group, outer: number, inner: number, z: number, label: string) {
  const map = texture(512, 512, (ctx) => {
    ctx.translate(256, 256);
    ctx.strokeStyle = "#343332";
    ctx.lineWidth = 2;
    for (let r = 180; r < 237; r += 7) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = "#e0ddd1";
    ctx.font = "18px Arial";
    ctx.textAlign = "center";
    for (const [index, character] of [...label].entries()) {
      ctx.save();
      ctx.rotate((index - (label.length - 1) / 2) * 0.044);
      ctx.fillText(character, 0, -219);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(0, 0, 256 * inner / outer, 0, 2 * Math.PI);
    ctx.fill();
  });
  const face = new Mesh(new PlaneGeometry(2 * outer, 2 * outer), surface("#ffffff", {
    map, transparent: true, depthWrite: false,
  }));
  face.position.z = z;
  group.add(face);
}

export function kitLens(telephoto: boolean, grain: Texture) {
  const lens = new Group();
  lens.name = telephoto ? "NIKKOR Z DX 50–250 mm" : "NIKKOR Z DX 16–50 mm";
  const shell = surface("#323333", { metalness: 0.24, roughness: 0.43, bumpMap: grain, bumpScale: 0.00022 });
  const rubber = surface("#202020", { roughness: 0.78 });
  const inside = surface("#101211", { roughness: 0.53 });
  const metal = surface("#99928a", { metalness: 0.66, roughness: 0.36 });
  const collar = surface("#444544", { metalness: 0.44, roughness: 0.35 });
  const length = telephoto ? 0.110 : 0.032;
  const radius = telephoto ? 0.037 : 0.035;
  const opening = telephoto ? 0.027 : 0.021;
  barrel(lens, [
    [0, 0], [0.027, 0], [0.029, 0.002], [radius - 0.004, 0.004], [radius, 0.009],
    [radius, length - 0.004], [radius - 0.001, length], [opening, length],
    [opening - 0.001, length - 0.006], [0, length - 0.006],
  ], shell);
  barrel(lens, [[0.025, 0.0005], [0.028, 0.0005], [0.029, 0.0019], [0.025, 0.0025]], metal);
  if (telephoto) {
    barrel(lens, [[0, -0.005], [0.030, -0.005], [0.033, -0.003], [0.033, 0.004], [0.027, 0.006]], rubber);
    serrations(lens, rubber, 0.03305, 0.0055, 0, 96);
  }
  const bands = telephoto
    ? [{ start: 0.015, end: 0.030 }, { start: 0.046, end: 0.099 }]
    : [{ start: 0.008, end: 0.014 }, { start: 0.017, end: 0.027 }];
  for (const { start, end } of bands) {
    barrel(lens, [[radius - 0.001, start - 0.0013], [radius + 0.00035, start - 0.0004],
      [radius + 0.00035, start + 0.0001], [radius - 0.0008, start + 0.0005]], collar);
    barrel(lens, [[radius - 0.001, start], [radius, start], [radius, end], [radius - 0.001, end]], rubber);
    serrations(lens, rubber, radius - 0.00012, end - start - 0.0016, (start + end) / 2, telephoto ? 138 : 118);
  }
  barrel(lens, [[radius - 0.002, length - 0.004], [radius + 0.00045, length - 0.003],
    [radius + 0.00035, length - 0.0016], [radius - 0.002, length - 0.0004]], collar);
  barrel(lens, [[opening + 0.003, length - 0.0003], [opening + 0.0014, length - 0.0017],
    [opening + 0.0008, length - 0.0036], [opening - 0.0022, length - 0.0061],
    [opening - 0.0031, length - 0.0077]], inside);
  for (let step = 0; step < 3; step++) {
    const z = length - 0.0016 - step * 0.00131;
    const r = opening + 0.0011 - step * 0.00029;
    barrel(lens, [[r + 0.0011, z], [r, z], [r - 0.0002, z - 0.00042]], collar);
  }
  lensGlass(lens, length - 0.0071, opening - 0.00185);
  frontRing(lens, radius, opening, length + 0.00018,
    telephoto ? "NIKKOR Z DX 50–250mm 1:4.5–6.3 VR" : "NIKKOR Z DX 16–50mm 1:3.5–6.3 VR");
  const focalLength = telephoto ? "50–250" : "16–50";
  const label = horizontal(lens, new PlaneGeometry(telephoto ? 0.027 : 0.019, telephoto ? 0.008 : 0.0039),
    marking(focalLength, "600 74px Arial"), 0, radius + 0.00025, telephoto ? 0.038 : 0.0155);
  if (telephoto) {
    label.rotateY(Math.PI);
    const scaleMap = texture(800, 96, (ctx) => {
      ctx.fillStyle = "#dedbd1";
      ctx.textAlign = "center";
      ctx.font = "48px Arial";
      ["50", "70", "100", "135", "200", "250"].forEach((value, index) => {
        const x = 65 + 133 * index;
        ctx.fillText(value, x, 55);
        ctx.fillRect(x - 1.5, 67, 3, index === 0 ? 21 : 13);
      });
    });
    const scale = new CylinderGeometry(radius + 0.00036, radius + 0.00036, 0.0042,
      48, 1, true, Math.PI * 0.08, Math.PI * 0.94);
    scale.rotateX(Math.PI / 2);
    scale.rotateZ(Math.PI / 2);
    const markings = solid(lens, scale, surface("#ffffff", {
      map: scaleMap, transparent: true, depthWrite: false, roughness: 0.8,
    }), 0, 0, 0.0439);
    markings.castShadow = false;
  }
  label.castShadow = false;
  return lens;
}

function viewfinder(group: Group, material: Material) {
  const front = new Shape();
  front.moveTo(-0.027, 0.067);
  front.lineTo(-0.013, 0.086);
  front.quadraticCurveTo(-0.010, 0.091, -0.004, 0.090);
  front.lineTo(0.026, 0.090);
  front.quadraticCurveTo(0.029, 0.089, 0.032, 0.084);
  front.lineTo(0.038, 0.066);
  front.closePath();
  const hood = new ExtrudeGeometry(front, {
    depth: 0.032, bevelEnabled: true, bevelSize: 0.0018, bevelThickness: 0.002,
    bevelSegments: 3, steps: 1, curveSegments: 10,
  });
  solid(group, hood, material, 0, 0, -0.006);
}

export function createZ50(grain: Texture, weave: Texture) {
  const camera = new Group();
  camera.name = "Nikon Z50";
  const body = surface("#343535", { metalness: 0.20, roughness: 0.48, bumpMap: grain, bumpScale: 0.00032 });
  const trim = surface("#242525", { metalness: 0.12, roughness: 0.45 });
  const pebble = texture(320, 320, (ctx) => {
    const random = randomGenerator(54);
    ctx.fillStyle = "#4b4b4b";
    ctx.fillRect(0, 0, 320, 320);
    for (let index = 0; index < 1250; index++) {
      const x = random() * 320;
      const y = random() * 320;
      const radius = 0.65 + random() * 2.1;
      ctx.fillStyle = index % 4 === 0 ? "#969696" : "#bcbcbc";
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.73, random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }, false);
  const rubber = surface("#242423", { roughness: 0.84, bumpMap: pebble, bumpScale: 0.0012 });
  const metal = surface("#8e8b83", { metalness: 0.74, roughness: 0.33 });
  const viewScreen = surface("#181d1b", { metalness: 0.35, roughness: 0.24 });

  roundedBox(camera, body, 0.125, 0.066, 0.033, 0.006, 0, 0.035, 0);
  roundedBox(camera, trim, 0.123, 0.008, 0.035, 0.003, 0, 0.005, -0.001);
  roundedBox(camera, rubber, 0.036, 0.064, 0.047, 0.010, -0.044, 0.036, 0.018);
  roundedBox(camera, body, 0.035, 0.016, 0.029, 0.006, -0.044, 0.065, 0.020);
  const accent = roundedBox(camera, surface("#9c3623", { roughness: 0.44 }), 0.016, 0.0022, 0.0017, 0.00075, -0.043, 0.057, 0.0412);
  accent.rotation.z = -0.13;
  roundedBox(camera, rubber, 0.016, 0.035, 0.0019, 0.0008, 0.048, 0.03, 0.0169);
  roundedBox(camera, trim, 0.079, 0.049, 0.004, 0.002, -0.008, 0.034, -0.018);
  roundedBox(camera, viewScreen, 0.071, 0.042, 0.0015, 0.0007, -0.010, 0.034, -0.0203);
  viewfinder(camera, body);
  const flashSeam = roundedBox(camera, trim, 0.027, 0.0012, 0.018, 0.0005, 0.010, 0.0896, 0.020);
  flashSeam.rotation.x = 0.025;
  roundedBox(camera, rubber, 0.034, 0.018, 0.011, 0.004, 0.011, 0.078, -0.011);
  roundedBox(camera, viewScreen, 0.017, 0.008, 0.001, 0.0004, 0.011, 0.078, -0.017);
  roundedBox(camera, trim, 0.017, 0.002, 0.016, 0.0005, 0.012, 0.0924, 0.006);
  for (const x of [0.0045, 0.0195]) roundedBox(camera, metal, 0.0012, 0.0016, 0.015, 0.00045, x, 0.094, 0.006);

  const modeX = 0.047;
  wheel(camera, trim, 0.010, 0.005, modeX, 0.071, -0.004);
  const ridges = new Group();
  ridges.position.set(modeX, 0.071, -0.004);
  ridges.rotation.x = -Math.PI / 2;
  serrations(ridges, rubber, 0.0098, 0.004, 0, 46);
  camera.add(ridges);
  const modes = horizontal(camera, new PlaneGeometry(0.017, 0.017), surface("#fff", {
    map: texture(256, 256, (ctx) => {
      ctx.translate(128, 128);
      ctx.textAlign = "center";
      ctx.fillStyle = "#e8e4de";
      ctx.font = "24px Arial";
      for (const [i, label] of ["P", "S", "A", "M", "U1", "U2", "AUTO", "SCN"].entries()) {
        ctx.save();
        ctx.rotate(i * Math.PI / 4);
        ctx.fillText(label, 0, -82);
        ctx.restore();
      }
    }),
    transparent: true, depthWrite: false,
  }), modeX, 0.0738, -0.004);
  modes.castShadow = false;
  wheel(camera, metal, 0.0071, 0.002, -0.045, 0.075, 0.025);
  wheel(camera, trim, 0.0052, 0.0016, -0.045, 0.0765, 0.025);
  roundedBox(camera, trim, 0.009, 0.002, 0.0027, 0.0008, -0.0406, 0.0768, 0.030);
  roundedBox(camera, metal, 0.0034, 0.0007, 0.00055, 0.00021, -0.0395, 0.0778, 0.0315);
  for (const y of [0.029, 0.049]) {
    roundedBox(camera, trim, 0.0032, 0.014, 0.018, 0.001, 0.0617, y, -0.002);
  }
  const afLight = solid(camera, new CylinderGeometry(0.0021, 0.0021, 0.0025, 24),
    surface("#97724c", { roughness: 0.25, metalness: 0.26 }), -0.029, 0.057, 0.024);
  afLight.rotation.x = Math.PI / 2;
  const release = solid(camera, new CylinderGeometry(0.004, 0.0034, 0.0039, 24), trim, 0.049, 0.037, 0.020);
  release.rotation.x = Math.PI / 2;
  for (const x of [-0.009, 0.031]) {
    for (let i = 0; i < 4; i++) {
      roundedBox(camera, trim, 0.0007, 0.0007, 0.0019, 0.0003, x + i * 0.00154, 0.0689, 0.018);
    }
  }
  for (const [x, z, red] of [[-0.031, 0.016, 1], [-0.044, 0.010, 0], [-0.039, 0.002, 0]]) {
    wheel(camera, red ? surface("#793b30") : trim, 0.0023, 0.0017, x, 0.074, z);
  }
  for (const y of [0.019, 0.029, 0.040, 0.050]) {
    const button = solid(camera, new CylinderGeometry(0.0028, 0.0028, 0.002, 16), trim, 0.045, y, -0.018);
    button.rotation.x = Math.PI / 2;
  }
  addShoulderStrap(camera, weave);
  const mount = new Group();
  mount.position.set(0.008, 0.039, 0.019);
  barrel(mount, [[0.026, 0], [0.034, 0], [0.036, 0.002], [0.035, 0.004], [0.026, 0.004]], metal);
  const lens = kitLens(false, grain);
  lens.position.z = 0.004;
  mount.add(lens);
  camera.add(mount);
  frontMark(camera, "Nikon", 0.033, 0.0093, 0.009, 0.0815, 0.0282);
  frontMark(camera, "Z 50", 0.020, 0.005, 0.045, 0.055, 0.01715);
  return camera;
}
