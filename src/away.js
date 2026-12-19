import * as THREE from 'three';
import { readyTeam, fieldStats, duty, duties, grades, rank, gear, experience, injured, revive, orders } from './crew.js';
import { weapon, retire } from './loadout.js';
import { fixture, beam } from './helm.js';
import { placement } from './kit.js';
import { resetFall, startFall } from './falls.js';
import { magazine } from './combat.js';
import { travel } from './motion.js';
import { animateCharacter, bake, muzzleWorld } from './models.js';
import { fireWeapon } from './projectiles.js';
import { genItem } from './gen/items.js';
import { RNG } from './rng.js';
import { openLine, route } from './crew-path.js';

const line = new THREE.Vector3();
function clearShot(env, from, to) {
  const steps = Math.ceil(from.distanceTo(to) / 0.5);
  for (let i = 1; i < steps; i++) if (env.blocksShot(line.lerpVectors(from, to, i / steps))) return false;
  return true;
}

function kit(mesh, c) {
  const u = mesh.userData;
  const hand = weapon(u.gun, gear(c), true);
  hand.rotation.x = -Math.PI / 2;
  hand.position.set(0, -0.19, -0.035);
  const rig = new THREE.Group(); rig.scale.setScalar(u.motion ? 1 : u.height / 2.3);
  u.spine.add(rig);
  fixture(rig, 'fieldpack', placement(0, 0.02, 0.39, 0.71, 0.78, 0.38));
  return () => {
    if (rig.badge) retire(rig.badge);
    rig.badge = badge(c);
    rig.add(rig.badge);
  };
}

function badge(c) {
  const trim = new THREE.Group();
  const color = new THREE.Color(duties[duty(c)][2]).multiplyScalar(0.47).getHex();
  beam(trim, 0x162637, 0, 0.43, 0.575, 0.42, 0.25, 0.06);
  beam(trim, color, 0, 0.46, 0.612, 0.29, 0.05, 0.02, 0, true);
  for (let i = 0; i <= rank(c); i++)
    beam(trim, color, 0.066 * (i - rank(c) / 2), 0.375, 0.61, 0.04, 0.046, 0.02, 0, true);
  if (c.kit?.suit) for (const s of [-1, 1])
    beam(trim, color, s * 0.39, 0.57, 0, 0.15, 0.19, 0.47);
  return bake(trim);
}

export function deploy(m) {
  m.order = 'follow';
  if (m.env.home || m.env.peaceful) return [];
  return readyTeam(m.game.player).map((c, i) => {
    c.weapon ??= genItem(new RNG(c.seed), { kind: 'pweapon', level: c.level, tier: 1 });
    const side = i ? 1 : -1;
    const pos = m.me.pos.clone();
    if (m.kind === 'ground') pos.x += 1.65 * side;
    else pos.z += 1.45 * side;
    m.env.collide(pos, 0.55);
    const stats = fieldStats(c);
    const a = m.addActor({ kind: 'npc', team: 'p', companion: true, npc: c, level: c.level,
      pos, side, hp: stats.hp, armor: stats.armor, path: [], nextRoute: 0 });
    a.hp *= c.condition ?? 1;
    a.mesh.name = 'companion-' + c.seed;
    a.mesh.rotation.y = m.yaw;
    a.refreshBadge = kit(a.mesh, c);
    a.refreshBadge();
    return a;
  });
}

export function rewardTeam(m, xp) {
  for (const a of m.party) {
    if (!a.alive || a.pos.distanceTo(m.me.pos) > 45) continue;
    award(m.game, a.npc, xp, a);
  }
}

export function award(game, c, xp, a) {
  if (c.injured || !experience(c, xp)) return;
  announcePromotion(game,c,a);
}

export function announcePromotion(game,c,a) {
  if (a?.alive) game.comms?.crew(c,'promoted');
  game.ui.toast(c.name + ' promoted to ' + grades[rank(c)], '#ffd34d');
  if (a) {
    a.hpMax = fieldStats(c).hp;
    a.hp = a.hpMax * (c.condition ?? 1);
    a.refreshBadge();
  }
}

export function down(m, a) {
  injured(a.npc);
  m.game.comms?.crew(a.npc,'down');
  a.target = null;
  a.hp = 0;
  a.fall = startFall(a.mesh, 'Down',m.env);
  m.game.ui.toast(a.npc.name + ' is down · use a medkit nearby or dock for treatment', '#ff9966');
}

export function rescue(m, a) {
  if (!m.party.includes(a) || a.alive || a.pos.distanceTo(m.me.pos) > 3.2) return;
  if (!revive(m.game.player, a.npc)) return m.game.ui.toast('A medkit is required', '#ff9966');
  m.game.comms?.crew(a.npc,'rescue');
  a.hp = a.hpMax * a.npc.condition;
  a.alive = true;
  if (a.fall) { resetFall(a.fall); a.fall = null; }
  a.pos.y = m.env.height(a.pos.x, a.pos.z);
  a.cool = 0.4; a.path.length = 0;
  if (!m.actors.includes(a)) m.actors.push(a);
  m.game.ui.toast(a.npc.name + ' is back on their feet', '#7ee08a');
}

export function command(m, order) {
  if (!m?.party?.length || !Object.hasOwn(orders, order)) return;
  m.order = order;
  for (const a of m.party) {
    a.target = null; a.path.length = 0; a.nextRoute = 0; a.reaction = 0;
  }
  m.game.comms?.crew(m.party.find(a=>a.alive)?.npc,order);
  m.game.ui.toast('Away team · ' + orders[order], '#92f3ff');
}

function follow(m, a, dt) {
  if (m.order === 'hold') return 0;
  const p = m.me.pos, dist = p.distanceTo(a.pos);
  if (dist < 2.4) { a.path.length = 0; a.stuck = 0; return 0; }
  if (m.time >= a.nextRoute) {
    a.nextRoute = m.time + 0.42;
    const goal = new THREE.Vector3(a.side * 1.32, 0, 1.65).applyAxisAngle(new THREE.Vector3(0, 1, 0), m.yaw).add(p);
    m.env.collide(goal, 0.5);
    if (dist > 42 || (dist > 8 && a.stuck > 3)) {
      // Catch up after sprinting over a cliff or jumping an obstacle.
      a.pos.copy(goal); a.stuck = 0; a.path = [];
    } else if (openLine(m.env, a.pos, goal, 0.46)) a.path = [goal];
    else a.path = route(m.env, a.pos, p, 0.45, m.env.deck ? 0.8 : 1.05);
  }
  if (!a.path.length) { if (dist > 5) a.stuck = (a.stuck || 0) + dt; return 0; }
  const dest = a.path[0], x = a.pos.x, z = a.pos.z;
  const dx = dest.x - x, dz = dest.z - z;
  const speed = Math.min(18, 3.6 + dist * 1.25);
  const k = Math.min(1, speed * dt / Math.max(Math.hypot(dx, dz), 0.001));
  a.pos.x += dx * k; a.pos.z += dz * k;
  m.env.collide(a.pos, 0.45);
  if (k === 1) a.path.shift();
  a.stuck = Math.hypot(a.pos.x - x, a.pos.z - z) < speed * dt * 0.25 ? (a.stuck || 0) + dt : 0;
  a.mesh.rotation.y = Math.atan2(-dx, -dz);
  return speed;
}

function support(m, a) {
  const job = duty(a.npc);
  if (job !== 'medic' && job !== 'tech') return;
  if ((a.npc.nextAid || 0) > m.game.player.time) return;
  const medic = job === 'medic', stat = medic ? 'hp' : 'shield';
  for (const b of [m.me, ...m.party]) {
    const max = b === m.me ? (medic ? m.ps.hpMax : m.ps.pShieldMax) : (medic ? b.hpMax : 0);
    if (!b.alive || b[stat] >= max * 0.75 || a.pos.distanceTo(b.pos) > 8) continue;
    if (!clearShot(m.env, a.center.clone(), b === m.me ? m.meProxy.pos : b.center)) continue;
    b[stat] = Math.min(max, b[stat] + (medic ? 18 : 24) + 4 * rank(a.npc));
    a.npc.nextAid = m.game.player.time + 24;
    m.game.ui.toast(a.npc.name + (medic ? ' · first aid' : ' · shields boosted'), '#80eabb');
    break;
  }
}

export function updateCompanion(m, a, dt) {
  const x = a.pos.x, z = a.pos.z;
  follow(m, a, dt);
  a.pos.y = m.env.height(a.pos.x, a.pos.z);
  a.reaction -= dt; a.cool -= dt;
  const item = gear(a.npc), w = item.weapon;
  if (a.reaction <= 0) {
    a.reaction = 0.28;
    support(m, a);
    a.target = null;
    let range = Math.min(34, w.range);
    if (m.order !== 'quiet') for (const t of m.actors) {
      if (!t.alive || t.team !== 'h') continue;
      const d = a.pos.distanceTo(t.pos);
      if (d < range && clearShot(m.env, a.center.clone(), t.center)) { a.target = t; range = d; }
    }
  }
  const t = m.order !== 'quiet' && a.target?.alive && a.target.team === 'h' ? a.target : null;
  const reload = magazine(a, w, dt);
  let pitch = 0, kick = 0;
  if (t) {
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z;
    a.mesh.rotation.y = Math.atan2(-dx, -dz);
    pitch = Math.atan2(t.center.y - a.pos.y - a.height * 0.62, Math.hypot(dx, dz));
    if (!a.reload && a.cool <= 0) {
      const origin = (muzzleWorld(a.mesh) || a.center).clone(), dest = t.center.clone();
      if (clearShot(m.env, origin, dest)) {
        fireWeapon(m.proj, item, origin, dest.sub(origin).normalize(), a, { dmg: fieldStats(a.npc).dmg });
        a.cool = 1.35 / w.rate; a.rounds--; kick = 1;
      }
    }
  }
  animateCharacter(a.mesh, dt, { ...travel(a.mesh, dt, a.pos.x-x, a.pos.z-z), terrain:m.env.type==='ground' ? m.env.height : null, aim: t || reload ? 1 : 0, reload, weapon: item, pitch, kick });
  a.npc.condition = a.hp / a.hpMax;
}

export function scoutMarkers(m) {
  const scout = m.party.find(a => a.alive && duty(a.npc) === 'scout');
  if (!scout) return [];
  const markers = [];
  for (const o of [...m.deposits, ...m.crates]) {
    const d = o.pos.distanceTo(m.me.pos);
    if (d < 4 || d > 32 + 5 * rank(scout.npc) || o.pos.distanceTo(scout.pos) > 50) continue;
    const point = o.pos.clone(); point.y += 1.9; point.project(m.camera);
    if (point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1)
      markers.push({ name: o.label || 'Cache', d: Math.round(d), s: { x: (point.x + 1) / 2, y: (1 - point.y) / 2 }, c: '#ffd354' });
  }
  return markers.sort((a, b) => a.d - b.d).slice(0, 3);
}
