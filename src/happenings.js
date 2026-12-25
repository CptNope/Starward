// Surface happenings: something new every few minutes while you're on foot. Meteor showers
// leave minable stones, ships crash with scavengers on the way, named apex predators come
// hunting, raiders hit the nomad camp, and storms throw lightning that leaves fulgurite behind.
import * as THREE from 'three';
import { genNPC } from './gen/universe.js';
import { genItem } from './gen/items.js';
import { buildPoi } from './pois.js';

export const HAPPENINGS = {
  meteors: { name: 'Meteor shower', mark: '☄', color: '#ffb86a', w: 2.2 },
  crash: { name: 'Crash landing', mark: '⬣', color: '#ff8a3a', w: 2 },
  apex: { name: 'Apex predator', mark: '☠', color: '#ff5a8a', w: 1.6 },
  raid: { name: 'Camp under attack', mark: '⚔', color: '#ff7a5a', w: 1.5 },
  storm: { name: 'Lightning storm', mark: 'ϟ', color: '#bfe0ff', w: 1.6 },
};
const TITLES = ['the Bonegnasher', 'Old Ironhide', 'the Widowmaker', 'Ninefang', 'the Pale Hunger', 'Gristlejaw', 'the Quiet Death', 'Thornback'];
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const _v = new THREE.Vector3();

export function bearing(from, to) {
  const b = Math.atan2(to.x - from.x, -(to.z - from.z));
  return DIRS[Math.round(((b + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
}

// Called every frame on a ground landing. Schedules the next happening and runs the current one.
export function updateHappenings(mode, dt) {
  const env = mode.env;
  if (env.type !== 'ground' || env.home || env.peaceful || mode.intro || !mode.me.alive) return;
  const H = mode.happening;
  if (H && !H.over) return step(mode, H, dt);
  // One big thing at a time: nothing new starts during a titan fight, or just after.
  if (['fight', 'kneel'].includes(mode.titan?.state)) { mode.nextHappening = Math.max(mode.nextHappening ?? 0, 25); return; }
  mode.nextHappening = (mode.nextHappening ?? 60 + mode.rng.range(0, 50)) - dt;
  if (mode.nextHappening > 0) return;
  mode.nextHappening = 150 + mode.rng.range(0, 90);
  start(mode, pick(mode));
}

function pick(mode) {
  const r = mode.rng, opts = Object.entries(HAPPENINGS).filter(([k]) => k !== 'raid' || (mode.env.camp?.pos && mode.actors.some(a => a.camper && a.alive)))
    .filter(([k]) => k !== 'apex' || mode.env.roster?.some(s => s.temper === 'predator' || s.temper === 'giant'));
  return r.weighted(opts.map(([k, v]) => [k, v.w]));
}

// A spot on dry land some distance away, in a rough direction from the player.
function spotNear(mode, min, max) {
  const env = mode.env, me = mode.me.pos, r = mode.rng;
  for (let i = 0; i < 40; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(min, max), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d;
    if (Math.abs(x) > 390 || Math.abs(z) > 390) continue;
    const y = env.height(x, z);
    if (env.biome.water && y < env.waterY + 0.3) continue;
    return new THREE.Vector3(x, y, z);
  }
  return null;
}

export function start(mode, type) {
  const g = mode.game, r = mode.rng, me = mode.me.pos, T = HAPPENINGS[type];
  const H = mode.happening = { type, t: 0, over: false, label: '', at: null };
  if (type === 'meteors') {
    H.left = r.int(4, 6); H.next = 1.5; H.stones = [];
    g.ui.toast(`${T.mark} Meteor shower! Watch the sky: the stones that land are worth chipping.`, T.color, { milestone: true });
  }
  if (type === 'crash') {
    const at = spotNear(mode, 70, 150);
    if (!at) return end(mode);
    H.at = at; H.fall = 4; H.from = at.clone().add(new THREE.Vector3(r.range(-200, 200), 160, r.range(-200, 200)));
    g.ui.toast(`${T.mark} A ship is coming down hard, ${Math.round(at.distanceTo(me))} m ${bearing(me, at)}!`, T.color, { milestone: true });
  }
  if (type === 'apex') {
    const sp = mode.env.roster.find(s => s.temper === 'predator') || mode.env.roster.find(s => s.temper === 'giant');
    const at = spotNear(mode, 80, 140);
    if (!at) return end(mode);
    const title = r.pick(TITLES), name = `${sp.name.split(' ')[0]} ${title}`;
    const a = mode.addActor({ kind: 'creature', seed: sp.seed, plan: sp.plan, pack: sp.seed + 4040, level: mode.env.level + 3, team: 'h', aggro: 60,
      name, species: sp.key, temper: 'predator', scale: Math.max(1.7, sp.scale * 1.8), pos: at });
    a.hpMax = a.hp = Math.round(a.hp * 5); a.bite *= 1.6; a.apex = true; a.target = mode.me;
    H.apex = a; H.name = name;
    g.ui.toast(`${T.mark} ${name} is hunting you from the ${bearing(me, at)}. Bring it down for a trophy.`, T.color, { milestone: true });
  }
  if (type === 'raid') {
    const camp = mode.env.camp, pir = mode.U.factions.filter(f => f.ideology === 'pirate'), fac = r.pick(pir).id;
    H.at = camp.pos.clone(); H.raiders = [];
    for (let i = 0; i < 4; i++) {
      const npc = genNPC(mode.U, r, { faction: fac, role: i === 0 ? 'gunner' : 'soldier', level: mode.env.level + 1 });
      const a = mode.addActor({ kind: 'npc', npc, level: npc.level, team: 'h', aggro: 45, pos: camp.pos.clone().add(new THREE.Vector3(22 + i * 2, 0, -14 + i * 3)) });
      a.target = mode.actors.find(o => o.camper && o.alive) || mode.me;
      H.raiders.push(a);
    }
    g.ui.toast(`${T.mark} Raiders are attacking the nomad camp, ${Math.round(camp.pos.distanceTo(me))} m ${bearing(me, camp.pos)}!`, T.color, { milestone: true });
  }
  if (type === 'storm') {
    H.left = 75; H.strike = 4; H.stones = [];
    mode.env.storm = 1.7;
    g.ui.toast(`${T.mark} A lightning storm is rolling in. Strikes leave fulgurite glass worth collecting, but don't stand where the ground glows.`, T.color, { milestone: true });
  }
  return H;
}

function end(mode) {
  const H = mode.happening;
  if (H) H.over = true;
  mode.env.storm = 1;
}

function step(mode, H, dt) {
  const g = mode.game, r = mode.rng, me = mode.me.pos, proj = mode.proj;
  H.t += dt;
  if (H.type === 'meteors') {
    H.next -= dt;
    if (H.left > 0 && H.next <= 0) {
      H.next = r.range(1.2, 2.4); H.left--;
      const at = spotNear(mode, 25, 110);
      if (at) {
        const sky = at.clone().add(new THREE.Vector3(r.range(-60, 60), 140, r.range(-60, 60)));
        proj.bolt(sky, at); proj.explosion(at.clone().setY(at.y + 1), 6);
        H.stones.push(addStone(mode, at, 'meteorite'));
      }
    }
    const open = H.stones.filter(s => !s.used).length;
    H.label = H.left ? 'Stones falling…' : open ? `${open} meteorite${open > 1 ? 's' : ''} to chip` : '';
    if (!H.left && !open) { end(mode); g.ui.toast('Every meteorite chipped', '#ffb86a'); }
    if (H.t > 240) end(mode);
  }
  if (H.type === 'crash') {
    if (H.fall > 0) {
      H.fall -= dt;
      const p = H.from.clone().lerp(H.at, 1 - Math.max(0, H.fall) / 4);
      proj.flash(p, 0xff8a3a, 6, 0.35, 1, true);
      if (H.fall <= 0) {
        proj.explosion(H.at.clone().setY(H.at.y + 2), 14);
        const wreck = { kind: 'pod', x: H.at.x, z: H.at.z, seed: r.int(1, 1e9), color: 0xff8a3a };
        buildPoi(mode.scene, wreck, H.at.y, []); wreck.mesh.scale.setScalar(2.4); wreck.used = true;
        H.crates = [0, 1].map(i => mode.addCrate({ pos: H.at.clone().add(new THREE.Vector3(4 + i * 2.5, 0, 3 - i * 5)), level: mode.env.level + 2, locked: i }));
        H.scav = 14;
        g.ui.toast('The wreck is down. Loot it before the scavengers get there.', '#ff8a3a');
      }
    } else {
      if (H.scav > 0) {
        H.scav -= dt;
        if (H.scav <= 0) {
          const pir = mode.U.factions.filter(f => f.ideology === 'pirate'), fac = r.pick(pir).id;
          for (let i = 0; i < 3; i++) {
            const npc = genNPC(mode.U, r, { faction: fac, role: 'soldier', level: mode.env.level + 1 });
            mode.addActor({ kind: 'npc', npc, level: npc.level, team: 'h', aggro: 40, pos: H.at.clone().add(new THREE.Vector3(-30 + i * 3, 0, 25)) });
          }
          g.ui.toast('Scavengers have reached the wreck!', '#ff7a5a');
        }
      }
      const left = H.crates.filter(c => !c.opened).length;
      H.label = left ? `${left} crate${left > 1 ? 's' : ''} in the wreck · ${Math.round(H.at.distanceTo(me))} m` : '';
      if (!left || H.t > 300) end(mode);
    }
  }
  if (H.type === 'apex') {
    const a = H.apex;
    H.at = a.pos;
    H.label = a.alive ? `${H.name} · ${Math.round(a.pos.distanceTo(me))} m · ${Math.round(a.hp / a.hpMax * 100)}%` : '';
    if (!a.alive) {
      end(mode);
      const lvl = mode.env.level;
      g.giveItem(genItem(r, { level: lvl + 3, tier: r.chance(0.3) ? 6 : 5 }));
      g.addCargo('bio', 8);
      g.addCredits(300 + lvl * 120, 'apex trophy');
      g.codexNote?.(g.recordCodex?.('apex', H.name));
      g.ui.toast(`${H.name} is down. You take its trophy.`, '#ffd34d', { milestone: true });
    }
  }
  if (H.type === 'raid') {
    const left = H.raiders.filter(a => a.alive).length;
    H.label = left ? `${left} raider${left > 1 ? 's' : ''} at the camp` : '';
    if (!left) {
      end(mode);
      const lvl = mode.env.level, cr = 200 + lvl * 90;
      g.addCredits(cr, 'the nomads’ thanks'); g.addXP(40 + lvl * 10, 'Camp defended');
      if (r.chance(0.6)) g.giveItem(genItem(r, { level: lvl + 1, luck: 0.4 }));
      g.ui.toast(`The nomads are safe. The elder sends ${cr} cr and their thanks.`, '#ffd34d', { milestone: true });
    } else if (H.t > 240) end(mode);
  }
  if (H.type === 'storm') {
    H.left -= dt; H.strike -= dt;
    if (H.strike <= 0 && H.left > 0) {
      H.strike = r.range(3, 6);
      const at = spotNear(mode, 8, 60);
      if (at) H.pending = { at, t: 1.3 };
    }
    if (H.pending) {
      H.pending.t -= dt;
      proj.flash(_v.copy(H.pending.at).setY(H.pending.at.y + 0.3), 0xbfe0ff, 2.6, 0.12, 0.8);
      if (H.pending.t <= 0) {
        const at = H.pending.at; H.pending = null;
        proj.bolt(at.clone().add(new THREE.Vector3(r.range(-10, 10), 120, r.range(-10, 10))), at);
        proj.flash(at.clone().setY(at.y + 2), 0xe6f2ff, 14, 0.25, 1, true);
        flashScreen();
        if (me.distanceTo(at) < 5.5) mode.playerHit(25 + mode.env.level * 6, 'energy');
        if (r.chance(0.55)) H.stones.push(addStone(mode, at, 'fulgurite'));
      }
    }
    const open = H.stones.filter(s => !s.used).length;
    H.label = H.left > 0 ? `Storm · ${Math.ceil(H.left)} s${open ? ` · ${open} fulgurite` : ''}` : open ? `${open} fulgurite to collect` : '';
    if (H.left <= 0) { mode.env.storm = 1; if (!open || H.left < -120) end(mode); }
  }
}

// Meteorites and fulgurite are points of interest that appear mid-landing.
function addStone(mode, at, kind) {
  const p = { kind, x: at.x, z: at.z, seed: mode.rng.int(1, 1e9), revealed: true, color: kind === 'meteorite' ? 0xff8a3a : 0xbfe0ff };
  buildPoi(mode.scene, p, at.y, []);
  (mode.env.pois ??= []).push(p);
  return p;
}

function flashScreen() {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;background:#e8f2ff;opacity:.55;pointer-events:none;z-index:5;transition:opacity .35s';
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = '0'; });
  setTimeout(() => el.remove(), 450);
}

export function happeningMarker(mode) {
  const H = mode.happening;
  if (!H || H.over || !H.at) return null;
  const T = HAPPENINGS[H.type], v = H.at.clone(); v.y += 3; v.project(mode.camera);
  if (v.z >= 1) return null;
  return { name: T.mark + ' ' + T.name, d: Math.round(H.at.distanceTo(mode.me.pos)), s: { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }, c: T.color };
}
