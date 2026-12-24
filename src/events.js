// Galaxy events: timed happenings that roll in near the player every war day, so there is
// always something worth jumping to. The galaxy side (which events exist, where and until when)
// is saved on the player; the space side spawns an event's ships or rocks when you arrive.
import * as THREE from 'three';
import { RNG, hashInts, hashStr } from './rng.js';
import { dist } from './gen/universe.js';
import { genItem, COMMODITIES } from './gen/items.js';
import { personName, shipName } from './gen/names.js';
import { changeRep } from './player.js';
import { addRock } from './spacefeatures.js';
import { WAR_DAY, warDay } from './war.js';

export const EVENTS = {
  incursion: { name: 'Pirate incursion', mark: '⚠', color: '#ff7a5a', days: 2, w: 3,
    blurb: 'Raiders are pouring into the system in waves. Break all three.' },
  convoy: { name: 'Convoy under fire', mark: '◈', color: '#ffd34d', days: 1, w: 2.5,
    blurb: 'A crippled convoy is drifting with raiders inbound. Keep at least one freighter alive.' },
  storm: { name: 'Crystal storm', mark: '✦', color: '#b98bff', days: 2, w: 2,
    blurb: 'A storm has thrown up a rich crystal field. Break 8 storm rocks before it settles.' },
  graveyard: { name: 'Derelict fleet', mark: '✚', color: '#9fd8ff', days: 3, w: 2,
    blurb: 'A lost fleet has drifted in, with scavengers already picking at it. Board two of the wrecks.' },
  ace: { name: 'Wanted ace', mark: '☠', color: '#ff5a8a', days: 3, w: 1.4,
    blurb: 'A notorious pirate ace and their wing are hunting here. Bring them down for a legendary prize.' },
  shortage: { name: 'Market shortage', mark: '⬢', color: '#7ee08a', days: 2, w: 1.8,
    blurb: 'The stations here are short of supplies and paying a premium.' },
};
export const PREMIUM = 2.2;
const WANT = 4, NEAR = 14;

export function ensureEvents(U, p) {
  p.events ??= [];
  p.events = p.events.filter(e => EVENTS[e.type] && U.systems[e.sysId]);
  if (!p.events.length) tickEvents(U, p);
  return p.events;
}

export const eventAt = (p, sysId) => p.events?.find(e => e.sysId === sysId && !e.done && !e.failed) || null;
export const hoursLeft = (p, e) => Math.max(0, (e.until + 1) * WAR_DAY - (p.time || 0)) / WAR_DAY;

// Drop finished and expired events, then top the list up near the player. Returns new events.
export function tickEvents(U, p) {
  const day = warDay(p);
  // Finished events stay on the list for the rest of the day they were settled, then go.
  p.events = (p.events || []).filter(e => e.until >= day && !((e.done || e.failed) && (e.doneDay ?? day) < day));
  const live = p.events.filter(e => !e.done && !e.failed);
  const out = [];
  const r = new RNG(hashInts(hashStr('events:' + U.seed), day, p.events.length + (p.eventSerial || 0)));
  const here = U.systems[p.systemId ?? U.startSystem];
  const busy = new Set(p.events.map(e => e.sysId));
  const pool = U.systems.filter(s => !busy.has(s.id) && dist(s, here) <= NEAR);
  while (live.length + out.length < WANT && pool.length) {
    const s = r.weighted(pool.map(x => [x, 1 / (1.5 + dist(x, here)) + (x.id === here.id ? 0.15 : 0)]));
    pool.splice(pool.indexOf(s), 1);
    const type = r.weighted(Object.entries(EVENTS).map(([k, v]) => [k, v.w]));
    out.push(makeEvent(U, p, r, s, type, day));
  }
  p.events.push(...out);
  return out;
}

function makeEvent(U, p, r, s, type, day) {
  const T = EVENTS[type], lvl = s.level + 1;
  const giver = s.owner !== null && U.factions[s.owner].ideology !== 'pirate' ? s.owner : U.factions.find(f => f.ideology === 'mercantile').id;
  const e = { id: 'e' + (p.eventSerial = (p.eventSerial || 0) + 1), type, sysId: s.id, sysName: s.name, level: lvl, from: day, until: day + T.days, giver,
    title: `${T.name} at ${s.name}`, desc: T.blurb, seed: r.int(1, 1e9) };
  if (type === 'ace') {
    const pir = U.factions.filter(f => f.ideology === 'pirate'), f = pir.length ? r.pick(pir) : U.factions[0];
    e.faction = f.id; e.ace = `"${personName(f.culture, r)}"`; e.ship = shipName(r, f.culture); e.cls = r.pick(['gunship', 'corvette', 'frigate']);
    e.title = `Wanted: ${e.ace} at ${s.name}`;
    e.desc = `The ace ${e.ace} flies the ${e.ship}, a ${e.cls} with a wing of raiders. Bring them down for a legendary prize.`;
  }
  if (type === 'shortage') {
    const c = r.pick(COMMODITIES.filter(x => x.id !== 'relic'));
    e.commodity = c.id; e.need = r.int(10, 24); e.got = 0;
    e.title = `${c.name} shortage at ${s.name}`;
    e.desc = `The stations at ${s.name} are out of ${c.name}. Sell ${e.need} units there at ${PREMIUM}× the market price. Nobody there will sell you any.`;
  }
  return e;
}

// ---------------- Shortages ----------------
const shortageLabel = ev => `${COMMODITIES.find(c => c.id === ev.commodity)?.name} sold ${ev.got || 0}/${ev.need}`;
export const shortageHere = (p, sysId, commodity) => {
  const e = eventAt(p, sysId);
  return e && e.type === 'shortage' && (commodity === undefined || e.commodity === commodity) ? e : null;
};
// Units sold into a shortage. Pays out through the space mode once the need is met.
export function deliver(game, ev, units) {
  ev.got = Math.min(ev.need, (ev.got || 0) + units);
  const space = game.modes[0];
  if (ev.got < ev.need) return;
  if (space?.event?.ev === ev && !space.event.over) finish(space, 1);
  else { ev.done = true; ev.doneDay = warDay(game.player); game.eventResolved?.(ev); }
}

// ---------------- In-system ----------------
const _v = new THREE.Vector3();
const cleared = ships => ships.every(s => !s.alive || s.disabled);

export function startEvent(mode) {
  const g = mode.game, P = g.player, ev = eventAt(P, mode.sysId);
  if (!ev) return;
  const r = new RNG(ev.seed ^ (mode.rng.int(1, 1e6)));
  const st = { ev, r, t: 0, wave: 0, ships: [], label: 'In this system · follow the markers', marks: [] };
  const T = EVENTS[ev.type];
  const ahead = (d) => mode.player.pos.clone().add(mode.player.forward(_v).multiplyScalar(d)).add(new THREE.Vector3(r.range(-600, 600), r.range(-150, 150), r.range(-600, 600)));
  if (ev.type === 'incursion') st.next = 8;
  if (ev.type === 'convoy') {
    st.at = ahead(3200);
    const facs = mode.U.factions.filter(f => f.ideology !== 'pirate');
    const vf = ev.giver ?? facs[0].id;
    st.convoy = mode.spawnGroup({ faction: vf, n: 3, role: 'distress', cls: 'freighter', at: st.at, level: ev.level }, true);
    for (const s of st.convoy) { s.throttle = 0; s.state = 'idle'; s.convoy = true; }
    st.next = 10;
  }
  if (ev.type === 'storm') {
    st.at = mode.randomPointNear(r); st.rocks = [];
    for (let i = 0; i < 16; i++) {
      const kind = i < 7 ? 'crystal' : i < 10 ? 'relic' : 'ore';
      const pos = st.at.clone().add(new THREE.Vector3(r.gauss(), r.gauss() * 0.4, r.gauss()).multiplyScalar(520));
      const rock = addRock(mode, r, pos, kind, r.range(22, 48)); rock.storm = true; st.rocks.push(rock);
    }
    st.broken = 0;
    mode.onRockBroken = rock => { if (rock.storm) st.broken++; };
  }
  if (ev.type === 'graveyard') {
    st.at = mode.randomPointNear(r);
    st.wrecks = [];
    for (let i = 0; i < 3; i++) {
      const [d] = mode.spawnGroup({ faction: null, n: 1, role: 'derelict', cls: r.pick(['freighter', 'corvette', 'gunship', 'frigate']), at: st.at.clone().add(new THREE.Vector3(r.range(-700, 700), r.range(-120, 120), r.range(-700, 700))), disabled: true, level: ev.level }, true);
      d.derelict = true; d.name = d.def.name = `Lost ${d.def.clsName} ${shipName(r, mode.U.species[0].culture)}`; d.eventWreck = true;
      st.wrecks.push(d);
    }
    const pir = mode.U.factions.filter(f => f.ideology === 'pirate');
    st.ships = mode.spawnGroup({ faction: r.pick(pir).id, n: 3, role: 'raid', at: st.at, level: ev.level }, true);
  }
  if (ev.type === 'ace') {
    st.at = mode.randomPointNear(r);
    const [ace] = mode.spawnGroup({ faction: ev.faction, n: 1, role: 'raid', cls: ev.cls, name: `${ev.ace} · ${ev.ship}`, level: ev.level + 3, bounty: true, at: st.at }, true);
    ace.ace = true; ace.st.weaponMods = { ...ace.st.weaponMods, dmg: (ace.st.weaponMods?.dmg || 1) * 1.25 };
    ace.hull = ace.st.hullMax *= 1.6; ace.shield = ace.st.shieldMax *= 1.4;
    st.ace = ace;
    st.ships = [ace, ...mode.spawnGroup({ faction: ev.faction, n: 2, role: 'raid', level: ev.level + 1, at: st.at }, true)];
  }
  mode.event = st;
  if (ev.type === 'shortage') st.label = shortageLabel(ev);
  g.ui.toast(`${T.mark} ${ev.title} · ${ev.desc}`, T.color);
}

function wave(mode, st, n, leader) {
  const pir = mode.U.factions.filter(f => f.ideology === 'pirate'), r = st.r, ev = st.ev;
  const fac = r.pick(pir).id;
  const at = (st.ev.type === 'incursion' ? mode.player.pos : st.at).clone().add(new THREE.Vector3(r.range(-1, 1), r.range(-0.2, 0.2), r.range(-1, 1)).normalize().multiplyScalar(1400));
  const ships = mode.spawnGroup({ faction: fac, n, role: 'raid', level: ev.level, at });
  if (leader) ships.push(...mode.spawnGroup({ faction: fac, n: 1, role: 'raid', cls: r.pick(['gunship', 'corvette']), level: ev.level + 2, bounty: true, at }));
  return ships;
}

export function updateEvent(mode, dt) {
  const st = mode.event;
  if (!st || st.over) return;
  const g = mode.game, ev = st.ev, p = mode.player;
  st.t += dt;
  if (ev.type === 'incursion') {
    if (st.wave < 3 && (st.wave === 0 || cleared(st.ships))) {
      st.next -= dt;
      if (st.next <= 0) {
        st.wave++; st.next = 9;
        st.ships = wave(mode, st, 2 + st.wave, st.wave === 3);
        for (const s of st.ships) { s.target = p; s.state = 'attack'; s.aggro.add(p); }
        g.ui.toast(`Wave ${st.wave} of 3 inbound`, '#ff7a5a');
      }
    } else if (st.wave === 3 && cleared(st.ships)) finish(mode, 1);
    st.label = st.wave ? `Wave ${st.wave}/3 · ${st.ships.filter(s => s.alive && !s.disabled).length} raiders` : 'Raiders inbound';
  } else if (ev.type === 'convoy') {
    const alive = st.convoy.filter(s => s.alive);
    if (!alive.length) return fail(mode, 'The convoy was lost');
    if (st.wave < 2 && (st.wave === 0 || cleared(st.ships))) {
      st.next -= dt;
      if (st.next <= 0) {
        st.wave++; st.next = 12;
        st.ships = wave(mode, st, 2 + st.wave, false);
        for (const [i, s] of st.ships.entries()) { const v = alive[i % alive.length]; s.target = v; s.state = 'attack'; s.aggro.add(v); v.aggro.add(s); }
        g.ui.toast(`Raiders closing on the convoy · wave ${st.wave} of 2`, '#ffb05a');
      }
    } else if (st.wave === 2 && cleared(st.ships)) {
      for (const s of alive) { s.role = 'trader'; s.state = 'trade'; s.waypoint = null; }
      finish(mode, alive.length / st.convoy.length);
    }
    st.label = `${alive.length}/${st.convoy.length} freighters · wave ${Math.max(1, st.wave)}/2`;
  } else if (ev.type === 'storm') {
    st.label = `Storm rocks broken ${Math.min(8, st.broken)}/8`;
    if (st.broken >= 8) finish(mode, 1);
  } else if (ev.type === 'graveyard') {
    const boarded = st.wrecks.filter(w => w.countedBoarding || !w.alive).length;
    st.label = `Wrecks boarded ${boarded}/2`;
    if (boarded >= 2) finish(mode, 1);
  } else if (ev.type === 'shortage') {
    st.label = shortageLabel(ev);
  } else if (ev.type === 'ace') {
    const a = st.ace;
    st.label = a.alive && !a.disabled ? `${ev.ace} · hull ${Math.round(a.hull / a.st.hullMax * 100)}%` : 'Ace down';
    if (!a.alive || a.disabled) finish(mode, 1);
  }
}

export function eventMarks(mode) {
  const st = mode.event;
  if (!st || st.over) return [];
  const T = EVENTS[st.ev.type], out = [];
  const add = (name, pos) => out.push({ name, d: pos.distanceTo(mode.player.pos), s: mode.project(pos), c: T.color });
  if (st.ev.type === 'convoy') for (const s of st.convoy) if (s.alive) add('◈ ' + s.name, s.pos);
  if (st.ev.type === 'graveyard') for (const w of st.wrecks) if (w.alive && !w.countedBoarding) add('✚ ' + w.name, w.pos);
  if (st.ev.type === 'ace' && st.ace.alive) add('☠ ' + st.ev.ace, st.ace.pos);
  if (st.ev.type === 'storm' && st.rocks.some(r => r.alive)) add('✦ Storm field', st.at);
  return out;
}

function fail(mode, why) {
  const st = mode.event; st.over = true; st.ev.failed = true; st.ev.doneDay = warDay(mode.game.player);
  mode.game.ui.toast(why, '#ff7a5a');
}

// Pay out. `share` scales the reward (a convoy that lost a freighter pays less).
function finish(mode, share) {
  const st = mode.event, ev = st.ev, g = mode.game, P = g.player, r = st.r;
  st.over = true; ev.done = true; ev.doneDay = warDay(P);
  const lvl = ev.level, T = EVENTS[ev.type];
  const credits = Math.round((350 + lvl * 170) * (ev.type === 'ace' ? 2 : 1) * Math.max(0.34, share));
  g.addCredits(credits, T.name.toLowerCase());
  g.addXP(Math.round((60 + lvl * 22) * Math.max(0.5, share)), `${T.name} resolved`);
  if (ev.giver !== null && ev.giver !== undefined) changeRep(mode.U, P, ev.giver, 5);
  if (ev.type === 'ace') g.giveItem(genItem(r, { level: lvl + 2, tier: r.chance(0.25) ? 6 : 5 }));
  else if (r.chance(0.6 * share + 0.2)) g.giveItem(genItem(r, { level: lvl + 1, luck: 0.45 }));
  if (ev.type === 'storm') { const n = 8 + lvl * 2; P.parts = (P.parts || 0) + n; g.ui.toast(`+${n} parts from storm crystal`, '#b98bff'); }
  g.eventResolved?.(ev);
  g.audio.level();
}
