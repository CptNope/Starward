// Planet ecologies: every world gets its own roster of alien species with names, body plans and
// temperaments, from timid grazers and skittering critters to territorial brutes, pack hunters
// and the occasional colossus. Rosters are deterministic per planet. The species you get close
// to are catalogued and pay a data bounty.
import { RNG, hashInts } from './rng.js';
import { cultureWord } from './gen/names.js';

export const TEMPERS = {
  grazer: { label: 'Grazer', noun: ['grazer', 'browser', 'drifter', 'ambler'], herd: [3, 6], scale: [0.8, 1.15], hp: 0.8, team: 'n',
    plans: ['beast', 'beast', 'crawler', 'floater'], blurb: 'Grazes in herds and bolts when threatened.' },
  skittish: { label: 'Critter', noun: ['skitter', 'scuttler', 'hopper', 'mite'], herd: [2, 5], scale: [0.4, 0.55], hp: 0.35, team: 'n',
    plans: ['crawler', 'spider', 'raptor'], blurb: 'Small and quick. Flees anything that comes close.' },
  territorial: { label: 'Territorial', noun: ['warden', 'bristler', 'gorer', 'brute'], herd: [1, 3], scale: [1, 1.3], hp: 1.1, team: 'n',
    plans: ['beast', 'crawler', 'spider'], blurb: 'Leaves you be until you come too close.' },
  predator: { label: 'Predator', noun: ['stalker', 'ripper', 'prowler', 'hunter'], herd: [2, 4], scale: [0.95, 1.2], hp: 1, team: 'h',
    plans: ['raptor', 'beast', 'spider', 'flyer'], blurb: 'Hunts in packs. Attacks on sight.' },
  giant: { label: 'Colossus', noun: ['colossus', 'titan', 'leviathan', 'behemoth'], herd: [1, 1], scale: [2.1, 2.6], hp: 4, team: 'n',
    plans: ['beast', 'floater', 'crawler'], blurb: 'Huge and slow. Only fights back.' },
};
// What a body plan is called in a species name.
const FORM = { beast: '', raptor: 'strider', crawler: 'shell', spider: 'weaver', floater: 'bloom', flyer: 'wing' };
// Biomatter dropped by each temperament.
export const HARVEST = { grazer: 2, skittish: 1, territorial: 2, predator: 2, giant: 6 };

export function roster(U, sys, planet) {
  const r = new RNG(hashInts(planet.seed, 7331));
  const culture = U.species[r.int(0, U.species.length - 1)].culture;
  const n = Math.min(7, 4 + r.int(0, 2) + (planet.hostility >= 5 ? 1 : 0));
  // Every world has something to graze and something that hunts it.
  const order = ['grazer', 'predator'];
  const weights = [['grazer', 2.5], ['skittish', 2.5], ['territorial', 1.6], ['predator', 1.4 + planet.hostility * 0.2], ['giant', 0.7]];
  while (order.length < n) {
    const t = r.weighted(weights);
    if (t === 'giant' && order.includes('giant')) continue;
    order.push(t);
  }
  return order.map((temper, i) => {
    const T = TEMPERS[temper], plan = r.pick(T.plans), root = cultureWord(culture, r, 2);
    const noun = FORM[plan] && r.chance(0.5) ? FORM[plan] : r.pick(T.noun);
    return { key: `${sys.id}/${planet.id}/${i}`, name: root[0].toUpperCase() + root.slice(1) + ' ' + noun, temper, plan,
      seed: r.int(1, 1e9), scale: r.range(...T.scale), herd: T.herd };
  });
}

// Catalogue a species. Returns the reward line the first time.
export function catalogue(p, sp, planetName, level) {
  const book = p.xeno ??= {};
  if (book[sp.key]) return null;
  book[sp.key] = { name: sp.name, temper: sp.temper, plan: sp.plan, planet: planetName };
  return { credits: 30 + level * 10, xp: 15 + level * 2 };
}
export const catalogued = (p, key) => !!p.xeno?.[key];
export const speciesCount = p => Object.keys(p.xeno || {}).length;
