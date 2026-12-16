// Renders procedural (top) vs hero (bottom) hulls in three faction colours. See docs/MODELS.md.
// npx esbuild tests/hero-compare.js --bundle --format=iife --outfile=dist/compare.js; serve dist/ and open compare.html?cls=fighter
import * as THREE from 'three';
import { buildShip } from '../src/ships.js';
import { loadHeroes } from '../src/heroes.js';
import { HULL_CLASSES } from '../src/data.js';
const cls = new URLSearchParams(location.search).get('cls') || 'fighter';
const size = (HULL_CLASSES.find(h => h.id === cls) || { size: 1 }).size;
const W = 1500, H = 760;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; document.body.appendChild(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x05070d);
const pl = new THREE.PointLight(0xfff1dd, 2.2, 0, 0); pl.position.set(400, 300, 200); sc.add(pl);
sc.add(new THREE.AmbientLight(0x8090b0, 0.35)); sc.add(new THREE.HemisphereLight(0x6070a0, 0x101018, 0.4));
const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 5000);
const cols = [0x4dd6ff, 0xff5a3c, 0x8cff6a];
const seeds = (new URLSearchParams(location.search).get('seeds') || '1234,1311,1388').split(',').map(Number);
function row(y) {
  return cols.map((c, i) => { const s = buildShip(seeds[i], size, c, cls); s.position.set((i - 1) * 4.2 * size, y * size, 0); s.rotation.set(0.35, 2.4, 0.1); sc.add(s); return s; });
}
row(1.9);
loadHeroes('models/').then(() => {
  const ships = row(-1.9);
  cam.position.set(0, 0.6 * size, 24 * size); cam.lookAt(0, 0, 0);
  r.render(sc, cam); document.title = 'done ' + ships.map(s => s.userData.hero || 'proc').join(',');
});
