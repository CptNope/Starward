// Seeds, grow beds and crossing. No three.js here, so tests can garden without a browser.
import { RNG, hashInts, hashStr } from './rng.js';
import { cultureWord } from './gen/names.js';
import { RARITY, MEALS } from './fishing-rules.js';

export const BEDS = 6, SEED_KINDS = 18, WATER = .25, DISH_TIME = 1800;
export const GROW = [480, 780, 1200, 1800]; // seconds of play, by rarity
const DISH = [1.1, 1.3, 1.6, 2.2], PAY = [1, 1.8, 3.2, 7];
// Six ways a plant can be put together. The noun follows the form, so names describe what you see.
export const FORMS = [['bell', 'chime', 'bonnet'], ['cap', 'puffball', 'parasol'], ['fern', 'plume', 'feather'], ['spire', 'thorn', 'shard'], ['lantern', 'lampfruit', 'globe'], ['coil', 'tendril', 'curl']];
const LIKES = { desert: [4, 3], ice: [0, 3], jungle: [1, 2], volcanic: [3, 5], toxic: [1, 5], barren: [2, 3], ocean: [4, 5], crystal: [3, 0] };

// Three plants on the surface of every world and one below it.
export function plantRoster(U, sys, planet, biomeId) {
  const r = new RNG(hashInts(planet.seed, 5501)), culture = U.species[r.int(0, U.species.length - 1)].culture, likes = LIKES[biomeId] || LIKES.barren;
  return [0, 1, 2, 1].map((rarity, i) => {
    const deep = i === 3, form = deep ? 1 : i < 2 ? likes[i] : r.int(0, 5), word = cultureWord(culture, r, 2), noun = r.pick(FORMS[form]);
    return { key: `${sys.id}/${planet.id}/${i}`, home: `${sys.id}/${planet.id}`, name: `${word} ${noun}`, rarity, gen: 0, deep, meal: r.int(0, MEALS.length - 1),
      look: { form, hue: +r.next().toFixed(3), hue2: +r.next().toFixed(3), tall: +r.range(.75, 1.25).toFixed(2), n: r.int(3, 6), glow: deep || r.chance(.3) } };
  });
}
// Which seed a wild plant gives. Until you have one from this world, it always gives something.
export function findSeed(P, list, deep, roll) {
  const pool = list.filter(s => !!s.deep === deep), mine = s => P.garden?.[s.key] || P.seeds?.some(x => x.key === s.key);
  if (pool.some(mine) && !roll.chance(.6)) return null;
  return roll.weighted(pool.map(s => [s, RARITY[s.rarity].w * (mine(s) ? 1 : 1.8)]));
}
export function addSeed(P, seed, n = 1) {
  const have = P.seeds?.find(s => s.key === seed.key);
  if (!have && (P.seeds?.length || 0) >= SEED_KINDS) return false;
  const { n: _, ...clean } = seed;
  P.seeds = have ? P.seeds.map(s => s === have ? { ...s, n: s.n + n } : s) : [...(P.seeds || []), { ...clean, n }];
  return true;
}

// ---------------- Growing ----------------
export const plant = (seed, time, wet) => { const { n: _, ...s } = seed; return { s, at: time, need: Math.round(GROW[s.rarity] * (wet ? 1 - WATER : 1)), wet: !!wet }; };
export const growth = (bed, time) => bed ? Math.max(0, Math.min(1, (time - bed.at) / bed.need)) : 0;
export const ripe = (bed, time) => !!bed && time - bed.at >= bed.need;
export const minutes = (bed, time) => Math.max(1, Math.ceil((bed.at + bed.need - time) / 60));
// Watering takes a quarter off whatever time is left, once per plant.
export function water(bed, time) {
  if (!bed || bed.wet || ripe(bed, time)) return null;
  return { ...bed, wet: true, need: Math.round(bed.need - (bed.at + bed.need - time) * WATER) };
}
export const ripeCount = (b, time) => (b?.beds || []).filter(x => ripe(x, time)).length;
export const worth = (s, lvl) => Math.round((24 + lvl * 10) * PAY[s.rarity]);
export const dish = s => { const m = MEALS[s.meal]; return { name: s.name, stat: m.stat, v: m.v * DISH[s.rarity], label: m.label }; };

// ---------------- Crossing ----------------
// The same two plants always make the same hybrid, whichever you start from.
export function cross(a, b) {
  if (a.key === b.key) return null;
  const [p, q] = a.key < b.key ? [a, b] : [b, a], seed = hashInts(hashStr(p.key), hashStr(q.key), 911), r = new RNG(seed);
  const far = p.home !== q.home, top = Math.max(p.rarity, q.rarity), even = p.rarity === q.rarity;
  const rarity = Math.min(3, top + (r.chance((even ? .55 : .25) + (far ? .2 : 0)) ? 1 : 0));
  const form = r.chance(.12) ? r.int(0, 5) : r.pick([p, q]).look.form, [w1, w2] = r.shuffle([p, q]).map(s => s.name.split(' ')[0]);
  const near = (x, y) => { let d = y - x; if (d > .5) d--; if (d < -.5) d++; return +(+(x + d * r.range(.25, .75) + r.range(-.06, .06) + 2).toFixed(3) % 1).toFixed(3); };
  const word = w1.slice(0, Math.max(2, Math.ceil(w1.length / 2))).replace(/'$/, '') + w2.slice(Math.floor(w2.length / 2)).replace(/^'/, '').toLowerCase();
  return { key: 'x' + seed.toString(36), home: 'x' + seed.toString(36), name: `${word} ${r.pick(FORMS[form])}`, rarity, gen: Math.max(p.gen, q.gen) + 1, deep: false, meal: r.pick([p, q]).meal,
    look: { form, hue: near(p.look.hue, q.look.hue), hue2: near(p.look.hue2, q.look.hue2), tall: +((p.look.tall + q.look.tall) / 2 + rarity * .05).toFixed(2), n: Math.min(7, Math.max(p.look.n, q.look.n) + (rarity > top ? 1 : 0)), glow: rarity === 3 || p.look.glow || q.look.glow } };
}

// A pressed-flower portrait for the bed card.
export function plantArt(s) {
  const L = s.look, h = Math.round(L.hue * 360), h2 = Math.round(L.hue2 * 360), leaf = `hsl(${100 + Math.round(L.hue2 * 70)} 38% 34%)`, main = `hsl(${h} 78% 60%)`, lite = `hsl(${h2} 85% 74%)`, o = [];
  const r = new RNG(hashStr(s.key)), id = 'p' + s.key.replace(/\W/g, '_');
  o.push(`<defs><radialGradient id="${id}"><stop offset="0" stop-color="${lite}" stop-opacity=".45"/><stop offset="1" stop-color="${lite}" stop-opacity="0"/></radialGradient></defs>`);
  if (L.glow) o.push(`<ellipse cx="128" cy="66" rx="120" ry="64" fill="url(#${id})"/>`);
  for (let i = 0; i < L.n; i++) {
    const t = L.n === 1 ? 0 : i / (L.n - 1) * 2 - 1, tall = 84 * L.tall * r.range(.72, 1) * (1 - Math.abs(t) * .25), x = 128 + t * 62, y = Math.max(16, 138 - tall), bend = 128 + t * 14;
    o.push(`<path d="M128 142 Q${bend} ${y + tall * .45} ${x} ${y}" stroke="${leaf}" stroke-width="4" fill="none" stroke-linecap="round"/>`);
    if (L.form === 0) o.push(`<path d="M${x - 11} ${y + 17} Q${x - 9} ${y - 8} ${x} ${y - 8} Q${x + 9} ${y - 8} ${x + 11} ${y + 17} Q${x} ${y + 10} ${x - 11} ${y + 17}Z" fill="${main}"/><circle cx="${x}" cy="${y + 16}" r="3.4" fill="${lite}"/>`);
    if (L.form === 1) o.push(`<path d="M${x - 18} ${y + 5} Q${x - 15} ${y - 14} ${x} ${y - 14} Q${x + 15} ${y - 14} ${x + 18} ${y + 5}Z" fill="${main}"/><circle cx="${x - 6}" cy="${y - 4}" r="3" fill="${lite}"/><circle cx="${x + 7}" cy="${y - 2}" r="2.2" fill="${lite}"/>`);
    if (L.form === 2) for (let k = 0; k < 6; k++) { const f = k / 6, px = 128 + (x - 128) * (1 - f) * (1 - f * .3), py = y + (138 - y) * f * .8, w = 7 + k * 2.2; o.push(`<ellipse cx="${px - w}" cy="${py}" rx="${w}" ry="3.6" fill="${main}" transform="rotate(24 ${px} ${py})"/><ellipse cx="${px + w}" cy="${py}" rx="${w}" ry="3.6" fill="${main}" transform="rotate(-24 ${px} ${py})"/>`); if (!k) o.push(`<circle cx="${px}" cy="${py - 4}" r="4.5" fill="${lite}"/>`); }
    if (L.form === 3) o.push(`<path d="M${x} ${y - 14} L${x + 8} ${y + 8} L${x + 3} ${y + 32} L${x - 5} ${y + 32} L${x - 8} ${y + 8}Z" fill="${main}"/><path d="M${x} ${y - 14} L${x + 2} ${y + 8} L${x - 1} ${y + 32} L${x - 5} ${y + 32} L${x - 8} ${y + 8}Z" fill="${lite}" opacity=".6"/>`);
    if (L.form === 4) o.push(`<circle cx="${x}" cy="${y + 3}" r="12.5" fill="${main}"/><circle cx="${x - 3}" cy="${y}" r="5.5" fill="${lite}"/>`);
    if (L.form === 5) o.push(`<path d="M${x} ${y} q${14 * Math.sign(t || 1)} -12 ${20 * Math.sign(t || 1)} 3 q-2 14 -13 9 q-6 -7 3 -9" stroke="${main}" stroke-width="5.5" fill="none" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="4.6" fill="${lite}"/>`);
  }
  o.push(`<path d="M96 146 Q128 132 160 146Z" fill="#4a382a"/>`);
  return `<svg class="fishart" viewBox="0 0 256 150" role="img" aria-label="${s.name.replace(/[<>"&]/g, '')}">${o.join('')}</svg>`;
}
