import { Matrix4, Quaternion, Vector3 } from "three";
import type { standingAlbum } from "./albums";
import { backWallZ } from "../scene/dimensions";
import type { contactShadow } from "../scene/geometry";
import { ease, objectPose, type Inspection } from "../interaction/inspection";

const flat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
  new Vector3(0, 1, 0), new Vector3(0, 0, -1), new Vector3(-1, 0, 0),
));

export function inspectAlbum(album: ReturnType<typeof standingAlbum>, shadow: ReturnType<typeof contactShadow>): Inspection {
  const { book, hingeOffset, thickness } = album;
  const centreX = 0.029, centreZ = backWallZ + 0.461;
  const laid = new Vector3(centreX + hingeOffset, thickness / 2 + 0.009, centreZ);
  const pose = objectPose(book, laid, flat);
  return {
    object: book,
    openLabel: `打开${book.name}`,
    closeLabel: `合上${book.name}`,
    duration: 920,
    eye: new Vector3(0.026, 0.505, centreZ + 0.247),
    gaze: new Vector3(centreX, 0.028, centreZ),
    fov: 42,
    paging: album.paging,
    gallery: album.gallery,
    cameraProgress: (progress) => ease(progress, 0.58, 1),
    apply(progress) {
      const move = ease(progress, 0.12, 0.55);
      const lift = 0.170 * ease(progress, 0, 0.20) * (1 - ease(progress, 0.27, 0.55));
      pose(move, lift);
      album.setOpening(ease(progress, 0.55, 0.96));
      shadow.material.opacity = 0.6 * (1 - ease(progress, 0, 0.18));
      shadow.visible = shadow.material.opacity > 0;
    },
  };
}
