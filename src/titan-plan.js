// Titans: which worlds have one, what kind it is, and the loop it walks. No three.js, so tests can
// check every world.
import { RNG, hashInts, hashStr } from './rng.js';
import { cultureWord } from './gen/names.js';

export const TITAN_REST = 7200;
export const KINDS = {
  strider: { label: 'Longstrider', legs: 17, body: [5.2, 4.4, 9.5], neck: 7, head: 2.1, shell: 0, speed: 3.4 },
  mossback: { label: 'Mossback', legs: 11, body: [7.6, 5, 11], neck: 5, head: 2.6, shell: 1, speed: 2.4 },
  spireneck: { label: 'Spireneck', legs: 13.5, body: [5.8, 5, 11.5], neck: 14, head: 1.9, shell: 0, speed: 2.9 },
};
export const titanKey = (sys, planet) => sys.id + '/' + planet.id;
// About two worlds in five, and always the first world of the first system.
export function titanFor(U, sys, planet) {
  const r = new RNG(hashInts(hashStr('titan:' + U.seed), sys.id, planet.id)), home = sys.id === U.startSystem && planet.id === 0;
  if (!r.chance(.4) && !home) return null;
  const w = cultureWord(U.species[r.int(0, U.species.length - 1)].culture, r, 2), kind = r.pick(Object.keys(KINDS));
  return { key: titanKey(sys, planet), name: w[0].toUpperCase() + w.slice(1), kind, seed: r.int(1, 1e9), size: r.range(1.35, 1.75), hue: r.range(-.06, .06) };
}
export const awake = (P, spec) => { const t = P.titans?.[spec.key]?.felled; return t === undefined || (P.time || 0) - t >= TITAN_REST; };
export const coreHp = lvl => 760 + lvl * 285;
export const knotHp = lvl => 80 + lvl * 38;

// A closed walk over open ground, clear of towns, camps, ruins and the landing pad.
export function planWalk(seed, { ok, clear, reach = 300 }) {
  const seg = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x - a.x - dx * u, p.z - a.z - dz * u); };
  const line = (a, b) => { if (clear.some(c => seg(c, a, b) < c.r)) return false; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 12); let wet = 0; for (let i = 0; i <= n; i++) if (!ok(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) wet++; return wet <= n * .34; };
  let best = null;
  for (let t = 0; t < 40; t++) {
    const r = new RNG(hashInts(seed, t)), cx = r.range(-150, 150), cz = r.range(-150, 150), R = r.range(75, 190), n = 7, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, d = R * r.range(.8, 1.2), x = Math.max(-reach, Math.min(reach, cx + Math.cos(a) * d)), z = Math.max(-reach, Math.min(reach, cz + Math.sin(a) * d)); if (ok(x, z)) pts.push({ x, z }); }
    const loop = pts.length >= 3 && pts.every((p, i) => line(p, pts[(i + 1) % pts.length]));
    if (!loop) continue;
    const len = pts.reduce((s, p, i) => s + Math.hypot(p.x - pts[(i + 1) % pts.length].x, p.z - pts[(i + 1) % pts.length].z), 0);
    if (!best || len > best.len) best = { pts, len };
    if (best.len > 700) break;
  }
  return best?.pts || null;
}
