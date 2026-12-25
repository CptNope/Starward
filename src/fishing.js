// Fishing: pools on every world and one below ground, each with fish found nowhere else. Cast, wait
// for the bite, then reel without snapping the line. Eat the catch, sell it or let it go.
import * as THREE from 'three';
import { RNG, hashInts } from './rng.js';
import { fishRoster, pickFish, weigh, price, poolLog, newFight, fight, fishArt, caught, RARITY, MEALS, MEAL_TIME } from './fishing-rules.js';
import { glowSprite, litMat, fuse } from './models.js';
import { record } from './career.js';

const WATER = { desert: 0x2fa6a0, ice: 0x8fd0f0, jungle: 0x2a7f68, volcanic: 0xff6420, toxic: 0x9ccc38, barren: 0x5a78ae, ocean: 0x2fa8dc, crystal: 0xa866f0 };
export const POOL_R = 3.3, REACH = 5.2;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
export const water = env => env.type === 'cavern' ? env.glow : WATER[env.biome.id] || WATER.barren;
export const roster = env => env.fishes ??= fishRoster(env.game.U, env.sys, env.planet, env.biome.id, env.type === 'cavern');
export const poolKey = (env, p) => `${env.sys.id}/${env.planet.id}/${env.type === 'cavern' ? 'c' : p.n}`;

// Where the pools go: the flattest of a handful of free spots, so the water sits level.
export function placePools(r, count, spot, height) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const tries = []; for (let k = 0; k < 7; k++) { const s = spot(); if (s) tries.push(s); }
    const rough = s => { let lo = 1e9, hi = -1e9; for (let a = 0; a < 10; a++) for (const d of [POOL_R * .5, POOL_R]) { const h = height(s.x + Math.cos(a * .628) * d, s.z + Math.sin(a * .628) * d); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo; };
    const s = tries.map(t => [rough(t), t]).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (s && !out.some(o => Math.hypot(o.x - s.x, o.z - s.z) < 25)) out.push({ kind: 'pool', x: s.x, z: s.z, seed: r.int(1, 1e9), n: i, revealed: i === 0 });
  }
  return out;
}
export function buildPool(scene, p, height, color) {
  let y = -1e9; for (let a = 0; a < 16; a++) for (const d of [0, POOL_R * .6, POOL_R]) y = Math.max(y, height(p.x + Math.cos(a * .3927) * d, p.z + Math.sin(a * .3927) * d));
  const g = new THREE.Group(), r = new RNG(p.seed); y += .05; g.position.set(p.x, y, p.z); p.y = y;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 36), litMat({ color, emissive: color, emissiveIntensity: .28, roughness: .12, metalness: .1, transparent: true, opacity: .86 })); disc.rotation.x = -Math.PI / 2; g.add(disc);
  const deep = new THREE.Mesh(new THREE.CircleGeometry(POOL_R * .72, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(.28), transparent: true, opacity: .55, depthWrite: false })); deep.rotation.x = -Math.PI / 2; deep.position.y = .01; g.add(deep);
  const stone = litMat({ color: 0x6d6a6c, roughness: 1, flatShading: true });
  for (let i = 0; i < 19; i++) { const a = i / 19 * 6.283, d = POOL_R + r.range(-.05, .3), k = r.range(.28, .62), x = Math.cos(a) * d, z = Math.sin(a) * d, low = height(p.x + x, p.z + z) - y, o = new THREE.Mesh(new THREE.DodecahedronGeometry(k, 0), stone); o.position.set(x, low / 2, z); o.scale.set(1, (Math.abs(low) + k * 1.1) / k / 1.4, 1); o.rotation.y = r.range(0, 6); g.add(o); }
  const reed = litMat({ color: new THREE.Color(color).lerp(new THREE.Color(0x4f7a3a), .6), roughness: .8 });
  for (let i = 0; i < 11; i++) { const a = r.range(0, 1.9) + (i > 6 ? 3.3 : 0), h = r.range(.7, 1.7), o = new THREE.Mesh(new THREE.ConeGeometry(.045, h, 4), reed); o.position.set(Math.cos(a) * (POOL_R - .35), h / 2 - .05, Math.sin(a) * (POOL_R - .35)); o.rotation.set(r.range(-.15, .15), 0, r.range(-.15, .15)); g.add(o); }
  fuse(g, [disc, deep]);
  // Shadows of what's down there.
  const dark = new THREE.MeshBasicMaterial({ color: 0x04080c, transparent: true, opacity: .42, depthWrite: false });
  p.shoal = [0, 1, 2, 3].map(i => { const o = new THREE.Mesh(new THREE.CircleGeometry(1, 12), dark); o.scale.set(.11 + i * .02, .34 + i * .07, 1); o.rotation.x = -Math.PI / 2; o.position.y = .025; g.add(o); return { o, r: .7 + i * .55, s: (i % 2 ? -1 : 1) * (.5 - i * .07), a: i * 1.7 }; });
  if (typeof document !== 'undefined') { const l = glowSprite(color, 7, .17); l.position.y = .5; g.add(l); }
  scene.add(g); p.mesh = g; p.pos = new THREE.Vector3(p.x, y, p.z);
}

export const poolLabel = (env, p) => { const left = poolLog(env.game.player, poolKey(env, p)).left(); return left > 0 ? 'Cast a line' : 'The water has gone quiet'; };

// ---------------- Fishing ----------------
export function cast(mode, p) {
  const g = mode.game, log = poolLog(g.player, poolKey(mode.env, p));
  if (log.left() <= 0) return g.ui.toast('Nothing is biting here for now. Try another pool, or come back later', '#9fd8ff');
  const F = mode.fishing = { p, phase: 'cast', t: 0, hits: mode.me.lastHit, held: true, parts: new THREE.Group() };
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.012, .035, 2.5, 6), litMat({ color: 0x8a5a34, roughness: .6 })); rod.geometry.translate(0, 1.25, 0); F.rod = rod;
  F.bob = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 8), litMat({ color: 0xff5a3a, emissive: 0xff3a1a, emissiveIntensity: .5 }));
  F.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(30), 3)), new THREE.LineBasicMaterial({ color: 0xf0f6ff, transparent: true, opacity: .75 })); F.line.frustumCulled = false;
  F.ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); F.ring.rotation.x = -Math.PI / 2;
  F.parts.add(rod, F.bob, F.line, F.ring); mode.scene.add(F.parts);
  // Aim for the far half of the pool.
  _a.set(p.x - mode.me.pos.x, 0, p.z - mode.me.pos.z).normalize();
  F.to = new THREE.Vector3(p.x + _a.x * .8, p.y + .05, p.z + _a.z * .8); mode.yaw = Math.atan2(-_a.x, -_a.z);
  g.audio.voice(900, 260, .3, .06, 'noise');
  if (!g.player.fished) { g.player.fished = true; g.ui.toast('Wait for the float to dip, then press E. Hold to reel, and let go when the fish runs', '#9fe8ff', { milestone: true }); }
}
export function stopFishing(mode, why) {
  const F = mode.fishing; if (!F) return;
  mode.scene.remove(F.parts); F.parts.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  mode.fishing = null; bars(null);
  if (mode.pmesh.userData.gun) mode.pmesh.userData.gun.visible = true;
  if (why) mode.game.ui.toast(why, '#ffb05a');
}
// Holding anything that means "use" or "fire" reels.
function held(inp) { return !!(inp.down('KeyE') || inp.down('Space') || inp.mouse(0) || inp.gpDown(1) || inp.gpDown(0) || inp.gp?.rt > .4); }
const leaving = inp => ['KeyW', 'KeyA', 'KeyS', 'KeyD'].some(k => inp.pressed(k)) || (inp.gp && Math.hypot(inp.gp.lx, inp.gp.ly) > .6);

export function updateFishing(mode, dt) {
  const F = mode.fishing, inp = mode.game.input, g = mode.game, P = g.player, roll = mode.rng;
  if (!F) return;
  F.t += dt; F.age = (F.age || 0) + dt;
  const hold = held(inp), press = hold && !F.held; F.held = hold;
  if (mode.me.lastHit !== F.hits) return stopFishing(mode, 'You drop the line. Something has found you!');
  if (F.age > .5 && leaving(inp)) return stopFishing(mode);
  if (F.phase === 'cast' && F.t > .55) { F.phase = 'wait'; F.t = 0; F.bite = 1.8 + roll.next() * 5; F.fish = pickFish(P, roster(mode.env), roll); splash(mode, .5); }
  else if (F.phase === 'wait') {
    if (press) return stopFishing(mode, 'Too soon. You reel in an empty hook');
    if (F.t > F.bite) { F.phase = 'bite'; F.t = 0; splash(mode, 1); g.audio.tone(990, .09, 'sine', .14); g.audio.tone(1320, .12, 'sine', .12); }
  } else if (F.phase === 'bite') {
    if (press) { F.phase = 'reel'; F.t = 0; F.fight = newFight(F.fish.rarity, roll.int(1, 1e9)); }
    else if (F.t > 1.15) { F.phase = 'wait'; F.t = 0; F.bite = 1.5 + roll.next() * 4; if (!F.missed) { F.missed = true; g.ui.toast('It slipped away. Press E as soon as the float goes under', '#9fd8ff'); } }
  } else if (F.phase === 'reel') {
    const was = F.fight.run > 0; fight(F.fight, dt, hold);
    if (F.fight.run > 0 && !was) splash(mode, 1);
    if ((F.click = (F.click || 0) - dt) < 0 && hold) { F.click = .09; g.audio.tone(200 + F.fight.strain * 420, .025, 'square', .03); }
    if (F.fight.over === 'snapped') return stopFishing(mode, 'The line snapped! Ease off when the fish runs');
    if (F.fight.over === 'lost') return stopFishing(mode, 'It got away. Keep the line moving');
    if (F.fight.over === 'landed') return landed(mode);
  }
  draw(mode, dt);
}
function splash(mode, k) { const F = mode.fishing; F.wave = k; mode.game.audio.voice(520 * k + 200, 140, .22, .07 * k, 'noise'); }

function draw(mode, dt) {
  const F = mode.fishing, me = mode.me.pos, y = mode.yaw, t = mode.time, reel = F.phase === 'reel' ? F.fight : null;
  // Rod from the right hand, bending with the strain.
  _a.set(me.x + Math.cos(y) * .42 - Math.sin(y) * .35, me.y + 1.15, me.z - Math.sin(y) * .42 - Math.cos(y) * .35);
  const swing = F.phase === 'cast' ? Math.sin(Math.min(1, F.t / .55) * Math.PI) * 1.1 : 0, lean = .75 + (reel ? -reel.strain * .35 + Math.sin(t * 30) * .015 * reel.strain : 0) - swing;
  F.rod.position.copy(_a); F.rod.rotation.set(-lean, y, 0, 'YXZ');
  const tip = _b.set(0, 2.5, 0).applyEuler(F.rod.rotation).add(_a);
  const k = F.phase === 'cast' ? Math.min(1, F.t / .55) : 1, run = reel?.run > 0, wob = run ? .55 : reel ? .2 : 0;
  F.bob.position.lerpVectors(me, F.to, k); F.bob.position.y = F.phase === 'cast' ? THREE.MathUtils.lerp(me.y + 1.6, F.to.y, k) + Math.sin(k * Math.PI) * 1.5 : F.to.y + Math.sin(t * 2.2) * .025 - (F.phase === 'bite' ? .13 : 0);
  if (reel) { F.bob.position.lerp(_a.set(me.x - Math.sin(y) * 2, F.to.y, me.z - Math.cos(y) * 2), Math.max(0, reel.reel - .3) * .8); F.bob.position.y = F.to.y - .05; F.bob.position.x += Math.sin(t * (run ? 9 : 4)) * wob; F.bob.position.z += Math.cos(t * (run ? 7 : 3)) * wob; }
  const a = F.line.geometry.attributes.position, sag = reel ? .05 + (1 - reel.strain) * .25 : .55;
  for (let i = 0; i < 10; i++) { const u = i / 9; a.setXYZ(i, tip.x + (F.bob.position.x - tip.x) * u, tip.y + (F.bob.position.y - tip.y) * u - Math.sin(u * Math.PI) * sag, tip.z + (F.bob.position.z - tip.z) * u); }
  a.needsUpdate = true; F.line.material.color.setHSL(.33 * (1 - (reel?.strain || 0)) , reel ? .9 : 0, reel ? .6 : .95);
  F.wave = Math.max(0, (F.wave || 0) - dt * 1.4); const w = F.phase === 'bite' ? (t * 1.6) % 1 : 1 - F.wave; F.ring.position.set(F.bob.position.x, F.to.y, F.bob.position.z); F.ring.scale.setScalar(.2 + w * 1.1); F.ring.material.opacity = F.phase === 'bite' ? .8 * (1 - w) : F.wave * .6;
  bars(reel);
}
export function swimPools(mode, dt) {
  for (const p of mode.env.pois || []) if (p.shoal && p.pos.distanceTo(mode.me.pos) < 60) for (const s of p.shoal) { s.a += s.s * dt * (mode.fishing?.p === p && mode.fishing.phase === 'reel' ? 2.4 : 1); s.o.position.x = Math.cos(s.a) * s.r; s.o.position.z = Math.sin(s.a) * s.r; s.o.rotation.z = -s.a + (s.s > 0 ? 0 : Math.PI); }
}
let el = null;
function bars(G) {
  if (!G) { if (el) el.hidden = true; return; }
  if (!el?.isConnected) { el = document.createElement('div'); el.id = 'reel'; el.innerHTML = '<div><span>Reel</span><i><b></b></i></div><div><span>Line</span><i><b></b></i></div><p></p>'; document.querySelector('#hud').append(el); }
  el.hidden = false; const [r, s] = el.querySelectorAll('b'); r.style.width = G.reel * 100 + '%'; s.style.width = G.strain * 100 + '%'; el.classList.toggle('hot', G.strain > .72); el.classList.toggle('run', G.run > 0); el.querySelector('p').textContent = G.run > 0 ? 'It’s running! Let go' : G.strain > .72 ? 'Ease off' : 'Hold to reel';
}
export function fishingPrompt(mode) {
  const F = mode.fishing, key = mode.game.touch?.active ? 'USE' : mode.game.input.padActive ? 'B' : 'E';
  return F.phase === 'bite' ? `! ${key} · Strike` : F.phase === 'reel' ? null : 'Waiting for a bite… · move to stop';
}

function landed(mode) {
  const g = mode.game, P = g.player, F = mode.fishing, f = F.fish, lvl = mode.env.level, kg = weigh(f, mode.rng), R = RARITY[f.rarity], old = caught(P, f), book = P.fish ??= {}, esc = s => String(s).replace(/[&<>"]/g, '');
  poolLog(P, poolKey(mode.env, F.p)).take();
  const best = !old || kg > old.best; book[f.key] = { name: f.name, rarity: f.rarity, n: (old?.n || 0) + 1, best: Math.max(kg, old?.best || 0) };
  stopFishing(mode); g.audio.loot(f.rarity + 1);
  if (!old) { g.addXP([12, 20, 40, 150][f.rarity] + lvl * [2, 4, 7, 20][f.rarity], null); g.progress('xeno'); }
  if (f.rarity === 3) { g.codexNote(record(P, 'legends', f.name)); if (!old) g.audio.level(); }
  g.orderProgress('fish');
  const cr = price(f, kg, lvl), meal = MEALS[f.meal], set = roster(mode.env), have = set.filter(x => caught(P, x)).length, done = fn => () => { fn(); g.statsChanged(); g.save(false); g.ui.close(); };
  const next = have === set.length ? 'You’ve caught everything in this water.' : have === set.length - 1 && f.rarity < 3 && !caught(P, set.at(-1)) ? 'Something much bigger just moved down there.' : `${have} of ${set.length} caught in this water.`;
  g.ui.dialog(f.name, `<b style="color:${R.color}">${R.name}</b> · ${kg} kg${old ? best ? ' · new best' : ` · best ${old.best} kg` : ' · first catch!'}`, `${fishArt(f)}<p class="muted">${esc(next)}</p>`, [
    { label: `Cook it · ${meal.label}, 15 min`, fn: done(() => { P.meal = { name: f.name, stat: meal.stat, v: meal.v * [1, 1.15, 1.4, 2][f.rarity], label: meal.label, until: (P.time || 0) + MEAL_TIME }; mode.me.hp = mode.ps.hpMax; g.ui.toast('A good hot meal · health restored', '#ffd98a'); }) },
    { label: `Sell it · ${cr} cr`, fn: done(() => g.addCredits(cr, 'fish')) },
    { label: 'Let it go', fn: done(() => { g.addXP(8 + lvl * 2 * (f.rarity + 1), null); g.ui.toast(`${f.name} slips back under`, '#9fe8ff'); }) },
  ]);
}
// The meal wears off.
export function digest(P) { if (!P.meal || (P.time || 0) < P.meal.until) return false; delete P.meal; return true; }
