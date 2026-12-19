import * as THREE from 'three';
import { face, travel } from './motion.js';
import { buildCharacter, disposeTree } from './models.js';
import { crewPose, mealAt } from './crew-poses.js';
import { route, watchPosts } from './crew-path.js';

const work = { pilot: 'bridge', gunner: 'guns', engineer: 'power', scientist: 'scan',
  merchant: 'cargo', smuggler: 'locker', medic: 'bench', soldier: 'guns' };
const tasks = { bridge: 'Plotting a course', guns: 'Calibrating weapons', scan: 'Reading surveys',
  bench: 'Preparing supplies', locker: 'Checking equipment', power: 'Tuning the drive',
  cargo: 'Counting freight', bunk: 'Resting', meal: 'Meal break' };

const activity = { bridge:'Console', scan:'Console', guns:'Repair', power:'Repair',
  bench:'Console', locker:'Inspect', cargo:'Inspect', bunk:'Sleep' };

export function shipWatch(scene, plan, game, space, parent, bays) {
  const members = new Map(), posts = watchPosts(plan);
  function station(c, phase) {
    const preferred = [work[c.role], 'meal', c.role === 'pilot' ? 'scan' : 'bridge', 'bunk'][phase];
    const free = posts.filter(post => ![...members.values()].some(m => m.post === post));
    return free.find(post => post.id === preferred) ||
      (c.injured && free.find(post => post.id === 'meal')) ||
      free.find(post => post.id === work[c.role]) ||
      free[(c.seed >>> 0) % free.length];
  }
  function sync() {
    const aboard = game.player.crew.filter(c => !c.posting && !space.ships.some(s => s.alive && s.ally && s.crew === c)
      && !parent.party?.some(a => a.npc === c));
    for (const [c, m] of members) if (!aboard.includes(c)) {
      bays?.occupy(m.post,0);
      scene.remove(m.mesh); disposeTree(m.mesh); members.delete(c);
    }
    for (const c of aboard) {
      if (members.has(c)) continue;
      const mesh = buildCharacter(game.U.species[c.species], c.seed, 0x397999,
        { role:c.role, unarmed:true, companion:true, jointed:true, fieldHead:true, traits:c.traits });
      mesh.name = 'crew-' + c.seed;
      scene.add(mesh);
      const phase = c.injured ? 3 : 0, post = station(c, phase);
      mesh.position.set(post.x, 0, post.z);
      mesh.rotation.y = post.yaw;
      members.set(c, { mesh, post, phase, wait:4 + members.size*1.35, path:[], t:0,
        stopped:c.injured ? 1 : 0, injured:!!c.injured });
    }
  }
  function update(dt) {
    for (const [c, m] of members) {
      const { mesh, path } = m, p = mesh.position;
      m.t += dt;
      // The stored post is always on the navigable aisle. Only the visible
      // body moves from that anchor onto a seat or mattress.
      if (!path.length) {
        if (!c.injured) m.wait -= dt;
        if (m.wait <= 0 || m.injured !== !!c.injured) {
          m.injured = !!c.injured;
          m.phase = c.injured ? 3 : (m.phase+1)%4;
          const next = station(c,m.phase);
          const steps = route(plan,m.post,next);
          if (steps.length) {
            bays?.occupy(m.post,0);
            p.set(m.post.x,0,m.post.z);
            m.post = next;
            path.push(...steps);
          }
          m.wait = 10 + (c.seed >>> 0)%7;
        }
      }
      if (path.length) {
        const x = p.x, z = p.z, dx = path[0].x-x, dz = path[0].z-z;
        const k = Math.min(1,2.28*dt/Math.max(.001,Math.hypot(dx,dz)));
        face(mesh,Math.atan2(-dx,-dz),dt);
        p.x += k*dx; p.z += k*dz;
        if (k===1) path.shift();
        mesh.scale.z = 1;
        m.stopped = 0;
        m.action = null;
        crewPose(mesh,dt,travel(mesh,dt,p.x-x,p.z-z));
        continue;
      }
      m.stopped += dt;
      const post = m.post, side = Math.sign(post.x), job = post.id;
      const sleep = job==='bunk', seat = job==='meal';
      const mix = THREE.MathUtils.smoothstep(Math.min(m.stopped,c.injured ? 1 : m.wait),0,.86);
      const [action,time] = c.injured && !sleep ? [seat ? 'Sit' : 'Listen',m.t] :
        seat ? mealAt(m.stopped) : [activity[job],m.t+(c.seed>>>0)%13];
      m.action = action;
      face(mesh,sleep ? 0 : post.yaw,dt);
      p.set(post.x,0,post.z);
      const scale = mesh.userData.height/2.3;
      bays?.occupy(post,mix,scale);
      // Limit the length of the prone pose to the usable mattress. Leave
      // the species' standing height and navigation coordinates untouched.
      mesh.scale.z = 1 - (sleep ? mix*Math.max(0,1-1.15/scale) : 0);
      if (sleep) {
        p.x += (side*3.80-post.x)*mix;
        p.y = (plan.rooms.length>=4 ? .46 : .62)*mix;
        p.z -= (mesh.userData.hero?.includes('soldier') ? 0 : .105)*mix;
      } else if (seat) p.x += (side*3.61-post.x)*mix;
      else if (job==='bridge') p.z -= .21*mix;
      crewPose(mesh,dt,{},action,time,mix);
    }
  }
  function status(c) {
    const m = members.get(c);
    return m && (m.path.length ? 'Walking to ' + plan.room(m.post.z) :
      c.injured ? 'Recovering' : m.action==='Eat' ? 'Eating' : m.action==='Drink' ? 'Taking a drink' : tasks[m.post.id]);
  }
  function nearby(p) {
    let best = null, range = 1.95;
    for (const [c, m] of members) {
      const d = m.action==='Sleep' ? Math.hypot(m.post.x-p.x,m.post.z-p.z) : m.mesh.position.distanceTo(p);
      if (d >= range || plan.gates.some(z => (p.z - z) * (m.mesh.position.z - z) < 0)) continue;
      best = { type: 'crew', id: 'crew', npc: c, label: 'Talk to ' + c.name + ' · ' + status(c) };
      range = d;
    }
    return best;
  }
  sync();
  return { sync, update, status, nearby, members };
}
