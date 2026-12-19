import * as THREE from 'three';
import { CEIL, CELL } from './deck.js';
import { mat, bake } from './models.js';
import { fitKit, placement } from './kit.js';
import { Q } from './quality.js';
import { RNG } from './rng.js';

const half = CELL / 2;
const glow = color => new THREE.MeshBasicMaterial({ color });

// A single normalized fallback for each kind of furnishing. Geometry and hit
// volumes are fitted to the same floor sockets on every preset.
export function proxy(id) {
  const g = new THREE.Group();
  const part = (color, x, y, z, w, h, d) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    o.position.set(x, y, z); g.add(o);
  };
  const body = 0x425365, edge = 0x9aaab7, black = 0x172331;
  if (id === 'kiosk') {
    part(body,0,0.31,0,0.94,0.62,0.86);
    part(edge,0,0.78,-0.1,1,0.44,0.6);
    part(black,0,0.26,0.45,0.68,0.32,0.09);
    part(0xf98035,0,0.22,0.5,0.49,0.17,0.05);
    for (const k of [-1,1]) {
      part(0xffb137,k*0.41,0.24,0.42,0.12,0.47,0.18);
    }
  } else if (id === 'beacon') {
    part(body,0,0.17,0,1,0.34,1);
    part(edge,0,0.32,0,0.81,0.13,0.81);
    part(0x26c9da,0,0.64,0,0.49,0.56,0.49);
    part(black,0,0.94,0,0.64,0.12,0.64);
    for (const k of [-1,1]) part(0xf87d2a,k*0.37,0.65,0,0.1,0.67,0.29);
  } else if (id === 'freight') {
    part(black,0,0.08,0,1,0.16,1);
    for (const i of [-1,0,1]) {
      part(edge,i*0.32,0.55,0,0.3,0.77,0.85);
      part(0xf98035,i*0.32,0.55,0,0.055,0.82,0.89);
      part(body,i*0.32,0.58,0,0.31,0.12,0.88);
    }
  } else if (id === 'courier') {
    part(edge,0,0.65,0,0.43,0.58,0.91);
    part(black,0,0.66,0.44,0.34,0.3,0.11);
    part(0x56f5ee,0,0.66,0.5,0.17,0.16,0.04);
    part(0xf98035,0,0.18,0,0.33,0.33,0.78);
    for (const s of [-1,1]) {
      part(body,s*0.35,0.65,0,0.3,0.48,0.74);
      part(0xf98035,s*0.35,0.65,0.31,0.32,0.5,0.08);
      part(black,s*0.35,0.65,0.37,0.22,0.38,0.07);
    }
  } else if (id === 'vault') {
    part(body,0,0.5,0,1,0.9,0.95);
    for (const s of [-1,1]) {
      part(edge,0,0.5+0.43*s,0,0.95,0.14,1);
      part(0xf88634,s*0.35,0.5,0,0.08,1,1);
    }
    part(0x4ce3e4,0,0.5,0.48,0.2,0.36,0.06);
  } else if (id === 'solar') {
    part(body,0,0.16,0,0.9,0.32,0.94);
    part(edge,0,0.58,0,1,0.14,0.99);
    g.children.at(-1).rotation.x = 0.7;
    for (let i=-2;i<=2;i++) {
      part(0x223f73,i*0.19,0.65,0.06,0.18,0.06,0.94);
      g.children.at(-1).rotation.x = 0.7;
    }
  } else if (id === 'drill') {
    for (const s of [-1,1]) {
      part(0xf88634,s*0.4,0.44,0,0.15,0.88,0.52);
      part(body,s*0.4,0.08,0,0.2,0.16,1);
    }
    part(edge,0,0.9,0,0.96,0.2,0.66);
    part(black,0,0.48,0,0.22,0.86,0.22);
    for (let i=0;i<6;i++) part(body,0,0.2+i*0.1,0,0.35,0.06,0.35);
  } else if (id === 'hab') {
    for (const [y,w,h,col] of [[0.14,1,0.28,body],[0.44,0.94,0.32,edge],[0.68,0.94,0.16,black],
      [0.82,0.98,0.12,edge],[0.94,0.75,0.12,body]]) {
      const geo = new THREE.CylinderGeometry(w/2,w/2,h,12).translate(0,y,0);
      g.add(new THREE.Mesh(geo, mat(col)));
    }
    part(black,0,0.19,0.43,0.24,0.38,0.15);
    for (const s of [-1,1]) part(0xffaa54,s*0.28,0.68,0.38,0.13,0.08,0.07);
  } else if (id === 'bazaar') {
    part(body,0,0.44,-0.33,0.94,0.88,0.34);
    part(edge,0,0.17,0.29,1,0.34,0.42);
    for (const s of [-1,1]) part(black,s*0.45,0.62,0.32,0.06,0.56,0.09);
    for (let i=-3;i<=3;i++) {
      part(i%2 ? 0xe36526 : 0xffb45e,i/7,0.92,0,0.144,0.16,1);
      part(i%2 ? edge : 0x55c9b4,i/8,0.43,0.26,0.1,0.18,0.15);
    }
  } else if (id === 'relay') {
    part(body,0,0.32,0,0.38,0.64,0.53);
    part(0xef883a,0,0.31,0,0.42,0.11,0.6);
    const dish = new THREE.CylinderGeometry(0.49,0.16,0.32,12).rotateX(0.69);
    g.add(new THREE.Mesh(dish.translate(0,0.76,0), mat(edge)));
    part(black,0,0.89,0.24,0.07,0.19,0.33);
  } else if (id === 'fieldpack') {
    part(body, 0, 0.5, 0, 0.72, 1, 0.9);
    for (const s of [-1, 1]) {
      part(edge, s * 0.39, 0.5, 0, 0.22, 0.87, 0.93);
      part(black, 0, 0.5 + s * 0.3, 0.45, 0.67, 0.09, 0.1);
    }
  } else if (id === 'prism') {
    for (const [radius, depth, z, color] of [[0.53, 0.7, -0.15, edge], [0.44, 0.28, 0.33, black]]) {
      const rim = new THREE.CylinderGeometry(radius, radius, depth, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2);
      g.add(new THREE.Mesh(rim.translate(0, 0.5, z), mat(color)));
    }
  } else if (id === 'capacitor') {
    part(black, 0, 0.5, 0, 0.78, 1, 0.78);
    for (const y of [0.12, 0.88]) part(edge, 0, y, 0, 1, 0.22, 1);
    for (const y of [0.32, 0.5, 0.68]) part(0x46cace, 0, y, 0, 0.84, 0.11, 0.84);
  } else if (id === 'carbine' || id === 'cannon') {
    part(edge, 0.15, 0.61, 0, 0.69, 0.57, 0.87);
    part(black, -0.27, 0.62, 0, 0.46, 0.32, 0.59);
    if (id === 'carbine') part(black, 0.18, 0.21, 0, 0.14, 0.42, 0.58);
    else part(body, 0, 0.18, 0, 0.74, 0.36, 0.83);
  } else if (id === 'stick') {
    part(black, 0, 0.09, 0, 1, 0.18, 1);
    part(body, 0, 0.53, 0, 0.35, 0.84, 0.38);
    part(0xff7034, 0, 0.88, 0.18, 0.22, 0.15, 0.16);
  } else if (id === 'seat') {
    part(body, 0, 0.28, 0, 1, 0.56, 0.96);
    part(edge, 0, 0.63, -0.35, 0.9, 0.74, 0.3);
    part(black, 0, 0.69, -0.18, 0.76, 0.56, 0.18);
    for (const x of [-0.42, 0.42]) part(edge, x, 0.54, 0, 0.16, 0.24, 0.82);
  } else if (id === 'bunk') {
    part(body, 0, 0.5, -0.38, 1, 1, 0.24);
    for (const y of [0.1, 0.95]) part(edge, 0, y, 0, 1, 0.1, 1);
    for (const x of [-0.46, 0.46]) part(edge, x, 0.5, 0, 0.08, 1, 1);
    part(0x37648c, 0, 0.24, 0, 0.9, 0.18, 1);
  } else if (id === 'cargo') {
    part(edge, 0, 0.50, 0, 1, 1, 0.85);
    for (const x of [-0.31, 0, 0.31]) for (const y of [0.27, 0.73]) {
      part(0xd37737, x, y, 0, 0.28, 0.41, 0.98);
      part(black, x, y, 0, 0.09, 0.12, 1);
    }
  } else if (id === 'reactor') {
    part(body, 0, 0.5, 0, 0.78, 1, 0.78);
    for (const y of [0.1, 0.9]) part(edge, 0, y, 0, 1, 0.17, 1);
    for (const y of [0.32, 0.5, 0.68]) part(0x50baff, 0, y, 0, 0.86, 0.07, 0.86);
  } else if (id === 'console' || id === 'fabricator') {
    part(body, 0, 0.34, 0, 0.76, 0.68, 0.75);
    part(edge, 0, 0.59, 0, 1, 0.14, 1);
    part(black, 0, 0.83, -0.28, 0.94, 0.34, 0.3);
    part(id === 'console' ? 0x579adb : 0x57cb97, 0, 0.83, -0.1, 0.78, 0.23, 0.06);
  } else {
    part(body, 0, 0.5, 0, 1, 1, 0.88);
    for (const x of [-0.4, 0.4]) part(edge, x, 0.5, 0, 0.13, 1, 1);
    for (const y of [0.16, 0.78]) part(0xff932c, 0, y, 0, 0.87, 0.05, 0.96);
    if (id === 'locker') part(black, 0, 0.5, 0, 0.06, 1, 0.91);
  }
  return bake(g).children[0];
}

export function signs(scene, text, position, yaw, width, height, accent, display = false) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = display ? 320 : 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#071321'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = accent; ctx.fillRect(0, 0, 15, c.height);
  ctx.fillRect(28, c.height - 12, 720, 3);
  ctx.fillStyle = '#e7f9ff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px sans-serif'; ctx.fillText(text.toUpperCase(), 388, display ? 54 : 72, 705);
  if (display) {
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    for (const radius of [26, 55, 85]) {
      ctx.beginPath(); ctx.arc(216, 191, radius, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 3 ? accent : '#aaf6ff';
      ctx.fillRect(398 + 23 * i, 264, 15, -50 - 79 * Math.abs(Math.sin(i * 0.73)));
    }
    ctx.fillRect(142, 188, 150, 4); ctx.fillRect(214, 118, 4, 146);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture }));
  o.position.copy(position); o.rotation.y = yaw; scene.add(o);
}

// A panoramic navigation display above the helm. The image is a seeded chart,
// so it does not require another camera pass or expose the paused space scene.
function orbitalChart(scene, x, seed, width) {
  const rng = new RNG(seed).fork('chart');
  const c = document.createElement('canvas'); c.width = 1536; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#030b1a'; ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 830; i++) {
    ctx.fillStyle = rng.pick(['#78aac2', '#b3ecff', '#4f668b']);
    const size = rng.range(0.5, 2.3);
    ctx.fillRect(rng.range(0, 1536), rng.range(0, 256), size, size);
  }
  const planet = ctx.createRadialGradient(815, 952, 745, 815, 952, 910);
  for (const [t, color] of [[0,'#0c2046'],[0.65,'#254c83'],[0.86,'#3191cd'],[0.875,'#a4edff'],[0.89,'#358ac6'],[1,'#00335900']])
    planet.addColorStop(t, color);
  ctx.fillStyle = planet; ctx.fillRect(0, 0, 1536, 256);
  ctx.strokeStyle = '#78e3ff'; ctx.lineWidth = 2;
  ctx.strokeRect(16, 12, 1504, 230);
  ctx.font = 'bold 19px monospace'; ctx.fillStyle = '#b9eaff';
  ctx.fillText('ORBITAL TRACK    /    ' + String(seed % 10000).padStart(4, '0'), 48, 45);
  for (let i = 0; i < 65; i++) ctx.fillRect(55 + i * 22, 226, 2, -(i % 5 ? 4 : 11));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const display = new THREE.Mesh(new THREE.PlaneGeometry(width, 2.6), new THREE.MeshBasicMaterial({ map }));
  display.rotation.y = -Math.PI / 2; display.position.set(x, 2.63, 0); scene.add(display);
}

export function buildDeck(scene, deck, accent, wreck, seed) {
  const r = new RNG(seed).fork('trim');
  const trim = wreck ? 0xff5a26 : accent;
  const theme = { light: 0x7c92a5, cargo: 0xcf8740, patrol: 0x58677a, capital: 0x997d4d }[deck.family];
  const frame = mat(0x263342), skin = mat(wreck ? 0x566274 : 0x7a8999);
  const floor = mat(wreck ? 0x30343a : 0x455668), deep = mat(0x141f2b);
  const stripe = mat(theme), lamp = glow(wreck ? 0xfa501b : 0xe2f8ff);
  const rail = glow(trim), cyan = glow(0x45e8ff);
  const safety = mat(0xeca94b), pale = mat(0xb0c3d4);
  const instrument = glow(wreck ? 0xab3516 : 0x50ccfb);
  const batches = new Map();
  function box(m, x, y, z, w, h, d, yaw = 0) {
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(placement(x, y, z, w, h, d, yaw));
  }
  scene.background = new THREE.Color(0x0b1420);
  scene.fog = new THREE.Fog(wreck ? 0x170e11 : 0x142234, wreck ? 9 : 22, wreck ? 49 : 86);
  scene.add(new THREE.AmbientLight(0xc9deff, wreck ? 0.78 : 1.15));
  scene.add(new THREE.HemisphereLight(0xe4f2ff, 0x8b98ad, wreck ? 0.55 : 1.1));
  const key = new THREE.DirectionalLight(0xffecce, wreck ? 0.42 : 1.15);
  key.position.set(-3, 5, 4); scene.add(key);

  for (const [i, j] of deck.floors) {
    const { x, z } = deck.world(i, j);
    box(deep, x, -0.14, z, CELL, 0.2, CELL);
    box(floor, x, -0.06, z, 4.92, 0.12, 4.92);
    box(frame, x, CEIL + 0.08, z, CELL, 0.16, CELL);
    box(deep, x, CEIL - 0.05, z, 4.8, 0.1, 4.75);
    if (j === 0 || ((i + j) % 2 === 0 && !wreck)) {
      box(frame, x, CEIL - 0.16, z, 3.55, 0.14, 0.9);
      box(lamp, x, CEIL - 0.25, z, 3.26, 0.04, 0.43);
    }
    // Recessed floor corners and pale cable trunking break up large spans.
    if (j !== 0) {
      for (const side of [-1, 1]) {
        box(frame, x, 0.007, z + side * 2.14, 4.72, 0.012, 0.14);
        box(deep, x + side * 1.84, 0.009, z + side * 1.79, 0.61, 0.016, 0.17);
      }
    }
    if (i % 2 === 0) {
      box(skin, x - 2.31, 4.85, z, 0.26, 0.32, 5);
      box(stripe, x - 2.31, 4.68, z, 0.15, 0.035, 4.8);
    }
    // Cyan chevrons point back down the main gangway, even on a wreck.
    if (j === 0) {
      for (const k of [-1, 1]) {
        box(deep, x, 0.012, z + k * 1.30, 5, 0.02, 0.34);
        box(cyan, x, 0.029, z + k * 1.30, 5, 0.012, 0.07);
        if (x > deck.air.x) box(cyan, x, 0.028, z + k * 0.23, 0.77, 0.016, 0.105, -k * 0.7);
      }
    }
    for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      if (deck.walkable(i + a, j + b)) continue;
      const yaw = Math.atan2(a, b);
      function panel(m, offset, y, inward, w, h, d) {
        box(m, x + a * (half - inward) + b * offset, y, z + b * (half - inward) - a * offset, w, h, d, yaw);
      }
      panel(frame, 0, CEIL / 2, -0.1, 5.04, CEIL, 0.2);
      panel(skin, 0, 2.5, 0.01, 4.65, 3.85, 0.085);
      panel(deep, 0, 0.37, 0.08, 5, 0.74, 0.2);
      panel(stripe, 0, 1.13, 0.07, 4.66, 0.38, 0.04);
      panel(frame, 0, 4.6, 0.21, 5, 0.8, 0.44);
      panel(rail, 0, 0.66, 0.19, 4.36, 0.08, 0.035);
      panel(frame, 2.34, 2.6, 0.13, 0.28, 5.1, 0.26);
      panel(frame, 0, 3.75, 0.085, 4.5, 0.53, 0.09);
      panel(skin, 0, 3.77, 0.145, 2.25, 0.35, 0.08);
      panel(deep, 0, 2.45, 0.085, 3.96, 1.48, 0.065);
      panel(skin, 0.44, 2.45, 0.14, 2.93, 1.33, 0.06);
      for (let n = 0; n < 5; n++) panel(frame, -1.49, 1.99 + n * 0.23, 0.14, 0.72, 0.09, 0.09);
      panel(pale, 1.66, 2.85, 0.18, 0.3, 0.12, 0.04);
      panel(rail, -1.49, 3.69, 0.15, 0.42, 0.08, 0.06);
      if (wreck && r.chance(0.32)) {
        panel(deep, 0, 2.6, 0.21, 3.15, 1.75, 0.12);
        for (let n = 0; n < 3; n++) panel(n === 0 ? rail : stripe, -0.65, 2.1 + n * 0.38, 0.34, 1.97, 0.12, 0.1);
      }
    }
  }
  for (const door of deck.doors) {
    box(deep, door.x, 4.58, door.z, 1.32, 1.22, 4.8);
    box(rail, door.x, 3.95, door.z, 1.36, 0.075, 3.22);
    for (const side of [-1, 1]) {
      box(stripe, door.x, 0.027, door.z + side * 1.67, 3.7, 0.045, 0.54);
      for (let i = -3; i <= 3; i++)
        box(deep, door.x + i * 0.49, 0.06, door.z + side * 1.67, 0.22, 0.03, 0.54, 0.35);
      box(rail, door.x, 2.1, door.z + side * 1.55, 0.18, 3.5, 0.06);
    }
    for (const k of [-1, 1]) {
      const rm = deck.rooms[door.index - (k === 1 ? 1 : 0)];
      const label = String(rm.index + 1).padStart(2, '0') + '  /  ' + rm.name;
      signs(scene, label, new THREE.Vector3(door.x + k * 0.68, 4.52, door.z), k * Math.PI / 2, 4.4, 0.84, wreck ? '#ff6124' : '#48e8ef');
    }
  }
  const bridge = deck.rooms[deck.rooms.length - 1];
  if (!wreck) orbitalChart(scene, bridge.end * CELL + 2.16, seed, (bridge.max - bridge.min + 1) * CELL - 1.8);
  else signs(scene, 'Emergency power', new THREE.Vector3(bridge.end * CELL + 2.29, 2.6, 0), -Math.PI / 2, 7.1, 2.88, wreck ? '#ff6533' : '#45c3db', true);
  signs(scene, 'Airlock', new THREE.Vector3(-2.29, 2.6, 0), Math.PI / 2, 4.2, 0.94, '#45e8ff');
  const hatch = new THREE.Mesh(new THREE.RingGeometry(1.72, 2.04, 32), cyan);
  hatch.rotation.x = -Math.PI / 2; hatch.position.set(deck.air.x, 0.05, 0); scene.add(hatch);
  const lamps = [];
  for (const rm of deck.rooms.slice(0, Q.lights)) {
    const light = new THREE.PointLight(trim, wreck ? 19 : 12, 17, 1.5);
    light.position.set(rm.cx * CELL, 4.4, 0);
    lamps.push(light); scene.add(light);
  }

  const kit = new Map(), root = new THREE.Group(), bands = [];
  scene.add(root);
  for (const p of deck.fixtures) {
    if (!kit.has(p.id)) kit.set(p.id, []);
    kit.get(p.id).push(placement(p.x, 0, p.z, p.w, p.h, p.d, p.yaw));
    if (p.id !== 'bulkhead') {
      box(deep, p.x, 0.055, p.z, p.w + 0.38, 0.11, p.d + 0.38, p.yaw);
      box(stripe, p.x, 0.08, p.z, p.w + 0.18, 0.13, p.d + 0.18, p.yaw);
    }
    if (p.id === 'reactor') {
      for (const y of [1.03, 2.18, 3.33]) bands.push(placement(p.x, y, p.z, p.w * 0.43, 0.105, p.d * 0.43));
      box(frame, p.x, 4.55, p.z, 3.44, 0.57, 3.44);
      box(rail, p.x, 4.26, p.z, 3.33, 0.09, 3.33);
    }
    if (p.id === 'cargo') {
      for (let i = -3; i <= 3; i++) box(safety, p.x + i * 0.37, 0.025, p.z + p.d / 2 + 0.55, 0.15, 0.04, 0.38, 0.42);
    }
    if (p.id === 'console' || p.id === 'fabricator') {
      const d = p.d * 0.5 + 0.01;
      box(instrument, p.x + Math.sin(p.yaw) * d, p.h * 0.55, p.z + Math.cos(p.yaw) * d, p.w * 0.68, 0.058, 0.045, p.yaw);
    }
  }
  if (bands.length) {
    const rings = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 24), instrument, bands.length);
    bands.forEach((m, i) => rings.setMatrixAt(i, m));
    scene.add(rings);
  }
  for (const [id, transforms] of kit) {
    const model = proxy(id);
    const fallback = new THREE.InstancedMesh(model.geometry, model.material, transforms.length);
    transforms.forEach((m, i) => fallback.setMatrixAt(i, m));
    fallback.name = 'proxy-' + id;
    root.add(fallback); fitKit(root, id, transforms, fallback);
  }
  const cube = new THREE.BoxGeometry(1, 1, 1);
  for (const [material, transforms] of batches) {
    const mesh = new THREE.InstancedMesh(cube, material, transforms.length);
    transforms.forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
  if (wreck) return (dt, mode) => {
    const power = 0.62 + 0.38 * Math.sin(mode.time * 1.65);
    lamp.color.setHex(0xff5723).multiplyScalar(power);
    for (const l of lamps) l.intensity = power * 24;
  };
}
