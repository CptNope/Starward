// Arks: dead colony ships you can fly right through. Thread the gates to the reactor, break it loose,
// then get out of either end before the fire reaches you.
import * as THREE from 'three';
import { RNG, hashInts, hashStr } from './rng.js';
import { planArk, shut, opening, irisAt, hasArk, arkEpoch, fireReach, FIRE_LEAD, HUB, LEN, CORE, TR, HULL, ROOM, ROOM_HALF, LOGS } from './ark-plan.js';
import { mat, litMat, glowSprite, bake, disposeTree } from './models.js';
import { genItem } from './gen/items.js';
import { clearOf } from './spacefeatures.js';
import { record } from './career.js';
import { Q } from './quality.js';

const _l = new THREE.Vector3(), _w = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
export function arkLog(P, sysId) {
  const now = arkEpoch(P), all = P.arks ??= {}; for (const k of Object.keys(all)) if (all[k].epoch !== now) delete all[k];
  return all[sysId] ??= { epoch: now, cans: [] };
}
const bright = (c, k = 1.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

// ---------------- Placing it ----------------
export function placeArk(mode) {
  mode.ark = null; const { U, sysId } = mode, P = mode.game.player, epoch = arkEpoch(P); if (!hasArk(U, sysId, epoch)) return;
  const seed = hashInts(hashStr('ark-plan:' + U.seed), sysId, epoch), plan = planArk(seed), r = new RNG(hashInts(seed, 3)), log = arkLog(P, sysId), pl = sysId === U.startSystem ? mode.planets[0] : r.pick(mode.planets) || null, base = pl ? pl.pos : new THREE.Vector3(9000, 0, 0);
  // Somewhere with room for all of it: every kilometre of the hull keeps clear of worlds, stations and the star.
  const mid = new THREE.Vector3(), axis = new THREE.Vector3(), probe = new THREE.Vector3(), moved = new THREE.Vector3(); let best = null, bestGap = -1e9;
  for (let i = 0; i < 40; i++) {
    const a = r.range(0, 6.28), d = (pl?.radius || 500) + r.range(5200, 7600); mid.set(Math.cos(a) * d, r.range(-.22, .4) * d, Math.sin(a) * d).add(base); const b = r.range(0, 6.28); axis.set(Math.cos(b), r.range(-.12, .12), Math.sin(b)).normalize(); let gap = 1e9;
    for (let k = -6; k <= 6; k++) { probe.copy(mid).addScaledVector(axis, k / 6 * LEN * .56); gap = Math.min(gap, probe.length() - mode.sunRadius, ...mode.planets.map(o => o.pos.distanceTo(probe) - o.radius), ...mode.stations.map(o => o.pos.distanceTo(probe) - o.radius), ...(mode.race?.pts || []).map(o => o.distanceTo(probe) - 300)); }
    if (gap > bestGap) { bestGap = gap; best = [mid.clone(), axis.clone()]; } if (gap > 1100) break;
  }
  const root = new THREE.Group(); root.position.copy(best[0]).addScaledVector(best[1], -LEN / 2); root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), best[1]); mode.scene.add(root); root.updateMatrixWorld(true);
  const A = mode.ark = { plan, log, root, inv: root.quaternion.clone().invert(), inside: false, prev: new THREE.Vector3(), fire: null, clamps: [], cans: [], hitAt: -9, name: plan.name, gap: bestGap };
  build(mode, A, r); toLocal(A, mode.player.pos, A.prev);
}
const toLocal = (A, p, out) => out.copy(p).sub(A.root.position).applyQuaternion(A.inv);
const toWorld = (A, p) => p.applyQuaternion(A.root.quaternion).add(A.root.position);
export const arkPoint = (A, z, x = 0, y = 0) => { const c = A.plan.center(z); return toWorld(A, new THREE.Vector3(c[0] + x, c[1] + y, z)); };

// ---------------- Building it ----------------
function build(mode, A, r) {
  const { plan, root, log } = A, shell = new THREE.Group(); root.add(shell);
  const M = { hull: mat(0x8a92a0, { metal: .5, rough: .7 }), dark: mat(0x464e5c, { metal: .5, rough: .8 }), pale: mat(0xc0b8a2, { metal: .35, rough: .75 }), rust: mat(0x7a4a34, { metal: .3, rough: .9 }), gold: mat(0xffc46a, { emissive: 0xffb050, ei: 1.1 }), cyan: mat(0x8fe8ff, { emissive: 0x7fe0ff, ei: 1.2 }) }, plates = [M.hull, M.hull, M.dark, M.pale, M.rust];
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = shell) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; }, box = (m, x, y, z, w, h, d, rz = 0) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, 0, rz);
  // The outside: a long hull in sections, a swollen reactor drum, three habitat wheels and a ring of dead engines.
  const outer = z => HULL + (ROOM + 60 - HULL) * Math.max(0, 1 - Math.max(0, Math.abs(z - CORE) - ROOM_HALF) / 160);
  const skin = (z0, z1, m) => { const g = new THREE.CylinderGeometry(outer(z1), outer(z0), z1 - z0, 14, 1, true); add(g, m, 0, 0, (z0 + z1) / 2, Math.PI / 2); };
  for (let z = 0; z < LEN - 1; z += 280) { const end = Math.min(LEN, z + 280); skin(z + 8, end - 8, plates[r.int(0, 2)]); add(new THREE.CylinderGeometry(outer(z) + 9, outer(z) + 9, 22, 14, 1, true), M.dark, 0, 0, z + 4, Math.PI / 2); for (let k = 0; k < 9; k++) { const a = r.range(0, 6.28), R = outer(z + 140) + 4, w = r.range(20, 74), l = r.range(40, 170); box(r.pick(plates), Math.cos(a) * R, Math.sin(a) * R, z + r.range(60, 220), r.range(10, 34), w, l, a); } for (let k = 0; k < 7; k++) if (r.chance(.55)) { const a = k / 7 * 6.28 + .2, R = outer(z + 140) + 2; box(r.chance(.5) ? M.gold : M.cyan, Math.cos(a) * R, Math.sin(a) * R, z + 140 + r.range(-70, 70), 5, 5, r.range(18, 90), a); } }
  for (const z of [620, 1500, 4300]) { add(new THREE.TorusGeometry(430, 34, 8, 40), M.pale, 0, 0, z); add(new THREE.TorusGeometry(430, 6, 5, 40), M.gold, 0, 0, z + 34); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + z; box(M.dark, Math.cos(a) * 320, Math.sin(a) * 320, z, 200, 26, 26, a); } }
  // The two mouths, lit so you can find them, and end walls you can't fly through.
  for (const [z, s] of [[0, -1], [LEN, 1]]) { const face = new THREE.RingGeometry(TR, HULL + 10, 28); add(face, M.dark, 0, 0, z, s < 0 ? Math.PI : 0); add(new THREE.TorusGeometry(TR + 8, 10, 8, 32), M.hull, 0, 0, z + s * 4); add(new THREE.TorusGeometry(TR + 1, 3.5, 6, 40), M.cyan, 0, 0, z + s * 14); }
  for (let k = 0; k < 8; k++) { const a = k * .785, R = 186; add(new THREE.CylinderGeometry(30, 44, 130, 10, 1, true), M.dark, Math.cos(a) * R, Math.sin(a) * R, LEN + 50, Math.PI / 2); }
  bake(shell);

  // The tunnel: ribbed plating with light strips that lead the way in.
  const SIDES = 14, zs = []; for (let z = 0; z < LEN; z += 56) zs.push(z); zs.push(LEN); const pos = [], col = [], c = new THREE.Color(), tones = [0x59616d, 0x4a515c, 0x6a675e, 0x544a45].map(h => new THREE.Color(h));
  const at = (z, k) => { const m = plan.center(z), R = plan.radius(z), a = k / SIDES * 6.28318; return [m[0] + Math.cos(a) * R, m[1] + Math.sin(a) * R, z]; }, pr = new RNG(hashInts(plan.seed, 9));
  const quad = (a, b, d, e, tone, k) => { pos.push(...a, ...b, ...d, ...b, ...e, ...d); c.copy(tone).multiplyScalar(k); for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b); };
  for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < SIDES; k++) quad(at(zs[i], k), at(zs[i + 1], k), at(zs[i], k + 1), at(zs[i + 1], k + 1), pr.pick(tones), (i % 4 === 0 ? .62 : 1) * pr.range(.82, 1.12));
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.computeVertexNormals();
  root.add(new THREE.Mesh(tg, litMat({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, metalness: .2, roughness: .8 })));
  const guts = new THREE.Group(); root.add(guts);
  for (let z = 112; z < LEN - 60; z += 112) { if (Math.abs(z - CORE) < ROOM_HALF + 60) continue; const m = plan.center(z), R = plan.radius(z); add(new THREE.TorusGeometry(R - 3, 5, 4, 14), M.dark, m[0], m[1], z, 0, 0, 0, guts); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .78, o = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 46), pr.chance(.82) ? (z < CORE ? M.cyan : M.gold) : M.dark); o.position.set(m[0] + Math.cos(a) * (R - 6), m[1] + Math.sin(a) * (R - 6), z + 56); guts.add(o); } }
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; for (const z of [CORE - 210, CORE, CORE + 210]) { const o = new THREE.Mesh(new THREE.BoxGeometry(18, 60, 120), k % 3 ? M.dark : M.rust); o.position.set(Math.cos(a) * (ROOM - 12), Math.sin(a) * (ROOM - 12), z); o.rotation.z = a; guts.add(o); const l = new THREE.Mesh(new THREE.BoxGeometry(4, 8, 80), M.gold); l.position.set(Math.cos(a + .26) * (ROOM - 7), Math.sin(a + .26) * (ROOM - 7), z); l.rotation.z = a + .26; guts.add(l); } }
  bake(guts);
  A.gates = plan.gates.map(o => gate(A, o));

  // The reactor and the four clamps that hold it.
  const cold = !!log.done; A.core = new THREE.Group(); A.core.position.z = CORE; root.add(A.core); A.core.visible = !cold;
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(30, 1), bright(0xffb45a, 1.5)); A.heart = heart; A.core.add(heart, glowSprite(0xff9a3a, 230, .6)); for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(44, 2.6, 6, 32), M.pale); t.rotation.set(k * 1.05, k * 2.1, 0); A.core.add(t); }
  if (!cold) for (let k = 0; k < 4; k++) clamp(mode, A, k, M);
  for (const s of plan.cans) if (!log.cans.includes(s.i) && !cold) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(8, 0), bright(0x7dffb0, 1.2)); m.position.set(s.x, s.y, s.z); m.add(glowSprite(0x7dffb0, 46, .7)); root.add(m); A.cans.push({ ...s, m }); }
  A.lamp = new THREE.PointLight(0xcfe2ff, 0, 620, 0); A.glow = new THREE.PointLight(0xff7a2a, 0, 1100, 0); mode.scene.add(A.lamp, A.glow);
  A.flames = [1, -1].map(s => { const g = new THREE.Group(), tongues = []; [[1.02, .35, 0x9a1c04], [.86, .62, 0xe0480c], [.6, .95, 0xff8a24], [.34, 1.25, 0xffd27a]].forEach(([w, long, tone], n) => { const geo = new THREE.SphereGeometry(TR * w, 16, 9, 0, 6.283, 0, 1.5), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + Math.sin(a * (5 + n) + n * 2) * .1 + Math.sin(a * 9 + n) * .06; q.setXYZ(i, q.getX(i) * k, q.getY(i) * long * (1 + Math.sin(a * (3 + n)) * .22), q.getZ(i) * k); } const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(tone).multiplyScalar(1.25), transparent: true, opacity: .9, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); m.rotation.x = s * Math.PI / 2; m.renderOrder = 2 + n; g.add(m); tongues.push(m); }); for (let k = 0; k < 7; k++) { const l = glowSprite(k % 2 ? 0xffb03a : 0xff4a12, 170, .5); l.position.set(Math.cos(k * .9) * (k ? 74 : 0), Math.sin(k * .9) * (k ? 74 : 0), s * 70); g.add(l); } g.visible = false; root.add(g); return { g, s, tongues }; });
}
function gate(A, o) {
  const g = new THREE.Group(), c = A.plan.center(o.z), plate = litMat({ color: 0x59606c, metalness: .5, roughness: .6, side: THREE.DoubleSide, flatShading: true }), edge = bright(o.kind === 'wall' ? 0x7dffb0 : 0xff7a4a, 1.3), out = { o, g }; g.position.set(c[0], c[1], o.z); A.root.add(g);
  const put = (geo, m, x = 0, y = 0, z = 0, rz = 0, to = g) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.z = rz; to.add(e); return e; };
  const slab = (shape, d) => { const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 22 }); geo.translate(0, 0, -d / 2); return geo; };
  if (o.kind === 'wall') { const s = new THREE.Shape(); s.absarc(0, 0, TR + 3, 0, 6.2832); const h = new THREE.Path(); h.absarc(o.ox, o.oy, o.hole, 0, 6.2832, true); s.holes.push(h); put(slab(s, 12), plate); for (const z of [-7, 7]) put(new THREE.TorusGeometry(o.hole + 2, 2.6, 6, 40), edge, o.ox, o.oy, z); }
  if (o.kind === 'blades') { const spin = out.spin = new THREE.Group(); g.add(spin); put(new THREE.CylinderGeometry(HUB, HUB, 34, 12).rotateX(Math.PI / 2), plate, 0, 0, 0, 0, spin); for (let k = 0; k < o.arms; k++) { const arm = new THREE.Group(); arm.rotation.z = k * 6.2832 / o.arms; spin.add(arm); put(new THREE.BoxGeometry(TR - 4, o.thick * 2, 9), plate, TR / 2, 0, 0, 0, arm); for (const y of [-1, 1]) put(new THREE.BoxGeometry(TR - 26, 2.4, 11), edge, TR / 2 + 8, y * o.thick, 0, 0, arm); } }
  if (o.kind === 'slot') { const spin = out.spin = new THREE.Group(); g.add(spin); for (const s of [1, -1]) { const h = o.thick, a = Math.asin(h / (TR + 3)), sh = new THREE.Shape(); sh.absarc(0, 0, TR + 3, a, Math.PI - a); sh.closePath(); const m = put(slab(sh, 12), plate, 0, 0, 0, s > 0 ? 0 : Math.PI, spin); put(new THREE.BoxGeometry(TR * 1.8, 2.6, 15), edge, 0, s * h, 0, 0, spin); } }
  if (o.kind === 'iris') { const n = 28, geo = new THREE.BufferGeometry(), idx = []; out.ring = new Float32Array(n * 6); geo.setAttribute('position', new THREE.BufferAttribute(out.ring, 3)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1); } geo.setIndex(idx); out.n = n; out.leaf = put(geo, litMat({ color: 0x6a5a58, metalness: .5, roughness: .6, side: THREE.DoubleSide })); out.leaf.frustumCulled = false; out.rim = put(new THREE.TorusGeometry(1, .03, 6, 40), edge); out.last = -1; }
  return out;
}
function moveGate(G, t) {
  const o = G.o; if (G.spin) G.spin.rotation.z = o.ph + o.w * t; if (o.kind !== 'iris') return;
  const R = Math.min(TR + 2, irisAt(o, t)); if (Math.abs(R - G.last) < .3) return; G.last = R; const p = G.ring; for (let i = 0; i < G.n; i++) { const a = i / G.n * 6.2832, b = a + (1 - R / TR) * .5, c = R * (1 + (i % 2) * .03); p[i * 6] = Math.cos(a) * (TR + 3); p[i * 6 + 1] = Math.sin(a) * (TR + 3); p[i * 6 + 2] = 0; p[i * 6 + 3] = Math.cos(b) * c; p[i * 6 + 4] = Math.sin(b) * c; p[i * 6 + 5] = 7; }
  G.leaf.geometry.attributes.position.needsUpdate = true; G.leaf.geometry.computeVertexNormals(); G.rim.scale.set(R, R, 60); G.rim.material.color.set(R > 60 ? 0x7dffb0 : 0xff5a3a).multiplyScalar(1.3);
}
// Built like the creatures of open space, so locks, lead markers and missiles all work on them.
function clamp(mode, A, k, M) {
  const a = k * Math.PI / 2 + .785, g = new THREE.Group(), R = 104; g.position.set(Math.cos(a) * R, Math.sin(a) * R, CORE); g.rotation.z = a; A.root.add(g); const put = (geo, m, x, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  put(new THREE.BoxGeometry(150, 16, 16), M.dark, 78); put(new THREE.BoxGeometry(50, 40, 44), M.rust, 0); put(new THREE.BoxGeometry(44, 9, 26), M.pale, -40, 16); put(new THREE.BoxGeometry(44, 9, 26), M.pale, -40, -16); const eye = put(new THREE.SphereGeometry(11, 12, 8), bright(0xff4a3a, 1.6), 4, 0, -24); put(new THREE.SphereGeometry(11, 12, 8), eye.material, 4, 0, 24);
  const lvl = mode.sys.level, hp = Math.round(95 + lvl * 36);
  const b = { arkPart: true, rock: true, alive: true, isPlayer: false, ally: false, disabled: false, name: 'Reactor clamp', level: lvl, faction: null, aggro: new Set([mode.player]), hc: { name: 'Clamp', size: 1 }, hull: hp, shield: 0, st: { hullMax: hp, shieldMax: 1 }, radius: 34, pos: toWorld(A, g.position.clone()), vel: new THREE.Vector3(), g, eye, cool: 1.5 + k * .7,
    hit(dmg, dtype) { if (!this.alive || !A.inside) return; this.hull -= dmg * (dtype === 'kinetic' || dtype === 'explosive' ? 1.2 : 1); if (this.hull > 0) return; this.alive = false; g.visible = false; if (mode.target === this) mode.target = null; mode.proj.explosion(this.pos.clone(), 60); const n = A.clamps.filter(c => c.alive).length; mode.game.addXP(12 + lvl * 4, null); mode.game.ui.toast(n ? `Clamp broken · ${n} to go` : 'The reactor is loose · fly up to it and press E', '#ffb45a', n ? undefined : { milestone: true }); } };
  A.clamps.push(b);
}

// ---------------- Flying it ----------------
export const arkTargets = (mode, reach = 1e9) => { const A = mode.ark; return A?.inside && !mode.rift ? A.clamps.filter(c => c.alive && c.pos.distanceTo(mode.player.pos) < reach) : []; };
function bump(mode, A, share, why) { const p = mode.player; if (mode.time - A.hitAt < .5) return; A.hitAt = mode.time; p.hit(p.st.hullMax * share, 'kinetic', null); mode.game.audio.contact?.('metal', 1, 0); if (why && !A.told) { A.told = true; mode.game.ui.toast(why, '#ffb05a'); } }

export function updateArk(mode, dt) {
  const A = mode.ark; if (!A) return; const p = mode.player, g = mode.game, { plan } = A, t = mode.time; A.root.visible = !mode.rift; if (mode.rift) return;
  const l = toLocal(A, p.pos, _l), pad = Math.min(26, p.radius), was = A.prev; if (!p.alive || mode.descent) { was.copy(l); return; }
  const near = l.z > -2600 && l.z < LEN + 2600 && Math.hypot(l.x, l.y) < 2600; A.near = near;
  const spin = (x, y) => { _v.copy(p.vel).applyQuaternion(A.inv); const o = _v.x * x + _v.y * y; if (o > 0) { _v.x -= o * x * 1.25; _v.y -= o * y * 1.25; p.vel.copy(_v).applyQuaternion(A.root.quaternion); } return o; };
  if (!A.inside) {
    const R = Math.hypot(l.x, l.y), front = was.z <= 0 && l.z > 0, back = was.z >= LEN && l.z < LEN;
    if ((front || back) && R < TR) { A.inside = true; A.from = front ? 0 : LEN; enter(mode, A); }
    else if (l.z > -pad && l.z < LEN + pad && R < HULL + 60) {
      const wide = HULL + (ROOM + 60 - HULL) * Math.max(0, 1 - Math.max(0, Math.abs(l.z - CORE) - ROOM_HALF) / 160) + pad;
      if (was.z <= -pad + 1 && R > TR - pad || was.z >= LEN + pad - 1 && R > TR - pad) { const s = was.z <= 0 ? -1 : 1; l.z = s < 0 ? -pad - 1 : LEN + pad + 1; _v.copy(p.vel).applyQuaternion(A.inv); if (_v.z * s < 0) _v.z *= -.3; p.vel.copy(_v).applyQuaternion(A.root.quaternion); p.pos.copy(toWorld(A, l.clone())); }
      else if (R < wide && l.z > 0 && l.z < LEN) { const k = wide / (R || 1); spin(-l.x / (R || 1), -l.y / (R || 1)); l.x *= k; l.y *= k; p.pos.copy(toWorld(A, l.clone())); }
    }
  }
  if (A.inside) {
    if (mode.cruiseOn) { mode.cruiseOn = false; g.ui.toast('No room for the cruise drive in here', '#ffb05a'); }
    if (l.z < 0 || l.z > LEN) leave(mode, A, l.z);
    else {
      let hit = false;
      for (const G of A.gates) { const o = G.o; if ((was.z - o.z) * (l.z - o.z) > 0 || was.z === l.z || was.z === o.z) continue; const u = (o.z - was.z) / (l.z - was.z), c = plan.center(o.z), x = was.x + (l.x - was.x) * u - c[0], y = was.y + (l.y - was.y) * u - c[1]; if (!shut(o, x, y, t)) { g.audio.tone(520, .09, 'sine', .05, 1.4); continue; }
        const s = Math.sign(l.z - was.z); l.set(x + c[0], y + c[1], o.z - s * 7); _v.copy(p.vel).applyQuaternion(A.inv); _v.multiplyScalar(-.28); p.vel.copy(_v).applyQuaternion(A.root.quaternion); p.throttle = Math.min(p.throttle, .35); bump(mode, A, .08, 'Slow down for the gates. S cuts the throttle'); hit = true; break; }
      const c = plan.center(l.z), x = l.x - c[0], y = l.y - c[1], R = Math.hypot(x, y), room = plan.radius(l.z) - pad * .7;
      if (R > room) { const o = spin(x / R, y / R); l.x = c[0] + x / R * room; l.y = c[1] + y / R * room; hit = true; if (o > p.st.speed * .35) bump(mode, A, .03); }
      if (hit) p.pos.copy(toWorld(A, l.clone()));
      if (Math.abs(l.z - CORE) < ROOM_HALF + 400) { const d = Math.hypot(l.x, l.y, l.z - CORE); if (A.core.visible && d < 48 + pad) { _v.set(l.x, l.y, l.z - CORE).setLength(49 + pad); l.set(_v.x, _v.y, _v.z + CORE); p.pos.copy(toWorld(A, l.clone())); p.vel.multiplyScalar(.6); } clampsFire(mode, A, dt); }
      for (const s of A.cans) if (!s.got && Math.abs(s.z - l.z) < 60 && Math.hypot(s.x - l.x, s.y - l.y, s.z - l.z) < 46 + pad) take(mode, A, s);
    }
  }
  if (A.fire && A.inside) burn(mode, A, l, dt);
  // Only what's in view moves or glows.
  A.lamp.intensity = A.inside ? 1.5 : 0; if (A.inside) A.lamp.position.copy(p.pos);
  if (near) { for (const G of A.gates) { const d = Math.abs(G.o.z - l.z); G.g.visible = !A.inside || d < 1700; if (d < 1700) moveGate(G, t); } A.heart.rotation.y += dt * .6; A.heart.scale.setScalar(1 + Math.sin(t * 3.2) * .05); for (const s of A.cans) if (!s.got) s.m.rotation.y += dt * 2; for (const c of A.clamps) c.eye.scale.setScalar(c.cool < .6 ? 1.6 - c.cool : 1); }
  was.copy(l);
}
function enter(mode, A) {
  const g = mode.game; if (A.log.done) return g.ui.toast(`The ${A.name} is cold now. Nothing left to take`, '#9fb4c8'); if (A.seen) return; A.seen = true;
  g.ui.toast(`Inside the ${A.name} · green rims are safe to fly through`, '#7dffb0', { milestone: true }); g.audio.voice(58, 40, 2.4, .14);
}
function clampsFire(mode, A, dt) {
  const p = mode.player; for (const c of A.clamps) { if (!c.alive) continue; c.vel.set(0, 0, 0); if ((c.cool -= dt) > 0) continue; c.cool = 2.6 + mode.rng.next(); const v = 250, T = c.pos.distanceTo(p.pos) / v; _w.copy(p.pos).addScaledVector(p.vel, T * .8).sub(c.pos).normalize(); mode.proj.spawn({ pos: c.pos.clone().addScaledVector(_w, 40), dir: _w.clone(), speed: v, dmg: 7 + c.level * 2.4, dtype: 'plasma', range: 1100, owner: c }); }
}
function take(mode, A, s) {
  const g = mode.game, P = g.player, lvl = mode.sys.level; s.got = true; s.m.visible = false; A.log.cans.push(s.i); P.parts = (P.parts || 0) + 1; g.addCredits(18 + lvl * 7, null); g.audio.tone(700 + A.log.cans.length * 45, .14, 'triangle', .1, 1.2);
  const n = A.log.cans.length; if (n === A.plan.cans.length) { g.addCredits(200 + lvl * 70, 'every canister'); g.addXP(40 + lvl * 10, null); g.ui.toast('Every canister aboard', '#7dffb0', { milestone: true }); } else g.ui.toast(`+1 part · canister ${n}/${A.plan.cans.length}`, '#7dffb0');
}
export function arkInteract(mode) {
  const A = mode.ark; if (!A?.inside || A.fire || A.log.done || A.clamps.some(c => c.alive)) return null;
  return toLocal(A, mode.player.pos, _l).distanceTo(_v.set(0, 0, CORE)) < 210 ? { type: 'ark' } : null;
}
export function grabCore(mode) {
  const A = mode.ark, g = mode.game, p = mode.player; if (!arkInteract(mode)) return; A.fire = { t: 0, speed: p.st.speed, burnt: false }; A.core.visible = false; g.ui.toast(`Reactor aboard. ${FIRE_LEAD} seconds until it blows. GO!`, '#ff7a4a', { milestone: true }); g.audio.voice(90, 700, 2.6, .16); g.comms.computer?.('hull'); mode.proj.flash(p.pos.clone(), 0xffb45a, 160, .8, 1, true);
}
function burn(mode, A, l, dt) {
  const F = A.fire, p = mode.player, g = mode.game; F.t += dt; const reach = fireReach(F.t, F.speed); F.gap = Math.abs(l.z - CORE) - reach;
  for (const f of A.flames) { const z = Math.max(0, Math.min(LEN, CORE + f.s * Math.max(0, reach - 88))), c = A.plan.center(z), k = A.plan.radius(z) / TR; f.g.visible = F.t > FIRE_LEAD; f.g.position.set(c[0], c[1], z); f.g.scale.set(k * (1 + Math.sin(F.t * 21) * .02), k * (1 + Math.cos(F.t * 17) * .02), 1); f.tongues.forEach((m, n) => { m.rotation.y += dt * (n % 2 ? 1.9 : -1.4) * (1 + n * .4); m.scale.y = 1 + Math.sin(F.t * (9 + n * 4) + n) * .16; }); }
  const s = l.z > CORE ? 1 : -1, z = CORE + s * reach; A.glow.intensity = F.t > FIRE_LEAD ? 1.6 + Math.sin(F.t * 13) * .3 : .5 + Math.sin(F.t * 9) * .4; A.glow.position.copy(arkPoint(A, Math.max(0, Math.min(LEN, z))));
  if ((F.pop = (F.pop || 0) - dt) <= 0) { F.pop = .22; const a = mode.rng.range(0, 6.28), q = Math.max(30, Math.min(LEN - 30, F.t > FIRE_LEAD ? z + s * mode.rng.range(-60, 90) : l.z + mode.rng.range(-300, 300))); mode.proj.flash(arkPoint(A, q, Math.cos(a) * 90, Math.sin(a) * 90), mode.rng.chance(.5) ? 0xffa040 : 0xff5a1a, mode.rng.range(40, 100), .5, 1, true); }
  // It hurts, badly, but the ark never finishes you off: it spits you out singed.
  if (F.gap < 0 && F.t > FIRE_LEAD) { if (!F.burnt) { F.burnt = true; g.ui.toast('You’re in the fire! Boost!', '#ff5a3a'); } const floor = p.st.hullMax * .08; p.shield = Math.max(0, p.shield - p.st.shieldMax * .5 * dt); if (p.hull > floor) p.hull = Math.max(floor, p.hull - p.st.hullMax * .11 * dt); p.lastHit = mode.time; g.ui.damageFlash(); }
}
function leave(mode, A, z) {
  A.inside = false; const g = mode.game, P = g.player, p = mode.player, lvl = mode.sys.level, F = A.fire; if (!F || A.log.done) return;
  A.log.done = true; for (const f of A.flames) f.g.visible = false; A.glow.intensity = 0; for (const s of A.cans) s.m.visible = false; const end = z > CORE ? LEN : 0; for (let i = 0; i < 7; i++) mode.proj.explosion(arkPoint(A, end ? LEN - i * 210 : i * 210, mode.rng.range(-150, 150), mode.rng.range(-150, 150)), 150 + i * 14);
  const margin = Math.max(0, F.gap || 0), bonus = Math.min(.5, margin / 1800), cr = Math.round((320 + lvl * 125) * (1 + (F.burnt ? 0 : bonus))), parts = 8 + lvl; g.addCredits(cr, 'reactor salvage'); P.parts = (P.parts || 0) + parts; g.addXP(120 + lvl * 28, `Out of the ${A.name}`); const item = genItem(mode.rng, { level: lvl + 2, luck: .45 }); if (g.giveItem(item) === false) mode.spawnCrate(p.pos.clone().addScaledVector(p.forward(_v), 160), { item, credits: 0 });
  g.ui.toast(F.burnt ? `Singed, but out · +${parts} parts` : `Clear, with ${Math.round(margin)} m to spare · +${parts} parts`, '#ffd98a', { milestone: true }); g.audio.boom?.(true); g.audio.level(); g.orderProgress('ark'); g.progress('salvager'); g.codexNote(record(P, 'arks', A.name)); if (mode.rng.chance(.3)) g.precursorClue('The ark’s old charts mark a signal'); A.tell = 2.2; g.save(false);
}
// A moment later, what somebody aboard wrote down.
export function arkEpilogue(mode, dt) {
  const A = mode.ark; if (!A || !(A.tell > 0) || (A.tell -= dt) > 0 || mode.game.ui.modal || !mode.player.alive || mode.enemiesNear(2500)) { if (A && A.tell <= 0 && A.tell !== undefined && !A.toldLog) A.tell = 1; return; }
  A.toldLog = true; A.tell = undefined; mode.game.ui.dialog(`The ${A.name}`, 'From the reactor’s memory', `<p class="tablet">${LOGS[A.plan.log]}</p>`, [{ label: 'Close', fn: () => mode.game.ui.close() }]);
}
export function arkText(mode) {
  const A = mode.ark; if (!A?.inside) return null; if (A.fire) return A.fire.t < FIRE_LEAD ? `Get out! ${Math.ceil(FIRE_LEAD - A.fire.t)}` : A.fire.gap > 0 ? `Fire ${Math.round(A.fire.gap / 10) * 10} m behind` : 'IN THE FIRE';
  if (A.log.done) return null; const n = A.clamps.filter(c => c.alive).length, z = toLocal(A, mode.player.pos, _l).z; return Math.abs(z - CORE) < ROOM_HALF + 60 ? n ? `Shoot the reactor clamps · ${n} left` : null : `Reactor ${Math.round(Math.abs(z - CORE) / 10) * 10} m`;
}
export function arkMarks(mode) {
  const A = mode.ark, p = mode.player.pos; if (!A || mode.rift) return [];
  if (!A.inside) { if (A.log.done) return []; const a = arkPoint(A, -60), b = arkPoint(A, LEN + 60), m = a.distanceTo(p) < b.distanceTo(p) ? a : b, d = m.distanceTo(p); return d < 16000 ? [{ name: '⬢ Ark · way in', d, pos: m, c: '#ffb45a' }] : []; }
  const z = toLocal(A, p, _l).z, dir = A.fire ? (z >= CORE ? 1 : -1) : z < CORE ? 1 : -1, next = A.gates.map(G => G.o).filter(o => (o.z - z) * dir > 4 && (A.fire || (o.z - CORE) * (z - CORE) > 0)).sort((a, b) => (a.z - b.z) * dir)[0];
  if (next) { const o = opening(next, mode.time + Math.abs(next.z - z) / Math.max(60, mode.player.vel.length())), m = arkPoint(A, next.z, o[0], o[1]); return [{ name: 'Gate', d: m.distanceTo(p), pos: m, c: '#7dffb0' }]; }
  if (A.fire || A.log.done) { const m = arkPoint(A, dir > 0 ? LEN : 0); return [{ name: 'Way out', d: m.distanceTo(p), pos: m, c: '#7dffb0' }]; }
  return A.clamps.some(c => c.alive) ? [] : [{ name: 'Reactor', d: arkPoint(A, CORE).distanceTo(p), pos: arkPoint(A, CORE), c: '#ffb45a' }];
}
