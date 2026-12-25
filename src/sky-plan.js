// The shape of a sky: floating isles climbing from an arrival isle to a crown, joined by updrafts.
// y = 0 is the arrival isle. No three.js here, so tests can check that every hop can be flown.
import { RNG, hashInts, hashStr } from './rng.js';
import { cultureWord } from './gen/names.js';

export const SKY_WORLDS = ['volcanic', 'barren', 'crystal', 'desert', 'jungle'];
export const GLIDE = { speed: 13, sink: 2.4, lift: 11, wind: 2.8 }, FLOOR = -42;
export const RATIO = GLIDE.speed / GLIDE.sink;

export function planSky(seed) {
  const r = new RNG(hashInts(seed, 4177)), isles = [];
  const edge = (o, a) => o.r * (1 + .11 * Math.sin(a * 3 + o.p) + .07 * Math.sin(a * 5 + o.p * 2));
  const far = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return Math.hypot(dx, dz) - edge(o, Math.atan2(dz, dx)); };
  const make = (x, z, y, rad, kind, from) => { const o = { i: isles.length, x, z, y, r: rad, kind, from: from?.i ?? -1, p: r.range(0, 6.283), deep: rad * r.range(.9, 1.35) }; isles.push(o); return o; };
  const open = (x, z, rad) => isles.every(o => Math.hypot(o.x - x, o.z - z) > o.r * 1.18 + rad * 1.18 + 9);
  let at = make(0, 0, 0, 13, 'arrival'), dir = r.range(0, 6.283); const heading = dir, links = [];
  function hop(from, kind, rad, gap, rise, spread) {
    for (let i = 0; i < 60; i++) {
      const a = dir + r.range(-spread, spread) * (1 + i / 20), g = gap(), d = from.r + rad + g, x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d; if (!open(x, z, rad)) continue;
      const o = make(x, z, from.y + rise(), rad, kind, from); links.push([from.i, o.i]); return [o, a];
    }
    return null;
  }
  const main = [at];
  for (let i = 0; i < 7; i++) { const n = hop(at, i === 6 ? 'crown' : 'isle', i === 6 ? 17 : r.range(8, 13), () => r.range(20, 34), () => r.range(6, 11), .9); if (!n) break; [at, dir] = n; main.push(at); }
  at.kind = 'crown'; if (at.r < 14) at.r = 14;
  for (let i = 0, k = 0; i < 12 && k < 4; i++) { const from = main[1 + (i * 2 + k) % (main.length - 2)]; dir = r.range(0, 6.283); if (hop(from, 'side', r.range(6, 8.5), () => r.range(15, 26), () => r.range(-5, 4), .6)) k++; }
  // One updraft for each hop, near the edge that faces it, tall enough to glide across with room to spare.
  const winds = links.map(([a, b]) => { const A = isles[a], B = isles[b], t = Math.atan2(B.z - A.z, B.x - A.x), d = A.r * .62, x = A.x + Math.cos(t) * d, z = A.z + Math.sin(t) * d, gap = Math.hypot(B.x - x, B.z - z) - B.r * .8; return { x, z, y: A.y, top: Math.max(A.y + 11, B.y + 5 + gap / RATIO * 1.55), a, b, r: GLIDE.wind }; });
  const bump = (x, z) => Math.sin(x * .35) * Math.cos(z * .31) * .35 + Math.sin(x * .9 + z * .7) * .12;
  const surface = (o, x, z) => { const d = -far(o, x, z); return o.y + bump(x, z) * Math.min(1, Math.max(0, d / 3)); };
  // The isle you'd be standing on or falling onto from height y.
  function under(x, z, y = 1e9) { let best = null; for (const o of isles) if (far(o, x, z) <= 0 && surface(o, x, z) <= y + .9 && (!best || o.y > best.y)) best = o; return best; }
  const height = (x, z) => { const o = under(x, z); return o ? surface(o, x, z) : FLOOR; };
  const belly = (o, x, z) => { const d = -far(o, x, z) / o.r; return o.y - 1.2 - o.deep * Math.pow(Math.max(0, Math.min(1, d)), .75); };
  const rock = p => isles.some(o => { if (far(o, p.x, p.z) > 0) return false; return p.y < surface(o, p.x, p.z) - .05 && p.y > belly(o, p.x, p.z); });
  // Rings to fly through on the way across each main hop.
  const rings = []; for (let i = 0; i + 1 < main.length; i++) { const w = winds.find(w => w.a === main[i].i && w.b === main[i + 1].i), B = main[i + 1]; for (const u of [.36, .7]) { const x = w.x + (B.x - w.x) * u, z = w.z + (B.z - w.z) * u, run = Math.hypot(x - w.x, z - w.z); rings.push({ x, z, y: w.top + 2.8 - run / RATIO, yaw: Math.atan2(B.x - w.x, B.z - w.z) }); } }
  const taken = [...winds.map(w => ({ x: w.x, z: w.z, r: 3 })), { x: at.x, z: at.z, r: 4 }, { x: 0, z: 0, r: 4 }];
  function spot(rng, o, gap = 2.4) { for (let i = 0; i < 80; i++) { const a = rng.range(0, 6.283), d = Math.sqrt(rng.next()) * o.r * .82, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (far(o, x, z) > -1.6 || taken.some(t => Math.hypot(t.x - x, t.z - z) < t.r + gap)) continue; const p = { x, z, r: gap }; taken.push(p); return p; } return null; }
  return { isles, main, crown: at, winds, rings, heading, far, edge, surface, under, height, belly, rock, spot, taken };
}
const NOUN = { kite: ['kitefin', 'skimwing', 'ribbon gull', 'windsprite'], drifter: ['cloud grazer', 'featherback', 'sailback', 'high wanderer'], puff: ['puffer', 'balloon moss', 'bounder', 'gasbag'], serpent: ['sky serpent', 'storm ribbon', 'cloud wyrm', 'long wind'], hawk: ['stormcrow', 'razor kite', 'thunderbeak', 'shrieker'] };
export function skyCast(U, sys, planet) {
  const r = new RNG(hashInts(hashStr('sky'), planet.seed)), culture = U.species[r.int(0, U.species.length - 1)].culture;
  return Object.fromEntries(Object.entries(NOUN).map(([k, list]) => { const w = cultureWord(culture, r, 2); return [k, { kind: k, name: w[0].toUpperCase() + w.slice(1) + ' ' + r.pick(list), hue: r.next() }]; }));
}
// One step of gliding. `look` is the pitch: down is fast and steep, up is slow and floaty.
export function glideRates(look) { const k = Math.max(-1, Math.min(1, look / .7)); return k < 0 ? { speed: GLIDE.speed - k * 10, sink: GLIDE.sink - k * 9 } : { speed: GLIDE.speed - k * 4.5, sink: GLIDE.sink - k * .5 }; }
