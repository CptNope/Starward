// Skies: every hop from the arrival isle to the crown can be flown by an ordinary glide.
import assert from 'node:assert/strict';
import { planSky, skyCast, glideRates, GLIDE, SKY_WORLDS } from '../src/sky-plan.js';
import { REEF_WORLDS } from '../src/reef-plan.js';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { BIOMES } from '../src/data.js';
for (const b of BIOMES) assert(SKY_WORLDS.includes(b.id) || REEF_WORLDS.includes(b.id), b.id + ' has a sea or a sky');
let isles = 0, top = 0, tight = 1e9;
for (let s = 1; s <= 200; s++) {
  const p = planSky(s * 6151), q = planSky(s * 6151); assert.deepEqual(p.isles, q.isles); isles += p.isles.length;
  assert(p.main.length >= 7 && p.isles.length >= 10, `${p.main.length} main, ${p.isles.length} isles`); assert.equal(p.crown.kind, 'crown'); top = Math.max(top, p.crown.y);
  for (const a of p.isles) for (const b of p.isles) if (a.i < b.i) assert(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + 4, 'isles touch');
  for (const o of p.isles) if (o.i) assert(p.winds.some(w => w.b === o.i), 'no wind to an isle');
  // Fly each hop: rise in the wind, then point at the next isle and let go of everything else.
  for (const w of p.winds) {
    const B = p.isles[w.b]; assert(p.far(p.isles[w.a], w.x, w.z) < -1.5, 'the wind rises from solid ground'); let x = w.x, z = w.z, y = w.top - 1, n = 0; const g = glideRates(0);
    while (y > -60 && n++ < 4000) { const d = Math.hypot(B.x - x, B.z - z) || 1, step = Math.min(d, g.speed / 60); x += (B.x - x) / d * step; z += (B.z - z) / d * step; y -= g.sink / 60; if (p.far(B, x, z) < -1) break; }
    const over = y - p.surface(B, x, z); tight = Math.min(tight, over); assert(over > 1.5, `short by ${(-over).toFixed(1)} m on seed ${s}`);
    for (let u = 0; u < 1; u += .1) assert(!p.rock({ x: w.x, y: w.y + 1.2 + (w.top - w.y - 1.2) * u, z: w.z }), 'rock in the wind');
  }
  for (const o of p.isles) { assert.equal(p.under(o.x, o.z), o); assert(p.rock({ x: o.x, y: o.y - 2.4, z: o.z }) && !p.rock({ x: o.x, y: o.y + 2, z: o.z })); }
  for (const r of p.rings) assert(!p.rock(r), 'a ring in the rock');
}
const U = genUniverse('SKY'); let n = 0; for (const s of U.systems.slice(0, 40)) for (const p of getSystem(U, s.id).planets) { const c = skyCast(U, s, p); assert.deepEqual(c, skyCast(U, s, p)); assert.equal(Object.keys(c).length, 5); n++; }
console.log(`PASS 200 skies, ${(isles / 200).toFixed(1)} isles, crowns up to ${top.toFixed(0)} m, tightest landing ${tight.toFixed(1)} m over, ${n} worlds cast`);
