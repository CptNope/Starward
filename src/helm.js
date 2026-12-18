import * as THREE from 'three';
import { mat, bake, disposeTree } from './models.js';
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
  const percent = (v, max) => Math.max(0, Math.min(100, Math.round(100 * v / max)));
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
  panel.position.set(side * 3.48, -3.76, 0.44);
  root.add(panel);
  const text = (s, x, y, color, size, width, align = 'left') => {
    ctx.font = 'bold ' + size + 'px monospace'; ctx.textAlign = align;
    ctx.fillStyle = color; ctx.fillText(String(s).toUpperCase(), x, y, width);
  };
  const cyan = '#65ebff', amber = '#ffb05d', white = '#ecfcff';
  const bar = (name, value, y, color) => {
    if (value < 25 && name !== 'THR') color = '#ff5133';
    text(name, 20, y, color, 34, 150);
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = i < Math.round(value / 5) ? color : '#25384a';
      ctx.fillRect(172 + i * 16, y - 25, 12, 26);
    }
    text(value + '%', 620, y, white, 38, 118, 'right');
  };
  return d => {
    ctx.fillStyle = '#051221'; ctx.fillRect(0, 0, 640, 256);
    ctx.fillStyle = '#103246'; ctx.fillRect(0, 0, 640, 105);
    if (side < 0) {
      text(d.kind, 20, 35, cyan, 30, 290);
      text(d.range, 620, 35, cyan, 30, 252, 'right');
      text(d.focus, 20, 87, white, 46, 600);
      bar('SHIELD', d.shield, 165, cyan); bar('HULL', d.hull, 226, amber);
    } else {
      text(d.speed, 20, 78, white, 76, 210);
      text('m/s', 239, 77, cyan, 36, 92);
      text(d.drive, 620, 43, d.drive === 'IMPULSE' ? cyan : amber, 36, 260, 'right');
      text('MSL  ' + d.missiles, 620, 84, white, 30, 252, 'right');
      bar('THR', d.throttle, 165, cyan); bar('ENERGY', d.energy, 226, '#d29aff');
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
  stick.position.set(6.96, -5.05, 1.1);
  const handle = new THREE.Group(); handle.name = 'throttle'; root.add(handle);
  beam(handle, steel, 0, 0, 0, 0.44, 1.2, 0.33);
  beam(handle, rim, 0, 0.58, 0, 1.42, 0.7, 0.52);
  beam(handle, ink, 0, 0.58, 0.1, 1.28, 0.55, 0.52);
  for (const s of [-1, 1]) beam(handle, steel, s * 0.67, 0.58, 0.19, 0.12, 0.64, 0.47);
  beam(handle, gold, 0, 0.62, 0.39, 1, 0.09, 0.06, 0, true);
  bake(handle);
  let previous;
  return { root, update(space) {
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
    const key = JSON.stringify(d);
    if (previous !== key) { left(d); right(d); previous = key; }
    handle.position.set(-6.96, -4.77 + space.player.throttle * 0.87, 1);
    stick.rotation.z = (space.stickYaw || 0) * 0.22;
    stick.rotation.x = 0.25 + (space.stickPitch || 0) * 0.2;
  } };
}

function canopy(scene, cls) {
  const frame = new THREE.Group(); scene.add(frame);
  const broad = cls === 'freighter', high = cls === 'dreadnought' || cls === 'frigate';
  const rail = (s, x, y, endX, endY, width) => {
    const angle = -s * Math.atan2(endX - x, endY - y), length = Math.hypot(endX - x, endY - y);
    for (const [offset, w, color, z] of [[0, width, ink, -0.55], [0, width * 0.64, steel, -0.36], [-width * 0.31, 0.04, rim, -0.18]]) {
      beam(frame, color, s * ((x + endX) / 2 + offset), (y + endY) / 2, z, w, length + 0.18, 0.19, angle);
    }
  };
  for (const s of [-1, 1]) {
    const x = broad ? 8.2 : high ? 6.35 : 7.48, y = broad ? 3.3 : high ? 4.28 : 1.45;
    rail(s, 8.74, -3.4, x, y, high ? 0.48 : 0.34);
    rail(s, x, y, broad ? 6.3 : high ? 4.1 : 4.72, 4.93, 0.46);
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
    this.dash.root.scale.x = touch ? 0.86 : 1;
    this.dash.root.position.x = touch ? -1.6 : 0;
    this.dash.update(space);
  }
  dispose() {
    this.scene.traverse(o => { if (o.isGroup) o.userData.retired = true; });
    disposeTree(this.scene);
  }
}
