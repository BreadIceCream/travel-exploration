import { Euler, Matrix4, Quaternion, Vector3, type Group } from "three";
import { deskFrontZ } from "../scene/dimensions";
import { ease, objectPose, type Inspection } from "./inspection";

export function inspectPrint(print: Group, underAnotherPrint: boolean): Inspection {
  const side = print.position.x < 0 ? -1 : 1;
  const seatX = -0.045;
  const eye = new Vector3(seatX + side * 0.021, 0.494, deskFrontZ + 0.442);
  const held = new Vector3(seatX + side * 0.101, 0.366, 0.715).lerp(eye, 0.21);
  const gaze = new Vector3(seatX + side * 0.068, 0.355, 0.631);
  const up = new Vector3(0, 1, 0);
  const angle = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, held, up));
  angle.multiply(new Quaternion().setFromEuler(new Euler(Math.PI / 2, -side * 0.13, 0, "XYZ")));
  const pose = objectPose(print, held, angle);
  return {
    object: print,
    openLabel: `拿起照片 · ${print.name}`,
    closeLabel: `放下照片 · ${print.name}`,
    duration: 670,
    eye,
    gaze,
    fov: 56,
    cameraProgress: (progress) => ease(progress, 0.17, 1),
    apply(progress) {
      const lifted = ease(progress, underAnotherPrint ? 0.24 : 0.08, 1);
      pose(lifted, 0.072 * Math.sin(lifted * Math.PI));
      if (underAnotherPrint) {
        // Pull the exposed edge of a lower sheet clear before lifting it.
        const slide = ease(progress, 0, 0.24) * (1 - ease(progress, 0.24, 0.48));
        print.position.z -= 0.103 * slide;
      }
    },
  };
}
