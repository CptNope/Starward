// The Precursor trail: seven beacons hidden across the galaxy, found one after another. Each
// is a search ring on the galaxy map that tightens as you scan anomalies. Attuning the third
// opens the Void Rift; all seven grant the Precursor key.
import * as THREE from 'three';
import { RNG, hashStr } from './rng.js';
import { dist } from './gen/universe.js';
import { glowSprite, disposeTree } from './models.js';

export const BEACONS = 7, RIFT_AT = 3, ATTUNE = 8;
export const LORE = [
  'A voice older than any star chart: “We were the first to listen to the Void. It listened back.”',
  '“We built the lanes you fly. We built them as a fence.”',
  '“Below the fence there is a tide. We sealed it in a pocket of nothing, and set seven bells to ring if it stirred.” A rift tears open nearby.',
  '“It does not hunger. It answers. Every ship that falls into it comes back wearing its shape.”',
  '“We tried to go deeper. Each layer was colder, and each was more like us.”',
  '“The last of us became the bells. If you hear us, the tide is rising again.”',
  '“Take the key. Go as deep as you dare, and come back. That is all we ever managed.”',
];

// Seven systems spread around the disc, far from the start and from each other.
export function beacons(U) {
  if (U.beacons) return U.beacons;
  const r = new RNG(hashStr('precursor:' + U.seed)), start = U.systems[U.startSystem];
  const out = [];
  const pool = U.systems.filter(s => s.id !== U.startSystem && !U.factions.some(f => f.home === s.id));
  // The first beacon sits in reach of a new captain; each one after is a little farther out.
  for (let i = 0; i < BEACONS; i++) {
    const want = 8 + i * 6.5;
    const ranked = pool.filter(s => !out.includes(s.id) && out.every(o => dist(U.systems[o], s) > 7))
      .map(s => [s, Math.abs(dist(start, s) - want) + r.range(0, 4)]).sort((a, b) => a[1] - b[1]);
    out.push((ranked[0] || [pool[i]])[0].id);
  }
  U.beacons = out;
  return out;
}

export function trail(p) { return p.precursor ??= { found: [], clues: 0 }; }
export const nextBeacon = (U, p) => { const t = trail(p), b = beacons(U); return t.found.length < BEACONS ? b[t.found.length] : null; };
export const riftOpen = (U, p) => trail(p).found.length >= RIFT_AT;
export const riftSystem = U => beacons(U)[RIFT_AT - 1];
export const hasKey = p => trail(p).found.length >= BEACONS;

// The search ring for the next beacon: a centre offset from the truth and a radius that
// shrinks with each clue. Three clues pin it exactly.
export function searchRing(U, p) {
  const id = nextBeacon(U, p);
  if (id === null) return null;
  const s = U.systems[id], t = trail(p), radius = [11, 6.5, 3, 0][Math.min(3, t.clues)];
  const r = new RNG(hashStr('ring:' + U.seed + ':' + id + ':' + t.clues));
  const a = r.range(0, Math.PI * 2), off = radius * r.range(0.2, 0.75);
  return { id, x: s.x + Math.cos(a) * off, y: s.y + Math.sin(a) * off, radius, exact: radius === 0 };
}

export function addClue(p) { const t = trail(p); if (t.clues < 3) { t.clues++; return true; } return false; }

// ---------------- In-system ----------------
export function placeBeacon(mode, sig) {
  const g = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.OctahedronGeometry(60, 0), new THREE.MeshBasicMaterial({ color: 0x9ff7ff, wireframe: true }));
  stone.scale.set(0.55, 1.6, 0.55);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(120, 2.5, 6, 64), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  const halo2 = halo.clone(); halo2.scale.setScalar(1.45);
  g.add(stone, halo, halo2, glowSprite(0x7ff3ff, 520, 0.85));
  g.position.copy(sig.pos); mode.scene.add(g);
  Object.assign(sig, { mesh: g, core: stone, ring: halo, ring2: halo2, beacon: true, resolved: true, name: '◬ Precursor beacon' });
}

export function spinBeacon(sig, dt) {
  sig.core.rotation.y += dt * 0.4; sig.ring.rotation.x += dt * 0.5; sig.ring2.rotation.y -= dt * 0.3;
}

export function removeBeacon(mode, sig) {
  mode.scene.remove(sig.mesh); disposeTree(sig.mesh); sig.mesh = null;
}
