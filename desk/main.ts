import {
  ACESFilmicToneMapping, Color, Group, PCFShadowMap, PerspectiveCamera, PMREMGenerator,
  Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { loadImage, loosePrint, standingAlbum, type Album } from "./albums";
import { createZ50, kitLens } from "./camera-model";
import { contactShadow, contactShadowTexture } from "./geometry";
import { createMapPaper } from "./map-paper";
import { deskWood, fabricBump, fineGrain } from "./materials";
import { createRoom, memoryCard } from "./room";
import { icedCoffee } from "./accessories";
import { backWallZ, deskFrontZ } from "./dimensions";
import { addDeskReflection } from "./reflected-light";
import { createLamp } from "./lamp";
import { createLaptop } from "./laptop";

const stage = document.querySelector<HTMLElement>("#desk")!;
const status = document.querySelector<HTMLElement>("#status")!;
// Object positions are measured from the centre of the back edge, towards the seat.
const printSlots = [
  { x: -0.366, z: 0.460, yaw: 0.27 }, { x: 0.428, z: 0.257, yaw: -0.32 },
  { x: 0.307, z: 0.353, yaw: 0.21 },
  { x: 0.419, z: 0.448, yaw: -0.34, layer: 0 },
  { x: 0.377, z: 0.480, yaw: 0.31, layer: 1 },
  { x: 0.407, z: 0.517, yaw: -0.12, layer: 2 },
];

const albumSlots = [
  { x: -0.276, z: 0.125, yaw: -0.62, thickness: 0.034, height: 0.255, depth: 0.216 },
  { x: -0.155, z: 0.123, yaw: -0.44, thickness: 0.027, height: 0.160, depth: 0.215 },
  { x: -0.063, z: 0.125, yaw: -0.26, thickness: 0.027, height: 0.160, depth: 0.215 },
];

async function fetchAlbums(): Promise<Album[]> {
  const response = await fetch("/trip-albums.json");
  if (!response.ok) throw new Error(`无法读取相册配置（${response.status}）`);
  return response.json();
}

function position(object: Group, target: Group, x: number, z: number, yaw = 0, y = 0) {
  object.position.set(x, y, z);
  object.rotation.y = yaw;
  target.add(object);
  return object;
}

async function buildDesk(albums: Album[], mapImage: HTMLImageElement) {
  const selectedPhotos = albums.flatMap((album) => album.photos).filter((photo) => photo.print).slice(0, printSlots.length);
  const visibleAlbums = albums.slice(0, albumSlots.length);
  const photoUrls = new Set([...selectedPhotos, ...visibleAlbums.flatMap(album => album.photos.slice(0, 1))].map(photo => photo.url));
  const [entries, wood] = await Promise.all([
    Promise.all([...photoUrls].map(async url => [url, await loadImage(url)] as const)),
    deskWood(),
  ]);
  const images = new Map(entries);
  const prints = selectedPhotos.map(photo => images.get(photo.url) ?? null);
  const fine = fineGrain(3);
  const cloth = fabricBump();
  const { room, tabletop } = createRoom(fine, wood, cloth);
  const desk = new Group();
  desk.name = "旅行书桌";
  desk.position.z = backWallZ;
  room.add(desk);

  const ao = contactShadowTexture();
  function place(object: Group, x: number, z: number, yaw: number, shadowWidth: number, shadowDepth: number, y = 0) {
    const shadow = contactShadow(desk, ao, x, z, shadowWidth, shadowDepth);
    shadow.rotation.y = yaw;
    return position(object, desk, x, z, yaw, y);
  }

  place(createMapPaper(mapImage), 0.021, 0.431, -0.048, 0.43, 0.30);
  for (const [index, album] of visibleAlbums.entries()) {
    const { x, z, yaw, thickness, height, depth } = albumSlots[index];
    place(standingAlbum(album, cloth, thickness, height, depth, images.get(album.photos[0]?.url) ?? null),
      x, z, yaw, thickness + 0.030, depth + 0.026);
  }
  const { lamp, beam } = createLamp(new Vector3(0.424, 0, 0.216));
  place(lamp, -0.439, 0.208, 0, 0.18, 0.16);
  place(createLaptop(prints[0] ?? null), 0.185, 0.163, -0.085, 0.32, 0.225);

  place(createZ50(fine, cloth), -0.346, 0.329, 0.25, 0.16, 0.12);
  const telephoto = place(kitLens(true, fine), -0.246, 0.264, 0.14, 0.088, 0.087, 0.0054);
  telephoto.rotateX(-Math.PI / 2);
  telephoto.rotateZ(Math.PI);
  position(memoryCard(), desk, -0.223, 0.555, 0.24);

  for (const [index, image] of prints.entries()) {
    const { x, z, yaw, layer } = printSlots[index];
    const pressed = layer !== undefined && index + 1 < prints.length && printSlots[index + 1].layer === layer + 1;
    position(loosePrint(image, selectedPhotos[index].caption, layer ?? 0, pressed), desk, x, z, yaw);
  }
  place(icedCoffee(), 0.413, 0.080, 0.31, 0.11, 0.11);
  addDeskReflection(room, desk, tabletop, beam);
  return room;
}

async function start() {
  const [albums, map] = await Promise.all([fetchAlbums(), loadImage("/assets/china-map.webp")]);
  if (!map) throw new Error("无法载入中国地图");

  const scene = new Scene();
  scene.background = new Color("#19151a");
  const camera = new PerspectiveCamera(40, 1, 0.032, 9);
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.91;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label",
    "夜里的旅行书桌。台灯照着尼康 Z50、中国地图、冲印照片和竖排相册，桌子左侧靠床，墙上装有书架，旁边的 13 英寸 MacBook Air 屏幕显示《往西的夜车》的歌词。");
  const environment = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(environment, 0.045).texture;
  scene.environmentIntensity = 0.22;
  environment.dispose();
  pmrem.dispose();
  scene.add(await buildDesk(albums, map));

  // Contact shading is useful for the small gaps beneath fabric, books and hardware.
  // Keep the direct render path for devices without floating-point colour attachments.
  let composer: EffectComposer | undefined;
  if (renderer.extensions.has("EXT_color_buffer_float")) {
    composer = new EffectComposer(renderer);
    composer.renderTarget1.samples = composer.renderTarget2.samples = Math.min(4, renderer.capabilities.maxSamples);
    composer.addPass(new RenderPass(scene, camera));
    const contact = new GTAOPass(scene, camera);
    contact.updateGtaoMaterial({ radius: 0.075, thickness: 0.028, samples: 16, distanceFallOff: 0.85 });
    contact.blendIntensity = 0.65;
    composer.addPass(contact);
    composer.addPass(new OutputPass());
  }

  stage.append(renderer.domElement);
  function draw() {
    const { clientWidth: width, clientHeight: height } = renderer.domElement;
    if (!width || !height) return;
    camera.aspect = width / height;
    // Keep the observer at the seat on every screen. Adapt the field of view
    // on narrow canvases rather than moving the seat into the room.
    const seatedFov = 59 * Math.PI / 180;
    camera.fov = 2 * Math.atan(Math.tan(seatedFov / 2) * Math.max(1, 1.55 / camera.aspect)) * 180 / Math.PI;
    camera.position.set(-0.045, 0.515, deskFrontZ + 0.530);
    camera.lookAt(-0.146, 0.103, backWallZ + 0.100);
    camera.updateProjectionMatrix();
    const pixelRatio = Math.min(window.devicePixelRatio, 2, Math.sqrt(3200000 / (width * height)));
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    composer?.setPixelRatio(pixelRatio);
    composer?.setSize(width, height);
    renderer.shadowMap.needsUpdate = true;
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  draw();
  new ResizeObserver(draw).observe(renderer.domElement);
  status.hidden = true;
}

start().catch((error) => {
  console.error(error);
  status.textContent = "暂时无法显示旅行书桌，请用 Chrome 或 Edge 刷新重试。";
});
