// The skimmer: a hover bike that waits by your ship on every world. Ride it to cross open ground,
// run the surface courses, scoop up lines of starglass and shove hostile wildlife aside.
import * as THREE from 'three';
import { RNG, hashInts, clamp } from './rng.js';
import { litMat, glowSprite } from './models.js';
import { MEDALS, medalFor, purse } from './races.js';
import { record } from './career.js';

export const TOP = 25, BOOST = 38, HOVER = .62, MOUNT = 3.6, GATE = 7.5, GLASS_PERIOD = 7200;
const RADIUS = 1.05, _v = new THREE.Vector3(), _q = new THREE.Vector3();
export const worldKey = env => env.sys.id + '/' + env.planet.id;
// Every surface gold tunes the engine a little, up to five times.
export const golds = P => Object.values(P.runs || {}).filter(r => r.medal === 3).length;
export const tune = P => 1 + Math.min(5, golds(P)) * .03;
export const runLimits = length => ({ gold: length / 26 + 1.5, silver: length / 21 + 3, bronze: length / 14 + 5 });
export function glassLog(P, key) {
  const now = Math.floor((P.time || 0) / GLASS_PERIOD), all = P.glass ??= {};
  for (const k of Object.keys(all)) if (all[k].epoch !== now) delete all[k];
  return all[key] ??= { epoch: now, got: [] };
}

// ---------------- The course and the starglass ----------------
// `open(x, z)` says whether a spot is dry, reachable and clear. No scene needed, so tests can call this.
export function planRide(env, open) {
  const r = new RNG(hashInts(env.planet.seed, 5519)), pad = env.pad, away = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) >= d;
  const clearLine = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5); let bad = 0; for (let i = 1; i < n; i++) if (!open(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) bad++; return bad <= n * .12; };
  let best = [];
  for (let attempt = 0; attempt < 14 && best.length < 9; attempt++) {
    let a = r.range(0, 6.28), at = null;
    for (let i = 0; i < 24 && !at; i++) { const d = r.range(38, 75), p = { x: pad.x + Math.cos(a + i * .6) * d, z: pad.z + Math.sin(a + i * .6) * d }; if (open(p.x, p.z)) at = p; }
    if (!at) continue;
    const pts = [at]; let head = r.range(0, 6.28);
    while (pts.length < 10) {
      let next = null;
      for (let i = 0; i < 26 && !next; i++) {
        const turn = r.range(-.95, .95) * (1 + i / 12), d = r.range(62, 98), p = { x: at.x + Math.cos(head + turn) * d, z: at.z + Math.sin(head + turn) * d };
        if (open(p.x, p.z) && pts.every(o => away(o, p, 34)) && clearLine(at, p)) { next = p; head += turn; }
      }
      if (!next) break;
      pts.push(at = next);
    }
    if (pts.length > best.length) best = pts;
  }
  const course = best.length >= 5 ? best : [];
  // Four curving lines of six.
  const glass = [];
  for (let i = 0; i < 4; i++) for (let tries = 0; tries < 40; tries++) {
    const line = []; let x = r.range(-340, 340), z = r.range(-340, 340), a = r.range(0, 6.28); const bend = r.range(-.22, .22);
    for (let k = 0; k < 6; k++) { line.push({ x, z }); a += bend; x += Math.cos(a) * 9; z += Math.sin(a) * 9; }
    if (!line.every(p => open(p.x, p.z)) || glass.some(o => !away(o, line[0], 90))) continue;
    glass.push(...line); break;
  }
  let length = 0; for (let i = 1; i < course.length; i++) length += Math.hypot(course[i].x - course[i - 1].x, course[i].z - course[i - 1].z);
  return { course, glass, length };
}

// ---------------- Models ----------------
function buildSkimmer(color) {
  const g = new THREE.Group(), body = g.body = new THREE.Group(); g.add(body);
  const paint = litMat({ color, metalness: .45, roughness: .38 }), dark = litMat({ color: 0x23272e, metalness: .5, roughness: .55 }), steel = litMat({ color: 0x8d97a3, metalness: .7, roughness: .35 });
  const hot = g.hot = litMat({ color: 0x7fe6ff, emissive: 0x3fc8ff, emissiveIntensity: 1.6 });
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); body.add(o); return o; };
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  // Hull: a lofted wedge from nose to tail.
  const rings = [[-1.95, .05, .05, .08], [-1.6, .2, .13, .1], [-.95, .34, .22, .14], [-.2, .3, .2, .12], [.6, .27, .18, .16], [1.25, .2, .14, .26], [1.5, .1, .08, .3]], pos = [], idx = [], S = 10;
  for (const [z, w, h, y] of rings) for (let j = 0; j < S; j++) { const a = j / S * 6.283, c = Math.cos(a), s = Math.sin(a); pos.push(Math.sign(c) * Math.abs(c) ** .7 * w, y + Math.sign(s) * Math.abs(s) ** .7 * h, z); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
  const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(idx); hull.computeVertexNormals();
  add(hull, Object.assign(paint, { side: THREE.DoubleSide }));
  add(box(.4, .12, 1.05), dark, 0, .34, .38); add(box(.36, .26, .12), dark, 0, .47, .92, -.25); // saddle
  add(box(.07, .06, .9), hot, 0, .3, -1.15, .1);
  const wind = add(new THREE.CylinderGeometry(.36, .42, .34, 14, 1, true, Math.PI * .62, Math.PI * .76), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false }), 0, .56, -.55); wind.rotation.x = -.35;
  add(new THREE.CylinderGeometry(.03, .03, .86, 6), steel, 0, .72, -.42, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(.035, .05, .5, 6), steel, 0, .5, -.5, -.3);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(.045, .045, .17, 7), dark, s * .42, .72, -.42, 0, 0, Math.PI / 2);
    add(box(.5, .06, .3), steel, s * .5, .06, -.72, 0, s * .3); add(box(.46, .06, .26), steel, s * .46, .08, .85, 0, -s * .2);
    // Lift pods front and back, lit from below.
    for (const [z, k] of [[-.8, 1], [.95, .86]]) {
      add(new THREE.CylinderGeometry(.27 * k, .33 * k, .2, 16), paint, s * .86, .04, z); add(new THREE.TorusGeometry(.31 * k, .045, 6, 18), dark, s * .86, -.05, z, Math.PI / 2);
      const l = add(new THREE.CircleGeometry(.24 * k, 16), hot, s * .86, -.07, z, Math.PI / 2); l.material.side = THREE.DoubleSide;
      const gl = glowSprite(0x4fd0ff, 1.15 * k, .42); gl.position.set(s * .86, -.16, z); body.add(gl);
    }
    add(new THREE.CylinderGeometry(.1, .13, .62, 10), dark, s * .24, .2, 1.45, Math.PI / 2); add(new THREE.CircleGeometry(.085, 10), hot, s * .24, .2, 1.765);
    add(box(.05, .34, .4), paint, s * .3, .47, 1.3, -.5, 0, -s * .3); add(box(.12, .05, .3), steel, s * .42, -.05, -.02);
  }
  add(new THREE.CircleGeometry(.09, 12), litMat({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 2 }), 0, .17, -1.72, 0, Math.PI);
  g.flame = glowSprite(0x6fdcff, 1.6, .7); g.flame.position.set(0, .2, 1.95); body.add(g.flame);
  return g;
}

export function placeSkimmer(mode, spawn) {
  const env = mode.env, P = mode.game.player;
  if (mode.kind !== 'ground' || !env.pad) return;
  const mesh = buildSkimmer(P.skimmerColor ?? 0xd8622f), s = mode.skimmer = { mesh, pos: mesh.position, yaw: spawn.yaw || 0, v: new THREE.Vector3(), vy: 0, fuel: 1, lean: 0, pitch: 0, calling: false, hits: new Map(), noise: 0 };
  // Parked a few steps ahead and to the side of where you walk off the ramp.
  const f = [-Math.sin(s.yaw), -Math.cos(s.yaw)], side = [Math.cos(s.yaw), -Math.sin(s.yaw)];
  s.pos.set(spawn.pos.x + f[0] * 5 + side[0] * 4.2, 0, spawn.pos.z + f[1] * 5 + side[1] * 4.2);
  env.collide(s.pos, RADIUS); s.pos.y = env.height(s.pos.x, s.pos.z) + HOVER;
  mode.scene.add(mesh);
  const open = (x, z) => Math.abs(x) < 385 && Math.abs(z) < 385 && env.surface.mainland(x, z) && Math.hypot(x - env.pad.x, z - env.pad.z) > 26 &&
    env.towns.every(t => Math.hypot(x - t.center.x, z - t.center.z) > 46) && env.sites.every(o => Math.hypot(x - o.x, z - o.z) > (o.r || 14) + 9) &&
    Math.hypot(env.height(x + 3, z) - env.height(x - 3, z), env.height(x, z + 3) - env.height(x, z - 3)) < 5 && freeOf(env, x, z);
  const ride = mode.ride = planRide(env, open);
  buildCourse(mode, ride); buildGlass(mode, ride);
}
function freeOf(env, x, z) { _q.set(x, env.height(x, z), z); env.collide(_q, 2.6); return Math.hypot(_q.x - x, _q.z - z) < .05; }

function buildCourse(mode, ride) {
  const env = mode.env, pts = ride.course;
  mode.run = null;
  if (!pts.length) return;
  const arch = new THREE.TorusGeometry(GATE, .22, 7, 26, Math.PI), post = new THREE.CylinderGeometry(.5, .8, 1.2, 7), stone = litMat({ color: 0x3a4048, metalness: .4, roughness: .6 });
  const gates = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], g = new THREE.Group(), y = env.height(p.x, p.z);
    g.position.set(p.x, y, p.z); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    g.ring = new THREE.Mesh(arch, new THREE.MeshBasicMaterial({ color: 0x3a7fae, transparent: true, opacity: .8, toneMapped: false })); g.add(g.ring);
    for (const s of [-1, 1]) { const o = new THREE.Mesh(post, stone); o.position.x = s * GATE; g.add(o); o.position.y = env.height(p.x + Math.cos(g.rotation.y) * s * GATE, p.z - Math.sin(g.rotation.y) * s * GATE) - y + .3; }
    g.dir = new THREE.Vector3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y));
    mode.scene.add(g); return g;
  });
  mode.run = { gates, length: ride.length, name: mode.env.planet.name + ' Dust Run', at: -1, t: 0, prev: new THREE.Vector3(), key: worldKey(env) };
  paint(mode.run);
}
function paint(R) {
  R.gates.forEach((g, i) => {
    const next = i === Math.max(0, R.at), after = R.at >= 0 && i === R.at + 1;
    g.ring.material.color.set(next ? 0x7dffb0 : after ? 0x4fa8e8 : 0x3a6f8e).multiplyScalar(next ? 1.8 : 1);
    g.ring.material.opacity = next ? 1 : after ? .7 : R.at < 0 ? .12 : i < R.at ? .06 : .3;
  });
}
function buildGlass(mode, ride) {
  const P = mode.game.player, env = mode.env, log = glassLog(P, worldKey(env)), n = ride.glass.length;
  mode.glass = { list: ride.glass.map((p, i) => ({ ...p, i, y: env.height(p.x, p.z) + 1.35, got: log.got.includes(i) })), log, m: new THREE.Matrix4() };
  if (!n) return;
  const mesh = mode.glass.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.42, 0), litMat({ color: 0xffd98a, emissive: 0xffb030, emissiveIntensity: 1.3, roughness: .2, flatShading: true }), n);
  mesh.frustumCulled = false; mode.scene.add(mesh);
}

// ---------------- Riding ----------------
export function mountable(mode) {
  const s = mode.skimmer;
  return s && !mode.riding && s.pos.distanceTo(mode.me.pos) < MOUNT;
}
export function mount(mode) {
  const s = mode.skimmer;
  if (!s || mode.riding || mode.climb || !mode.me.alive) return;
  mode.riding = true; s.calling = false; s.v.set(0, 0, 0); s.vy = 0;
  mode.me.pos.set(s.pos.x, s.pos.y, s.pos.z); mode.bashTime = 0;
  if (mode.run) mode.run.prev.copy(s.pos);
  mode.game.audio.voice(70, 190, .5, .1);
  const P = mode.game.player;
  const g = mode.game, how = g.touch?.active ? 'left stick to steer, SPRINT to boost, JUMP to hop, SKIMMER to call it back' : g.input.padActive ? 'left stick to steer, L3 to boost, A to hop, D-pad right to call it back' : 'WASD to steer, Shift to boost, Space to hop, X to call it back';
  if (!P.rode) { P.rode = true; g.ui.toast('Skimmer: ' + how, '#7fe6ff', { milestone: true }); }
}
export function dismount(mode) {
  const s = mode.skimmer, me = mode.me;
  if (!mode.riding) return;
  mode.riding = false; mode.pmesh.rotation.x = mode.pmesh.rotation.z = 0;
  s.pos.copy(me.pos); s.v.set(0, 0, 0); s.vy = 0;
  if (mode.run?.at >= 0) endRun(mode, 'You left the skimmer. Run over');
  me.pos.x += Math.cos(s.yaw) * 1.7; me.pos.z -= Math.sin(s.yaw) * 1.7;
  mode.env.collide(me.pos, me.radius); me.velY = 0; me.onGround = false;
  mode.game.audio.voice(170, 60, .4, .08);
}

// One frame in the saddle. mx, mz are the stick or WASD, relative to the camera.
export function rideStep(mode, dt, mx, mz, boost, hop) {
  const s = mode.skimmer, me = mode.me, env = mode.env, g = mode.game, k = tune(g.player);
  const push = Math.min(1, Math.hypot(mx, mz)), sin = Math.sin(mode.yaw), cos = Math.cos(mode.yaw);
  const boosting = boost && push > .2 && s.fuel > (s.boosting ? 0 : .15);
  s.boosting = boosting; s.fuel = clamp(s.fuel + (boosting ? -dt / 3.2 : dt / 5), 0, 1);
  const top = (boosting ? BOOST : TOP) * k * (1 - (mode.field?.exposed ? mode.field.profile.slow * mode.ps.hazard * .5 : 0));
  _v.set(mx * cos + mz * sin, 0, -mx * sin + mz * cos).multiplyScalar(top);
  // It holds speed on the straight and drifts in a turn. Letting go coasts to a stop; pulling back brakes.
  const speed0 = Math.hypot(s.v.x, s.v.z), against = push && _v.x * s.v.x + _v.z * s.v.z < 0;
  const grip = s.air ? .35 : !push ? 1.1 : against ? 3.2 : boosting ? 2.4 : 2;
  s.v.x += (_v.x - s.v.x) * (1 - Math.exp(-grip * dt)); s.v.z += (_v.z - s.v.z) * (1 - Math.exp(-grip * dt));
  // Small steps, so nothing thin can be skipped at full boost.
  const ox = me.pos.x, oz = me.pos.z, n = Math.max(1, Math.ceil(Math.hypot(s.v.x, s.v.z) * dt / .5));
  for (let i = 0; i < n; i++) { me.pos.x += s.v.x * dt / n; me.pos.z += s.v.z * dt / n; env.collide(me.pos, RADIUS); }
  if (env.bound) { me.pos.x = clamp(me.pos.x, -env.bound, env.bound); me.pos.z = clamp(me.pos.z, -env.bound, env.bound); }
  if (dt > 0) {
    const rx = (me.pos.x - ox) / dt, rz = (me.pos.z - oz) / dt, lost = Math.hypot(s.v.x, s.v.z) - Math.hypot(rx, rz);
    if (lost > .5) { s.v.x = rx * .85; s.v.z = rz * .85; if (lost > 9 && mode.time - (s.bump || -9) > .5) { s.bump = mode.time; g.audio.contact?.('shield', .8, 0); s.pitch += .25; } }
  }
  // Ride the ground on the way up, and leave it over a crest.
  const gy = env.height(me.pos.x, me.pos.z) + HOVER, rise = dt > 0 ? clamp((gy - (s.gy ?? gy)) / dt, -14, 14) : 0; s.gy = gy;
  if (hop && !s.air) { s.vy = Math.max(s.vy, 0) + 8.5; me.pos.y += .05; s.air = true; g.audio.voice(140, 300, .25, .09); }
  s.vy -= 21 * Math.sqrt(env.gravity || 1) * dt; me.pos.y += s.vy * dt;
  if (me.pos.y <= gy) { if (s.air && s.vy < -7) { g.audio.voice(110, 55, .25, .1); s.pitch -= .12; } me.pos.y = gy; s.vy = rise > 0 ? rise * .8 : Math.max(rise, -14); s.air = false; }
  else s.air = me.pos.y - gy > .5;
  me.velY = 0; me.onGround = true;
  // Point it where it's going and lean into the turn.
  const speed = Math.hypot(s.v.x, s.v.z), want = speed > 2 ? Math.atan2(-s.v.x, -s.v.z) : mode.yaw, turn = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
  s.yaw += turn * (1 - Math.exp(-7 * dt));
  s.lean = THREE.MathUtils.damp(s.lean, clamp(turn * 1.5, -.5, .5) * Math.min(1, speed / 14), 6, dt);
  s.pitch = THREE.MathUtils.damp(s.pitch, s.air ? clamp(s.vy * .025, -.3, .3) : clamp((env.height(me.pos.x + Math.sin(s.yaw) * -1.5, me.pos.z - Math.cos(s.yaw) * 1.5) - env.height(me.pos.x + Math.sin(s.yaw) * 1.5, me.pos.z + Math.cos(s.yaw) * 1.5)) / 3, -.55, .55) + (speed - speed0) * .02, 9, dt);
  s.speed = speed;
  s.pos.copy(me.pos); pose(s, mode.time);
  ram(mode, s, speed);
  if ((s.noise -= dt) < 0) { s.noise = .6; keepUp(mode); }
}
const e = new THREE.Euler(0, 0, 0, 'YXZ');
function pose(s, t) {
  s.mesh.rotation.copy(e.set(s.pitch, s.yaw, s.lean));
  s.mesh.body.position.y = Math.sin(t * 2.6) * .035;
  s.mesh.flame.material.opacity = s.boosting ? 1 : clamp((s.speed || 0) / 40, .05, .6); s.mesh.flame.scale.setScalar(s.boosting ? 2.6 + Math.sin(t * 50) * .3 : 1.3);
}
// Sit the rider down: feet on the pegs, leaning with the bike.
export function riderPose(mode) {
  const u = mode.pmesh.userData, s = mode.skimmer, h = (u.height || 2.3) / 2.3;
  mode.pmesh.rotation.order = 'YXZ'; mode.pmesh.rotation.set(s.pitch, s.yaw, s.lean);
  if (!u.hips) return;
  u.hips.position.y = .5 * h; u.hips.position.z = .28;
  if (u.hipL) { u.hipL.rotation.set(1.22, 0, -.34); u.hipR.rotation.set(1.22, 0, .34); }
  if (u.kneeL) { u.kneeL.rotation.set(-1.5, 0, 0); u.kneeR.rotation.set(-1.5, 0, 0); }
}
// Hostile animals and raiders get shoved; calm ones scatter out of the way.
function ram(mode, s, speed) {
  if (speed < 9) return;
  for (const a of mode.actors) {
    if (!a.alive || a.companion || a.pet || a.team === 'p') continue;
    const d = Math.hypot(a.pos.x - s.pos.x, a.pos.z - s.pos.z), reach = 1.5 + (a.mesh.userData.radius || .6);
    if (a.team === 'n') { if (d < reach + 7 && !(a.fleeT > 0) && a.temper !== 'giant') { a.fleeT = 2.2; a.fleeFrom = s.pos.clone(); } continue; }
    if (d > reach || Math.abs(a.pos.y - s.pos.y) > 3 || mode.time - (s.hits.get(a) ?? -9) < 1) continue;
    s.hits.set(a, mode.time);
    a.hit((speed * 1.6 + mode.game.player.level * 3) * (s.boosting ? 1.5 : 1), 'kinetic', { owner: mode.me });
    s.v.multiplyScalar(.72); s.pitch += .12;
    mode.game.audio.contact?.('flesh', 1, 0); mode.proj.burst?.(a.center || a.pos, new THREE.Vector3(0, 1, 0), 0xffc46c, 9, 3, 9);
  }
}
// Crew and pet don't get left behind on the far side of the map.
function keepUp(mode) {
  const p = mode.me.pos, yaw = mode.skimmer.yaw;
  mode.party.forEach((a, i) => {
    if (!a.alive || a.pos.distanceTo(p) < 65) return;
    const x = p.x + Math.sin(yaw) * (13 + i * 2.5), z = p.z + Math.cos(yaw) * (13 + i * 2.5);
    if (!mode.env.surface.mainland(x, z)) return;
    a.pos.set(x, mode.env.height(x, z), z); mode.env.collide(a.pos, .6);
  });
}
export function callSkimmer(mode) {
  const s = mode.skimmer;
  if (!s || mode.riding) return;
  if (s.pos.distanceTo(mode.me.pos) < 7) return mode.game.ui.toast('The skimmer is right here', '#7fe6ff');
  s.calling = true; mode.game.ui.toast('Skimmer on its way', '#7fe6ff'); mode.game.audio.voice(700, 1100, .22, .06, 'sine');
}

// Every frame: a parked or called skimmer, the course and the starglass.
export function updateSkimmer(mode, dt) {
  const s = mode.skimmer, me = mode.me, env = mode.env;
  if (!s) return;
  if (!mode.riding) {
    s.speed = 0; s.boosting = false; s.fuel = Math.min(1, s.fuel + dt / 5);
    if (s.calling) {
      _v.copy(me.pos).sub(s.pos).setY(0); let d = _v.length();
      // Out of sight it takes a short cut; the last stretch you see it drive.
      if (d > 70) { _q.copy(_v).setLength(d - 60); const x = s.pos.x + _q.x, z = s.pos.z + _q.z; if (env.surface.mainland(x, z)) { s.pos.x = x; s.pos.z = z; d = 60; } }
      if (d < 4.5) s.calling = false;
      else {
        const v = Math.min(26, 5 + d), bx = s.pos.x, bz = s.pos.z; s.speed = v; s.yaw = Math.atan2(-_v.x, -_v.z);
        s.pos.x += _v.x / d * v * dt; s.pos.z += _v.z / d * v * dt; env.collide(s.pos, RADIUS);
        // Stuck behind something: hop over to the clear side.
        s.stuck = Math.hypot(s.pos.x - bx, s.pos.z - bz) < v * dt * .35 ? (s.stuck || 0) + dt : 0;
        if (s.stuck > .6) { s.stuck = 0; s.pos.set(me.pos.x - _v.x / d * 5, 0, me.pos.z - _v.z / d * 5); env.collide(s.pos, RADIUS); s.calling = false; }
      }
    }
    s.pos.y = THREE.MathUtils.damp(s.pos.y, env.height(s.pos.x, s.pos.z) + HOVER, 10, dt);
    s.lean = THREE.MathUtils.damp(s.lean, 0, 6, dt); s.pitch = THREE.MathUtils.damp(s.pitch, 0, 6, dt); pose(s, mode.time);
  }
  updateRun(mode, dt); updateGlass(mode);
}

// ---------------- Dust runs ----------------
function endRun(mode, why) { const R = mode.run; R.at = -1; R.t = 0; paint(R); if (why) mode.game.ui.toast(why, '#ff7a5a'); }
function through(R, p, g) { // crossed this gate's line, between its posts?
  const a = _v.copy(R.prev).sub(g.position).dot(g.dir), b = _q.copy(p).sub(g.position).dot(g.dir);
  if (a * b > 0 || a === b) return false;
  const t = a / (a - b), x = R.prev.x + (p.x - R.prev.x) * t - g.position.x, z = R.prev.z + (p.z - R.prev.z) * t - g.position.z;
  return Math.hypot(x, z) < GATE + .3;
}
function updateRun(mode, dt) {
  const R = mode.run, g = mode.game, p = mode.me.pos;
  if (!R) return;
  if (!mode.riding) return;
  const L = runLimits(R.length);
  if (R.at >= 0 && (R.t += dt) > L.bronze * 1.7) endRun(mode, 'Out of time. Ride through the first gate to try again');
  if (R.prev.distanceTo(p) < 20 && through(R, p, R.gates[Math.max(0, R.at)])) {
    if (R.at < 0) { R.at = 1; R.t = 0; g.ui.toast(`${R.name} · ${R.gates.length} gates · Gold ${L.gold.toFixed(0)} s, Silver ${L.silver.toFixed(0)} s, Bronze ${L.bronze.toFixed(0)} s`, '#7dffb0', { milestone: true }); }
    else R.at++;
    g.audio.tone(600 + R.at * 45, .14, 'triangle', .12, 1.3);
    if (R.at >= R.gates.length) finishRun(mode, L); else paint(R);
  }
  R.prev.copy(p);
}
function finishRun(mode, L) {
  const R = mode.run, g = mode.game, P = g.player, t = R.t, medal = medalFor(t, L), book = P.runs ??= {}, old = book[R.key] || { best: Infinity, medal: 0 }, lvl = mode.env.level;
  endRun(mode);
  if (!medal) return g.ui.toast(`Finished in ${t.toFixed(1)} s · too slow for a medal`, '#ffb05a', { milestone: true });
  const cr = Math.max(0, Math.round((purse(lvl, medal) - purse(lvl, old.medal)) * .8)), first = medal === 3 && old.medal < 3 && golds(P) < 5;
  book[R.key] = { best: +Math.min(old.best, t).toFixed(2), medal: Math.max(old.medal, medal) };
  g.ui.toast(`${MEDALS[medal]} · ${t.toFixed(1)} s${old.medal && t < old.best ? ' · new best' : ''}${cr ? ` · +${cr} cr` : ''}`, ['', '#d79b6a', '#dfe8f0', '#ffd34d'][medal], { milestone: true });
  if (cr) { g.addCredits(cr); g.addXP(25 * medal + lvl * 4 * medal, null); }
  if (first) g.ui.toast(`Skimmer tuned · top speed +${Math.round((tune(P) - 1) * 100)}%`, '#7fe6ff');
  g.audio.level(); g.orderProgress('run');
  if (medal === 3) g.codexNote(record(P, 'runs', mode.env.planet.name));
}

// ---------------- Starglass ----------------
function updateGlass(mode) {
  const G = mode.glass, p = mode.me.pos, g = mode.game;
  if (!G?.mesh) return;
  const reach = mode.riding ? 3.4 : 1.8, t = mode.time;
  _q.set(1, 1, 1);
  for (const o of G.list) {
    if (!o.got && Math.hypot(o.x - p.x, o.z - p.z) < reach && Math.abs(o.y - p.y) < 5) {
      o.got = true; G.log.got.push(o.i);
      const lvl = mode.env.level, left = G.list.filter(x => !x.got).length;
      G.streak = t - (G.last ?? -9) < 1.6 ? G.streak + 1 : 0; G.last = t;
      g.audio.tone(720 * 1.122 ** Math.min(G.streak, 8), .12, 'sine', .1, 1.1);
      g.addCredits(4 + lvl); g.addXP(2 + Math.floor(lvl / 2), null);
      if (!left) {
        const cr = 120 + lvl * 45, n = g.addCargo('crystal', 2);
        g.addCredits(cr, 'starglass'); g.addXP(40 + lvl * 10, null); g.orderProgress('glass');
        g.ui.toast(`All ${G.list.length} starglass found · +${cr} cr${n ? ` · +${n} Void Crystals` : ''}`, '#ffd98a', { milestone: true });
      } else if (left % 6 === 0) g.ui.toast(`Starglass · ${left} left on this world`, '#ffd98a');
    }
    G.m.makeRotationY(t * 1.8 + o.i); if (o.got) G.m.scale(_v.set(0, 0, 0)); else G.m.scale(_v.set(1, 1.5, 1));
    G.m.setPosition(o.x, o.y + Math.sin(t * 2 + o.i) * .16, o.z); G.mesh.setMatrixAt(o.i, G.m);
  }
  G.mesh.instanceMatrix.needsUpdate = true;
}

// ---------------- HUD ----------------
export function rideHud(mode) {
  const s = mode.skimmer, R = mode.run;
  if (!mode.riding) return null;
  const key = mode.game.touch?.active ? 'USE' : mode.game.input.padActive ? 'B' : 'E', bar = '▮'.repeat(Math.round(s.fuel * 6)).padEnd(6, '▯');
  return `${R?.at >= 0 ? `Gate ${R.at + 1}/${R.gates.length} · ${R.t.toFixed(1)} s · ` : ''}${Math.round(s.speed * 3.6)} km/h · Boost ${bar} · ${key} step off`;
}
// Points for the marker and radar code: [name, pos, colour, height].
export function rideMarks(mode) {
  const out = [], s = mode.skimmer, R = mode.run, p = mode.me.pos;
  if (!s) return out;
  if (!mode.riding && s.pos.distanceTo(p) > 9 && s.pos.distanceTo(p) < 400) out.push(['⌁ Skimmer', s.pos, '#7fe6ff', 1.6]);
  if (R) { const gate = R.gates[Math.max(0, R.at)], d = gate.position.distanceTo(p); if (R.at >= 0 || (d < 260 && mode.riding) || d < 70) out.push([R.at >= 0 ? `◠ Gate ${R.at + 1}` : '◠ Dust run', gate.position, '#7dffb0', 5]); }
  return out;
}
export function glassBlips(mode) { return (mode.glass?.list || []).filter(o => !o.got); }
