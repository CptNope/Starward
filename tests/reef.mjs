// Reefs: every plan is open water, everything in it can be reached, and air is never too far away.
import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { planReef, reefCast, breathes, AIR, EDGE, TOP, BAND, REEF_WORLDS } from '../src/reef-plan.js';
import { RNG } from '../src/rng.js';
let far = 0, vents = 0, posts = 0;
for (let s = 1; s <= 160; s++) {
  const p = planReef(s * 7919), q = planReef(s * 7919); assert.deepEqual([p.heart, p.wreck, p.posts, p.vents], [q.heart, q.wreck, q.posts, q.vents]);
  assert(p.floor(0, 0) < -6 && p.floor(0, 0) > -20, 'shelf at the entrance'); assert(p.floor(p.heart.x, p.heart.z) < -30, 'the trench is deep');
  assert(Math.hypot(p.heart.x, p.heart.z) < EDGE - 8 && Math.hypot(p.wreck.x, p.wreck.z) < EDGE - 20);
  assert(p.vents.length >= 6, p.vents.length + ' vents'); assert(p.vents.some(v => Math.hypot(v.x - p.heart.x, v.z - p.heart.z) < 16), 'air by the trench'); vents += p.vents.length; posts += p.posts.length;
  for (const o of p.posts) { assert(Math.abs(Math.hypot(o.x, o.z) - BAND) > o.r + 8, 'the rays’ ring is clear'); assert(Math.hypot(o.x, o.z) > 9 + o.r); assert(Math.hypot(o.x - p.heart.x, o.z - p.heart.z) > 7); for (const v of p.vents) assert(Math.hypot(o.x - v.x, o.z - v.z) > o.r + .5, 'a vent inside a stack'); }
  const r = new RNG(s), out = {};
  for (let i = 0; i < 90; i++) { // nearest breath: a vent, or straight up
    const a = r.range(0, 6.28), d = Math.sqrt(r.next()) * (EDGE - 9), x = Math.cos(a) * d, z = Math.sin(a) * d, y = p.floor(x, z), v = Math.min(...p.vents.map(o => Math.hypot(o.x - x, o.z - z))); assert(y < TOP - .5, 'room to swim'); far = Math.max(far, v);
  }
  for (let a = 0; a < 6.283; a += .02) { p.ring(a, out); assert(out.y < -2 && out.y > p.floor(out.x, out.z) + 3 && Math.hypot(out.x, out.z) < EDGE, 'a ray in the sand'); }
  const pos = { x: 300, y: -5, z: 40 }; p.collide(pos, .5); assert(Math.hypot(pos.x, pos.z) <= EDGE + .01); for (const o of p.posts) { const at = { x: o.x + .1, y: o.base + 1, z: o.z }; p.collide(at, .5); assert(Math.hypot(at.x - o.x, at.z - o.z) >= o.r); const over = { x: o.x, y: o.top + 1, z: o.z }; p.collide(over, .5); assert.equal(over.x, o.x); }
  const v = p.vents[0]; assert(breathes(p, true, { x: v.x, y: p.floor(v.x, v.z) + 2, z: v.z })); assert(breathes(p, false, { x: 30, y: TOP, z: 30 })); assert(breathes(p, true, { x: 0, y: TOP, z: 0 }));
  const away = [[40, 0], [0, 40], [-40, 0], [0, -40]].find(([x, z]) => p.vents.every(o => Math.hypot(o.x - x, o.z - z) > 5)); assert(!breathes(p, true, { x: away[0], y: TOP, z: away[1] }), 'ice shuts the surface');
}
// Sprinting drains air 1.6 times as fast; a slow swimmer covers about 5 m a second.
assert(far / 5 < AIR * .75, `${far.toFixed(0)} m to the nearest vent`);
const U = genUniverse('REEF'), names = new Set(); let n = 0, worlds = 0;
for (const s of U.systems) for (const p of getSystem(U, s.id).planets) { worlds++; if (!REEF_WORLDS.includes(p.biome?.id || p.biome)) continue; n++; const c = reefCast(U, s, p); assert.deepEqual(c, reefCast(U, s, p)); for (const k of ['ray', 'giant', 'jelly', 'hunter']) { assert(/^[A-Z]/.test(c[k].name)); names.add(c[k].name); } }
console.log(`PASS 160 reefs, ${(vents / 160).toFixed(1)} vents, ${(posts / 160).toFixed(1)} stacks, nearest vent within ${far.toFixed(0)} m · ${n}/${worlds} worlds have one, ${names.size} creature names`);
