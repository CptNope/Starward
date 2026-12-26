import * as THREE from 'three';
import { bake } from './models.js';
import { fixture, beam } from './helm.js';
import { placement } from './kit.js';
import { signs } from './deck-art.js';
import { socket } from './bases.js';

const dark = 0x162533, steel = 0x465970, pearl = 0xe6e3d8, rust = 0xe56a28, cyan = 0x46f3eb;
export function buildShelter(scene, base, boxes) {
  const root = new THREE.Group(), shell = new THREE.Group();
  root.name = 'Field shelter';
  root.position.set(base.x,base.floor,base.z);
  root.rotation.y = base.turn*Math.PI/2;
  scene.add(root); root.add(shell);
  function solid(x,z,w,d,h,bottom = 0) {
    const p = socket(base,x,z);
    if (base.turn%2) [w,d] = [d,w];
    boxes.push({ minX: p.x-w/2, maxX: p.x+w/2, minZ: p.z-d/2, maxZ: p.z+d/2,
      top: base.floor+bottom+h, bottom: bottom ? base.floor+bottom : undefined });
  }
  const box = (color,x,y,z,w,h,d,lit=false) => beam(shell,color,x,y,z,w,h,d,0,lit);
  function sign(text,x,y,z,w,h) {
    if (typeof document !== 'undefined') signs(root,text,new THREE.Vector3(x,y,z),0,w,h,'#67ffeb');
  }
  for (let i=5; i>=0; i--) {
    const width = 11+i;
    box(i%2 ? steel : dark,0,-0.45*i-0.63,0,width,1.25,width);
    box(i ? dark : steel,0,-0.45*i-0.06,0,width+0.04,0.12,width+0.04);
    for (const k of [-1,1]) box(cyan,k*1.48,0.006-0.45*i,width/2-0.12,0.42,0.025,0.1,true);
  }
  for (let i=-4;i<=4;i+=2) {
    box(dark,i,0.005,0,0.04,0.01,10);
    box(dark,0,0.005,i,10,0.01,0.04);
  }
  box(pearl,0,2,-4.9,10,4,0.3); solid(0,-4.9,10,0.3,4);
  box(steel,0,4.12,0,10.7,0.32,10.7); solid(0,0,10.7,10.7,0.32,3.96);
  box(pearl,0,4.38,0,10.35,0.22,10.35);
  box(dark,0,3.52,4.94,3.3,1,0.42); solid(0,4.94,3.3,0.42,1,3.02);
  sign('FIELD  /  01',0,3.52,5.16,3.04,0.72);
  const glass = new THREE.MeshBasicMaterial({color:0x47bcde,transparent:true,opacity:0.32});
  for (const k of [-1,1]) {
    const x = k*4.9;
    solid(x,0,0.3,10,4);
    box(pearl,x,0.62,0,0.3,1.24,10);
    box(pearl,x,3.41,0,0.3,1.18,10);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.1,1.6,6),glass);
    pane.position.set(x,2.03,0); root.add(pane);
    for (const s of [-1,1]) {
      box(dark,x,2,s*3.96,0.36,2,2.1);
      box(steel,x,2,s*1.5,0.4,1.65,0.11);
      box(dark,x,2,s*4.91,0.64,4.45,0.64);
      box(rust,x,1.42,s*4.91,0.68,2.18,0.68);
      box(pearl,x,3.15,s*4.91,0.68,1.25,0.68);
      box(rust,x,2,s*3.12,0.38,4,0.18);
    }
    box(pearl,k*3.25,2,4.9,3.5,4,0.32); solid(k*3.25,4.9,3.5,0.32,4);
    box(rust,k*1.66,2,4.94,0.35,4,0.6);
    box(cyan,k*1.66,1.85,5.26,0.09,2.4,0.04,true);
    box(steel,k*3.34,1.98,5.08,2.74,1.92,0.12);
    box(dark,k*3.34,2.06,5.17,2.44,1.42,0.1);
    for (let n=0;n<5;n++) box(steel,k*3.34,1.52+0.27*n,5.24,2.2,0.105,0.13);
    box(rust,k*3.34,0.51,5.08,2.74,0.28,0.12);
    box(dark,k*2,3.88,0,0.62,0.17,8.6);
    box(0xffeacf,k*2,3.78,0,0.34,0.06,8,true);
    box(cyan,k*1.24,0.02,0.8,0.05,0.03,7.9,true);
    if (base.solar) fixture(root,'solar',placement(2.33*k,4.49,0,4.35,1.95,4.6));
  }
  // Power bus, workbench, status display and recessed locker.
  box(dark,0,2,-4.54,4,3.94,0.54);
  box(steel,0,0.54,-3.95,3.5,1.08,1.25); solid(0,-4,3.5,1.45,1.3);
  box(rust,0,1.13,-3.92,3.72,0.13,1.48);
  box(dark,0,1.23,-3.75,2.36,0.08,0.9);
  sign(base.solar ? 'GRID   /   ONLINE' : 'BASE   /   STORAGE',0,2.6,-4.24,3.65,0.84);
  for (let i=0; i<8; i++) box(i<4 || base.solar ? cyan : steel,-1.33+i*0.38,1.86,-4.22,0.29,0.22,0.1,true);
  box(steel,-3.49,0.26,-3.68,2.36,0.52,2.1); solid(-3.49,-3.68,2.36,2.1,2);
  if (base.vault) fixture(root,'vault',placement(-3.49,0.52,-3.68,2.28,1.46,1.84));
  else box(rust,-3.49,0.57,-3.68,2,0.1,1.84);
  // Two bunks and a utility mast.
  solid(3.63,-2.78,1.85,3.18,2.6);
  for (const y of [0.48,2.12]) {
    box(dark,3.63,y,-2.78,1.85,0.24,3.18);
    box(0x448f94,3.63,y+0.22,-2.78,1.72,0.22,3);
    box(pearl,3.63,y+0.39,-3.77,1.44,0.16,0.68);
  }
  box(steel,-4.45,5.58,3.98,0.17,2.85,0.17);
  box(cyan,-4.45,7,3.98,0.24,0.34,0.24,true);
  // A clear courier berth on the opposite side from the drill.
  box(steel,-6.58,-0.46,0,2.79,1.5,3.65); solid(-6.58,0,2.79,3.65,0.35);
  box(dark,-6.58,0.31,0,2.74,0.08,3.6);
  for (const k of [-1,1]) box(cyan,-6.58,0.354,k*1.6,2.36,0.03,0.1,true);
  // Permanent side plinth keeps the drill socket clear of walking actors.
  box(steel,6.62,-0.48,0,2.9,1.36,3.3); solid(6.62,0,2.9,3.3,base.drill ? 4.5 : 0.2);
  box(rust,6.62,0.23,0,2.78,0.08,3.16);
  if (base.drill) fixture(root,'drill',placement(6.62,0.27,0,2.76,4.3,2.7));
  // Grow beds under the side windows, with lamps above them.
  if (base.garden) for (const k of [-1,1]) {
    solid(k*4.15,1.25,1.1,5.1,0.72);
    box(steel,k*4.15,0.33,1.25,1.1,0.66,5.1);
    box(0x3a2a1e,k*4.15,0.7,1.25,0.92,0.08,4.92);
    box(rust,k*3.6,0.6,1.25,0.07,0.22,5.14);
    for (const z of [0.4,2.1]) box(pearl,k*4.15,0.73,z,1.1,0.09,0.09);
    for (const z of [-0.45,1.25,2.95]) box(cyan,k*3.55,0.4,z,0.03,0.07,0.5,true);
    box(dark,k*4.15,3.2,1.25,0.5,0.1,5);
    box(0xe9a8ff,k*4.15,3.13,1.25,0.3,0.05,4.8,true);
    for (const z of [-1,3.5]) box(dark,k*4.15,3.55,z,0.05,0.7,0.05);
  }
  bake(shell);
  return root;
}
