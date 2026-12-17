// Renders procedural (top) vs hero (bottom) hulls in three faction colours. See docs/MODELS.md.
// npx esbuild tests/hero-compare.js --bundle --format=iife --outfile=dist/compare.js; serve dist/ and open compare.html?cls=fighter, ?station=wheel or ?creature=beast&walk=0.4
import * as THREE from 'three';
import { buildShip } from '../src/ships.js';
import { buildStation } from '../src/stations.js';
import { buildCreature, animateCreature } from '../src/creatures.js';
import { buildCharacter, animateCharacter } from '../src/models.js';
import { genUniverse } from '../src/gen/universe.js';
import { loadHeroes } from '../src/heroes.js';
import { HULL_CLASSES } from '../src/data.js';
const qs = new URLSearchParams(location.search);
const station = qs.get('station'); // a station kind (wheel, spire, citadel, yard, hub, outpost, rock) instead of a hull class
const creature = qs.get('creature'); // a body plan (beast, raptor, crawler, spider, floater, flyer, golem)
const character = qs.get('character'); // a role (soldier, pilot, engineer, scientist, smuggler, captain), one species per column
const walk = +(qs.get('walk') || 0);
const UNI = character ? genUniverse(42) : null; // seconds of walk cycle to play before the picture, to check the rig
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
  return cols.map((c, i) => { let s;
    if (character) { s = buildCharacter(UNI.species[i % UNI.species.length], seeds[i], c, { role: character }); if (walk) for (let t = 0; t < walk; t += 1 / 30) animateCharacter(s, 1 / 30, { walkT: t, speed: 4 }); }
    else if (creature) { for (let k = seeds[i]; ; k++) { s = buildCreature(k, 5, creature === 'golem' ? 'guardian' : null); if (s.userData.plan === creature) break; } }
    else s = station ? buildStation(seeds[i], c, station) : buildShip(seeds[i], size, c, cls);
    if (creature && walk) for (let t = 0; t < walk; t += 1 / 30) animateCreature(s, 1 / 30, { walkT: t, speed: 5 }); if (character) s.position.set((i - 1) * 2.2, y * 1.25 - 1.2, 0); else if (creature) s.position.set((i - 1) * 5, y * 1.4 - 1, 0); else if (station) s.position.set((i - 1) * 300, y * 92, 0); else s.position.set((i - 1) * 4.2 * size, y * size, 0); if (character) s.rotation.set(0.1, 2.6, 0); else if (creature) s.rotation.set(0.15, 2.3, 0); else s.rotation.set(station ? 0.5 : 0.35, 2.4, station ? 0 : 0.1); sc.add(s); return s; });
}
row(1.9);
loadHeroes('models/').then(() => { try {
  const ships = row(-1.9);
  if (character) cam.position.set(0, -0.6, 14); else if (creature) cam.position.set(0, 1, 26); else if (station) cam.position.set(0, 60, 1180); else cam.position.set(0, 0.6 * size, 24 * size); cam.lookAt(0, character ? -0.8 : 0, 0);
  r.render(sc, cam); document.title = 'done ' + ships.map(s => s.userData.hero || 'proc').join(',');
} catch (e) { console.error('compare failed', e.stack); document.title = 'done error'; } });
