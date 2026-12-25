// One small job at a time on each concourse: carry a parcel, find something lost, or ask around.
// A new one comes up every half hour of play.
import { RNG, hashInts } from './rng.js';

export const ERRAND_PERIOD = 1800;
const LOST = ['a brass locket', 'a child’s toy whale', 'a data key', 'their grandmother’s ring', 'a harmonica', 'a lucky coin'];
const PARCEL = ['a box that hums', 'soup, still hot', 'three sealed letters', 'a plant in a jar', 'spare gaskets', 'a very small cake'];
export const ASK = [
  { q: 'who keeps singing in the vents', a: ['“Vents? I thought that was the plumbing. It does harmonies.”', '“It’s the night cook. Don’t tell anyone, the acoustics are perfect.”', '“Whoever it is, they’re flat on the high notes.”'], end: '“The <i>cook</i>? I’m going to ask for a request night.”' },
  { q: 'whether the old lift is safe', a: ['“Safe? I’ve ridden it for years. Mostly down.”', '“The third button is decorative.”', '“Take the stairs. Trust me on the stairs.”'], end: '“Stairs it is. You may have saved my knees and my life.”' },
  { q: 'where the good noodles went', a: ['“The stall moved. Followed a freighter captain, for love.”', '“Deck four. Knock twice and don’t mention the health inspector.”', '“Gone. We don’t talk about it. It was a very good broth.”'], end: '“Deck four, knock twice. You’re a hero.”' },
];
export const errandKey = (sysId, st) => sysId + '/' + st.id;
export const pay = lvl => 70 + lvl * 32;

export function errandFor(P, sysId, st) {
  const key = errandKey(sysId, st), epoch = Math.floor((P.time || 0) / ERRAND_PERIOD), all = P.errands ??= {};
  for (const k of Object.keys(all)) if (all[k].epoch !== epoch && !(all[k].on && !all[k].paid && k === key)) delete all[k];
  if (all[key]) return all[key];
  const r = new RNG(hashInts(st.seed, epoch, 771)), type = r.pick(['parcel', 'lost', 'ask']);
  return all[key] = { epoch, type, spot: r.int(0, 7), to: r.int(0, 99), what: type === 'lost' ? r.pick(LOST) : r.pick(PARCEL), ask: r.int(0, ASK.length - 1), got: 0, need: type === 'ask' ? 3 : 1, met: [], on: false, paid: false };
}
export const ready = e => e.on && !e.paid && e.got >= e.need;
export const pitch = (e, to) => e.type === 'parcel' ? `Would you run this over to ${to}? It’s ${e.what}. I’d go myself, but I owe them money.`
  : e.type === 'lost' ? `I’ve lost ${e.what} somewhere on this deck. I’ve looked everywhere twice. Fresh eyes might do it.`
  : `Settle something for me. Ask three people ${ASK[e.ask].q}. I want to know I’m not imagining it.`;
export const line = (e, to) => ready(e) ? 'Go back and tell them' : e.type === 'parcel' ? `Deliver the parcel to ${to}` : e.type === 'lost' ? `Find ${e.what}` : `Ask around · ${e.got}/${e.need}`;
export const thanks = e => e.type === 'parcel' ? '“Did they say anything about the money? No? Good. Here.”' : e.type === 'lost' ? `“That’s it! That’s ${e.what}! Oh, you wonder.”` : ASK[e.ask].end;
