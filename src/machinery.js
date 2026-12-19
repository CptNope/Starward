import * as THREE from 'three';
import { links as shipLinks, colors } from './machinery-data.js';
import { links as caches } from './caches-data.js';
import { litMat } from './models.js';
const links={...shipLinks,...caches};

// Rigid links share geometry and a single palette. Only their local transforms
// change. Inline data also works on Low and before the hull kits finish loading.
const geometry = new Map();
const palette = colors.map(c=>new THREE.Color(c));
const p = new THREE.Vector3(), q = new THREE.Quaternion();
function partGeometry(key) {
  if (geometry.has(key)) return geometry.get(key);
  const {vertices,faces} = links[key], xyz=[], rgb=[];
  for (const [color,a,...rest] of faces) {
    for (let j=1;j<rest.length;j++) {
      for (const id of [a,rest[j-1],rest[j]]) {
        xyz.push(...vertices[id]);
        palette[color].toArray(rgb,rgb.length);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  g.userData.shared=true;
  geometry.set(key,g);
  return g;
}

export function link(root,key) {
  const part=new THREE.Mesh(partGeometry(key),litMat({vertexColors:true,metalness:caches[key] ? .21 : .51,roughness:.39}));
  part.name=key;
  root.add(part);
  return sample(part,0);
}

// Sample by absolute progress. Skips, reverse travel and a paused game all
// resolve to the same mechanical state at a given point on the track.
export function sample(part,t) {
  const keys=links[part.name].keys;
  const f=THREE.MathUtils.clamp(t,0,1)*(keys.length-1);
  const i=Math.min(keys.length-2,Math.floor(f)), a=keys[i], b=keys[i+1];
  part.position.fromArray(a).lerp(p.fromArray(b),f-i);
  part.quaternion.fromArray(a,3).slerp(q.fromArray(b,3),f-i).normalize();
  return part;
}

export function mount(root,x,y,z,angle=0) {
  const pivot=new THREE.Group();
  pivot.position.set(x,y,z);
  pivot.rotation.y=angle;
  root.add(pivot);
  return pivot;
}

// Both leaves slide into pockets behind the surrounding frame.
export function splitDoor(root,y,z,width,height) {
  const frame=mount(root,0,y,z);
  frame.name='Pressure doors';
  frame.scale.set(width,height/3.34,.68);
  const leaves=[-1,1].map(s=>link(mount(frame,0,0,0,s<0?Math.PI:0),'Bulkhead'));
  return {frame,leaves,progress:0,set(t) {
    this.progress=t;
    for (const leaf of leaves) sample(leaf,t);
  }};
}

export function cabinDoors(scene,plan) {
  const doors=plan.gates.map(z=>splitDoor(scene,0,z,plan.opening(z),3.44));
  return {doors,update(dt,player,crew) {
    for (const door of doors) {
      const gap=door.frame.scale.x;
      let distance=Infinity;
      function sense(pos) {
        if (pos && Math.abs(pos.x)<gap+1.5)
          distance=Math.min(distance,Math.abs(pos.z-door.frame.position.z));
      }
      sense(player);
      for (const m of crew.values()) sense(m.mesh.position);
      // Let even a sprinting actor cross on the frame of a position change.
      // The original route and clearance remain authoritative.
      const target=distance<4.8 ? 1 : 0;
      const t=distance<1.7 ? 1 : THREE.MathUtils.clamp(door.progress+dt*(target?4.7:-2),0,1);
      if (t!==door.progress) door.set(t);
    }
  }};
}

export function flightControls(root,stick) {
  const handle=mount(root,-6.96,-4.77,1);
  handle.name='throttle';
  const throttle=link(handle,'Throttle');
  const pivot=mount(root,6.96,-5.05,1.1);
  const gimbal=link(pivot,'Gimbal'), pitch=link(gimbal,'Pitch');
  pitch.add(stick);
  stick.position.set(0,.16,0);
  const roll=link(mount(root,0,-3.76,.62),'Roll');
  return function update(space) {
    sample(throttle,space.player.throttle);
    handle.position.y=-4.77+throttle.position.y;
    throttle.position.y=0;
    sample(gimbal,.5+.5*(space.stickYaw || 0));
    sample(pitch,.5+.5*(space.stickPitch || 0));
    sample(roll,.5+.5*(space.stickRoll || 0));
  };
}
