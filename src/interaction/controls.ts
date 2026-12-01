import { MathUtils, Raycaster, Vector2, Vector3, type Group, type Object3D, type PerspectiveCamera } from "three";
import type { Inspection } from "./inspection";
import { albumPhotoAt, findAlbumPhoto, type AlbumPhoto } from "../albums/album-photo";

export const initialBrightness = 50;
const minimumBrightness = 6;

type DeskControls = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  power: Group;
  dimmer: Group;
  paper: Group;
  items: Inspection[];
  activeItem: () => Inspection | undefined;
  onLampChange: (on: boolean, brightness: number) => void;
  onInspect: (item: Inspection) => void;
  onClose: () => void;
  onPreviewPhoto: (photo: AlbumPhoto) => void;
  requestDraw: () => void;
};

export function bindDeskControls({
  stage, canvas, camera, power, dimmer, paper, items, activeItem, onLampChange, onInspect, onClose, onPreviewPhoto, requestDraw,
}: DeskControls) {
  const powerFocus = document.querySelector<HTMLButtonElement>("#power-focus")!;
  const dimmerFocus = document.querySelector<HTMLElement>("#dimmer-focus")!;
  const mapFocus = document.querySelector<HTMLButtonElement>("#map-focus")!;
  const byObject = new Map<Object3D, Inspection>(items.map((item) => [item.object, item]));
  const clickable = [power, dimmer, ...byObject.keys()];
  const ray = new Raycaster();
  const pointer = new Vector2();
  const projected = new Vector3();
  const hitPoint = new Vector3();
  let hitPart: Object3D | null = null;
  let on = true;
  let brightness = initialBrightness;
  let pressed: { pointerId: number; hit: Object3D | undefined; x: number; y: number } | undefined;
  let drag: { pointerId: number; x: number; brightness: number } | undefined;

  function updateLamp() {
    onLampChange(on, brightness / 100);
  }

  function setBrightness(value: number) {
    const next = Math.round(MathUtils.clamp(value, minimumBrightness, 100));
    if (next === brightness) return;
    brightness = next;
    dimmerFocus.setAttribute("aria-valuenow", String(brightness));
    updateLamp();
  }

  function togglePower() {
    on = !on;
    powerFocus.setAttribute("aria-pressed", String(on));
    updateLamp();
  }

  function pick(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    hitPart = null;
    if (event.clientX < rect.left || event.clientX >= rect.right
      || event.clientY < rect.top || event.clientY >= rect.bottom) return;
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
    ray.setFromCamera(pointer, camera);
    const active = activeItem();
    const candidates = active?.paging?.isOpen ? [active.object] : active ? [power, dimmer, active.object] : clickable;
    const intersection = ray.intersectObjects(candidates)[0];
    if (intersection) hitPoint.copy(intersection.point);
    hitPart = intersection?.object ?? null;
    let object: Object3D | null = hitPart;
    while (object) {
      if (object === power || object === dimmer || object === active?.object || byObject.has(object)) return object;
      object = object.parent;
    }
    if (event.pointerType !== "touch" || active) return;

    // The physical controls occupy only a few pixels on a phone.
    let nearest: Group | undefined;
    let nearestDistance = 14;
    for (const control of [power, dimmer]) {
      control.getWorldPosition(projected).project(camera);
      const dx = (projected.x - pointer.x) * rect.width / 2;
      const dy = (projected.y - pointer.y) * rect.height / 2;
      const distance = Math.hypot(dx, dy);
      if (distance < nearestDistance) {
        nearest = control;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  function actionFor(hit: Object3D | undefined) {
    const active = activeItem();
    if (!hit && active?.paging?.isOpen) return { title: active.closeLabel, cursor: "pointer", run: onClose };
    const item = hit === active?.object ? active : hit && byObject.get(hit);
    if (!item) return;
    const paging = item === active ? item.paging : undefined;
    if (!paging?.isOpen) return { title: item === active ? item.closeLabel : item.openLabel, cursor: "pointer", run: () => onInspect(item) };

    const photo = findAlbumPhoto(hitPart, item.object);
    if (photo && !paging.isBusy) {
      return { title: "取出照片查看", cursor: "zoom-in", run: () => onPreviewPhoto(photo) };
    }
    const action = paging.actionAt(hitPoint);
    if (!action) return;
    if (paging.isBusy) return { title: "正在翻页", cursor: "progress" };
    if (paging.canTurn(action)) {
      return { title: action > 0 ? "下一跨页" : "上一跨页", cursor: "pointer", run: () => paging.request(action, requestDraw) };
    }
    return { title: action > 0 ? "已到末页" : "已到首页", cursor: "" };
  }

  powerFocus.addEventListener("click", togglePower);
  dimmerFocus.setAttribute("aria-valuemin", String(minimumBrightness));
  dimmerFocus.setAttribute("aria-valuenow", String(brightness));
  dimmerFocus.addEventListener("keydown", (event) => {
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        setBrightness(brightness - 5);
        break;
      case "ArrowRight":
      case "ArrowUp":
        setBrightness(brightness + 5);
        break;
      case "Home":
        setBrightness(minimumBrightness);
        break;
      case "End":
        setBrightness(100);
        break;
      default:
        return;
    }
    event.preventDefault();
  });
  document.addEventListener("keydown", (event) => {
    const active = activeItem();
    if (event.key === "Escape" && active) onClose();
    if (!active?.paging?.isOpen) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    active.paging.request(event.key === "ArrowLeft" ? -1 : 1, requestDraw);
    event.preventDefault();
  });

  stage.addEventListener("pointermove", (event) => {
    if (drag?.pointerId === event.pointerId) {
      setBrightness(drag.brightness + event.clientX - drag.x);
      return;
    }
    if (event.pointerType === "touch") return;
    const hit = pick(event);
    const action = actionFor(hit);
    stage.style.cursor = hit === dimmer ? "ew-resize" : hit === power ? "pointer" : action?.cursor ?? "";
    stage.title = hit === dimmer ? "左右拖动调节亮度" : hit === power ? "开关台灯" :
      action?.title ?? "";
  });

  stage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const hit = pick(event);
    pressed = { pointerId: event.pointerId, hit, x: event.clientX, y: event.clientY };
    if (hit !== dimmer) return;
    drag = { pointerId: event.pointerId, x: event.clientX, brightness };
    canvas.setPointerCapture(event.pointerId);
  });

  stage.addEventListener("pointerup", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const down = pressed;
    pressed = undefined;
    if (drag?.pointerId === event.pointerId) {
      drag = undefined;
      return;
    }
    const hit = pick(event);
    if (!down || down.pointerId !== event.pointerId || hit !== down.hit) return;
    if (!hit && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) return;
    if (hit === power) togglePower();
    actionFor(hit)?.run?.();
  });

  stage.addEventListener("lostpointercapture", () => { drag = undefined; });
  stage.addEventListener("pointercancel", () => { pressed = undefined; drag = undefined; });
  const focusTargets = new Map<Object3D, HTMLElement>([[power, powerFocus], [dimmer, dimmerFocus]]);
  for (const item of items) {
    const button = item.object === paper ? mapFocus : document.createElement("button");
    button.type = "button";
    button.className = "object-focus";
    button.hidden = true;
    button.setAttribute("aria-label", item.openLabel);
    if (button !== mapFocus) canvas.before(button);
    button.addEventListener("click", () => onInspect(item));
    focusTargets.set(item.object, button);
  }
  let availablePhotos: AlbumPhoto[] = [];
  const photoButtons = [0, 1].map(index => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "object-focus";
    button.hidden = true;
    button.addEventListener("click", () => {
      const photo = availablePhotos[index];
      if (!photo) return;
      if (activeItem()?.object === photo.object) onClose();
      else onPreviewPhoto(photo);
    });
    canvas.before(button);
    return button;
  });
  return () => {
    const active = activeItem();
    const { offsetLeft, offsetTop, clientWidth, clientHeight } = canvas;
    function positionFocus(element: HTMLElement, object: Object3D, label?: string) {
      object.getWorldPosition(projected).project(camera);
      element.hidden = Math.abs(projected.x) >= 1 || Math.abs(projected.y) >= 1 || Math.abs(projected.z) >= 1;
      if (element.hidden) return;
      if (label && element.getAttribute("aria-label") !== label) element.setAttribute("aria-label", label);
      element.style.left = `${offsetLeft + (projected.x + 1) * clientWidth / 2}px`;
      element.style.top = `${offsetTop + (1 - projected.y) * clientHeight / 2}px`;
    }
    for (const [object, element] of focusTargets) {
      if (active && object !== active.object) {
        element.hidden = true;
        continue;
      }
      const item = byObject.get(object);
      positionFocus(element, object, item && (item === active ? item.closeLabel : item.openLabel));
    }
    availablePhotos = [];
    const held = active && albumPhotoAt(active.object);
    if (held) availablePhotos.push(held);
    else if (active?.paging?.isOpen && !active.paging.isBusy) {
      active.object.traverse(object => {
        const photo = albumPhotoAt(object);
        if (photo) availablePhotos.push(photo);
      });
    }
    for (const [index, button] of photoButtons.entries()) {
      const photo = availablePhotos[index];
      if (photo) positionFocus(button, photo.object, held ? "放回相册" : `取出照片 · ${photo.caption}`);
      else button.hidden = true;
    }
  };
}
