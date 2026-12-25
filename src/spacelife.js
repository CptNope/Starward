// Life between the worlds. Every system has its own species that live in open space: leviathans,
// void jellies, star rays and shoals, plus lurkers in the dangerous ones. Species and their paths
// are fixed per system. Scanning one catalogues it, and each herd has one gift to give.
import * as THREE from 'three';
import { RNG, hashStr, clamp } from './rng.js';
import { cultureWord } from './gen/names.js';
import { catalogue } from './fauna.js';
import { record } from './career.js';
import { litMat, glowSprite } from './models.js';
import { clearOf } from './spacefeatures.js';
import { Q } from './quality.js';

export const SPACE_KINDS = {
  leviathan: { label: 'Leviathan', noun: ['leviathan', 'whale', 'wanderer'], herd: [1, 3], size: [190, 260], speed: 34, reach: 420, spread: 520, color: '#8fd0ff',
    gift: 'Ride its wake', blurb: 'Drifts between worlds, singing. Its wake restores your shield and energy.' },
  jelly: { label: 'Void jelly', noun: ['jelly', 'lantern', 'bell'], herd: [6, 10], size: [26, 58], speed: 14, reach: 260, spread: 330, color: '#ff9fe8',
    gift: 'Gather shed bells', blurb: 'Blooms in slow, glowing clouds. Sheds biomatter you can collect.' },
  ray: { label: 'Star ray', noun: ['ray', 'manta', 'glider'], herd: [4, 7], size: [44, 66], speed: 95, reach: 300, spread: 300, color: '#9fffd8',
    gift: 'Fly with the flock', blurb: 'Flies in formation and will let a careful pilot join.' },
  shoal: { label: 'Spark shoal', noun: ['sparks', 'darters', 'motes'], herd: [70, 70], size: [7, 9], speed: 60, reach: 300, spread: 150, color: '#ffe08a',
    gift: 'Sift the shoal', blurb: 'Thousands of crystal-eaters moving as one. They drop what they cannot digest.' },
  lurker: { label: 'Lurker', noun: ['lurker', 'lamprey', 'reaver'], herd: [2, 4], size: [34, 46], speed: 165, reach: 0, spread: 260, color: '#ff6b6b',
    blurb: 'Nests in the dark and attacks ships that come within 1.3 km.' },
};
export const SCAN_TIME = 3, AGGRO = 1300, LEASH = 4200;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _o = new THREE.Object3D();

// The species of one system. The first system never has lurkers.
export function spaceRoster(U, sys) {
  const r = new RNG(hashStr('spacelife:' + U.seed + ':' + sys.id));
  const culture = U.species[r.int(0, U.species.length - 1)].culture;
  const kinds = r.shuffle(['leviathan', 'jelly', 'ray', 'shoal']).slice(0, r.chance(0.4) ? 3 : 2);
  if (sys.id !== U.startSystem && r.chance(0.15 + sys.danger * 0.1)) kinds.push('lurker');
  return kinds.map((kind, i) => {
    const T = SPACE_KINDS[kind], root = cultureWord(culture, r, 2);
    return { key: `${sys.id}/space/${i}`, name: root[0].toUpperCase() + root.slice(1) + ' ' + r.pick(T.noun), temper: kind, plan: kind,
      kind, seed: r.int(1, 1e9), n: r.int(...T.herd), hue: r.next() };
  });
}

// ---------------- Bodies ----------------
// Lofted rings along +z (the head) plus flat fins, with vertex colours and a glow channel.
class Body {
  constructor() { this.p = []; this.c = []; this.g = []; this.i = []; }
  v(x, y, z, col, glow = 0) { this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.g.push(glow); return this.p.length / 3 - 1; }
  loft(rings, seg, paint) {
    let prev = null;
    for (const [k, [z, rx, ry, y = 0]] of rings.entries()) {
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * Math.PI * 2, sy = Math.sin(a), [col, glow] = paint(k / (rings.length - 1), sy, a);
        row.push(this.v(Math.cos(a) * rx, y + sy * ry, z, col, glow));
      }
      if (prev) for (let j = 0; j < seg; j++) this.i.push(prev[j], row[j], prev[j + 1], prev[j + 1], row[j], row[j + 1]);
      prev = row;
    }
  }
  fin(pts, col, tip, glow = 0) {
    const first = this.v(...pts[0], col, 0);
    const rest = pts.slice(1).map(q => this.v(...q, tip, glow));
    for (let k = 0; k < rest.length - 1; k++) this.i.push(first, rest[k], rest[k + 1]);
  }
  // A curved wing: `lead` and `trail` give the front and back edge (z) at each point along the span.
  wing(x0, x1, y, lead, trail, col, tip, glow, side) {
    const N = 9, M = 4; let prev = null;
    for (let i = 0; i <= N; i++) {
      const u = i / N, row = [], a = lead(u), b = trail(u);
      for (let j = 0; j <= M; j++) {
        const w = j / M, edge = Math.max(u ** 3, j === M ? .8 : j === 0 ? .35 : 0) * Math.min(1, u * 3);
        row.push(this.v(side * (x0 + (x1 - x0) * u), y(u) + Math.sin(w * Math.PI) * .03 * (1 - u), a + (b - a) * w, col.clone().lerp(tip, edge), glow * edge));
      }
      if (prev) for (let j = 0; j < M; j++) this.i.push(prev[j], row[j], prev[j + 1], prev[j + 1], row[j], row[j + 1]);
      prev = row;
    }
  }
  // A long ribbon trailing down -z.
  ribbon(x, y, L, w, col, tip, wave) {
    const N = 10; let prev = null;
    for (let i = 0; i <= N; i++) {
      const u = i / N, k = 1 - u * .5, ww = w * (1 - u) ** .7 + .003, ox = x * k + Math.sin(u * 7 + wave) * .05 * u, oy = y * k + Math.cos(u * 6 + wave) * .05 * u, c = col.clone().lerp(tip, u);
      const n = Math.hypot(x, y) || 1, row = [this.v(ox - y / n * ww, oy + x / n * ww, .05 - u * L, c, .25 + u * .6), this.v(ox + y / n * ww, oy - x / n * ww, .05 - u * L, c, .25 + u * .6)];
      if (prev) this.i.push(prev[0], row[0], prev[1], prev[1], row[0], row[1]);
      prev = row;
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    g.setIndex(this.i); g.computeVertexNormals();
    return g;
  }
}
const hsl = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l);

function bodyFor(kind, sp) {
  const b = new Body(), h = sp.hue;
  if (kind === 'leviathan') {
    const back = hsl(0.55 + h * 0.2, 0.5, 0.13), belly = hsl(0.52 + h * 0.2, 0.3, 0.42), spot = hsl(0.45 + h * 0.35, 1, 0.62);
    const rings = [[-1, .015, .03, .05], [-.85, .035, .06, .05], [-.6, .09, .1, .03], [-.3, .17, .17, .01], [0, .23, .21, 0], [.25, .25, .22, 0], [.5, .22, .2, -.01], [.72, .16, .15, -.03], [.88, .09, .09, -.05], [.95, .01, .01, -.055]];
    b.loft(rings, 22, (t, sy, a) => {
      const line = Math.abs(sy - 0.12) < 0.16 && t > .12 && t < .93, throat = sy < -.25 && t > .55 && Math.round(a * 22 / 6.283) % 2;
      return line ? [spot, 1] : [back.clone().lerp(belly, clamp(.35 - sy * .9, 0, 1)).multiplyScalar(throat ? .7 : 1), 0];
    });
    for (const s of [-1, 1]) {
      b.wing(.16, .82, u => -.08 - u * u * .16, u => .45 - u * .2 - u ** 3 * .42, u => .2 - u * .26 + u ** 2 * -.12, back, spot, .7, s);
      b.wing(.01, .4, u => .05 + u * .04, u => -.9 - u * .12 - u ** 3 * .14, u => -1.06 - Math.sin(u * 3.1) * .07 - u ** 2 * .1, back, spot, .8, s);
    }
    b.fin([[0, .2, -.02], [0, .3, -.16], [0, .34, -.24], [0, .27, -.29], [0, .13, -.28]], back, spot, .5);
    for (let k = 0; k < 26; k++) { // a scatter of lights along the flanks
      const z = .75 - k * .055, side = k % 2 ? 1 : -1, w = z > 0 ? .24 - z * z * .2 : .24 + z * .25, q = .012 + (k * 7 % 5) * .003, y = .06 + Math.sin(k * 2.4) * .07, x = side * (w * Math.sqrt(Math.max(.1, 1 - (y / .22) ** 2)) + .006);
      b.fin([[x, y - q, z], [x, y, z + q], [x, y + q, z], [x, y, z - q], [x, y - q, z]], spot, spot, 1);
    }
  } else if (kind === 'jelly') {
    const bell = hsl(.5 + h * .45, .8, .32), rib = hsl(.55 + h * .45, .9, .5), rim = hsl(.62 + h * .45, 1, .62);
    b.loft([[.62, .02, .02], [.6, .16, .16], [.53, .32, .32], [.4, .47, .47], [.22, .56, .56], [.06, .57, .57], [-.04, .52, .52], [.02, .43, .43], [.2, .3, .3], [.3, .05, .05]], 32,
      (t, sy, a) => { const r = Math.round(a / 6.2832 * 32) % 4 === 0; return t > .62 && t < .8 ? [rim, .9] : r ? [rib, .6] : [bell, .12 + t * .2]; });
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.2832; b.ribbon(Math.cos(a) * .47, Math.sin(a) * .47, 1.1 + (k * 5 % 4) * .4, .018, bell, rim, k); }
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832; b.ribbon(Math.cos(a) * .16, Math.sin(a) * .16, 1.3 + (k % 2) * .3, .075, rib, rim, k * 2); }
  } else if (kind === 'ray') {
    const top = hsl(.4 + h * .35, .7, .13), edge = hsl(.42 + h * .35, 1, .5);
    b.loft([[-.55, .02, .02], [-.3, .12, .06], [.05, .2, .1], [.35, .17, .08], [.52, .08, .04], [.56, .01, .01]], 12, (t, sy) => [sy > .6 && t > .2 ? edge : top, sy > .6 && t > .2 ? .8 : 0]);
    for (const s of [-1, 1]) {
      b.wing(.1, 1.2, u => .02 + u * .05, u => .46 - u * .12 - u ** 2.4 * .5, u => -.42 + u * .28 + Math.sin(u * 3.14) * .1 - u ** 4 * .12, top, edge, .8, s);
      b.fin([[s * .1, .01, .5], [s * .16, .02, .74], [s * .22, .01, .7], [s * .19, 0, .46]], top, edge, .5);
    }
    b.fin([[-.012, 0, -.5], [.012, 0, -.5], [.004, 0, -1.7], [-.004, 0, -1.7]], top, edge, .9);
  } else if (kind === 'shoal') {
    const c = hsl(.08 + h * .5, 1, .5);
    b.loft([[-.5, .02, .1], [0, .18, .3], [.5, .01, .01]], 6, () => [c, .8]);
    b.fin([[0, 0, -.4], [0, .35, -.85], [0, -.35, -.85]], c, c, 1);
  } else {
    const hide = hsl(.95 + h * .1, .35, .13), vein = hsl(.98 + h * .08, 1, .52);
    b.loft([[-1.1, .01, .01], [-.7, .07, .09], [-.2, .16, .18], [.2, .22, .22], [.5, .2, .19], [.62, .26, .24], [.6, .15, .14], [.35, .02, .02]], 14, (t, sy, a) => t > .82 ? [vein, 1] : [hide, 0]);
    for (let k = 0; k < 6; k++) { // jaws
      const a = k / 6 * 6.283, x = Math.cos(a), y = Math.sin(a), w = .07;
      b.fin([[x * .24 - y * w, y * .24 + x * w, .55], [x * .24 + y * w, y * .24 - x * w, .55], [x * .3, y * .3, .8], [x * .1, y * .1, 1]], hide, vein, .7);
    }
    for (const s of [-1, 1]) b.fin([[s * .15, 0, .15], [s * .75, .12, -.35], [s * .5, .05, -.35], [s * .1, 0, -.35]], hide, vein, .5);
    b.fin([[0, .15, .1], [0, .5, -.4], [0, .1, -.5]], hide, vein, .6);
  }
  return b.geometry();
}
// Swimming happens on the GPU: how far each part of the body moves, by body plan.
const SWIM = {
  leviathan: 'transformed.y += sin(uT*.9 + ph - position.z*2.2)*.07*(1.-position.z) ; transformed.y += sin(uT*.9+ph)*abs(position.x)*.18*step(.24,abs(position.x));',
  jelly: 'float pu = sin(uT*1.6 + ph); transformed.xy *= 1. + pu*.12*step(-.1,position.z); transformed.z += pu*.05; transformed.xy += vec2(sin(uT+position.z*4.+ph),cos(uT*.8+position.z*3.+ph))*.12*max(0.,-position.z);',
  ray: 'transformed.y += sin(uT*3. + ph - position.z*1.5)*.42*position.x*position.x; transformed.x += sin(uT*2.+position.z*4.+ph)*.06*max(0.,-.4-position.z);',
  shoal: 'transformed.x += sin(uT*12. + ph + position.z*4.)*.12;',
  lurker: 'transformed.x += sin(uT*5. + ph - position.z*3.5)*.16*(.7-position.z);',
};
function swimMat(kind, time) {
  const m = litMat({ vertexColors: true, side: THREE.DoubleSide, roughness: .55, metalness: .1, ...(kind === 'jelly' ? { transparent: true, opacity: .7 } : {}) });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = time;
    sh.vertexShader = 'uniform float uT; attribute float glow; varying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      vGlow = glow; float ph = 0.;
      #ifdef USE_INSTANCING
        ph = float(gl_InstanceID)*1.7;
      #else
        ph = dot(modelMatrix[0].xyz, modelMatrix[0].xyz)*.37;
      #endif
      ${SWIM[kind]}`);
    sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * (vGlow*.85 + .06);');
  };
  m.customProgramCacheKey = () => 'swim-' + kind;
  return m;
}

// ---------------- Placement ----------------
export function buildLife(mode) {
  const g = mode.game, sys = mode.sys, time = { value: 0 };
  mode.life = { herds: [], beasts: [], time, song: 6 };
  const rocky = mode.planets.map(p => ({ pos: p.pos, clear: p.radius })), docks = mode.stations.map(s => ({ pos: s.pos, clear: s.radius }));
  const roster = mode.lifeRoster = spaceRoster(mode.U, sys);
  roster.forEach((sp, i) => {
    const r = new RNG(sp.seed), T = SPACE_KINDS[sp.kind];
    // The first herd stays near where ships arrive; others spread over the system's worlds.
    const spots = i === 0 && docks.length ? docks : rocky.length ? rocky : docks;
    const at = spots.length ? r.pick(spots) : { pos: new THREE.Vector3(6000, 0, 0), clear: 800 };
    const R = at.clear + (sp.kind === 'lurker' ? r.range(3600, 4600) : r.range(1300, 2100));
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-.3, .3), r.range(0, 6.28), r.range(-.3, .3)));
    const h = { sp, kind: sp.kind, T, r, at: at.pos.clone(), R, tilt, phase: r.range(0, 6.28), pos: new THREE.Vector3(), dir: new THREE.Vector3(), members: [], gifted: false, wake: 0 };
    const geo = bodyFor(sp.kind, sp), material = swimMat(sp.kind, time);
    if (sp.kind === 'shoal') {
      h.inst = new THREE.InstancedMesh(geo, material, sp.n); h.inst.frustumCulled = false; mode.scene.add(h.inst);
      for (let k = 0; k < sp.n; k++) h.members.push({ off: new THREE.Vector3(r.gauss(), r.gauss() * .6, r.gauss() * 1.4), ph: r.range(0, 6.28), size: r.range(...T.size) });
    } else for (let k = 0; k < sp.n; k++) {
      const size = r.range(...T.size) * (sp.kind === 'leviathan' && k ? .5 : 1), mesh = new THREE.Mesh(geo, material);
      mesh.scale.setScalar(size); mode.scene.add(mesh);
      if (sp.kind === 'jelly' && Q.tier) mesh.add(glowSprite(hsl(.55 + sp.hue * .45, .9, .55).getHex(), 2.4, .16));
      const m = { mesh, size, ph: r.range(0, 6.28), off: k || sp.kind !== 'leviathan' ? new THREE.Vector3(r.range(-1, 1), r.range(-.5, .5), r.range(-1, 1)).multiplyScalar(T.spread) : new THREE.Vector3() };
      if (sp.kind === 'ray') { const side = k % 2 ? 1 : -1, row = Math.ceil(k / 2); m.off.set(side * row * 95, row * 8, -row * 85); }
      if (sp.kind === 'lurker') makeLurker(mode, h, m, k);
      h.members.push(m);
    }
    mode.life.herds.push(h);
    place(mode, h, 0);
    if (sp.kind === 'lurker') for (const b of h.members) b.pos.copy(b.off).add(h.pos);
  });
  updateLife(mode, 0);
}

function place(mode, h, t) {
  const a = h.phase + t * h.T.speed * (h.kind === 'lurker' ? .15 : 1) / h.R;
  h.pos.set(Math.cos(a) * h.R, Math.sin(a * 2) * h.R * .08, Math.sin(a) * h.R).applyQuaternion(h.tilt).add(h.at);
  clearOf(mode, h.pos, 520);
  h.dir.set(-Math.sin(a), Math.cos(a * 2) * .16, Math.cos(a)).applyQuaternion(h.tilt).normalize();
}

// ---------------- Lurkers ----------------
// They look enough like a ship to the targeting code that locks, lead markers and missiles all work.
function makeLurker(mode, h, m, k) {
  const lvl = mode.sys.level, hp = Math.round((70 + lvl * 26) * (m.size / 40));
  const b = Object.assign(m, {
    beast: true, alive: true, isPlayer: false, ally: false, disabled: false, name: h.sp.name, level: lvl, faction: null, aggro: new Set(),
    hc: { name: 'Lurker', size: 1 }, hull: hp, shield: 0, st: { hullMax: hp, shieldMax: 1 }, radius: m.size * .5,
    pos: m.mesh.position, vel: new THREE.Vector3(), state: 'idle', bite: 0, herd: h,
    hit(dmg, dtype, src) {
      if (!this.alive) return;
      this.hull -= dmg * (dtype === 'kinetic' || dtype === 'explosive' ? 1.2 : dtype === 'ion' ? .5 : 1);
      if (src?.owner?.isPlayer || src?.owner?.ally) for (const o of h.members) wake(mode, o);
      if (this.hull <= 0) lurkerDown(mode, this, src?.owner);
    },
  });
  mode.life.beasts.push(b);
  return b;
}
function wake(mode, b) {
  if (!b.alive || b.state !== 'idle') return;
  b.state = 'hunt'; b.aggro.add(mode.player);
  if (!b.herd.warned) { b.herd.warned = true; mode.game.ui.toast(`${b.herd.sp.name}s are hunting you!`, '#ff7a5a'); }
}
function lurkerDown(mode, b, by) {
  b.alive = false; b.mesh.visible = false;
  mode.proj.explosion(b.pos.clone(), 30);
  const g = mode.game, P = g.player;
  if (!by || !(by.isPlayer || by.ally)) return;
  g.addXP(14 + b.level * 7, `${b.name} killed`);
  g.orderProgress('hunt');
  mode.spawnCrate(b.pos.clone(), { cargo: 'bio', qty: 2, label: 'Xeno Biomatter', color: 0xff7a9a });
  logSpecies(g, mode, b.herd.sp);
  if (b.herd.members.every(o => !o.alive)) {
    const cr = 120 + b.level * 45;
    g.addCredits(cr, 'nest cleared');
    g.ui.toast(`Nest cleared · +${cr} cr`, '#ffd34d');
    if (mode.rng.chance(.35)) mode.spawnCrate(b.pos.clone().add(_a.set(40, 0, 0)), { cargo: 'relic', qty: 1, label: 'Xeno Relic', color: 0xffc94d });
  }
}
function lurkerMove(mode, h, b, dt) {
  const p = mode.player, d = b.pos.distanceTo(p.pos);
  if (b.state === 'idle') {
    _a.copy(b.off).applyQuaternion(_q.setFromAxisAngle(_c.set(0, 1, 0), mode.time * .25 + b.ph)).add(h.pos);
    b.vel.copy(_a).sub(b.pos).clampLength(0, 60);
    if (p.alive && !mode.descent && d < AGGRO) for (const o of h.members) wake(mode, o);
  } else {
    if (!p.alive || mode.descent || b.pos.distanceTo(h.pos) > LEASH || (mode.cruise > .6 && d > 2500)) { b.state = 'idle'; b.aggro.clear(); h.warned = false; return; }
    b.bite -= dt;
    if (b.bite > 0) _a.copy(b.vel).normalize().multiplyScalar(h.T.speed * 1.15); // peel away after a bite
    else _a.copy(p.pos).addScaledVector(p.vel, Math.min(1.2, d / 260)).sub(b.pos).add(_b.set(Math.sin(mode.time * 2 + b.ph), Math.cos(mode.time * 1.7 + b.ph), 0).multiplyScalar(Math.min(60, d * .12))).setLength(h.T.speed);
    b.vel.lerp(_a, 1 - Math.exp(-2.2 * dt));
    if (b.bite <= 0 && d < b.radius + p.radius + 14) {
      b.bite = 2.4;
      p.hit(9 + b.level * 2.6, 'kinetic', { owner: b });
      b.vel.add(_b.set(Math.sin(b.ph * 7), Math.cos(b.ph * 5), Math.sin(b.ph * 3)).multiplyScalar(110));
    }
  }
  b.pos.addScaledVector(b.vel, dt);
}

// ---------------- Update ----------------
export function updateLife(mode, dt) {
  const L = mode.life;
  if (!L) return;
  const p = mode.player, t = mode.time, g = mode.game;
  L.time.value = t;
  for (const h of L.herds) {
    place(mode, h, t);
    h.d = h.pos.distanceTo(p.pos);
    if (h.kind === 'lurker') {
      for (const b of h.members) if (b.alive) {
        lurkerMove(mode, h, b, dt);
        if (b.vel.lengthSq() > 1) b.mesh.lookAt(_a.copy(b.pos).add(b.vel));
      }
      continue;
    }
    if (h.d > 16000 && t > 1) { if (h.inst) h.inst.visible = false; continue; } // too far to see
    _o.position.copy(h.pos); _o.up.set(0, 1, 0); _o.lookAt(_a.copy(h.pos).add(h.dir));
    if (h.inst) {
      h.inst.visible = true;
      const pulse = 1 + Math.sin(t * .7) * .25;
      for (let k = 0; k < h.members.length; k++) {
        const m = h.members[k];
        _a.copy(m.off).multiplyScalar(h.T.spread * .5 * pulse);
        _a.x += Math.sin(t * 1.1 + m.ph) * 34; _a.y += Math.cos(t * .9 + m.ph) * 26; _a.z += Math.sin(t * .8 + m.ph * 2) * 40;
        _a.applyQuaternion(_o.quaternion).add(h.pos);
        h.inst.setMatrixAt(k, _m.compose(_a, _o.quaternion, _s.setScalar(m.size)));
      }
      h.inst.instanceMatrix.needsUpdate = true;
      continue;
    }
    for (const m of h.members) {
      _a.copy(m.off);
      _a.y += Math.sin(t * .3 + m.ph) * m.size * .5; _a.x += Math.sin(t * .17 + m.ph) * m.size * .4;
      m.mesh.position.copy(_a.applyQuaternion(_o.quaternion)).add(h.pos);
      if (h.kind === 'jelly') m.mesh.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2 + Math.sin(t * .2 + m.ph) * .35, Math.cos(t * .15 + m.ph) * .3, 0));
      else { m.mesh.quaternion.copy(_o.quaternion); if (h.kind === 'ray') m.mesh.rotateZ(Math.sin(t * .5 + m.ph) * .25); }
      // A nudge, not a crash: animals this size just push a ship aside.
      const reach = m.size * (h.kind === 'leviathan' ? .3 : .45) + p.radius, d = m.mesh.position.distanceTo(p.pos);
      if (d < reach && p.alive) p.pos.addScaledVector(_b.copy(p.pos).sub(m.mesh.position).setLength(1), reach - d);
    }
    // Riding a leviathan's wake.
    if (h.kind === 'leviathan' && h.d < 700 && p.alive) {
      p.shield = Math.min(p.st.shieldMax, p.shield + p.st.shieldMax * .06 * dt);
      p.energy = Math.min(p.st.energyMax, p.energy + 14 * dt);
      L.song -= dt;
      if (L.song <= 0) { L.song = 7 + mode.rng.next() * 6; g.audio.voice(92, 58, 2.6, .05); g.audio.voice(184, 139, 2.2, .025, 'sine', .3, .5); }
    }
    if (h.flying !== undefined && !h.gifted) {
      if (h.d > h.T.reach * 1.7) { h.flying = undefined; g.ui.toast('The flock pulls away. Match its speed to stay with it', '#ff7a5a'); }
      else if ((h.flying += dt) >= 10) {
        h.gifted = true;
        const xp = 60 + mode.sys.level * 12;
        g.addXP(xp, 'Flew with the flock'); p.energy = p.st.energyMax;
        g.ui.toast('The flock accepts you · energy restored', '#9fffd8', { milestone: true });
        g.orderProgress('forage');
      }
    }
  }
  if (mode.lifeScan) {
    const { h } = mode.lifeScan;
    if (h.d > h.T.reach * 1.7 + (h.kind === 'leviathan' ? 200 : 0)) { mode.lifeScan = null; g.ui.toast('Scan interrupted. Stay close to the animals', '#ff7a5a'); }
    else if ((mode.lifeScan.t += dt) >= SCAN_TIME) { mode.lifeScan = null; logSpecies(g, mode, h.sp); }
  }
}

function logSpecies(g, mode, sp) {
  const pay = catalogue(g.player, sp, mode.sys.name + ' · open space', mode.sys.level + 2);
  if (!pay) return;
  g.addCredits(pay.credits); g.addXP(pay.xp, null);
  g.ui.toast(`◎ New species: ${sp.name} · ${SPACE_KINDS[sp.kind].label} · +${pay.credits} cr`, SPACE_KINDS[sp.kind].color, { milestone: true });
  g.ui.toast(SPACE_KINDS[sp.kind].blurb, '#cfe6ff');
  g.progress('xeno');
  g.codexNote(record(g.player, 'spacelife', sp.kind));
}

export const isLogged = (P, h) => !!P.xeno?.[h.sp.key];
export function lifeInteract(mode) {
  if (!mode.life || mode.lifeScan) return null;
  const P = mode.game.player;
  for (const h of mode.life.herds) {
    if (h.kind === 'lurker' || h.flying !== undefined && !h.gifted) continue;
    if (mode.player.pos.distanceTo(h.pos) > h.T.reach) continue;
    if (!isLogged(P, h)) return { type: 'life', h };
    if (!h.gifted) return { type: 'gift', h };
  }
  return null;
}
export function giveGift(mode, h) {
  const g = mode.game, P = g.player, p = mode.player, r = mode.rng;
  if (h.gifted || h.flying !== undefined) return;
  if (h.kind === 'ray') { h.flying = 0; return g.ui.toast('Stay with the flock for 10 seconds', '#9fffd8'); }
  if (h.kind === 'leviathan') {
    h.gifted = true;
    p.shield = p.st.shieldMax; p.energy = p.st.energyMax; p.hull = Math.min(p.st.hullMax, p.hull + p.st.hullMax * .35);
    g.addXP(50 + mode.sys.level * 10, 'Rode a leviathan’s wake');
    g.ui.toast('The song runs through the hull · shield, energy and some plating restored', '#8fd0ff', { milestone: true });
    if (r.chance(.3)) g.precursorClue('The song carries an old signal');
  } else {
    const id = h.kind === 'jelly' ? 'bio' : 'crystal', want = r.int(2, 4), got = g.addCargo(id, want);
    if (!got) return g.ui.toast('Cargo hold full', '#ff7a5a');
    h.gifted = true;
    g.addXP(30 + mode.sys.level * 6, null);
    g.ui.toast(`+${got} ${h.kind === 'jelly' ? 'Xeno Biomatter' : 'Void Crystals'}`, h.T.color);
  }
  g.audio.loot(1);
  g.orderProgress('forage');
}
