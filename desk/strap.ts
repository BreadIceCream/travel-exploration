import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, RepeatWrapping,
  TorusGeometry, TubeGeometry, Vector3, type Texture,
} from "three";
import { roundedBox, solid, surface, texture } from "./geometry";

// All fittings and webbing are in camera space. The short ends fold around
// the outer bars of the split rings before the webbing falls to the desk.
export function addShoulderStrap(camera: Group, weave: Texture) {
  const steel = surface("#d7cec1", { metalness: 0.84, roughness: 0.25 });
  const keeper = surface("#292725", { roughness: 0.56 });
  for (const side of [-1, 1]) {
    roundedBox(camera, steel, 0.005, 0.010, 0.008, 0.002, side * 0.0627, 0.060, 0.008);
    const eye = solid(camera, new TorusGeometry(0.0036, 0.00125, 10, 32),
      steel, side * 0.066, 0.060, 0.008);
    eye.rotation.y = side * 0.23;
    const ring = new CatmullRomCurve3([
      [0.066, 0.060, 0.008], [0.072, 0.061, 0.0145], [0.079, 0.0568, 0.0155],
      [0.0795, 0.056, 0.001], [0.074, 0.058, 0.0005],
    ].map(([x,y,z]) => new Vector3(side*x,y,z)), true);
    solid(camera, new TubeGeometry(ring, 42, 0.00135, 10, true), steel);
    // Return tail lies on top of the narrow end, with a stitched keeper.
    const sleeve = roundedBox(camera, keeper, 0.011, 0.0048, 0.011, 0.0017,
      side * 0.088, 0.0495, 0.0085);
    sleeve.rotation.z = -side * 0.67;
  }

  const centers = [
    [-0.084,0.052,0.008], [-0.080,0.056,0.008], [-0.079,0.0578,0.008],
    [-0.082,0.0565,0.008], [-0.095,0.044,0.009], [-0.106,0.019,0.026],
    [-0.117,0.003,0.055], [-0.139,0.0025,0.117], [-0.156,0.010,0.161],
    [-0.14,0.004,0.208], [-0.087,0.003,0.230], [-0.048,0.007,0.213],
    [-0.009,0.009,0.185], [0.012,0.003,0.153], [0.059,0.003,0.123],
    [0.090,0.004,0.087], [0.103,0.016,0.049], [0.097,0.039,0.019],
    [0.082,0.0565,0.008], [0.079,0.0578,0.008], [0.080,0.056,0.008], [0.084,0.052,0.008],
  ];
  const path = new CatmullRomCurve3(centers.map(([x,y,z]) => new Vector3(x,y,z)));
  const cloth = texture(96, 128, (ctx) => {
    ctx.fillStyle = "#353331";
    ctx.fillRect(0,0,96,128);
    for (let y=0; y<128; y+=4) {
      for (let x=0; x<96; x+=4) {
        ctx.fillStyle = ((x+y)%8 === 0) ? "#504d47" : "#282927";
        ctx.fillRect(x, y, 2, 3);
      }
    }
    for (const x of [5,89]) {
      ctx.fillStyle = "#b49864";
      for (let y=0;y<128;y+=16) ctx.fillRect(x,y,2,10);
    }
  });
  cloth.wrapT = RepeatWrapping;
  // Rounded cross section: upper face, rolled hem, underside, opposite hem.
  const profile = [[-1,0],[-0.96,0.67],[-0.78,0.88],[0,1],[0.78,0.88],[0.96,0.67],
    [1,0],[0.94,-0.7],[0,-0.89],[-0.94,-0.7],[-1,0]];
  const vertices: number[] = [], uvs: number[] = [], indices: number[] = [];
  const rows = 184;
  for (let i=0; i<=rows; i++) {
    const t = i/rows;
    const p = path.getPointAt(t);
    const tangent = path.getTangentAt(t);
    const across = new Vector3(-tangent.z,0,tangent.x).normalize();
    const lift = new Vector3().crossVectors(across,tangent).normalize();
    const onDesk = Math.min(1, Math.min(t,1-t)*8);
    const roll = onDesk * (0.65*Math.exp(-(((t-0.34)/0.065)**2)) - 0.55*Math.exp(-(((t-0.65)/0.07)**2)));
    across.applyAxisAngle(tangent,roll);
    lift.applyAxisAngle(tangent,roll);
    const shoulder = Math.max(0,Math.min(1,(Math.min(t,1-t)-0.15)/0.065));
    const halfWidth = 0.0038 + shoulder*0.0095;
    const halfThickness = 0.00065 + shoulder*0.00065;
    p.y = Math.max(p.y, Math.abs(across.y)*halfWidth + Math.abs(lift.y)*halfThickness + 0.00025);
    for (const [j,[u,v]] of profile.entries()) {
      const point = p.clone().addScaledVector(across,halfWidth*u).addScaledVector(lift,halfThickness*v);
      vertices.push(point.x,point.y,point.z);
      uvs.push((u+1)/2, t*26);
      if (i && j) {
        const k=i*profile.length+j;
        indices.push(k-profile.length-1,k,k-1, k-profile.length-1,k-profile.length,k);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
  geometry.setAttribute("uv",new Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  solid(camera, geometry, surface("#ffffff",{ map:cloth,bumpMap:weave,bumpScale:0.00025,roughness:0.91 })).name = "编织肩带";
}
