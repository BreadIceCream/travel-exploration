import {
  Box3, Color, Group, MathUtils, Mesh, MeshStandardMaterial, Raycaster, RectAreaLight,
  SRGBColorSpace, Vector2, Vector3, type SpotLight, type Texture,
} from "three";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";

// Sample the colour printed on the paper or present in the wood finish in linear RGB.
function surfaceSampler() {
  const pixels = new Map<Texture, ImageData>();
  return (material: MeshStandardMaterial, uv?: Vector2) => {
    const albedo = material.color.clone();
    const map = material.map;
    if (!map || !uv) return albedo;
    let data = pixels.get(map);
    if (!data) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(map.image as CanvasImageSource, 0, 0, 64, 64);
      data = ctx.getImageData(0, 0, 64, 64);
      pixels.set(map, data);
      map.updateMatrix();
    }
    const p = map.transformUv(uv.clone());
    const offset = 4 * (MathUtils.clamp(Math.floor(p.x * 64), 0, 63)
      + 64 * MathUtils.clamp(Math.floor(p.y * 64), 0, 63));
    const [r, g, b] = data.data.subarray(offset, offset + 3);
    return albedo.multiply(new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace));
  };
}

// A single diffuse bounce for the static room. Each rectangular patch sends upward
// the mean reflected radiance of its visible samples: albedo × irradiance / π.
export function addDeskReflection(room: Group, desk: Group, tabletop: Mesh, beam: SpotLight) {
  room.updateMatrixWorld(true);
  const origin = beam.getWorldPosition(new Vector3());
  const axis = beam.target.getWorldPosition(new Vector3()).sub(origin).normalize();
  const outer = Math.cos(beam.angle), inner = Math.cos(beam.angle * (1 - beam.penumbra));
  const bounds = new Box3().setFromObject(tabletop);
  const columns = 4, rows = 3, strata = 4;
  const width = (bounds.max.x - bounds.min.x) / columns;
  const depth = (bounds.max.z - bounds.min.z) / rows;
  const sample = surfaceSampler();
  const ray = new Raycaster();
  const surfaces: Mesh[] = [tabletop];
  desk.traverse(part => {
    if (part instanceof Mesh && part.castShadow && part.material instanceof MeshStandardMaterial
        && !part.material.transparent) surfaces.push(part);
  });
  const patches: { light: RectAreaLight; intensity: number }[] = [];
  RectAreaLightUniformsLib.init();
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const x = bounds.min.x + col * width, z = bounds.min.z + row * depth;
      const radiance = new Color(0);
      for (let j = 0; j < strata; j++) {
        for (let i = 0; i < strata; i++) {
          const direction = new Vector3(x + (i + 0.5) * width / strata, bounds.max.y,
            z + (j + 0.5) * depth / strata).sub(origin);
          const distance = direction.length();
          direction.divideScalar(distance);
          const cone = MathUtils.smoothstep(direction.dot(axis), outer, inner);
          if (cone === 0) continue;
          ray.set(origin, direction);
          ray.far = distance + 0.002;
          const hit = ray.intersectObjects(surfaces, false)[0];
          // Raised objects intercept the beam before it can reach this patch.
          if (!hit || hit.point.y > bounds.max.y + 0.009) continue;
          const material = (hit.object as Mesh).material as MeshStandardMaterial;
          const irradiance = beam.intensity * cone * Math.max(0, -direction.y) / hit.distance ** 2;
          radiance.add(sample(material, hit.uv).multiply(beam.color).multiplyScalar(irradiance / Math.PI));
        }
      }
      radiance.multiplyScalar(1 / (strata * strata));
      const peak = Math.max(radiance.r, radiance.g, radiance.b);
      if (peak < 0.005) continue;
      const patch = new RectAreaLight(radiance.multiplyScalar(1 / peak), peak, width, depth);
      patch.position.set(x + width / 2, bounds.max.y + 0.008, z + depth / 2);
      patch.rotation.x = Math.PI / 2;
      room.add(patch);
      patches.push({ light: patch, intensity: peak });
    }
  }
  return (output: number) => {
    for (const { light, intensity } of patches) light.intensity = intensity * output;
  };
}
