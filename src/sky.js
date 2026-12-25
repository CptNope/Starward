// Sky isles: ride an updraft up through the clouds to floating isles, and glide from one to the next.
// Flocks, drifters, bouncing puffs and a serpent you can ride live up here. Stormcrows keep the crown.
// Fall and the clouds set you back where you last stood. What you take grows back after two hours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RNG, hashInts, clamp } from './rng.js';
import { DAMAGE_TYPES } from './data.js';
import { litMat, glowSprite, fuse } from './models.js';
import { genItem } from './gen/items.js';
import { buildPoi } from './pois.js';
import { mineralState } from './exploration.js';
import { record } from './career.js';
import { Q } from './quality.js';
import { planSky, skyCast, glideRates, GLIDE, FLOOR, SKY_WORLDS } from './sky-plan.js';

const PERIOD = 7200, UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _o = new THREE.Object3D();
const LOOK = {
  volcanic: { high: 0x3a2440, low: 0xf08a4a, cloud: 0xe8a07a, grass: 0x8a4a3a, leaf: 0xff8a4a, rock: 0x4a3638, sun: 0xffc890 },
  barren: { high: 0x1a2a52, low: 0x88a8d4, cloud: 0xccd8ea, grass: 0x8fa6a0, leaf: 0xc8e0ea, rock: 0x6a6c78, sun: 0xffffff },
  crystal: { high: 0x3a2a7a, low: 0xe8a8f0, cloud: 0xf0d0fa, grass: 0x8a7ac8, leaf: 0x7affea, rock: 0x5a4a80, sun: 0xffe8ff },
  desert: { high: 0x3a86c8, low: 0xe8c89c, cloud: 0xf4e2c8, grass: 0xb8a85a, leaf: 0x7ab05a, rock: 0xb07a4c, sun: 0xfff0c8 },
  jungle: { high: 0x2f8fc0, low: 0xa4dccc, cloud: 0xeef8f4, grass: 0x5aa84a, leaf: 0x3f8f4a, rock: 0x7a6a58, sun: 0xfff6d8 },
};
export const hasSky = biome => SKY_WORLDS.includes(biome.id);
export const skyKey = (sys, planet) => sys.id + '/' + planet.id;
export function skyLog(P, key) {
  const now = Math.floor((P.time || 0) / PERIOD), all = P.skies ??= {};
  for (const k of Object.keys(all)) if (all[k].epoch !== now) delete all[k];
  return all[key] ??= { epoch: now, used: [], rings: [] };
}
const seen = (P, name) => !!P.codex?.skylife?.includes(name);
export const skyTally = (P, env) => [env.life.filter(n => seen(P, n)).length, env.life.length];

// ---------------- The way up ----------------
export function buildLift(scene, p, height, biome) {
  const L = LOOK[biome.id] || LOOK.desert, g = new THREE.Group(), r = new RNG(p.seed), y = height(p.x, p.z); g.position.set(p.x, y, p.z);
  const stone = litMat({ color: new THREE.Color(biome.ground[1]).lerp(new THREE.Color(0x8a8790), .5), roughness: 1, flatShading: true });
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, h = r.range(1.4, 3.2), o = new THREE.Mesh(new THREE.CylinderGeometry(.28, .5, h, 5), stone), x = Math.cos(a) * 3.6, z = Math.sin(a) * 3.6; o.position.set(x, height(p.x + x, p.z + z) - y + h / 2 - .2, z); o.rotation.set(Math.sin(a) * .2, a, -Math.cos(a) * .2); g.add(o); }
  fuse(g);
  const air = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide });
  for (const [a, b, h] of [[2.9, 2.1, 46], [1.6, 1, 60]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 14, 1, true), air); o.position.y = h / 2; g.add(o); }
  if (typeof document !== 'undefined') { const l = glowSprite(L.low, 8, .2); l.position.y = 1.4; g.add(l); }
  scene.add(g); p.mesh = g; p.pos = new THREE.Vector3(p.x, y, p.z);
}

// ---------------- The place ----------------
export function makeSkyEnv(game, ground) {
  const { sys, planet, biome } = ground.env, seed = hashInts(planet.seed, 4176), plan = planSky(seed), P = game.player, level = ground.env.level, log = skyLog(P, skyKey(sys, planet)), cast = skyCast(game.U, sys, planet);
  const env = {
    type: 'sky', glide: true, solo: true, sys, planet, biome, level, gravity: 1, hazard: 0, bound: 1e4, boxes: [], zones: [], naturalCover: [], sites: [], towns: null,
    title: `Above ${planet.name} · Jump into the wind, then Space opens your glider`, plan, log, cast, look: LOOK[biome.id] || LOOK.desert, life: Object.values(cast).map(c => c.name), actors: [], crates: [], deposits: [], pois: [], targets: [],
    height: plan.height, collide: () => {}, blocksShot: plan.rock, surface: { dry: () => true, mainland: (x, z) => !!plan.under(x, z) }, sheltered: () => false,
    objective: () => { const [n, of] = skyTally(P, env); return `Sky life ${n}/${of} · rings ${log.rings.length}/${plan.rings.length}${log.crown ? '' : ' · skystone on the crown'}`; },
    onExit: mode => game.leaveSky(mode),
    build(scene, mode) {
      mode.camera.far = 620; mode.camera.updateProjectionMatrix();
      populate(env, game, new RNG(seed).fork('life')); env.update = buildSky(scene, env, new RNG(seed).fork('art'), mode);
      const back = plan.heading + Math.PI, pos = new THREE.Vector3(0, plan.height(0, 0), 0), exit = new THREE.Vector3(Math.cos(back) * 7, 0, Math.sin(back) * 7); exit.y = plan.height(exit.x, exit.z);
      mode.skyV = new THREE.Vector3(); mode.safe = { pos: pos.clone(), isle: 0 };
      return { pos, yaw: Math.atan2(-Math.cos(plan.heading), -Math.sin(plan.heading)), exit: { pos: exit, r: 2.8, label: 'Drift back down' } };
    },
  };
  return env;
}
function populate(env, game, r) {
  const { plan, log, level } = env, P = game.player, sides = plan.isles.filter(o => o.kind === 'side'), mids = plan.main.slice(1, -1), v = p => new THREE.Vector3(p.x, plan.height(p.x, p.z), p.z), any = [...mids, ...sides];
  const poi = (kind, o) => { const s = plan.spot(r, o); if (s) env.pois.push({ kind, x: s.x, z: s.z, seed: r.int(1, 1e9), color: env.look.leaf }); };
  poi('mural', r.pick(sides.length ? sides : mids)); poi('fossil', r.pick(mids)); poi('spring', mids[Math.floor(mids.length / 2)]);
  env.pois.forEach((p, i) => { p.i = i; p.used = log.used.includes(i); });
  for (const o of sides) { const s = plan.spot(r, o); if (s) env.crates.push({ pos: v(s), locked: r.chance(.35) ? r.int(1, 3) : 0, level: level + 1 }); }
  for (let i = 0; i < 5; i++) { const s = plan.spot(r, r.pick(any)), commodity = r.weighted([['ore', 2], ['crystal', 4], ['relic', .4]]); if (!s) continue; const pos = v(s), old = mineralState(P, env, pos); env.deposits.push({ pos, commodity, amount: commodity === 'relic' ? 1 : r.int(3, 6) + Math.floor(level / 4), remaining: old?.remaining, total: old?.total, label: { ore: 'Raw Ore', crystal: 'Void Crystals', relic: 'Xeno Relic' }[commodity] }); }
}

// ---------------- Shapes ----------------
const paint = (geo, color, r) => { const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color(); for (let i = 0; i < n; i++) { if (i % 3 === 0) k.set(color).multiplyScalar(r ? r.range(.9, 1.1) : 1); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
const move = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
const merge = list => { const g = mergeGeometries(list); g.computeVertexNormals(); return g; };
const hsl = (h, s, l) => new THREE.Color().setHSL((h + 1) % 1, s, l);
function isleGeo(plan, o, L, r) {
  const N = 40, rings = [0, .3, .6, .84, 1], P = [], C = [], c = new THREE.Color(), grass = new THREE.Color(L.grass), rock = new THREE.Color(L.rock), tri = (a, b, d, col) => { c.copy(col).multiplyScalar(r.range(.88, 1.1)); for (const p of [a, b, d]) { P.push(...p); C.push(c.r, c.g, c.b); } };
  const top = (i, k) => { const a = i / N * 6.2832, d = plan.edge(o, a) * rings[k], x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; return [x, plan.surface(o, x, z), z]; };
  const low = [1, .93, .7, .42, .16, 0], deep = [.0, .16, .45, .72, .92, 1], jag = Array.from({ length: 6 }, () => Array.from({ length: N }, () => r.range(-.07, .07)));
  const bot = (i, k) => { const j = i % N, a = i / N * 6.2832, d = plan.edge(o, a) * Math.max(0, low[k] + (k && k < 5 ? jag[k][j] : 0)); return [o.x + Math.cos(a) * d, o.y - (k ? 1.1 : 0) - o.deep * (deep[k] + (k && k < 5 ? jag[k][j] * .7 : 0)), o.z + Math.sin(a) * d]; };
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) { const a = top(i, k), b = top(i + 1, k), d = top(i, k + 1), e = top(i + 1, k + 1); if (k) tri(a, b, d, grass); tri(b, e, d, grass); }
    for (let k = 0; k < 5; k++) { const a = bot(i, k), b = bot(i + 1, k), d = bot(i, k + 1), e = bot(i + 1, k + 1); tri(a, b, d, k ? rock : grass); if (k < 4) tri(b, e, d, rock); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
function birdGeo(hue, long = 1) { const a = hsl(hue, .7, .55), b = hsl(hue + .08, .75, .7), w = (x, c) => paint(move(new THREE.ConeGeometry(.34, 1.5, 3), x * .75, 0, -.05, 0, 0, x * -1.57, 1, 1, .16), c); return merge([paint(move(new THREE.ConeGeometry(.16, 1.3 * long, 5), 0, 0, .1, 1.57), a), w(1, b), w(-1, b), paint(move(new THREE.ConeGeometry(.2, .8 * long, 3), 0, 0, -.8 * long, -1.57, 0, 0, 1, 1, .2), a)]); }
function hawkMesh(c) {
  const g = new THREE.Group(), m = litMat({ color: hsl(c.hue, .25, .16), flatShading: true, roughness: .6, side: THREE.DoubleSide }), body = new THREE.Mesh(new THREE.ConeGeometry(.42, 2.4, 6), m); body.rotation.x = Math.PI / 2; g.add(body); g.eyes = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, toneMapped: false });
  g.wings = [-1, 1].map(x => { const h = new THREE.Group(), w = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .7, x * 2.9, .2, -.5, 0, 0, -.8, 0, 0, .7, x * 1.7, .25, .55, x * 2.9, .2, -.5], 3)), m); w.geometry.computeVertexNormals(); h.add(w); g.add(h); return h; });
  for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.1, 6, 5), g.eyes); e.position.set(x * .17, .1, .8); g.add(e); } const beak = new THREE.Mesh(new THREE.ConeGeometry(.12, .5, 4), new THREE.MeshBasicMaterial({ color: 0xffb04a })); beak.rotation.x = Math.PI / 2; beak.position.z = 1.35; g.add(beak); return g;
}
function gliderMesh(color) {
  const g = new THREE.Group(), cloth = litMat({ color, side: THREE.DoubleSide, roughness: .7, flatShading: true }), pole = litMat({ color: 0x3a3f48, roughness: .5 });
  const w = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, .35, -1.6, 0, .95, 1.1, -3.1, .15, .9, 0, .35, -1.6, 3.1, .15, .9, 0, .95, 1.1], 3)); w.computeVertexNormals(); g.add(new THREE.Mesh(w, cloth));
  const bar = (a, b) => { const d = _a.copy(b).sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, d.length(), 5), pole); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); g.add(m); }, V = (...p) => new THREE.Vector3(...p);
  bar(V(0, .35, -1.6), V(-3.1, .15, .9)); bar(V(0, .35, -1.6), V(3.1, .15, .9)); bar(V(-.55, -.75, -.35), V(.55, -.75, -.35)); bar(V(-.55, -.75, -.35), V(0, .45, -.3)); bar(V(.55, -.75, -.35), V(0, .45, -.3)); return g;
}

// ---------------- Building it ----------------
function buildSky(scene, env, r, mode) {
  const { plan, look: L, cast, log } = env, high = new THREE.Color(L.high), low = new THREE.Color(L.low), cloud = new THREE.Color(L.cloud), time = { value: 0 };
  scene.background = low.clone(); scene.fog = new THREE.Fog(low.getHex(), 90, 560);
  scene.add(new THREE.HemisphereLight(high.clone().lerp(new THREE.Color(0xffffff), .55), cloud, .95)); const sun = new THREE.DirectionalLight(L.sun, 1.7); sun.position.set(60, 90, 40); scene.add(sun);
  const dir = sun.position.clone().normalize(), dome = new THREE.Mesh(new THREE.SphereGeometry(560, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: high }, b: { value: low }, d: { value: dir }, s: { value: new THREE.Color(L.sun) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,d,s;void main(){vec3 n=normalize(p);float k=max(0.,dot(n,d));vec3 c=mix(b,a,smoothstep(0.,.75,n.y));c+=s*(pow(k,420.)*1.2+pow(k,14.)*.22);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); dome.renderOrder = -5; dome.frustumCulled = false; scene.add(dome);
  // The cloud sea
  const mid = plan.isles.reduce((s, o) => ({ x: s.x + o.x / plan.isles.length, z: s.z + o.z / plan.isles.length }), { x: 0, z: 0 });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: time, a: { value: cloud }, b: { value: low }, h: { value: high } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: 'varying vec3 w;uniform float t;uniform vec3 a,b,h;float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 k=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5);return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);}void main(){vec2 p=w.xz*.022+t*.012;float k=n(p)*.5+n(p*2.1-t*.01)*.28+n(p*4.7)*.14+n(p*9.)*.08;vec3 c=mix(mix(b,h,.5),a*.8,smoothstep(.28,.72,k));gl_FragColor=vec4(mix(c,b,smoothstep(120.,560.,distance(w,cameraPosition))),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); floorMesh.position.set(mid.x, FLOOR - 4, mid.z); scene.add(floorMesh);
  const many = (g, m, list, tinted) => { if (!list.length) return null; const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((t, i) => { _o.position.set(t.x, t.y, t.z); _o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0); _o.scale.set(t.sx ?? t.s, t.sy ?? t.s, t.sz ?? t.s); _o.updateMatrix(); o.setMatrixAt(i, _o.matrix); if (tinted) o.setColorAt(i, new THREE.Color(t.c)); }); o.frustumCulled = false; scene.add(o); return o; };
  const puffs = []; for (let i = 0; i < 44; i++) { const a = r.range(0, 6.283), d = r.range(40, 330), y = r.chance(.6) ? FLOOR + r.range(-3, 6) : r.range(-20, 85), x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d; if (plan.isles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 26) && y > -30) continue; const s = r.range(5, 13); for (let k = 0, n = r.int(3, 6); k < n; k++) puffs.push({ x: x + r.range(-1.3, 1.3) * s, y: y + r.range(-.2, .3) * s, z: z + r.range(-1, 1) * s, sx: s * r.range(.6, 1.2), sy: s * r.range(.35, .6), sz: s * r.range(.6, 1), ry: r.range(0, 6) }); }
  many(new THREE.IcosahedronGeometry(1, 2), litMat({ color: cloud, roughness: 1, emissive: cloud, emissiveIntensity: .1 }), puffs);
  // The isles, what grows on them and what hangs beneath.
  const hide = litMat({ vertexColors: true, flatShading: true, roughness: .95 }); for (const o of plan.isles) scene.add(new THREE.Mesh(isleGeo(plan, o, L, r), hide));
  const trunks = [], crowns = [], tufts = [], vines = [], rocks = [];
  for (const o of plan.isles) {
    for (let i = 0, n = Math.round(o.r * .5); i < n; i++) { const s = plan.spot(r, o, 1.2); if (!s || Math.hypot(s.x - o.x, s.z - o.z) < o.r * .4) continue; const y = plan.height(s.x, s.z), h = r.range(1.9, 3.1); trunks.push({ x: s.x, y: y + h / 2 - .1, z: s.z, sx: .14, sy: h, sz: .14, rx: .12 }); for (let k = 0; k < 3; k++) crowns.push({ x: s.x + r.range(-.5, .5), y: y + h + k * .35, z: s.z + h * .06 + r.range(-.5, .5), sx: r.range(.6, 1), sy: r.range(.3, .45), sz: r.range(.6, 1), ry: r.range(0, 6), c: new THREE.Color(L.leaf).multiplyScalar(r.range(.8, 1.15)) }); }
    for (let i = 0; i < o.r * 7; i++) { const a = r.range(0, 6.283), d = Math.sqrt(r.next()) * o.r * .95, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (plan.far(o, x, z) > -.5) continue; tufts.push({ x, y: plan.height(x, z) + .18, z, sx: .09, sy: r.range(.4, .9), sz: .09, rx: r.range(-.3, .3), rz: r.range(-.3, .3), c: new THREE.Color(L.grass).lerp(new THREE.Color(L.leaf), r.range(.1, .7)) }); }
    for (let i = 0, n = Math.round(o.r * 1.1); i < n; i++) { const a = r.range(0, 6.283), d = plan.edge(o, a) * .97, h = r.range(1.5, 5); vines.push({ x: o.x + Math.cos(a) * d, y: o.y - h / 2 - .4, z: o.z + Math.sin(a) * d, sx: .06, sy: h, sz: .06 }); }
    for (let i = 0; i < 3; i++) { const a = r.range(0, 6.283), d = o.r * r.range(1.3, 1.8), k = r.range(.4, 1.2); rocks.push({ x: o.x + Math.cos(a) * d, y: o.y - r.range(2, 10), z: o.z + Math.sin(a) * d, sx: k, sy: k * 1.4, sz: k, ry: a }); }
  }
  many(new THREE.CylinderGeometry(.7, 1.2, 1, 5), litMat({ color: new THREE.Color(L.rock).multiplyScalar(.8), roughness: 1 }), trunks); many(new THREE.IcosahedronGeometry(1, 1), litMat({ color: 0xffffff, flatShading: true, roughness: .9 }), crowns, true); many(new THREE.ConeGeometry(1, 1, 3), litMat({ color: 0xffffff, roughness: 1 }), tufts, true);
  many(new THREE.CylinderGeometry(1, .4, 1, 4), litMat({ color: L.leaf, roughness: 1 }), vines); many(new THREE.DodecahedronGeometry(1, 0), litMat({ color: L.rock, flatShading: true, roughness: 1 }), rocks);
  // Updrafts: a pale column and streaks that climb it.
  const air = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .055, depthWrite: false, side: THREE.DoubleSide }), dust = new RNG(env.planet.seed), S = Math.round(26 * Math.max(.5, Q.fx)), streaks = [];
  for (const w of plan.winds) { const h = w.top - w.y, m = new THREE.Mesh(new THREE.CylinderGeometry(w.r * 1.1, w.r * .8, h, 14, 1, true), air); m.position.set(w.x, w.y + h / 2, w.z); scene.add(m); for (let i = 0; i < S; i++) streaks.push([w, dust.range(0, 6.283), dust.range(.4, w.r), dust.range(0, h), dust.range(7, 13)]); }
  const lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6, depthWrite: false }), streaks.length); lines.frustumCulled = false; scene.add(lines);
  // Rings
  env.rings = plan.rings.map((o, i) => { const got = log.rings.includes(i), m = new THREE.Mesh(new THREE.TorusGeometry(2.9, .16, 8, 30), new THREE.MeshBasicMaterial({ color: 0xffe07a, toneMapped: false })); m.position.set(o.x, o.y, o.z); m.rotation.y = o.yaw; m.visible = !got; scene.add(m); return { ...o, i, m, got, pos: m.position }; });
  for (const p of env.pois) buildPoi(scene, p, plan.height(p.x, p.z), []);
  // The skystone, turning above the crown.
  const K = plan.crown, ky = plan.height(K.x, K.z), stone = env.stone = { pos: new THREE.Vector3(K.x, ky + 1.9, K.z), taken: !!log.crown, m: new THREE.Mesh(new THREE.OctahedronGeometry(.85, 0), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x6ac8ff, emissiveIntensity: 1.2, roughness: .15, flatShading: true })) }; stone.m.position.copy(stone.pos); stone.m.scale.y = 1.5; stone.halo = glowSprite(0x8fdcff, 9, .7); stone.halo.position.copy(stone.pos); stone.m.visible = stone.halo.visible = !stone.taken; scene.add(stone.m, stone.halo);
  const pillars = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, h = r.range(2.2, 4.6), x = K.x + Math.cos(a) * 5.4, z = K.z + Math.sin(a) * 5.4; pillars.push({ x, y: plan.height(x, z) + h / 2 - .2, z, sx: .5, sy: h, sz: .5, rx: Math.sin(a) * .12, rz: -Math.cos(a) * .12 }); } many(new THREE.CylinderGeometry(.75, 1, 1, 6), litMat({ color: 0xcfd4dc, flatShading: true, roughness: .8 }), pillars);
  mode.glider = gliderMesh(0xff6a2e); mode.glider.visible = false; scene.add(mode.glider);

  // ---- Life ----
  const A = env.living = { flocks: [], drifters: [], puffs: [], hawks: [] }, bm = litMat({ vertexColors: true, roughness: .6, side: THREE.DoubleSide, flatShading: true });
  for (let k = 0; k < 4; k++) { const n = 16, o = plan.isles[r.int(1, plan.isles.length - 1)], m = new THREE.InstancedMesh(birdGeo(cast.kite.hue), bm, n); m.frustumCulled = false; scene.add(m); A.flocks.push({ m, n, home: o, R: o.r + r.range(5, 13), up: r.range(2, 9), a: r.range(0, 6.28), w: r.sign() * r.range(.16, .3), c: new THREE.Vector3(), each: Array.from({ length: n }, () => [r.range(-1, 1), r.range(-.5, .5), r.range(-1, 1), r.range(0, 6.28)]) }); }
  const dc = hsl(cast.drifter.hue, .35, .6); for (let i = 0; i < 4; i++) { const g = new THREE.Group(), body = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), litMat({ color: dc, flatShading: true, roughness: .8 })); body.scale.set(1.7, 1.3, 3.2); const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), litMat({ color: dc.clone().lerp(new THREE.Color(0xffffff), .55), flatShading: true })); belly.scale.set(1.4, 1, 2.7); belly.position.y = -.5; const sail = new THREE.Mesh(new THREE.CircleGeometry(2.4, 9, 0, Math.PI), litMat({ color: hsl(cast.drifter.hue + .12, .6, .6), side: THREE.DoubleSide })); sail.rotation.y = Math.PI / 2; sail.position.y = 1; g.add(body, belly, sail); g.fins = [-1, 1].map(x => { const f = new THREE.Mesh(new THREE.ConeGeometry(.7, 2.8, 4), sail.material); f.scale.z = .2; f.position.set(x * 1.8, 0, .4); f.rotation.z = -x * 1.4; g.add(f); return f; }); const o = plan.isles[(i * 3 + 2) % plan.isles.length]; scene.add(g); A.drifters.push({ m: g, home: o, R: o.r + r.range(10, 16), up: r.range(-3, 5), a: r.range(0, 6.28), w: r.sign() * r.range(.05, .08), pos: new THREE.Vector3(), t: r.range(0, 9) }); }
  const pc = hsl(cast.puff.hue, .7, .66), pg = merge([paint(new THREE.IcosahedronGeometry(1.5, 2), pc, r), ...Array.from({ length: 9 }, (_, i) => paint(move(new THREE.ConeGeometry(.16, .6, 4), Math.cos(i * .7) * 1.45, -.5, Math.sin(i * .7) * 1.45, 0, 0, -1.57 * Math.cos(i * .7)), pc.clone().multiplyScalar(.6))), ...[0, 1, 2, 3].map(i => paint(move(new THREE.CylinderGeometry(.04, .01, 2.6, 4), Math.cos(i * 1.57) * .4, -2.6, Math.sin(i * 1.57) * .4), pc.clone().multiplyScalar(.7)))]);
  for (const w of plan.winds) { const B = plan.isles[w.b], m = new THREE.Mesh(pg, bm), u = r.range(.4, .6), s = r.sign() * r.range(4, 7), dx = B.x - w.x, dz = B.z - w.z, d = Math.hypot(dx, dz), x = w.x + dx * u - dz / d * s, z = w.z + dz * u + dx / d * s; if (plan.isles.some(o => plan.far(o, x, z) < 2.5)) continue; scene.add(m); A.puffs.push({ m, base: new THREE.Vector3(x, w.y + 1 + (B.y - w.y) * u - 4, z), pos: m.position, t: r.range(0, 9), hit: -9, squash: 0 }); }
  // The serpent circles outside everything, from the cloud tops to above the crown.
  const reach = Math.max(...plan.isles.map(o => Math.hypot(o.x - mid.x, o.z - mid.z) + o.r * 1.2)) + 9, W = A.serpent = { a: r.range(0, 6.28), pos: new THREE.Vector3(), v: 9, segs: [], song: 8, path: (a, out) => out.set(mid.x + Math.cos(a) * reach, K.y * .5 + Math.sin(a) * (K.y * .5 + 9), mid.z + Math.sin(a) * reach), reach }, sc = hsl(cast.serpent.hue, .6, .5), sm = litMat({ color: sc, flatShading: true, roughness: .5 }), sf = litMat({ color: hsl(cast.serpent.hue + .1, .7, .7), side: THREE.DoubleSide, flatShading: true }), sg = new THREE.IcosahedronGeometry(1, 1), fg = new THREE.ConeGeometry(.9, 2.4, 3);
  for (let i = 0; i < 26; i++) { const s = new THREE.Group(), k = i === 0 ? 1.7 : 1.5 * (1 - i / 29), b = new THREE.Mesh(sg, sm); b.scale.set(k * .85, k * .8, i ? 1.25 : 2.1); s.add(b); if (i % 2) { const f = new THREE.Mesh(fg, sf); f.scale.set(.18, .8 * k, .8); f.position.y = k * 1.1; f.rotation.x = -.5; s.add(f); } if (i === 2 || i === 9) for (const x of [-1, 1]) { const f = new THREE.Mesh(fg, sf); f.scale.set(1, 1.5, .14); f.position.set(x * 2.4, 0, 0); f.rotation.z = -x * 1.5; s.add(f); } if (!i) for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.22, 7, 6), new THREE.MeshBasicMaterial({ color: 0xfff0a0, toneMapped: false })); e.position.set(x * 1.05, .5, 1.2); const w = new THREE.Mesh(new THREE.ConeGeometry(.12, 2.6, 4), sf); w.position.set(x * .7, .9, -.4); w.rotation.set(-1.9, 0, x * .3); s.add(e, w); } scene.add(s); W.segs.push(s); }
  for (let i = 0; i < 3; i++) A.hawks.push(hawk(env, scene, cast.hawk, i, r)); env.targets = A.hawks.map(h => h.part);
  return (dt, m) => {
    const t = time.value = m.time, cam = m.camera.position; dome.position.copy(cam);
    streaks.forEach((s, i) => { const [w, a, d, o, v] = s, h = (o + t * v) % (w.top - w.y); _o.position.set(w.x + Math.cos(a + h * .12) * d, w.y + h, w.z + Math.sin(a + h * .12) * d); _o.rotation.set(0, 0, 0); _o.scale.setScalar(1); _o.updateMatrix(); lines.setMatrixAt(i, _o.matrix); }); lines.instanceMatrix.needsUpdate = true;
    for (const o of env.rings) if (!o.got) o.m.rotation.z = t * .6;
    if (!stone.taken) { stone.m.rotation.y = t * .8; stone.m.position.y = stone.pos.y + Math.sin(t * 1.1) * .18; }
    live(m, env, dt);
  };
}

// ---------------- Life ----------------
function hawk(env, scene, c, i, r) {
  const K = env.plan.crown, lvl = env.level, h = { name: c.name, m: hawkMesh(c), a: i * 2.09, w: r.sign() * r.range(.5, .7), R: r.range(14, 20), hp: 80 + lvl * 30, shield: 0, alive: true, state: 'roam', t: 0, pos: new THREE.Vector3(), v: new THREE.Vector3(0, 0, 1), fury: 0, home: new THREE.Vector3(K.x, K.y + 8 + i * 2, K.z) };
  h.pos.set(h.home.x + Math.cos(h.a) * h.R, h.home.y, h.home.z + Math.sin(h.a) * h.R); scene.add(h.m);
  h.part = { actor: h, team: 'h', radius: 1.15, weak: true, get pos() { return h.pos; }, get alive() { return h.alive; }, hit: (dmg, d) => { if (!h.alive) return; h.hp -= dmg * clamp((DAMAGE_TYPES[d] || DAMAGE_TYPES.energy).hull, .85, 1.2); h.fury = Math.max(h.fury, 14); if (h.hp > 0) return; h.alive = false; h.t = 0; const m = env.mode, g = m.game; m.proj.burst(h.pos, UP, 0x9fe8ff, 18, 6, 6); g.addXP(22 + lvl * 7, h.name); g.addCredits(24 + lvl * 9, 'bounty'); g.addCargo('bio', 1); note(m, h.name); } };
  return h;
}
function fly(h, want, speed, turn, dt) { _b.copy(want).sub(h.pos); const l = _b.length(); if (l > .01) h.v.lerp(_b.multiplyScalar(speed / l), 1 - Math.exp(-turn * dt)); h.pos.addScaledVector(h.v, dt); }
function hunt(mode, env, h, dt) {
  const me = mode.me, t = mode.time;
  if (!h.alive) { h.t += dt; h.pos.y -= dt * (4 + h.t * 9); h.m.rotation.z += dt * 5; h.m.position.copy(h.pos); if (h.pos.y < FLOOR) h.m.visible = false; return; }
  h.fury = Math.max(0, h.fury - dt); h.t -= dt; const d = h.pos.distanceTo(me.pos), chest = _a.copy(me.pos).setY(me.pos.y + 1.2), wants = me.alive && !mode.ray && me.pos.distanceTo(h.home) < (h.fury > 0 ? 80 : 27);
  if (h.state === 'roam') { h.a += h.w * dt; fly(h, _a.set(h.home.x + Math.cos(h.a) * h.R, h.home.y + Math.sin(h.a * 2) * 3, h.home.z + Math.sin(h.a) * h.R), 11, 2.4, dt); if (wants) { h.state = 'stalk'; h.t = 1.4 + mode.rng.next(); h.side = mode.rng.sign(); } }
  else if (!wants && h.state !== 'dash') h.state = 'roam';
  else if (h.state === 'stalk') { h.a += h.side * dt * .9; fly(h, _a.set(me.pos.x + Math.cos(h.a) * 13, me.pos.y + 7, me.pos.z + Math.sin(h.a) * 13), 13, 3, dt); if (h.t <= 0 && d < 19 && !env.living.hawks.some(o => o !== h && o.alive && ['wind', 'dash'].includes(o.state))) { h.state = 'wind'; h.t = .8; mode.game.audio.voice(1300, 700, .45, .08, 'sawtooth'); } }
  else if (h.state === 'wind') { fly(h, chest, 1, 6, dt); if (h.t <= 0) { h.state = 'dash'; h.t = 1.1; h.bit = false; h.v.copy(chest).sub(h.pos).normalize().multiplyScalar(21); } }
  else if (h.state === 'dash') { h.pos.addScaledVector(h.v, dt); if (h.t < .5) h.v.y += dt * 26; if (!h.bit && h.pos.distanceTo(chest) < 1.5) { h.bit = true; mode.playerHit(10 + env.level * 3.3, 'kinetic', { owner: h }); mode.skyV.addScaledVector(h.v, .25); } if (h.t <= 0) { h.state = 'stalk'; h.t = 1.7 + mode.rng.next() * 1.4; h.side = -h.side; } }
  const under = env.plan.under(h.pos.x, h.pos.z, h.pos.y + 3); if (under) h.pos.y = Math.max(h.pos.y, env.plan.surface(under, h.pos.x, h.pos.z) + 1);
  h.m.eyes.color.set(h.state === 'wind' || h.state === 'dash' ? 0xff3a2a : 0x9fe8ff); h.m.position.copy(h.pos); h.m.lookAt(_a.copy(h.pos).add(h.state === 'wind' ? _b.copy(me.pos).sub(h.pos) : h.v)); const fl = h.state === 'dash' ? -.7 : Math.sin(t * 9 + h.R) * .5; h.m.wings[0].rotation.z = -fl; h.m.wings[1].rotation.z = fl;
}
function live(mode, env, dt) {
  const A = env.living, plan = env.plan, t = mode.time, me = mode.me.pos; env.mode = mode;
  for (const s of A.flocks) { s.a += s.w * dt; s.c.set(s.home.x + Math.cos(s.a) * s.R, s.home.y + s.up + Math.sin(s.a * 2) * 2, s.home.z + Math.sin(s.a) * s.R); const k = Math.sign(s.w), yaw = Math.atan2(-Math.sin(s.a) * k, Math.cos(s.a) * k), sin = Math.sin(yaw), cos = Math.cos(yaw); s.each.forEach((e, i) => { const x = e[0] * 3.2 + Math.sin(t * .6 + e[3]) * .5, z = e[2] * 5; _o.position.set(s.c.x + x * cos + z * sin, s.c.y + e[1] * 2.6 + Math.sin(t * 1.3 + e[3]) * .4, s.c.z - x * sin + z * cos); _o.rotation.set(0, yaw, Math.sin(t * 9 + e[3]) * .5 - s.w * 1.4); _o.scale.set(.85, .85, .85); _o.updateMatrix(); s.m.setMatrixAt(i, _o.matrix); }); s.m.instanceMatrix.needsUpdate = true; }
  for (const o of A.drifters) { o.a += o.w * dt; const k = Math.sign(o.w); o.pos.set(o.home.x + Math.cos(o.a) * o.R, o.home.y + o.up + Math.sin(t * .3 + o.t) * 1.5, o.home.z + Math.sin(o.a) * o.R); o.m.position.copy(o.pos); o.m.rotation.y = Math.atan2(-Math.sin(o.a) * k, Math.cos(o.a) * k); o.m.fins.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.4 + o.t + i) * .35; }); }
  for (const o of A.puffs) { o.squash = Math.max(0, o.squash - dt * 2.4); o.pos.copy(o.base).setY(o.base.y + Math.sin(t * .8 + o.t) * .7 - o.squash * .8); const k = o.squash * .4 * Math.cos(o.squash * 12); o.m.scale.set(1 + k, 1 - k, 1 + k); }
  const W = A.serpent; W.v = THREE.MathUtils.damp(W.v, mode.ray ? 16 : 9, 1, dt); W.a += W.v / W.reach * dt; const gap = 1.9 / W.reach; W.segs.forEach((s, i) => { W.path(W.a - i * gap, _a); _a.y += Math.sin(t * 1.6 - i * .45) * Math.min(1.1, i * .16); s.position.copy(_a); W.path(W.a - i * gap + .02, _b); s.lookAt(_b.x, _b.y + (_a.y - _b.y) * .2, _b.z); if (!i) W.pos.copy(_a); });
  if ((W.song -= dt) < 0) { W.song = 15 + mode.rng.next() * 12; const v = .12 / (1 + W.pos.distanceTo(me) * .015), au = mode.game.audio; au.voice(330, 494, 1.8, v, 'sine'); au.voice(494, 392, 2, v * .7, 'sine', 0, 1.3); }
  for (const h of A.hawks) hunt(mode, env, h, dt);
  if ((env.lookT = (env.lookT || 0) - dt) < 0 && mode.me.alive) { env.lookT = .4; const c = env.cast; if (A.flocks.some(o => o.c.distanceTo(me) < 13)) note(mode, c.kite.name); if (A.drifters.some(o => o.pos.distanceTo(me) < 15)) note(mode, c.drifter.name); if (A.puffs.some(o => o.pos.distanceTo(me) < 8)) note(mode, c.puff.name); if (W.segs.some(s => s.position.distanceTo(me) < 20)) note(mode, c.serpent.name); if (A.hawks.some(h => h.alive && h.pos.distanceTo(me) < 16)) note(mode, c.hawk.name); }
}
function note(mode, name) {
  const g = mode.game, P = g.player, env = mode.env, lvl = env.level; if (seen(P, name)) return;
  g.codexNote(record(P, 'skylife', name)); g.addXP(14 + lvl * 3, null); g.progress('xeno'); const [n, of] = skyTally(P, env); g.ui.toast(`◎ ${name} · ${n}/${of} in this sky`, '#9fe8b0');
  if (n === of) { g.addCredits(260 + lvl * 60, 'sky survey'); g.ui.toast('You’ve met everything that lives in this sky', '#ffd34d', { milestone: true }); g.save(false); }
}

// ---------------- Flying ----------------
export const windAt = (plan, p) => plan.winds.find(w => p.y > w.y - 1 && p.y < w.top && Math.hypot(w.x - p.x, w.z - p.z) < w.r);
export function skyStep(mode, dt, mx, mz, sprint, jump) {
  const me = mode.me, env = mode.env, plan = env.plan, V = mode.skyV, ps = mode.ps, s = Math.sin(mode.yaw), c = Math.cos(mode.yaw);
  if (mode.ray) { const W = env.living.serpent, seat = W.segs[3].position; _a.copy(seat).setY(seat.y - .1); me.pos.lerp(_a, 1 - Math.exp(-10 * dt)); V.set(0, 0, 0); me.velY = 0; me.onGround = false; if (jump) hopOff(mode); return; }
  const wx = mx * c + mz * s, wz = -mx * s + mz * c;
  if (me.onGround) {
    mode.gliding = false; const sp = ps.move * (sprint ? 1.6 : mode.sneaking ? .3 : 1); V.set(wx * sp, 0, wz * sp); me.pos.x += V.x * dt; me.pos.z += V.z * dt;
    const o = plan.under(me.pos.x, me.pos.z, me.pos.y); if (!o || me.pos.y - plan.surface(o, me.pos.x, me.pos.z) > .8) me.onGround = false; else { me.pos.y = plan.surface(o, me.pos.x, me.pos.z); if (plan.far(o, me.pos.x, me.pos.z) < -1.2) { mode.safe.pos.copy(me.pos); mode.safe.isle = o.i; } }
    me.velY = 0; if (jump) { me.velY = ps.jump * 1.05; me.onGround = false; }
  } else {
    if (jump) { mode.gliding = !mode.gliding; mode.game.audio.voice(mode.gliding ? 300 : 700, mode.gliding ? 800 : 300, .25, .07, 'noise'); }
    // Look well down and you sink through the wind, so an updraft never keeps you from landing.
    const w = mode.gliding && mode.pitch < -.4 ? null : windAt(plan, me.pos); if (w && !mode.gliding && me.velY < 6) mode.gliding = true;
    if (mode.gliding) {
      const g = glideRates(mode.pitch), brake = mz > .3, sp = (brake ? 4.5 : g.speed) + (mode.rush > 0 ? 6 : 0), side = mx * 4.5, k = 1 - Math.exp(-2.2 * dt); mode.rush = Math.max(0, (mode.rush || 0) - dt);
      const f = w && mz > -.3 ? 0 : 1; V.x += ((-s * sp) * f + c * side - V.x) * k; V.z += ((-c * sp) * f - s * side - V.z) * k;
      if (w && !f) { V.x += (w.x - me.pos.x) * dt * 1.6; V.z += (w.z - me.pos.z) * dt * 1.6; }
      me.velY = THREE.MathUtils.damp(me.velY, w ? GLIDE.lift * clamp((w.top - me.pos.y) / 3, .12, 1) : -(brake ? g.sink * 1.2 : g.sink), w ? 4 : 2.8, dt);
    } else { const k = 1 - Math.exp(-1.6 * dt); V.x += (wx * ps.move - V.x) * k; V.z += (wz * ps.move - V.z) * k; me.velY = Math.max(-34, me.velY - 25 * dt); }
    me.pos.x += V.x * dt; me.pos.z += V.z * dt; const was = me.pos.y; me.pos.y += me.velY * dt;
    // Rock: slide off the sides, bump a head on the underside.
    for (let i = 0; i < 3 && (plan.rock(_a.copy(me.pos).setY(me.pos.y + 1)) || plan.rock(_a.setY(me.pos.y + 2.2))); i++) { const o = plan.under(me.pos.x, me.pos.z); if (!o || plan.surface(o, me.pos.x, me.pos.z) - me.pos.y < .9) break; const dx = me.pos.x - o.x, dz = me.pos.z - o.z, l = Math.hypot(dx, dz) || 1; me.pos.x += dx / l * .5; me.pos.z += dz / l * .5; if (i === 0) { V.x *= .5; V.z *= .5; me.velY = Math.min(me.velY, -1); } }
    const o = plan.under(me.pos.x, me.pos.z, was + .3); if (o && me.velY <= 0 && me.pos.y <= plan.surface(o, me.pos.x, me.pos.z)) { const hard = -me.velY; me.pos.y = plan.surface(o, me.pos.x, me.pos.z); me.velY = 0; me.onGround = true; mode.gliding = false; if (hard > 20) mode.playerHit((hard - 18) * 2.2, 'kinetic', null); }
    for (const p of env.living.puffs) if (me.velY < 2 && mode.time - p.hit > .7 && Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z) < 2 && me.pos.y > p.pos.y - .6 && me.pos.y < p.pos.y + 2.2) { p.hit = mode.time; p.squash = 1; me.velY = 17; mode.game.audio.voice(180, 620, .3, .12, 'sine'); }
    if (me.pos.y < FLOOR) fallen(mode);
  }
  for (const o of env.rings) if (!o.got && o.pos.distanceTo(_a.copy(me.pos).setY(me.pos.y + 1.1)) < 3.3) ring(mode, o);
}
function fallen(mode) {
  const me = mode.me, d = mode.safe; me.pos.copy(d.pos); me.velY = 0; me.onGround = true; mode.gliding = false; mode.skyV.set(0, 0, 0); me.hp = Math.max(Math.min(me.hp, 1), me.hp - mode.ps.hpMax * .1); me.lastHit = mode.time; mode.falls = (mode.falls || 0) + 1;
  mode.game.fadeSeat?.(); mode.game.ui.damageFlash('body'); mode.game.ui.toast('The clouds catch you and set you back where you stood', '#cfe8ff');
}
function ring(mode, o) {
  const g = mode.game, env = mode.env, lvl = env.level; o.got = true; o.m.visible = false; env.log.rings.push(o.i); mode.rush = 1.6; mode.me.velY = Math.max(mode.me.velY, 3); mode.proj.flash(o.pos, 0xffe07a, 9, .4, 1, true);
  const n = env.log.rings.length, of = env.rings.length; g.audio.tone(520 + n * 45, .16, 'sine', .12); g.addCredits(16 + lvl * 5, null); g.addXP(4 + lvl, null);
  if (n < of) return; g.addCredits(280 + lvl * 65, 'every wind ring'); g.ui.toast('Every wind ring flown', '#ffd34d', { milestone: true }); g.audio.level(); g.save(false);
}
export function skyPose(mode, dt = 1 / 60) {
  const u = mode.pmesh.userData, G = mode.glider, V = mode.skyV, on = !!mode.gliding, h = (u.height || 2.3) / 2.3; mode.lean = THREE.MathUtils.damp(mode.lean || 0, mode.ray ? .9 : on ? .75 : 0, 6, dt);
  if (G) { G.visible = on && !mode.fp; if (on) { mode.bank = THREE.MathUtils.damp(mode.bank || 0, clamp((V.x * Math.cos(mode.yaw) - V.z * Math.sin(mode.yaw)) * .07, -.5, .5), 4, dt); G.position.copy(mode.me.pos); G.position.y += 2.75 * h; G.rotation.set(clamp(-mode.pitch * .4 + .1, -.4, .5) * -1, mode.yaw, -mode.bank, 'YXZ'); } }
  if (!u.hips || (mode.lean < .02 && !on)) return; u.hips.position.y = 1.05 * h; u.hips.rotation.x = -mode.lean;
  if (u.hipL) { const k = Math.sin(mode.time * 2.4) * .08; u.hipL.rotation.set(-.15 + k, 0, -.05); u.hipR.rotation.set(-.15 - k, 0, .05); u.kneeL?.rotation.set(-.3, 0, 0); u.kneeR?.rotation.set(-.45, 0, 0); }
}
function hopOff(mode) { mode.ray = null; mode.gliding = true; mode.me.velY = 4; const W = mode.env.living.serpent; mode.skyV.set(Math.cos(W.a), 0, Math.sin(W.a)).multiplyScalar(-9); }

// ---------------- Using things ----------------
export function skyPrompt(mode) {
  const env = mode.env, p = mode.me.pos; if (mode.ray) return { type: 'sky', act: 'off', label: 'Let go' };
  if (env.stone.pos.distanceTo(p) < 3.6) return env.stone.taken ? { type: 'sky', act: 'home', label: 'Let the wind carry you to the first isle' } : { type: 'sky', act: 'crown', label: 'Take the skystone' };
  const W = env.living.serpent; return W.segs.slice(0, 14).some(s => s.position.distanceTo(p) < 7) ? { type: 'sky', act: 'ride', label: `Hold on to the ${env.cast.serpent.name}` } : null;
}
export function useSky(mode, it) {
  const g = mode.game, P = g.player, env = mode.env, lvl = env.level, r = mode.rng;
  if (it.act === 'off') return hopOff(mode);
  if (it.act === 'ride') { mode.ray = env.living.serpent; mode.gliding = false; note(mode, env.cast.serpent.name); g.audio.voice(330, 660, .6, .08, 'sine'); return; }
  if (it.act === 'home') { mode.me.pos.set(0, env.plan.height(0, 0), 0); mode.me.onGround = true; mode.skyV.set(0, 0, 0); mode.safe.pos.copy(mode.me.pos); mode.safe.isle = 0; g.fadeSeat?.(); g.audio.voice(700, 200, .8, .1, 'noise'); return; }
  const S = env.stone; if (it.act !== 'crown' || S.taken) return; S.taken = env.log.crown = true; S.m.visible = S.halo.visible = false;
  g.addCredits(220 + lvl * 95, 'skystone'); g.addXP(90 + lvl * 24, 'Reached the crown of the sky'); const item = genItem(r, { level: lvl + 2, luck: .4 }); if (!g.giveItem(item)) mode.addCrate({ pos: S.pos.clone().add(_a.set(2, 0, 0)), items: [item], drop: true, level: lvl });
  if (r.chance(.35)) g.precursorClue('From up here you can see one star that doesn’t twinkle'); g.orderProgress('soar'); g.codexNote(record(P, 'crowns', env.planet.name));
  let n = 0; for (const h of env.living.hawks) if (h.alive) { h.fury = 26; n++; } if (n) g.ui.toast('The stormcrows want it back!', '#ff7a5a', { milestone: true }); g.save(false);
}
export function skyMarks(mode) {
  const env = mode.env, out = []; if (!env.glide) return out; const p = mode.me.pos, plan = env.plan;
  if (!env.stone.taken) out.push(['❖ Skystone', env.stone.pos, '#bfe8ff', 1.6]);
  const main = plan.main.findIndex(o => o.i === mode.safe.isle), next = main >= 0 && plan.main[main + 1]; const w = next && plan.winds.find(w => w.a === mode.safe.isle && w.b === next.i);
  if (w && mode.me.onGround) out.push(['Updraft', new THREE.Vector3(w.x, w.y, w.z), '#ffffff', 2.4]); else if (next && !mode.me.onGround) out.push(['Next isle', new THREE.Vector3(next.x, next.y, next.z), '#c8f0c0', 1.5]);
  const o = env.rings.filter(o => !o.got).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0]; if (o && !mode.me.onGround) out.push(['Ring', o.pos, '#ffe07a', 0]); return out;
}
export function skyBlips(mode) { const env = mode.env; if (!env.glide) return []; return [...env.plan.isles.map(o => [o.x, o.z, '#9fe8b0']), ...env.living.hawks.filter(h => h.alive).map(h => [h.pos.x, h.pos.z, '#ff4d4d']), ...env.rings.filter(o => !o.got).map(o => [o.x, o.z, '#ffe07a'])]; }
