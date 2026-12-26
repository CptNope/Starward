// On-foot runtime for planet life: how neutral wildlife reacts to you, cataloguing species,
// points of interest, and the people you meet out there.
import * as THREE from 'three';
import { TEMPERS, HARVEST, catalogue } from './fauna.js';
import { POI, poiLabel, usePoi } from './pois.js';
import { strandedSpec } from './travelers.js';

const away = new THREE.Vector3();

// Neutral animals: skittish ones bolt when you come close, territorial ones charge, the rest
// graze until provoked. Returns where to move (or null) and sets a.fleeT while running.
export function neutralMind(mode, a, dt) {
  const me = mode.me, d = me.alive ? me.pos.distanceTo(a.pos) : 1e9;
  if (a.temper === 'skittish' && d < 9 + (mode.sneaking ? -4 : 0)) scare(a, me.pos, 3);
  if (a.temper === 'grazer' && d < (mode.sneaking ? 3.5 : 6.5)) scare(a, me.pos, 2.2);
  if (a.temper === 'territorial' && d < (mode.sneaking ? 6 : 10)) provoke(mode, a, me);
  if (a.fleeT > 0) {
    a.fleeT -= dt;
    away.copy(a.pos).sub(a.fleeFrom).setY(0);
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    a.feeding = false;
    return away.setLength(12).add(a.pos);
  }
  return null;
}

function scare(a, from, t) {
  a.fleeFrom = (a.fleeFrom || new THREE.Vector3()).copy(from);
  a.fleeT = Math.max(a.fleeT || 0, t);
}

// A neutral animal was hurt or crowded. Herd animals run; the rest turn on you, with the pack.
export function provoke(mode, a, o) {
  if (a.team !== 'n') return;
  const runners = a.temper === 'grazer' || a.temper === 'skittish';
  for (const b of mode.actors) {
    if (!b.alive || b.team !== 'n' || (b !== a && (b.pack !== a.pack || b.pos.distanceTo(a.pos) > 40))) continue;
    if (runners) { scare(b, o.pos, 5); continue; }
    b.team = 'h'; if (b.proxy) b.proxy.team = 'h'; b.target = o; b.aggro = 34;
  }
  if (!runners && !a._roared) { a._roared = true; mode.game.ui.toast(`The ${a.name} turns on you!`, '#ff8f6a'); }
}

// Get within 14 m of a living species to log it.
export function scanWildlife(mode) {
  const g = mode.game, P = g.player, me = mode.me, env = mode.env;
  if (!env.roster || !me.alive) return;
  for (const a of mode.actors) {
    if (!a.alive || !a.species || a.pos.distanceTo(me.pos) > 14) continue;
    const sp = env.roster.find(s => s.key === a.species);
    if (!sp) continue;
    const reward = catalogue(P, sp, env.planet.name, env.level);
    if (!reward) continue;
    g.addCredits(reward.credits, 'species data');
    g.addXP(reward.xp, null);
    g.ui.toast(`◎ New species catalogued: ${sp.name} · ${TEMPERS[sp.temper].label}. ${TEMPERS[sp.temper].blurb}`, '#9fe8b0', { milestone: true });
    g.progress?.('xeno');
    mode.campProgress?.('log', sp);
  }
}

// Loot for a hunted animal: biomatter instead of gear.
export function creatureDrop(a) {
  return a.temper ? { cargo: { id: 'bio', n: HARVEST[a.temper] || 1 } } : null;
}

// ---------------- Points of interest ----------------
import { REACH, poolLabel } from './fishing.js';
export function poiInteract(mode, p, best, bd) {
  for (const o of mode.env.pois || []) {
    if ((o.used && o.kind !== 'spring') || !o.pos) continue;
    if ((mode.env.swim || mode.env.glide) && Math.abs(o.pos.y - p.y) > 4) continue;
    const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
    // Fish from the bank: a pool is wide, so it reaches further than anything else.
    if (o.kind === 'pool') { if (!best && d < REACH) best = { type: 'poi', poi: o, label: poolLabel(mode.env, o) }; continue; }
    if (d < Math.min(bd, 3.4)) { bd = d; best = { type: 'poi', poi: o, label: poiLabel(o) }; }
  }
  return best;
}

export function poiBlips(mode, scale, blips) {
  const me = mode.me.pos;
  for (const o of mode.env.pois || []) {
    if (o.used && o.kind !== 'spring') continue;
    const near = Math.hypot(o.x - me.x, o.z - me.z) < scale;
    if (!near || !(o.revealed || Math.hypot(o.x - me.x, o.z - me.z) < 45)) continue;
    const rel = new THREE.Vector3(o.x - me.x, 0, o.z - me.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -mode.yaw);
    blips.push({ x: rel.x / scale, z: rel.z / scale, y: 0, c: POI[o.kind].color });
  }
}

// Nav markers for points of interest you've seen or had revealed, nearest few only.
export function poiMarkers(mode) {
  const me = mode.me.pos, cam = mode.camera, out = [];
  const all = (mode.env.pois || []).filter(o => o.pos && !(o.used && o.kind !== 'spring') && (o.revealed || o.pos.distanceTo(me) < 60))
    .sort((a, b) => a.pos.distanceTo(me) - b.pos.distanceTo(me));
  // The cave mouth keeps its marker however many finds are closer.
  const list = all.slice(0, 4), cave = all.find(o => o.kind === 'cave'), hole = all.find(o => o.kind === 'hole'), lift = all.find(o => o.kind === 'lift'), gate = all.find(o => o.kind === 'temple');
  for (const o of [cave, hole, lift, gate]) if (o && !list.includes(o)) list.push(o);
  for (const o of list) {
    const v = o.pos.clone(); v.y += 2; v.project(cam);
    if (v.z >= 1) continue;
    out.push({ name: POI[o.kind].mark + ' ' + (o.kind === 'forage' ? o.name : o.kind === 'pool' ? 'Fishing pool' : POI[o.kind].label.replace(/^(Search|Take|Touch|Rest at|Read|Harvest|Study|Climb down into|Dive into|Ride|Enter) (the |an )?/, '').replace(/^./, c => c.toUpperCase())),
      d: Math.round(o.pos.distanceTo(me)), s: { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }, c: POI[o.kind].color });
  }
  const camp = mode.env.camp;
  if (camp?.pos) {
    const v = camp.pos.clone(); v.y += 4; v.project(cam);
    if (v.z < 1) out.push({ name: '⛺ Nomad camp', d: Math.round(camp.pos.distanceTo(me)), s: { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }, c: '#ffb05a' });
  }
  return out;
}

export function usePoint(mode, p) { usePoi(mode, p); }

// A nest's parents come home. Uses the world's own predator species.
export function angryParent(mode, p) {
  const sp = mode.env.roster?.find(s => s.temper === 'predator') || mode.env.roster?.[0];
  if (!sp) return;
  for (let i = 0; i < 2; i++) {
    const a = mode.addActor({ kind: 'creature', seed: sp.seed, plan: sp.plan, pack: sp.seed + 911, level: mode.env.level + 1, team: 'h', aggro: 60,
      name: sp.name, species: sp.key, temper: 'predator', scale: sp.scale * 1.15, pos: new THREE.Vector3(p.x + 14 + i * 3, 0, p.z - 10) });
    a.target = mode.me;
  }
}

export function wakeSurvivor(mode, p) {
  mode.addActor(strandedSpec(mode.U, mode.rng, mode.env.level, new THREE.Vector3(p.x + 2.4, 0, p.z + 1.2)));
}
