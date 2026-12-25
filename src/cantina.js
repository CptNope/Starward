// Station bars: a different night every war day. Drinks give a timed bonus, a rumor buys
// something real, dice are push-your-luck for credits, and one patron has a favour to ask.
import { RNG, hashInts } from './rng.js';
import { dist, getSystem } from './gen/universe.js';
import { COMMODITIES } from './gen/items.js';
import { genMissions } from './missions.js';
import { nextBeacon, trail } from './precursor.js';

export const DRINK_TIME = 900, HANDS = 5, BUST = 15, HOUSE = 12;
export const STAKES = [50, 200, 500];
export const DRINKS = [
  { id: 'stout', name: 'Gunner’s Stout', stat: 'sDmgPct', v: 0.08, label: '+8% ship damage' },
  { id: 'fizz', name: 'Slipstream Fizz', stat: 'speedPct', v: 0.08, label: '+8% ship speed' },
  { id: 'bitter', name: 'Trooper’s Bitter', stat: 'pDmgPct', v: 0.1, label: '+10% personal damage' },
  { id: 'broth', name: 'Medic’s Broth', stat: 'hpPct', v: 0.12, label: '+12% health' },
  { id: 'cordial', name: 'Coolant Cordial', stat: 'shieldRegenPct', v: 0.15, label: '+15% shield regeneration' },
  { id: 'lucky', name: 'Fool’s Comet', stat: 'luck', v: 0.06, label: '+6% loot quality' },
];
const NIGHTS = [
  'A freighter crew is celebrating a full hold, loudly', 'Off-duty dockhands are arguing about engine tuning', 'Someone is singing a mining song in three keys at once',
  'Two rival captains are pretending not to see each other', 'A card game in the corner has gone very quiet', 'The heating is out and everyone has kept their coats on',
  'A pilgrim is buying rounds for anyone who will listen', 'The bartender is telling the one about the Void again',
];
export const nightLine = (st, day) => NIGHTS[Math.abs(hashInts(st.seed, day, 9)) % NIGHTS.length];

// What you've already done at each bar today. Yesterday's bars are forgotten.
export function tab(p, sysId, stationId, day) {
  if (p.cantina?.day !== day) p.cantina = { day, bars: {} };
  return p.cantina.bars[sysId + ':' + stationId] ??= { hands: 0, rumor: null, favour: false };
}

// ---------------- Drinks ----------------
export function menu(st, day) {
  return new RNG(hashInts(st.seed, day, 21)).shuffle(DRINKS.slice()).slice(0, 3);
}
export const drinkPrice = level => 40 + level * 20;
export const activeDrink = p => p.drink && (p.time || 0) < p.drink.until ? p.drink : null;
export function drink(p, d) {
  p.drink = { id: d.id, name: d.name, stat: d.stat, v: d.v, label: d.label, until: (p.time || 0) + DRINK_TIME };
}
// True once, when the last drink has worn off.
export function soberUp(p) {
  if (!p.drink || activeDrink(p)) return false;
  delete p.drink;
  return true;
}

// ---------------- Rumors ----------------
export const rumorPrice = level => 60 + level * 25;

// The best commodity to carry from here to a system in reach, from the real markets.
export function tradeTip(U, sysId, range = 12) {
  const here = U.systems[sysId], from = getSystem(U, sysId).market;
  let best = null;
  for (const s of U.systems) {
    if (s.id === sysId || dist(s, here) > range) continue;
    const det = getSystem(U, s.id);
    if (!det.stations.length) continue;
    for (const c of COMMODITIES) {
      const gain = det.market[c.id] * 0.92 - from[c.id] * 1.05;
      if (gain > 0 && (!best || gain > best.gain)) best = { gain: Math.round(gain), id: c.id, name: c.name, sys: s.id, sysName: s.name, buy: from[c.id], sell: det.market[c.id] };
    }
  }
  return best;
}

// Returns { text, sys?, clue?, stars? }. The game applies clue and stars.
export function rumor(U, p, st, day) {
  const r = new RNG(hashInts(st.seed, day, 33)), here = U.systems[p.systemId], opts = [];
  if (nextBeacon(U, p) !== null && trail(p).clues < 3) opts.push('clue');
  const unseen = U.systems.filter(s => !p.discovered.includes(s.id)).sort((a, b) => dist(a, here) - dist(b, here)).slice(0, 2);
  if (unseen.length) opts.push('stars');
  const tip = tradeTip(U, p.systemId);
  if (tip) opts.push('trade', 'trade');
  if (!opts.length) return { text: 'Nothing you haven’t already heard. The drink’s on me.', free: true };
  const pick = r.pick(opts);
  if (pick === 'clue') return { clue: true, text: 'A deep-range hauler heard bells on a dead channel. They marked the bearing for you.' };
  if (pick === 'stars') return { stars: unseen.map(s => s.id), sys: unseen[0].id, text: `An old navigator sketches the way to ${unseen.map(s => s.name).join(' and ')} on a napkin.` };
  return { sys: tip.sys, text: `${tip.name} goes for ${tip.sell} cr at ${tip.sysName}, and it's ${tip.buy} here. Clear about ${tip.gain} cr a unit before anyone else notices.` };
}

// ---------------- Burnout (dice) ----------------
// Roll as often as you like, highest total wins, past 15 you burn out. The house rolls to 12.
const d6 = rnd => 1 + Math.floor(rnd() * 6);
export function deal(stake, rnd = Math.random) {
  const a = d6(rnd), b = d6(rnd);
  return { stake, you: [a, b], house: [d6(rnd)], over: false, result: null };
}
export const total = list => list.reduce((a, b) => a + b, 0);
export function hit(h, rnd = Math.random) {
  if (h.over) return h;
  h.you.push(d6(rnd));
  if (total(h.you) > BUST) { h.over = true; h.result = 'lose'; }
  return h;
}
export function stand(h, rnd = Math.random) {
  if (h.over) return h;
  while (total(h.house) < HOUSE) h.house.push(d6(rnd));
  const y = total(h.you), o = total(h.house);
  h.over = true;
  h.result = o > BUST || y > o ? 'win' : y === o ? 'push' : 'lose';
  return h;
}
// Credits handed back after the stake was taken up front.
export const payout = h => h.result === 'win' ? h.stake * 2 : h.result === 'push' ? h.stake : 0;

// ---------------- Favour ----------------
export function favour(U, sysId, st, day, patron) {
  const m = genMissions(U, sysId, st, day * 31 + 7).find(x => x.type !== 'raid');
  if (!m) return null;
  m.title = 'Favour: ' + m.title;
  m.desc = `${patron.name} asks you quietly. ${m.desc}`;
  m.reward = { ...m.reward, credits: Math.round(m.reward.credits * 1.35), item: true };
  m.patron = patron.name;
  return m;
}
