import assert from 'node:assert/strict';
import { makeSurface, PAD_CLEAR, PAD_LIMIT } from '../src/surface.js';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { BIOMES } from '../src/data.js';

let checks = 0;
for (const seed of ['STARWARD', 'shoreline', 'wayfarer']) {
  const U = genUniverse(seed);
  const counts = new Map();
  for (const system of U.systems) {
    const sys = getSystem(U, system.id);
    for (const p of sys.planets) {
      const biome = BIOMES.find(b => b.id === p.biome);
      const count = counts.get(biome.id) || 0;
      if (count >= 5) continue;
      counts.set(biome.id, count + 1);
      const s = makeSurface(U, sys, p, biome);
      assert(s.deposits.length >= 10 && s.caches.length >= 3 && s.camp);
      if (biome.id === 'ocean') assert(s.arch);
      const targets = [...s.sites, ...s.deposits, ...s.caches, s.camp];
      if (s.arch) targets.push(s.arch);
      const v=s.vista;
      assert(v && s.dry(v.x,v.z),p.name+' needs a dry landmark');
      for (const t of [...targets,...s.zones])
        assert(Math.hypot(t.x-v.x,t.z-v.z)>=(t.r||0)+17);
      targets.push(v);
      for (const t of targets) assert(s.mainland(t.x, t.z), p.name + ' isolated target');
      for (const request of [{ x: 0, z: 0 }, { x: -450, z: 450 }, { x: 450, z: -450 }, ...s.sites, v, s.deposits[0]]) {
        const pad = s.resolvePad(request);
        assert.deepEqual(s.resolvePad(pad), pad);
        assert(Math.abs(pad.x) <= PAD_LIMIT && Math.abs(pad.z) <= PAD_LIMIT);
        assert(s.mainland(pad.x, pad.z));
        assert(Math.hypot(v.x-pad.x,v.z-pad.z)>=52);
        assert(s.sites.every(t => Math.hypot(pad.x - t.x, pad.z - t.z) >= PAD_CLEAR - 0.01));
        const h = s.levelPad(pad), y = h(pad.x, pad.z);
        if (biome.water) assert(y > s.waterY);
        assert(Math.abs(y - h(pad.x + 10, pad.z + 10)) < 0.001);
        for (const t of targets) {
          const d = Math.hypot(pad.x - t.x, pad.z - t.z);
          assert(d > 25);
          if (d > 48) assert.equal(h(t.x, t.z), s.baseHeight(t.x, t.z));
          if (biome.water) assert(h(t.x, t.z) > s.waterY);
        }
        checks++;
      }
    }
  }
  assert.equal(counts.size, BIOMES.length);
}
console.log(checks + ' pad and target checks passed across three universes');
