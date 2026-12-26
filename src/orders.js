// Captain's orders: three rotating goals every hour of play, with a bonus for finishing all
// three. Progress comes from the same game events as careers (kills, sales, landings...).
import { RNG, hashInts, hashStr } from './rng.js';

export const ORDER_PERIOD = 3600;
export const ORDERS = {
  pirates: { text: n => `Destroy ${n} pirate ships`, range: [6, 10] },
  kills: { text: n => `Destroy or disable ${n} hostile ships`, range: [10, 16] },
  front: { text: n => `Destroy ${n} ships in a contested system`, range: [4, 7] },
  trade: { text: n => `Sell ${n} units of commodities`, range: [20, 40] },
  land: { text: n => `Land on ${n} planets`, range: [2, 3] },
  board: { text: n => `Board ${n} ship${n > 1 ? 's' : ''}`, range: [1, 2] },
  event: { text: n => `Resolve ${n} galaxy event${n > 1 ? 's' : ''}`, range: [1, 2] },
  contract: { text: n => `Complete ${n} contracts`, range: [2, 3] },
  mine: { text: n => `Break ${n} asteroids`, range: [8, 14] },
  jump: { text: n => `Visit ${n} different star systems`, range: [3, 5] },
  hunt: { text: n => `Hunt ${n} alien creatures`, range: [4, 8] },
  meet: { text: n => `Answer ${n} hail${n > 1 ? 's' : ''} in space`, range: [1, 3] },
  drift: { text: n => `Investigate ${n} things adrift in space`, range: [2, 4] },
  race: { text: n => `Finish ${n} ring race${n > 1 ? 's' : ''} with a medal`, range: [1, 2] },
  run: { text: n => `Win a medal on ${n} dust run${n > 1 ? 's' : ''}`, range: [1, 2] },
  glass: { text: n => `Collect all the starglass on ${n} world${n > 1 ? 's' : ''}`, range: [1, 2] },
  errand: { text: n => `Run ${n} errand${n > 1 ? 's' : ''} on station concourses`, range: [1, 2] },
  titan: { text: () => 'Study, climb or bring down a titan', range: [1, 1] },
  fish: { text: n => `Catch ${n} fish`, range: [2, 4] },
  dive: { text: () => 'Bring up a great pearl from a reef', range: [1, 1] },
  soar: { text: () => 'Take a skystone from the crown of a sky', range: [1, 1] },
  ark: { text: () => 'Bring a reactor out of a dead ark', range: [1, 1] },
  temple: { text: () => 'Open the star vault of a temple', range: [1, 1] },
  delve: { text: n => `Reach the heart of ${n} cavern${n > 1 ? 's' : ''}`, range: [1, 2] },
  grow: { text: n => `Harvest ${n} plant${n > 1 ? 's' : ''} from a base garden`, range: [1, 3] },
  forage: { text: n => `Explore ${n} points of interest`, range: [3, 6] },
};

export const period = p => Math.floor((p.time || 0) / ORDER_PERIOD);
export const minutesLeft = p => Math.max(1, Math.ceil(((period(p) + 1) * ORDER_PERIOD - (p.time || 0)) / 60));

// Issue a fresh set when the hour turns. Returns true when new orders were issued.
export function ensureOrders(p, seed) {
  const now = period(p);
  if (p.orders?.period === now && Array.isArray(p.orders.list)) return false;
  const r = new RNG(hashInts(hashStr('orders:' + seed), now, p.level || 1));
  const garden = Object.values(p.bases || {}).some(b => b.garden);
  const kinds = r.shuffle(Object.keys(ORDERS).filter(k => k !== 'grow' || garden)).slice(0, 3);
  p.orders = { period: now, bonus: false, seen: [], list: kinds.map(kind => {
    const [a, b] = ORDERS[kind].range;
    return { kind, need: r.int(a, b), got: 0, done: false };
  }) };
  return true;
}

// Count progress. `key` de-duplicates orders like "visit different systems".
// Returns { done: [orders finished now], all: true when the set is complete }.
export function progressOrder(p, kind, n = 1, key) {
  const o = p.orders, out = { done: [], all: false };
  if (!o) return out;
  if (key !== undefined) {
    if (o.seen.includes(key)) return out;
    o.seen.push(key);
  }
  for (const it of o.list) {
    if (it.kind !== kind || it.done) continue;
    it.got = Math.min(it.need, it.got + n);
    if (it.got >= it.need) { it.done = true; out.done.push(it); }
  }
  if (out.done.length && !o.bonus && o.list.every(x => x.done)) { o.bonus = true; out.all = true; }
  return out;
}

export const orderText = it => ORDERS[it.kind].text(it.need);
export const orderReward = (p, it) => Math.round((150 + (p.level || 1) * 60) * (1 + it.need / (ORDERS[it.kind].range[1] * 2)));
