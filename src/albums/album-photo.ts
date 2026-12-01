import { Matrix4, MathUtils, Quaternion, Vector3, type Group, type Object3D, type PerspectiveCamera } from "three";
import { ease, objectPose, type Inspection } from "../interaction/inspection";
import type { Photo } from "./albums";
import { printThickness } from "./print-dimensions";

export type AlbumPhoto = { object: Group; caption: string; url: string; width: number; height: number };
const photos = new WeakMap<Object3D, AlbumPhoto>();

export function registerAlbumPhoto(object: Group, photo: Photo, width: number, height: number) {
  photos.set(object, { object, caption: photo.caption, url: photo.url, width, height });
}

export function albumPhotoAt(object: Object3D) {
  return photos.get(object);
}

export function mountedAlbumPhoto(book: Group, url: string) {
  let match: AlbumPhoto | undefined;
  book.traverseVisible(object => {
    const photo = photos.get(object);
    if (photo?.url === url) match = photo;
  });
  return match;
}

export function findAlbumPhoto(object: Object3D | null, root: Object3D): AlbumPhoto | undefined {
  for (let part = object; part && part !== root; part = part.parent) {
    const photo = photos.get(part);
    if (photo) return photo;
  }
}

export function projectAlbumPhoto(photo: AlbumPhoto, camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
  const view = canvas.getBoundingClientRect();
  const point = new Vector3();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  photo.object.updateWorldMatrix(true, false);
  for (const x of [-photo.width / 2, photo.width / 2]) {
    for (const y of [-photo.height / 2, photo.height / 2]) {
      point.set(x, y, printThickness).applyMatrix4(photo.object.matrixWorld).project(camera);
      const px = view.left + (point.x + 1) * view.width / 2;
      const py = view.top + (1 - point.y) * view.height / 2;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  return new DOMRect(left, top, right - left, bottom - top);
}

export function inspectAlbumPhoto(photo: AlbumPhoto, album: Inspection): Inspection {
  const { object, width, height, caption } = photo;
  const halfFov = Math.tan(MathUtils.degToRad(album.fov / 2));
  const distance = Math.max(width / (2 * halfFov * 1.55 * 0.74), height / (2 * halfFov * 0.75));
  const forward = album.gaze.clone().sub(album.eye).normalize();
  const held = album.eye.clone().addScaledVector(forward, distance);
  const orientation = new Matrix4().lookAt(album.eye, held, new Vector3(0, 1, 0));
  const rotation = object.parent!.getWorldQuaternion(new Quaternion()).invert()
    .multiply(new Quaternion().setFromRotationMatrix(orientation));
  const pose = objectPose(object, held, rotation);
  return {
    object,
    openLabel: caption ? `取出照片 · ${caption}` : "取出照片",
    closeLabel: "放回相册",
    duration: 460,
    eye: album.eye,
    gaze: album.gaze,
    fov: album.fov,
    cameraProgress: ease,
    apply(progress) {
      const lifted = ease(progress, 0.11, 1);
      pose(lifted);
      // Slip the print toward the outside of the mount before lifting it.
      object.position.y -= 0.009 * ease(progress, 0, 0.17) * (1 - ease(progress, 0.17, 0.38));
      object.position.z += 0.0015 * Math.sin(lifted * Math.PI);
    },
  };
}
