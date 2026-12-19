import * as THREE from 'three';
import { mat, bake, disposeTree } from './models.js';
import { flightControls } from './machinery.js';
import { fitKit, placement } from './kit.js';
import { proxy } from './deck-art.js';
import { TIERS } from './data.js';
import { Q } from './quality.js';

export function fixture(parent, id, ...poses) {
  const root = new THREE.Group();
  parent.add(root);
  const model = proxy(id);
  const low = new THREE.InstancedMesh(model.geometry, model.material, poses.length);
  poses.forEach((pose, i) => low.setMatrixAt(i, pose));
  low.name = 'proxy-' + id;
  root.add(low);
  fitKit(root, id, poses, low);
  return root;
}

// The flight displays and the walk-up console share the same instruments.
export function telemetry(space) {
  const p = space.player, stats = p.st;
  const percent = (v, max) => max>0 ? Math.max(0, Math.min(100, Math.round(100 * v / max))) : 0;
  const range = pl => pl.pos.distanceTo(p.pos) - pl.radius;
  const nearest = space.planets.reduce((a, b) => !a || range(b) < range(a) ? b : a, null);
  const target = space.target?.alive ? space.target : null;
  const metres = target ? target.pos.distanceTo(p.pos) : nearest ? range(nearest) : 0;
  return {
    shield: percent(p.shield, stats.shieldMax), hull: percent(p.hull, stats.hullMax),
    energy: percent(p.energy, stats.energyMax), throttle: percent(p.throttle, 1),
    speed: Math.round(p.vel.length()), missiles: p.missiles,
    drive: space.jumpSpool ? 'JUMP' : space.cruiseOn ? 'CRUISE' : p.boosting ? 'BOOST' : 'IMPULSE',
    focus: target ? target.name : nearest?.data.name || space.sys.name,
    kind: target ? 'LOCK' : nearest?.data.biome || 'SYSTEM',
    range: metres > 9999 ? (metres / 1000).toFixed(1) + ' km' : Math.max(0, Math.round(metres)) + ' m',
  };
}

// Let continuous numbers settle between uploads but never delay an alarm,
// a new target, a drive change or a missile launch.
export function flightWarning(d) {
  if (d.hull<=25) return 'Hull critical';
  if (!d.shield) return 'Shields offline';
  if (d.energy<=15) return 'Low energy';
  if (d.shield<=20) return 'Low shields';
  return '';
}

// Rearm only after recovery above the warning band. Never compete
// with the spoken critical hull or shield failure messages.
export function warnPilot(space,d) {
  const warning=flightWarning(d);
  if (d.energy>21) space.lowPower=false;
  if (d.shield>26) space.lowShield=false;
  if (!space.seated || space.game.ui.modal || space.game.jumping || !space.player.alive) return warning;
  const power=warning==='Low energy' && !space.lowPower;
  const shield=warning==='Low shields' && !space.lowShield;
  if ((power || shield) && space.time>=(space.chimeAfter||0)) {
    const audio=space.game.audio;
    const rate=power ? .86 : 1.13;
    const played=audio.ambience?.start('alertChime',{gain:.21,rate,effect:true});
    if (!played) audio.voice(850*rate,570*rate,.17,.055,'sine');
    space.chimeAfter=space.time+4;
  }
  if (d.energy<=15) space.lowPower=true;
  if (d.shield<=20) space.lowShield=true;
  return warning;
}

export function displayClock() {
  let last, next=0, time=0;
  return (now,fast,slow)=>{
    const changed=!last || fast!==last.fast || now<time;
    time=now;
    if (!changed && (now<next || slow===last.slow)) return false;
    last={fast,slow};
    next=now+.08;
    return true;
  };
}

// Convert a pixel rectangle to the fixed canopy camera. In portrait the
// instruments sit above the touch buttons instead of underneath them.
export function panelLayout(w,h,touch) {
  const portrait=w<h;
  const compact=w<1024 || touch;
  const reserve=touch && !portrait ? 232 : 0;
  const width=w-reserve;
  const unit=Math.min(width/(compact?12.15:15.8),h*.112);
  const vertical=Math.max(unit,Math.min(36,unit*1.27));
  const x=width*.5;
  const bottom=touch && portrait ? 202 : touch ? 5 : h<520 ? 4 : 17;
  const y=h-bottom-vertical*1.15;
  return {x,y,unit,vertical,compact,portrait};
}

const ink = 0x101927, steel = 0x526880, rim = 0x93a9bc, ice = 0x4de9ff, gold = 0xffa249;
export function beam(root, col, x, y, z, w, h, d, roll = 0, lit = false) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col, lit ? { emissive: col, ei: 1.35 } : {}));
  o.position.set(x, y, z); o.rotation.z = roll; root.add(o);
  return o;
}

function display(root, side) {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.64), new THREE.MeshBasicMaterial({ map }));
  panel.name=side<0?'Navigation screen':'Drive screen';
  panel.position.set(side * 3.48, -3.76, 0.44);
  root.add(panel);
  const text = (s, x, y, color, size, width, align = 'left') => {
    ctx.font = 'bold ' + size + 'px monospace'; ctx.textAlign = align;
    ctx.fillStyle = color; ctx.fillText(String(s).toUpperCase(), x, y, width);
  };
  const cyan = '#65ebff', amber = '#ffb05d', white = '#ecfcff';
  const redraw=displayClock();
  let small=false;
  const bar = (name, value, y, color) => {
    if (value < 25 && name !== 'THR') color = '#ff5133';
    text(name, 18, y, color, small ? 48 : 38, 163);
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = i < Math.round(value / 5) ? color : '#25384a';
      ctx.fillRect(194 + i * 13, y - 28, 10, 29);
    }
    text(value + '%', 620, y, value<25 && name!=='THR' ? color : white, small ? 52 : 42, 153, 'right');
  };
  return (d,now,compact) => {
    const fast=side<0 ? [compact,d.kind,d.focus,d.shield<=20,!d.shield,d.hull<=25] :
      [compact,d.drive,d.missiles,d.energy<=15,d.energy===0];
    const slow=(side<0 ? [d.range,d.shield,d.hull] : [d.speed,d.throttle,d.energy]).join('/');
    if (!redraw(now,fast.join('|'),slow)) return;
    small=compact;
    ctx.fillStyle = '#051221'; ctx.fillRect(0, 0, 640, 256);
    ctx.fillStyle = '#103246'; ctx.fillRect(0, 0, 640, 105);
    if (side < 0) {
      text(d.kind, 18, 39, cyan, small?44:36, 304);
      text(d.range, 620, 39, cyan, small?46:36, 276, 'right');
      text(d.focus, 18, 91, white, small?51:46, 604);
      bar(small?'SHD':'SHIELD', d.shield, 165, cyan); bar('HULL', d.hull, 226, amber);
    } else {
      text(d.speed, 16, 79, white, 84, 212);
      text('m/s', 242, 79, cyan, small?42:36, 92);
      text(d.drive, 620, 43, d.drive === 'IMPULSE' ? cyan : amber, small?48:40, 264, 'right');
      text('MSL ' + d.missiles, 620, 91, d.missiles ? white : amber, small?44:36, 264, 'right');
      bar('THR', d.throttle, 165, cyan); bar(small?'PWR':'ENERGY', d.energy, 226, '#d29aff');
    }
    map.needsUpdate = true;
  };
}

export function dashboard(parent) {
  const root = new THREE.Group(), frame = new THREE.Group();
  parent.add(root); root.add(frame);
  beam(frame, ink, 0, -4.38, 0, 17.8, 2.42, 0.42);
  beam(frame, steel, 0, -3.93, 0, 12.2, 2.56, 0.55);
  for (const s of [-1, 1]) {
    beam(frame, ink, 3.48 * s, -3.76, 0.31, 4.4, 1.94, 0.22);
    beam(frame, rim, 3.48 * s, -2.69, 0.27, 4.6, 0.07, 0.16);
    beam(frame, steel, 6.44 * s, -3.32, 0, 1.8, 1.2, 0.46, -s * 0.52);
    for (let i = 0; i < 5; i++) {
      beam(frame, i === 1 ? gold : ice, s * 5.89, -3 - i * 0.31, 0.36, 0.16, 0.1, 0.12, 0, true);
      beam(frame, i % 2 ? rim : steel, s * (6.5 + i * 0.32), -4.62, 0.43, 0.2, 0.46, 0.22, -0.25);
    }
  }
  // Port lamps show the systems from the equipment rack. Starboard follows
  // the gun slots. Black lamps distinguish absent gear from a fitted item.
  const slots = ['reactor', 'engine', 'shield', 'plating', 'weapon1', 'weapon2', 'weapon3', 'weapon4'];
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.098, 0.075),
    new THREE.MeshBasicMaterial(), slots.length);
  lamps.name = 'Loadout lamps';
  slots.forEach((slot, i) => {
    lamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i < 4 ? -1 : 1) * (1.82 + i % 4 * 0.51), -2.68, 0.4));
    lamps.setColorAt(i, new THREE.Color(ink));
  });
  root.add(lamps);
  const previousTiers = [];
  for (const [r, c, z] of [[1.34, ink, 0.2], [1.21, rim, 0.32], [1.16, ink, 0.4]]) {
    const surround = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 32), mat(c));
    surround.rotation.x = Math.PI / 2; surround.position.set(0, -3.76, z); frame.add(surround);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = s * (1.73 + i * 0.46);
      beam(frame, rim, x, -4.88, 0.36, 0.38, 0.17, 0.1);
      beam(frame, ink, x, -4.88, 0.45, 0.32, 0.13, 0.12);
    }
    beam(frame, ink, s * 7.66, -3.29, 0, 3.55, 0.94, 0.28, s * 0.27);
    for (let i = 0; i < 4; i++) {
      beam(frame, steel, s * (7.85 + 0.29 * i), -3.11 + i * 0.076, 0.26, 0.18, 0.42, 0.17, s * 0.27);
      beam(frame, i % 2 ? ice : gold, s * (7.85 + 0.29 * i), -3.11 + i * 0.076, 0.37, 0.1, 0.07, 0.08, s * 0.27, true);
    }
  }
  bake(frame);
  const left = display(root, -1), right = display(root, 1);
  const lens = new THREE.Group();
  root.add(lens); lens.position.set(-4.91, -2.57, 0.29);
  beam(lens, ink, 0, 0, 0, 0.92, 0.39, 0.36);
  beam(lens, gold, 0, 0, 0.19, 0.68, 0.12, 0.04, 0, true);
  bake(lens);
  const stick = fixture(root, 'stick', placement(0, 0, 0, 1.28, 2.1, 1));
  const controls=flightControls(root,stick);
  return { root, update(space,compact=false,now=space.time) {
    const player = space.game.player;
    slots.forEach((slot, i) => {
      const tier = player.equip[slot]?.tier ?? -1;
      if (previousTiers[i] === tier) return;
      previousTiers[i] = tier;
      lamps.setColorAt(i, new THREE.Color(TIERS[tier]?.color ?? ink));
      lamps.instanceColor.needsUpdate = true;
    });
    lens.visible = !!player.surveyLens;
    const d = telemetry(space);
    if (lens.visible && d.kind !== 'LOCK') d.kind += space.game.player.mineralFilter ? ' • SCAN II' : ' • SCAN';
    left(d,now,compact);
    right(d,now,compact);
    controls(space);
    return d;
  } };
}

function canopy(scene, cls) {
  const frame = new THREE.Group(); scene.add(frame);
  // Place the joints at a different height and rake for each windscreen.
  const [x,y,crown,width]={
    scout:[7.95,1.85,5.9,.27],fighter:[7.48,1.45,4.72,.34],
    interceptor:[7.2,.35,5.65,.29],gunship:[6.97,2.55,4.96,.48],
    corvette:[7.47,3.26,5.55,.42],freighter:[8.2,3.3,6.3,.34],
    frigate:[6.65,3.76,4.35,.48],dreadnought:[6.35,4.28,4.1,.54]
  }[cls] || [7.48,1.45,4.72,.34];
  const rail = (s, x, y, endX, endY, width) => {
    const angle = -s * Math.atan2(endX - x, endY - y), length = Math.hypot(endX - x, endY - y);
    for (const [offset, w, color, z] of [[0, width, ink, -0.55], [0, width * 0.64, steel, -0.36], [-width * 0.31, 0.04, rim, -0.18]]) {
      beam(frame, color, s * ((x + endX) / 2 + offset), (y + endY) / 2, z, w, length + 0.18, 0.19, angle);
    }
  };
  for (const s of [-1, 1]) {
    rail(s, 8.74, -3.4, x, y, width);
    rail(s, x, y, crown, 4.93, width+.08);
    beam(frame,ink,s*x,y,-.03,width+.23,.68,.18);
    for(const i of [-1,1]) beam(frame,rim,s*x,y+i*.22,.08,width,.045,.04);
    beam(frame,ice,s*x,y,.08,width*.72,.057,.04,0,true);
    rail(s, 8.94, -1.65, 5.87, -3.22, 0.68);
    for (let i = 0; i < 4; i++) beam(frame, i ? ice : gold, s * (7.94 - 0.23 * i), -2.33 - 0.118 * i, -0.06, 0.15, 0.08, 0.08, s * 0.47, true);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      beam(frame, steel, s * (3.45 + i * 0.24), 4.78, 0.35, 0.15, 0.24, 0.13, s * 0.38);
    }
    beam(frame, ice, s * 2.63, 4.78, 0.36, 1.2, 0.045, 0.04, 0, true);
  }
  beam(frame, ink, 0, 5.02, 0, 18, 0.45, 0.3);
  beam(frame, steel, 0, 4.88, 0.22, 18, 0.17, 0.23);
  for (let i = -5; i <= 5; i++) beam(frame, i ? rim : ice, i * 0.36, 4.86, 0.36, 0.14, 0.064, 0.08, 0, !i);
  bake(frame);
}

export class Cockpit {
  constructor(cls) {
    this.cls = cls; this.low = Q.lambert;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-8.89, 8.89, 5, -5, 0.01, 20);
    this.camera.position.z = 6;
    this.scene.add(new THREE.HemisphereLight(0xc6eaff, 0x8096bb, 1.9));
    const key = new THREE.DirectionalLight(0xfff0de, 2.1);
    key.position.set(-4, 6, 4); this.scene.add(key);
    canopy(this.scene, cls);
    this.dash = dashboard(this.scene);
  }
  update(space) {
    const touch = space.game.touch.active;
    const w=innerWidth,h=innerHeight, hud=space.game.ui.hud;
    if (this.width!==w || this.height!==h || this.touch!==touch || this.hud!==hud) {
      this.width=w; this.height=h; this.touch=touch; this.hud=hud;
      const {x,y,unit,vertical,compact}=panelLayout(w,h,touch);
      this.compact=compact;
      const root=this.dash.root;
      root.scale.set(17.78*unit/w,10*vertical/h,1);
      root.position.set(17.78*(x/w-.5),5-10*y/h+3.76*root.scale.y,0);
      hud.style.setProperty('--dial-x',x+'px');
      hud.style.setProperty('--dial-y',y+'px');
      hud.style.setProperty('--dial-size',2.06*unit+'px');
      this.panelTop=y-1.25*vertical;
      hud.style.setProperty('--panel-top',this.panelTop+'px');
    }
    const warning=warnPilot(space,this.dash.update(space,this.compact));
    space.game.ui.set('#flight-alert',warning);
  }
  dispose() {
    this.scene.traverse(o => { if (o.isGroup) o.userData.retired = true; });
    disposeTree(this.scene);
  }
}
