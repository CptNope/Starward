import { RNG, clamp } from './rng.js';
import { nearTrail } from './trails.js';

// Weather velocity is in world units/s. A zero period means continuous exposure.
// The ground renderer, landing survey, field guide and player all read these profiles.
export const ECOLOGY = {
  desert: {
    plant: 'Barrel cactus', rock: 'Sandstone hoodoo', sky: 0x98634f, fleck: 0xffdf9b,
    weather: 'Blowing sand', wind: [7, -0.45, 1], stone: 0xb46336, leaf: 0x4d927c,
    danger: 'Scouring sand', color: 0xffae36, drain: 8, slow: 0.20, period: 8, duration: 4,
    advice: 'Cross between gusts. Sand slows movement and strips shields.',
  },
  ice: {
    plant: 'Frost rosette', rock: 'Glacial fins', sky: 0x5284c0, fleck: 0xf8fdff,
    weather: 'Snow flurries', wind: [1.3, -2.5, 0.9], stone: 0x7cd7f7, leaf: 0x315db9,
    danger: 'Freezing mist', color: 0x269dff, drain: 6, slow: 0.36, period: 0,
    advice: 'Skirt blue frost pockets. The cold slows your suit.',
  },
  jungle: {
    plant: 'Canopy fig', rock: 'Mossy outcrop', sky: 0x267f83, fleck: 0xe3ff74,
    weather: 'Drifting pollen', wind: [0.6, 0.38, -0.35], stone: 0x537056, leaf: 0x4aa75a,
    danger: 'Spore bloom', color: 0xf8ce36, drain: 10, slow: 0.1, period: 10, duration: 4,
    advice: 'Wait for the golden spore clouds to disperse.',
  },
  volcanic: {
    plant: 'Fire lily', rock: 'Basalt chimney', sky: 0x391e2a, fleck: 0xff8939,
    weather: 'Rising embers', wind: [1.1, 2.9, 0.7], stone: 0x393139, leaf: 0xff4722,
    danger: 'Lava vent', color: 0xff5218, drain: 18, slow: 0, period: 7, duration: 2.5,
    advice: 'Watch the vents. Cross the dark crust between eruptions.',
  },
  toxic: {
    plant: 'Sulfur cap', rock: 'Porous tuff', sky: 0x576438, fleck: 0xccfe48,
    weather: 'Acid haze', wind: [-0.95, 0.62, 0.2], stone: 0x475131, leaf: 0xd6e73e,
    danger: 'Acid vapor', color: 0xbff51e, drain: 13, slow: 0, period: 0,
    advice: 'Avoid bright green vapor. It eats through shields continuously.',
  },
  barren: {
    plant: 'Rust lichen', rock: 'Iron meteorite', sky: 0x070816, fleck: 0xd3ced2,
    weather: 'Regolith drift', wind: [-2.4, -0.24, 0.7], stone: 0x56515b, leaf: 0xc47b3b,
    danger: 'Radiation leak', color: 0xff8547, drain: 9, slow: 0, period: 0,
    advice: 'Walk around irradiated impact scars. The orange edge marks exposure.',
  },
  ocean: {
    plant: 'Fan palm', rock: 'Coral limestone', sky: 0x2466aa, fleck: 0xd0fcff,
    weather: 'Sea spray', wind: [3.5, -0.75, -1], stone: 0xc2ac8d, leaf: 0x1f9977,
    danger: 'Tidal surge', color: 0x19eaff, drain: 7, slow: 0.3, period: 9, duration: 3,
    advice: 'Watch the shallows. Surges slow you until the water recedes.',
  },
  crystal: {
    plant: 'Prism bloom', rock: 'Amethyst geode', sky: 0x241349, fleck: 0xffbdff,
    weather: 'Prism motes', wind: [-0.45, 0.88, 0.45], stone: 0x8758db, leaf: 0x49e1eb,
    danger: 'Resonance burst', color: 0xf47aff, drain: 20, slow: 0, period: 6, duration: 1.6,
    advice: 'Cross after the violet flash. Resonance bursts hit hard.',
  },
};

export function makeZones(seed, id, height, waterY, protectedAreas, trails = null) {
  const r = new RNG(seed).fork('hazard-zones'), profile = ECOLOGY[id];
  const zones = trails ? [trails.tide] : [];
  // Favour the shore on ocean worlds and depressions on toxic worlds.
  for (let i = 0; i < 600 && zones.length < 12; i++) {
    const x = r.range(-385, 385), z = r.range(-385, 385), radius = r.range(11, 21);
    const h = height(x, z);
    if (id === 'ocean' && (h < waterY - 0.85 || h > waterY + 2.5)) continue;
    if (id === 'toxic' && h > 2) continue;
    if (nearTrail(trails, x, z, radius + 9) || Math.hypot(x, z) < 50 + radius ||
        protectedAreas.some(p => Math.hypot(x - p.x, z - p.z) < radius + (p.r || 0) + 16) ||
        zones.some(p => Math.hypot(x - p.x, z - p.z) < radius + p.r + 28)) continue;
    zones.push({ x, z, r: radius, phase: r.next() * profile.period });
  }
  return zones;
}

export function zoneState(profile, zone, time) {
  if (!profile.period) return { active: true, remaining: 0 };
  const t = (time + zone.phase) % profile.period;
  const active = t < profile.duration;
  return { active, remaining: (active ? profile.duration : profile.period) - t };
}

export function exposureAt(env, pos, time) {
  if (!env.zones) return null;
  for (const zone of env.zones) {
    const distance = Math.hypot(pos.x - zone.x, pos.z - zone.z) - zone.r;
    if (distance > 12) continue;
    const profile = env.profile;
    const { active, remaining } = zoneState(profile, zone, time);
    const exposed = distance <= 0 && active;
    const label = distance > 0 ? Math.ceil(distance) + ' m' :
      active ? 'Exit now' : 'Surge in ' + Math.ceil(remaining) + 's';
    return { exposed, profile, label: profile.danger + ' · ' + label };
  }
  return null;
}

export function applyExposure(me, stats, env, time, dt, field) {
  const inField = field?.exposed;
  const shelter = env.sheltered?.(me.pos);
  const safe = shelter || (env.pad && Math.hypot(me.pos.x - env.pad.x, me.pos.z - env.pad.z) <= 23) ||
    env.towns?.some(t => Math.hypot(me.pos.x - t.center.x, me.pos.z - t.center.z) < 31);
  if (!inField && time - me.lastHit > 3) {
    me.shield = Math.min(stats.pShieldMax, me.shield + stats.pShieldRegen * dt * (shelter && env.base.solar ? 2 : 1));
  }
  if (shelter && env.watch?.worker?.posting.job === 'medic' && me.hp > 0 && time-me.lastHit > 3)
    me.hp = Math.min(stats.hpMax,me.hp + 2*dt);
  const rate = inField ? field.profile.drain : safe ? 0 : env.hazard * 0.5;
  if (!rate) return;
  const damage = rate * stats.hazard * dt;
  const absorbed = Math.min(me.shield, damage);
  me.shield -= absorbed;
  me.hp = Math.max(0, me.hp - (damage - absorbed) * 0.5);
}

// Give walking actors a tangent around a field instead of steering them straight through.
export function avoidZones(zones, pos, step) {
  if (!zones) return;
  for (const z of zones) {
    const dx = pos.x - z.x, dz = pos.z - z.z, d = Math.hypot(dx, dz);
    if (d > z.r + 4 || d < 0.001) continue;
    const nx = dx / d, nz = dz / d;
    const inward = -(nx * step.x + nz * step.z);
    if (inward <= 0) continue;
    const side = nx * step.z - nz * step.x < 0 ? -1 : 1;
    const bias = clamp((z.r + 4 - d) / 3, 0, 1) * inward;
    step.x += bias * (nx - side * nz);
    step.z += bias * (nz + side * nx);
  }
}

// Keep these separate from resource and prop rolls. Reserve clear circles around
// interactive objects, hazard boundaries, and the approach to the player's ship.
export function formationSites(surface, planet, pad) {
  const r = new RNG(planet.seed).fork('biome-formations');
  const list = [];
  const size = { jungle: 12, ocean: 8, desert: 9, ice: 11, volcanic: 8, toxic: 7, barren: 6, crystal: 10 }[planet.biome];
  const reserved = [...surface.sites, ...surface.zones, ...surface.deposits, ...surface.caches];
  if (surface.arch) reserved.push(surface.arch);
  if (surface.vista) reserved.push(surface.vista);
  if (surface.camp) reserved.push({ ...surface.camp, r: 15 });
  for (let i = 0; i < 950 && list.length < 78; i++) {
    const near = i < 24;
    const angle = r.range(0, Math.PI * 2), distance = r.range(34, 105);
    const x = near ? pad.x + Math.cos(angle) * distance : r.range(-415, 415);
    const z = near ? pad.z + Math.sin(angle) * distance : r.range(-415, 415);
    if (Math.abs(x) > 415 || Math.abs(z) > 415 || Math.hypot(x - pad.x, z - pad.z) < 34) continue;
    if (nearTrail(surface.trails, x, z, 10) || !surface.dry(x, z) || surface.slope(x, z) > 0.42) continue;
    if (reserved.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || 0) + 11) ||
        list.some(p => Math.hypot(p.x - x, p.z - z) < 19)) continue;
    const span = size * r.range(0.65, 1.2);
    list.push({ x, z, span, r: span * (planet.biome === 'ocean' ? 0.22 : 0.33), yaw: r.range(0, 6.28) });
  }
  return list;
}
