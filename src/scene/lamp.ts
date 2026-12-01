import {
  CylinderGeometry, Group, LatheGeometry, SphereGeometry, SpotLight,
  TorusGeometry, Vector2, Vector3, type Material,
} from "three";
import { roundedBox, solid, surface, texture } from "./geometry";

function lathe(group: Group, profile: readonly (readonly [number, number])[], material: Material) {
  return solid(group, new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 72), material);
}

function rod(parent: Group, material: Material, radius: number, from: Vector3, to: Vector3) {
  const axis = to.clone().sub(from);
  const center = from.clone().addScaledVector(axis, 0.5);
  const part = solid(parent, new CylinderGeometry(radius, radius, axis.length(), 24), material, center.x, center.y, center.z);
  part.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize());
}

export function createLamp(target: Vector3) {
  const lamp = new Group();
  lamp.name = "黄铜书桌灯";
  const enamel = surface("#292723", { metalness: 0.21, roughness: 0.44 });
  const brass = surface("#ac8550", { metalness: 0.73, roughness: 0.35 });
  // The reflector receives bulb light behind the forward-only beam. Along the
  // lathe profile its luminance decreases from the socket towards the rolled rim.
  const reflectorGlow = texture(8, 128, ctx => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, "#6f472c");
    gradient.addColorStop(0.63, "#dfaa79");
    gradient.addColorStop(1, "#fff2ce");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 8, 128);
  });
  const inner = surface("#d3bf9c", {
    metalness: 0.18, roughness: 0.50, emissive: "#ffcf92", emissiveMap: reflectorGlow, emissiveIntensity: 0.85,
  });

  lathe(lamp, [
    [0, 0.002], [0.065, 0.002], [0.072, 0.007], [0.073, 0.015],
    [0.067, 0.022], [0.059, 0.024], [0, 0.024],
  ], enamel);
  lathe(lamp, [[0, 0.024], [0.022, 0.024], [0.022, 0.034], [0.016, 0.039], [0, 0.039]], brass);

  const power = new Group();
  power.name = "台灯开关";
  power.position.set(-0.034, 0.024, 0.040);
  lamp.add(power);
  roundedBox(power, brass, 0.019, 0.004, 0.024, 0.0014);
  const rocker = roundedBox(power, surface("#34312a"), 0.014, 0.005, 0.019, 0.0015, 0, 0.003);
  roundedBox(power, surface("#d9c7a6"), 0.006, 0.001, 0.0014, 0.00025, 0, 0.006, -0.004);

  const dimmer = new Group();
  dimmer.name = "台灯亮度旋钮";
  dimmer.position.set(-0.008, 0.024, 0.047);
  lamp.add(dimmer);
  solid(dimmer, new CylinderGeometry(0.010, 0.011, 0.007, 32), brass, 0, 0.0035);
  const mark = new Group();
  dimmer.add(mark);
  roundedBox(mark, enamel, 0.0014, 0.001, 0.005, 0.0003, 0, 0.0074, 0.005);

  const foot = new Vector3(0, 0.033, 0);
  const elbow = new Vector3(-0.025, 0.346, -0.009);
  const neck = new Vector3(0.158, 0.512, 0.060);
  rod(lamp, brass, 0.006, foot, elbow);
  rod(lamp, enamel, 0.0062, elbow, neck);
  for (const end of [foot, elbow, neck]) {
    const pin = solid(lamp, new CylinderGeometry(0.013, 0.013, 0.014, 30), enamel, end.x, end.y, end.z);
    pin.rotation.z = Math.PI / 2;
    const screw = solid(lamp, new CylinderGeometry(0.0064, 0.0064, 0.0017, 24),
      brass, end.x + 0.0077, end.y, end.z);
    screw.rotation.z = Math.PI / 2;
  }

  const shade = new Group();
  shade.name = "金属灯罩";
  const axis = neck.clone().sub(target).normalize();
  // The swivel and arm end behind the closed cap; neither crosses the emitter.
  shade.position.copy(neck).addScaledVector(axis, -0.056);
  shade.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), axis);
  lamp.add(shade);
  lathe(shade, [[0.009, 0.030], [0.009, 0.055], [0, 0.055]], brass);
  const rim = -0.059;
  lathe(shade, [
    [0.081, rim], [0.082, rim + 0.003], [0.080, rim + 0.008], [0.070, -0.041],
    [0.045, -0.008], [0.031, 0.016], [0.025, 0.028], [0.017, 0.032], [0, 0.032],
  ], enamel);
  lathe(shade, [
    [0, 0.028], [0.015, 0.028], [0.028, 0.015], [0.043, -0.009],
    [0.067, -0.043], [0.079, rim],
  ], inner);
  const lip = solid(shade, new TorusGeometry(0.080, 0.0018, 12, 72), brass, 0, rim, 0);
  lip.rotation.x = Math.PI / 2;

  const glass = surface("#c3b29f", { emissive: "#ffdfa4", emissiveIntensity: 1, roughness: 0.52 });
  const bulb = solid(shade, new SphereGeometry(0.016, 40, 22), glass, 0, -0.004, 0);
  bulb.scale.y = 1.06;
  bulb.castShadow = false;
  // The emitter is fixed to the shade. Its outer rays pass through the clear aperture.
  const apertureAngle = Math.atan2(0.078, bulb.position.y - rim);
  const beam = new SpotLight("#ffd2a2", 4.9, 0, apertureAngle, 0.64, 2);
  beam.position.copy(bulb.position);
  beam.target.position.set(0, rim - 0.5, 0);
  beam.castShadow = true;
  beam.shadow.mapSize.set(2048, 2048);
  beam.shadow.camera.near = 0.003;
  beam.shadow.camera.far = 4;
  beam.shadow.normalBias = 0.0004;
  beam.shadow.bias = -0.00005;
  beam.shadow.radius = 3;
  shade.add(beam, beam.target);
  const fullIntensity = beam.intensity;
  function updateControls(on: boolean, brightness: number) {
    const output = on ? brightness : 0;
    beam.intensity = fullIntensity * output;
    inner.emissiveIntensity = 0.85 * output;
    glass.emissiveIntensity = output;
    rocker.rotation.x = on ? -0.17 : 0.17;
    mark.rotation.y = -2.3 + 4.6 * brightness;
    return output;
  }

  return { lamp, beam, power, dimmer, updateControls };
}
