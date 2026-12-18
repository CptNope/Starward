import * as THREE from 'three';
import { face, travel } from './motion.js';
import { animateCharacter, buildCharacter, disposeTree, mat } from './models.js';
import { route, watchPosts } from './crew-path.js';

const work = { pilot: 'bridge', gunner: 'guns', engineer: 'power', scientist: 'scan',
  merchant: 'cargo', smuggler: 'locker', medic: 'bench', soldier: 'guns' };
const tasks = { bridge: 'Plotting a course', guns: 'Calibrating weapons', scan: 'Reading surveys',
  bench: 'Preparing supplies', locker: 'Checking equipment', power: 'Tuning the drive',
  cargo: 'Counting freight', bunk: 'Resting', meal: 'Meal break' };

export function shipWatch(scene, plan, game, space, parent) {
  const members = new Map(), posts = watchPosts(plan);
  function station(c, phase) {
    const preferred = [work[c.role], 'meal', c.role === 'pilot' ? 'scan' : 'bridge', 'bunk'][phase];
    const free = posts.filter(post => ![...members.values()].some(m => m.post === post));
    return free.find(post => post.id === preferred) || free.find(post => post.id === work[c.role]) ||
      free[(c.seed >>> 0) % free.length];
  }
  function sync() {
    const aboard = game.player.crew.filter(c => !c.posting && !space.ships.some(s => s.alive && s.ally && s.crew === c)
      && !parent.party?.some(a => a.npc === c));
    for (const [c, m] of members) if (!aboard.includes(c)) {
      scene.remove(m.mesh); disposeTree(m.mesh); members.delete(c);
    }
    for (const c of aboard) {
      if (members.has(c)) continue;
      const mesh = buildCharacter(game.U.species[c.species], c.seed, 0x397999, { role: c.role, unarmed: true, companion: true });
      mesh.name = 'crew-' + c.seed;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.062, 0.16, 8), mat(0xffa85a));
      mesh.userData.handR.add(cup); cup.visible = false;
      scene.add(mesh);
      const phase = c.injured ? 3 : 0, post = station(c, phase);
      mesh.position.set(post.x, 0, post.z); mesh.rotation.y = post.yaw;
      members.set(c, { mesh, cup, post, phase, wait: 4 + members.size * 1.35, path: [], t: 0 });
    }
  }
  function update(dt) {
    for (const [c, m] of members) {
      const { mesh, path, cup } = m, p = mesh.position;
      // Route from the aisle, not the sleeping pose inside the bunk.
      if (m.asleep) {
        mesh.rotation.x = 0;
        p.set(m.post.x, 0, m.post.z);
        m.asleep = false;
      }
      m.t += dt;
      if (!path.length && !c.injured && (m.wait -= dt) <= 0) {
        m.phase = (m.phase + 1) % 4;
        const next = station(c, m.phase);
        const steps = route(plan, p, next);
        if (steps.length) { m.post = next; path.push(...steps); }
        m.wait = 10 + (c.seed >>> 0) % 7;
      }
      const moving = path.length > 0, x = p.x, z = p.z;
      if (moving) {
        const dx = path[0].x - p.x, dz = path[0].z - p.z;
        const k = Math.min(1, 2.28 * dt / Math.max(0.001, Math.hypot(dx, dz)));
        face(mesh, Math.atan2(-dx, -dz), dt);
        p.x += k * dx; p.z += k * dz;
        if (k === 1) path.shift();
      } else face(mesh, m.post.yaw, dt);
      animateCharacter(mesh, dt, travel(mesh, dt, p.x-x, p.z-z));
      const u = mesh.userData, job = m.post.id;
      cup.visible = !moving && job === 'meal';
      if (!moving && job === 'bunk') {
        mesh.rotation.set(Math.PI / 2, 0, 0);
        p.set(Math.sign(m.post.x) * 3.8, plan.rooms.length >= 4 ? 0.62 : 0.79, m.post.z - u.height / 2);
        m.asleep = true;
      } else if (!moving) {
        u.shR.rotation.x = cup.visible ? 0.58 : 0.95 + Math.sin(m.t * 3) * 0.18;
        if (u.elR) u.elR.rotation.x = cup.visible ? 1.68 + Math.sin(m.t * 1.7) * 0.32 : 0.45;
      }
    }
  }
  function status(c) {
    const m = members.get(c);
    return m && (m.path.length ? 'Walking to ' + plan.room(m.post.z) : tasks[m.post.id]);
  }
  function nearby(p) {
    let best = null, range = 1.95;
    for (const [c, m] of members) {
      const d = m.mesh.position.distanceTo(p);
      if (d >= range || plan.gates.some(z => (p.z - z) * (m.mesh.position.z - z) < 0)) continue;
      best = { type: 'crew', id: 'crew', npc: c, label: 'Talk to ' + c.name + ' · ' + status(c) };
      range = d;
    }
    return best;
  }
  sync();
  return { sync, update, status, nearby, members };
}
