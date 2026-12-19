import assert from 'node:assert/strict';
import { BIOMES } from '../src/data.js';
import { ECOLOGY, applyExposure, avoidZones, exposureAt, formationSites, zoneState } from '../src/ecology.js';
import { makeSurface } from '../src/surface.js';
import { genUniverse, getSystem } from '../src/gen/universe.js';

const U = genUniverse('STARWARD');
let maps = 0, fields = 0;
for (const biome of BIOMES) {
  const profile = ECOLOGY[biome.id];
  assert(profile && profile.drain > 0);
  const sample = { x: 70, z: 20, r: 16, phase: 0 };
  const env = { profile, zones: [sample], hazard: biome.hazard, pad: { x: 0, z: 0 } };
  const make = () => ({ pos: sample, shield: 1, hp: 100, lastHit: -10 });
  const stats = { pShieldRegen: 4, pShieldMax: 25, hazard: 1 };
  const active = exposureAt(env, sample, 0);
  assert(active.exposed);
  assert(!exposureAt(env, { x: 88, z: 20 }, 0).exposed);
  assert.equal(exposureAt(env, env.pad, 0), null);
  const me = make(), trained = make();
  applyExposure(me, stats, env, 0, 1, active);
  applyExposure(trained, { ...stats, hazard: 0.5 }, env, 0, 1, active);
  assert.equal(me.shield, 0);
  assert.equal(me.hp, 100 - (profile.drain - 1) / 2);
  assert(trained.hp > me.hp);
  for (let i = 0; i < 100; i++) applyExposure(trained, stats, env, 0, 0.01, active);
  assert(trained.hp < me.hp);
  const shelter = make();
  shelter.pos = env.pad;
  applyExposure(shelter, stats, env, 10, 1, null);
  assert.equal(shelter.shield, 5);
  if (profile.period) {
    assert(!zoneState(profile, sample, profile.duration).active);
    assert(zoneState(profile, sample, profile.period).active);
    assert(!exposureAt(env, sample, profile.duration + 0.1).exposed);
  } else assert(exposureAt(env, sample, 32).exposed);
  const step = { x: -1, z: 0 };
  avoidZones([sample], { x: 87, z: 20 }, step);
  assert.equal(step.x, 0);
  assert(Math.abs(step.z) > 0);
  let n = 0;
  for (const system of U.systems) {
    const sys = getSystem(U, system.id);
    for (const planet of sys.planets.filter(p => p.biome === biome.id)) {
      const surface = makeSurface(U, sys, planet, biome);
      assert(surface.zones.length > 0, planet.name);
      const protectedPoints = [...surface.sites, ...surface.deposits, ...surface.caches, surface.camp];
      if (surface.arch) protectedPoints.push(surface.arch);
      for (const zone of surface.zones) {
        const pad = surface.resolvePad(zone);
        assert(Math.hypot(pad.x - zone.x, pad.z - zone.z) >= zone.r + 40);
        for (const p of protectedPoints) assert(Math.hypot(p.x - zone.x, p.z - zone.z) >= zone.r + (p.r || 0) + 16);
        fields++;
      }
      const pad = surface.resolvePad();
      const spots = formationSites(surface, planet, pad);
      assert.deepEqual(spots, formationSites(surface, planet, pad));
      assert(spots.length > 0);
      for (const p of spots) {
        assert(Math.hypot(p.x - pad.x, p.z - pad.z) >= 34);
        assert(surface.dry(p.x, p.z));
      }
      maps++;
      if (++n === 8) break;
    }
    if (n === 8) break;
  }
  assert.equal(n, 8);
}
console.log('Verified ' + fields + ' zones across ' + maps + ' maps and ' + BIOMES.length + ' hazard profiles');
