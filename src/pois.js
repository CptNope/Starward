// Points of interest scattered across every landing: plants to harvest, crashed pods, nests,
// monoliths, healing springs and survey cairns. They're rolled per landing from the planet seed,
// so each visit has the same places; harvests and finds reset when you come back.
import * as THREE from 'three';
import { mat, fuse, glowSprite as glow } from './models.js';
import { COMMODITIES } from './gen/items.js';
import { useCave } from './cavern.js';
import { cast } from './fishing.js';
import { wildSeed } from './garden.js';

export const FLORA = {
  desert: ['Dune lantern', 0xffb35a], ice: ['Frostbell', 0x8fe8ff], jungle: ['Glowcap', 0x7dff8a], volcanic: ['Emberroot', 0xff6a3a],
  toxic: ['Bilebloom', 0xc6ff4a], barren: ['Dustmoss', 0xd8c8a0], ocean: ['Tidepearl', 0x6ad5ff], crystal: ['Prism fern', 0xd59bff],
};
export const POI = {
  forage: { mark: '❀', color: '#8dff9a', weight: 4 },
  pod: { mark: '⬣', color: '#ffb05a', weight: 1.6, label: 'Search the crashed escape pod' },
  nest: { mark: '◍', color: '#ff8f6a', weight: 1.4, label: 'Take an egg from the nest' },
  shrine: { mark: '◬', color: '#7ff3ff', weight: 1.1, label: 'Touch the monolith' },
  spring: { mark: '≋', color: '#6ad5ff', weight: 1.2, label: 'Rest at the spring' },
  cairn: { mark: '⌂', color: '#ffd34d', weight: 1.1, label: 'Read the survey cairn' },
  // One on every landing: the way down to the cavern.
  cave: { mark: '◗', color: '#ffc26a', weight: 0, label: 'Climb down into the cavern' },
  // Fishing: a few on each world and one below it.
  pool: { mark: '≈', color: '#7fd8ff', weight: 0, label: 'Cast a line' },
  // The way down to the reef, on worlds that have a sea under them.
  hole: { mark: '◉', color: '#6ae0ff', weight: 0, label: 'Dive into the blue hole' },
  // The way up, on worlds with isles above the clouds.
  lift: { mark: '⇧', color: '#e8f4ff', weight: 0, label: 'Ride the updraft' },
  // A Precursor temple, on about half of all worlds.
  temple: { mark: '◈', color: '#7ff3ff', weight: 0, label: 'Enter the temple' },
  // These live in caverns.
  heart: { mark: '❖', color: '#ffc26a', weight: 0, label: 'Take the heartstone' },
  fungus: { mark: '❀', color: '#8dff9a', weight: 0, label: 'Harvest the cave bloom' },
  fossil: { mark: '◠', color: '#e8dcc0', weight: 0, label: 'Study the fossil' },
  mural: { mark: '▦', color: '#ffb86a', weight: 0, label: 'Study the painted wall' },
  // These two only appear during happenings.
  meteorite: { mark: '☄', color: '#ffb86a', weight: 0, label: 'Chip the meteorite' },
  fulgurite: { mark: 'ϟ', color: '#bfe0ff', weight: 0, label: 'Collect the fulgurite' },
};

// Choose kinds and spots. `spot()` returns a free {x,z} away from camps, towns and the pad, or null.
export function planPois(r, biome, count, spot) {
  const out = [], kinds = Object.entries(POI).filter(([, v]) => v.weight > 0).map(([k, v]) => [k, v.weight]);
  for (let i = 0; i < count; i++) {
    const at = spot();
    if (!at) continue;
    const kind = i < 3 ? 'forage' : r.weighted(kinds);
    const flora = FLORA[biome.id] || FLORA.barren;
    out.push({ kind, x: at.x, z: at.z, seed: r.int(1, 1e9), name: kind === 'forage' ? flora[0] : null, color: flora[1] });
  }
  return out;
}

export function poiLabel(p) {
  if (p.kind === 'forage') return 'Harvest ' + p.name;
  return POI[p.kind].label;
}

// Glows need a canvas; headless audits build the terrain without one.
const glowSprite = (c, size, op) => typeof document === 'undefined' ? new THREE.Object3D() : glow(c, size, op);

// Meshes. Simple shapes with a glow so they read from a distance.
export function buildPoi(scene, p, y, boxes) {
  const g = new THREE.Group(); g.position.set(p.x, y, p.z);
  const add = (geo, m, x = 0, yy = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); g.add(o); return o; };
  const r = (() => { let s = p.seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  if (p.kind === 'forage') {
    const stem = mat(0x3a4a2a, { rough: 0.9 }), bulb = mat(p.color, { emissive: p.color, ei: 0.9 });
    for (let i = 0; i < 5; i++) {
      const a = r() * 6.28, d = r() * 1.1, h = 0.5 + r() * 0.9;
      add(new THREE.CylinderGeometry(0.03, 0.05, h, 5), stem, Math.cos(a) * d, h / 2, Math.sin(a) * d);
      add(new THREE.SphereGeometry(0.13 + r() * 0.1, 8, 6), bulb, Math.cos(a) * d, h + 0.08, Math.sin(a) * d);
    }
    g.add(glowSprite(p.color, 3.2, 0.5));
  } else if (p.kind === 'pod') {
    const hull = add(new THREE.CapsuleGeometry(0.9, 1.8, 4, 10), mat(0xb9bcc4, { metal: 0.6, rough: 0.4 }), 0, 0.6, 0);
    hull.rotation.set(0.25, 0, 1.15);
    add(new THREE.TorusGeometry(1.4, 0.18, 6, 18), mat(0x4a3a2a, { rough: 1 }), 0, 0.05, 0).rotation.x = Math.PI / 2;
    const beacon = glowSprite(0xff8a3a, 2.4, 0.9); beacon.position.set(0.9, 1.4, 0); g.add(beacon);
    boxes.push({ minX: p.x - 1.3, maxX: p.x + 1.3, minZ: p.z - 1.3, maxZ: p.z + 1.3, top: y + 1.3 });
  } else if (p.kind === 'nest') {
    add(new THREE.TorusGeometry(1.2, 0.35, 6, 14), mat(0x5a4632, { rough: 1 }), 0, 0.2, 0).rotation.x = Math.PI / 2;
    const shell = mat(0xe8dcc0, { emissive: p.color, ei: 0.25, rough: 0.5 });
    for (let i = 0; i < 4; i++) { const e = add(new THREE.SphereGeometry(0.32, 10, 8), shell, Math.cos(i * 1.7) * 0.5, 0.35, Math.sin(i * 1.7) * 0.5); e.scale.y = 1.35; }
  } else if (p.kind === 'shrine') {
    add(new THREE.CylinderGeometry(0.35, 0.75, 5.5, 4), mat(0x2a2f3a, { metal: 0.3, rough: 0.6 }), 0, 2.75, 0).rotation.y = Math.PI / 4;
    add(new THREE.TorusGeometry(0.75, 0.06, 6, 20), mat(0x7ff3ff, { emissive: 0x7ff3ff, ei: 1.6 }), 0, 3.4, 0).rotation.x = Math.PI / 2;
    const halo = glowSprite(0x7ff3ff, 5, 0.55); halo.position.y = 4.2; g.add(halo);
    boxes.push({ minX: p.x - 0.8, maxX: p.x + 0.8, minZ: p.z - 0.8, maxZ: p.z + 0.8, top: y + 5.5 });
  } else if (p.kind === 'spring') {
    add(new THREE.CircleGeometry(1.8, 20), new THREE.MeshBasicMaterial({ color: 0x6ad5ff, transparent: true, opacity: 0.7 }), 0, 0.06, 0).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 6; i++) add(new THREE.DodecahedronGeometry(0.35 + r() * 0.2, 0), mat(0x6a6a72, { rough: 0.9 }), Math.cos(i) * 2, 0.15, Math.sin(i) * 2);
    const mist = glowSprite(0x9fe8ff, 4, 0.45); mist.position.y = 0.8; g.add(mist);
  } else if (p.kind === 'meteorite' || p.kind === 'fulgurite') {
    const hot = p.kind === 'meteorite';
    add(new THREE.TorusGeometry(hot ? 2.2 : 1.1, hot ? 0.5 : 0.2, 6, 16), mat(0x2a2420, { rough: 1 }), 0, 0.1, 0).rotation.x = Math.PI / 2;
    const rock = add(hot ? new THREE.IcosahedronGeometry(0.9, 0) : new THREE.OctahedronGeometry(0.45, 0),
      hot ? mat(0x3a2e2a, { emissive: 0xff6a20, ei: 0.6, rough: 0.7 }) : mat(0xdcefff, { emissive: 0x9fd0ff, ei: 0.9, metal: 0.4, rough: 0.2 }), 0, hot ? 0.5 : 0.45, 0);
    rock.rotation.set(r() * 3, r() * 3, r() * 3);
    if (!hot) rock.scale.set(0.6, 1.6, 0.6);
    const glow = glowSprite(hot ? 0xff7a2a : 0xbfe0ff, hot ? 4 : 2.4, 0.7); glow.position.y = 0.8; g.add(glow);
  } else if (p.kind === 'cave') {
    // A rock hood over a dark mouth, facing away from the hill behind it.
    const rock = mat(0x6a625c, { rough: 1, metal: 0 }), dark = new THREE.MeshBasicMaterial({ color: 0x040506 }), yaw = r() * 6.28;
    g.rotation.y = yaw;
    for (let i = 0; i < 11; i++) {
      const a = -.25 + i / 10 * 3.64, k = .85 + r() * .4, o = add(new THREE.DodecahedronGeometry(k, 0), rock, Math.cos(a) * 3.3, Math.sin(a) * 3.3 + .1, -.2 - r() * .5);
      o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.z = 1.5;
    }
    for (let i = 0; i < 7; i++) { const o = add(new THREE.DodecahedronGeometry(1.5 + r() * .8, 0), rock, (r() - .5) * 5, .4 + r() * 1.9, -3.4 - r() * 1.4); o.rotation.set(r() * 3, r() * 3, 0); }
    add(new THREE.CircleGeometry(3.1, 24), dark, 0, .35, -.9);
    const ramp = add(new THREE.CircleGeometry(2.1, 20), dark, 0, .07, .35); ramp.rotation.x = -Math.PI / 2; ramp.scale.y = .75;
    for (const x of [-2.9, 2.9]) { add(new THREE.CylinderGeometry(.05, .07, 1.5, 5), mat(0x6a4a2a), x, .75, 1.5); add(new THREE.OctahedronGeometry(.2, 0), mat(0xffc26a, { emissive: 0xffa030, ei: 1.8 }), x, 1.65, 1.5); const l = glowSprite(0xffa040, 1.8, .7); l.position.set(x, 1.65, 1.5); g.add(l); }
    const bx = p.x - Math.sin(yaw) * 2.4, bz = p.z - Math.cos(yaw) * 2.4;
    boxes.push({ minX: bx - 1.9, maxX: bx + 1.9, minZ: bz - 1.9, maxZ: bz + 1.9, top: y + 3.4 });
  } else if (p.kind === 'heart') {
    for (let i = 0; i < 9; i++) { const o = add(new THREE.ConeGeometry(.22 + r() * .2, .8 + r() * 1.3, 5), mat(0x3a3038, { rough: .7 }), Math.cos(i * .7) * 1.25, .4, Math.sin(i * .7) * 1.25); o.rotation.set(Math.sin(i * .7) * .5, 0, -Math.cos(i * .7) * .5); }
    const s = p.stone = new THREE.Group(); s.position.y = 1.75; g.add(s);
    s.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.62, 0), mat(0xffc26a, { emissive: 0xff9a30, ei: 1.5, rough: .2 })));
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.16, 0), mat(0xffe0a0, { emissive: 0xffc060, ei: 1.6 })); o.position.set(Math.cos(i * 1.05) * 1.05, Math.sin(i * 2) * .25, Math.sin(i * 1.05) * 1.05); o.scale.y = 2; s.add(o); }
    s.add(glowSprite(0xffa040, 5.5, .6));
  } else if (p.kind === 'fungus') {
    const stem = mat(0xb9b2a4, { rough: .9 }), cap = mat(p.color, { emissive: p.color, ei: .75, rough: .6 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), d = .2 + r() * .75, h = .5 + r() * 1.3, w = .22 + r() * .38; add(new THREE.CylinderGeometry(.06, .1, h, 6), stem, Math.cos(a) * d, h / 2, Math.sin(a) * d); add(new THREE.SphereGeometry(w, 12, 6, 0, 6.29, 0, 1.6), cap, Math.cos(a) * d, h - .05, Math.sin(a) * d).scale.y = .7; }
    g.add(glowSprite(p.color, 3.4, .4));
  } else if (p.kind === 'fossil') {
    const bone = mat(0xd9cdb2, { rough: .85, metal: 0 }), slab = add(new THREE.CylinderGeometry(1.9, 2.1, .3, 9), mat(0x5a5048, { rough: 1, metal: 0 }), 0, .08, 0); slab.scale.z = .8;
    for (let i = 0; i < 13; i++) { const t = i / 12, a = t * 4.4, d = 1.35 - t * .95; add(new THREE.DodecahedronGeometry(.16 - t * .09, 0), bone, Math.cos(a) * d, .3, Math.sin(a) * d * .8); if (i < 9 && i > 1) for (const k of [-1, 1]) { const rib = add(new THREE.TorusGeometry(.3 - t * .12, .03, 4, 8, 2), bone, Math.cos(a) * (d + k * .2), .24, Math.sin(a) * (d + k * .2) * .8); rib.rotation.y = -a; } }
    const skull = add(new THREE.SphereGeometry(.3, 9, 7), bone, 1.42, .36, -.26); skull.scale.set(.8, .7, 1.5);
  } else if (p.kind === 'mural') {
    const face = add(new THREE.BoxGeometry(3.6, 2.9, .5), mat(0x6b5c50, { rough: 1, metal: 0 }), 0, 1.35, 0); face.rotation.z = .04; g.rotation.y = r() * 6.28;
    const paint = [0xffa24a, 0xe8dcc0, 0xc85a3a].map(c => mat(c, { emissive: c, ei: .5, rough: 1, metal: 0 }));
    for (const side of [.28, -.28]) {
      add(new THREE.TorusGeometry(.5, .045, 5, 22), paint[0], -.85, 1.85, side);
      for (let i = 0; i < 7; i++) add(new THREE.CircleGeometry(.07, 8), paint[1], -1.4 + i * .46, 2.55 - Math.sin(i * .5) * .2, side + Math.sign(side) * .02).rotation.y = side < 0 ? Math.PI : 0;
      for (let i = 0; i < 5; i++) { add(new THREE.BoxGeometry(.06, .42, .03), paint[2], .1 + i * .3, 1.0 + (i % 2) * .05, side); add(new THREE.SphereGeometry(.07, 6, 5), paint[2], .1 + i * .3, 1.32 + (i % 2) * .05, side); }
    }
  } else if (p.kind === 'cairn') {
    const stone = mat(0x8a8478, { rough: 0.95 });
    for (let i = 0; i < 3; i++) add(new THREE.DodecahedronGeometry(0.55 - i * 0.12, 0), stone, 0, 0.4 + i * 0.7, 0);
    const flag = glowSprite(0xffd34d, 1.6, 0.9); flag.position.y = 2.4; g.add(flag);
  }
  scene.add(g);
  if (['forage', 'cave', 'nest', 'cairn'].includes(p.kind)) fuse(g);
  p.mesh = g;
  p.pos = new THREE.Vector3(p.x, y + 1, p.z);
  return g;
}

// What using one does. Returns a short line for the toast.
export function usePoi(mode, p) {
  const g = mode.game, P = g.player, lvl = mode.env.level, r = mode.rng;
  if (p.kind === 'spring') {
    if (p.ready > mode.time) return g.ui.toast('The spring needs a minute to fill again', '#9fd8ff');
    p.ready = mode.time + 60;
    mode.me.hp = mode.ps.hpMax; mode.me.shield = mode.ps.pShieldMax;
    return g.ui.toast('Rested at the spring · health and shields restored', '#6ad5ff');
  }
  if (p.kind === 'cave') return g.enterCavern(mode);
  if (p.kind === 'hole') return g.enterReef(mode);
  if (p.kind === 'lift') return g.enterSky(mode);
  if (p.kind === 'temple') return g.enterTemple(mode);
  if (p.kind === 'pool') return cast(mode, p);
  if (['heart', 'fungus', 'fossil', 'mural'].includes(p.kind)) return useCave(mode, p);
  if (p.used) return;
  p.used = true;
  if (p.mesh && p.kind !== 'shrine' && p.kind !== 'pod' && p.kind !== 'cairn') p.mesh.visible = false;
  g.orderProgress?.('forage');
  if (p.kind === 'forage') {
    mode.campProgress?.('gather', p);
    const pick = r.pick(['food', 'med', 'bio']), n = r.int(1, 3);
    const got = g.addCargo(pick, n);
    g.addXP(4 + lvl, null);
    const seed = wildSeed(mode);
    return g.ui.toast(got ? `Harvested ${p.name} · +${got} ${COMMODITIES.find(c => c.id === pick).name}${seed}` : `Cargo hold full${seed}`, got || seed ? '#8dff9a' : '#ff7a5a');
  }
  if (p.kind === 'meteorite' || p.kind === 'fulgurite') {
    const loot = p.kind === 'meteorite' ? [['ore', r.int(2, 4)], ['crystal', r.int(1, 2)], ...(r.chance(0.2) ? [['relic', 1]] : [])] : [['crystal', r.int(1, 2)]];
    const got = loot.map(([id, n]) => [id, g.addCargo(id, n)]).filter(([, n]) => n);
    g.addXP(6 + lvl * 2, null);
    return g.ui.toast(got.length ? '+' + got.map(([id, n]) => `${n} ${COMMODITIES.find(c => c.id === id).name}`).join(', ') : 'Cargo hold full', got.length ? POI[p.kind].color : '#ff7a5a');
  }
  if (p.kind === 'pod') {
    mode.addCrate({ pos: p.pos.clone().add(new THREE.Vector3(1.6, -1, 0.6)), level: lvl + 1, locked: r.chance(0.3) ? 1 : 0 });
    g.addXP(10 + lvl * 3, 'Escape pod searched');
    if (p.survivor) mode.wakeSurvivor?.(p);
    return g.ui.toast(p.survivor ? 'Someone is still alive in there!' : 'The pod’s supply locker is still sealed', '#ffb05a');
  }
  if (p.kind === 'nest') {
    const got = g.addCargo('bio', r.int(2, 4));
    if (r.chance(0.15)) g.addCargo('relic', 1);
    g.addXP(8 + lvl * 2, 'Egg taken');
    mode.angryParent?.(p);
    return g.ui.toast(got ? `+${got} Xeno Biomatter · something screams nearby` : 'Cargo hold full · something screams nearby', '#ff8f6a');
  }
  if (p.kind === 'shrine') {
    mode.me.hp = mode.ps.hpMax; mode.me.shield = mode.ps.pShieldMax;
    g.addXP(25 + lvl * 6, 'The monolith hums');
    if (r.chance(0.25)) g.precursorClue?.('The monolith answered with a Precursor signal');
    return;
  }
  if (p.kind === 'cairn') {
    for (const o of mode.env.pois) o.revealed = true;
    g.addXP(10 + lvl * 2, 'Survey cairn read');
    g.addCredits(40 + lvl * 15, 'survey data');
    return g.ui.toast('The cairn’s survey marks every point of interest on your radar', '#ffd34d');
  }
}
