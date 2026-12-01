import { AtlasMap } from "./atlas.js";
import atlasConfig from "./legacy/atlas-config.json" with { type: "json" };

const { route, photoConfig } = atlasConfig;
const select = (id) => document.getElementById(id);
const atlas = select("atlas");
const scene = select("scene");
const lightbox = select("lightbox");
const visual = select("lightbox-visual");
const overviewToggle = select("overview-toggle");
const previousPhoto = select("previous-photo");
const nextPhoto = select("next-photo");

const albums = new Map(Object.entries(photoConfig.albums).map(([id, album]) => {
  const folder = new URL(photoConfig.folders[album.folder] ?? "", photoConfig.root);
  const photos = album.photos.map((photo) => ({
    ...photo,
    src: new URL(photo.file, folder).href,
  }));
  return [id, photos];
}));
const photosFor = (station) => albums.get(station.id) ?? [];

const state = { current: -1, farthest: -1, overview: false, revealed: new Set(), photo: 0 };
let photoOpener = null;
let touchStart = null;

const pins = route.map((station, index) => {
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "pin";
  pin.dataset.label = station.label;
  pin.innerHTML = '<span class="pin-ring" aria-hidden="true"></span><span class="pin-dot" aria-hidden="true"></span><span class="pin-label" aria-hidden="true"></span>';
  pin.addEventListener("click", () => visit(index));
  select("pins").append(pin);
  return pin;
});

const map = new AtlasMap(atlas, select("terrain"), select("trail"), pins, route);

function makePhoto(photo, disclose = false) {
  const frame = document.createElement("div");
  frame.className = "photo-window";
  const showPlaceholder = (message) => {
    const placeholder = document.createElement("span");
    placeholder.className = "photo-unavailable";
    placeholder.textContent = message;
    frame.replaceChildren(placeholder);
  };

  if (photo.src.startsWith("file:") && location.protocol !== "file:") {
    showPlaceholder("在本机打开页面查看原片");
    return frame;
  }

  const image = document.createElement("img");
  image.className = "photo-file";
  image.alt = disclose ? (photo.alt ?? photo.caption) : "";
  image.draggable = false;
  image.addEventListener("error", () => showPlaceholder("照片暂不可用"), { once: true });
  image.src = photo.src;
  frame.append(image);
  return frame;
}

function visit(index) {
  if (index < 0 || index >= route.length || index > state.farthest + 1) return;
  const extend = index > state.farthest;
  state.current = index;
  state.farthest = Math.max(state.farthest, index);
  state.overview = false;
  if (!photosFor(route[index]).length) discover(index);
  render(extend);
  scene.querySelector("h1").focus({ preventScroll: true });
}

function openOverview(active, focusHeading = false) {
  state.overview = active;
  render();
  if (focusHeading) scene.querySelector("h1").focus({ preventScroll: true });
}

function render(animate = false) {
  const current = route[state.current];
  atlas.dataset.mode = state.overview ? "overview" : current ? "station" : "intro";
  atlas.dataset.terrain = current?.terrain ?? "plateau";
  overviewToggle.setAttribute("aria-pressed", String(state.overview));
  select("overview-label").textContent = state.overview ? "返回探索" : "路线全图";
  select("footer-hint").textContent = current ? "点亮的站点可以回访。" : "点亮起点，沿路线探索。";

  if (state.overview) {
    scene.innerHTML = '<div class="overview-copy"><span class="scene-rule" aria-hidden="true"></span><h1 tabindex="-1">走过的路</h1><p></p></div>';
    scene.querySelector("p").textContent = current ? "选择一个亮点，继续走或再看一眼。" : "第一处亮点等你来点。";
  } else if (!current) {
    scene.innerHTML = '<div class="intro"><span class="scene-rule" aria-hidden="true"></span><h1 tabindex="-1">从这里<br>出发</h1><p>沿着地图走，打开每一站的旅行照片。</p><button class="action" type="button">点亮起点 <span aria-hidden="true">↗</span></button></div>';
    scene.querySelector("button").addEventListener("click", () => visit(0));
  } else {
    renderStation(current);
  }

  updateDiscovery();
  map.setProgress(state.farthest, animate);
}

function renderStation(station) {
  scene.innerHTML = '<div class="station"><span class="scene-rule" aria-hidden="true"></span><h1 tabindex="-1"></h1><p class="station-meta"></p><div class="photo-composition"></div><button class="action" type="button"></button></div>';
  scene.querySelector("h1").textContent = station.title;
  const composition = scene.querySelector(".photo-composition");
  composition.classList.toggle("is-city", station.terrain === "city");

  const photos = photosFor(station);
  if (!photos.length) {
    composition.innerHTML = '<p class="station-empty">这站的照片待补</p>';
  }
  photos.slice(0, 2).forEach((photo, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `photo-frame ${index === 0 ? "main-photo" : "support-photo"}`;
    const albumLabel = `查看 ${photos.length} 张照片`;
    button.setAttribute("aria-label", index === 0 ? albumLabel : "从第二张打开相册");
    button.append(makePhoto(photo));
    if (index === 0) {
      const label = document.createElement("span");
      label.className = "photo-affordance";
      label.textContent = albumLabel;
      button.append(label);
    }
    const cross = document.createElement("span");
    cross.className = "photo-cross";
    cross.setAttribute("aria-hidden", "true");
    cross.textContent = "+";
    button.append(cross);
    button.addEventListener("click", () => openPhoto(index, button));
    composition.append(button);
  });

  const last = state.current === route.length - 1;
  const action = scene.querySelector(".action");
  action.innerHTML = last ? '回看路线 <span aria-hidden="true">↖</span>' : '沿线前进 <span aria-hidden="true">↗</span>';
  action.addEventListener("click", () => {
    if (last) openOverview(true, true);
    else visit(state.current + 1);
  });
}

function updateDiscovery() {
  select("discovery").querySelector("strong").textContent = state.revealed.size;
  pins.forEach((pin, index) => {
    const station = route[index];
    const frontier = index === state.farthest + 1;
    const known = state.revealed.has(index);
    pin.hidden = index > state.farthest + 1;
    pin.dataset.kind = frontier ? "next" : "revisit";
    if (index === state.current && !state.overview) pin.setAttribute("aria-current", "location");
    else pin.removeAttribute("aria-current");
    pin.querySelector(".pin-label").textContent = known ? station.place : "";
    pin.setAttribute("aria-label", frontier
      ? (index === 0 ? "点亮地图起点" : "前往下一站")
      : (known ? `回访${station.place}` : `回访第 ${index + 1} 站`));
  });

  const metadata = scene.querySelector(".station-meta");
  if (metadata) {
    const current = route[state.current];
    metadata.textContent = state.revealed.has(state.current)
      ? [current.place, current.date ?? "行程预览"].join("　")
      : "地点待发现";
  }
}

function discover(index) {
  if (state.revealed.has(index)) return;
  state.revealed.add(index);
  select("announcement").textContent = `已发现${route[index].place}`;
}

function openPhoto(index, opener) {
  photoOpener = opener;
  discover(state.current);
  updateDiscovery();
  showPhoto(index);
  lightbox.showModal();
}

function showPhoto(index) {
  const station = route[state.current];
  const photos = photosFor(station);
  const photo = photos[index];
  if (!photo) return;
  state.photo = index;
  select("photo-title").textContent = photo.caption;
  select("photo-date").textContent = photo.date ?? station.date ?? "";
  select("photo-counter").textContent = `${index + 1} / ${photos.length}`;
  visual.replaceChildren(makePhoto(photo, true));
  const focused = document.activeElement;
  previousPhoto.disabled = index === 0;
  nextPhoto.disabled = index === photos.length - 1;
  if (focused === previousPhoto && previousPhoto.disabled) nextPhoto.focus();
  if (focused === nextPhoto && nextPhoto.disabled) previousPhoto.focus();
}

overviewToggle.addEventListener("click", () => openOverview(!state.overview));
select("close-photo").addEventListener("click", () => lightbox.close());
previousPhoto.addEventListener("click", () => showPhoto(state.photo - 1));
nextPhoto.addEventListener("click", () => showPhoto(state.photo + 1));
lightbox.addEventListener("close", () => {
  touchStart = null;
  photoOpener?.focus({ preventScroll: true });
});
lightbox.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  showPhoto(state.photo + (event.key === "ArrowRight" ? 1 : -1));
});
visual.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch" || !event.isPrimary) return;
  touchStart = { x: event.clientX, y: event.clientY };
  visual.setPointerCapture(event.pointerId);
});
visual.addEventListener("pointerup", (event) => {
  if (!touchStart || !event.isPrimary) return;
  const dx = event.clientX - touchStart.x;
  const dy = event.clientY - touchStart.y;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) showPhoto(state.photo + (dx < 0 ? 1 : -1));
  touchStart = null;
});
visual.addEventListener("pointercancel", () => { touchStart = null; });

render();
