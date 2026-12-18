import * as THREE from 'three';
import { samplePose } from './combat.js';
import { animateCharacter, bake, mat } from './models.js';

const smooth = THREE.MathUtils.smoothstep;
const durations = { Sit:2.4, Eat:3, Drink:3.6, Sleep:4.2, Repair:2.8, Console:2.4, Inspect:2.8, Talk:3, Listen:3.6 };
export const seated = name => name === 'Sit' || name === 'Eat' || name === 'Drink';

// Small objects stay on the wrist through late rig loads. Each watch member
// only builds the props they actually use.
function prop(u, name) {
  const group = new THREE.Group();
  group.name = 'crew-'+name;
  const ink = 0x1b2a3c, steel = 0x718ba0, white = 0xd0e3e5, trim = 0xff9237;
  function part(geo, color, x, y, z, lit=false) {
    const o = new THREE.Mesh(geo, mat(color,lit ? {emissive:color,ei:1.4} : {}));
    o.position.set(x,y,z);
    group.add(o);
  }
  const box = (c,x,y,z,w,h,d,lit) => part(new THREE.BoxGeometry(w,h,d),c,x,y,z,lit);
  const tube = (c,r,h,y) => part(new THREE.CylinderGeometry(r,r,h,12),c,0,y,0);
  if (name === 'Console') {
    // Wrist-height projected keypad for consoles of different physical heights.
    box(0x164258,0,0,0,.81,.018,.29);
    for (let i=-3;i<=3;i++) for (const j of [-1,1])
      box(i===3 ? trim : 0x60e8fe,i*.106,.013,j*.052,.082,.012,.063,true);
    bake(group);
    return group;
  }
  if (name === 'Drink') {
    tube(ink,.085,.21,0); tube(trim,.09,.13,0);
    tube(white,.089,.021,.106); tube(ink,.073,.012,.115);
  } else if (name === 'Eat') {
    box(0xffd68e,0,.051,0,.128,.146,.087);
    box(trim,0,-.046,0,.141,.105,.102);
    box(ink,0,-.035,0,.145,.022,.106);
  } else if (name === 'Inspect') {
    box(ink,0,0,0,.422,.034,.28);
    box(0x145170,0,.02,0,.37,.012,.24);
    for (let i=0;i<4;i++) box(0x69f6ff,-.035,.03,-.081+i*.054,.23-.032*i,.009,.018,true);
    box(trim,.155,.03,.045,.026,.012,.1,true);
  } else {
    tube(ink,.044,.24,-.031);
    box(trim,0,.092,0,.135,.147,.177);
    box(steel,0,.103,-.146,.075,.065,.16);
    box(0x7ffbff,0,.103,-.24,.044,.047,.046,true);
  }
  bake(group);
  const left = name==='Inspect';
  const hand = left ? u.handL : u.handR;
  hand.add(group);
  group.position.set(left ? .11 : 0,-.105,0);
  group.rotation.x = left ? -.94 : -Math.PI/2;
  return group;
}

function fallback(u, name, p, mix) {
  const t = p*Math.PI*2, s = Math.sin(t), c = Math.cos(t);
  const arm = (side,angle,bend,turn=0) => {
    const sh = u['sh'+side], el = u['el'+side];
    sh.rotation.x += mix*(angle-sh.rotation.x);
    sh.rotation.y += mix*turn;
    if (el) el.rotation.x += mix*(bend-el.rotation.x);
  };
  if (seated(name)) {
    u.hips.position.y -= .344*mix*u.height/2.3;
    for (const side of ['L','R']) {
      u['hip'+side].rotation.x += mix*1.5;
      if (u['knee'+side]) u['knee'+side].rotation.x -= mix*1.55;
      arm(side,.16,1.14);
    }
    if (name!=='Sit') {
      const lift = .5-.5*Math.cos(t*(name==='Eat'?2:1));
      arm('R',.16+lift*.77,1.14+.54*lift,.16+.53*lift);
    }
  } else if (name==='Sleep') {
    u.hips.rotation.x = mix*Math.PI/2;
    u.hips.position.y += mix*(.36*u.height/2.3-u.hips.position.y);
    u.spine.rotation.x = .017*s*mix;
    arm('L',.18,.63); arm('R',.09,.15);
  } else if (name==='Talk' || name==='Listen') {
    u.spine.rotation.y += mix*.085*s;
    u.spine.rotation.x += mix*.04*Math.sin(2*t);
    if (name==='Talk') { arm('R',.3+.23*s,.63+.46*s); arm('L',.3-.18*s,.6-.37*s); }
  } else {
    const repair = name==='Repair';
    arm('L',.74+.11*s,.71,-.34);
    arm('R',.62+.16*Math.sin(3*t),.85+.12*c,repair ? .35 : .48);
  }
}

// Call on stationary crew, moving crew and dialogue portraits. Always sample
// the underlying locomotion first, so no user of a partial clip inherits a
// sitting pelvis or a sleeping leg from the previous frame.
export function crewPose(mesh, dt, travel, name, seconds, mix=1) {
  const u = mesh.userData;
  if (!u.motion) u.hips.rotation.x = 0;
  animateCharacter(mesh,dt,travel);
  const props = u.crewProps ??= {};
  for (const item of Object.values(props)) item.visible = false;
  if (!name || mix<=0) return;
  const duration = u.motion?.life[name].duration || durations[name];
  const p = (seconds/duration)%1;
  if (u.motion) samplePose(u,name,p,mix);
  else fallback(u,name,p,mix);
  if (name==='Console') {
    const key = props.Console ??= prop(u,name);
    if (!key.parent) mesh.add(key);
    const scale = u.height/2.3;
    key.position.set(0,1.268*scale,-.622*scale);
    key.scale.setScalar(scale*smooth(mix,.56,1));
    key.visible = key.scale.x>.01;
  }
  if (['Drink','Eat','Inspect','Repair'].includes(name)) {
    const item = props[name] ??= prop(u,name);
    const meal = seated(name);
    const reveal = meal ? smooth(p,0,.075)*(1-smooth(p,.91,1)) : 1;
    item.scale.setScalar(reveal*smooth(mix,.42,.96));
    item.visible = item.scale.x>.01;
  }
}

// Start and finish each break sitting at rest. Both hands return to the lap
// before changing what the character is holding.
export function mealAt(seconds) {
  const t = seconds % 9;
  if (t<1) return ['Sit',t];
  if (t<4) return ['Eat',t-1];
  if (t<4.8) return ['Sit',t-4];
  if (t<8.4) return ['Drink',t-4.8];
  return ['Sit',t-8.4];
}
