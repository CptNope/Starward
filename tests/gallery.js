// Gallery of every hero model beside its procedural original (docs/images/hero-models.jpg).
// npx esbuild tests/gallery.js --bundle --format=iife --outfile=dist/gallery.js; cp tests/gallery.html dist/
// serve dist/ and open gallery.html; the page title becomes "done" when it has drawn.
import * as THREE from 'three';
import { buildShip } from '../src/ships.js';
import { buildStation } from '../src/stations.js';
import { buildCreature } from '../src/creatures.js';
import { buildCharacter } from '../src/models.js';
import { loadHeroes } from '../src/heroes.js';
import { HULL_CLASSES } from '../src/data.js';
import { genUniverse } from '../src/gen/universe.js';

const CW = 275, CH = 230, HEAD = 34, COLS = 4; // a pair (procedural, hero) takes two columns
const COLORS = [0x4dd6ff, 0xff7a4a, 0x8cff6a, 0xd68bff, 0xffd34d, 0x5af2c8, 0xff5a8a, 0x7aa8ff];
const U = genUniverse(42);
const findPlan = (plan) => { for (let k = 100; ; k++) { const c = buildCreature(k, 5, plan === 'golem' ? 'guardian' : null); if (c.userData.plan === plan) return k; } };
const sections = [
  { title: 'Ships: all 8 hull classes', items: HULL_CLASSES.map((h, i) => ({ label: h.name, make: () => buildShip(1234 + i * 7, h.size, COLORS[i % 8], h.id), view: [0.35, 2.4] })) },
  { title: 'Stations: 7 kinds', items: ['wheel', 'spire', 'citadel', 'yard', 'hub', 'outpost', 'rock'].map((k, i) => ({ label: k, make: () => buildStation(77 + i, COLORS[i], k), view: [0.45, 2.4] })) },
  { title: 'Creatures: 6 body plans and ruin guardians', items: ['beast', 'raptor', 'crawler', 'spider', 'floater', 'flyer', 'golem'].map((p) => { const seed = findPlan(p); return { label: p === 'golem' ? 'ruin guardian' : p, make: () => buildCreature(seed, 5, p === 'golem' ? 'guardian' : null), view: [0.2, 2.5] }; }) },
  { title: 'Characters: gear by job, species head when bare-headed', items: ['soldier', 'pilot', 'engineer', 'scientist', 'smuggler', 'captain'].map((r, i) => ({ label: r, make: () => buildCharacter(U.species[i % U.species.length], 500 + i, new THREE.Color(COLORS[i]).multiplyScalar(0.6).getHex(), { role: r }), view: [0.1, 2.75] })) },
];
let rows = 0; for (const s of sections) rows += Math.ceil(s.items.length / (COLS / 2));
const W = CW * COLS, Hpx = rows * CH + sections.length * HEAD;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, Hpx); r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping; document.body.style.cssText = 'margin:0;background:#0b0f17;position:relative;font:13px system-ui,sans-serif;color:#cfd8e6';
document.body.appendChild(r.domElement);
const sc = new THREE.Scene();
const pl = new THREE.DirectionalLight(0xfff1dd, 2.6); pl.position.set(3, 4, 2); sc.add(pl);
sc.add(new THREE.AmbientLight(0x8090b0, 0.45)); sc.add(new THREE.HemisphereLight(0x6070a0, 0x101018, 0.5));
const label = (x, y, text, color = '#cfd8e6') => { const d = document.createElement('div'); d.textContent = text; d.style.cssText = `position:absolute;left:${x + 8}px;top:${y + 6}px;color:${color}`; document.body.appendChild(d); };
const draw = (obj, x, y, view, bg) => {
  const g = new THREE.Group(); g.add(obj); obj.rotation.set(view[0], view[1], 0); sc.add(g); g.updateMatrixWorld(true);
  const box = new THREE.Box3(); obj.traverse(o => { if (o.isMesh) box.expandByObject(o); }); // glows and beacons don't count
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length() || 1;
  const cam = new THREE.PerspectiveCamera(30, CW / CH, size * 0.01, size * 10); cam.position.set(c.x, c.y + size * 0.08, c.z + size * 1.45); cam.lookAt(c);
  const yy = Hpx - y - CH; r.setViewport(x, yy, CW, CH); r.setScissor(x, yy, CW, CH); r.setClearColor(bg); r.clear(); r.render(sc, cam);
  sc.remove(g);
};
// procedural versions first, before any hero model is loaded
const procs = sections.map(s => s.items.map(it => it.make()));
loadHeroes('models/').then(() => {
  let y = 0;
  sections.forEach((s, si) => {
    r.setViewport(0, Hpx - y - HEAD, W, HEAD); r.setScissor(0, Hpx - y - HEAD, W, HEAD); r.setClearColor(0x0b0f17); r.clear();
    label(0, y + 4, s.title, '#ffd34d'); y += HEAD;
    s.items.forEach((it, i) => {
      const col = (i % (COLS / 2)) * 2, x = col * CW, yy = y + Math.floor(i / (COLS / 2)) * CH;
      draw(procs[si][i], x, yy, it.view, 0x121826);
      const hero = it.make(); draw(hero, x + CW, yy, it.view, 0x16203a);
      label(x, yy, `${it.label} · procedural`, '#8a96aa'); label(x + CW, yy, `${it.label} · ${hero.userData.hero ? 'new model' : 'procedural'}`);
    });
    y += Math.ceil(s.items.length / (COLS / 2)) * CH;
  });
  document.title = 'done';
});
