import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, SRGBColorSpace, type BufferGeometry, type ColorRepresentation,
  type Material, type MeshStandardMaterialParameters,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function surface(color: ColorRepresentation, options: MeshStandardMaterialParameters = {}) {
  return new MeshStandardMaterial({ color, roughness: 0.72, ...options });
}

export function solid<T extends BufferGeometry>(
  group: Group,
  geometry: T,
  material: Material,
  x = 0, y = 0, z = 0,
) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function roundedBox(
  group: Group, material: Material,
  width: number, height: number, depth: number, radius: number,
  x = 0, y = 0, z = 0,
) {
  return solid(group, new RoundedBoxGeometry(width, height, depth, 2, radius), material, x, y, z);
}

export function horizontal(
  group: Group, geometry: PlaneGeometry,
  material: Material, x = 0, y = 0, z = 0,
) {
  geometry.rotateX(-Math.PI / 2);
  return solid(group, geometry, material, x, y, z);
}

export function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, color = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable.");
  draw(ctx);
  const result = new CanvasTexture(canvas);
  if (color) result.colorSpace = SRGBColorSpace;
  result.anisotropy = 8;
  return result;
}

export function randomGenerator(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function contactShadowTexture() {
  return texture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 7, 64, 64, 64);
    gradient.addColorStop(0, "#20110cdb");
    gradient.addColorStop(0.5, "#20110c80");
    gradient.addColorStop(1, "#20110c00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function contactShadow(
  group: Group, map: CanvasTexture,
  x: number, z: number, width: number, depth: number, opacity = 0.6,
) {
  const material = new MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false });
  const shadow = horizontal(group, new PlaneGeometry(width, depth), material, x, 0.0007, z);
  shadow.castShadow = false;
  return shadow;
}
