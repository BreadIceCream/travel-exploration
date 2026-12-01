import {
  ACESFilmicToneMapping, Color, DepthTexture, Group, HalfFloatType, MathUtils, Matrix4,
  PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, UnsignedByteType, type Texture,
  Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { loosePrint, standingAlbum, type Album } from "./albums/albums";
import { albumSize } from "./albums/print-dimensions";
import { createZ50, kitLens } from "./scene/camera-model";
import { contactShadow, contactShadowTexture } from "./scene/geometry";
import { createMapPaper, inspectMap } from "./map/map-paper";
import { loadItinerary, type MapItinerary } from "./map/map-itinerary";
import { fabricBump, fineGrain, roomWood } from "./scene/materials";
import { createRoom, memoryCard } from "./scene/room";
import { icedCoffee } from "./scene/accessories";
import { backWallZ } from "./scene/dimensions";
import { loadImage } from "./scene/images";
import { addDeskReflection } from "./scene/reflected-light";
import { createLamp } from "./scene/lamp";
import { createLaptop } from "./scene/laptop";
import { bindDeskControls, initialBrightness } from "./interaction/controls";
import { ease, inspectDesk, type Inspection } from "./interaction/inspection";
import { inspectPrint } from "./interaction/photo-inspection";
import { inspectAlbum } from "./albums/album-inspection";
import { albumSpreads } from "./albums/album-spreads";
import { inspectAlbumPhoto, mountedAlbumPhoto, projectAlbumPhoto, type AlbumPhoto } from "./albums/album-photo";
import { readingFocus } from "./interaction/reading-focus";
import { createPhotoGallery, type GalleryAlbum } from "./albums/photo-gallery";

type GalleryOpening = {
  item: Inspection;
  book: Inspection;
  album: GalleryAlbum;
  index: number;
  photo?: AlbumPhoto;
  scheduled: boolean;
};

const stage = document.querySelector<HTMLElement>("#desk")!;
const status = document.querySelector<HTMLElement>("#status")!;
// Object positions are measured from the centre of the back edge, towards the seat.
const printSlots = [
  { x: -0.366, z: 0.460, yaw: 0.27 }, { x: 0.428, z: 0.257, yaw: -0.32 },
  { x: 0.337, z: 0.353, yaw: 0.21 },
  { x: 0.419, z: 0.448, yaw: -0.34, layer: 0 },
  { x: 0.377, z: 0.480, yaw: 0.31, layer: 1 },
  { x: 0.407, z: 0.517, yaw: -0.12, layer: 2 },
];

const albumSlots = [
  { x: -0.280, z: 0.127, yaw: -0.53 },
  { x: -0.200, z: 0.119, yaw: -0.44 },
  { x: -0.118, z: 0.120, yaw: -0.35 },
  { x: -0.036, z: 0.126, yaw: -0.21 },
];

async function fetchAlbums(): Promise<Album[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}trip-albums.json`);
  if (!response.ok) throw new Error(`无法读取相册配置（${response.status}）`);
  return response.json();
}

function position(object: Group, target: Group, x: number, z: number, yaw = 0, y = 0) {
  object.position.set(x, y, z);
  object.rotation.y = yaw;
  target.add(object);
  return object;
}

async function buildDesk(
  albums: Album[], mapImage: HTMLImageElement, itinerary: MapItinerary | undefined, upload: (texture: Texture) => void,
) {
  const selectedPhotos = albums.flatMap((album) => album.photos).filter((photo) => photo.print).slice(0, printSlots.length);
  const visibleAlbums = albums.slice(0, albumSlots.length).map(album => ({ album, spreads: albumSpreads(album) }));
  const openingPhotos = visibleAlbums.flatMap(({ album, spreads }) => [album.photos[0], ...spreads[0]]);
  const photoUrls = new Set([...selectedPhotos, ...openingPhotos].flatMap(photo => photo ? [photo.url] : []));
  const [entries, { furniture, floor }] = await Promise.all([
    Promise.all([...photoUrls].map(async url => [url, await loadImage(url)] as const)),
    roomWood(),
  ]);
  const images = new Map(entries);
  const prints = selectedPhotos.map(photo => images.get(photo.url) ?? null);
  const fine = fineGrain(3);
  const cloth = fabricBump();
  const { room, tabletop, roomFill } = createRoom(fine, furniture, floor, cloth);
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

  const printedMap = createMapPaper(mapImage, itinerary);
  const paper = position(printedMap.paper, desk, 0.021, 0.431, -0.048);
  const mapShadow = contactShadow(desk, ao, 0.021, 0.431, 0.43, 0.30);
  mapShadow.rotation.y = paper.rotation.y;
  const items = [inspectMap(printedMap, mapShadow)];
  for (const [index, { album, spreads }] of visibleAlbums.entries()) {
    const { x, z, yaw } = albumSlots[index];
    const { thickness, height, depth } = albumSize;
    const volume = standingAlbum(album, cloth, thickness, height, depth, images, spreads, upload);
    const shadow = contactShadow(desk, ao, x, z, thickness + 0.030, depth + 0.026);
    shadow.rotation.y = yaw;
    position(volume.book, desk, x, z, yaw, height / 2);
    items.push(inspectAlbum(volume, shadow));
  }
  const lamp = createLamp(new Vector3(0.424, 0, 0.216));
  place(lamp.lamp, -0.439, 0.208, 0, 0.18, 0.16);
  place(createLaptop(prints[0] ?? null), 0.185, 0.163, -0.085, 0.32, 0.225);

  place(createZ50(fine, cloth), -0.346, 0.329, 0.25, 0.16, 0.12);
  const telephoto = place(kitLens(true, fine), -0.246, 0.264, 0.14, 0.088, 0.087, 0.0054);
  telephoto.rotateX(-Math.PI / 2);
  telephoto.rotateZ(Math.PI);
  position(memoryCard(), desk, -0.223, 0.555, 0.24);

  for (const [index, image] of prints.entries()) {
    const { x, z, yaw, layer } = printSlots[index];
    const pressed = layer !== undefined && index + 1 < prints.length && printSlots[index + 1].layer === layer + 1;
    const print = position(loosePrint(image, selectedPhotos[index].caption, layer ?? 0, pressed), desk, x, z, yaw);
    items.push(inspectPrint(print, pressed));
  }
  place(icedCoffee(), 0.413, 0.080, 0.31, 0.11, 0.11);
  const setReflection = addDeskReflection(room, desk, tabletop, lamp.beam);
  return { room, roomFill, lamp, setReflection, printedMap, items, images };
}

async function start() {
  const [albums, map, itinerary] = await Promise.all([
    fetchAlbums(),
    loadImage(`${import.meta.env.BASE_URL}assets/china-map.webp`),
    loadItinerary().catch(error => { console.warn("无法在地图上绘制行程", error); }),
  ]);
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
  const { room, roomFill, lamp, setReflection, printedMap, items, images } =
    await buildDesk(albums, map, itinerary || undefined, texture => renderer.initTexture(texture));
  const { paper } = printedMap;
  scene.add(room);

  const supportsFloat = renderer.extensions.has("EXT_color_buffer_float");
  const target = new WebGLRenderTarget(1, 1, {
    type: supportsFloat ? HalfFloatType : UnsignedByteType,
    depthTexture: new DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const contact = supportsFloat ? new GTAOPass(scene, camera) : undefined;
  if (contact) {
    contact.updateGtaoMaterial({ radius: 0.075, thickness: 0.028, samples: 16, distanceFallOff: 0.85 });
    contact.blendIntensity = 0.65;
    composer.addPass(contact);
  }
  const focus = readingFocus(camera);
  composer.addPass(focus);
  composer.addPass(new OutputPass());

  const canvas = renderer.domElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const inspection = inspectDesk(camera, reduceMotion);
  const gallery = createPhotoGallery(images, reduceMotion);
  const paperView = new Matrix4();
  const filledRoom = roomFill.intensity;
  const environmentIntensity = scene.environmentIntensity;
  let frame = 0;
  let wasOn = true;
  let adaptation: Animation | undefined;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let pixelRatio = 0;
  let pendingGallery: GalleryOpening | undefined;

  stage.append(canvas);
  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function openGalleryAfterInspection(book: Inspection, album: GalleryAlbum, index: number, item = book, photo?: AlbumPhoto) {
    pendingGallery = { book, item, album, index, photo, scheduled: false };
    gallery.prepare(album, index);
  }

  function closeInspection() {
    pendingGallery = undefined;
    inspection.close();
    requestDraw();
  }

  function showAlbumGallery(opening: GalleryOpening) {
    const { book, album, index, photo } = opening;
    const paging = book.paging;
    if (!paging) return;
    let held = photo;
    let spreadReady = Promise.resolve();
    void gallery.show(album, index, {
      isCurrent() {
        if (pendingGallery !== opening) return false;
        if (!paging.isBusy) return true;
        pendingGallery = undefined;
        return false;
      },
      openingSource: photo ? () => projectAlbumPhoto(photo, camera, canvas) : undefined,
      onPhoto(current) {
        if (held && held.url !== current.url) {
          inspection.restoreAlbumPhoto();
          held = undefined;
          requestDraw();
        }
        spreadReady = paging.showSpread(current.spread).then(changed => {
          if (changed) requestDraw();
        }, error => console.error(error));
      },
      async closingSource(current) {
        await spreadReady;
        if (held) return projectAlbumPhoto(held, camera, canvas);
        const mounted = mountedAlbumPhoto(book.object, current.url);
        if (!mounted || !inspection.inspectAlbumPhoto(album => inspectAlbumPhoto(mounted, album), true)) return;
        held = mounted;
        requestDraw();
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        return projectAlbumPhoto(mounted, camera, canvas);
      },
      onClose() {
        pendingGallery = undefined;
        paging.warmNeighbors();
        if (held) closeInspection();
      },
    });
  }

  function draw(now: number) {
    frame = 0;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    camera.aspect = width / height;
    const ratio = Math.min(window.devicePixelRatio, 2, Math.sqrt(3200000 / (width * height)));
    if (width !== viewportWidth || height !== viewportHeight || ratio !== pixelRatio) {
      viewportWidth = width;
      viewportHeight = height;
      pixelRatio = ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      // Contact shading can use a smaller buffer while the colour pass stays full resolution.
      contact?.setSize(Math.max(1, Math.round(width * ratio * 0.72)), Math.max(1, Math.round(height * ratio * 0.72)));
    }
    const { active, progress, moved, moving } = inspection.update(now);
    const focalSurface = active?.focus;
    const raised = focalSurface ? ease(progress) : 0;
    focus.enabled = raised > 0.15;
    if (focus.enabled && active && focalSurface) {
      active.object.updateWorldMatrix(true, false);
      const view = paperView.multiplyMatrices(camera.matrixWorldInverse, active.object.matrixWorld).elements;
      const uniforms = focus.uniforms;
      const lengthAxis = focalSurface.plane === "xy" ? 6 : 10;
      uniforms.paperDepth.value = -view[14] + Math.abs(view[2]) * focalSurface.width / 2
        + Math.abs(view[lengthAxis]) * focalSurface.length / 2 + 0.008;
      // The first render pass writes to readBuffer before the effects swap the colour targets.
      const { readBuffer } = composer;
      uniforms.tDepth.value = readBuffer.depthTexture;
      uniforms.resolution.value.set(readBuffer.width, readBuffer.height);
      uniforms.strength.value = 0.021 * readBuffer.height * MathUtils.smoothstep(raised, 0.15, 1);
    }
    if (moved) renderer.shadowMap.needsUpdate = true;
    composer.render();
    updateFocusTargets();
    if (pendingGallery && pendingGallery.item === active && progress === 1 && !moving && !pendingGallery.scheduled) {
      const opening = pendingGallery;
      opening.scheduled = true;
      // Paint the fully opened book before the preview, with a short pause to register the spread.
      requestAnimationFrame(() => {
        if (pendingGallery !== opening) return;
        window.setTimeout(() => {
          if (pendingGallery === opening) showAlbumGallery(opening);
        }, opening.photo || reduceMotion.matches ? 0 : 350);
      });
    }
    if (moving) requestDraw();
  }

  function setLamp(on: boolean, brightness: number) {
    setReflection(lamp.updateControls(on, brightness));
    if (on !== wasOn) {
      roomFill.intensity = filledRoom * (on ? 1 : 0.26);
      scene.environmentIntensity = environmentIntensity * (on ? 1 : 0.26);
      adaptation?.cancel();
      if (!on && !reduceMotion.matches) {
        adaptation = canvas.animate([
          { filter: "brightness(0.10)", offset: 0 },
          { filter: "brightness(0.10)", offset: 0.07 },
          { filter: "brightness(0.48)", offset: 0.44 },
          { filter: "brightness(1)", offset: 1 },
        ], { duration: 4200, easing: "ease-in-out", fill: "backwards" });
      }
      wasOn = on;
    }
    renderer.shadowMap.needsUpdate = true;
    requestDraw();
  }

  const updateFocusTargets = bindDeskControls({
    stage, canvas, camera, power: lamp.power, dimmer: lamp.dimmer, paper, items,
    activeItem: () => inspection.active,
    onLampChange: setLamp,
    onInspect: item => {
      const opening = inspection.toggle(item);
      if (opening === undefined) return;
      if (opening && item.gallery?.photos.length) openGalleryAfterInspection(item, item.gallery, 0);
      else pendingGallery = undefined;
      requestDraw();
    },
    onClose: closeInspection,
    onPreviewPhoto: (photo) => {
      const book = inspection.active;
      const album = book?.gallery;
      const index = album?.photos.findIndex(entry => entry.url === photo.url) ?? -1;
      if (!book || !album || index < 0) return;
      const lifted = inspection.inspectAlbumPhoto(book => inspectAlbumPhoto(photo, book));
      if (lifted) {
        openGalleryAfterInspection(book, album, index, lifted, photo);
        requestDraw();
      }
    },
    requestDraw,
  });
  setReflection(lamp.updateControls(true, initialBrightness / 100));
  renderer.shadowMap.needsUpdate = true;
  draw(performance.now());
  new ResizeObserver(requestDraw).observe(canvas);
  status.hidden = true;
}

start().catch((error) => {
  console.error(error);
  status.textContent = "暂时无法显示旅行书桌，请用 Chrome 或 Edge 刷新重试。";
});
