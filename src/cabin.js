import * as THREE from 'three';
import { clamp } from './rng.js';
import { cargoUsed } from './player.js';
import { buildCharacter, animateCharacter, bake, disposeTree } from './models.js';
import { signs } from './deck-art.js';
import { beam, dashboard, fixture } from './helm.js';
import { placement } from './kit.js';
import { Q } from './quality.js';

export function cabinBlock(m, dock) {
  if (m.kind === 'ground') {
    if (m.intro || !m.me.alive || m.me.pos.distanceTo(m.exit.pos) >= m.exit.r) return 'Walk to your ship’s hatch first';
    return null;
  }
  if (m.kind !== 'space' || !m.player.alive || m.jumpSpool || m.descent || m.scan) return 'Helm controls required';
  if (dock) return null;
  if (m.cruiseOn || m.cruise > 0.01) return 'Disengage cruise first';
  if (m.time - m.player.lastHit < 6 || m.enemiesNear(2200)) return 'Clear nearby hostiles before leaving the helm';
  if (m.player.throttle || m.player.boosting || m.player.vel.length() > 1) return 'Set throttle to zero and wait for the ship to stop';
  return null;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cyan = 0x4dbedc, amber = 0xffae54, pearl = 0x9cadbe, dark = 0x192737, iron = 0x465569;
const stations = [
  { id: 'helm', x: 0, z: -7.15, label: 'Take the helm' },
  { id: 'bench', x: 3.65, z: -0.55, label: 'Use fabricator' },
  { id: 'locker', x: -3.65, z: 3.45, label: 'Open equipment locker' },
  { id: 'cargo', x: 3.65, z: 3.45, label: 'Inspect cargo' },
  { id: 'bunk', x: -3.65, z: -0.55, label: 'Check crew roster' },
  { id: 'hatch', x: 0, z: 9.47, label: 'Return to flight' },
];

// Store a single forward view of the paused parent, including the actual landing site.
// No duplicate simulation or extra world draw on subsequent cabin frames.
function windshield(game, parent, scene) {
  const ground = parent.kind === 'ground';
  const source = ground ? parent.env.shipMesh : parent.player.mesh;
  const camera = new THREE.PerspectiveCamera(73, 2.8, 0.7, parent.camera.far);
  camera.position.copy(source.position);
  camera.quaternion.copy(source.quaternion);
  if (ground) camera.position.y += 1.7;
  const width = Q.lambert ? 672 : 1344;
  const target = new THREE.WebGLRenderTarget(width, width / 2.8);
  target.texture.userData.keep = true;
  const renderer = game.renderer, old = renderer.getRenderTarget(), visible = source.visible;
  try {
    source.visible = false;
    renderer.setRenderTarget(target);
    renderer.render(parent.scene, camera);
  } finally {
    renderer.setRenderTarget(old);
    source.visible = visible;
  }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 3.5), new THREE.MeshBasicMaterial({ map: target.texture }));
  glass.position.set(0, 2.62, -9.95); scene.add(glass);
  return target;
}

export function makeCabin(game, parent, origin) {
  const P = game.player, space = game.modes[0], ground = parent.kind === 'ground';
  const solids = [];
  function solid(x, z, w, d, h = 4.6) { solids.push({ x, z, w: w / 2, d: d / 2, h }); }
  const crew = new Map();
  let view, panel, bins;
  const env = {
    type: 'cabin', home: true, origin, title: P.ship.name + ' · Crew deck',
    actors: [], crates: [], gravity: 1, hazard: 0, ceiling: 4.6, height: () => 0,
    room: z => z < -3.1 ? 'Flight deck' : z < 1.6 ? 'Crew quarters' : z < 6 ? 'Cargo bay' : 'Airlock',
    collide(p, r) {
      for (const a of solids) {
        const dx = p.x - a.x, dz = p.z - a.z;
        const x = a.w + r - Math.abs(dx), z = a.d + r - Math.abs(dz);
        if (x <= 0 || z <= 0) continue;
        if (x < z) p.x += (dx < 0 ? -x : x); else p.z += (dz < 0 ? -z : z);
      }
      p.x = clamp(p.x, -4.65 + r, 4.65 - r); p.z = clamp(p.z, -9.7 + r, 9.5 - r);
    },
    blocksShot(p) {
      return p.y > 4.32 || p.y < 0.2 || Math.abs(p.x) > 4.62 || p.z < -9.7 || p.z > 9.5 ||
        solids.some(a => p.y < a.h && Math.abs(p.x - a.x) < a.w && Math.abs(p.z - a.z) < a.d);
    },
    interaction(p) {
      const station = stations.find(s => Math.hypot(p.x - s.x, p.z - s.z) < 2.35);
      if (!station) return null;
      let label = station.label;
      if (station.id === 'hatch') label = ground ? 'Step outside' : origin.station ? 'Return to station' : label;
      if (station.id === 'helm') label = ground ? 'Launch from the helm' : origin.station ? 'Undock at helm' : label;
      return { type: 'cabin', id: station.id, label };
    },
    use(mode, it) {
      if (game.mode !== mode || env.interaction(mode.me.pos)?.id !== it.id) return;
      if (it.id === 'bench') return game.ui.cabinBench();
      if (it.id === 'locker' || it.id === 'cargo' || it.id === 'bunk') {
        game.ui.sel = null;
        return game.ui.openMenu(it.id === 'bunk' ? 'character' : 'inventory');
      }
      game.leaveCabin(mode, it.id === 'helm');
    },
    update(dt) {
      panel.update(space);
      const used = cargoUsed(P), capacity = space.player.st.cargo;
      bins.forEach((o, i) => { o.visible = i < Math.ceil(6 * used / capacity); });
      for (const mesh of crew.values()) animateCharacter(mesh, dt, {});
    },
    dispose() { view?.dispose(); },
  };
  env.build = scene => {
    scene.background = new THREE.Color(0x030914);
    view = windshield(game, parent, scene);
    const shell = new THREE.Group(); scene.add(shell);
    const block = (...args) => beam(shell, ...args);
    const light = (color, x, y, z, w, h, d, angle = 0) => block(color, x, y, z, w, h, d, angle, true);
    const label = (s, x, y, z, w, yaw = 0, col = '#67f3ff') => signs(scene, s, V(x, y, z), yaw, w, 0.48, col);
    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x7493bb, 1.65));
    const key = new THREE.DirectionalLight(0xbadaff, 1.85);
    key.position.set(-4, 6, -3); scene.add(key);
    for (const [color, z] of [[0x51cfff, -6], [0xffb065, 0], [0x41caff, 7]].slice(0, Q.lights)) {
      const lamp = new THREE.PointLight(color, 15, 7);
      lamp.position.set(0, 3.5, z); scene.add(lamp);
    }
    block(dark, 0, -0.14, 0, 10, 0.23, 20);
    block(dark, 0, 4.7, 0, 10, 0.28, 20);
    for (let z = -9; z <= 9; z += 2) {
      block(iron, 0, -0.06, z, 2.8, 0.12, 1.97);
      block(iron, 0, 4.49, z, 5.8, 0.15, 1.91);
      block(dark, 0, 4.37, z, 1.9, 0.12, 1.72);
      light(0xc2d3e4, 0, 4.29, z, 1.62, 0.04, 0.16);
      for (const s of [-1, 1]) {
        block(0x304054, 3.16 * s, -0.06, z, 3.34, 0.12, 1.97);
        light(z > 5 ? amber : cyan, 1.45 * s, 0.01, z, 0.055, 0.025, 1.85);
        block(pearl, s * 4.94, 2.3, z, 0.3, 4.6, 1.95);
        block(iron, s * 4.74, 2.2, z, 0.15, 4.4, 0.15);
        block(dark, s * 4.69, 0.34, z, 0.24, 0.68, 2);
        block(iron, 4.25 * s, 4.07, z, 1.65, 0.25, 2, -s * 0.73);
        light(z < -3 ? cyan : amber, 3.48 * s, 4.39, z, 0.11, 0.12, 1.76);
        for (let i = 0; i < 3; i++) block(dark, s * 1.78, 0.01, z + i * 0.16, 0.38, 0.025, 0.07);
      }
    }
    for (const z of [-3.1, 5.95]) {
      for (const s of [-1, 1]) {
        block(iron, s * 3.28, 2.25, z, 3.25, 4.5, 0.52);
        block(dark, s * 1.76, 1.88, z, 0.3, 3.76, 0.76);
        light(cyan, s * 1.58, 1.66, z, 0.058, 3.19, 0.51);
        solid(s * 3.25, z, 3.36, 0.92);
        for (const face of [-1, 1]) {
          block(pearl, s * 3.49, 2.08, z + face * 0.29, 2.58, 3.88, 0.07);
          block(0xdc7934, s * 3.49, 1.22, z + face * 0.34, 2.57, 0.33, 0.04);
        }
      }
      block(dark, 0, 3.97, z, 4.1, 1.12, 0.8);
      label(z < 0 ? '01   /   HELM' : '02   /   HAB', 0, 3.83, z + 0.42, 2.85);
      label(z < 0 ? '02   /   HAB' : '03   /   LOCK', 0, 3.83, z - 0.42, 2.85, Math.PI, '#ffb452');
    }
    // Bridge, forward canopy, and helm on the same centreline as the flight camera.
    block(iron, 0, 0.46, -9.83, 10, 0.94, 0.32);
    block(iron, 0, 4.46, -9.83, 10, 0.42, 0.32);
    for (const s of [-1, 1]) {
      block(dark, s * 3.26, 2.62, -9.71, 0.23, 4.04, 0.21, s * 0.38);
      light(cyan, s * 3.26, 2.62, -9.58, 0.034, 4.04, 0.04, s * 0.38);
      block(iron, s * 2.77, 0.61, -8.67, 1.45, 1.2, 1.8);
      solid(s * 2.77, -8.67, 1.45, 1.8, 1.48);
    }
    block(dark, 0, 0.49, -8.79, 5.1, 0.98, 1.38);
    solid(0, -8.85, 5.1, 1.48, 1.6);
    panel = dashboard(scene);
    panel.root.scale.setScalar(0.29);
    panel.root.position.set(0, 2.39, -8.17);
    // Raised seat rails, foot plates and lateral switch banks.
    block(dark, 0, 0.04, -7.15, 1.57, 0.08, 1.67);
    for (const s of [-1, 1]) {
      block(iron, s * 0.66, 0.084, -7.15, 0.14, 0.09, 1.68);
      block(0xc97932, s * 0.66, 0.14, -6.48, 0.12, 0.03, 0.23);
      block(dark, s * 2.77, 0.67, -7.74, 1.29, 0.91, 0.09);
      for (let i = 0; i < 5; i++) block(iron, s * 2.77, 0.37 + i * 0.13, -7.68, 1, 0.05, 0.06);
      light(amber, s * 2.77, 1, -7.68, 0.9, 0.03, 0.05);
      block(iron, s * 4.57, 2.18, -6.64, 0.18, 2.2, 3.62);
      block(dark, s * 4.45, 2.2, -6.64, 0.1, 1.96, 3.3);
      for (let i = 0; i < 6; i++) {
        block(iron, s * 4.35, 2.16, -7.93 + i * 0.51, 0.12, 1.42, 0.42);
        light(i % 3 ? cyan : amber, s * 4.26, 2.56, -7.93 + i * 0.51, 0.05, 0.07, 0.24);
      }
    }
    fixture(scene, 'seat', placement(0, 0.084, -7.15, 1.32, 2.18, 1.32, Math.PI));
    solid(0, -7.15, 1.32, 1.32, 2.18);
    label(P.ship.name, 0, 4.21, -9.39, 3.48);
    fixture(scene, 'console', ...[-1, 1].map(s => placement(s * 2.77, 1.2, -8.74, 1.56, 0.86, 1.3, -s * 0.26)));
    fixture(scene, 'bunk', placement(-3.9, 0, -0.55, 3.08, 1.88, 1.62, Math.PI / 2));
    fixture(scene, 'fabricator', placement(3.9, 0, -0.55, 2.65, 2.38, 1.63, -Math.PI / 2));
    fixture(scene, 'locker', placement(-4.04, 0, 3.45, 2.18, 2.85, 1.28, Math.PI / 2));
    for (const s of [-1, 1]) {
      const yaw = -s * Math.PI / 2;
      label(s < 0 ? 'Crew quarters' : 'Fabricator', s * 3.65, 3, -0.55, 2.77, yaw);
      label(s < 0 ? 'Equipment' : 'Cargo hold', s * 3.65, 3.22, 3.45, 2.56, yaw);
      block(dark, s * 4.11, 3.02, -0.55, 0.9, 0.64, 3.04);
      block(dark, s * 4.11, 3.23, 3.45, 0.9, 0.62, 2.74);
      solid(s * 3.88, -0.55, 1.7, 3.1, 3.38);
      solid(s * 3.92, 3.45, 1.55, 2.74, 3.55);
    }
    block(dark, 4.6, 1.58, 3.45, 0.19, 3.12, 2.52);
    for (const z of [2.18, 4.72]) block(iron, 3.4, 1.56, z, 0.14, 3.12, 0.14);
    light(cyan, 3.11, 1.95, -0.55, 0.06, 0.05, 1.68);
    light(cyan, -3.12, 1.58, -0.55, 0.05, 0.04, 1.88);
    bins = [];
    for (let i = 0; i < 3; i++) {
      block(dark, 3.98, i * 0.92 + 0.08, 3.45, 1.45, 0.16, 2.6);
      for (const offset of [-0.62, 0.62]) bins.push(fixture(scene, 'cargo', placement(3.98, i * 0.92 + 0.16, 3.45 + offset, 1.12, 0.76, 1.3, -Math.PI / 2)));
    }
    block(iron, 0, 2.26, 9.94, 10, 4.52, 0.48);
    for (const s of [-1, 1]) {
      block(dark, s * 0.86, 1.72, 9.68, 1.69, 3.44, 0.14);
      block(pearl, s * 0.86, 1.72, 9.55, 1.54, 3.16, 0.16);
      block(0xd67529, s * 0.86, 1.42, 9.45, 1.54, 0.36, 0.06);
      light(amber, s * 1.75, 1.72, 9.53, 0.09, 3.44, 0.1);
    }
    label(ground ? 'Surface' : origin.station ? 'Station' : 'Flight controls', 0, 3.84, 9.5, 3.16, Math.PI, '#ffb452');
    fixture(scene, 'bulkhead', ...[-1, 1].map(s => placement(s * 2.27, 0, 9.4, 0.83, 4.5, 0.62, Math.PI)));
    bake(shell);
    // Keep crew as unarmed scenery. The roster screen owns orders and dismissal.
    env.syncCrew = () => {
      const aboard = P.crew.filter(c => !space.ships.some(s => s.alive && s.ally && s.crew === c));
      for (const [npc, mesh] of crew) if (!aboard.includes(npc)) {
        scene.remove(mesh); disposeTree(mesh); crew.delete(npc);
      }
      aboard.forEach((npc, i) => {
        if (!crew.has(npc)) {
          const mesh = buildCharacter(game.U.species[npc.species], npc.seed, 0x327e8e, { role: npc.role, unarmed: true });
          mesh.name = 'crew-' + npc.seed;
          scene.add(mesh); crew.set(npc, mesh);
        }
        const s = i % 2 ? 1 : -1, row = Math.floor(i / 2);
        const mesh = crew.get(npc);
        mesh.position.set(s * (row < 2 || row > 4 ? 3.51 : 2.28), 0, [-6.36, -4.68, 1.51, -1.62, 4.93, 6.99, 8.43][row]);
        mesh.rotation.y = s * 1.32;
      });
    };
    env.syncCrew(); env.update(0);
    return { pos: V(0, 0, ground || origin.station ? 7.85 : -4.6), yaw: ground || origin.station ? 0 : Math.PI };
  };
  return env;
}
