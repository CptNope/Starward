// Titans: which worlds have one, their fixed identity, and walks that keep clear of everything.
import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { makeSurface } from '../src/surface.js';
import { BIOMES } from '../src/data.js';
import { titanFor, awake, planWalk, KINDS, TITAN_REST } from '../src/titan-plan.js';
const U = genUniverse('TITAN'); let worlds = 0, titans = 0, walks = 0; const kinds = {}, names = new Set();
const seg = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - a.x - dx * u, p.z - a.z - dz * u); };
for (const s of U.systems) {
  const sys = getSystem(U, s.id);
  for (const p of sys.planets) {
    worlds++; const t = titanFor(U, sys, p); assert.deepEqual(t, titanFor(U, sys, p)); if (!t) continue;
    titans++; kinds[t.kind] = (kinds[t.kind] || 0) + 1; names.add(t.name); assert(KINDS[t.kind] && /^[A-Z]/.test(t.name) && t.size > 1);
    if (titans > 90) continue;
    const f = makeSurface(U, sys, p, BIOMES.find(b => b.id === (p.biome?.id || p.biome))), clear = f.sites.map(o => ({ x: o.x, z: o.z, r: 74 })), opt = { ok: (x, z) => f.mainland(x, z), clear };
    const w = planWalk(t.seed, opt); assert.deepEqual(w, planWalk(t.seed, opt)); if (!w) continue; walks++;
    w.forEach((a, i) => { const b = w[(i + 1) % w.length]; assert(f.mainland(a.x, a.z) && Math.abs(a.x) <= 300 && Math.abs(a.z) <= 300); for (const c of clear) assert(seg(c, a, b) >= c.r, 'walks through a site'); });
  }
}
assert(titans / worlds > .3 && titans / worlds < .5, titans + '/' + worlds); assert.equal(Object.keys(kinds).length, 3); assert(walks >= 72, walks + ' of 90');
assert(titanFor(U, getSystem(U, U.startSystem), getSystem(U, U.startSystem).planets[0]), 'the first world has one');
const spec = { key: 'a' }, P = { time: 100 }; assert(awake(P, spec)); P.titans = { a: { felled: 100 } }; assert(!awake(P, spec)); P.time += TITAN_REST; assert(awake(P, spec));
console.log(`PASS ${titans} titans on ${worlds} worlds, ${walks}/90 walks clear, ${names.size} names`, kinds);
