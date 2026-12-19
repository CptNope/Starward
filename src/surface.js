import { RNG, Noise, clamp, hashInts } from './rng.js';

import { makeZones } from './ecology.js';
import { coastTrails, trailDistance, nearTrail } from './trails.js';

// The mesh, survey, projectiles and walkers all use the same triangles on every device.
export const SIZE = 900, SEGMENTS = 150, PAD_LIMIT = 380, PAD_CLEAR = 62;
const STEP = SIZE / SEGMENTS, STRIDE = SEGMENTS + 1;
const amplitudes = { desert: 14, ice: 20, jungle: 16, volcanic: 26, toxic: 12, barren: 22, ocean: 10, crystal: 24 };
function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const origin = { x: 0, z: 0 };

// Keep v0.8.1 site rolls isolated from all new features.
export function makeSites(U, sys, planet) {
  const r = new RNG(hashInts(planet.seed, 991));
  const sites = [];
  for (let i = 0; i < planet.outposts; i++) {
    let x, z, tries = 0;
    do { const a = r.range(0, 6.28), d = r.range(90, 360); x = Math.cos(a) * d; z = Math.sin(a) * d; tries++; }
    while (tries < 30 && sites.some(s => Math.hypot(s.x - x, s.z - z) < 110));
    const pirate = U.factions.find(f => f.ideology === 'pirate');
    const kind = r.weighted([['faction', planet.owner !== null ? 5 : 1], ['pirate', 2 + sys.danger * 0.4], ['ruins', 2]]);
    sites.push({ x, z, kind, faction: kind === 'faction' ? (planet.owner ?? r.int(0, U.factions.length - 1)) : kind === 'pirate' ? pirate.id : null, r: 38 });
  }
  // Keep the original rolls and guarantee a first port of call, even for
  // starts whose innermost planet rolled only ruins or hostile camps.
  if (sys.id === U.startSystem && planet.id === 0) {
    const sponsor = U.factions.find(f => f.ideology === 'mercantile');
    if (sponsor && !sites.some(s => s.faction === sponsor.id)) {
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8, x = 228 * Math.sin(angle), z = 228 * Math.cos(angle);
        if (sites.some(s => Math.hypot(x - s.x, z - s.z) < 110)) continue;
        sites.push({ x, z, kind: 'faction', faction: sponsor.id, r: 38 });
        break;
      }
    }
  }
  return sites;
}

function sampler(grid) {
  return (x, z) => {
    const fx = clamp((x + SIZE / 2) / STEP, 0, SEGMENTS);
    const fz = clamp((z + SIZE / 2) / STEP, 0, SEGMENTS);
    const i = Math.min(SEGMENTS - 1, Math.floor(fx)), j = Math.min(SEGMENTS - 1, Math.floor(fz));
    const u = fx - i, v = fz - j, k = j * STRIDE + i;
    const b = grid[k + 1], c = grid[k + STRIDE];
    return u + v <= 1 ? grid[k] * (1 - u - v) + b * u + c * v
      : grid[k + STRIDE + 1] * (u + v - 1) + b * (1 - v) + c * (1 - u);
  };
}

export function makeSurface(U, sys, planet, biome, base = null) {
  const sites = makeSites(U, sys, planet);
  const noise = new Noise(planet.seed), r = new RNG(planet.seed).fork('landforms');
  const id = biome.id, amp = amplitudes[id] || 16;
  const waterY = id === 'ocean' ? -1.7 : -amp * (id === 'toxic' ? 0.24 : 0.37);
  const angle = r.range(0, Math.PI * 2), cos = Math.cos(angle), sin = Math.sin(angle);
  const phase = r.range(0, 6.28);
  const craters = Array.from({ length: 15 }, () => ({ x: r.range(-420, 420), z: r.range(-420, 420), radius: r.range(36, 112) }));
  const trails = id === 'ocean' ? coastTrails(angle, sites) : null;
  const arch = trails?.arch || null;
  const flats = arch ? [...sites, arch] : sites;
  const H = new Float32Array(STRIDE * STRIDE);
  function relief(x, z) {
    const u = x * cos + z * sin, v = z * cos - x * sin;
    const n = noise.fbm2(x * 0.004, z * 0.004, 4), detail = noise.fbm2(x * 0.013 + 50, z * 0.013, 3);
    switch (id) {
      case 'ocean': {
        const coast = u + n * 220 + 35 * Math.sin(v * 0.019 + phase);
        return waterY + clamp(coast / 23, -1.15, 4) + smooth(30, 165, coast) * (6 + n * 16 + detail * 5);
      }
      case 'desert': {
        const wave = Math.sin(u * 0.078 + 3 * n + Math.sin(v * 0.023 + phase));
        return 19 * n + 7 * wave + 2 * wave * wave + detail;
      }
      case 'ice': return 24 * n + 19 * Math.abs(Math.sin(u * 0.024 + n * 2)) - 10 + 6 * detail;
      case 'volcanic': {
        const d = Math.hypot(u - 105, v + 92) + n * 62;
        return n * 30 + Math.abs(detail) * 15 + 30 * smooth(36, 90, d) * (1 - smooth(90, 200, d)) - 13 * (1 - smooth(30, 75, d));
      }
      case 'barren': {
        let h = 20 * n + detail * 6;
        for (const c of craters) {
          const t = Math.hypot(x - c.x, z - c.z) / c.radius;
          if (t < 1.3) h += c.radius * (0.08 * (1 - smooth(0, 0.31, Math.abs(t - 1))) - 0.16 * (1 - smooth(0.3, 1, t)));
        }
        return h;
      }
      case 'toxic': return 4 * Math.round(n * 7) + 3 * detail;
      case 'crystal': return 34 * n + 25 * Math.abs(detail) + 7 * Math.abs(Math.sin(0.04 * u + 5 * n)) - 7;
      case 'jungle': return 37 * n + detail * 9 - 10 * (1 - smooth(6, 48, Math.abs(u + Math.sin(v * 0.02) * 85 + n * 80)));
      default: return amp * (2 * n + detail);
    }
  }
  for (let j = 0; j <= SEGMENTS; j++) for (let i = 0; i <= SEGMENTS; i++) {
    const x = i * STEP - SIZE / 2, z = j * STEP - SIZE / 2;
    let h = relief(x, z);
    if (biome.water) {
      // Wading-depth shelf and dry causeways to each site, even across a flooded valley.
      h = Math.max(waterY - 1.15, h);
      let near = Math.hypot(x, z) - 32;
      for (const f of flats) {
        const t = clamp((x * f.x + z * f.z) / (f.x * f.x + f.z * f.z), 0, 1);
        near = Math.min(near, Math.hypot(x - f.x * t, z - f.z * t));
      }
      h = Math.max(h, waterY + 1.1 - smooth(11, 32, near) * 2.25);
    }
    for (const f of flats) h *= smooth(f.r + 4, f.r + 32, Math.hypot(x - f.x, z - f.z));
    if (trails) {
      const bank = trailDistance(x, z, trails.ridge);
      const flat = Math.hypot(trails.tide.x - x, trails.tide.z - z);
      // Carve a shallow tidal crossing. The raised shelf connects back to the seam.
      h += (waterY - 0.5 - h) * (1 - smooth(8, 17, flat));
      h += (2.3 - h) * (1 - smooth(5, 15, bank)) *
        smooth(18, 46, Math.hypot(x, z)) * smooth(12, 29, distance(trails.seam, {x, z}));
    }
    H[j * STRIDE + i] = h;
  }
  const baseHeight = sampler(H);
  const slope = (x, z) => Math.hypot(baseHeight(x + STEP, z) - baseHeight(x - STEP, z),
    baseHeight(x, z + STEP) - baseHeight(x, z - STEP)) / (2 * STEP);
  const dry = (x, z) => !biome.water || baseHeight(x, z) > waterY + 0.25;
  // Only place objectives and pads on the mainland. A cell is safe if its four
  // corners are dry. Four-neighbour traversal avoids diagonal corner crossings.
  const connected = new Uint8Array(SEGMENTS * SEGMENTS);
  if (biome.water) {
    const queue = [SEGMENTS / 2 * (SEGMENTS + 1)];
    function visit(i, j) {
      if (i < 5 || j < 5 || i >= SEGMENTS - 5 || j >= SEGMENTS - 5) return;
      const k = j * SEGMENTS + i, v = j * STRIDE + i;
      if (connected[k] || Math.min(H[v], H[v + 1], H[v + STRIDE], H[v + STRIDE + 1]) <= waterY + 0.1) return;
      connected[k] = 1;
      queue.push(k);
    }
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head] % SEGMENTS, j = Math.floor(queue[head] / SEGMENTS);
      visit(i + 1, j); visit(i - 1, j); visit(i, j + 1); visit(i, j - 1);
    }
  }
  function mainland(x, z) {
    return !biome.water || !!connected[Math.floor((z + SIZE / 2) / STEP) * SEGMENTS + Math.floor((x + SIZE / 2) / STEP)];
  }
  const resources = [];
  function populate(rng, count, gap) {
    const list = [];
    for (let i = 0; i < 500 && list.length < count; i++) {
      const p = { x: rng.range(-403, 403), z: rng.range(-403, 403) };
      if (nearTrail(trails, p.x, p.z, 9) || (trails && distance(p, trails.tide) < 29) ||
          distance(p, origin) < 50 || !mainland(p.x, p.z) || !dry(p.x, p.z) || slope(p.x, p.z) > 0.65 ||
          flats.some(f => distance(f, p) < f.r + 10) || resources.some(f => distance(f, p) < gap)) continue;
      list.push(p); resources.push(p);
    }
    return list;
  }
  const ore = new RNG(planet.seed).fork('mining'), loot = new RNG(planet.seed).fork('caches');
  const deposits = populate(ore, ore.int(10, 18), 22);
  if (arch) {
    const seam = trails.seam;
    deposits.unshift(seam); resources.push(seam);
  }
  const caches = populate(loot, loot.int(3, 7), 12);
  // Reserve a clear rally point so a raid boss cannot appear in water or on the pad.
  const [camp] = populate(new RNG(planet.seed).fork('camp'), 1, 40);
  const zones = makeZones(planet.seed, id, baseHeight, waterY, [...flats, ...resources], trails);
  // A persistent skyline feature. Prefer a clear view across the original
  // pad, widening the search on crowded coasts. Never move a saved shelter.
  const bearings = new RNG(planet.seed).fork('skyline');
  const reserved = [...flats, ...zones, ...resources];
  let vista;
  for (let i=0; i<640; i++) {
    const angle = i<32 ? bearings.range(.1,1.5) : bearings.range(0,Math.PI*2);
    const d = bearings.range(58,i<128 ? 88 : 190);
    const x = -Math.sin(angle)*d, z = -Math.cos(angle)*d;
    const point = {x,z};
    if (nearTrail(trails,x,z,17) || !mainland(x,z) || !dry(x,z) || slope(x,z)>.39 ||
        reserved.some(f=>distance(f,point)<(f.r||0)+17) ||
        (base && distance(base,point)<22) || (camp && distance(camp,point)<26)) continue;
    vista = {x,z,r:4.2,yaw:angle,span:18};
    break;
  }
  function suitable(p) {
    if (vista && distance(p,vista)<52) return false;
    if (base && distance(base,p) < PAD_CLEAR) return false;
    if (trails && nearTrail(trails, p.x, p.z, 25) && distance(p, origin) > 1) return false;
    if (zones.some(z => distance(p, z) < z.r + 40)) return false;
    if (flats.some(f => distance(p, f) < (f === arch ? 58 : PAD_CLEAR - 0.01)) ||
        resources.some(f => distance(p, f) < 26) || !mainland(p.x, p.z) || !dry(p.x, p.z)) return false;
    const y = baseHeight(p.x, p.z);
    for (let i = 0; i < 8; i++) {
      const x = p.x + Math.cos(i * Math.PI / 4) * 22, z = p.z + Math.sin(i * Math.PI / 4) * 22;
      if (!dry(x, z) || Math.abs(baseHeight(x, z) - y) > 11) return false;
    }
    return true;
  }
  function resolvePad(point = origin) {
    const x = clamp(point.x, -PAD_LIMIT, PAD_LIMIT), z = clamp(point.z, -PAD_LIMIT, PAD_LIMIT);
    if (suitable({ x, z })) return { x, z };
    for (let rad = 8; rad <= 560; rad += 8) for (let i = 0; i < 48; i++) {
      const p = { x: x + Math.cos(i * Math.PI / 24) * rad, z: z + Math.sin(i * Math.PI / 24) * rad };
      if (Math.abs(p.x) <= PAD_LIMIT && Math.abs(p.z) <= PAD_LIMIT && suitable(p)) return p;
    }
    return { ...origin }; // reserved dry clearing
  }
  function levelPad(pad) {
    const patch = H.slice(), y = baseHeight(pad.x, pad.z);
    for (let j = 0; j <= SEGMENTS; j++) for (let i = 0; i <= SEGMENTS; i++) {
      const d = Math.hypot(i * STEP - SIZE / 2 - pad.x, j * STEP - SIZE / 2 - pad.z);
      if (d >= 39) continue;
      const k = j * STRIDE + i;
      patch[k] += (y - H[k]) * (1 - smooth(24, 39, d));
    }
    return sampler(patch);
  }
  return { sites, arch, trails, zones, vista, amp, noise, waterY, baseHeight, dry, mainland, slope, camp, deposits, caches, resolvePad, levelPad };
}
