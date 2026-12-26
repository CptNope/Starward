// Precursor temples: about half of all worlds have one. Three sealed halls, each a different kind of
// puzzle, and a vault of stars at the end. Nothing in here fights you. The temple shifts every two hours.
import * as THREE from 'three';
import { RNG, hashInts, clamp } from './rng.js';
import { planTemple, trace, press, help, solved, footing, holds, pillarAt, dialAt, HALF, DOOR_H, CELL, N, COLS, ROWS, TILE, DIALS, TABLETS } from './temple-plan.js';
import { litMat, glowSprite, bake, mat, fuse } from './models.js';
import { genItem } from './gen/items.js';
import { record } from './career.js';
import { Q } from './quality.js';

const PERIOD = 7200, CYAN = 0x7ff3ff, GOLD = 0xffcf6a, NOTE = [262, 330, 392, 523], TINT = [0x6fd8ff, 0xffc95a, 0xff7fb0, 0x9dff8a], NAME = ['wave', 'sun', 'star', 'leaf'];
export const templeKey = (sys, planet) => sys.id + '/' + planet.id;
export function templeLog(P, key) {
  const now = Math.floor((P.time || 0) / PERIOD), all = P.temples ??= {};
  for (const k of Object.keys(all)) if (all[k].epoch !== now) delete all[k];
  return all[key] ??= { epoch: now, used: [], open: 0, help: 0 };
}
const lit = (color, ei = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(ei), toneMapped: false });

// ---------------- The way in ----------------
export function buildGate(scene, p, height, biome, boxes) {
  const g = new THREE.Group(), r = new RNG(p.seed), y = Math.max(height(p.x, p.z), height(p.x + 4, p.z), height(p.x - 4, p.z), height(p.x, p.z + 4), height(p.x, p.z - 4)), turn = r.int(0, 3); g.position.set(p.x, y, p.z); g.rotation.y = turn * Math.PI / 2;
  const tone = new THREE.Color(biome.ground[1]).lerp(new THREE.Color(0x77747f), .62), stone = mat(tone.getHex(), { rough: .95, metal: 0 }), dark = mat(tone.clone().multiplyScalar(.62).getHex(), { rough: 1, metal: 0 }), shine = mat(CYAN, { emissive: CYAN, ei: 1.5 }), gold = mat(0xb98a3c, { rough: .4, metal: .7 });
  const box = (m, x, yy, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); g.add(o); return o; };
  for (let i = 0; i < 3; i++) box(i % 2 ? dark : stone, 0, -2 - i * .02, -2.55 - i * .12, 9.6 - i * .9, 4.1 + i * .22, 4.1 - i * .5);
  for (const k of [-1, 1]) { box(stone, k * 2.9, 3, -1.8, 1.7, 6, 2.2); box(dark, k * 2.9, 6.3, -1.8, 2.1, .7, 2.6); box(gold, k * 2.9, 5.7, -.66, 1.74, .16, .1); for (let i = 0; i < 5; i++) box(shine, k * 2.9 + r.range(-.35, .35), 1 + i * .9, -.68, r.range(.3, .8), .1, .06); }
  box(stone, 0, 5.4, -1.8, 4.6, 1.5, 2); box(dark, 0, 2.4, -2.7, 4.4, 5, .6); const eye = new THREE.Mesh(new THREE.TorusGeometry(.52, .1, 8, 22), shine); eye.position.set(0, 5.4, -.76); g.add(eye);
  for (let i = 0; i < 7; i++) { const a = r.range(0, 6.28), d = r.range(5, 7.5), h = r.range(.5, 1.8), x = Math.cos(a) * d, z = Math.sin(a) * d - 1.5; if (z > 1 && Math.abs(x) < 3) continue; const o = box(stone, x, h / 2 - .3, z, r.range(.7, 1.3), h, r.range(.7, 1.3)); o.rotation.set(r.range(-.3, .3), r.range(0, 3), r.range(-.3, .3)); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.6), lit(0x0c2a34)); door.position.set(0, 2.35, -1.5); g.add(door);
  fuse(g);
  if (typeof document !== 'undefined') { const l = glowSprite(CYAN, 7, .35); l.position.set(0, 2.6, -1.2); g.add(l); }
  scene.add(g);
  const s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y), at = (x, z) => ({ x: p.x + x * c + z * s, z: p.z - x * s + z * c }), solid = (x, z, w, d, h) => { const o = at(x, z), [a, b] = turn % 2 ? [d, w] : [w, d]; boxes.push({ minX: o.x - a / 2, maxX: o.x + a / 2, minZ: o.z - b / 2, maxZ: o.z + b / 2, top: y + h }); };
  solid(0, -2.5, 9.4, 3.4, 6.4);
  const f = at(0, .9); p.mesh = g; p.pos = new THREE.Vector3(f.x, y + 1, f.z);
}

// ---------------- The place ----------------
export function makeTempleEnv(game, ground) {
  const { sys, planet, biome } = ground.env, P = game.player, log = templeLog(P, templeKey(sys, planet)), plan = planTemple(hashInts(planet.seed, 7742), log.epoch), level = ground.env.level; plan.open = log.open;
  const env = {
    type: 'temple', temple: true, solo: true, sys, planet, biome, level, gravity: 1, hazard: 0, bound: 1e4, boxes: [], zones: [], naturalCover: [], sites: [], towns: null, title: `The temple of ${planet.name} · Three halls, and something at the end`, plan, log, actors: [], crates: [], deposits: [], pois: [],
    height: () => 0, collide: plan.collide, blocksShot: plan.blocksShot, surface: { dry: () => true, mainland: () => true }, sheltered: () => false,
    objective: () => goal(env, game.mode), onExit: mode => game.leaveTemple(mode),
    build(scene, mode) {
      const v = plan.vault, r = new RNG(hashInts(planet.seed, 7743)); for (const k of [-1, 1]) env.crates.push({ pos: new THREE.Vector3(k * 9, 0, v.cz - 8), locked: r.chance(.4) ? r.int(1, 3) : 0, level: level + 1 });
      env.update = buildTemple(scene, env, game, new RNG(hashInts(planet.seed, 7744)));
      return { pos: new THREE.Vector3(0, 0, 1), yaw: 0, exit: { pos: new THREE.Vector3(0, 0, 5.2), r: 2.4, label: 'Step back outside' } };
    },
  };
  return env;
}
const current = env => env.plan.halls[env.plan.open];
export function goal(env, mode) {
  const o = current(env); if (!o) return env.log.vault ? 'The star vault is open' : 'Read the tablet in the star vault';
  if (mode?.me && mode.me.pos.z > o.z1 + 2) return `Hall ${env.plan.open + 1} of 3 · go in`;
  const p = o.puzzle;
  if (o.kind === 'light') return 'Turn the mirrors · bring the light to the crystal';
  if (o.kind === 'steps') return 'Watch which stones light up, then cross on those';
  if (o.kind === 'dials') return `Point every needle up · each stone turns its neighbours · ${p.at.filter(a => !a).length}/${DIALS}`;
  return env.echo?.play >= 0 ? 'Listen…' : p.fresh ? `Your turn · ${p.at}/${p.round}` : 'Touch the listening stone';
}

// ---------------- Building it ----------------
function buildTemple(scene, env, game, r) {
  const { plan, biome, log } = env, tone = new THREE.Color(biome.ground[1]).lerp(new THREE.Color(0x7f7a86), .35), hsl = tone.getHSL({}); tone.setHSL(hsl.h, clamp(hsl.s, .1, .34), .225);
  scene.background = new THREE.Color(0x04070c); scene.fog = new THREE.FogExp2(0x060b12, .016);
  scene.add(new THREE.HemisphereLight(0x9cc4de, 0x5a4636, .5)); const lamp = new THREE.PointLight(0xffe2ba, 7, 18, 1.3), roomLights = []; scene.add(lamp);
  for (let i = 0; i < Math.min(3, Q.lights); i++) { const l = new THREE.PointLight(i ? 0xffc27a : 0x9fe8ff, i ? 20 : 17, 34, 1.25); scene.add(l); roomLights.push(l); }
  const shell = new THREE.Group(); scene.add(shell);
  const stone = [0, 1, 2].map(i => mat(tone.clone().multiplyScalar([1, .82, 1.14][i]).getHex(), { rough: .95, metal: 0 })), dark = mat(tone.clone().multiplyScalar(.42).getHex(), { rough: 1, metal: 0 }), gold = mat(0xb98a3c, { rough: .4, metal: .7 }), shine = mat(CYAN, { emissive: CYAN, ei: 1.3 }), amber = mat(GOLD, { emissive: 0xffa040, ei: 1.2 });
  const box = (m, x, y, z, w, h, d, to = shell) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); to.add(o); return o; };
  const cyl = (m, x, y, z, a, b, h, n = 8, to = shell) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m); o.position.set(x, y, z); to.add(o); return o; };
  // Walls in courses of cut stone, so the light has something to catch on.
  const wall = (x, z, w, d, y0, y1) => { const long = w > d, L = long ? w : d; for (let y = y0, row = 0; y < y1 - .01; y += 1.9, row++) { const h = Math.min(1.9, y1 - y); let at = -L / 2; while (at < L / 2 - .01) { const n = Math.min(L / 2 - at, at === -L / 2 && row % 2 ? 1.7 : 3.4), c = at + n / 2, pop = r.range(0, .09); box(r.pick(stone), x + (long ? c : 0), y + h / 2, z + (long ? 0 : c), long ? n - .05 : w + pop, h - .05, long ? d + pop : n - .05); at += n; } } box(dark, x, (y0 + y1) / 2, z, w - .06 * (long ? 0 : 1), y1 - y0, d - .06 * (long ? 1 : 0)); };
  const glyphs = (x, y, z, along, n, m = shine) => { for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * .62, k = r.int(0, 3), s = (a, b, w, h) => along === 'x' ? box(m, x + u + a, y + b, z, w, h, .05) : box(m, x, y + b, z + u + a, .05, h, w); if (k < 3) s(-.14, 0, .07, .42); if (k !== 1) s(.12, .1, .07, .24); if (k) s(0, .2 - k * .1, .32, .07); if (k === 3) s(0, -.2, .32, .07); } };
  for (const o of plan.rects) {
    const L = o.z1 - o.z0, cz = (o.z0 + o.z1) / 2;
    if (o.passage) { const z0 = o.z0 + 3.5, z1 = o.z1 - 3.5, l = z1 - z0, c = (z0 + z1) / 2; box(stone[1], 0, -.15, c, HALF * 2 + .6, .3, l + 1.2); box(dark, 0, o.h + .3, c, HALF * 2 + 2, .6, l); for (const k of [-1, 1]) { wall(k * (HALF + .5), c, 1, l, 0, o.h); box(shine, k * (HALF - .28), .02, c, .08, .05, l); } continue; }
    const porch = !o.kind, back = !porch && o.kind === 'vault';
    if (o.kind !== 'steps') { for (let a = -o.x; a < o.x - .1; a += 4) for (let b = o.z0; b < o.z1 - .1; b += 4) box(r.pick(stone), Math.min(a + 2, o.x), -.15 - r.next() * .015, Math.min(b + 2, o.z1), 3.95, .3, 3.95); box(dark, 0, -.4, cz, o.x * 2, .3, L); }
    if (!back) { box(dark, 0, o.h + .3, cz, o.x * 2 + 2, .6, L + 2); for (let b = o.z0 + 3; b < o.z1 - 1; b += 6) box(stone[1], 0, o.h - .25, b, o.x * 2, .5, .8); }
    for (const k of [-1, 1]) {
      wall(k * (o.x + .5), cz, 1, L, o.kind === 'steps' ? -5 : 0, o.h);
      for (let b = o.z0 + 3; b < o.z1 - 1; b += 6) { box(stone[2], k * (o.x - .2), o.h / 2, b, .55, o.h, 1.1); box(gold, k * (o.x - .22), o.h - 1.1, b, .62, .14, 1.16); box(shine, k * (o.x - .49), 1.7, b, .04, 1.9, .1); }
      glyphs(k * (o.x - .06), o.h * .72, cz, 'z', porch ? 5 : 11, back ? amber : shine);
      const side = (o.x - HALF) / 2 + HALF; for (const [z, has] of [[o.z1 + .5, true], [o.z0 - .5, true]]) if (has) wall(k * side, z, o.x - HALF, 1, 0, o.h);
    }
    for (const z of [o.z1 + .5, o.z0 - .5]) {
      const closed = (porch && z > 0) || (back && z < cz); if (closed) wall(0, z, HALF * 2, 1, 0, DOOR_H);
      wall(0, z, HALF * 2, 1, DOOR_H, o.h); const f = z < cz ? 1 : -1; for (const k of [-1, 1]) box(gold, k * (HALF + .16), DOOR_H / 2, z + f * .5, .3, DOOR_H, .16); box(gold, 0, DOOR_H + .14, z + f * .5, HALF * 2 + .9, .28, .18); if (!closed) glyphs(0, DOOR_H + 1, z + f * .54, 'x', 5, z < cz ? amber : shine);
    }
  }
  // Daylight at the way out.
  const sky = lit(biome.sky, 1.2), out = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.2), sky); out.position.set(0, 2.1, 6.9); out.rotation.y = Math.PI; scene.add(out);

  const doors = plan.halls.map((o, i) => { const g = new THREE.Group(); g.position.set(0, 0, o.door); const slab = box(stone[2], 0, DOOR_H / 2, 0, HALF * 2, DOOR_H, .6, g); slab.scale.x = 1.02; const eye = new THREE.Mesh(new THREE.TorusGeometry(.8, .09, 8, 28), lit(CYAN, .5)); eye.position.set(0, 2.3, .34); g.add(eye); for (let k = 0; k < 3; k++) { const b = box(k <= i ? amber : dark, (k - 1) * .5, 3.75, .32, .26, .26, .06, g); b.rotation.z = Math.PI / 4; } g.position.y = i < plan.open ? -DOOR_H - .2 : 0; scene.add(g); return { g, eye }; });
  const parts = plan.halls.map(o => HALLS[o.kind](scene, env, o, { box, cyl, shell, stone, dark, gold, shine, amber, r }));
  const vault = starVault(scene, env, game, { box, cyl, gold, amber, dark, stone, shell });
  bake(shell);
  const n = Math.round(160 * Math.max(.4, Q.fx)), dust = new Float32Array(n * 3); for (let i = 0; i < n; i++) dust.set([(Math.random() - .5) * 20, Math.random() * 6, 6 - Math.random() * (6 - plan.vault.z0)], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dust, 3)); const motes = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe2b0, size: .07, map: dot(), transparent: true, opacity: .55, depthWrite: false })); scene.add(motes);
  env.parts = parts; env.doors = doors; env.vaultArt = vault;
  return (dt, mode) => {
    const m = mode.me.pos, t = mode.time; lamp.position.set(m.x + Math.sin(mode.yaw) * 2, 3.6, m.z + Math.cos(mode.yaw) * 2); motes.position.y = Math.sin(t * .2) * .3;
    const here = m.z < plan.vault.z1 + 3 ? plan.vault : plan.halls[Math.max(0, plan.hallAt(m.z))], porch = m.z > plan.halls[0].z1 + 1; roomLights.forEach((l, i) => { l.intensity = (i ? 20 : 17) * (porch ? .3 : here === plan.vault ? .7 : 1); l.position.set(i ? (i * 2 - 3) * (porch ? 3 : here.x * .6) : 0, porch ? 5 : here.h - 1.6, porch ? 0 : here.cz + (i ? (i * 2 - 3) * 6 : 0)); });
    doors.forEach((d, i) => { const want = i < plan.open ? -DOOR_H - .2 : 0; d.g.position.y += Math.max(-dt * 2.6, Math.min(dt * 2.6, want - d.g.position.y)); d.eye.rotation.z += dt * (i < plan.open ? 0 : .5); });
    plan.halls.forEach((o, i) => parts[i].update(dt, mode, i === plan.open, i < plan.open)); vault.update(dt, mode);
    const o = current(env); if (o && solved(o.puzzle) && !parts[plan.open].busy?.()) opened(mode, o);
  };
}
function opened(mode, o) {
  const g = mode.game, env = mode.env, lvl = env.level; env.plan.open = env.log.open = env.plan.open + 1;
  g.addCredits(45 + lvl * 18, 'hall opened'); g.addXP(28 + lvl * 7, null); [0, 1, 2, 3].forEach(i => setTimeout(() => g.audio.tone(NOTE[i] * 2, .5, 'triangle', .1), i * 110)); g.audio.voice?.(70, 45, 1.8, .16);
  g.ui.toast(env.plan.open < 3 ? `Hall ${env.plan.open} of 3 open · the door sinks into the floor` : 'The last door is open · the star vault', '#ffd98a', { milestone: true }); g.save(false);
}

const HALLS = {
  // Mirrors on turning stands, one beam, one crystal.
  light(scene, env, o, K) {
    const p = o.puzzle, at = ([i, j]) => new THREE.Vector3((i - 2) * CELL, 1.55, o.cz + (j - 2) * CELL), edge = ([i, j]) => { const v = at([i, j]); if (i < 0) v.x = -o.x + .3; if (i >= N) v.x = o.x - .3; if (j < 0) v.z = o.z0 + .3; if (j >= N) v.z = o.z1 - .3; return v; };
    const glass = litMat({ color: 0xe8fbff, emissive: 0x4ab8d8, emissiveIntensity: .35, metalness: .9, roughness: .12 }), stands = p.mirrors.map((m, i) => { const v = at(m), g = new THREE.Group(); g.position.set(v.x, 0, v.z); K.cyl(K.stone[1], v.x, .35, v.z, .55, .72, .7, 8); K.cyl(K.gold, v.x, .74, v.z, .5, .5, .08, 12); const f = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, .1), glass); f.position.y = 1.6; g.add(f); for (const k of [-1, 1]) K.box(K.gold, k * .92, 1.55, 0, .13, 1.75, .18, g); K.box(K.gold, 0, 2.42, 0, 1.96, .13, .18, g); K.box(K.gold, 0, .82, 0, 1.96, .13, .18, g); g.rotation.y = angle(p.state[i]); fuse(g); scene.add(g); return g; });
    function angle(s) { return s ? -Math.PI / 4 : Math.PI / 4; }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) K.box(K.dark, (i - 2) * CELL, .012, o.cz + (j - 2) * CELL, 1.9, .02, 1.9);
    const from = edge([-1, p.row]), to = edge(p.goal), side = p.goal[0] < 0 || p.goal[0] >= N; K.box(K.gold, from.x - .1, 1.55, from.z, .5, 1.3, 1.3); const eye = new THREE.Mesh(new THREE.SphereGeometry(.36, 14, 10), lit(0xfff0b8, 1.6)); eye.position.copy(from); scene.add(eye);
    K.box(K.gold, to.x, .5, to.z, 1.3, 1, 1.3); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.62, 0), litMat({ color: CYAN, emissive: CYAN, emissiveIntensity: .25, roughness: .2 })); gem.position.copy(to); gem.scale.y = 1.5; if (side) gem.position.x -= Math.sign(to.x) * .3; scene.add(gem); const halo = glowSprite(CYAN, 3, 0); halo.position.copy(gem.position); scene.add(halo);
    const ray = new THREE.CylinderGeometry(.045, .045, 1, 6, 1, true), core = lit(0xfff2c0, 1.7), rays = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(ray, core); m.visible = false; scene.add(m); return m; }), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(); let still = 1;
    const draw = () => { const T = trace(p), pts = T.pts.map((q, i) => i === 0 || i === T.pts.length - 1 ? edge(q) : at(q)); rays.forEach((m, i) => { m.visible = i < pts.length - 1; if (!m.visible) return; d.copy(pts[i + 1]).sub(pts[i]); const L = d.length() || .01; m.position.copy(pts[i]).addScaledVector(d, .5); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(up, d.divideScalar(L)); }); return T.hit; };
    let hit = draw();
    return { parts: p.mirrors.map((m, i) => ({ i, pos: at(m), label: 'Turn the mirror' })), use(i, mode) { still = 0; mode.game.audio.tone(180, .25, 'triangle', .09, 1.3); }, busy: () => still < .7,
      update(dt, mode, on, done) { if (!on && !done) { gem.rotation.y += dt * .3; return; } if (still < 1) { still += dt * 2; stands.forEach((g, i) => { g.rotation.y += (angle(p.state[i]) - g.rotation.y) * Math.min(1, dt * 12); }); if (still > .6) hit = draw(); else rays.forEach((m, i) => { if (i > 0) m.visible = false; }); } const k = hit || done ? 1 : 0; gem.material.emissiveIntensity += ((k ? 2 : .25) - gem.material.emissiveIntensity) * Math.min(1, dt * 5); halo.material.opacity = Math.min(.45, gem.material.emissiveIntensity * .22); gem.rotation.y += dt * (k ? 1.6 : .3); } };
  },
  // Four pillars that sing. Each has its own colour, height and carved sign as well as its own note.
  echo(scene, env, o, K) {
    const p = o.puzzle, E = env.echo = { play: -1, t: 0 }, lamps = [0, 1, 2, 3].map(i => { const { x, z } = pillarAt(o, i); K.cyl(K.stone[i % 3], x, 1.7, z, .55, .7, 3.4, 8); K.cyl(K.gold, x, 3.1, z, .62, .62, .16, 12); const m = litMat({ color: TINT[i], emissive: TINT[i], emissiveIntensity: .25, roughness: .35 }), g = new THREE.Group(); g.position.set(x, 4.1, z); const add = (geo, a = 0, b = 0, c = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(a, b, c); q.rotation.z = rz; g.add(q); };
      if (i === 0) for (let k = -1; k < 2; k++) add(new THREE.TorusGeometry(.4, .09, 6, 14, Math.PI), k * .42, k % 2 ? 0 : .1, 0, k % 2 ? Math.PI : 0); if (i === 1) { add(new THREE.SphereGeometry(.42, 14, 10)); for (let k = 0; k < 8; k++) add(new THREE.BoxGeometry(.3, .09, .09), Math.cos(k * .785) * .72, Math.sin(k * .785) * .72, 0, k * .785); }
      if (i === 2) { add(new THREE.OctahedronGeometry(.5, 0)); add(new THREE.OctahedronGeometry(.5, 0), 0, 0, 0, .785); } if (i === 3) { add(new THREE.ConeGeometry(.36, .7, 6), 0, .3); add(new THREE.ConeGeometry(.36, .5, 6), 0, -.3, 0, Math.PI); }
      fuse(g); scene.add(g); const halo = glowSprite(TINT[i], 4.5, 0); halo.position.set(x, 4.1, z); scene.add(halo); K.box(K.dark, x, .015, z, 2.6, .02, 2.6); return { m, g, halo, on: 0 }; });
    const sz = o.cz + 5; K.cyl(K.stone[2], 0, .5, sz, .42, .55, 1, 8); const ear = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 8, 20), lit(CYAN, 1.2)); ear.rotation.x = Math.PI / 2; ear.position.set(0, 1.12, sz); scene.add(ear);
    const sing = (i, mode, vol = .16) => { lamps[i].on = 1; mode.game.audio.tone(NOTE[i], .55, 'triangle', vol); mode.game.audio.tone(NOTE[i] * 2, .4, 'sine', vol * .4); };
    E.start = () => { E.play = 0; E.t = .5; p.at = 0; p.fresh = true; };
    return { parts: [...lamps.map((_, i) => ({ i, pos: new THREE.Vector3(pillarAt(o, i).x, 1, pillarAt(o, i).z), label: `Touch the ${NAME[i]} pillar`, off: () => E.play >= 0 || !p.fresh })), { i: 'ear', pos: new THREE.Vector3(0, 1, sz), label: 'Listen to the pillars', off: () => E.play >= 0 }],
      use(i, mode, said) { if (i === 'ear') return E.start(); sing(i, mode); const g = mode.game; if (said === 'wrong') { g.audio.tone(110, .5, 'sawtooth', .07, .7); g.ui.toast('Not that one. Listen again', '#ffb05a'); E.start(); E.t = 1.2; } if (said === 'round') { g.ui.toast(`Good. One more this time`, '#9fe8b0'); E.start(); E.t = 1.3; } }, busy: () => lamps.some(l => l.on > .3),
      update(dt, mode, on, done) { ear.position.y = 1.12 + Math.sin(mode.time * 2) * .05; if (on && E.play >= 0 && (E.t -= dt) <= 0) { if (E.play >= p.round) E.play = -1; else { sing(p.seq[E.play++], mode); E.t = E.play >= p.round ? .7 : .72; } } for (const l of lamps) { l.on = Math.max(done ? .45 : 0, l.on - dt * 1.7); l.m.emissiveIntensity = .22 + l.on * 2.2; l.halo.material.opacity = l.on * .8; l.g.scale.setScalar(1 + l.on * .22); l.g.rotation.y = Math.sin(mode.time * .5) * .15; } } };
  },
  // A floor over nothing. The safe stones light up one after another while you stand at the edge.
  steps(scene, env, o, K) {
    const p = o.puzzle, tiles = [], half = ROWS * TILE / 2; K.box(K.dark, 0, -5.2, o.cz, o.x * 2, .3, 24); for (const [a, b] of [[o.cz + half, o.z1], [o.z0, o.cz - half]]) { K.box(K.stone[0], 0, -.25, (a + b) / 2, o.x * 2, .5, b - a); K.box(K.shine, 0, .01, a === o.z0 ? b - .1 : a + .1, o.x * 2, .03, .08); }
    for (let i = 0; i < 10; i++) K.box(i % 3 ? K.stone[1] : K.shine, (i % 5 - 2) * 3.1, -4.6 + (i % 3) * .3, o.cz + (i < 5 ? -4 : 4), 1.1, 1, 1.1);
    const geo = new THREE.BoxGeometry(TILE - .14, .34, TILE - .14), rim = new THREE.BoxGeometry(TILE - .7, .02, TILE - .7);
    for (let row = 0; row < ROWS; row++) for (let c = 0; c < COLS; c++) { const g = new THREE.Group(), x = (c + .5 - COLS / 2) * TILE, z = o.cz + (ROWS / 2 - row - .5) * TILE; g.position.set(x, 0, z); const s = new THREE.Mesh(geo, K.stone[(c + row * 2) % 3]); s.position.y = -.17; g.add(s); const m = new THREE.MeshBasicMaterial({ color: 0x142a33, toneMapped: false }), q = new THREE.Mesh(rim, m); q.position.y = .012; g.add(q); scene.add(g); tiles.push({ g, m, c, row, glow: 0, order: p.path.findIndex(a => a[0] === c && a[1] === row), sink: 0 }); }
    const base = new THREE.Color(0x142a33), good = new THREE.Color(0x3fb4c8).multiplyScalar(.62), bad = new THREE.Color(0xd8452a); let show = 0, wait = 0, hold = 0;
    const S = { parts: [], reveal(sec) { hold = sec; show = .001; wait = 0; }, use() {}, get showing() { return show > 0; },
      update(dt, mode, on, done) {
        const me = mode.me, z = me.pos.z - o.cz, near = on && z > half && z < 13.5;
        if (near && !show && (wait -= dt) <= 0) show = .001; if (!near && !hold) wait = Math.min(wait, .3);
        if (show) { show += dt; if (show > p.path.length * .2 + 1.3 + hold) { show = 0; hold = 0; wait = 3.2; } }
        for (const t of tiles) { const lit = done ? (t.order >= 0 ? .5 : 0) : show && t.order >= 0 && show > t.order * .2 ? 1 : 0; t.glow += (lit - t.glow) * Math.min(1, dt * 7); if (t.sink > 0) { t.sink -= dt; t.m.color.copy(bad); t.g.position.y = -Math.min(1, (1.4 - t.sink) * 3) * 3.4 * Math.min(1, t.sink * 2); } else { t.g.position.y = 0; t.m.color.copy(base).lerp(good, t.glow); } }
        if (!on || !me.alive || !me.onGround || z > half || Math.abs(me.pos.x) > o.x) return; const f = footing(p, me.pos.x, z);
        if (f === 'far') { p.done = true; return; } if (f !== 'gone') { const c = Math.floor(me.pos.x / TILE + COLS / 2), row = Math.floor(ROWS / 2 - z / TILE), t = tiles.find(t => t.c === c && t.row === row); if (t && t.order >= 0 && S.last !== t) { S.last = t; t.glow = 1; mode.game.audio.tone(330 + t.row * 55, .16, 'sine', .07); } return; }
        const t = tiles.find(t => t.c === Math.floor(me.pos.x / TILE + COLS / 2) && t.row === Math.floor(ROWS / 2 - z / TILE)); if (t) t.sink = 1.4; S.falls = (S.falls || 0) + 1; me.pos.set(0, 0, o.cz + half + 1.3); me.velY = 0; mode.yaw = 0; show = 0; wait = .5; mode.game.fadeSeat?.(); mode.game.audio.voice?.(300, 60, .7, .16, 'noise'); mode.game.ui.toast('That stone wasn’t real. The temple sets you back at the edge', '#ffb05a');
      } }; return S;
  },
  // Five needles in a row.
  dials(scene, env, o, K) {
    const p = o.puzzle, needles = p.at.map((a, i) => { const { x, z } = dialAt(o, i); K.box(K.stone[i % 3], x, .55, z, 1.25, 1.1, 1.05); K.box(K.gold, x, 1.13, z, 1.35, .08, 1.15); const g = new THREE.Group(); g.position.set(x, 2.15, z + .1); const plate = new THREE.Mesh(new THREE.CylinderGeometry(.92, .92, .16, 28), K.stone[1]); plate.rotation.x = Math.PI / 2; g.add(plate); for (let k = 0; k < 4; k++) { const b = K.box(k ? K.gold : K.shine, Math.sin(k * Math.PI / 2) * .78, Math.cos(k * Math.PI / 2) * .78, .1, .12, .12, .06, g); b.rotation.z = .785; } fuse(g); const m = litMat({ color: GOLD, emissive: GOLD, emissiveIntensity: .3, roughness: .4 }), arm = new THREE.Group(), tip = new THREE.Mesh(new THREE.ConeGeometry(.16, .5, 4), m), rod = new THREE.Mesh(new THREE.BoxGeometry(.09, .62, .07), m); tip.position.y = .42; rod.position.y = -.05; arm.add(tip, rod); arm.position.z = .15; arm.rotation.z = -a * Math.PI / 2; g.add(arm); scene.add(g); if (i) K.box(K.shine, x - 2, .02, z, 2.6, .03, .1); return { arm, m, turn: a }; });
    let still = 1; const real = p.at.slice();
    return { parts: needles.map((_, i) => ({ i, pos: new THREE.Vector3(dialAt(o, i).x, 1, dialAt(o, i).z), label: 'Turn the stone' })), use(i, mode) { still = 0; mode.game.audio.tone(140 + i * 18, .3, 'triangle', .1, 1.2); }, busy: () => still < 1,
      update(dt, mode, on, done) { still = Math.min(1, still + dt * 1.8); needles.forEach((n, i) => { while (real[i] !== p.at[i]) { real[i] = (real[i] + 1) % 4; n.turn++; } n.arm.rotation.z += (-n.turn * Math.PI / 2 - n.arm.rotation.z) * Math.min(1, dt * 9); n.m.emissiveIntensity = !p.at[i] || done ? 1.7 : .3; n.m.emissive.setHex(!p.at[i] || done ? CYAN : GOLD); n.m.color.setHex(!p.at[i] || done ? CYAN : GOLD); }); } };
  },
};

// The end of it: your own galaxy, hung in the dark, and what somebody wrote about it.
function starVault(scene, env, game, K) {
  const o = env.plan.vault, U = game.U, P = game.player, xs = U.systems.map(s => s.x), ys = U.systems.map(s => s.y), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, k = 10.5 / Math.max(Math.max(...xs) - cx, Math.max(...ys) - cy), pos = [], col = [], c = new THREE.Color(), sky = new THREE.Group(); sky.position.set(0, 7.2, o.cz);
  for (const s of U.systems) { pos.push((s.x - cx) * k, Math.sin(s.id * 12.9) * .7, (s.y - cy) * k); c.set(s.owner === null ? 0x9fb4c8 : U.factions[s.owner].color).lerp(new THREE.Color(0xffffff), .35).multiplyScalar(P.discovered.includes(s.id) ? 2 : .9); col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sky.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .5, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, map: dot(), blending: THREE.AdditiveBlending })));
  const me = U.systems[P.systemId], here = new THREE.Mesh(new THREE.TorusGeometry(.36, .035, 6, 24), lit(GOLD, 1.6)); here.position.set((me.x - cx) * k, Math.sin(me.id * 12.9) * .7, (me.y - cy) * k); here.rotation.x = Math.PI / 2; sky.add(here); scene.add(sky);
  const n = 260, far = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i * 2.39996, u = i / n; far.set([Math.cos(a) * 11.6 * Math.sqrt(1 - u * u * .8), 6.5 + u * 6, o.cz + Math.sin(a) * 11.6 * Math.sqrt(1 - u * u * .8)], i * 3); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(far, 3)); scene.add(new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xa8c8f4, size: .2, map: dot(), transparent: true, opacity: .95, depthWrite: false })));
  K.box(K.dark, 0, o.h + .3, o.cz, o.x * 2 + 2, .6, 26); K.cyl(K.stone[2], 0, .3, o.cz, 2.1, 2.4, .02, 24); K.cyl(K.stone[1], 0, .5, o.cz, .8, 1.05, 1, 8); K.cyl(K.gold, 0, 1.03, o.cz, .92, .92, .1, 16);
  for (const [rad, m] of [[4, K.amber], [7.5, K.gold], [10.6, K.amber]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(rad, .05, 4, 48), m); t.rotation.x = Math.PI / 2; t.position.set(0, .02, o.cz); K.shell.add(t); }
  const slab = new THREE.Group(), face = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.15, .1), litMat({ color: 0x1c2a34, roughness: .3, metalness: .4 })); slab.add(face); for (let i = 0; i < 6; i++) for (const z of [-.06, .06]) K.box(K.amber, -.05 + (i % 2) * .08, .38 - i * .15, z, .44 - (i % 3) * .1, .045, .02, slab); fuse(slab); const halo = glowSprite(GOLD, 4, .5); slab.add(halo); slab.position.set(0, 2.1, o.cz); slab.visible = !env.log.vault; scene.add(slab);
  return { slab, sky, update(dt, mode) { sky.rotation.y += dt * .035; here.scale.setScalar(1 + Math.sin(mode.time * 3) * .18); slab.rotation.y += dt * .5; slab.position.y = 2.1 + Math.sin(mode.time * 1.1) * .08; } };
}
let _dot; function dot() { if (_dot) return _dot; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); _dot = new THREE.CanvasTexture(c); _dot.userData.keep = true; return _dot; }

// ---------------- Using things ----------------
export function templePrompt(mode) {
  const env = mode.env, p = mode.me.pos, plan = env.plan, v = plan.vault, o = current(env); if (!o) { if (Math.hypot(p.x, p.z - v.cz) > 3) return null; return env.log.vault ? { type: 'temple', act: 'home', label: 'Return to the way in' } : { type: 'temple', act: 'read', label: 'Take the tablet' }; }
  if (Math.abs(p.x) < 2.4 && p.z < o.door + 2.6) return { type: 'temple', act: 'help', label: 'Ask the temple for help' };
  if (solved(o.puzzle)) return null;
  let best = null, bd = 2.3; for (const q of env.parts[plan.open].parts) { if (q.off?.()) continue; const d = Math.hypot(q.pos.x - p.x, q.pos.z - p.z); if (d < bd) { bd = d; best = q; } }
  return best && { type: 'temple', act: 'use', i: best.i, label: best.label };
}
export function useTemple(mode, it) {
  const g = mode.game, env = mode.env, plan = env.plan, o = current(env), part = env.parts[plan.open];
  if (it.act === 'home') { mode.me.pos.set(0, 0, 2); mode.yaw = Math.PI; g.fadeSeat?.(); return; }
  if (it.act === 'read') return readTablet(mode);
  if (!o || solved(o.puzzle)) return;
  if (it.act === 'use') return part.use(it.i, mode, it.i === 'ear' ? null : press(o.puzzle, it.i));
  if (mode.helpAt > mode.time) return g.ui.toast('The temple is thinking', '#9fd8ff'); mode.helpAt = mode.time + 6; env.log.help++;
  const i = help(o.puzzle); if (o.kind === 'steps') part.reveal(9); else if (o.kind === 'echo') { if (!solved(o.puzzle)) env.echo.start(); } else part.use(i, mode);
  g.ui.toast({ light: 'A mirror turns by itself', echo: 'The pillars agree to skip a round', steps: 'The safe stones stay lit a while', dials: 'One of the stones turns by itself' }[o.kind], '#9fe8ff');
}
function readTablet(mode) {
  const g = mode.game, P = g.player, env = mode.env, lvl = env.level; if (env.log.vault) return; env.log.vault = true; env.vaultArt.slab.visible = false;
  const n = P.tablets || 0, page = TABLETS[n]; P.tablets = Math.min(TABLETS.length, n + 1);
  // Asking for help costs a little of the reward, never the tablet.
  g.addCredits(Math.round((260 + lvl * 105) * (1 - .08 * Math.min(5, env.log.help))), 'star vault'); g.addXP(100 + lvl * 26, 'Opened the star vault'); const item = genItem(mode.rng, { level: lvl + 2, luck: .45 }); if (!g.giveItem(item)) mode.addCrate({ pos: new THREE.Vector3(3, 0, env.plan.vault.cz + 2), items: [item], drop: true, level: lvl });
  if (mode.rng.chance(.6)) g.precursorClue('One of the stars overhead is brighter than it should be'); g.orderProgress('temple'); g.progress?.('xeno'); if (page) g.codexNote(record(P, 'tablets', page[0])); g.audio.level(); g.save(false);
  g.ui.dialog(page ? page[0] : 'A blank tablet', page ? `Precursor tablet ${n + 1} of ${TABLETS.length}` : 'You’ve read them all', `<p class="tablet">${page ? page[1] : 'Nothing is written here. Somebody left it for you to fill in.'}</p>`, [{ label: 'Look up at the stars', fn: () => g.ui.close() }]);
}
export function templeMarks(mode) {
  const env = mode.env; if (!env.temple) return []; const o = current(env), v = env.plan.vault; if (!o) return env.log.vault ? [] : [['❖ Tablet', new THREE.Vector3(0, 1.4, v.cz), '#ffd98a', 1.4]];
  return mode.me.pos.z > o.z1 + 1 ? [[`Hall ${env.plan.open + 1}`, new THREE.Vector3(0, 2, o.z1), '#7ff3ff', 0]] : [];
}
