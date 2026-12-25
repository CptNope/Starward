// Fish and the fight to land them. No three.js here, so tests can fish without a browser.
import { RNG, hashInts } from './rng.js';
import { cultureWord } from './gen/names.js';

export const RARITY = [
  { id: 'common', name: 'Common', color: '#b8c4cc', w: 10, pay: 1, power: .75 },
  { id: 'uncommon', name: 'Uncommon', color: '#7ee08a', w: 6, pay: 1.8, power: .95 },
  { id: 'rare', name: 'Rare', color: '#6fb8ff', w: 2.4, pay: 3.6, power: 1.15 },
  { id: 'legend', name: 'Legendary', color: '#ffb347', w: 0, pay: 12, power: 1.35 },
];
export const MEALS = [
  { stat: 'hpPct', v: .1, label: '+10% health' }, { stat: 'shieldRegenPct', v: .15, label: '+15% shield regeneration' }, { stat: 'pDmgPct', v: .08, label: '+8% personal damage' },
  { stat: 'speedPct', v: .07, label: '+7% ship speed' }, { stat: 'sDmgPct', v: .07, label: '+7% ship damage' }, { stat: 'luck', v: .05, label: '+5% loot quality' },
];
export const POOL_PERIOD = 1800, CATCHES = 6, MEAL_TIME = 900;
const NOUNS = {
  desert: ['sandgill', 'dunefin', 'dustskipper', 'oasis eel'], ice: ['frostfin', 'glassgill', 'rime eel', 'icelantern'], jungle: ['mossback', 'vinefin', 'mudpuppy', 'canopy carp'],
  volcanic: ['emberfin', 'cinder eel', 'magma perch', 'ashgill'], toxic: ['slimefin', 'acid loach', 'bogmouth', 'glowgill'], barren: ['rockgill', 'grey loach', 'stonefin', 'moonperch'],
  ocean: ['reef darter', 'tidefin', 'sailgill', 'pearl ray'], crystal: ['prismfin', 'shardgill', 'facet eel', 'chimefish'],
};
const CAVE = ['blind loach', 'lanternjaw', 'dripfin', 'echo eel'], OLD = ['Old', 'Grandmother', 'Uncle', 'Captain', 'Saint', 'Big'];

// Five fish and one legend for each world, and three more in the pool below ground.
export function fishRoster(U, sys, planet, biomeId, cave = false) {
  const r = new RNG(hashInts(planet.seed, cave ? 7331 : 7321)), culture = U.species[r.int(0, U.species.length - 1)].culture;
  const cap = w => w[0].toUpperCase() + w.slice(1), rank = cave ? [1, 2, 3] : [0, 0, 1, 1, 2, 3], nouns = r.shuffle((cave ? CAVE : NOUNS[biomeId] || NOUNS.barren).slice());
  return rank.map((rarity, i) => {
    const w = cap(cultureWord(culture, r, 2)), noun = nouns[i % nouns.length];
    return { key: `${sys.id}/${planet.id}/${cave ? 'deep' : 'fish'}/${i}`, name: rarity === 3 ? `${r.pick(OLD)} ${w}` : `${w} ${noun}`, noun, rarity, cave,
      kg: [r.range(.3, 1.6), r.range(1, 5), r.range(4, 14), r.range(30, 90)][rarity], meal: r.int(0, MEALS.length - 1),
      look: { hue: r.next(), hue2: r.next(), long: r.range(1.5, 3.1), tall: r.range(.55, 1.15), fin: r.range(.5, 1.3), tail: r.int(0, 2), marks: r.int(0, 3), eye: r.range(.09, .17), glow: cave || r.chance(.25) } };
  });
}
export const caught = (P, f) => P.fish?.[f.key];
// The legend shows itself once you've landed everything else in that water.
export function pickFish(P, list, roll) {
  const rest = list.filter(f => f.rarity < 3), legend = list.find(f => f.rarity === 3);
  if (legend && rest.every(f => caught(P, f)) && roll.chance(caught(P, legend) ? .1 : .4)) return legend;
  return roll.weighted(rest.map(f => [f, RARITY[f.rarity].w * (caught(P, f) ? 1 : 1.6)]));
}
export const weigh = (f, roll) => +(f.kg * (.7 + roll.next() * .5 + (roll.chance(.12) ? .45 : 0))).toFixed(f.kg < 10 ? 2 : 1);
export const price = (f, kg, lvl) => Math.round((12 + lvl * 6) * RARITY[f.rarity].pay * (.7 + .3 * kg / f.kg));

export function poolLog(P, key) {
  const now = Math.floor((P.time || 0) / POOL_PERIOD);
  if (P.pools?.epoch !== now) P.pools = { epoch: now, n: {} };
  return { left: () => CATCHES - (P.pools.n[key] || 0), take: () => { P.pools.n[key] = (P.pools.n[key] || 0) + 1; } };
}

// ---------------- The fight ----------------
// Hold to reel. The line tightens while you do, and much faster while the fish is running.
export function newFight(rarity, seed = 1) { return { power: RARITY[rarity].power, reel: .32, strain: .15, run: 0, next: 1.4, t: 0, over: null, seed: seed >>> 0 || 1 }; }
const rnd = G => (G.seed = (G.seed * 1664525 + 1013904223) >>> 0) / 4294967296;
export function fight(G, dt, hold) {
  if (G.over) return G;
  dt = Math.min(dt, .05); G.t += dt;
  if (G.run > 0) G.run -= dt;
  else if ((G.next -= dt) <= 0) { G.run = .7 + rnd(G) * .7 * G.power; G.next = 1.3 + rnd(G) * 1.8 / G.power; }
  const running = G.run > 0;
  if (hold) { G.reel += (running ? .05 : .22 / (.55 + G.power * .45)) * dt; G.strain += (running ? .95 * G.power : .2) * dt; }
  else { G.reel -= (running ? .1 : .035) * G.power * dt; G.strain -= .62 * dt; }
  G.strain = Math.max(0, G.strain); G.reel = Math.min(1, G.reel);
  if (G.strain >= 1) G.over = 'snapped'; else if (G.reel <= 0) G.over = 'lost'; else if (G.reel >= 1) G.over = 'landed';
  return G;
}

// A portrait for the catch card.
export function fishArt(f) {
  const L = f.look, h = Math.round(L.hue * 360), h2 = Math.round(L.hue2 * 360), len = 62 * L.long / 2.3 + 34, tall = 34 * L.tall, cx = 128, cy = 74, nose = cx + len, end = cx - len, o = [];
  const tails = [`M${end + 12} ${cy} L${end - 26} ${cy - 27 * L.fin} Q${end - 10} ${cy} ${end - 26} ${cy + 27 * L.fin}Z`, `M${end + 12} ${cy} Q${end - 34} ${cy - 34 * L.fin} ${end - 20} ${cy} Q${end - 34} ${cy + 34 * L.fin} ${end + 12} ${cy}Z`, `M${end + 14} ${cy} L${end - 30} ${cy - 11} L${end - 14} ${cy} L${end - 30} ${cy + 11}Z`];
  const body = `M${nose} ${cy + 2} C${nose - 22} ${cy - tall} ${cx - len * .3} ${cy - tall * 1.25} ${end} ${cy} C${cx - len * .3} ${cy + tall * 1.15} ${nose - 26} ${cy + tall} ${nose} ${cy + 2}Z`, id = 'f' + f.key.replace(/\W/g, '');
  o.push(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h} 62% 34%)"/><stop offset=".55" stop-color="hsl(${h} 70% 56%)"/><stop offset="1" stop-color="hsl(${h2} 55% 82%)"/></linearGradient><radialGradient id="${id}g"><stop offset=".35" stop-color="hsl(${h2} 90% 62%)" stop-opacity=".42"/><stop offset="1" stop-color="hsl(${h2} 90% 62%)" stop-opacity="0"/></radialGradient><clipPath id="${id}c"><path d="${body}"/></clipPath></defs>`);
  if (L.glow) o.push(`<ellipse cx="${cx}" cy="${cy}" rx="${Math.min(127, len + 40)}" ry="${Math.min(73, tall + 40)}" fill="url(#${id}g)"/>`);
  o.push(`<path d="${tails[L.tail]}" fill="hsl(${h2} 72% 52%)"/>`, `<path d="M${cx + len * .35} ${cy - tall * .75} Q${cx} ${cy - tall - 34 * L.fin} ${cx - len * .45} ${cy - tall * .7}Z" fill="hsl(${h2} 72% 46%)"/>`, `<path d="M${cx + 4} ${cy + tall * .7} L${cx - 16} ${cy + tall + 22 * L.fin} L${cx - 26} ${cy + tall * .65}Z" fill="hsl(${h2} 72% 46%)"/>`, `<path d="${body}" fill="url(#${id})"/>`, `<g clip-path="url(#${id}c)">`);
  for (let i = 0; i < 7; i++) { const x = end + 22 + i * (len * 2 - 60) / 6; if (L.marks === 1) o.push(`<rect x="${x}" y="${cy - 60}" width="7" height="120" fill="hsl(${h2} 65% 30%)" opacity=".55"/>`); if (L.marks === 2) o.push(`<circle cx="${x}" cy="${cy - 9 + (i % 3) * 9}" r="${4 + i % 3 * 1.6}" fill="hsl(${h2} 90% 70%)" opacity=".85"/>`); }
  if (L.marks === 3) o.push(`<path d="M${end} ${cy} Q${cx} ${cy - 13} ${nose} ${cy}" stroke="hsl(${h2} 95% 72%)" stroke-width="5" fill="none"/>`);
  const e = 70 * L.eye; o.push('</g>', `<circle cx="${nose - 27}" cy="${cy - 5}" r="${e}" fill="#f7fbff"/><circle cx="${nose - 25}" cy="${cy - 5}" r="${e * .55}" fill="#10151d"/>`, `<path d="M${cx + len * .32} ${cy + 3} q-16 15 -30 7 q12 -5 15 -14Z" fill="hsl(${h2} 70% 44%)"/>`);
  return `<svg class="fishart" viewBox="0 0 256 150" role="img" aria-label="${f.name.replace(/[<>"&]/g, '')}">${o.join('')}</svg>`;
}
