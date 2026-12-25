// Caverns: every landing has a cave mouth. Inside are species that live nowhere else, veins,
// caches and old things, and at the bottom a heartstone with something large asleep beside it.
// A cavern keeps its shape for good. What's in it comes back after two hours of play.
import { wildSeed } from './garden.js';
import * as THREE from 'three';
import { RNG, hashInts, clamp } from './rng.js';
import { planCavern } from './cavern-plan.js';
import { litMat, glowSprite } from './models.js';
import { TEMPERS } from './fauna.js';
import { cultureWord } from './gen/names.js';
import { genItem } from './gen/items.js';
import { buildPoi } from './pois.js';
import { strandedSpec } from './travelers.js';
import { buildPool } from './fishing.js';
import { mineralState } from './exploration.js';
import { record } from './career.js';
import { Q } from './quality.js';

// What glows down there, chosen to stand out against each world's rock.
const GLOW = { desert: 0x35d6c4, ice: 0xa07bff, jungle: 0x6dff8a, volcanic: 0xff5a2a, toxic: 0xb8ff3a, barren: 0x5a9cff, ocean: 0x3fd8ff, crystal: 0xe066ff };
export const CAVE_PERIOD = 7200;
export const caveKey = (sys, planet) => sys.id + '/' + planet.id;
// What you've already taken from this cavern. Old records are dropped so saves stay small.
export function caveLog(P, key) {
  const now = Math.floor((P.time || 0) / CAVE_PERIOD), all = P.caverns ??= {};
  for (const k of Object.keys(all)) if (all[k].epoch !== now) delete all[k];
  return all[key] ??= { epoch: now, used: [] };
}

export function caveRoster(U, sys, planet) {
  const r = new RNG(hashInts(planet.seed, 8861)), culture = U.species[r.int(0, U.species.length - 1)].culture;
  const plans = { skittish: ['crawler', 'spider'], territorial: ['crawler', 'beast'], predator: ['spider', 'raptor', 'crawler'] };
  const nouns = { skittish: ['blindling', 'glowmite', 'dripper'], territorial: ['delver', 'stonehide', 'burrower'], predator: ['lurcher', 'pale stalker', 'echo hunter'] };
  return ['skittish', 'territorial', 'predator'].map((temper, i) => {
    const w = cultureWord(culture, r, 2);
    return { key: `${sys.id}/${planet.id}/cave/${i}`, name: w[0].toUpperCase() + w.slice(1) + ' ' + r.pick(nouns[temper]), temper, plan: r.pick(plans[temper]), seed: r.int(1, 1e9), scale: r.range(...TEMPERS[temper].scale), herd: TEMPERS[temper].herd };
  });
}

export function makeCavernEnv(game, ground) {
  const { sys, planet, biome } = ground.env, seed = hashInts(planet.seed, 6063), plan = planCavern(seed), P = game.player, level = ground.env.level;
  const log = caveLog(P, caveKey(sys, planet)), roster = caveRoster(game.U, sys, planet);
  const env = {
    type: 'cavern', sys, planet, biome, level, gravity: ground.env.gravity, hazard: 0, ceiling: 5.6, bound: 1e4, boxes: [], zones: [], naturalCover: [], sites: [], towns: null,
    title: `Beneath ${planet.name} · find the heart of the cavern`, plan, roster, log, actors: [], crates: [], deposits: [], pois: [],
    height: plan.floor, collide: plan.collide, blocksShot: plan.blocksShot, surface: { dry: (x, z) => plan.dist(x, z) < -1.6 }, sheltered: () => false,
    onExit: mode => game.leaveCavern(mode),
    build(scene) {
      populate(env, game, new RNG(seed).fork('life'));
      env.update = buildCavern(scene, env, new RNG(seed).fork('art'));
      const back = plan.heading + Math.PI, at = new THREE.Vector3(Math.cos(back) * 5, 0, Math.sin(back) * 5);
      at.y = plan.floor(at.x, at.z);
      const pos = new THREE.Vector3(at.x * .1, 0, at.z * .1); pos.y = plan.floor(pos.x, pos.z);
      return { pos, yaw: Math.atan2(-Math.cos(plan.heading), -Math.sin(plan.heading)), exit: { pos: at, r: 2.6, label: 'Climb back to the surface' } };
    },
  };
  return env;
}

function populate(env, game, r) {
  const { plan, level, roster, log } = env, P = game.player, v = p => new THREE.Vector3(p.x, 0, p.z);
  const halls = plan.main.slice(1), sides = plan.rooms.filter(o => o.kind === 'side'), heart = plan.heart, deep = [...halls, ...sides];
  // The entrance and the heartstone stay clear.
  plan.taken.push({ x: 0, z: 0 }, { x: Math.cos(plan.heading + Math.PI) * 5, z: Math.sin(plan.heading + Math.PI) * 5 }, { x: heart.x, z: heart.z });
  const poi = (kind, room, extra = {}) => { const s = kind === 'heart' ? heart : plan.spot(r, room, 3.2); if (s) env.pois.push({ kind, x: s.x, z: s.z, seed: r.int(1, 1e9), color: env.glow, ...extra }); };
  env.glow = GLOW[env.biome.id] || GLOW.barren;
  poi('heart', heart);
  poi('fungus', plan.rooms[0]);
  for (const o of halls) poi('fungus', o);
  poi('fossil', r.pick(deep)); poi('mural', r.pick(sides.length ? sides : deep)); poi('spring', r.pick(deep));
  if (r.chance(.5)) poi('fossil', r.pick(deep));
  env.pois.forEach((p, i) => { p.i = i; p.used = log.used.includes(i); });
  for (let i = 0, n = r.int(4, 6); i < n; i++) {
    const s = plan.spot(r, r.pick([...deep, heart]), 4, 3.2), commodity = r.weighted([['ore', 3], ['crystal', 3], ['relic', .5]]);
    if (!s) continue;
    const pos = v(s), old = mineralState(P, env, pos), amount = commodity === 'relic' ? 1 : r.int(3, 6) + Math.floor(level / 4);
    env.deposits.push({ pos, commodity, amount, remaining: old?.remaining, total: old?.total, label: { ore: 'Raw Ore', crystal: 'Void Crystals', relic: 'Xeno Relic' }[commodity] });
  }
  for (const o of [...sides, r.pick(halls)]) { const s = plan.spot(r, o, 3.4); if (s) env.crates.push({ pos: v(s), locked: r.chance(.35) ? r.int(1, 3) : 0, level: level + 1 }); }
  const pack = (sp, room, n, id) => { for (let k = 0; k < n; k++) { const s = plan.spot(r, room, 2.2, 3); if (s) env.actors.push({ kind: 'creature', seed: sp.seed, plan: sp.plan, level, team: TEMPERS[sp.temper].team, aggro: 15, name: sp.name, species: sp.key, temper: sp.temper, scale: sp.scale * r.range(.9, 1.1), pack: sp.seed + id, pos: v(s) }); } };
  const [critter, warden, hunter] = roster;
  pack(critter, halls[0], r.int(3, 5), 1);
  halls.slice(1).forEach((o, i) => i % 2 ? pack(warden, o, 2, 10 + i) : pack(hunter, o, r.int(2, 3), 10 + i));
  sides.forEach((o, i) => i % 2 ? pack(critter, o, 3, 30 + i) : pack(warden, o, r.int(1, 2), 30 + i));
  pack(critter, heart, 2, 50);
  if (!log.heart) env.actors.push({ kind: 'creature', seed: warden.seed, plan: 'beast', level: level + 1, team: 'h', aggro: 13, alpha: true, guardian: true, name: warden.name, temper: 'predator', scale: 1.35, pack: 7, pos: new THREE.Vector3(heart.x + Math.cos(plan.heading) * 7, 0, heart.z + Math.sin(plan.heading) * 7) });
  const pr = new RNG(hashInts(env.planet.seed, 6071)), wide = [...deep].sort((a, b) => b.r - a.r)[0], ps = plan.spot(pr, wide, 5.5, 5.2) || plan.spot(pr, heart, 6, 5.2);
  if (ps) env.pois.push({ kind: 'pool', x: ps.x, z: ps.z, seed: pr.int(1, 1e9), n: 'c' });
  if (r.chance(.35) && !log.rescued) { const s = plan.spot(r, r.pick(sides.length ? sides : deep), 3); if (s) env.actors.push({ ...strandedSpec(game.U, r, level, v(s)), lost: true }); }
}

export function takeHeart(mode, p) {
  const g = mode.game, P = g.player, env = mode.env, lvl = env.level;
  if (mode.actors.some(a => a.guardian && a.alive)) return g.ui.toast('The guardian won’t let you near it', '#ff7a5a');
  const cr = 200 + lvl * 90;
  p.used = true; env.log.used.push(p.i); env.log.heart = true;
  g.addCredits(cr, 'heartstone'); g.addXP(90 + lvl * 24, 'Reached the heart of the cavern');
  const it = genItem(mode.rng, { level: lvl + 2, luck: .4 }), at = new THREE.Vector3(p.x + 1.8, 0, p.z + 1.2);
  if (!g.giveItem(it)) mode.addCrate({ pos: at, items: [it], drop: true, level: lvl });
  if (mode.rng.chance(.35)) g.precursorClue('The heartstone holds an old signal');
  g.orderProgress('delve'); g.codexNote(record(P, 'caverns', env.planet.name));
  g.save(false);
}
// Everything else you can use down here.
export function useCave(mode, p) {
  const g = mode.game, lvl = mode.env.level, r = mode.rng;
  if (p.used) return;
  if (p.kind === 'heart') return takeHeart(mode, p);
  if (p.kind === 'fungus') {
    const got = g.addCargo('bio', r.int(1, 3));
    if (!got) return;
    p.mesh.visible = false; g.addXP(6 + lvl, null); g.ui.toast(`Harvested cave bloom · +${got} Xeno Biomatter${wildSeed(mode, true)}`, '#8dff9a');
  } else if (p.kind === 'fossil') {
    const cr = 70 + lvl * 28; g.addCredits(cr, 'fossil record'); g.addXP(20 + lvl * 5, null);
    g.ui.toast(r.pick(['Something enormous, curled up as if asleep', 'It had wings, and nowhere down here to fly', 'Hundreds of small ones, all facing the same way', 'The bones are older than the planet’s oceans']), '#e8dcc0', { milestone: true });
  } else if (p.kind === 'mural') {
    g.addXP(35 + lvl * 8, null);
    if (r.chance(.4)) g.precursorClue('One of the painted stars is a real one');
    else g.ui.toast(r.pick(['A painted ring, and small figures walking into it', 'Seven lights in a line. The last one is scratched out', 'A herd, a hunter, and a ship that looks a little like yours', 'Handprints of four different species, overlapping']), '#ffb86a', { milestone: true });
  }
  p.used = true; mode.env.log.used.push(p.i);
  g.audio.loot(1); g.orderProgress('forage');
}

// ---------------- Building it ----------------
function buildCavern(scene, env, r) {
  const { plan, biome } = env, tint = new THREE.Color(env.glow), base = new THREE.Color(biome.ground[1]).lerp(new THREE.Color(0x585462), .62);
  const hsl = base.getHSL({}); base.setHSL(hsl.h, Math.min(.24, hsl.s), clamp(hsl.l, .19, .27));
  scene.background = new THREE.Color(0x030407);
  scene.fog = new THREE.FogExp2(new THREE.Color(0x05070b).lerp(tint, .03).getHex(), .021);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0x9fb4cc).lerp(tint, .3), new THREE.Color(0x4a4048).lerp(tint, .25), .42));
  const lamp = new THREE.PointLight(0xffe9cc, 11, 22, 1.25); scene.add(lamp);

  // Floor and roof share one outline, pinned to the wall line so there's no gap between them.
  const [x0, z0, x1, z1] = plan.box, C = 1.15, nx = Math.ceil((x1 - x0) / C), nz = Math.ceil((z1 - z0) / C), ids = new Map(), pos = [], col = [], idx = [], c = new THREE.Color();
  const D = (i, j) => { const k = i * 4096 + j; let v = dcache.get(k); if (v === undefined) dcache.set(k, v = plan.dist(x0 + i * C, z0 + j * C)); return v; }, dcache = new Map();
  const vertex = (i, j) => {
    const key = i * 4096 + j; let id = ids.get(key);
    if (id !== undefined) return id;
    let x = x0 + i * C, z = z0 + j * C, d = D(i, j);
    if (d > -.12) { for (let n = 0; n < 3; n++) { const [gx, gz] = plan.slope(x, z); d = plan.dist(x, z); x -= gx * d; z -= gz * d; } d = 0; }
    const fy = plan.floor(x, z), ry = d === 0 ? fy : plan.roof(x, z, d), n = Math.sin(x * 1.7) * Math.sin(z * 1.9) * .5 + Math.sin(x * .35 + z * .4) * .5;
    ids.set(key, id = pos.length / 3);
    pos.push(x, fy, z, x, ry, z);
    c.copy(base).multiplyScalar(.95 + n * .22).lerp(tint, clamp(.1 + d * .05, 0, .1)); col.push(c.r, c.g, c.b);
    c.copy(base).multiplyScalar(.8 + Math.sin(ry * 2.1 + n) * .16); col.push(c.r, c.g, c.b);
    return id;
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    if (Math.min(D(i, j), D(i + 1, j), D(i, j + 1), D(i + 1, j + 1)) >= 0) continue;
    const a = vertex(i, j), b = vertex(i + 1, j), e = vertex(i, j + 1), f = vertex(i + 1, j + 1);
    idx.push(a, e, b, b, e, f, a + 1, b + 1, e + 1, b + 1, f + 1, e + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, litMat({ vertexColors: true, flatShading: true, roughness: .95, metalness: 0, side: THREE.DoubleSide })));

  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), at = new THREE.Vector3();
  const many = (g, m, list) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((t, i) => o.setMatrixAt(i, M.compose(at.set(t[0], t[1], t[2]), q.setFromEuler(e.set(t[6] || 0, t[7] || 0, t[8] || 0)), s.set(t[3], t[4], t[5])))); o.frustumCulled = false; scene.add(o); return o; };
  const stone = litMat({ color: base.clone().multiplyScalar(1.12), flatShading: true, roughness: .92, metalness: 0 });
  // Columns, then hanging and standing stone where nobody walks.
  const cone = new THREE.ConeGeometry(1, 1, 7), col8 = new THREE.CylinderGeometry(1, 1, 1, 9, 7), hang = [], stand = [], glow = [], stems = [];
  for (let i = 0, a = col8.attributes.position; i < a.count; i++) { const y = a.getY(i), k = .72 + Math.abs(y) ** 1.6 * 1.5 + Math.sin(y * 17 + a.getX(i) * 3) * .1 + Math.sin(a.getZ(i) * 5 + y * 9) * .08; a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k); }
  many(col8, stone, plan.posts.map(p => { const f = plan.floor(p.x, p.z), h = plan.roof(p.x, p.z) - f + 1; return [p.x, f + h / 2 - .4, p.z, p.r, h, p.r, 0, p.x, 0]; }));
  for (const p of plan.posts) for (const [y, flip] of [[plan.floor(p.x, p.z) + .5, 0], [plan.roof(p.x, p.z) - .7, Math.PI]]) stand.push([p.x, y, p.z, p.r * 1.7, 1.8, p.r * 1.7, flip]);
  for (const o of plan.rooms) {
    for (let i = 0, n = Math.round(o.r * 2.4); i < n; i++) {
      const a = r.range(0, 6.28), d = Math.sqrt(r.next()) * o.r, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d;
      if (plan.dist(x, z) > -1.5) continue;
      const roof = plan.roof(x, z), L = Math.min(r.range(.6, 2.6), roof - plan.floor(x, z) - 4.2);
      if (L > .4) hang.push([x, roof - L / 2 + .15, z, L * .16 + .05, L, L * .16 + .05, Math.PI]);
    }
    for (let i = 0, n = Math.round(o.r * 3); i < n; i++) { // the foot of the wall
      const a = i / n * 6.28 + r.range(-.1, .1); let x = o.x + Math.cos(a) * o.r, z = o.z + Math.sin(a) * o.r;
      if (plan.dist(x, z) < -1.6) continue; // a tunnel opens here
      const [gx, gz] = plan.slope(x, z), k = plan.dist(x, z) + r.range(.45, 1.1); x -= gx * k; z -= gz * k;
      const f = plan.floor(x, z);
      if (r.chance(.42)) { const h = r.range(.4, 1.7); stand.push([x, f + h / 2 - .1, z, h * .24 + .08, h, h * .24 + .08]); }
      else for (let g = 0, m = r.int(1, 4); g < m; g++) { const h = r.range(.18, .75), u = x + r.range(-.4, .4), w = z + r.range(-.4, .4), b = r.range(.09, .24); stems.push([u, f + h / 2, w, .035, h, .035]); glow.push([u, f + h, w, b, b * (biome.id === 'crystal' || biome.id === 'ice' ? 3 : .62), b, 0, u]); }
    }
  }
  many(cone, stone, hang); many(cone, stone, stand);
  many(new THREE.CylinderGeometry(1, 1.4, 1, 5), litMat({ color: 0x8d8894, roughness: .9 }), stems);
  const shine = litMat({ color: tint, emissive: tint, emissiveIntensity: 1.15, roughness: .5, flatShading: true });
  many(['crystal', 'ice'].includes(biome.id) ? new THREE.OctahedronGeometry(1, 0) : new THREE.SphereGeometry(1, 9, 6, 0, 6.29, 0, 1.75), shine, glow);

  // One light per chamber, nearest the heart first, as many as the graphics preset allows.
  const lit = [plan.heart, ...plan.rooms.filter(o => o !== plan.heart)].slice(0, Q.lights), heartGlow = 0xffc26a;
  for (const o of lit) { const l = new THREE.PointLight(o === plan.heart ? heartGlow : tint, o === plan.heart ? 30 : 15, o.r * 2.3, 1.3); l.position.set(o.x, o.h * .55, o.z); scene.add(l); }
  // Daylight falling through the way out.
  const back = plan.heading + Math.PI, ex = Math.cos(back) * 5, ez = Math.sin(back) * 5, top = plan.roof(ex, ez), foot = plan.floor(ex, ez);
  const day = new THREE.Color(biome.sky), shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.3, top - foot, 20, 1, true), new THREE.MeshBasicMaterial({ color: day, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, fog: false }));
  shaft.position.set(ex, (top + foot) / 2, ez); scene.add(shaft);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), new THREE.MeshBasicMaterial({ color: day.clone().multiplyScalar(1.3), fog: false })); hole.rotation.x = Math.PI / 2; hole.position.set(ex, top - .25, ez); scene.add(hole);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, top - foot, 5), litMat({ color: 0xc8b48a })); rope.position.set(ex, (top + foot) / 2, ez); scene.add(rope);

  for (const p of env.pois) {
    if (p.kind === 'pool') { buildPool(scene, p, plan.floor, env.glow); continue; }
    buildPoi(scene, p, plan.floor(p.x, p.z), []);
    if (p.used && ['fungus', 'heart'].includes(p.kind)) (p.stone || p.mesh).visible = false;
  }
  // Drifting spores.
  const n = Math.round(260 * Math.max(.4, Q.fx)), sp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const o = r.pick(plan.rooms), a = r.range(0, 6.28), d = Math.sqrt(r.next()) * o.r * .9; sp.set([o.x + Math.cos(a) * d, r.range(.4, 4), o.z + Math.sin(a) * d], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const spores = new THREE.Points(sg, new THREE.PointsMaterial({ color: tint, size: .07, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(spores);
  const stone2 = env.pois.find(p => p.kind === 'heart')?.stone;
  return (dt, mode) => {
    const m = mode.me.pos, t = mode.time;
    lamp.position.set(m.x + Math.sin(mode.yaw) * 2.2, m.y + 3.7, m.z + Math.cos(mode.yaw) * 2.2); // over the shoulder, clear of the helmet
    spores.position.set(Math.sin(t * .13) * .7, Math.sin(t * .21) * .35, Math.cos(t * .11) * .7);
    if (stone2) { stone2.rotation.y += dt * .4; stone2.position.y = 1.75 + Math.sin(t * 1.1) * .14; }
    shine.emissiveIntensity = 1.05 + Math.sin(t * .8) * .2;
  };
}
