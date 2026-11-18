import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { randomGenerator, surface, texture } from "./geometry";

export async function deskWood() {
  const loader = new TextureLoader();
  const [map, normalMap, roughnessMap] = await Promise.all([
    loader.loadAsync("/assets/wood-color.jpg"),
    loader.loadAsync("/assets/wood-normal.jpg"),
    loader.loadAsync("/assets/wood-roughness.jpg"),
  ]);
  map.colorSpace = SRGBColorSpace;
  for (const tile of [map, normalMap, roughnessMap]) {
    tile.wrapS = tile.wrapT = RepeatWrapping;
    tile.repeat.set(1.6, 0.92);
    tile.anisotropy = 8;
  }
  const wood = surface("#ead5bf", { map, normalMap, roughnessMap, roughness: 0.9 });
  wood.normalScale.set(0.3, 0.3);
  return wood;
}

function paperOrCloth(weave: boolean) {
  const size = 128;
  return texture(size, size, (ctx) => {
    const random = randomGenerator(weave ? 285 : 703);
    const pixels = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = 4 * (y * size + x);
        const thread = weave ? 20 * Math.sin(x * Math.PI / 2) + 20 * Math.cos(y * Math.PI / 2) : 0;
        const value = 177 + thread + 45 * random();
        pixels.data.set([value, value, value, 255], i);
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }, false);
}

export function fabricBump() {
  return paperOrCloth(true);
}

export function fineGrain(scale = 1) {
  const map = paperOrCloth(false);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(scale, scale);
  return map;
}

export function linen(color: string, bumpMap: Texture) {
  return surface(color, { bumpMap, bumpScale: 0.00055, roughness: 0.93 });
}
