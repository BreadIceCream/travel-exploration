import {
  CylinderGeometry, DoubleSide, Group, LatheGeometry, MeshPhysicalMaterial, RepeatWrapping, TorusGeometry, Vector2,
} from "three";
import { roundedBox, solid, surface, texture } from "./geometry";

function turned(profile: number[][], segments = 64) {
  return new LatheGeometry(profile.map(([r,y]) => new Vector2(r,y)), segments);
}

export function icedCoffee() {
  const cup = new Group();
  cup.name = "透明外带杯冰拿铁";
  const pet = new MeshPhysicalMaterial({
    color:"#e5f2ed", roughness:0.17, metalness:0.07, clearcoat:0.92,
    transparent:true, opacity:0.21, depthWrite:false, side:DoubleSide,
  });
  const lip = surface("#d9dfd7",{transparent:true,opacity:0.60,metalness:0.12,roughness:0.19,depthWrite:false});
  const shell = solid(cup,turned([[0.001,0.002],[0.029,0.002],[0.032,0.005],[0.033,0.012],
    [0.0445,0.116],[0.0455,0.120],[0.045,0.121]]),pet);
  shell.castShadow = false;
  shell.renderOrder=3;
  function bead(radius:number, y:number, thickness:number) {
    const ring=solid(cup,new TorusGeometry(radius,thickness,8,72),lip,0,y);
    ring.rotation.x=Math.PI/2;
    ring.castShadow=false;
    ring.renderOrder=5;
  }
  for (const [r,y,t] of [[0.0315,0.005,0.0014],[0.0342,0.024,0.00055],
    [0.0449,0.118,0.0013],[0.0464,0.121,0.0012],[0.042,0.125,0.0008]]) bead(r,y,t);

  const latte = texture(512,512,ctx => {
    const pixels = ctx.createImageData(512,512);
    for (let y=0;y<512;y++) for (let x=0;x<512;x++) {
      const a=x/512*Math.PI*2, h=1-y/511;
      const eddy=0.095*Math.sin(3*a+5*h+2*Math.sin(9*h+a))+0.065*Math.sin(7*a-9*h);
      const blend=Math.max(0,Math.min(1,(h-0.36+eddy)*1.6));
      const ribbon=0.10*Math.sin(2*a-13*h+2.4*Math.sin(4*a+5*h))*(1-Math.abs(2*h-1));
      const tone=Math.max(0,Math.min(1,blend+ribbon));
      pixels.data.set([211-125*tone,169-120*tone,116-86*tone,255],4*(512*y+x));
    }
    ctx.putImageData(pixels,0,0);
  });
  latte.wrapS=RepeatWrapping;
  solid(cup,new CylinderGeometry(0.0421,0.0316,0.092,72,1,true),surface("#fff",{map:latte,roughness:0.42}),0,0.053);
  solid(cup,new CylinderGeometry(0.0421,0.0421,0.0015,72),surface("#573220",{roughness:0.23}),0,0.099);
  const ice = new MeshPhysicalMaterial({color:"#d8c5a8",roughness:0.2,clearcoat:1,transparent:true,opacity:0.67,depthWrite:false});
  for (const [x,z,y,angle] of [[-0.018,-0.011,0.100,0.3],[0.013,-0.017,0.102,-0.5],
    [-0.012,0.017,0.100,0.6],[0.015,0.014,0.101,-0.2]]) {
    const cube=roundedBox(cup,ice,0.024,0.015,0.022,0.004,x,y,z);
    cube.rotation.set(0.2,angle,0.16);
    cube.castShadow=false;
    cube.renderOrder=1;
  }
  const lid=solid(cup,turned([[0.047,0.118],[0.0472,0.1215],[0.044,0.123],[0.043,0.126],
    [0.039,0.127],[0.035,0.124],[0.0046,0.123]]),pet);
  lid.castShadow=false;
  lid.renderOrder=4;
  const straw=solid(cup,new CylinderGeometry(0.0033,0.0033,0.090,20,1,true),
    surface("#c7b998",{roughness:0.84,side:DoubleSide}),0,0.142,0.003);
  straw.rotation.x=0.15;
  return cup;
}
