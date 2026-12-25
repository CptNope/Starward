// The shape of a reef: a bowl of sea under a blue hole, from a bright shelf down to a dark trench.
// Water level is y = 0. No three.js here, so tests can check every plan without a browser.
import { RNG, hashInts, hashStr } from './rng.js';
import { cultureWord } from './gen/names.js';

export const REEF_WORLDS = ['ocean', 'jungle', 'ice', 'toxic', 'desert', 'crystal'];
export const REEF_R = 98, EDGE = REEF_R - 9, TOP = -1.55, AIR = 80, VENT_R = 3.6, BAND = 55;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function planReef(seed) {
  const r = new RNG(hashInts(seed, 9091)), heading = r.range(0, 6.283), hx = Math.cos(heading), hz = Math.sin(heading), p1 = r.range(0, 6), p2 = r.range(0, 6);
  const at = (u, v) => ({ x: hx * u - hz * v, z: hz * u + hx * v }), heart = at(68, r.range(-9, 9)), wreck = { ...at(r.range(6, 16), r.sign() * r.range(33, 37)), yaw: r.range(0, 6.283) };
  function floor(x, z) {
    const u = x * hx + z * hz, d = Math.hypot(x, z);
    let y = -10.5 - 23 * smooth(-12, 66, u) - 5 * (1 - smooth(5, 20, Math.hypot(x - heart.x, z - heart.z)));
    y += Math.sin(x * .09 + p1) * 1.3 + Math.sin(z * .11 + p2) * 1.3 + Math.sin((x - z) * .24 + p1) * .45 + Math.sin(x * .55 + p2) * Math.sin(z * .5 + p1) * .3;
    return y + (3 - y) * smooth(REEF_R - 17, REEF_R, d);
  }
  const taken = [{ x: 0, z: 0, r: 9 }, { ...heart, r: 7 }, { x: wreck.x, z: wreck.z, r: 13 }];
  function spot(rng, { min = 10, max = EDGE - 8, gap = 4, near, within = 14, test } = {}) {
    for (let i = 0; i < 160; i++) {
      const a = rng.range(0, 6.283), d = near ? rng.range(5, within) : Math.sqrt(rng.range(min * min, max * max)), x = (near?.x || 0) + Math.cos(a) * d, z = (near?.z || 0) + Math.sin(a) * d;
      if (Math.hypot(x, z) > max || taken.some(o => Math.hypot(o.x - x, o.z - z) < o.r + gap) || (test && !test(x, z))) continue;
      const p = { x, z, r: gap }; taken.push(p); return p;
    }
    return null;
  }
  // Sea stacks. They stay out of the ring the rays swim.
  const posts = [];
  for (let i = 0; i < 40 && posts.length < 9; i++) {
    const inner = r.chance(.6), s = spot(r, inner ? { min: 15, max: 38, gap: 5 } : { min: 72, max: 82, gap: 5 }); if (!s) continue;
    const rad = r.range(1.9, 3.6), f = floor(s.x, s.z), u = s.x * hx + s.z * hz, top = Math.min(u > 8 ? -14 : -3.5, f + r.range(5, 13));
    s.r = rad + 2.5; if (top > f + 3) posts.push({ x: s.x, z: s.z, r: rad, top, base: f });
  }
  // Bubbling vents to breathe from: one by the trench, one by the wreck, the rest spread out.
  const vents = [spot(r, { near: heart, within: 15, gap: 3 }), spot(r, { near: wreck, within: 20, gap: 3 })].filter(Boolean);
  for (let gap = 30; gap > 16 && vents.length < 10; gap -= 2) for (let i = 0; i < 14 && vents.length < 10; i++) { const s = spot(r, { gap: 3, test: (x, z) => vents.every(v => Math.hypot(v.x - x, v.z - z) > gap) }); if (s) vents.push(s); }
  function collide(pos, radius) {
    for (const o of posts) { if (pos.y > o.top + .2) continue; const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz) || 1e-4, R = o.r + radius + .25; if (d < R) { pos.x = o.x + dx / d * R; pos.z = o.z + dz / d * R; } }
    const d = Math.hypot(pos.x, pos.z); if (d > EDGE) { pos.x *= EDGE / d; pos.z *= EDGE / d; }
  }
  const blocksShot = p => p.y < floor(p.x, p.z) || posts.some(o => p.y < o.top && Math.hypot(p.x - o.x, p.z - o.z) < o.r);
  // The ring a ray swims: up to the surface to breathe, down over the sand.
  const ring = (a, out) => { const R = BAND + Math.sin(a * 3 + p1) * 5, x = Math.cos(a) * R, z = Math.sin(a) * R; out.x = x; out.z = z; out.y = Math.min(-2.4, Math.max(floor(x, z) + 6.5, -10.2 - 8.4 * Math.sin(a * 2 + p2))); return out; };
  return { heading, heart, wreck, floor, posts, vents, spot, taken, collide, blocksShot, ring, at };
}
// Where a diver can breathe. Under ice, only the hole you came down is open.
export const breathes = (plan, iced, p) => (p.y > TOP - .5 && (!iced || Math.hypot(p.x, p.z) < 6)) || plan.vents.some(v => Math.hypot(v.x - p.x, v.z - p.z) < VENT_R && p.y < plan.floor(v.x, v.z) + 12);

const NOUN = { ray: ['kite ray', 'veil ray', 'sheet ray', 'cloak ray'], giant: ['deep singer', 'moonback', 'hollow whale', 'drifting elder'], jelly: ['lantern', 'bell drifter', 'silk drifter', 'sting lantern'], hunter: ['trench eel', 'needlejaw', 'gulper', 'razorfin'] };
export function reefCast(U, sys, planet) {
  const r = new RNG(hashInts(hashStr('reef'), planet.seed)), culture = U.species[r.int(0, U.species.length - 1)].culture;
  return Object.fromEntries(Object.entries(NOUN).map(([k, list]) => { const w = cultureWord(culture, r, 2); return [k, { kind: k, name: w[0].toUpperCase() + w.slice(1) + ' ' + r.pick(list), hue: r.next(), seed: r.int(1, 1e9) }]; }));
}
