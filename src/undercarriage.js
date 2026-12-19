import * as THREE from 'three';
import { link, mount, sample, splitDoor } from './machinery.js';
import { loft, PROFILES } from './geo.js';
import { bake, mat } from './models.js';

const {clamp,smoothstep:ease}=THREE.MathUtils;
export const padYaw=.6, deckHeight=.62, parkedHeight=3.2;
const sin=Math.sin(padYaw), cos=Math.cos(padYaw);
const pivotZ=3.92, pivotY=1.74, padOffset=deckHeight-parkedHeight;

// Walkable section of the deployed ramp. The surrounding pad and ship
// collision box keep their original dimensions across every quality tier.
export function rampAt(dx,dz) {
  const z=dx*sin+dz*cos, x=dx*cos-dz*sin;
  if (Math.abs(x)>1.07 || z<3.45 || z>8.53) return null;
  // Project the hinge angle and the sliding leaf's normal offset onto Y.
  const angle=.321;
  return pivotY-Math.tan(angle)*(z-pivotZ)-(z>pivotZ+2.6*Math.cos(angle) ? .093/Math.cos(angle) : 0);
}

export function rampLane(pos,pad) {
  const dx=pos.x-pad.x,dz=pos.z-pad.z;
  const z=dx*sin+dz*cos, x=dx*cos-dz*sin;
  if (Math.abs(x)>1.07 || z<3.45) return false;
  if (z<4.53) {
    pos.x+=(4.53-z)*sin;
    pos.z+=(4.53-z)*cos;
  }
  return true;
}

function underbody(frame,span) {
  const plate=mat(0x405165), dark=mat(0x142335), edge=mat(0x90a8bb);
  const gold=mat(0xffaa44), strip=mat(0x56ecff,{emissive:0x50eaff,ei:1.35});
  const box=(m,x,y,z,w,h,d)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    mesh.position.set(x,y,z);frame.add(mesh);
  };
  // A tapered belly joins the existing hull above the fixed bearing sockets.
  const nose=-Math.max(3.9,span*.40);
  const waist=Math.min(4.6,span*.25);
  frame.add(new THREE.Mesh(loft([[nose,.56,.35,3.76],[-3.06,1.34,1.36,3.25],
    [-1.1,waist,2.34,3.4],[1.12,waist,2.47,3.49],[2.12,3.34,2.3,3.57]],PROFILES.wedge),plate));
  frame.add(new THREE.Mesh(loft([[nose+.45,.56,.25,3.8],[-1.47,waist,1.7,4.12],
    [1.83,3.75,1.62,4.08],[3.93,3.15,.35,4.15]],PROFILES.slab),dark));
  box(plate,0,2.61,2.03,4.08,.6,1.21);
  box(plate,0,2.65,-2.63,1.19,.66,1.26);
  box(dark,0,2.86,2.13,2.74,2.37,.22);
  box(plate,0,4.14,3.29,3.31,.25,1.43);
  box(strip,0,3.99,3.99,2.26,.053,.064);
  box(edge,0,1.60,2.72,2.84,.18,2.44);
  box(dark,0,1.71,2.89,2.6,.06,1.84);
  for (let i=0;i<5;i++) box(plate,0,1.746,2.4+i*.29,2.31,.03,.06);
  for (const s of [-1,1]) {
    const x=s*1.41;
    box(plate,x,2.85,3.04,.49,2.35,1.98);
    box(dark,x,2.91,4.05,.29,1.96,.07);
    box(gold,x,2.19,4.1,.34,.23,.044);
    box(strip,x,3.21,4.1,.077,.83,.06);
    for (let i=0;i<3;i++) {
      const z=2.45+i*.5;
      box(edge,s*1.13,2.81,z,.08,2.17,.11);
      box(strip,s*1.08,2.72,z,.04,1.63,.047);
      box(strip,0,3.93,z,2.2,.03,.04);
    }
    box(edge,s*1.76,2.92,2.03,.38,.22,.88);
    frame.add(new THREE.Mesh(loft([[-3,.21,.16,3.2,.62*s],
      [-1.24,.45,.68,3.13,s*waist*.46],[1.05,.47,.81,3.04,s*waist*.46],
      [2.38,.41,.55,2.76,1.66*s]],PROFILES.oct),dark));
    for (let i=0;i<6;i++) box(edge,s*(waist*.46+.23),3.07,-.92+i*.31,.064,.36,.15);
    box(gold,s*(waist*.46+.215),3.31,-.06,.055,.057,2.03);
  }
  bake(frame);
}

// Fit only the parked visual assembly. Flight size, hardpoints and camera
// anchors stay in the hull's original local units.
export function parkShip(ship) {
  const data=ship.userData;
  if (data.parking) return data.parking;
  const hull=new THREE.Group();
  hull.add(...ship.children);
  hull.name='Parked hull';
  const bounds=data.hullBounds, size=bounds.getSize(new THREE.Vector3());
  const scale=clamp(Math.max(size.z,size.x),11.8,20)/Math.max(size.z,size.x);
  hull.scale.setScalar(scale);
  hull.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  hull.position.y=padOffset+3.78-bounds.min.y*scale;
  ship.add(hull);
  const rig=mount(ship,0,padOffset,0);
  rig.name='Undercarriage';
  underbody(mount(rig,0,0,0),size.z*scale);
  const legs=[[0,-2.63,Math.PI/2],[-1.56,2.03,Math.PI],[1.56,2.03,0]].map(([x,z,yaw])=>{
    const joint=mount(rig,x,0,z,yaw);
    const arm=link(joint,'Trunnion'), piston=link(arm,'Piston'), shoe=link(piston,'Shoe');
    return {joint,arm,piston,shoe};
  });
  const ramp=link(mount(rig,0,pivotY,pivotZ),'Ramp'), tongue=link(ramp,'Tongue');
  const hatch=splitDoor(rig,pivotY,3.83,1.18,2.26);
  const footHeight=leg=>.208-leg.piston.position.y*Math.cos(leg.arm.rotation.z);
  for (const leg of legs) {
    sample(leg.arm,1); sample(leg.piston,1);
    leg.joint.position.y=footHeight(leg);
  }
  return data.parking={hull,rig,legs,ramp,tongue,hatch,scale,footHeight,
    span:Math.max(size.x,size.z)*scale, height:size.y*scale};
}

// Contact at 60%. Keep the feet stationary while the loaded struts settle.
// Launch follows the same sequence in reverse, including the hatch interlock.
export function dockPose(ship,rest,t) {
  const kit=parkShip(ship);
  const gear=.72*clamp((t-.13)/.47,0,1)+.28*clamp((t-.6)/.12,0,1);
  const opening=clamp((t-.68)/.32,0,1);
  for (const {arm,piston,shoe} of kit.legs) {
    sample(arm,gear); sample(piston,gear); sample(shoe,gear);
  }
  const leg=kit.legs[0];
  const lift=55*Math.pow(1-clamp(t/.6,0,1),2.7);
  const compression=kit.footHeight(leg)-leg.joint.position.y;
  ship.position.y=rest+lift+(t<.6 ? Math.max(0,compression) : compression);
  sample(kit.ramp,opening); sample(kit.tongue,opening);
  kit.hatch.set(t>=1 ? 1 : clamp((t-.79)/.21,0,1));
  for (const en of ship.userData.engines) en.material.opacity=.12+.88*(1-ease(t,.32,.73));
  return kit;
}
