// Reefs: dive through a blue hole into a sea of its own. Schools of the world's own fish, rays you
// can ride, something vast and gentle overhead, clams to rob, a wreck, and a great pearl in a trench
// where things hunt. Watch your air. What you take grows back after two hours of play.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RNG, hashInts, clamp } from './rng.js';
import { DAMAGE_TYPES } from './data.js';
import { litMat, glowSprite, fuse } from './models.js';
import { genItem } from './gen/items.js';
import { buildPoi } from './pois.js';
import { fishRoster } from './fishing-rules.js';
import { mineralState } from './exploration.js';
import { record } from './career.js';
import { Q } from './quality.js';
import { planReef, reefCast, breathes, REEF_R, REEF_WORLDS, TOP, AIR, BAND } from './reef-plan.js';

const PERIOD = 7200, UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _o = new THREE.Object3D();
// Water, coral and sand for each kind of world.
const LOOK = {
  ocean: { sea: 0x1c86b4, deep: 0x04182c, sand: 0xcdbb8a, coral: [0xff6f61, 0xffb347, 0xe85fa0, 0x8f6bff, 0x49d6c0], weed: 0x3f8f55 },
  jungle: { sea: 0x2a8f7c, deep: 0x05211d, sand: 0x9c9a68, coral: [0xff8a4a, 0xd7e04a, 0x5fd08a, 0xff5f8f, 0x3fb8c8], weed: 0x4c9a3a },
  ice: { sea: 0x5aa4cc, deep: 0x0a1f3a, sand: 0xb8ccd8, coral: [0xe8f6ff, 0xa6c8ff, 0xc7a8ff, 0x7fe0ff, 0xffc0dc], weed: 0x6a94a0 },
  toxic: { sea: 0x5f7c30, deep: 0x141c08, sand: 0x7d7a44, coral: [0xe6ff5a, 0xff9a3a, 0x9a5fe0, 0x4fe08a, 0xff5a7a], weed: 0x8aa02e },
  desert: { sea: 0x2fa3a8, deep: 0x06262e, sand: 0xe0b878, coral: [0xff7a4a, 0xffd05a, 0xd95a8a, 0x5ad0c0, 0xffffff], weed: 0x7a9a4a },
  crystal: { sea: 0x6a5ac0, deep: 0x140c34, sand: 0xa79ac8, coral: [0xff7ae0, 0x7affea, 0xb48aff, 0xfff07a, 0x7aa8ff], weed: 0x6a7ac0 },
};
export const hasReef = biome => REEF_WORLDS.includes(biome.id);
export const reefKey = (sys, planet) => sys.id + '/' + planet.id;
export function reefLog(P, key) {
  const now = Math.floor((P.time || 0) / PERIOD), all = P.reefs ??= {};
  for (const k of Object.keys(all)) if (all[k].epoch !== now) delete all[k];
  return all[key] ??= { epoch: now, used: [], clams: [] };
}
const seen = (P, name) => !!P.codex?.reef?.includes(name);
export const reefTally = (P, env) => [env.life.filter(s => seen(P, s.name)).length, env.life.length];

// ---------------- The way down ----------------
export function buildBlueHole(scene, p, height, biome) {
  const R = 4.2, L = LOOK[biome.id] || LOOK.ocean, g = new THREE.Group(), r = new RNG(p.seed); let y = -1e9;
  for (let a = 0; a < 16; a++) for (const d of [0, R * .6, R]) y = Math.max(y, height(p.x + Math.cos(a * .3927) * d, p.z + Math.sin(a * .3927) * d));
  y += .06; g.position.set(p.x, y, p.z);
  const disc = (s, c, up, o = 1) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R * s, 40), new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o })); m.rotation.x = -Math.PI / 2; m.position.y = up; g.add(m); };
  disc(1, new THREE.Color(L.sea).lerp(new THREE.Color(0xffffff), .25), 0); disc(.82, L.sea, .012); disc(.6, new THREE.Color(L.sea).lerp(new THREE.Color(L.deep), .5), .024); disc(.4, L.deep, .036);
  const stone = litMat({ color: new THREE.Color(biome.ground[1]).lerp(new THREE.Color(0x77747a), .5), roughness: 1, flatShading: true });
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, k = r.range(.4, .85), d = R + r.range(.05, .45), x = Math.cos(a) * d, z = Math.sin(a) * d, low = height(p.x + x, p.z + z) - y, o = new THREE.Mesh(new THREE.DodecahedronGeometry(k, 0), stone); o.position.set(x, low / 2, z); o.scale.set(1, (Math.abs(low) + k * 1.1) / (k * 1.6), 1); o.rotation.y = r.range(0, 3); g.add(o); }
  fuse(g);
  if (typeof document !== 'undefined') { const l = glowSprite(L.sea, 13, .32); l.position.y = 1; g.add(l); }
  scene.add(g); p.mesh = g; p.pos = new THREE.Vector3(p.x, y, p.z);
}

// ---------------- The place ----------------
export function makeReefEnv(game, ground) {
  const { sys, planet, biome } = ground.env, seed = hashInts(planet.seed, 9090), plan = planReef(seed), P = game.player, level = ground.env.level, log = reefLog(P, reefKey(sys, planet));
  const cast = reefCast(game.U, sys, planet), fish = fishRoster(game.U, sys, planet, biome.id).filter(f => f.rarity < 3), iced = biome.id === 'ice';
  const env = {
    type: 'reef', swim: true, solo: true, sys, planet, biome, level, gravity: 1, hazard: 0, bound: REEF_R, boxes: [], zones: [], naturalCover: [], sites: [], towns: null, iced,
    title: `Below ${planet.name} · Space rises, C sinks, or swim where you look`, plan, log, cast, fish, look: LOOK[biome.id] || LOOK.ocean,
    life: [...fish.map(f => ({ name: f.name, fish: f })), ...Object.values(cast)], actors: [], crates: [], deposits: [], pois: [], clams: [], targets: [],
    height: plan.floor, collide: plan.collide, blocksShot: plan.blocksShot, surface: { dry: () => true, mainland: () => true }, sheltered: () => false,
    objective: () => { const [n, of] = reefTally(P, env); return `Reef life ${n}/${of}${log.pearl ? '' : ' · great pearl in the trench'}`; },
    onExit: mode => game.leaveReef(mode),
    build(scene, mode) {
      populate(env, game, new RNG(seed).fork('life')); env.update = buildReef(scene, env, new RNG(seed).fork('art'), mode);
      mode.air = 1; mode.swimV = new THREE.Vector3();
      return { pos: new THREE.Vector3(0, -3.4, 0), yaw: Math.atan2(-Math.cos(plan.heading), -Math.sin(plan.heading)), exit: { pos: new THREE.Vector3(0, -1.8, 0), r: 4.2, label: 'Climb out' } };
    },
  };
  return env;
}
function populate(env, game, r) {
  const { plan, log, level } = env, P = game.player, v = (p, up = 0) => new THREE.Vector3(p.x, plan.floor(p.x, p.z) + up, p.z), deep = (x, z) => plan.floor(x, z) < -20;
  for (let i = 0; i < 8; i++) { const s = plan.spot(r, { gap: 3.4, max: 78 }); if (s) env.clams.push({ i, pos: v(s), t: r.range(0, 7), yaw: r.range(0, 6.28), taken: log.clams.includes(i), open: 0 }); }
  for (const kind of ['fossil', 'mural']) { const s = plan.spot(r, { gap: 4.5, max: 76 }); if (s) env.pois.push({ kind, x: s.x, z: s.z, seed: r.int(1, 1e9), color: 0x7fe6ff }); }
  env.pois.forEach((p, i) => { p.i = i; p.used = log.used.includes(i); });
  for (let i = 0; i < 6; i++) {
    const s = plan.spot(r, { gap: 3.6, max: 80, test: i < 3 ? deep : undefined }), commodity = r.weighted([['ore', 3], ['crystal', 3], ['relic', .4]]); if (!s) continue;
    const pos = v(s), old = mineralState(P, env, pos); env.deposits.push({ pos, commodity, amount: commodity === 'relic' ? 1 : r.int(3, 6) + Math.floor(level / 4), remaining: old?.remaining, total: old?.total, label: { ore: 'Raw Ore', crystal: 'Void Crystals', relic: 'Xeno Relic' }[commodity] });
  }
  const w = plan.wreck, c = Math.cos(w.yaw), s = Math.sin(w.yaw);
  for (const [x, z, locked] of [[4.4, -3, r.chance(.5) ? r.int(1, 3) : 0], [-4.6, 5, 0]]) env.crates.push({ pos: v({ x: w.x + x * c + z * s, z: w.z - x * s + z * c }), locked, level: level + 1 });
  { const o = plan.spot(r, { gap: 4, max: 80, test: deep }); if (o) env.crates.push({ pos: v(o), locked: 0, level: level + 1 }); }
}

// ---------------- Shapes ----------------
const paint = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color(color); for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
const move = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
const hsl = (h, s, l) => new THREE.Color().setHSL((h + 1) % 1, s, l);
const merge = list => { const g = mergeGeometries(list); g.computeVertexNormals(); return g; };
// Nose along +z.
function fishGeo({ look: l }) {
  const body = hsl(l.hue, .75, .55), trim = hsl(l.hue2, .8, .6), len = l.long * .5, parts = [paint(move(new THREE.SphereGeometry(1, 8, 6), 0, 0, 0, 0, 0, 0, .2, .34 * l.tall, len * .5), body), paint(move(new THREE.SphereGeometry(1, 7, 5), 0, -.07 * l.tall, len * .06, 0, 0, 0, .17, .29 * l.tall, len * .4), body.clone().lerp(new THREE.Color(0xffffff), .45))];
  const fin = (x, y, z, rx, sy, sz, rz = 0) => parts.push(paint(move(new THREE.ConeGeometry(1, 1, 4), x, y, z, rx, 0, rz, .03, sy, sz), trim));
  fin(0, .13, -len * .62, .9, .42, .16); fin(0, -.13, -len * .62, 2.2, .42, .16); fin(0, .34 * l.tall, -.02, -.4, .34 * l.fin, .22); fin(.2, -.05, .1, 2.3, .28 * l.fin, .1, .8); fin(-.2, -.05, .1, 2.3, .28 * l.fin, .1, -.8);
  if (l.marks) for (let i = 0; i < l.marks; i++) { const z = len * (.22 - i * .2), w = Math.sqrt(Math.max(.1, 1 - (z / len / .5) ** 2)); parts.push(paint(move(new THREE.SphereGeometry(1, 7, 5), 0, 0, z, 0, 0, 0, .205 * w, .35 * l.tall * w, .045), trim)); }
  for (const x of [-1, 1]) parts.push(paint(new THREE.SphereGeometry(.045, 5, 4).translate(x * .13, .07, len * .33), 0x0a0a10));
  return merge(parts);
}
const wingGeo = (span, chord, color, thick) => { // a flat wing that can be bent in the update
  const g = new THREE.PlaneGeometry(span * 2, chord * 2, 14, 6).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = Math.min(1, Math.abs(p.getX(i)) / span), k = Math.pow(1 - u, .75); p.setZ(i, p.getZ(i) * k - u * chord * .35); p.setY(i, thick * (1 - u) ** 2 * Math.max(0, 1 - (p.getZ(i) / chord) ** 2)); }
  g.userData.rest = p.array.slice(); g.computeVertexNormals(); return new THREE.Mesh(g, litMat({ color, roughness: .6, side: THREE.DoubleSide }));
};
function rayMesh(c, s) {
  const g = new THREE.Group(), col = hsl(c.hue, .45, .34), top = wingGeo(3.4 * s, 1.9 * s, col, .5 * s), low = wingGeo(3.3 * s, 1.8 * s, col.clone().lerp(new THREE.Color(0xffffff), .6), -.4 * s); low.position.y = -.05; g.add(top, low); g.wings = [top, low]; g.span = 3.4 * s;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.09 * s, 4 * s, 5), top.material); tail.rotation.x = -Math.PI / 2; tail.position.z = -3.2 * s; g.add(tail);
  for (const x of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.13 * s, .9 * s, 5), top.material); h.rotation.x = Math.PI / 2; h.position.set(x * .5 * s, 0, 1.9 * s); g.add(h); }
  const spots = new THREE.MeshBasicMaterial({ color: hsl(c.hue + .45, .9, .7) }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, d = new THREE.Mesh(new THREE.CircleGeometry(.1 * s, 7), spots); d.rotation.x = -Math.PI / 2; d.position.set(Math.cos(a) * .9 * s, .4 * s, Math.sin(a) * .7 * s); g.add(d); }
  return g;
}
function giantMesh(c) {
  const g = new THREE.Group(), col = hsl(c.hue * .2 + .52, .32, .3), pale = col.clone().lerp(new THREE.Color(0xe8f0f4), .55), mat = litMat({ vertexColors: true, roughness: .8 }), parts = [];
  const prof = [[0, .1], [.08, .55], [.22, .92], [.4, 1], [.6, .78], [.78, .42], [.92, .2], [1, .1]]; const lathe = new THREE.LatheGeometry(prof.map(([u, w]) => new THREE.Vector2(w * 2.7, (u - .4) * 24)), 14).rotateX(-Math.PI / 2);
  const p = lathe.attributes.position, cc = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = p.getY(i) < -.6 ? pale : col; cc.set([k.r, k.g, k.b], i * 3); } lathe.setAttribute('color', new THREE.BufferAttribute(cc, 3)); lathe.deleteAttribute('uv'); lathe.computeVertexNormals(); g.add(new THREE.Mesh(lathe.toNonIndexed(), Object.assign(mat, { side: THREE.DoubleSide })));
  for (let i = 0; i < 7; i++) parts.push(paint(move(new THREE.ConeGeometry(.35, 1.6 - i * .13, 4), 0, 2.6 - Math.max(0, i - 2) * .32, -i * 1.7 + 1, -.6), col));
  g.add(new THREE.Mesh(merge(parts), mat));
  g.fins = [-1, 1].map(x => { const f = new THREE.Mesh(paint(move(new THREE.SphereGeometry(1, 8, 5), x * 2.9, 0, 0, 0, 0, 0, 3, .16, .95), col), mat), h = new THREE.Group(); h.add(f); h.position.set(x * 2, -1, 4.4); h.rotation.y = x * .45; g.add(h); return h; });
  g.fluke = new THREE.Group(); g.fluke.position.z = -14; for (const x of [-1, 1]) g.fluke.add(new THREE.Mesh(paint(move(new THREE.SphereGeometry(1, 8, 5), x * 1.9, 0, -.9, 0, x * .5, 0, 2.2, .14, .8), col), mat)); g.add(g.fluke);
  const glow = new THREE.MeshBasicMaterial({ color: hsl(c.hue + .1, .9, .7) }); for (const x of [-1, 1]) for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 5), glow); const z = 5 - i * 1.6; d.position.set(x * 2.55 * Math.min(1, 1.05 - Math.abs(z) * .045), .5, z); g.add(d); }
  return g;
}
function hunterMesh(c) {
  const g = new THREE.Group(), col = hsl(c.hue, .3, .17), mat = litMat({ color: col, roughness: .5, flatShading: true }); g.eyes = new THREE.MeshBasicMaterial({ color: 0xffe07a, toneMapped: false }); g.segs = [];
  for (let i = 0; i < 9; i++) { const w = i === 0 ? .52 : .46 * (1 - i / 10.5), m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat); m.scale.set(w * .8, w, .56); g.add(m); g.segs.push(m); if (i && i < 8) { const f = new THREE.Mesh(new THREE.ConeGeometry(.3, 1, 4), mat); f.scale.x = .1; f.position.y = 1.2; f.rotation.x = -.5; m.add(f); } }
  const teeth = new THREE.MeshBasicMaterial({ color: 0xf2ead2 }); for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(.07, .5, 4), teeth); t.position.set((i % 3 - 1) * .5, i < 3 ? -.25 : -.7, .85); t.rotation.x = i < 3 ? Math.PI : 0; g.segs[0].add(t); }
  for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.17, 6, 5), g.eyes); e.position.set(x * .7, .42, .5); g.segs[0].add(e); }
  return g;
}

// ---------------- Building it ----------------
function buildReef(scene, env, r, mode) {
  const { plan, look, biome, cast } = env, sea = new THREE.Color(look.sea), abyss = new THREE.Color(look.deep), time = { value: 0 }, fx = {};
  scene.background = sea.clone(); scene.fog = new THREE.FogExp2(sea.getHex(), .019);
  const sky = new THREE.HemisphereLight(sea.clone().lerp(new THREE.Color(0xffffff), .6), new THREE.Color(look.sand).lerp(abyss, .5), 1.05), sun = new THREE.DirectionalLight(0xfff4dc, 1.5); sun.position.set(12, 40, 8); scene.add(sky, sun);
  const lamp = new THREE.PointLight(0xeaf6ff, 0, 26, 1.1); scene.add(lamp);
  const caustic = m => { m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;uniform float uT;').replace('#include <fog_fragment>', 'vec2 q=vSea.xz*.55;float k=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.3+uT*.7),cos(q.x*1.2-uT*.6));k+=1./(.35+abs(sin(q.x+q.y+uT*.4))*6.);}\ngl_FragColor.rgb*=1.+pow(k*.33,1.6)*.75*smoothstep(-30.,-6.,vSea.y);\n#include <fog_fragment>'); }; m.customProgramCacheKey = () => 'reef-caustic'; return m; };
  // The sea bed
  const N = 104, geo = new THREE.PlaneGeometry(REEF_R * 2.1, REEF_R * 2.1, N, N).rotateX(-Math.PI / 2), pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color(), sand = new THREE.Color(look.sand), rock = sand.clone().lerp(new THREE.Color(0x4a4a55), .6);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), y = plan.floor(x, z); pos.setY(i, y); const n = Math.sin(x * .3) * Math.sin(z * .27) * .5 + .5, wall = clamp((Math.hypot(x, z) - REEF_R + 18) / 10, 0, 1); c.copy(sand).lerp(rock, clamp(n * .4 + wall, 0, 1)).multiplyScalar(clamp(1.05 + y * .011, .55, 1)); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); scene.add(new THREE.Mesh(geo, caustic(litMat({ vertexColors: true, roughness: 1 }))));
  // The surface from below: bright straight up, fading into the haze.
  const top = new THREE.Mesh(new THREE.PlaneGeometry(REEF_R * 2.6, REEF_R * 2.6).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uT: time, uSea: { value: sea }, uIce: { value: env.iced ? 1 : 0 } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: 'varying vec3 w;uniform float uT;uniform vec3 uSea;uniform float uIce;void main(){float d=distance(w,cameraPosition);vec2 q=w.xz*.35;float k=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.4+uT*.8),cos(q.x*1.3-uT*.7));k+=1./(.4+abs(sin(q.x+q.y))*5.);}k*=.33;float hole=1.-smoothstep(4.,7.,length(w.xz));vec3 lit=mix(uSea*1.25,vec3(1.),clamp(k*.55,0.,.8));vec3 ice=mix(uSea*.75,vec3(.86,.95,1.),.35+.2*sin(w.x*.35)*sin(w.z*.3)+.12*k);vec3 c=mix(lit,ice,uIce*(1.-hole));c=mix(c,vec3(.92,.98,1.),hole*.62);gl_FragColor=vec4(mix(uSea,c,exp(-d*d*.00055)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', side: THREE.DoubleSide })); scene.add(top);
  // Light falling through the hole.
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), shafts = [];
  for (let i = 0; i < 7; i++) { const w = r.range(.5, 1.4), h = r.range(9, 15), m = new THREE.Mesh(new THREE.CylinderGeometry(w * .5, w * 1.8, h, 8, 1, true), shaftMat); const a = i / 7 * 6.28, d = i ? r.range(1.5, 4) : 0; m.position.set(Math.cos(a) * d, -h / 2, Math.sin(a) * d); m.rotation.set(r.range(-.12, .12), 0, r.range(-.12, .12)); scene.add(m); shafts.push(m); }
  const many = (g, m, list, tinted) => { if (!list.length) return null; const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((t, i) => { _o.position.set(t.x, t.y, t.z); _o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0); _o.scale.set(t.sx ?? t.s, t.sy ?? t.s, t.sz ?? t.s); _o.updateMatrix(); o.setMatrixAt(i, _o.matrix); if (tinted) o.setColorAt(i, c.set(t.c)); }); o.frustumCulled = false; scene.add(o); return o; };
  // Sea stacks, stepped and leaning a little, and boulders.
  const stone = caustic(litMat({ color: rock.clone().multiplyScalar(1.05), roughness: 1, flatShading: true })), blocks = [];
  for (const o of plan.posts) { const h = o.top - o.base; for (let i = 0; i < 6; i++) { const u = i / 5; blocks.push({ x: o.x + r.range(-.3, .3), y: o.base + u * h * .92, z: o.z + r.range(-.3, .3), sx: o.r * (1.12 - u * .28), sy: h * .17, sz: o.r * (1.12 - u * .28), ry: r.range(0, 6) }); } }
  const free = (rad = 0) => { for (let i = 0; i < 20; i++) { const a = r.range(0, 6.283), d = Math.sqrt(r.next()) * (REEF_R - 12), x = Math.cos(a) * d, z = Math.sin(a) * d; if (plan.posts.every(o => Math.hypot(o.x - x, o.z - z) > o.r + rad) && !env.clams.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 2.4 + rad) && plan.taken.every(o => Math.hypot(o.x - x, o.z - z) > Math.min(o.r, 2.4))) return { x, z, y: plan.floor(x, z) }; } return null; };
  for (let i = 0; i < 90; i++) { const p = free(), k = r.range(.4, 1.7); if (p) blocks.push({ ...p, sx: k * r.range(.8, 1.4), sy: k * .7, sz: k, ry: r.range(0, 6) }); }
  many(new THREE.DodecahedronGeometry(1, 1), stone, blocks);
  // Coral grows in clumps: branches, brains, fans and tubes. Thickest on the bright shelf.
  const kinds = { branch: [], brain: [], fan: [], tube: [] }, names = Object.keys(kinds);
  for (let i = 0; i < 120; i++) {
    const p = free(); if (!p || (p.y < -24 && r.chance(.75))) continue; const hue = r.pick(look.coral), kind = r.pick(names);
    for (let k = 0, n = r.int(3, 7); k < n; k++) { const x = p.x + r.range(-2.2, 2.2), z = p.z + r.range(-2.2, 2.2), s = r.range(.55, 1.5); if (env.clams.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 2.2)) continue; kinds[r.chance(.75) ? kind : r.pick(names)].push({ x, z, y: plan.floor(x, z) - .08, s, ry: r.range(0, 6.28), c: r.chance(.7) ? hue : r.pick(look.coral) }); }
  }
  for (const o of plan.posts) for (let i = 0; i < 9; i++) { const a = r.range(0, 6.28); kinds[r.pick(['brain', 'tube', 'branch'])].push({ x: o.x + Math.cos(a) * o.r * .6, z: o.z + Math.sin(a) * o.r * .6, y: o.top - .5, s: r.range(.5, 1.1), ry: a, c: r.pick(look.coral) }); }
  const twig = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, l = .7 + (i % 3) * .28; twig.push(move(new THREE.CylinderGeometry(.045, .1, l, 5), Math.cos(a) * .2, l / 2, Math.sin(a) * .2, Math.sin(a) * .5, 0, -Math.cos(a) * .5)); }
  const tubes = []; for (let i = 0; i < 5; i++) { const a = i * 1.3, l = .5 + (i % 3) * .35; tubes.push(new THREE.CylinderGeometry(.17, .11, l, 7, 1, true).translate(Math.cos(a) * .24, l / 2, Math.sin(a) * .24)); }
  const brain = new THREE.IcosahedronGeometry(.6, 2), bp = brain.attributes.position; for (let i = 0; i < bp.count; i++) { const n = 1 + .09 * Math.sin(bp.getX(i) * 19) * Math.cos(bp.getZ(i) * 17); bp.setXYZ(i, bp.getX(i) * n, Math.max(-.1, bp.getY(i) * n * .8), bp.getZ(i) * n); }
  const fan = new THREE.CircleGeometry(.95, 14, 0, Math.PI).translate(0, .1, 0), coralMat = () => caustic(litMat({ color: 0xffffff, roughness: .75, side: THREE.DoubleSide, flatShading: true }));
  many(merge(twig), coralMat(), kinds.branch, true); many(brain, coralMat(), kinds.brain, true); many(fan, coralMat(), kinds.fan, true); many(merge(tubes), coralMat(), kinds.tube, true);
  // Weed that leans with the swell.
  const blades = [], weedGeo = new THREE.PlaneGeometry(.42, 1, 1, 8).translate(0, .5, 0);
  for (let i = 0; i < 26; i++) { const p = free(1); if (!p || p.y < -26) continue; for (let k = 0, n = r.int(8, 15); k < n; k++) { const x = p.x + r.range(-2.6, 2.6), z = p.z + r.range(-2.6, 2.6), y = plan.floor(x, z); blades.push({ x, y, z, sx: r.range(.7, 1.3), sy: Math.min(-y - 1.5, r.range(3, 9)), sz: 1, ry: r.range(0, 3.1) }); } }
  const weed = litMat({ color: look.weed, side: THREE.DoubleSide, roughness: .8 }); weed.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.4+instanceMatrix[3].z*.3;transformed.x*=1.-position.y*.6;transformed.x+=sin(uT*.9+ph+position.y*3.)*.55*position.y;transformed.z+=cos(uT*.7+ph+position.y*2.6)*.6*position.y;'); }; weed.customProgramCacheKey = () => 'reef-weed'; many(weedGeo, weed, blades);
  buildWreck(scene, env, r);
  for (const p of env.pois) buildPoi(scene, p, plan.floor(p.x, p.z), []);

  // Vents and their bubbles.
  // Counted by the graphics preset, so they draw from a stream of their own.
  const dust = new RNG(env.planet.seed), lip = [], bub = [], B = Math.round(34 * Math.max(.5, Q.fx)); for (const v of plan.vents) { const y = plan.floor(v.x, v.z); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; lip.push({ x: v.x + Math.cos(a) * 1.1, y: y + .1, z: v.z + Math.sin(a) * 1.1, s: r.range(.4, .7), ry: a }); } for (let i = 0; i < B; i++) bub.push([v.x, y, v.z, dust.range(0, 6.28), dust.range(.2, 2.4), i / B * 12, dust.range(2, 3.4), dust.range(.05, .2)]); const g = glowSprite(0xd8fbff, 6, .3); g.position.set(v.x, y + 1.4, v.z); scene.add(g); }
  many(new THREE.DodecahedronGeometry(1, 0), stone, lip);
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: .55, depthWrite: false }), bub.length); bubbles.frustumCulled = false; scene.add(bubbles);
  // Clams
  const shell = litMat({ color: new THREE.Color(look.coral[3]).lerp(new THREE.Color(0xd8d0e0), .55), roughness: .7, side: THREE.DoubleSide, flatShading: true }), flesh = litMat({ color: look.coral[2], emissive: look.coral[2], emissiveIntensity: .25, roughness: .5 }), half = new THREE.SphereGeometry(1.15, 14, 5, 0, 6.283, 0, 1.45), hp = half.attributes.position;
  for (let i = 0; i < hp.count; i++) { const a = Math.atan2(hp.getZ(i), hp.getX(i)), k = 1 + Math.sin(a * 11) * .05; hp.setXYZ(i, hp.getX(i) * k, hp.getY(i) * .5, hp.getZ(i) * k); } half.computeVertexNormals();
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfff6ee, emissive: 0xffe6f4, emissiveIntensity: .65, roughness: .15, metalness: .1 });
  for (const o of env.clams) { const g = new THREE.Group(), low = new THREE.Mesh(half, shell), meat = new THREE.Mesh(new THREE.SphereGeometry(.95, 12, 6), flesh); g.position.copy(o.pos); g.rotation.y = o.yaw; low.rotation.x = Math.PI; low.position.y = .55; meat.scale.y = .22; meat.position.y = .5; o.lid = new THREE.Group(); o.lid.position.set(0, .55, -1.05); const lid = new THREE.Mesh(half, shell); lid.position.z = 1.05; o.lid.add(lid); o.pearl = new THREE.Mesh(new THREE.SphereGeometry(.27, 14, 10), pearlMat); o.pearl.position.set(0, .82, .15); o.pearl.visible = !o.taken; g.add(low, meat, o.lid, o.pearl); o.glow = glowSprite(0xffe6f4, 2.6, 0); o.glow.position.copy(o.pearl.position); g.add(o.glow); scene.add(g); }
  // The great pearl on its pedestal of coral.
  const H = plan.heart, hy = plan.floor(H.x, H.z), great = env.great = { pos: new THREE.Vector3(H.x, hy + 2, H.z), taken: !!env.log.pearl, mesh: new THREE.Mesh(new THREE.SphereGeometry(.85, 22, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfe6ff, emissiveIntensity: .9, roughness: .1 })) };
  great.mesh.position.copy(great.pos); great.halo = glowSprite(0xbfe6ff, 11, .7); great.halo.position.copy(great.pos); scene.add(great.mesh, great.halo); great.mesh.visible = great.halo.visible = !great.taken;
  { const horn = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; horn.push({ x: H.x + Math.cos(a) * 1.7, y: hy + 1, z: H.z + Math.sin(a) * 1.7, sx: .3, sy: r.range(2.4, 4), sz: .3, rx: -Math.sin(a) * .35, rz: Math.cos(a) * .35 }); } many(new THREE.ConeGeometry(1, 1, 6), stone, horn); }
  if (Q.lights > 2) { great.light = new THREE.PointLight(0xbfe6ff, great.taken ? 0 : 13, 24, 1.1); great.light.position.copy(great.pos).setY(great.pos.y + 1.5); scene.add(great.light); }

  // ---- Life ----
  const L = env.living = { schools: [], rays: [], jelly: [], hunters: [] }, fishMat = litMat({ vertexColors: true, roughness: .45, side: THREE.DoubleSide, emissive: 0x20303a, emissiveIntensity: .5 });
  env.fish.forEach((f, i) => { for (let k = 0; k < (f.rarity ? 1 : 2); k++) { const n = [22, 14, 8][f.rarity], big = [.8, 1.15, 1.9][f.rarity] * r.range(.9, 1.1), m = new THREE.InstancedMesh(fishGeo(f), fishMat, n); m.frustumCulled = false; scene.add(m); const home = plan.at(f.rarity === 2 ? r.range(15, 55) : r.range(-40, 35), r.range(-45, 45)); L.schools.push({ f, m, n, big, home, R: r.range(9, 20), a: r.range(0, 6.28), w: r.sign() * r.range(.06, .13), up: r.range(2.5, 6), scare: 0, c: new THREE.Vector3(), each: Array.from({ length: n }, () => [r.range(-1, 1), r.range(-.5, .5), r.range(-1, 1), r.range(0, 6.28), r.range(.8, 1.2)]) }); } });
  for (let i = 0; i < 3; i++) { const m = rayMesh(cast.ray, r.range(.85, 1.15)); scene.add(m); L.rays.push({ m, a: i * 2.094 + r.range(-.2, .2), pos: new THREE.Vector3(), t: r.range(0, 6) }); }
  L.giant = { m: giantMesh(cast.giant), a: r.range(0, 6.28), pos: new THREE.Vector3(), song: 9 }; scene.add(L.giant.m);
  const bell = new THREE.SphereGeometry(1, 14, 7, 0, 6.283, 0, 1.75), jc = hsl(cast.jelly.hue, .85, .68), bm = new THREE.MeshBasicMaterial({ color: jc, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }), tm = new THREE.MeshBasicMaterial({ color: jc.clone().lerp(new THREE.Color(0xffffff), .4), transparent: true, opacity: .55, depthWrite: false }), arms = []; for (let i = 0; i < 7; i++) arms.push(new THREE.CylinderGeometry(.03, .012, 3.2, 4).translate(Math.cos(i * .9) * .55, -1.5, Math.sin(i * .9) * .55)); const armGeo = merge(arms);
  for (let i = 0; i < 18; i++) { const base = plan.at(r.range(8, 74), r.range(-46, 46)); if (Math.hypot(base.x, base.z) > 80) continue; const g = new THREE.Group(), b = new THREE.Mesh(bell, bm), s = r.range(.6, 1.15); b.scale.y = .75; g.add(b, new THREE.Mesh(armGeo, tm)); const gl = glowSprite(jc.getHex(), 4.5, .35); g.add(gl); g.scale.setScalar(s); scene.add(g); L.jelly.push({ m: g, b, s, base, y: r.range(.25, .8), t: r.range(0, 20), pos: new THREE.Vector3(), hit: -9 }); }
  for (let i = 0; i < 3; i++) L.hunters.push(hunter(env, scene, cast.hunter, i, r));
  env.targets = L.hunters.map(h => h.part);
  // Motes
  const n = Math.round(420 * Math.max(.4, Q.fx)), sp = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) sp[i] = dust.range(-22, 22); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const motes = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xeafcff, size: .055, transparent: true, opacity: .5, depthWrite: false })); motes.frustumCulled = false; scene.add(motes);

  return (dt, m) => {
    const t = time.value = m.time, me = m.me.pos, cam = m.camera.position, k = clamp((-cam.y - 7) / 27, 0, 1);
    scene.fog.color.copy(sea).lerp(abyss, k * .9); scene.background.copy(scene.fog.color); scene.fog.density = .019 + k * .007; sky.intensity = 1.05 - k * .62; sun.intensity = 1.5 * (1 - k * .85); lamp.intensity = 3 + k * 11; lamp.position.set(me.x - Math.sin(m.yaw) * 1.4, me.y + 2.6, me.z - Math.cos(m.yaw) * 1.4);
    shaftMat.opacity = .035 + Math.sin(t * .7) * .012;
    motes.position.set(Math.round(cam.x / 22) * 22 + Math.sin(t * .2), Math.round(cam.y / 22) * 22 + Math.sin(t * .13), Math.round(cam.z / 22) * 22);
    bub.forEach((b, i) => { const h = ((t * b[6] + b[5]) % 12), w = b[4] * (.35 + h * .08); _o.position.set(b[0] + Math.cos(b[3] + h) * w, Math.min(-.1, b[1] + h), b[2] + Math.sin(b[3] + h) * w); _o.rotation.set(0, 0, 0); _o.scale.setScalar(b[7] * (.6 + h * .07)); _o.updateMatrix(); bubbles.setMatrixAt(i, _o.matrix); }); bubbles.instanceMatrix.needsUpdate = true;
    for (const o of env.clams) { const c = (t + o.t) % 7, near = o.pos.distanceTo(me) < 2; o.open = clamp(Math.min((c - 2.2) / .9, (6.6 - c) / .3), 0, 1); o.lid.rotation.x = -.06 - o.open * .95; o.glow.material.opacity = o.taken ? 0 : o.open * .75; if (o.was > .5 && o.open <= .5 && near) m.game.audio.voice(140, 60, .16, .1, 'triangle'); o.was = o.open; }
    if (!great.taken) { great.mesh.position.y = great.pos.y + Math.sin(t * .9) * .14; great.halo.material.opacity = .55 + Math.sin(t * 1.4) * .15; }
    live(m, env, dt);
  };
}
function buildWreck(scene, env, r) {
  const { plan } = env, w = plan.wreck, g = new THREE.Group(), y = plan.floor(w.x, w.z), hull = litMat({ color: 0x5c6a70, roughness: .8, metalness: .25, flatShading: true, side: THREE.DoubleSide }), rust = litMat({ color: 0x8a5338, roughness: 1, flatShading: true, side: THREE.DoubleSide }), dark = litMat({ color: 0x22292e, roughness: 1 });
  const add = (geo, m, x, yy, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  add(new THREE.CylinderGeometry(2.5, 2.9, 11, 10, 3, true, .5, 5.1), hull, 0, 1.6, 1, Math.PI / 2, 0, 0); add(new THREE.ConeGeometry(2.5, 5, 10, 2, true), hull, .4, 1.2, 9.6, Math.PI / 2 + .1, 0, 0);
  for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(2.75, .16, 5, 14, 4.2), rust, 0, 1.6, -4 - i * 1.25, 0, 0, -.5 + i * .06);
  add(new THREE.BoxGeometry(7.5, .3, 3.2), rust, -4.4, .9, -1, .1, .25, .28); add(new THREE.BoxGeometry(5, .3, 2.6), rust, 4.6, .4, 1.6, -.1, -.4, -.12); for (const x of [-1.3, 1.3]) add(new THREE.CylinderGeometry(.8, 1.05, 2.6, 9, 1, true), dark, x, 1.2, -10.6, Math.PI / 2 + .2, 0, x * .1);
  for (let i = 0; i < 12; i++) add(new THREE.BoxGeometry(r.range(.4, 1.5), .12, r.range(.4, 1.3)), r.chance(.5) ? rust : hull, r.range(-8, 8), -.1, r.range(-12, 9), r.range(-.3, .3), r.range(0, 3), r.range(-.3, .3));
  const coral = env.look.coral; for (let i = 0; i < 14; i++) { const a = r.range(.2, 2.9), z = r.range(-3.5, 6); add(new THREE.IcosahedronGeometry(r.range(.2, .55), 1), litMat({ color: r.pick(coral), roughness: .8, flatShading: true }), Math.cos(a) * 2.7, 1.6 + Math.sin(a) * 2.7, z); }
  g.position.set(w.x, y - .5, w.z); g.rotation.set(.05, w.yaw, .12); scene.add(g);
}

// ---------------- Life ----------------
function hunter(env, scene, c, i, r) {
  const { plan, level } = env, m = hunterMesh(c), a = i * 2.09 + r.range(0, 1), h = { name: c.name, m, a, w: r.sign() * r.range(.32, .45), R: r.range(9, 14), hp: 55 + level * 24, shield: 0, alive: true, state: 'roam', t: r.range(0, 2), pos: new THREE.Vector3(), v: new THREE.Vector3(), trail: [], fury: 0 };
  h.home = new THREE.Vector3(plan.heart.x, plan.floor(plan.heart.x, plan.heart.z) + 5 + i, plan.heart.z); h.pos.set(h.home.x + Math.cos(a) * h.R, h.home.y, h.home.z + Math.sin(a) * h.R); for (let k = 0; k < 40; k++) h.trail.push(h.pos.clone()); scene.add(m);
  h.part = { actor: h, team: 'h', radius: 1.05, weak: true, get pos() { return h.pos; }, get alive() { return h.alive; }, hit: (dmg, d) => { if (!h.alive) return; h.hp -= dmg * clamp((DAMAGE_TYPES[d] || DAMAGE_TYPES.energy).hull, .85, 1.2); h.fury = Math.max(h.fury, 14); if (h.hp <= 0) { h.alive = false; h.t = 0; slain(env.mode, env, h); } } };
  return h;
}
function slain(mode, env, h) {
  const g = mode.game, lvl = env.level; mode.proj.burst(h.pos, UP, 0xff9a6a, 16, 5, 6); g.addXP(22 + lvl * 7, h.name); g.addCredits(24 + lvl * 9, 'bounty'); g.addCargo('bio', 1); note(mode, env.cast.hunter.name);
}
function swim(h, want, speed, turn, dt) { _b.copy(want).sub(h.pos); const l = _b.length(); if (l > .01) h.v.lerp(_b.multiplyScalar(speed / l), 1 - Math.exp(-turn * dt)); h.pos.addScaledVector(h.v, dt); }
function hunt(mode, env, h, dt) {
  const me = mode.me, plan = env.plan, t = mode.time;
  if (!h.alive) { h.t += dt; h.pos.y = Math.max(plan.floor(h.pos.x, h.pos.z) + .3, h.pos.y - dt * 1.6); h.m.rotation.z = Math.min(2.6, h.t * 1.4); if (h.t > 7) h.m.visible = false; }
  else {
    h.fury = Math.max(0, h.fury - dt); h.t -= dt; const d = h.pos.distanceTo(me.pos), chest = _a.copy(me.pos).setY(me.pos.y + 1.1);
    const wants = me.alive && !mode.ray && (d < 15 || h.fury > 0) && h.pos.distanceTo(h.home) < (h.fury > 0 ? 75 : 34) && me.pos.distanceTo(h.home) < (h.fury > 0 ? 80 : 30);
    if (h.state === 'roam') { h.a += h.w * dt; swim(h, _a.set(h.home.x + Math.cos(h.a) * h.R, h.home.y + Math.sin(h.a * 2) * 2, h.home.z + Math.sin(h.a) * h.R), 4.4, 2.4, dt); if (wants) { h.state = 'stalk'; h.t = 1.2 + mode.rng.next(); h.side = mode.rng.sign(); } }
    else if (!wants && h.state !== 'dash') h.state = 'roam';
    else if (h.state === 'stalk') { const a = Math.atan2(h.pos.z - me.pos.z, h.pos.x - me.pos.x) + h.side * .5; swim(h, _a.set(me.pos.x + Math.cos(a) * 9, me.pos.y + 1.6, me.pos.z + Math.sin(a) * 9), 6.4, 3, dt); if (h.t <= 0 && d < 14 && !env.living.hunters.some(o => o !== h && o.alive && ['wind', 'dash'].includes(o.state))) { h.state = 'wind'; h.t = .75; mode.game.audio.voice(420, 900, .5, .07, 'sawtooth'); } }
    else if (h.state === 'wind') { swim(h, chest, .8, 6, dt); if (h.t <= 0) { h.state = 'dash'; h.t = .95; h.bit = false; h.v.copy(chest).sub(h.pos).normalize().multiplyScalar(15.5); } }
    else if (h.state === 'dash') { h.pos.addScaledVector(h.v, dt); if (!h.bit && h.pos.distanceTo(chest) < 1.35) { h.bit = true; mode.playerHit(11 + env.level * 3.6, 'kinetic', { owner: h }); mode.air = Math.max(0, mode.air - .06); } if (h.t <= 0) { h.state = 'stalk'; h.t = 1.8 + mode.rng.next() * 1.4; h.side = -h.side; } }
    plan.collide(h.pos, .5); h.pos.y = clamp(h.pos.y, plan.floor(h.pos.x, h.pos.z) + .7, -1);
    h.m.eyes.color.set(h.state === 'wind' || h.state === 'dash' ? 0xff3a2a : 0xffe07a);
  }
  // The body follows where the head has been.
  const T = h.trail; if (T[0].distanceTo(h.pos) > .16) { const p = T.pop(); p.copy(h.pos); T.unshift(p); }
  h.m.segs.forEach((s, i) => { const p = i ? T[Math.min(T.length - 1, i * 4)] : h.pos, q = i ? T[Math.max(0, i * 4 - 4)] : null; s.position.copy(p); if (i) { s.position.x += Math.cos(t * 6 - i * .8) * .05 * i * .5; if (p.distanceToSquared(q) > .001) s.lookAt(_a.copy(q)); } else if (h.v.lengthSq() > .1) s.lookAt(_a.copy(h.pos).add(h.v)); });
}
function live(mode, env, dt) {
  const L = env.living, plan = env.plan, t = mode.time, me = mode.me.pos; env.mode = mode;
  for (const s of L.schools) {
    s.a += s.w * dt * (1 + s.scare * 2); s.c.set(s.home.x + Math.cos(s.a) * s.R, 0, s.home.z + Math.sin(s.a) * s.R); const rr = Math.hypot(s.c.x, s.c.z); if (rr > 80) { s.c.x *= 80 / rr; s.c.z *= 80 / rr; } let fl = plan.floor(s.c.x, s.c.z) + s.up; for (const o of plan.posts) if (Math.hypot(o.x - s.c.x, o.z - s.c.z) < o.r + 3) fl = Math.max(fl, o.top + 2); s.y = s.y === undefined ? fl : THREE.MathUtils.damp(s.y, fl, .8, dt); s.c.y = Math.min(-2, s.y);
    const d = s.c.distanceTo(me); s.scare = THREE.MathUtils.damp(s.scare, d < 5 ? 1 : 0, d < 5 ? 6 : .8, dt); s.d = d; if (d > 62) continue;
    const dir = Math.sign(s.w), yaw = Math.atan2(-Math.sin(s.a) * dir, Math.cos(s.a) * dir), spread = (1.5 + s.n * .045) * s.big ** .5 * (1 + s.scare * 1.5), sin = Math.sin(yaw), cos = Math.cos(yaw);
    s.each.forEach((e, i) => { const x = e[0] * spread * .8 + Math.sin(t * .7 + e[3]) * .3, z = e[2] * spread * 1.4 + Math.cos(t * .5 + e[3]) * .4, wob = Math.sin(t * (7 + s.scare * 9) * e[4] + e[3]); _o.position.set(s.c.x + x * cos + z * sin, clamp(s.c.y + e[1] * spread + Math.sin(t * .9 + e[3]) * .2, plan.floor(s.c.x, s.c.z) + .6, -.7), s.c.z - x * sin + z * cos); _o.rotation.set(0, yaw + wob * .2 + e[0] * s.scare * .9, 0); _o.scale.setScalar(s.big * e[4]); _o.updateMatrix(); s.m.setMatrixAt(i, _o.matrix); }); s.m.instanceMatrix.needsUpdate = true;
  }
  for (const o of L.rays) {
    const v = o === mode.ray ? 8.6 : 3.6; o.v = THREE.MathUtils.damp(o.v ?? v, v, 1.2, dt); o.a += o.v / BAND * dt; plan.ring(o.a, _a); if (!o.set) { o.pos.copy(_a); o.set = true; } o.pos.x = _a.x; o.pos.z = _a.z; o.pos.y = THREE.MathUtils.damp(o.pos.y, _a.y, 1.6, dt); plan.ring(o.a + .05, _b); o.t += dt * (.9 + o.v * .16); o.m.position.copy(o.pos); o.m.rotation.order = 'YXZ'; o.m.rotation.set(clamp((o.pos.y - _b.y) * .1, -.4, .4), Math.atan2(_b.x - _a.x, _b.z - _a.z), Math.sin(o.a * 3) * .12);
    if (o.pos.distanceTo(me) < 60) for (const w of o.m.wings) { const p = w.geometry.attributes.position, R = w.geometry.userData.rest; for (let i = 0; i < p.count; i++) { const x = R[i * 3], u = Math.abs(x) / o.m.span; p.array[i * 3 + 1] = R[i * 3 + 1] + Math.sin(o.t * 1.7 - u * 1.5) * u * u * 1.5; } p.needsUpdate = true; }
  }
  const G = L.giant, c = plan.at(45, 0); G.a += 2.1 / 26 * dt; G.pos.set(c.x + Math.cos(G.a) * 26, -9.5 + Math.sin(G.a * 2) * 1.4, c.z + Math.sin(G.a) * 26); G.m.position.copy(G.pos); G.m.rotation.set(Math.sin(t * .5) * .05, -G.a, Math.sin(t * .3) * .06); G.m.fluke.rotation.x = Math.sin(t * 1.1) * .32; G.m.fins.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * (.25 + Math.sin(t * .8) * .25); });
  if ((G.song -= dt) < 0) { G.song = 16 + mode.rng.next() * 14; const v = .13 / (1 + G.pos.distanceTo(me) * .02), au = mode.game.audio; au.voice(196, 131, 2.4, v, 'sine'); au.voice(131, 262, 2.2, v * .8, 'sine', 0, 1.6); au.voice(98, 74, 2.8, v, 'triangle', 0, 3); }
  for (const o of L.jelly) { const beat = Math.sin(t * 1.6 + o.t), fl = plan.floor(o.base.x, o.base.z); o.pos.set(o.base.x + Math.sin(t * .11 + o.t) * 4, fl + 3 + (-fl - 5) * o.y + Math.sin(t * .27 + o.t) * 1.2, o.base.z + Math.cos(t * .09 + o.t) * 4); o.m.position.copy(o.pos); o.b.scale.set(1 + beat * .13, .75 - beat * .12, 1 + beat * .13); if (mode.me.alive && !mode.ray && t - o.hit > 1.6 && Math.hypot(o.pos.x - me.x, o.pos.z - me.z) < .85 * o.s + .45 && me.y + 2 > o.pos.y - 2.6 * o.s && me.y < o.pos.y + o.s) { o.hit = t; mode.playerHit(6 + env.level * 2, 'ion', { owner: o }); mode.swimV.multiplyScalar(-.6); mode.game.audio.voice(1600, 300, .2, .08, 'square'); } }
  for (const h of L.hunters) hunt(mode, env, h, dt);
  // Get close to log a species.
  if ((env.lookT = (env.lookT || 0) - dt) < 0 && mode.me.alive) { env.lookT = .4; for (const s of L.schools) if (s.d < 9) note(mode, s.f.name); if (L.rays.some(o => o.pos.distanceTo(me) < 11)) note(mode, env.cast.ray.name); if (G.pos.distanceTo(me) < 20) note(mode, env.cast.giant.name); if (L.jelly.some(o => o.pos.distanceTo(me) < 7)) note(mode, env.cast.jelly.name); if (L.hunters.some(o => o.alive && o.pos.distanceTo(me) < 12)) note(mode, env.cast.hunter.name); }
}
function note(mode, name) {
  const g = mode.game, P = g.player, env = mode.env, lvl = env.level; if (seen(P, name)) return;
  g.codexNote(record(P, 'reef', name)); g.addXP(12 + lvl * 3, null); g.progress('xeno'); const [n, of] = reefTally(P, env);
  g.ui.toast(`◎ ${name} · ${n}/${of} in this reef`, '#9fe8b0');
  if (n === of) { g.addCredits(320 + lvl * 70, 'reef survey'); g.ui.toast('Reef survey complete. You’ve met everything that lives here', '#ffd34d', { milestone: true }); g.audio.level(); g.save(false); }
}

// ---------------- Swimming ----------------
export function swimStep(mode, dt, mx, mz, sprint) {
  const me = mode.me, env = mode.env, inp = mode.game.input, V = mode.swimV;
  if (mode.ray) {
    const o = mode.ray; _a.copy(o.pos); me.pos.lerp(_a.setY(_a.y - .35), 1 - Math.exp(-9 * dt)); V.set(0, 0, 0);
    if (inp.pressed('Space') || inp.gpPressed(0)) letGo(mode);
  } else {
    // Forward goes where you look, so diving is just looking down.
    const s = Math.sin(mode.yaw), c = Math.cos(mode.yaw), cp = Math.cos(mode.pitch), sp = Math.sin(mode.pitch), up = (inp.down('Space') || inp.gpDown(0) ? 1 : 0) - (inp.down('KeyC') || inp.gpDown(4) ? 1 : 0), speed = mode.ps.move * .68 * (sprint ? 1.55 : 1);
    _a.set(mx * c + mz * s * cp, -mz * sp + up, -mx * s + mz * c * cp); const l = _a.length(); if (l > 1) _a.divideScalar(l);
    V.lerp(_a.multiplyScalar(speed), 1 - Math.exp(-(l > .05 ? 3.4 : 1.7) * dt)); me.pos.addScaledVector(V, dt);
  }
  env.collide(me.pos, me.radius); const lo = env.height(me.pos.x, me.pos.z) + .12; if (me.pos.y < lo) { me.pos.y = lo; V.y = Math.max(0, V.y); } if (me.pos.y > TOP) { me.pos.y = TOP; V.y = Math.min(0, V.y); }
  me.velY = 0; me.onGround = false;
  // Air
  const ok = breathes(env.plan, env.iced, me.pos), was = mode.air;
  mode.air = clamp(was + (ok ? dt / 2.2 : -dt / AIR * (sprint && !mode.ray ? 1.6 : 1)), 0, 1); mode.breathing = ok;
  if (ok && was < .85) { if (!mode.gulp) mode.game.audio.voice(500, 900, .35, .06, 'noise'); mode.gulp = true; } else if (!ok) mode.gulp = false;
  if (was > .25 && mode.air <= .25) { mode.game.ui.toast('Air running low. Find bubbles or swim up', '#ffb05a', { milestone: true }); mode.game.audio.tone(660, .12, 'square', .08); }
  if (!mode.air) { me.hp -= mode.ps.hpMax * .075 * dt; me.lastHit = mode.time; if ((mode.choke = (mode.choke || 0) - dt) < 0) { mode.choke = 1; mode.game.ui.damageFlash('body'); mode.game.audio.voice(300, 160, .2, .08, 'sine'); } }
  gauge(mode);
}
export function swimPose(mode) {
  const u = mode.pmesh.userData, V = mode.swimV, h = (u.height || 2.3) / 2.3, t = mode.time, k = clamp(V.length() / 5, 0, 1), aiming = mode.time - (mode.lastFire ?? -9) < 1.2 || mode.focus > .2;
  const lean = mode.ray ? 1.25 : aiming ? .25 * k : clamp(k * (1.1 - V.y * .09), 0, 1.45); mode.lean = THREE.MathUtils.damp(mode.lean || 0, lean, 5, 1 / 60);
  if (!u.hips) return; u.hips.position.y = 1.02 * h; u.hips.rotation.x = -mode.lean;
  const kick = Math.sin(t * (4 + k * 6)) * (.16 + k * .26); if (u.hipL) { u.hipL.rotation.set(kick, 0, -.05); u.hipR.rotation.set(-kick, 0, .05); } if (u.kneeL) { u.kneeL.rotation.set(-.25 - Math.max(0, -kick) * .9, 0, 0); u.kneeR.rotation.set(-.25 - Math.max(0, kick) * .9, 0, 0); }
}
function letGo(mode) { mode.swimV.copy(UP).multiplyScalar(-1); mode.ray = null; }

// ---------------- Using things ----------------
export function reefPrompt(mode) {
  const env = mode.env, p = mode.me.pos; if (mode.ray) return { type: 'reef', act: 'off', label: 'Let go' };
  if (!env.great.taken && env.great.pos.distanceTo(p) < 4) return { type: 'reef', act: 'great', label: 'Take the great pearl' };
  const c = env.clams.filter(o => !o.taken && o.pos.distanceTo(p) < 3.2).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0]; if (c) return c.open > .5 ? { type: 'reef', act: 'clam', o: c, label: 'Take the pearl' } : { type: 'reef', act: 'wait', label: 'Wait for the clam to open' };
  const ray = env.living.rays.find(o => o.pos.distanceTo(p) < 5.5); return ray ? { type: 'reef', act: 'ray', o: ray, label: `Hold on to the ${env.cast.ray.name}` } : null;
}
export function useReef(mode, it) {
  const g = mode.game, P = g.player, env = mode.env, lvl = env.level, r = mode.rng;
  if (it.act === 'off') return letGo(mode);
  if (it.act === 'ray') { mode.ray = it.o; note(mode, env.cast.ray.name); g.audio.voice(240, 420, .5, .07, 'sine'); return; }
  if (it.act === 'clam') {
    if (it.o.taken) return; it.o.taken = true; it.o.pearl.visible = false; env.log.clams.push(it.o.i); g.addCredits(55 + lvl * 17, 'pearl'); g.addXP(10 + lvl * 3, null); g.audio.loot(2); g.orderProgress('forage');
    if (env.clams.every(o => o.taken)) { g.addCredits(180 + lvl * 40, 'every pearl in the reef'); g.ui.toast('Every clam emptied', '#ffd34d', { milestone: true }); } return g.save(false);
  }
  if (it.act !== 'great' || env.great.taken) return;
  const G = env.great; G.taken = env.log.pearl = true; G.mesh.visible = G.halo.visible = false; if (G.light) G.light.intensity = 0;
  g.addCredits(220 + lvl * 95, 'great pearl'); g.addXP(90 + lvl * 24, 'Took the great pearl'); const item = genItem(r, { level: lvl + 2, luck: .4 }); if (!g.giveItem(item)) mode.addCrate({ pos: G.pos.clone().add(_a.set(2, 0, 0)), items: [item], drop: true, level: lvl });
  if (r.chance(.35)) g.precursorClue('There’s a star chart in the grain of the pearl');
  g.orderProgress('dive'); g.codexNote(record(P, 'pearls', env.planet.name)); let n = 0; for (const h of env.living.hunters) if (h.alive) { h.fury = 28; n++; }
  if (n) g.ui.toast('The trench wakes up. Swim!', '#ff7a5a', { milestone: true }); g.save(false);
}

// ---------------- HUD ----------------
let el = null;
function gauge(mode) {
  if (typeof document === 'undefined' || !document.querySelector) return;
  if (!el?.isConnected) { el = document.createElement('div'); el.id = 'airbar'; el.innerHTML = '<span></span><i><b></b></i>'; document.querySelector('#hud').append(el); }
  const left = Math.ceil(mode.air * AIR); el.hidden = false; el.className = mode.air < .25 ? 'low' : ''; el.querySelector('b').style.width = mode.air * 100 + '%'; el.querySelector('span').textContent = mode.breathing ? 'Breathing' : mode.air ? `Air ${left} s` : 'Out of air'; 
}
export function endReef() { if (el) el.hidden = true; }
export function reefMarks(mode) {
  const env = mode.env, me = mode.me.pos, out = []; if (!env.swim) return out;
  if (!env.great.taken) out.push(['❖ Great pearl', env.great.pos, '#cfeaff', 1.6]);
  const clam = env.clams.filter(o => !o.taken).sort((a, b) => a.pos.distanceTo(me) - b.pos.distanceTo(me))[0]; if (clam) out.push(['Clam', clam.pos, '#ffd6ee', 1.4]);
  if (mode.air < .6) { const v = env.plan.vents.map(o => new THREE.Vector3(o.x, env.height(o.x, o.z), o.z)).sort((a, b) => a.distanceTo(me) - b.distanceTo(me))[0]; if (v) out.push(['Air', v, '#8ff5ff', 2]); }
  if (!env.log.wreck && Math.hypot(env.plan.wreck.x - me.x, env.plan.wreck.z - me.z) > 14) out.push(['Wreck', new THREE.Vector3(env.plan.wreck.x, env.height(env.plan.wreck.x, env.plan.wreck.z), env.plan.wreck.z), '#ffb86a', 4]); else env.log.wreck = true;
  return out;
}
export function reefBlips(mode) {
  const env = mode.env; if (!env.swim) return [];
  return [...env.living.hunters.filter(h => h.alive).map(h => [h.pos.x, h.pos.z, '#ff4d4d']), ...env.plan.vents.map(v => [v.x, v.z, '#8ff5ff']), ...env.clams.filter(o => !o.taken).map(o => [o.pos.x, o.pos.z, '#ffd6ee']), ...env.living.rays.map(o => [o.pos.x, o.pos.z, '#9fe8b0'])];
}
