import { Euler, Group, MathUtils, PlaneGeometry, Quaternion, ShaderChunk, Vector3 } from "three";
import { deskFrontZ } from "../scene/dimensions";
import { horizontal, surface, texture, type contactShadow } from "../scene/geometry";
import { ease, objectPose, type Inspection } from "../interaction/inspection";
import { drawItinerary, type MapItinerary } from "./map-itinerary";

function sharpenMapInk(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const pixels = ctx.getImageData(0, 0, width, height);
  const channel = pixels.data;
  const luminance = new Uint8Array(width * height);
  for (let pixel = 0; pixel < luminance.length; pixel++) {
    const index = 4 * pixel;
    luminance[pixel] = 0.2126 * channel[index] + 0.7152 * channel[index + 1] + 0.0722 * channel[index + 2];
  }

  // Strengthen narrow, dark strokes against the local paper colour.
  // Only darken the stroke side of an edge to avoid bright halos around small type.
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const pixel = y * width + x;
      const nearby = (luminance[pixel - 2] + luminance[pixel + 2]
        + luminance[pixel - 2 * width] + luminance[pixel + 2 * width]) / 4;
      const adjustment = Math.max(-36, 0.82 * (luminance[pixel] - nearby + 3));
      if (adjustment >= 0) continue;
      const index = 4 * pixel;
      channel[index] += adjustment;
      channel[index + 1] += adjustment;
      channel[index + 2] += adjustment;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

export function createMapPaper(image: HTMLImageElement, itinerary?: MapItinerary) {
  const paper = new Group();
  paper.name = "中国地图";
  const aspect = image.naturalWidth / image.naturalHeight;
  const width = Math.min(0.420, 0.297 * aspect);
  const depth = width / aspect;
  const map = texture(image.naturalWidth, image.naturalHeight, (ctx) => {
    ctx.filter = "saturate(1.73) contrast(1.16) brightness(0.69)";
    ctx.drawImage(image, 0, 0);
    if (itinerary) drawItinerary(ctx, image.naturalWidth, image.naturalHeight, itinerary);
  });
  const readingMap = texture(image.naturalWidth, image.naturalHeight, (ctx) => {
    ctx.filter = "contrast(1.08) brightness(0.89)";
    ctx.drawImage(image, 0, 0);
    sharpenMapInk(ctx, image.naturalWidth, image.naturalHeight);
    if (itinerary) drawItinerary(ctx, image.naturalWidth, image.naturalHeight, itinerary);
  });
  const geometry = new PlaneGeometry(width, depth, 92, 68);
  const vertices = geometry.getAttribute("position");
  for (let index = 0; index < vertices.count; index++) {
    const x = vertices.getX(index);
    const y = vertices.getY(index);
    const verticalFold = 0.0025 * Math.exp(-Math.abs(x + width * 0.13) / 0.008);
    const horizontalFold = 0.0019 * Math.exp(-Math.abs(y - depth * 0.15) / 0.006);
    const edge = 0.0024 * Math.abs(2 * x / width) ** 7 * (0.5 + 0.5 * Math.sin(y * 19 + 0.3));
    vertices.setZ(index, 0.0017 + verticalFold + horizontalFold + edge);
  }
  const material = surface("#f1e6d2", { map, roughness: 0.95 });
  const readingMix = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.readingMap = { value: readingMap };
    shader.uniforms.readingMix = readingMix;
    shader.fragmentShader = `uniform sampler2D readingMap;\nuniform float readingMix;\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>",
      ShaderChunk.map_fragment.replace("diffuseColor *= sampledDiffuseColor;",
        "diffuseColor *= mix(sampledDiffuseColor, texture2D(readingMap, vMapUv), readingMix);"));
  };
  const sheet = horizontal(paper, geometry, material);
  sheet.geometry.computeVertexNormals();
  return {
    paper,
    width,
    depth,
    setReadingMix(amount: number) { readingMix.value = amount; },
  };
}

export function inspectMap(map: ReturnType<typeof createMapPaper>, shadow: ReturnType<typeof contactShadow>): Inspection {
  const gaze = new Vector3(0.018, 0.153, 0.465);
  const eye = new Vector3(-0.016, 0, deskFrontZ + 0.187);
  const viewPitch = MathUtils.degToRad(40);
  const levelDistance = Math.hypot(gaze.x - eye.x, gaze.z - eye.z);
  eye.y = gaze.y + levelDistance * Math.tan(viewPitch);
  const viewYaw = Math.atan2(eye.x - gaze.x, eye.z - gaze.z);
  const angle = new Quaternion().setFromEuler(new Euler(Math.PI / 2 - viewPitch, viewYaw, 0, "YXZ"));
  const pose = objectPose(map.paper, gaze, angle);
  return {
    object: map.paper,
    openLabel: "拿起地图",
    closeLabel: "放下地图",
    duration: 850,
    eye,
    gaze,
    fov: 65,
    focus: { width: map.width, length: map.depth, plane: "xz" },
    cameraProgress: ease,
    apply(progress) {
      const amount = ease(progress);
      pose(amount, 0.030 * Math.sin(amount * Math.PI));
      map.setReadingMix(ease(amount, 0.13, 0.92));
      shadow.material.opacity = 0.6 * (1 - ease(amount, 0, 0.3));
      shadow.visible = shadow.material.opacity > 0;
    },
  };
}
