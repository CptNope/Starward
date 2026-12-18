import { BIOMES } from './data.js';

// Milestone rewards derive from the log so loading a save never pays them twice.
export const tracks = {
  survey: { name: 'Pathfinder', task: 'Land in different biomes', goals: [1, 3, 8],
    rewards: ['Lagoon paint', 'Aurora lighting', '+1 ly jump range'] },
  craft: { name: 'Engineer', task: 'Upgrade equipment at a workshop or aboard', goals: [1, 4, 10],
    rewards: ['Copper paint', 'Foundry lighting', '+10% energy regeneration'] },
  jobs: { name: 'Contractor', task: 'Complete contracts', goals: [1, 3, 8],
    rewards: ['Iris paint', 'Orchid lighting', '+2 cargo capacity'] },
};

export function count(p, id) {
  return id === 'survey' ? p.career?.biomes?.length || 0 : p.career?.[id] || 0;
}

export function rank(p, id) {
  const n = count(p, id);
  return tracks[id].goals.filter(goal => n >= goal).length;
}

export function advance(p, id, biome) {
  const log = p.career ??= { biomes: [], craft: 0, jobs: 0 };
  const before = rank(p, id);
  if (id === 'survey') {
    if (!BIOMES.some(b => b.id === biome) || log.biomes.includes(biome)) return;
    log.biomes.push(biome);
  } else log[id]++;
  const after = rank(p, id);
  if (after > before) return tracks[id].name + ' ' + after + ' · ' + tracks[id].rewards[after - 1];
}

// [label, sRGB, optional required track]. Colors are saved by ID, never by index.
export const paints = {
  stock: ['Factory', null], pearl: ['Pearl', 0xe1ecf4], slate: ['Graphite', 0x42516b],
  ember: ['Ember', 0xf0543c], cobalt: ['Cobalt', 0x3978ea], sun: ['Solar', 0xffc54f],
  gilt: ['Guild gold', 0xd49935, 'supplier'],
  lagoon: ['Lagoon', 0x21d2b8, 'survey'], copper: ['Copper', 0xd9804e, 'craft'], iris: ['Iris', 0xad75ff, 'jobs'],
};
export const lights = {
  stock: ['Standard', null], arctic: ['Arctic', 0x65deff], dusk: ['Sunset', 0xffab6a],
  rose: ['Rose', 0xff738d], mint: ['Mint', 0x88fdd4], violet: ['Violet', 0xbb94ff],
  aurora: ['Aurora', 0x42ffb2, 'survey'], foundry: ['Foundry', 0xff6931, 'craft'], orchid: ['Orchid', 0xf368ff, 'jobs'],
};
export const levels = { low: ['Dim', 0.56], normal: ['Normal', 1], high: ['Bright', 1.36] };
export const options = { body: paints, trim: paints, light: lights, level: levels };
export const factory = { body: 'stock', trim: 'stock', light: 'stock', level: 'normal' };

export function allowed(p, field, value) {
  const choices = options[field];
  if (!Object.hasOwn(choices, value)) return false;
  const track = choices[value][2];
  if (track === 'supplier') return !!p.supplierPaint;
  return !track || rank(p, track) >= (field === 'light' ? 2 : 1);
}

export function finish(p) {
  const preset = p.finishes?.[p.ship.cls], result = { ...factory };
  for (const field in result) if (allowed(p, field, preset?.[field])) result[field] = preset[field];
  return result;
}

export function applyFinish(p, cls, draft) {
  if (p.ship.cls !== cls || !draft || !Object.keys(factory).every(k => allowed(p, k, draft[k]))) return false;
  const { body, trim, light, level } = draft;
  (p.finishes ??= {})[cls] = { body, trim, light, level };
  return true;
}
