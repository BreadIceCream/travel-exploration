import { MathUtils, Quaternion, Vector3, type Group, type PerspectiveCamera } from "three";
import { backWallZ, deskFrontZ } from "../scene/dimensions";
import type { turnAlbumPages } from "../albums/album-turn";
import type { GalleryAlbum } from "../albums/photo-gallery";

const seatedEye = new Vector3(-0.045, 0.515, deskFrontZ + 0.480);
const seatedGaze = new Vector3(-0.095, 0.124, backWallZ + 0.100);

export type Inspection = {
  object: Group;
  openLabel: string;
  closeLabel: string;
  duration: number;
  eye: Vector3;
  gaze: Vector3;
  fov: number;
  cameraProgress: (progress: number) => number;
  apply: (progress: number) => void;
  paging?: ReturnType<typeof turnAlbumPages>;
  gallery?: GalleryAlbum;
  focus?: { width: number; length: number; plane: "xy" | "xz" };
};

export function ease(progress: number, start = 0, end = 1) {
  return MathUtils.smoothstep(progress, start, end);
}

export function objectPose(object: Group, worldPosition: Vector3, rotation: Quaternion) {
  const initialPosition = object.position.clone();
  const initialRotation = object.quaternion.clone();
  const finalPosition = object.parent!.worldToLocal(worldPosition.clone());
  return (progress: number, lift = 0) => {
    object.position.lerpVectors(initialPosition, finalPosition, progress);
    object.position.y += lift;
    object.quaternion.slerpQuaternions(initialRotation, rotation, progress);
  };
}

export function inspectDesk(camera: PerspectiveCamera, reduceMotion: MediaQueryList) {
  const gaze = new Vector3();
  let active: Inspection | undefined;
  let base: Inspection | undefined;
  let progress = 0;
  let from = 0;
  let destination = 0;
  let startedAt = 0;

  function goTo(target: number) {
    from = progress;
    destination = target;
    if (target === 1) active?.paging?.warmNeighbors();
    startedAt = performance.now();
  }

  function restoreAlbum() {
    active = base;
    if (base) progress = from = destination = 1;
    base = undefined;
  }

  return {
    get active() { return active; },
    toggle(item: Inspection) {
      if (active && item !== active) return;
      active = item;
      goTo(1 - destination);
      return destination === 1;
    },
    inspectAlbumPhoto(makeInspection: (album: Inspection) => Inspection, alreadyRaised = false) {
      if (base || !active?.paging?.isOpen || active.paging.isBusy || progress !== 1 || destination !== 1) return;
      base = active;
      active = makeInspection(base);
      progress = alreadyRaised ? 1 : 0;
      active.apply(progress);
      goTo(1);
      return active;
    },
    restoreAlbumPhoto() {
      if (!base) return;
      active?.apply(0);
      restoreAlbum();
    },
    close() {
      if (active && destination) goTo(0);
    },
    update(now: number) {
      const duration = (active?.duration ?? 1) * Math.abs(destination - from);
      const elapsed = !duration || reduceMotion.matches ? 1 : MathUtils.clamp((now - startedAt) / duration, 0, 1);
      const next = MathUtils.lerp(from, destination, elapsed);
      const moved = next !== progress;
      progress = next;
      active?.apply(progress);
      const turningPage = active?.paging?.advance(now, reduceMotion.matches);
      if (elapsed === 1 && destination === 0) restoreAlbum();

      const lean = active?.cameraProgress(progress) ?? 0;
      camera.position.lerpVectors(base?.eye ?? seatedEye, active?.eye ?? seatedEye, lean);
      camera.lookAt(gaze.lerpVectors(base?.gaze ?? seatedGaze, active?.gaze ?? seatedGaze, lean));
      const halfFov = MathUtils.degToRad(MathUtils.lerp(base?.fov ?? 59, active?.fov ?? 59, lean) / 2);
      camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(halfFov) * Math.max(1, 1.55 / camera.aspect)));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return {
        active, progress, moved, moving: elapsed < 1 || turningPage === true,
      };
    },
  };
}
