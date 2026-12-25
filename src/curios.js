// Things adrift between worlds: old probes, cold wrecks, monuments, message buoys, smugglers'
// caches, space reefs and comets. Each system holds a few, and new ones drift in every two hours
// of play. Fly up and press E.
import * as THREE from 'three';
import { RNG, hashStr } from './rng.js';
import { dist } from './gen/universe.js';
import { genItem } from './gen/items.js';
import { record } from './career.js';
import { litMat as lit, glowSprite } from './models.js';
import { clearOf } from './spacefeatures.js';

export const CURIO_PERIOD = 7200;
export const CURIOS = {
  probe: { label: 'Survey probe', verb: 'Read the probe', mark: '⌖', color: '#9fd8ff', w: 3 },
  wreck: { label: 'Cold wreck', verb: 'Salvage the wreck', mark: '▚', color: '#c8a07a', w: 3 },
  monument: { label: 'Monument', verb: 'Study the monument', mark: '◭', color: '#7ff3ff', w: 1.6 },
  buoy: { label: 'Message buoy', verb: 'Play the message', mark: '✉', color: '#ffd34d', w: 2.4 },
  cache: { label: 'Smuggler cache', verb: 'Crack the cache', mark: '▣', color: '#ffb05a', w: 1.8 },
  reef: { label: 'Space reef', verb: 'Harvest the reef', mark: '❋', color: '#ff9fe8', w: 2.2 },
  comet: { label: 'Comet', verb: 'Sample the comet', mark: '☄', color: '#bfefff', w: 1.6 },
};
export const MESSAGES = [
  '“If you’re hearing this, we made it past the belt. Tell Ossa the reactor held. Tell her she was right.”',
  '“Day 212. The whales came back. Nobody on the bridge said a word for an hour.”',
  '“This is a warning to all traffic: do not follow the lights. They are not lights.”',
  '“Happy birthday, little star. By the time this reaches you, you’ll be older than me.”',
  '“Selling: one frigate, slightly on fire. Serious offers only. Quickly.”',
  '“We buried the captain here, facing the sun. If you pass, dim your running lights.”',
  '“Cargo manifest correction: the crates are not empty. Repeat, NOT empty.”',
  '“Whoever finds this, the coordinates were a joke. The treasure was a joke. The lurkers were not.”',
  '“Third colony ship, all well. We can see the new world. It’s green. It’s so green.”',
  '“I left the war today. Took the shuttle and a sandwich. Best decision I ever made.”',
];
export const epoch = P => Math.floor((P.time || 0) / CURIO_PERIOD);
export function curioLog(P) {
  const now = epoch(P);
  if (P.curios?.epoch !== now) P.curios = { epoch: now, used: {} };
  return P.curios;
}

// What is adrift in a system right now. Always at least three things.
export function curioList(U, P, sysId) {
  const r = new RNG(hashStr(`curios:${U.seed}:${sysId}:${epoch(P)}`)), n = r.int(3, 5), out = [];
  for (let i = 0; i < n; i++) {
    let kind = r.weighted(Object.entries(CURIOS).map(([k, c]) => [k, c.w]));
    if (out.some(c => c.kind === kind)) kind = r.weighted(Object.entries(CURIOS).filter(([k]) => !out.some(c => c.kind === k)).map(([k, c]) => [k, c.w]));
    out.push({ i, kind, seed: r.int(1, 1e9), at: r.next(), a: r.range(0, 6.28), y: r.range(-.25, .25), far: r.range(1700, 3600) });
  }
  return out;
}

// A little self-light keeps shapes readable on their night side.
const litMat = o => lit({ emissive: o.color, emissiveIntensity: .16, ...o });
const glow = (c, k = 1.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
function build(kind, r) {
  const g = new THREE.Group(), hull = litMat({ color: 0x69727d, metalness: .6, roughness: .5 }), dark = litMat({ color: 0x2b3038, metalness: .5, roughness: .6 });
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
  if (kind === 'probe') {
    add(cyl(9, 9, 22, 8), hull); add(new THREE.SphereGeometry(20, 20, 8, 0, 6.283, 0, 1.1), litMat({ color: 0xd8dee6, side: THREE.DoubleSide, roughness: .5 }), 0, 0, 0, Math.PI).position.y = 30;
    for (const s of [-1, 1]) { add(box(22, 1, 2), dark, s * 18); add(box(38, 1, 16), litMat({ color: 0x1d3f78, metalness: .7, roughness: .3 }), s * 46); }
    add(cyl(.7, .7, 60, 5), dark, 0, -36); add(new THREE.SphereGeometry(2.4, 8, 6), glow(0x6fd0ff, 2), 0, -66);
  } else if (kind === 'wreck') {
    const L = [[0, 0, 0, 46], [52, 14, -12, 34], [-50, -10, 18, 30]];
    for (const [x, y, z, s] of L) {
      add(cyl(s * .42, s * .5, s * 1.3, 8), hull, x, y, z, r.range(-.4, .4), r.range(0, 3), 1.57 + r.range(-.4, .4));
      for (let k = 0; k < 3; k++) add(new THREE.TorusGeometry(s * r.range(.45, .55), 1.6, 5, 14, r.range(2.4, 5)), dark, x + (k - 1) * s * .4, y, z, 0, 1.57, r.range(0, 6));
      add(box(s * .9, 2, s * .5), dark, x + r.range(-8, 8), y + s * .55, z, r.range(-.6, .6), r.range(0, 3), r.range(-.6, .6));
    }
    for (let k = 0; k < 14; k++) add(box(r.range(3, 12), r.range(1, 5), r.range(3, 10)), k % 2 ? hull : dark, r.gauss() * 60, r.gauss() * 34, r.gauss() * 50, r.next() * 6, r.next() * 6, 0);
    add(new THREE.SphereGeometry(3, 8, 6), glow(0xff7a3a, 2), 8, 24, 10);
  } else if (kind === 'monument') {
    const stone = litMat({ color: 0x8b8f9c, roughness: .85, flatShading: true });
    add(cyl(34, 44, 14, 6), stone, 0, -62); add(cyl(12, 25, 96, 6), stone, 0, -8);
    add(new THREE.SphereGeometry(13, 10, 8), stone, 0, 52); // a robed figure, arms raised to a ring
    for (const s of [-1, 1]) add(cyl(3.4, 5, 50, 6), stone, s * 22, 52, 0, 0, 0, s * -.62);
    add(new THREE.TorusGeometry(30, 2.2, 8, 40), glow(0x7ff3ff, 1.8), 0, 92); g.ring = g.children.at(-1);
    for (let k = 0; k < 6; k++) add(box(2.4, 8, 1), glow(0x7ff3ff, 1.4), Math.cos(k * 1.047) * 39, -61, Math.sin(k * 1.047) * 39, 0, -k * 1.047 + 1.57);
  } else if (kind === 'buoy') {
    add(new THREE.OctahedronGeometry(16, 0), litMat({ color: 0xc9a13c, metalness: .4, roughness: .5, flatShading: true }));
    add(cyl(1.2, 1.2, 58, 6), dark, 0, 0); add(new THREE.TorusGeometry(24, 1.6, 6, 28), hull, 0, 0, 0, 1.57);
    g.lamp = add(new THREE.SphereGeometry(4, 10, 8), glow(0xffd34d, 2.2), 0, 31);
  } else if (kind === 'cache') {
    for (let k = 0; k < 6; k++) add(box(24, 20, 24), litMat({ color: [0x5a4634, 0x46505a, 0x6a3a2c][k % 3], metalness: .3, roughness: .7 }), (k % 3 - 1) * 27, (k > 2 ? 11 : -11), (k % 2) * 5, 0, r.range(-.12, .12));
    add(box(90, 2, 3), dark, 0, 0, 14); add(box(90, 2, 3), dark, 0, 0, -14);
    for (let k = 0; k < 3; k++) add(box(5, 5, 1), glow(0xffa040, 2), (k - 1) * 27, 11, 17);
  } else if (kind === 'reef') {
    const rock = new THREE.SphereGeometry(40, 28, 20), pp = rock.attributes.position;
    const bump = (x, y, z) => 1 + Math.sin(x * .11 + 1) * .13 + Math.sin(y * .15 + z * .1) * .14 + Math.sin(z * .23 + x * .08) * .07;
    for (let k = 0; k < pp.count; k++) { const x = pp.getX(k), y = pp.getY(k), z = pp.getZ(k), n = bump(x, y, z); pp.setXYZ(k, x * n, y * n * .7, z * n); }
    rock.computeVertexNormals(); add(rock, litMat({ color: 0x5a4a5e, roughness: .95 }));
    const cols = [0xff5fb8, 0x4fe8c0, 0xff9a4a, 0xa878ff].map(c => litMat({ color: c, emissiveIntensity: .3, roughness: .6 })), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Vector3();
    const twig = (from, dir, len, w, m, deep) => { // branching coral
      const b = add(cyl(w * .55, w, len, 6), m); b.quaternion.setFromUnitVectors(up, dir); b.position.copy(from).addScaledVector(dir, len / 2);
      const tip = from.clone().addScaledVector(dir, len);
      if (!deep) { const t = add(new THREE.SphereGeometry(w * .9, 6, 5), m); t.position.copy(tip); return; }
      for (let k = 0; k < 3; k++) twig(tip, dir.clone().add(q.set(r.range(-.7, .7), r.range(-.7, .7), r.range(-.7, .7))).normalize(), len * .7, w * .6, m, deep - 1);
    };
    for (let k = 0; k < 11; k++) {
      d.set(r.gauss(), r.gauss(), r.gauss()).normalize();
      const at = d.clone().multiplyScalar(38 * bump(d.x * 40, d.y * 40, d.z * 40)); at.y *= .7;
      if (k % 3 === 2) for (let j = 0; j < 4; j++) { const c = add(new THREE.SphereGeometry(r.range(4, 9), 10, 7), cols[k % 4]); c.position.copy(at).add(q.set(r.gauss() * 6, r.gauss() * 5, r.gauss() * 6)); c.scale.y = .6; }
      else twig(at, d.clone(), r.range(11, 17), r.range(2, 3.2), cols[k % 4], 2);
    }
  } else {
    add(new THREE.IcosahedronGeometry(30, 1), litMat({ color: 0xa9d4e6, emissive: 0x3f7f9f, emissiveIntensity: .5, roughness: .5, flatShading: true }));
    g.add(glowSprite(0xbfefff, 210, .7), glowSprite(0x6fc4ff, 420, .3));
    const n = 220, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color(); // a tail streaming along -z
    for (let k = 0; k < n; k++) {
      const t = (k / n) ** 1.3, w = 8 + t * 75; pos.set([r.gauss() * w * .5, r.gauss() * w * .5, -t * 950], k * 3);
      c.setHex(0x8fdcff).multiplyScalar(.075 * (1 - t) ** 1.5); col.set([c.r, c.g, c.b], k * 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ map: glowSprite(0, 1).material.map, vertexColors: true, size: 130, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
  return g;
}

export function placeCurios(mode) {
  const P = mode.game.player, U = mode.U, used = curioLog(P).used[mode.sysId] || [];
  mode.curios = [];
  const anchors = [...mode.stations, ...mode.planets].map(o => ({ pos: o.pos, clear: o.radius }));
  for (const c of curioList(U, P, mode.sysId)) {
    if (used.includes(c.i)) continue;
    const at = c.i === 0 && mode.stations[0] ? { pos: mode.stations[0].pos, clear: mode.stations[0].radius } : anchors[Math.floor(c.at * anchors.length)] || { pos: new THREE.Vector3(7000, 0, 0), clear: 500 };
    const mesh = build(c.kind, new RNG(c.seed)), R = at.clear + c.far;
    mesh.position.set(Math.cos(c.a) * R, c.y * R, Math.sin(c.a) * R).add(at.pos);
    clearOf(mode, mesh.position, 600);
    if (c.kind === 'comet') { mesh.scale.setScalar(1.5); mesh.lookAt(0, 0, 0); } // the tail points away from the star
    else mesh.scale.setScalar(1.6);
    mode.scene.add(mesh);
    mode.curios.push({ ...c, mesh, pos: mesh.position, taken: false });
  }
}
export function updateCurios(mode, dt) {
  for (const c of mode.curios || []) {
    if (c.kind === 'comet') continue;
    c.mesh.rotation.y += dt * (c.kind === 'wreck' ? .05 : c.kind === 'monument' ? .03 : .12);
    if (c.mesh.ring) c.mesh.ring.rotation.y += dt * .5;
    if (c.mesh.lamp) c.mesh.lamp.visible = c.taken || (mode.time * 1.3) % 1 < .5;
  }
}
export function curioNear(mode) {
  return (mode.curios || []).find(c => !c.taken && c.pos.distanceTo(mode.player.pos) < 330) || null;
}

export function useCurio(mode, c) {
  if (c.taken) return;
  const g = mode.game, P = g.player, U = mode.U, lvl = mode.sys.level, r = mode.rng, T = CURIOS[c.kind];
  const say = (t, big) => g.ui.toast(t, T.color, big ? { milestone: true } : undefined);
  // Anything that goes in the hold checks for room first, so nothing is lost to a full one.
  const haul = (id, n, name) => { const got = g.addCargo(id, n); if (got) say(`+${got} ${name}`); else g.ui.toast('Cargo hold full', '#ff7a5a'); return got; };
  if (c.kind === 'wreck') {
    const parts = 4 + r.int(0, 4) + Math.floor(lvl / 3);
    P.parts = (P.parts || 0) + parts; say(`+${parts} parts from the wreck`);
    if (r.chance(.5)) g.addCargo(r.pick(['ore', 'tech', 'fuel']), r.int(1, 3));
    if (r.chance(.25)) g.giveItem(genItem(r, { level: lvl, luck: .1 }));
  } else if (c.kind === 'reef') { if (!haul('bio', r.int(3, 5), 'Xeno Biomatter')) return; }
  else if (c.kind === 'comet') { if (!haul('crystal', r.int(2, 4), 'Void Crystals')) return; }
  else if (c.kind === 'cache') {
    const loot = genItem(r, { level: lvl + 1, luck: .3 });
    if (g.giveItem(loot) === false) return;
    g.addCredits(80 + lvl * 35);
    if (mode.sysId !== U.startSystem && r.chance(.4)) {
      const pir = U.factions.filter(f => f.ideology === 'pirate');
      for (const s of mode.spawnGroup({ faction: r.pick(pir).id, n: r.int(2, 3), role: 'raid', at: c.pos.clone().add(new THREE.Vector3(900, 120, -500)) })) { s.target = mode.player; s.state = 'attack'; s.aggro.add(mode.player); }
      g.ui.toast('The cache was wired. Its owners are here!', '#ff5a5a');
    }
  } else if (c.kind === 'probe') {
    const here = U.systems[mode.sysId], near = U.systems.filter(s => !P.discovered.includes(s.id)).sort((a, b) => dist(here, a) - dist(here, b))[0];
    if (near) { P.discovered.push(near.id); g.progress('cartographer'); say(`Star chart recovered · ${near.name} added to your map`, true); }
    const cr = 60 + lvl * 25; g.addCredits(cr, 'survey data');
  } else if (c.kind === 'monument') {
    say('You circle the monument. Someone wanted this remembered', true);
    g.precursorClue('The inscription hides a star position');
  } else {
    g.ui.dialog('Message buoy', mode.sys.name, MESSAGES[c.seed % MESSAGES.length], [{ label: 'Close', fn: () => g.ui.close() }]);
  }
  c.taken = true;
  const log = curioLog(P); (log.used[mode.sysId] ??= []).push(c.i);
  if (['wreck', 'cache', 'reef'].includes(c.kind)) { mode.scene.remove(c.mesh); mode.proj.flash(c.pos.clone(), new THREE.Color(T.color).getHex(), 60, .6); c.gone = true; }
  g.audio.loot(2);
  g.addXP((c.kind === 'monument' ? 60 : c.kind === 'buoy' ? 35 : 25) + lvl * 6, null);
  g.orderProgress('drift');
  g.codexNote(record(P, 'curios', c.kind));
}
