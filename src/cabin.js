import * as THREE from 'three';
import { cabinDoors } from './machinery.js';
import { cabinLighting } from './cabin-light.js';
import { finish } from './career.js';
import { cabinPlan } from './cabin-plan.js';
import { dressBays } from './cabin-bays.js';
import { cargoUsed } from './player.js';
import { bake } from './models.js';
import { shipWatch } from './watch.js';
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
  const plan = cabinPlan(P.ship.cls);
  const { extension, accent } = plan;
  let view, panel, bays, illumination;
  const env = {
    type: 'cabin', home: true, origin, title: P.ship.name + ' · Crew deck',
    actors: [], crates: [], gravity: 1, hazard: 0, ceiling: 4.6, height: () => 0,
    plan, room: plan.room, collide: plan.collide, blocksShot: plan.blocksShot,
    interaction(p) {
      const station = plan.nearest(p);
      if (!station) return env.watch.nearby(p);
      let label = station.label;
      if (station.id === 'hatch') label = ground ? 'Step outside' : origin.station ? 'Return to station' : label;
      if (station.id === 'helm') label = ground ? 'Launch from the helm' : origin.station ? 'Undock at helm' : label;
      return { type: 'cabin', id: station.id, label };
    },
    use(mode, it) {
      if (game.mode !== mode || env.interaction(mode.me.pos)?.id !== it.id) return;
      if (it.type === 'crew') return game.ui.crewTalk(it.npc);
      if (it.id === 'bench') return game.ui.cabinBench();
      if (it.id === 'scan') return game.ui.openMenu('galaxy');
      if (it.id !== 'hatch' && it.id !== 'helm') {
        const slots = it.id === 'guns' ? ['weapon1', 'weapon2', 'weapon3', 'weapon4', 'missile']
          : it.id === 'power' ? ['reactor', 'engine', 'shield', 'plating'] : [];
        game.ui.sel = slots.map(slot => P.equip[slot]).find(Boolean)?.id ?? null;
        return game.ui.openMenu(it.id === 'bunk' ? 'character' : 'inventory');
      }
      game.leaveCabin(mode, it.id === 'helm');
    },
    update(dt,mode) {
      // The parent flight clock is paused while the player walks the deck.
      panel.update(space,false,mode?.time);
      const used = cargoUsed(P), capacity = space.player.st.cargo;
      bays.update(used, capacity, dt);
      env.watch.update(dt);
      env.pressure.update(dt,mode?.me?.pos,env.watch.members);
    },
    syncGear() { bays?.syncGear(); },
    setLighting(style) { illumination.set(style); },
    dispose() { view?.dispose(); },
  };
  env.build = scene => {
    scene.background = new THREE.Color(0x030914);
    view = windshield(game, parent, scene);
    const shell = new THREE.Group(); scene.add(shell);
    const block = (...args) => beam(shell, ...args);
    illumination = cabinLighting(scene, plan, shell);
    const { light } = illumination;
    const label = (s, x, y, z, w, yaw = 0, col = '#67f3ff') => signs(scene, s, V(x, y, z), yaw, w, 0.48, col);
    block(dark, 0, -0.14, extension / 2, 10, 0.23, 20 + extension);
    block(dark, 0, 4.7, extension / 2, 10, 0.28, 20 + extension);
    for (let z = -9; z <= 9 + extension; z += 2) {
      block(iron, 0, -0.06, z, 2.8, 0.12, 1.97);
      block(iron, 0, 4.49, z, 5.8, 0.15, 1.91);
      block(dark, 0, 4.37, z, 1.9, 0.12, 1.72);
      light(0xc2d3e4, 0, 4.29, z, 1.62, 0.04, 0.16);
      for (const s of [-1, 1]) {
        block(0x304054, 3.16 * s, -0.06, z, 3.34, 0.12, 1.97);
        light(z > 5 + extension ? amber : accent, 1.45 * s, 0.01, z, 0.055, 0.025, 1.85);
        block(pearl, s * 4.94, 2.3, z, 0.3, 4.6, 1.95);
        block(iron, s * 4.74, 2.2, z, 0.15, 4.4, 0.15);
        block(dark, s * 4.69, 0.34, z, 0.24, 0.68, 2);
        block(iron, 4.25 * s, 4.07, z, 1.65, 0.25, 2, -s * 0.73);
        light(z < -3 ? cyan : accent, 3.48 * s, 4.39, z, 0.11, 0.12, 1.76);
        for (let i = 0; i < 3; i++) block(dark, s * 1.78, 0.01, z + i * 0.16, 0.38, 0.025, 0.07);
      }
    }
    env.pressure=cabinDoors(scene,plan);
    for (const z of plan.gates) {
      const gap = plan.opening(z), width = 5 - gap;
      for (const s of [-1, 1]) {
        block(iron, s * (gap + width / 2), 2.25, z, width, 4.5, 0.52);
        block(dark, s * (gap + 0.18), 1.88, z, 0.3, 3.76, 0.76);
        light(accent, s * gap, 1.66, z, 0.058, 3.19, 0.51);
        for (const face of [-1, 1]) {
          block(pearl, s * (gap + 0.25 + width / 2), 2.08, z + face * 0.29, width - 0.86, 3.88, 0.07);
          block(accent, s * (gap + 0.25 + width / 2), 1.22, z + face * 0.34, width - 0.86, 0.33, 0.04);
        }
      }
      block(dark, 0, 3.97, z, gap * 2 + 1, 1.12, 0.8);
      label('‹  ' + plan.room(z - 1), 0, 3.83, z + 0.42, 3.1);
      label(plan.room(z + 1) + '  ›', 0, 3.83, z - 0.42, 3.1, Math.PI, '#ffb452');
    }
    // Bridge, forward canopy, and helm on the same centreline as the flight camera.
    block(iron, 0, 0.46, -9.83, 10, 0.94, 0.32);
    block(iron, 0, 4.46, -9.83, 10, 0.42, 0.32);
    for (const s of [-1, 1]) {
      block(dark, s * 3.26, 2.62, -9.71, 0.23, 4.04, 0.21, s * 0.38);
      light(cyan, s * 3.26, 2.62, -9.58, 0.034, 4.04, 0.04, s * 0.38);
      block(iron, s * 2.77, 0.61, -8.67, 1.45, 1.2, 1.8);
    }
    block(dark, 0, 0.49, -8.79, 5.1, 0.98, 1.38);
    panel = dashboard(scene);
    panel.root.scale.setScalar(0.29);
    panel.root.position.set(0, 2.39, -8.17);
    const seats = new Map();
    // Raised seat rails, foot plates and lateral switch banks.
    block(dark, 0, 0.04, -7.15, 1.57, 0.08, 1.67);
    for (const s of [-1, 1]) {
      block(iron, s * 0.66, 0.084, -7.15, 0.14, 0.09, 1.68);
      block(0xc97932, s * 0.66, 0.14, -6.48, 0.12, 0.03, 0.23);
      block(dark, s * 2.77, 0.67, -7.74, 1.29, 0.91, 0.09);
      for (let i = 0; i < 5; i++) block(iron, s * 2.77, 0.37 + i * 0.13, -7.68, 1, 0.05, 0.06);
      light(amber, s * 2.77, 1, -7.68, 0.9, 0.03, 0.05);
      // Bridge input decks and the pair of padded mess seats behind them.
      block(dark, s*2.75,1.23,-7.61,1.18,.13,.54);
      for (let j=-2;j<=2;j++) light(j ? cyan : amber, s*2.75+j*.177,1.302,-7.56,.13,.018,.105);
      const seat = new THREE.Group();
      seat.name = 'Mess seat';
      seat.position.set(s*3.72,0,-4.7);
      beam(seat,iron,0,.18,0,.51,.36,.84);
      beam(seat,dark,0,.355,0,.8,.10,1.14);
      beam(seat,0x46748a,0,.45,0,.76,.11,1.09);
      beam(seat,amber,-s*.408,.343,0,.018,.032,.7,0,true);
      bake(seat); seats.set(s, seat); scene.add(seat);
      block(iron, s * 4.57, 2.18, -6.64, 0.18, 2.2, 3.62);
      block(dark, s * 4.45, 2.2, -6.64, 0.1, 1.96, 3.3);
      for (let i = 0; i < 6; i++) {
        block(iron, s * 4.35, 2.16, -7.93 + i * 0.51, 0.12, 1.42, 0.42);
        light(i % 3 ? cyan : amber, s * 4.26, 2.56, -7.93 + i * 0.51, 0.05, 0.07, 0.24);
      }
    }
    fixture(scene, 'seat', placement(0, 0.084, -7.15, 1.32, 2.18, 1.32, Math.PI));
    label(P.ship.name + '  /  ' + P.ship.cls, 0, 4.21, -9.39, 3.48);
    fixture(scene, 'console', ...[-1, 1].map(s => placement(s * 2.77, 1.2, -8.74, 1.56, 0.86, 1.3, -s * 0.26)));
    bays = dressBays(scene, plan, P, { block, light, label, seats });
    block(iron, 0, 2.26, 9.94 + extension, 10, 4.52, 0.48);
    for (const s of [-1, 1]) {
      block(dark, s * 0.86, 1.72, 9.68 + extension, 1.69, 3.44, 0.14);
      block(pearl, s * 0.86, 1.72, 9.55 + extension, 1.54, 3.16, 0.16);
      block(0xd67529, s * 0.86, 1.42, 9.45 + extension, 1.54, 0.36, 0.06);
      light(amber, s * 1.75, 1.72, 9.53 + extension, 0.09, 3.44, 0.1);
    }
    label(ground ? 'Surface' : origin.station ? 'Station' : 'Flight controls', 0, 3.84, 9.5 + extension, 3.16, Math.PI, '#ffb452');
    fixture(scene, 'bulkhead', ...[-1, 1].map(s => placement(s * 2.27, 0, 9.4 + extension, 0.83, 4.5, 0.62, Math.PI)));
    bake(shell);
    illumination.seal(); illumination.set(finish(P));
    env.watch = shipWatch(scene, plan, game, space, parent, bays);
    env.syncCrew = env.watch.sync;
    env.update(0);
    return { pos: V(0, 0, ground || origin.station ? 7.85 + extension : -4.6), yaw: ground || origin.station ? 0 : Math.PI };
  };
  return env;
}
