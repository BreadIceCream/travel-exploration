import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";
import { randomGenerator, surface, texture } from "./geometry";

export async function roomWood() {
  const loader = new TextureLoader();
  const [map, normalMap, roughnessMap] = await Promise.all([
    loader.loadAsync(`${import.meta.env.BASE_URL}assets/wood-color.jpg`),
    loader.loadAsync(`${import.meta.env.BASE_URL}assets/wood-normal.jpg`),
    loader.loadAsync(`${import.meta.env.BASE_URL}assets/wood-roughness.jpg`),
  ]);
  map.colorSpace = SRGBColorSpace;
  const furnitureMap = texture(1024, 1024, (ctx) => {
    ctx.drawImage(map.image as CanvasImageSource, 0, 0, 1024, 1024);
    const pixels = ctx.getImageData(0, 0, 1024, 1024);
    // Keep the grain while shifting the original reddish wood to a honey finish.
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] - 100) * 0.5;
      data[i] = 154 + grain;
      data[i + 1] = 133 + grain;
      data[i + 2] = 86 + grain;
    }
    ctx.putImageData(pixels, 0, 0);
  });
  for (const tile of [map, furnitureMap, normalMap, roughnessMap]) {
    tile.wrapS = tile.wrapT = RepeatWrapping;
    tile.repeat.set(1.6, 0.92);
    tile.anisotropy = 8;
  }
  const floor = surface("#ffffff", { map, normalMap, roughnessMap, roughness: 0.9 });
  floor.normalScale.set(0.3, 0.3);
  const furniture = floor.clone();
  furniture.map = furnitureMap;
  furniture.normalScale.set(0.16, 0.16);
  return { furniture, floor };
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
