import { BIOMES, HULL_CLASSES, TIERS } from './data.js';

// Milestone rewards derive from the log so loading a save never pays them twice.
// After rank 3 a track keeps going: every `step` more earns a renown star.
export const tracks = {
  survey: { name: 'Pathfinder', task: 'Land in different biomes', goals: [1, 3, 8],
    rewards: ['Lagoon paint', 'Aurora lighting', '+1 ly jump range'] },
  craft: { name: 'Engineer', task: 'Upgrade equipment at a workshop or aboard', goals: [1, 4, 10], step: 5,
    rewards: ['Copper paint', 'Foundry lighting', '+10% energy regeneration'] },
  jobs: { name: 'Contractor', task: 'Complete contracts', goals: [1, 3, 8], step: 5,
    rewards: ['Iris paint', 'Orchid lighting', '+2 cargo capacity'] },
  ace: { name: 'Ace', task: 'Destroy or disable hostile ships', goals: [10, 40, 120], step: 40,
    rewards: ['Crimson paint', 'Afterburn lighting', '+5% ship weapon damage'] },
  trader: { name: 'Trader', task: 'Sell commodities (units)', goals: [25, 150, 500], step: 250,
    rewards: ['Brass paint', 'Lantern lighting', '+4 cargo capacity'] },
  salvager: { name: 'Salvager', task: 'Board ships and wrecks', goals: [2, 8, 25], step: 10,
    rewards: ['Rust paint', 'Ember lighting', '+5% loot quality'] },
  warden: { name: 'Warden', task: 'Resolve galaxy events and war contracts', goals: [1, 5, 15], step: 5,
    rewards: ['Signal blue paint', 'Beacon lighting', '+10% shield capacity'] },
  cartographer: { name: 'Cartographer', task: 'Discover star systems', goals: [10, 30, 70], step: 15,
    rewards: ['Nebula paint', 'Starlight lighting', '+20% radar range'] },
  delver: { name: 'Delver', task: 'Clear Void Rift tiers', goals: [3, 10, 25], step: 10,
    rewards: ['Void paint', 'Rift lighting', '+10% hull'] },
  xeno: { name: 'Xenobiologist', task: 'Catalogue alien species', goals: [5, 20, 60], step: 25,
    rewards: ['Moss paint', 'Biolume lighting', '+15% personal shield'] },
};

export function count(p, id) {
  if (id === 'survey') return p.career?.biomes?.length || 0;
  if (id === 'cartographer') return p.discovered?.length || 0;
  if (id === 'xeno') return Object.keys(p.xeno || {}).length;
  return p.career?.[id] || 0;
}

export function rank(p, id) {
  const n = count(p, id);
  return tracks[id].goals.filter(goal => n >= goal).length;
}

// Stars earned past mastery on one track.
export function stars(p, id) {
  const t = tracks[id];
  return t.step ? Math.max(0, Math.floor((count(p, id) - t.goals[2]) / t.step)) : 0;
}

const FOLK_NAMES = { refugees: 'Refugee ship', peddler: 'Peddler', customs: 'Customs patrol', smuggler: 'Smuggler', toll: 'Toll collectors', defector: 'Defector', duellist: 'Duellist', riddler: 'Drifting mind', scholar: 'Survey ship', mechanic: 'Travelling mechanic', gambler: 'Gambler', pilgrims: 'Pilgrim ship', friend: 'An old friend', grudge: 'Someone you wronged' };
const SPACE_NAMES = { leviathan: 'Leviathan', jelly: 'Void jelly', ray: 'Star ray', shoal: 'Spark shoal', lurker: 'Lurker' };
const CURIO_NAMES = { probe: 'Survey probe', wreck: 'Cold wreck', monument: 'Monument', buoy: 'Message buoy', cache: 'Smuggler cache', reef: 'Space reef', comet: 'Comet' };

// ---------------- Codex ----------------
// Collections to fill. Each finished collection is worth two renown stars.
export const codex = {
  hulls: { name: 'Hull classes defeated', of: () => HULL_CLASSES.map(h => h.id), label: id => HULL_CLASSES.find(h => h.id === id)?.name || id },
  tiers: { name: 'Gear tiers found', of: () => TIERS.map((t, i) => i), label: i => TIERS[i]?.name || i },
  events: { name: 'Galaxy events resolved', of: () => ['incursion', 'convoy', 'storm', 'graveyard', 'ace'],
    label: id => ({ incursion: 'Pirate incursion', convoy: 'Convoy under fire', storm: 'Crystal storm', graveyard: 'Derelict fleet', ace: 'Wanted ace' })[id] },
  factions: { name: 'Faction territories entered', fixed: 7, label: id => id },
  biomes: { name: 'Biomes landed', of: () => BIOMES.map(b => b.id), label: id => BIOMES.find(b => b.id === id)?.name || id, log: p => p.career?.biomes || [] },
  aces: { name: 'Aces brought down', goal: 5, label: id => id },
  fronts: { name: 'Fronts you helped decide', goal: 3, label: id => id },
  apex: { name: 'Apex predators slain', goal: 5, label: id => id },
  spacelife: { name: 'Deep-space creatures', of: () => Object.keys(SPACE_NAMES), label: id => SPACE_NAMES[id] },
  curios: { name: 'Things found adrift', of: () => Object.keys(CURIO_NAMES), label: id => CURIO_NAMES[id] },
  arks: { name: 'Arks escaped', goal: 5, label: id => id },
  races: { name: 'Ring race golds', goal: 5, label: id => id },
  titans: { name: 'Titans met', goal: 6, label: id => id },
  titansdown: { name: 'Titans brought down', goal: 3, label: id => id },
  legends: { name: 'Legendary fish', goal: 5, label: id => id },
  blooms: { name: 'Plants grown', goal: 12, label: id => id },
  hybrids: { name: 'Hybrids bred', goal: 6, label: id => id },
  concourses: { name: 'Stations walked', goal: 8, label: id => id },
  arcade: { name: 'Rockfall records', goal: 4, label: id => id },
  runs: { name: 'Dust run golds', goal: 5, label: id => id },
  worlds: { name: 'Worlds mastered', goal: 5, label: id => id },
  reef: { name: 'Reef life', goal: 24, label: id => id },
  skylife: { name: 'Sky life', goal: 15, label: id => id },
  crowns: { name: 'Skystones', goal: 6, label: id => id },
  tablets: { name: 'Precursor tablets', goal: 12, label: id => id },
  pearls: { name: 'Great pearls', goal: 6, label: id => id },
  caverns: { name: 'Cavern hearts', goal: 10, label: id => id },
  folk: { name: 'Captains met', of: () => Object.keys(FOLK_NAMES), label: id => FOLK_NAMES[id] },
  crew: { name: 'Crew stories finished', goal: 4, label: id => id },
};

export function codexEntries(p, id) {
  const c = codex[id];
  const list = c.log ? c.log(p) : p.codex?.[id] || [];
  if (!c.of || c.fixed) return list;
  const known = c.of(p);
  return list.filter(x => known.includes(x));
}
export function codexGoal(p, id) {
  const c = codex[id];
  return c.goal || c.fixed || c.of(p).length;
}
export const codexDone = (p, id) => codexEntries(p, id).length >= codexGoal(p, id);

// Add an entry to a codex collection. Returns the announcement when it completes the set.
export function record(p, id, entry) {
  if (id === 'biomes') return null;
  const list = (p.codex ??= {})[id] ??= [];
  if (list.includes(entry) || (codex[id].of && !codex[id].fixed && !codex[id].of(p).includes(entry))) return null;
  const was = renown(p);
  list.push(entry);
  if (!codexDone(p, id)) return null;
  return 'Codex complete · ' + codex[id].name + renownLine(p, was);
}

// ---------------- Renown ----------------
export const TITLES = [[0, 'Spacer'], [1, 'Known captain'], [5, 'Respected captain'], [10, 'Renowned captain'], [20, 'Famed captain'], [35, 'Legend of the lanes'], [50, 'Mythic captain']];
export function renown(p) {
  let n = 0;
  for (const id in tracks) n += stars(p, id);
  for (const id in codex) if (codexDone(p, id)) n += 2;
  return n;
}
const titleAt = n => TITLES.filter(([k]) => n >= k).at(-1)[1];
export const title = p => titleAt(renown(p));
// Small, uncapped-feeling but bounded rewards for renown.
export const renownCredits = p => Math.min(0.5, renown(p) * 0.01);
export const renownLuck = p => Math.min(0.15, renown(p) * 0.004);
function renownLine(p, was) {
  const now = renown(p);
  if (now <= was) return '';
  return ' · Renown ' + now + (titleAt(now) !== titleAt(was) ? ' · ' + titleAt(now) : '');
}

export function advance(p, id, biome, n = 1) {
  const log = p.career ??= { biomes: [], craft: 0, jobs: 0 };
  const before = rank(p, id), was = renown(p), starsBefore = stars(p, id);
  if (id === 'survey') {
    if (!BIOMES.some(b => b.id === biome) || log.biomes.includes(biome)) return;
    log.biomes.push(biome);
  } else if (id !== 'cartographer' && id !== 'xeno') log[id] = (log[id] || 0) + n;
  const after = rank(p, id);
  if (after > before) return tracks[id].name + ' ' + after + ' · ' + tracks[id].rewards[after - 1] + renownLine(p, was);
  if (stars(p, id) > starsBefore) return tracks[id].name + ' ★' + stars(p, id) + renownLine(p, was);
}

// [label, sRGB, optional required track]. Colors are saved by ID, never by index.
export const paints = {
  stock: ['Factory', null], pearl: ['Pearl', 0xe1ecf4], slate: ['Graphite', 0x42516b],
  ember: ['Ember', 0xf0543c], cobalt: ['Cobalt', 0x3978ea], sun: ['Solar', 0xffc54f],
  gilt: ['Guild gold', 0xd49935, 'supplier'],
  lagoon: ['Lagoon', 0x21d2b8, 'survey'], copper: ['Copper', 0xd9804e, 'craft'], iris: ['Iris', 0xad75ff, 'jobs'],
  crimson: ['Crimson', 0xc8203a, 'ace'], brass: ['Brass', 0xc6a24a, 'trader'], rust: ['Rust', 0x9a4a2c, 'salvager'],
  signal: ['Signal blue', 0x1f6fd8, 'warden'], nebula: ['Nebula', 0x5a3aa8, 'cartographer'], voidp: ['Void', 0x24103f, 'delver'], moss: ['Moss', 0x4f7a3a, 'xeno'],
};
export const lights = {
  stock: ['Standard', null], arctic: ['Arctic', 0x65deff], dusk: ['Sunset', 0xffab6a],
  rose: ['Rose', 0xff738d], mint: ['Mint', 0x88fdd4], violet: ['Violet', 0xbb94ff],
  aurora: ['Aurora', 0x42ffb2, 'survey'], foundry: ['Foundry', 0xff6931, 'craft'], orchid: ['Orchid', 0xf368ff, 'jobs'],
  afterburn: ['Afterburn', 0xff3b1f, 'ace'], lantern: ['Lantern', 0xffc66b, 'trader'], ember: ['Ember', 0xff8a3d, 'salvager'],
  beacon: ['Beacon', 0x3fa0ff, 'warden'], starlight: ['Starlight', 0xdfe8ff, 'cartographer'], rift: ['Rift', 0xb766ff, 'delver'], biolume: ['Biolume', 0x5cffc8, 'xeno'],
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
