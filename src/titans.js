// Titans: creatures the size of buildings that walk some worlds. Leave one alone and it leaves you
// alone. Study it, climb onto its back for amber, or shoot the glowing growths on its knees until it
// drops and shows its heart. A beaten titan falls asleep; it walks again two hours of play later.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RNG, clamp } from './rng.js';
import { DAMAGE_TYPES } from './data.js';
import { litMat, glowSprite } from './models.js';
import { genItem } from './gen/items.js';
import { record } from './career.js';
import { KINDS, TITAN_REST, titanFor, awake, coreHp, knotHp, planWalk } from './titan-plan.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export const STUDY = 48, CLIMB = 9, KNEEL = 13;
const LEGS = [[1, 1], [-1, -1], [-1, 1], [1, -1]], PHASE = [0, .06, .5, .56], SWING = .3;
const log = (P, key) => (P.titans ??= {})[key] ??= {};

// ---------------- Placing it ----------------
export function placeTitan(mode) {
  const env = mode.env, g = mode.game;
  if (mode.kind !== 'ground' || !env.pad || !env.planet) return;
  const spec = titanFor(g.U, env.sys, env.planet); if (!spec) return;
  const clear = [{ x: env.pad.x, z: env.pad.z, r: 62 }, ...env.towns.map(t => ({ x: t.center.x, z: t.center.z, r: 78 })), ...env.sites.map(s => ({ x: s.x, z: s.z, r: (s.r || 14) + 26 }))];
  if (env.camp) clear.push({ x: env.camp.x, z: env.camp.z, r: 38 });
  if (env.base) clear.push({ x: env.base.x, z: env.base.z, r: 30 });
  const pts = planWalk(spec.seed, { ok: (x, z) => env.surface.mainland(x, z), clear }); if (!pts) return;
  const K = KINDS[spec.kind], P = g.player, up = awake(P, spec), lvl = env.level;
  const T = mode.titan = { spec, K, pts, clear, seg: 0, state: up ? 'walk' : 'sleep', t: 0, phase: 0, yaw: 0, low: up ? 0 : 1, pos: new THREE.Vector3(pts[0].x, 0, pts[0].z), H: K.legs * spec.size, attackIn: 3, rocks: [], rings: [], sway: 0, study: 0, callIn: 14, shake: 0, away: 0 };
  // Start somewhere along the walk rather than always at the first corner.
  const r = new RNG(spec.seed + Math.floor((P.time || 0) / 97)); T.seg = r.int(0, pts.length - 1);
  { const a = pts[T.seg], b = pts[(T.seg + 1) % pts.length], u = r.range(.1, .9); T.pos.set(a.x + (b.x - a.x) * u, 0, a.z + (b.z - a.z) * u); T.yaw = Math.atan2(b.x - a.x, b.z - a.z); }
  T.pos.y = env.height(T.pos.x, T.pos.z);
  T.core = { max: coreHp(lvl), hp: coreHp(lvl), shield: 0, alive: up };
  model(mode, T); parts(mode, T);
  for (const L of T.legs) { home(T, L, L.foot); L.foot.y = env.height(L.foot.x, L.foot.z); L.from.copy(L.foot); L.to.copy(L.foot); }
  mode.scene.add(T.root); pose(mode, T, 0);
}

// ---------------- The model ----------------
// Fog that never quite swallows it, so it stays a shape on the horizon.
function hazy(m) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#ifdef USE_FOG\n gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, min( .74, smoothstep( fogNear, fogFar, vFogDepth ) ) );\n#endif'); };
  m.customProgramCacheKey = () => 'titan-haze'; return m;
}
const tint = (geo, color, r, vary = .1) => {
  const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color();
  for (let i = 0; i < n; i += 3) { k.copy(color).multiplyScalar(1 + r.range(-vary, vary)); for (let j = 0; j < 3; j++) c.set([k.r, k.g, k.b], (i + j) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); if (geo !== g) geo.dispose(); return g;
};
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(_a.set(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz)), _b.set(1, 1, 1)));
function model(mode, T) {
  const { spec, K, H } = T, s = spec.size, r = new RNG(spec.seed), G = mode.env.biome.ground, [bw, bh, bl] = K.body.map(v => v * s);
  // Hide that belongs to the world but stands clear of it.
  const base = new THREE.Color(G[1]), hsl = base.getHSL({}); base.setHSL((hsl.h + spec.hue + 1) % 1, Math.min(.42, hsl.s * .7 + .06), clamp(hsl.l * .8, .17, .42));
  const pale = base.clone().lerp(new THREE.Color(0xe9dfca), .42), dark = base.clone().multiplyScalar(.62), leaf = new THREE.Color(G[2]).lerp(new THREE.Color(0x4f9a4a), mode.env.biome.id === 'jungle' || mode.env.biome.id === 'ocean' ? .5 : .15), horn = new THREE.Color(0xd8cdb4);
  const glow = T.glow = new THREE.Color(r.pick([0xffa63d, 0x5ff0d8, 0xff6fa8, 0x8fc0ff])), hide = hazy(litMat({ vertexColors: true, flatShading: true, roughness: .95 }));
  const root = T.root = new THREE.Group(), mesh = list => new THREE.Mesh(mergeGeometries(list), hide);
  root.name = 'titan';
  // Body: a lumpy barrel, a paler belly, a ridge of plates and a small forest.
  const body = T.body = new THREE.Group(); root.add(body);
  const lump = (x, y, z, rx, ry, rz, c, d = 2) => { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + .07 * Math.sin(p.getX(i) * 5 + p.getZ(i) * 4 + spec.seed % 7) * Math.cos(p.getY(i) * 6); p.setXYZ(i, p.getX(i) * rx * n, p.getY(i) * ry * n, p.getZ(i) * rz * n); } return at(tint(g, c, r), x, y, z); };
  const back = (x, z) => bh * Math.sqrt(Math.max(.05, 1 - (x / bw) ** 2 - (z / bl) ** 2));
  const list = [lump(0, 0, 0, bw, bh, bl, base, 3), lump(0, -bh * .3, bl * .08, bw * .84, bh * .84, bl * .86, pale), lump(0, bh * .12, bl * .62, bw * .82, bh * .86, bl * .42, base), lump(0, bh * .05, -bl * .62, bw * .86, bh * .84, bl * .42, base)];
  if (K.shell) for (let i = 0; i < 26; i++) { const x = r.range(-.82, .82) * bw, z = r.range(-.86, .8) * bl; list.push(at(tint(new THREE.DodecahedronGeometry(r.range(1.1, 2.3) * s, 0), dark.clone().lerp(leaf, r.range(.1, .5)), r), x, back(x, z) - .4, z, r.next() * 3, r.next() * 3)); }
  else for (let i = 0; i < 9; i++) { const z = bl * (.72 - i * .19), h = (1.5 + 2.1 * Math.sin((i + 1) / 10 * Math.PI)) * s; if (Math.abs(z) < 4.6) continue; for (const x of [-.24, .24]) list.push(at(tint(new THREE.ConeGeometry(.85 * s, h * 1.7, 4), dark, r), x * bw, back(x * bw, z) + h * .45, z, -.28, r.next(), -x * 1.1)); }
  for (let i = 0; i < (K.shell ? 26 : 13); i++) {
    const x = r.range(.2, .76) * bw * (r.chance(.5) ? 1 : -1), z = r.range(-.72, .62) * bl, y = back(x, z), h = r.range(1.5, 3.4) * s * (K.shell ? 1.25 : .9);
    if (Math.hypot(x, z) < 6.5) continue;   // a clearing to stand in
    list.push(at(tint(new THREE.CylinderGeometry(.09 * s, .16 * s, h, 5), dark, r), x, y + h * .35, z));
    for (let k = 0; k < 2; k++) list.push(at(tint(new THREE.ConeGeometry((.95 - k * .3) * s, h * .55, 6), leaf.clone().multiplyScalar(r.range(.75, 1.15)), r), x, y + h * (.7 + k * .34), z));
  }
  // Knee-high tail, in one sweep.
  for (let i = 0; i < 7; i++) list.push(lump(0, -i * i * .13 * s, -bl * (.92 + i * .17), bw * (.42 - i * .052), bh * (.4 - i * .048), bl * .15, i % 2 ? base : dark, 1));
  body.add(mesh(list));
  // Neck and head, on a joint of their own.
  const neck = T.neck = new THREE.Group(), n = K.neck * s, steps = 7, rise = K.neck > 10 ? 1.15 : .5, nl = []; neck.position.set(0, bh * .22, bl * .82);
  let y = 0, z = 0; for (let i = 0; i <= steps; i++) { const u = i / steps, w = (1 - u * .52) * bw * (K.neck > 10 ? .3 : .42), a = rise * (1 - u * .75); nl.push(lump(0, y, z, w, w * 1.05, n / steps * .95, i % 2 ? base : base.clone().lerp(pale, .14), 1)); if (i && i < steps && !K.shell) nl.push(at(tint(new THREE.ConeGeometry(.36 * s, 1.5 * s, 4), dark, r), 0, y + w * 1.05, z, -.5)); if (i < steps) { y += Math.sin(a) * n / steps; z += Math.cos(a) * n / steps; } }
  neck.add(mesh(nl)); body.add(neck);
  const head = T.head = new THREE.Group(), hs = K.head * s, hl = []; head.position.set(0, y, z + hs * .6); neck.add(head);
  hl.push(lump(0, 0, 0, hs * .92, hs * .86, hs * 1.25, base), lump(0, -hs * .2, hs * 1.15, hs * .62, hs * .48, hs * .85, pale), lump(0, -hs * .66, hs * .75, hs * .5, hs * .2, hs * .95, dark, 1));
  const horns = r.int(1, 3); for (const x of [-1, 1]) for (let i = 0; i < horns; i++) hl.push(at(tint(new THREE.ConeGeometry(.26 * hs, (2.1 - i * .5) * hs, 6), horn, r, .05), x * hs * (.62 + i * .16), hs * (.95 - i * .35), -hs * (.15 + i * .3), -.55 - i * .2, 0, -x * (.45 + i * .4)));
  head.add(mesh(hl));
  T.eyes = new THREE.MeshBasicMaterial({ color: glow, toneMapped: false });
  for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(hs * .17, 8, 6), T.eyes); e.position.set(x * hs * .74, hs * .22, hs * .72); head.add(e); }
  // The heart under its chest, shut away until it kneels.
  T.coreMat = new THREE.MeshBasicMaterial({ color: glow, toneMapped: false }); T.heart = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 * s, 1), T.coreMat); T.heart.position.set(0, -bh * .62, bl * .74); body.add(T.heart);
  T.halo = glowSprite(glow, 11 * s, 0); T.halo.position.copy(T.heart.position); body.add(T.halo);
  // Amber on its back, in the clearing.
  T.seat = new THREE.Vector3(0, back(0, 0) - .25, 0); const amber = T.amber = new THREE.Group(), am = new THREE.MeshBasicMaterial({ color: 0xffb03a, toneMapped: false });
  for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(r.range(.22, .42), 0), am); o.scale.y = 1.8; o.position.set(r.range(-.55, .55), .35, r.range(-.55, .55)); o.rotation.set(r.range(-.4, .4), 0, r.range(-.4, .4)); amber.add(o); }
  amber.position.set(.2, T.seat.y + .1, 2); body.add(amber); amber.visible = ripe(mode, T);
  // Four legs of two bones, solved each frame.
  T.legs = LEGS.map(([x, z], i) => {
    const up = H * .6, thick = bw * .25, L = { x: x * bw * .66, z: z * bl * .56, side: x, front: z > 0, phase: PHASE[i], len: up, foot: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), knee: new THREE.Vector3(), swinging: false, hp: 0 };
    const bone = (a, b, c) => { const g = tint(new THREE.CylinderGeometry(b, a, up, 9, 3), c, r); g.translate(0, up / 2, 0); return mesh([g]); };
    L.upper = bone(thick * 1.35, thick * .82, base); L.lower = bone(thick * .82, thick * .66, dark);
    const f = [at(tint(new THREE.CylinderGeometry(thick * .8, thick * 1.18, H * .09, 10), dark, r), 0, H * .04, 0)]; for (const a of [-.62, 0, .62]) f.push(at(tint(new THREE.ConeGeometry(thick * .34, thick * .95, 6), horn, r, .05), Math.sin(a) * thick * 1.12, H * .02, Math.cos(a) * thick * 1.12, 1.35, a));
    L.pad = mesh(f); L.knotMat = new THREE.MeshBasicMaterial({ color: glow, toneMapped: false });
    const kg = [new THREE.IcosahedronGeometry(1.15 * s, 1)]; for (let k = 0; k < 5; k++) kg.push(new THREE.IcosahedronGeometry(r.range(.35, .6) * s, 0).translate(r.range(-1, 1) * s, r.range(-1, 1) * s, r.range(-.6, .9) * s)); L.knot = new THREE.Mesh(mergeGeometries(kg), L.knotMat);
    L.aura = glowSprite(glow, 5.5 * s, .5); root.add(L.upper, L.lower, L.pad, L.knot, L.aura); return L;
  });
}
const ripe = (mode, T) => { const t = mode.game.player.titans?.[T.spec.key]?.amber; return t === undefined || (mode.game.player.time || 0) - t >= TITAN_REST; };

// ---------------- Things you can hit ----------------
function parts(mode, T) {
  // Damage types matter less here than usual, so no starting weapon makes the fight drag.
  const lvl = mode.env.level, hull = d => clamp((DAMAGE_TYPES[d] || DAMAGE_TYPES.energy).hull, .9, 1.15), up = T.core.alive;
  for (const L of T.legs) {
    L.max = knotHp(lvl); L.hp = up ? L.max : 0; L.shield = 0; L.alive = up;
    L.part = { titan: true, weak: true, actor: L, team: 'n', get pos() { return _world(T, L.knee, L.at ??= new THREE.Vector3()); }, radius: 1.75 * T.spec.size, get alive() { return L.alive && T.low < .3 && T.state !== 'sleep'; }, hit: (dmg, d) => {
      L.hp -= dmg * hull(d); wake(mode, T); L.flash = 1;
      if (L.hp <= 0 && L.alive) { L.hp = 0; L.alive = false; breakKnot(mode, T, L); }
    } };
  }
  T.heartPart = { titan: true, weak: true, actor: T.core, team: 'n', pos: new THREE.Vector3(), radius: 2.5 * T.spec.size, get alive() { return T.core.alive && T.state === 'kneel' && T.low > .6; }, hit: (dmg, d) => wound(mode, T, dmg * hull(d)) };
  // The hide stops shots and shrugs off nearly all of it.
  const [bw, , bl] = T.K.body.map(v => v * T.spec.size);
  T.hides = [-.5, .1, .6].map(z => ({ titan: true, actor: T.core, team: 'n', pos: new THREE.Vector3(), z: z * bl, radius: bw * .8, get alive() { return T.core.alive; }, hit: (dmg, d) => {
    wake(mode, T); wound(mode, T, dmg * hull(d) * .04);
    if (!T.told) { T.told = true; mode.game.ui.toast('Its hide shrugs that off. Aim for the glowing knees', '#ffcf7a'); }
  } }));
  T.parts = [...T.legs.map(L => L.part), T.heartPart, ...T.hides];
}
const _world = (T, v, out) => out.copy(v).add(T.pos);
export const titanTargets = mode => mode.titan?.parts || [];
export const titanAims = mode => (mode.titan?.parts || []).filter(p => p.weak && p.alive);
export const angry = T => T.state === 'fight' || T.state === 'kneel';
function wake(mode, T) {
  if (T.state !== 'walk') return;
  T.state = 'fight'; T.t = 0; T.attackIn = 2.4; T.away = 0; for (const p of T.parts) p.team = 'h';
  if (mode.perch) hopOff(mode, true);
  call(mode, T, 1.6); mode.game.ui.toast(`${T.spec.name} turns on you! Break the glowing knees, then strike the heart`, '#ff8f6a', { milestone: true });
}
function calm(mode, T) {
  T.state = 'walk'; T.away = 0; T.core.hp = T.core.max; for (const p of T.parts) p.team = 'n'; for (const L of T.legs) { L.hp = L.max; L.alive = true; }
  clearAttacks(mode, T); mode.game.ui.toast(`${T.spec.name} loses interest and walks on`, '#9fe8b0');
}
function breakKnot(mode, T, L) {
  const p = L.part.pos; mode.proj.flash(p, T.glow.getHex(), 11, .5, 1, true); mode.proj.burst(p, UP, T.glow.getHex(), 26, 9, 12);
  T.core.hp = Math.max(1, T.core.hp - T.core.max * .03);
  const left = T.legs.filter(o => o.alive).length; T.stagger = 1.3; T.attackIn = Math.max(T.attackIn, 2.2); call(mode, T, 1.25); dropAttack(T);
  if (left) return mode.game.ui.toast(`Knee broken · ${left} to go`, '#ffd34d');
  T.state = 'kneel'; T.t = 0; clearAttacks(mode, T); mode.game.ui.toast('It’s down! Hit the heart under its chest', '#ffd34d', { milestone: true });
}
function wound(mode, T, dmg) {
  if (!T.core.alive) return;
  T.core.hp -= dmg; if (T.core.hp > 0) return;
  T.core.hp = 0; T.core.alive = false; fell(mode, T);
}
function fell(mode, T) {
  const g = mode.game, P = g.player, lvl = mode.env.level, r = mode.rng, first = log(P, T.spec.key).felled === undefined;
  T.state = 'sleep'; T.t = 0; clearAttacks(mode, T); for (const L of T.legs) L.alive = false;
  log(P, T.spec.key).felled = P.time || 0; studied(mode, T);
  call(mode, T, .7); const at = T.heartPart.pos.clone(); mode.proj.flash(at, T.glow.getHex(), 34, 1.1, 1, true); mode.proj.burst(at, UP, 0xffd98a, 40, 12, 9);
  g.addCredits(900 + lvl * 210, 'titan'); g.addXP(180 + lvl * 42, `Brought down ${T.spec.name}`); g.addCargo('bio', 6);
  g.giveItem(genItem(r, { level: lvl + 3, tier: r.chance(.3) ? 6 : 5 }));
  g.codexNote(record(P, 'titansdown', T.spec.name)); if (first) g.orderProgress('titan');
  g.ui.toast(`${T.spec.name} sinks down and sleeps. It will walk again in a couple of hours`, '#ffd34d', { milestone: true }); g.audio.level(); g.save(false);
}

// ---------------- On its back ----------------
export function titanPrompt(mode) {
  const T = mode.titan; if (!T) return null;
  if (mode.perch) return T.amber.visible ? { type: 'titan', label: 'Take the amber' } : { type: 'titan', label: 'Climb down' };
  if (angry(T) || mode.riding) return null;
  const p = mode.me.pos; return T.legs.some(L => Math.hypot(L.foot.x - p.x, L.foot.z - p.z) < 5 + T.spec.size) || Math.hypot(T.pos.x - p.x, T.pos.z - p.z) < CLIMB ? { type: 'titan', label: `Climb ${T.spec.name}` } : null;
}
export function useTitan(mode) {
  const T = mode.titan, g = mode.game, P = g.player, lvl = mode.env.level;
  if (!mode.perch) {
    mode.perch = T; T.up = 0; T.start = mode.me.pos.clone(); mode.me.velY = 0; studied(mode, T); mode.pitch = -.12;
    g.audio.voice(300, 700, .4, .07, 'noise'); return;
  }
  if (!T.amber.visible) return hopOff(mode);
  T.amber.visible = false; const first = log(P, T.spec.key).amber === undefined; log(P, T.spec.key).amber = P.time || 0;
  g.addCredits(240 + lvl * 60, 'titan amber'); g.addXP(45 + lvl * 12, null); const n = g.addCargo('crystal', 2);
  g.ui.toast(`Amber from ${T.spec.name}’s back${n ? ` · +${n} Void Crystals` : ''}. Enjoy the view`, '#ffcf6a', { milestone: true }); g.audio.voice(520, 1500, .5, .08, 'sine');
  if (first) g.orderProgress('titan'); g.save(false);
}
export function hopOff(mode, thrown) {
  const T = mode.perch, me = mode.me; if (!T) return; mode.perch = null;
  const s = Math.cos(T.yaw), c = -Math.sin(T.yaw), d = T.K.body[0] * T.spec.size + 3; me.pos.set(T.pos.x + s * d, 0, T.pos.z + c * d); mode.env.collide(me.pos, me.radius); me.pos.y = mode.env.height(me.pos.x, me.pos.z); me.velY = 0; me.onGround = true;
  if (thrown) mode.game.ui.toast('You slide off as it rears', '#ffb05a');
}
function studied(mode, T) {
  const g = mode.game, P = g.player, L = log(P, T.spec.key); if (L.seen) return; L.seen = true; const lvl = mode.env.level;
  g.addCredits(220 + lvl * 45, 'titan study'); g.addXP(40 + lvl * 12, null); g.codexNote(record(P, 'titans', T.spec.name)); g.orderProgress('titan'); g.progress?.('xeno');
  g.ui.toast(`◎ ${T.spec.name}, a ${T.K.label}. ${Math.round(T.H + T.K.body[1] * 2 * T.spec.size)} m tall and in no hurry`, '#9fe8b0', { milestone: true }); g.save(false);
}

// ---------------- Movement ----------------
const turn = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + clamp(d, -k, k); };
function home(T, L, out) { const s = Math.sin(T.yaw), c = Math.cos(T.yaw), x = L.x * 1.22, z = L.z * 1.1; return out.set(T.pos.x + x * c + z * s, 0, T.pos.z - x * s + z * c); }
const call = (mode, T, k) => { const d = T.pos.distanceTo(mode.me.pos), v = .2 * k / (1 + d * .012), au = mode.game.audio; au.voice(74 * k, 41, 1.9, v, 'sine'); au.voice(112 * k, 58, 1.5, v * .6, 'triangle', 0, .12); au.voice(260, 90, 1.2, v * .3, 'noise', 0, .05); };
function thud(mode, T, p, k = 1) {
  const d = p.distanceTo(mode.me.pos); if (d > 170) return;
  mode.game.audio.voice(62, 28, .5, .34 * k / (1 + d * .035), 'sine'); mode.game.audio.voice(220, 60, .28, .12 * k / (1 + d * .05), 'noise');
  T.shake = Math.max(T.shake, k * .3 / (1 + d * .06)); const dust = mode.env.biome.ground[0];
  if (d < 110) for (let i = 0; i < 5; i++) { const a = i * 1.257 + T.t; mode.proj.flash(_c.set(p.x + Math.cos(a) * 2.4, p.y + .6, p.z + Math.sin(a) * 2.4), dust, 4.2 * k, .7, .32, true); }
}
function walk(mode, T, dt) {
  const env = mode.env, me = mode.me, fight = T.state === 'fight'; let want = T.yaw, v = 0;
  if (T.stagger > 0) T.stagger -= dt;
  else if (T.state === 'walk') {
    const p = T.pts[(T.seg + 1) % T.pts.length], dx = p.x - T.pos.x, dz = p.z - T.pos.z; want = Math.atan2(dx, dz); v = T.K.speed;
    if (Math.hypot(dx, dz) < 9) T.seg = (T.seg + 1) % T.pts.length;
  } else if (fight && !T.strike) { const dx = me.pos.x - T.pos.x, dz = me.pos.z - T.pos.z; want = Math.atan2(dx, dz); v = Math.hypot(dx, dz) > 20 ? T.K.speed * 1.9 : 0; }
  T.yaw = turn(T.yaw, want, dt * (fight ? .55 : .24));
  const off = Math.abs(Math.atan2(Math.sin(want - T.yaw), Math.cos(want - T.yaw))); if (off > .9) v *= .35;
  T.v = THREE.MathUtils.damp(T.v || 0, v, 2, dt);
  const nx = T.pos.x + Math.sin(T.yaw) * T.v * dt, nz = T.pos.z + Math.cos(T.yaw) * T.v * dt;
  // In a fight it still won't trample a town, a camp or your ship.
  const lim = env.bound - 20; if (!fight || (Math.abs(nx) < lim && Math.abs(nz) < lim && T.clear.every(c => Math.hypot(nx - c.x, nz - c.z) > c.r - 8 || Math.hypot(nx - c.x, nz - c.z) > Math.hypot(T.pos.x - c.x, T.pos.z - c.z)))) { T.pos.x = nx; T.pos.z = nz; } else T.v = 0;
  const stride = T.H * .62, moved = T.v * dt + Math.abs(off > .05 ? dt * (fight ? .55 : .24) : 0) * 5; T.phase += moved / stride;
  for (const L of T.legs) {
    if (T.strike?.leg === L) continue;
    const u = ((T.phase + L.phase) % 1 + 1) % 1;
    if (u < SWING && moved > 1e-5) {
      if (!L.swinging) { L.swinging = true; L.from.copy(L.foot); }
      home(T, L, L.to); const lead = stride * .36; L.to.x += Math.sin(T.yaw) * lead * Math.min(1, T.v / 2); L.to.z += Math.cos(T.yaw) * lead * Math.min(1, T.v / 2); L.to.y = env.height(L.to.x, L.to.z);
      const k = u / SWING, e = k * k * (3 - 2 * k); L.foot.lerpVectors(L.from, L.to, e); L.foot.y += Math.sin(k * Math.PI) * T.H * .2;
    } else if (L.swinging && u >= SWING) { L.swinging = false; L.foot.y = env.height(L.foot.x, L.foot.z); thud(mode, T, L.foot); }
    else if (!L.swinging) { home(T, L, _a); if (Math.hypot(_a.x - L.foot.x, _a.z - L.foot.z) > stride * 1.15) { L.foot.copy(_a); L.foot.y = env.height(_a.x, _a.z); } }
  }
  let y = 0; for (const L of T.legs) { home(T, L, _a); y += env.height(_a.x, _a.z) / 4; } T.pos.y = dt ? THREE.MathUtils.damp(T.pos.y, y, 1.6, dt) : y;
}
function bone(m, from, to) { m.position.copy(from); m.quaternion.setFromUnitVectors(UP, _c.copy(to).sub(from).normalize()); }
function pose(mode, T, dt) {
  const { body, H } = T, t = mode.time, s = T.spec.size, low = T.low, bh = T.K.body[1] * s;
  const lift = H * 1.02 + bh * .42, down = bh * 1.02 + (T.state === 'kneel' ? 1.7 * s : 0), y = THREE.MathUtils.lerp(lift, down, low * low * (3 - 2 * low));
  body.position.set(Math.sin(T.phase * 6.283) * .32 * s * Math.min(1, (T.v || 0) / 2), y + Math.sin(T.phase * 12.57) * .22 * s * Math.min(1, (T.v || 0) / 2) + Math.sin(t * .8) * .09, 0);
  const rear = T.strike ? Math.sin(Math.min(1, T.strike.t / T.strike.wind) * Math.PI * .5) * .1 : 0, hurt = T.stagger > 0 ? Math.sin(T.stagger * 14) * .05 * T.stagger : 0;
  body.rotation.set(-rear + (T.state === 'kneel' ? .06 * low : 0), T.yaw, hurt + Math.sin(T.phase * 6.283) * .018, 'YXZ');
  body.updateMatrix();
  // Feet and hips are both kept relative to the titan, in world axes.
  for (const L of T.legs) {
    const hip = _a.set(L.x, -bh * .3, L.z).applyMatrix4(body.matrix), foot = _b.copy(L.foot).sub(T.pos); foot.y += H * .05;
    if (low > .01) { foot.x += (foot.x - hip.x) * .25 * low; foot.z += (foot.z - hip.z) * .25 * low; }
    const d = clamp(hip.distanceTo(foot), .5, L.len * 1.995), mid = _c.copy(foot).sub(hip).multiplyScalar(.5), h = Math.sqrt(Math.max(0, L.len * L.len - d * d / 4));
    const k = L.front ? 1 : -1, sx = Math.sin(T.yaw), cx = Math.cos(T.yaw), out = L.side * (.28 + low * .9);
    L.knee.copy(hip).add(mid); const bx = sx * k + cx * out, bz = cx * k - sx * out, bl = Math.hypot(bx, bz) || 1; L.knee.x += bx / bl * h; L.knee.z += bz / bl * h; L.knee.y += low * h * .3;
    const F = L.end ??= new THREE.Vector3(); F.copy(foot); const Hp = L.hip ??= new THREE.Vector3(); Hp.copy(hip);
    bone(L.upper, Hp, L.knee); bone(L.lower, L.knee, F); L.upper.scale.y = Hp.distanceTo(L.knee) / L.len; L.lower.scale.y = L.knee.distanceTo(F) / L.len;
    L.pad.position.set(F.x, F.y - H * .05, F.z); L.pad.rotation.y = T.yaw;
    const live = L.alive && T.state !== 'sleep', pulse = 1 + Math.sin(t * 3 + L.phase * 6) * .07 + (L.flash || 0) * .22; L.flash = Math.max(0, (L.flash || 0) - dt * 6);
    L.knot.position.copy(L.knee); L.knot.position.x += bx / bl * .7 * s; L.knot.position.z += bz / bl * .7 * s; L.knot.scale.setScalar(live ? pulse : .72); L.knotMat.color.copy(T.glow).multiplyScalar(live ? .8 + (L.flash || 0) * .9 : .12);
    L.aura.visible = live; L.aura.position.copy(L.knot.position); L.aura.material.opacity = angry(T) ? .6 : .32;
  }
  const near = _a.copy(mode.me.pos).sub(T.pos), look = near.length() < 70 && T.state !== 'sleep' ? clamp(Math.atan2(Math.sin(Math.atan2(near.x, near.z) - T.yaw), Math.cos(Math.atan2(near.x, near.z) - T.yaw)), -.7, .7) : Math.sin(t * .17) * .4;
  T.look = THREE.MathUtils.damp(T.look || 0, mode.perch ? 0 : look, .9, dt); const droop = T.state === 'sleep' ? .62 : T.state === 'kneel' ? .3 : 0; T.droop = THREE.MathUtils.damp(T.droop || 0, droop, 1.4, dt);
  T.neck.rotation.set(T.droop + Math.sin(t * .43) * .05 - rear * 1.5, T.look * .55, 0); T.head.rotation.set(-T.droop * .5 + Math.sin(t * .6) * .05, T.look * .5, Math.sin(t * .31) * .05);
  const open = T.state === 'kneel' ? low : 0; T.coreMat.color.copy(T.glow).multiplyScalar(T.core.alive ? .22 + open * (.9 + Math.sin(t * 9) * .25) : .06); T.halo.material.opacity = open * .8; T.heart.scale.setScalar(1 + open * .3 + Math.sin(t * 9) * .05 * open); T.eyes.color.copy(angry(T) ? _red : T.glow).multiplyScalar(T.state === 'sleep' ? .05 : 1);
  // Where the pieces really are, for aiming and hits.
  T.heartPart.pos.copy(T.heart.position).applyMatrix4(body.matrix).add(T.pos); for (const p of T.hides) p.pos.set(0, 0, p.z).applyMatrix4(body.matrix).add(T.pos);
  // Beyond the draw distance, stand a smaller one closer in: the same size to the eye.
  const cam = mode.camera, D = cam ? _b.copy(T.pos).sub(cam.position).length() : 0, far = cam ? cam.far * .74 : 1e9, k = D > far ? far / D : 1;
  T.root.scale.setScalar(k); if (k < 1) T.root.position.copy(cam.position).addScaledVector(_b, k); else T.root.position.copy(T.pos);
}
const _red = new THREE.Color(0xff4a2a);

// ---------------- The fight ----------------
const ringGeo = new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); ringGeo.userData.shared = discGeo.userData.shared = true;
function warn(mode, p, R) {
  const g = new THREE.Group(), m = o => new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
  const rim = new THREE.Mesh(ringGeo, m(.95)), fill = new THREE.Mesh(discGeo, m(.28)); g.add(rim, fill); g.position.copy(p).setY(p.y + .3); rim.scale.setScalar(R); fill.scale.setScalar(.01);
  // Lie along the slope so the ring reads on hills.
  const h = mode.env.height; g.quaternion.setFromUnitVectors(UP, _c.set(h(p.x - 3, p.z) - h(p.x + 3, p.z), 6, h(p.x, p.z - 3) - h(p.x, p.z + 3)).normalize());
  mode.scene.add(g); g.fill = fill; g.R = R; return g;
}
const drop = (mode, o) => { mode.scene.remove(o); o.traverse(c => { c.material?.dispose(); if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose(); }); };
function dropAttack(T) { const S = T.strike; if (S?.mark) { S.mark.done = true; T.strike = null; if (S.leg) S.leg.foot.y = S.ground; } }
function clearAttacks(mode, T) { dropAttack(T); T.strike = null; for (const o of T.rocks) { drop(mode, o.mesh); drop(mode, o.mark); } for (const o of T.rings) drop(mode, o.mesh); if (T.mark) drop(mode, T.mark); T.rocks = []; T.rings = []; T.mark = null; }
function attack(mode, T) {
  const env = mode.env, me = mode.me, r = mode.rng, d = Math.hypot(me.pos.x - T.pos.x, me.pos.z - T.pos.z), fury = 1 - T.core.hp / T.core.max;
  T.attackIn = r.range(3.3, 4.5) - fury * 1.1;
  if (d < 32) {
    const leg = T.legs.filter(L => L.front).sort((a, b) => a.foot.distanceTo(me.pos) - b.foot.distanceTo(me.pos))[0], p = me.pos.clone(), hip = home(T, leg, new THREE.Vector3()), out = Math.hypot(p.x - hip.x, p.z - hip.z), reach = T.H * .95;
    if (out > reach) { p.x = hip.x + (p.x - hip.x) * reach / out; p.z = hip.z + (p.z - hip.z) * reach / out; }
    p.y = env.height(p.x, p.z); if (T.mark) drop(mode, T.mark); T.mark = warn(mode, p, 6);
    T.strike = { leg, at: p, from: leg.foot.clone(), t: 0, wind: 1.35, mark: T.mark, ground: env.height(leg.foot.x, leg.foot.z) }; leg.swinging = false; mode.game.audio.voice(90, 170, 1, .12, 'triangle');
  } else {
    const p = me.pos.clone(); p.x += r.range(-2.5, 2.5); p.z += r.range(-2.5, 2.5); p.y = env.height(p.x, p.z);
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), litMat({ color: env.biome.ground[1], flatShading: true, roughness: 1 })), from = T.heartPart.pos.clone().setY(T.pos.y + T.H + 4);
    mode.scene.add(mesh); T.rocks.push({ mesh, from, to: p, t: 0, time: 1.7 + d * .006, mark: warn(mode, p, 5) }); mode.game.audio.voice(180, 70, .5, .14, 'noise'); T.stagger = .8;
  }
}
function impactAt(mode, T, p, R, dmg, wave) {
  thud(mode, T, p, 2.2); mode.proj.burst(_a.copy(p).setY(p.y + .5), UP, mode.env.biome.ground[0], 22, 10, 16);
  if (!mode.riding || !mode.skimmer?.boosting) if (Math.hypot(mode.me.pos.x - p.x, mode.me.pos.z - p.z) < R && mode.me.pos.y - p.y < 5) { mode.playerHit(dmg, 'kinetic', { owner: { pos: T.pos } }); mode.me.velY = Math.max(mode.me.velY, 5); mode.me.onGround = false; }
  if (!wave) return;
  const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: .9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false })); mesh.position.copy(p).setY(p.y + .5); mode.scene.add(mesh); T.rings.push({ mesh, r: R * .7, hit: false });
}
function fightStep(mode, T, dt) {
  const me = mode.me, env = mode.env, lvl = env.level;
  if (T.state === 'fight') {
    if ((T.attackIn -= dt) <= 0 && !T.strike && !(T.stagger > 0) && me.alive) attack(mode, T);
    const S = T.strike;
    if (S) {
      S.t += dt; const k = Math.min(1, S.t / S.wind); S.mark.fill.scale.setScalar(S.mark.R * k);
      // Up slowly, down hard.
      const e = Math.min(1, k / .82), slam = clamp((k - .82) / .18, 0, 1); S.leg.foot.lerpVectors(S.from, S.at, e * e * (3 - 2 * e)); S.leg.foot.y = Math.max(env.height(S.leg.foot.x, S.leg.foot.z), THREE.MathUtils.lerp(S.from.y, S.at.y, e) + T.H * .5 * Math.sin(e * Math.PI / 2) * (1 - slam * slam));
      if (k >= 1) { S.leg.foot.copy(S.at); drop(mode, T.mark); T.mark = null; T.strike = null; T.stagger = .5; impactAt(mode, T, S.at, 6, 24 + lvl * 6, true); }
    }
    T.away = me.pos.distanceTo(T.pos) > 150 ? T.away + dt : 0; if (T.away > 8 || !me.alive) return calm(mode, T);
  } else if (T.state === 'kneel') {
    T.t += dt;
    if (T.t > KNEEL) { T.state = 'fight'; T.attackIn = 2.6; let n = 0; for (const L of [...T.legs].sort((a, b) => Number(b.front) - Number(a.front))) if (n++ < 2) { L.alive = true; L.hp = L.max * .7; } call(mode, T, 1.4); mode.game.ui.toast('It gets back up. Two knees glow again', '#ff8f6a'); }
  }
  if (T.mark?.done) { drop(mode, T.mark); T.mark = null; }
  T.rocks = T.rocks.filter(o => {
    o.t += dt / o.time; o.mark.fill.scale.setScalar(o.mark.R * Math.min(1, o.t)); o.mesh.position.lerpVectors(o.from, o.to, o.t); o.mesh.position.y += Math.sin(Math.min(1, o.t) * Math.PI) * 22; o.mesh.rotation.x += dt * 4; o.mesh.rotation.z += dt * 3;
    if (o.t < 1) return true; impactAt(mode, T, o.to, 5, 18 + lvl * 5, false); drop(mode, o.mesh); drop(mode, o.mark); return false;
  });
  T.rings = T.rings.filter(o => {
    o.r += dt * 17; o.mesh.scale.setScalar(o.r); o.mesh.material.opacity = Math.max(0, .9 - o.r / 34); const d = Math.hypot(me.pos.x - o.mesh.position.x, me.pos.z - o.mesh.position.z);
    // Jump it, or hover over it.
    if (!o.hit && Math.abs(d - o.r) < .8 && me.onGround && !mode.riding && me.alive) { o.hit = true; mode.playerHit(9 + lvl * 2.5, 'kinetic', { owner: { pos: T.pos } }); }
    if (o.r < 30) return true; drop(mode, o.mesh); return false;
  });
}

export function updateTitan(mode, dt) {
  const T = mode.titan; if (!T) return;
  const me = mode.me, d = me.pos.distanceTo(T.pos); T.shake = Math.max(0, T.shake - dt * .55);
  if (T.state !== 'kneel') T.t += dt;
  T.low = THREE.MathUtils.clamp(T.low + dt * (T.state === 'kneel' || T.state === 'sleep' ? .75 : -.6), 0, 1);
  if (T.state === 'walk' || T.state === 'fight') walk(mode, T, dt);
  fightStep(mode, T, dt); pose(mode, T, dt);
  if (T.state === 'walk') {
    if ((T.callIn -= dt) < 0) { T.callIn = 32 + mode.rng.next() * 30; if (d < 260) call(mode, T, 1); }
    if (d < STUDY && (T.study += dt) > 1.6) studied(mode, T);
    if (!T.met && d < 240 && mode.time > 12 && !mode.game.player.titans?.[T.spec.key]?.seen) { T.met = true; mode.game.ui.toast('The ground shakes. Something enormous is walking this world', '#ffcf7a', { milestone: true }); }
  }
  // Firm legs: you walk around them, not through.
  if (!mode.perch && me.pos.y < T.pos.y + T.H) for (const L of T.legs) { const x = me.pos.x - L.foot.x, z = me.pos.z - L.foot.z, l = Math.hypot(x, z), R = T.K.body[0] * T.spec.size * .27 + .5; if (l < R && l > .01 && L.foot.y < me.pos.y + 1.5) { me.pos.x += x / l * (R - l); me.pos.z += z / l * (R - l); } }
  if (mode.perch) {
    T.up = Math.min(1, T.up + dt / 1.5); const e = T.up * T.up * (3 - 2 * T.up); _a.copy(T.seat).applyMatrix4(T.body.matrix).add(T.pos);
    me.pos.lerpVectors(T.start, _a, e); me.pos.y = THREE.MathUtils.lerp(T.start.y, _a.y, 1 - (1 - T.up) ** 2); me.velY = 0; me.onGround = true;
  }
  bar(mode, T, d);
}
// Footfalls you can feel, after the camera is placed.
export function titanShake(mode) { const T = mode.titan; if (!T || T.shake < .01) return; const s = T.shake * T.shake * .8, t = mode.time; mode.camera.position.x += Math.sin(t * 47) * s; mode.camera.position.y += Math.sin(t * 61) * s; mode.camera.rotation.z += Math.sin(t * 39) * s * .03; }
export const titanLine = (P, T) => { const L = P.titans?.[T.spec.key] || {}; return T.state === 'sleep' ? null : !L.seen ? ['Something enormous walks here', 'Get close to study it'] : T.amber.visible ? [`Climb ${T.spec.name}`, 'Amber grows on its back'] : [`Bring down ${T.spec.name}`, 'Break the glowing knees, then the heart']; };
export function titanMark(mode) {
  const T = mode.titan; if (!T || mode.perch || T.pos.distanceTo(mode.me.pos) < 60 || (T.state === 'sleep' && mode.game.player.titans?.[T.spec.key]?.seen)) return null; const v = _a.copy(T.pos); v.y += T.H + 9 * T.spec.size * (1 - T.low * .8); const d = Math.round(T.pos.distanceTo(mode.me.pos)); v.project(mode.camera);
  return v.z < 1 ? { name: mode.game.player.titans?.[T.spec.key]?.seen ? T.spec.name : 'Titan', d, s: { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }, c: angry(T) ? '#ff7a4a' : '#ffcf7a' } : null;
}
let el = null;
function bar(mode, T, d) {
  if (typeof document === 'undefined' || !document.querySelector) return;
  const on = angry(T) && d < 220; if (!on) { if (el) el.hidden = true; return; }
  if (!el?.isConnected) { el = document.createElement('div'); el.id = 'titanbar'; el.innerHTML = '<p></p><i><b></b></i><span></span>'; document.querySelector('#hud').append(el); }
  el.hidden = false; el.classList.toggle('open', T.state === 'kneel'); el.querySelector('p').textContent = T.spec.name; el.querySelector('b').style.width = Math.max(0, T.core.hp / T.core.max * 100) + '%';
  const s = T.legs.map(L => L.alive ? '●' : '○').join(' '); el.querySelector('span').textContent = T.state === 'kneel' ? `Heart open · ${Math.max(0, Math.ceil(KNEEL - T.t))} s` : `Knees ${s}`;
}
export function endTitan() { if (el) el.hidden = true; }
