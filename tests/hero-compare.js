// Renders procedural (top) vs hero (bottom) hulls in three faction colours. See docs/MODELS.md.
// npx esbuild tests/hero-compare.js --bundle --format=iife --outfile=dist/compare.js; serve dist/ and open compare.html?cls=fighter or ?station=wheel
import * as THREE from 'three';
import { buildShip } from '../src/ships.js';
import { buildStation } from '../src/stations.js';
import { loadHeroes } from '../src/heroes.js';
import { HULL_CLASSES } from '../src/data.js';
const qs = new URLSearchParams(location.search);
const station = qs.get('station'); // a station kind (wheel, spire, citadel, yard, hub, outpost, rock) instead of a hull class
const cls = qs.get('cls') || 'fighter';
const size = station ? 1 : (HULL_CLASSES.find(h => h.id === cls) || { size: 1 }).size;
const W = 1500, H = 760;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; document.body.appendChild(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x05070d);
const pl = new THREE.PointLight(0xfff1dd, 2.2, 0, 0); pl.position.set(400, 300, 200); sc.add(pl);
sc.add(new THREE.AmbientLight(0x8090b0, 0.35)); sc.add(new THREE.HemisphereLight(0x6070a0, 0x101018, 0.4));
const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 5000);
const cols = [0x4dd6ff, 0xff5a3c, 0x8cff6a];
const seeds = (new URLSearchParams(location.search).get('seeds') || '1234,1311,1388').split(',').map(Number);
function row(y) {
  return cols.map((c, i) => { const s = station ? buildStation(seeds[i], c, station) : buildShip(seeds[i], size, c, cls); if (station) s.position.set((i - 1) * 300, y * 92, 0); else s.position.set((i - 1) * 4.2 * size, y * size, 0); s.rotation.set(station ? 0.5 : 0.35, 2.4, station ? 0 : 0.1); sc.add(s); return s; });
}
row(1.9);
loadHeroes('models/').then(() => {
  const ships = row(-1.9);
  if (station) cam.position.set(0, 60, 1180); else cam.position.set(0, 0.6 * size, 24 * size); cam.lookAt(0, 0, 0);
  r.render(sc, cam); document.title = 'done ' + ships.map(s => s.userData.hero || 'proc').join(',');
});
