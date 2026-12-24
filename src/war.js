// The living war front. Factions at war push into each other's border systems a little every
// war day (ten minutes of play). Fronts end in a capture, a repulse or a stalemate, borders move
// on the galaxy map, and the player can swing a front by fighting in a contested system or
// taking war contracts. Only the systems that changed hands and the open fronts are saved.
import { RNG, hashInts, hashStr } from './rng.js';
import { dist, factionsAtWar, syncStations } from './gen/universe.js';

export const WAR_DAY = 600;
const MAX_FRONTS = 7, REACH = 8.5, CAPTURE = 100, REPULSE = -60, STALEMATE = 12;
const EXPANSIONIST = { militarist: 1.2, zealot: 1, pirate: 0.7, mercantile: 0.6, scientific: 0.35, isolationist: 0.15 };

export const warDay = p => Math.floor((p.time || 0) / WAR_DAY);

// Generation always uses the founding owner so a system's planets and stations never change
// layout when it changes hands. Call after genUniverse and after every capture.
export function applyOwners(U, war) {
  for (const s of U.systems) {
    if (s.owner0 === undefined) s.owner0 = s.owner;
    const o = war?.owners?.[s.id];
    s.owner = o === undefined ? s.owner0 : o;
  }
  for (const det of Object.values(U.systemCache)) syncStations(U, det);
}

export function ensureWar(U, p) {
  const w = p.war ??= {};
  w.owners ??= {}; w.fronts ??= []; w.log ??= []; w.score ??= {};
  w.day ??= warDay(p);
  // Old saves and bad data: drop fronts on systems that no longer make sense.
  w.fronts = w.fronts.filter(f => U.systems[f.sys] && U.factions[f.att]);
  applyOwners(U, w);
  if (!w.fronts.length) openFronts(U, p, new RNG(hashInts(hashStr('war:' + U.seed), w.day, 1)));
  return w;
}

const homes = U => new Set(U.factions.map(f => f.home));
const owned = (U, fac) => U.systems.reduce((n, s) => n + (s.owner === fac), 0);

// Every border system a faction could attack, with a weight that favours aggressive factions,
// weak defenders and fronts near the player.
function candidates(U, p) {
  const out = [], home = homes(U), busy = new Set(p.war.fronts.map(f => f.sys));
  const here = U.systems[p.systemId ?? U.startSystem];
  for (const t of U.systems) {
    if (busy.has(t.id) || home.has(t.id)) continue;
    if (t.owner !== null && owned(U, t.owner) <= 3) continue;
    for (const a of U.systems) {
      if (a.owner === null || a.owner === t.owner || dist(a, t) > REACH) continue;
      const att = U.factions[a.owner];
      if (t.owner !== null && !factionsAtWar(U, att.id, t.owner)) continue;
      const appetite = EXPANSIONIST[att.ideology] ?? 0.5;
      const def = t.owner === null ? 0.6 : U.factions[t.owner].strength;
      const near = 1 / (1 + dist(here, t) / 9);
      const sprawl = owned(U, att.id) > 30 ? 0.4 : 1;
      out.push({ sys: t.id, att: att.id, def: t.owner, w: appetite * att.strength / def * (0.35 + near) * sprawl });
    }
  }
  return out;
}

function openFronts(U, p, r) {
  const w = p.war;
  let tries = 0;
  while (w.fronts.length < MAX_FRONTS && tries++ < MAX_FRONTS) {
    const c = candidates(U, p);
    if (!c.length) break;
    const pick = r.weighted(c.map(x => [x, x.w]));
    w.fronts.push({ sys: pick.sys, att: pick.att, def: pick.def, p: r.int(5, 25), since: w.day, you: 0 });
  }
}

function news(U, w, text, sys) {
  w.log.unshift({ day: w.day, text, sys });
  w.log.length = Math.min(w.log.length, 14);
  return text;
}

// Settle a front once it crosses a threshold. Returns the headline, if any.
function settle(U, p, f) {
  const w = p.war, sys = U.systems[f.sys], A = U.factions[f.att], D = f.def === null ? null : U.factions[f.def];
  if (f.p >= CAPTURE) {
    w.owners[f.sys] = f.att;
    if (w.owners[f.sys] === sys.owner0) delete w.owners[f.sys];
    applyOwners(U, w);
    w.score[f.att] = (w.score[f.att] || 0) + 1;
    f.done = 'captured';
    return news(U, w, D ? `${A.name} captured ${sys.name} from the ${D.name}` : `${A.name} claimed ${sys.name}`, f.sys);
  }
  if (f.p <= REPULSE) {
    f.done = 'held';
    return news(U, w, D ? `The ${D.name} held ${sys.name} against the ${A.name}` : `${A.name} withdrew from ${sys.name}`, f.sys);
  }
  if (w.day - f.since >= STALEMATE) { f.done = 'stalemate'; return news(U, w, `The fighting at ${sys.name} ground to a stalemate`, f.sys); }
  return null;
}

// Advance the war to the current day. Catches up at most a week so a long absence doesn't
// redraw the whole galaxy. Returns the headlines to show.
export function tickWar(U, p) {
  const w = ensureWar(U, p), today = warDay(p), out = [];
  if (today <= w.day) return out;
  const steps = Math.min(7, today - w.day);
  w.day = today - steps;
  for (let i = 0; i < steps; i++) {
    w.day++;
    const r = new RNG(hashInts(hashStr('war:' + U.seed), w.day, 2));
    for (const f of w.fronts) {
      const A = U.factions[f.att], D = f.def === null ? null : U.factions[f.def];
      const odds = A.strength / (D ? D.strength : 0.75);
      f.p += Math.round(r.range(-9, 25) * odds);
      const line = settle(U, p, f);
      if (line) out.push({ text: line, sys: f.sys, done: f.done, you: f.you, front: f });
    }
    w.fronts = w.fronts.filter(f => !f.done);
    openFronts(U, p, r);
  }
  return out;
}

export const frontAt = (p, sysId) => p.war?.fronts.find(f => f.sys === sysId) || null;

// The player tips a front: positive helps the attacker, negative the defender.
export function pushFront(U, p, sysId, amount) {
  const f = frontAt(p, sysId);
  if (!f) return null;
  f.p = Math.max(REPULSE, Math.min(CAPTURE, f.p + amount));
  f.you = (f.you || 0) + Math.abs(amount);
  const line = settle(U, p, f);
  if (f.done) p.war.fronts = p.war.fronts.filter(x => x !== f);
  return line ? { text: line, done: f.done, front: f } : null;
}

// Which way a kill pushes the front in this system, or 0 if it doesn't matter.
export function killPush(p, sysId, faction) {
  const f = frontAt(p, sysId);
  if (!f || faction === null || faction === undefined) return 0;
  if (faction === f.def) return 4;
  if (faction === f.att) return -4;
  return 0;
}

export function frontLabel(U, f) {
  const A = U.factions[f.att], D = f.def === null ? null : U.factions[f.def];
  return { att: A, def: D, pct: Math.round(Math.max(0, f.p)), text: `${A.name} ${D ? 'assaulting the ' + D.name : 'moving in'} · ${Math.max(0, Math.round(f.p))}%` };
}

export function frontsNear(U, p, sysId, range = 18) {
  const here = U.systems[sysId];
  return (p.war?.fronts || []).map(f => ({ f, d: dist(here, U.systems[f.sys]) })).filter(x => x.d <= range).sort((a, b) => a.d - b.d);
}
