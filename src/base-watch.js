import * as THREE from 'three';
import { face, travel } from './motion.js';
import { crewPose } from './crew-poses.js';
import { buildCharacter } from './models.js';
import { retire } from './loadout.js';
import { fixture } from './helm.js';
import { placement } from './kit.js';
import { socket } from './bases.js';
import { routeState } from './routes.js';
import { operator, posts, shipment } from './base-duty.js';

const stops = {
  dispatch: [[-1,-2.48,0],[-3.4,-1.7,0],[-3.7,1.65,Math.PI/2]],
  engineer: [[1,-2.48,0],[3.5,0.4,-Math.PI/2],[3.5,2.5,-Math.PI/2]],
  medic: [[1,-2.48,0],[1.82,-1.96,-Math.PI/2],[1.82,0.6,-Math.PI/2]],
};

// Local paths stay in clear aisles between bunks, storage and the console.
// Keep the worker out of combat lists so the same person cannot be hired twice.
export function baseWatch(scene,game,env) {
  const members = new Map();
  let beacon, light, checked = -1;
  function signal() {
    const b=env.base;
    if (!b?.route) {
      if (beacon && beacon.parent===env.shelter) retire(beacon);
      beacon=null;
      return;
    }
    if (!beacon || beacon.parent!==env.shelter) {
      beacon=fixture(env.shelter,'beacon',placement(0,4.49,3.66,1.98,2.6,1.85));
      beacon.name='route-beacon';
      light=new THREE.Mesh(new THREE.CylinderGeometry(0.69,0.69,0.14,16),new THREE.MeshBasicMaterial());
      light.name='route-status';
      light.position.set(0,7.05,3.66);
      beacon.add(light);
      checked=-1;
    }
    const second=Math.floor(game.player.time);
    if (second!==checked) {
      const state=routeState(game,b);
      const color=state==='In flight'?0x66ff95:state==='Paused'?0x9aafc7:
        state==='Scheduled'||state==='Ready'?0x4be5ff:0xff952e;
      light.material.color.setHex(color);
      checked=second;
    }
  }
  let root, mesh, drone, cargo, worker, job, t, stop, wait, inbound;
  // Grow beds line the walls, so crew keep to the middle of the room.
  const spot = i => { const [x,z,yaw] = stops[job][i]; return [env.base.garden ? THREE.MathUtils.clamp(x,-2.9,2.9) : x,z,yaw]; };
  function sync() {
    const b = env.base;
    if (root) retire(root);
    members.clear();
    worker = operator(game.player,b);
    if (!worker) { root = null; return; }
    job = worker.posting.job;
    root = new THREE.Group();
    scene.add(root);
    mesh = buildCharacter(game.U.species[worker.species],worker.seed,0xc86c25,
      {role:worker.role,unarmed:true,companion:true,jointed:true,fieldHead:true,traits:worker.traits});
    mesh.name = 'base-crew-'+worker.id;
    const cabin = new THREE.Group();
    cabin.position.set(b.x,b.floor,b.z);
    cabin.rotation.y = b.turn*Math.PI/2;
    root.add(cabin); cabin.add(mesh);
    t = stop = 0; wait = 7;
    const [x,z] = spot(0);
    mesh.position.set(x,0,z);
    members.set(worker,{mesh});
    drone = fixture(root,'courier',placement(0,0,0,3.25,1.99,1.8));
    drone.name = 'resupply-courier';
    cargo = fixture(root,'freight',placement(0,0,0,2.42,1.5,1.72));
    cargo.name = 'resupply-pallet';
    update(0);
  }
  function update(dt) {
    signal();
    if (!worker) return;
    t += dt;
    if ((wait-=dt)<=0) { stop = (stop+1)%3; wait = 8; }
    const [x,z,yaw] = spot(stop), pos = mesh.position;
    const oldX=pos.x, oldZ=pos.z;
    const dx=x-oldX, dz=z-oldZ, d=Math.hypot(dx,dz);
    const speed = d>0.01 ? 1.65 : 0;
    if (speed) {
      const k = Math.min(1,speed*dt/d);
      pos.x += dx*k; pos.z += dz*k;
      face(mesh,Math.atan2(-dx,-dz),dt);
    } else if (dt) face(mesh,yaw,dt); else mesh.rotation.y = yaw;
    const member = members.get(worker);
    member.stopped = speed ? 0 : (member.stopped || 0)+dt;
    member.action = speed ? null : !stop ? 'Console' : job==='engineer' ? 'Repair' : 'Inspect';
    crewPose(mesh,dt,travel(mesh,dt,pos.x-oldX,pos.z-oldZ),member.action,t,
      THREE.MathUtils.smoothstep(Math.min(member.stopped,wait),0,.55));
    updateFlight();
  }
  // Derive the whole flight from the saved clock, including mid-flight reloads.
  function updateFlight() {
    const p=game.player, b=env.base;
    const m=shipment(p,b) || b.route;
    const pad=socket(b,-6.58,0);
    const town=m && env.towns.find(t=>t.id===m.townId);
    const returning=town && m===b.route && !m.flight && p.time-m.deliveredAt<18;
    const flight=town && (m.flight || (returning && {start:m.deliveredAt+3,arrive:m.deliveredAt+18}));
    const progress=flight ? THREE.MathUtils.clamp((p.time-flight.start)/(flight.arrive-flight.start),0,1) : 0;
    const fraction=returning ? 1-progress : progress;
    const dest=flight ? town.receiving : pad;
    const landed=fraction===1;
    if (landed && inbound === m && m.job==='resupply') game.ui.toast('Shipment delivered · collect payment at '+town.name,'#74ffd1');
    inbound=flight && !landed ? m : null;
    const endY=flight ? env.height(dest.x,dest.z)+0.36 : b.floor+0.36;
    const u=THREE.MathUtils.smoothstep(fraction,0.16,0.84);
    const y0=b.floor+2.4, y1=endY+2.05;
    const high=Math.max(y0,y1,env.surface.amp)+27;
    const lift=THREE.MathUtils.smoothstep(fraction,0,0.2);
    const descent=THREE.MathUtils.smoothstep(fraction,0.8,1);
    const y=y0+(high-y0)*lift+(y1-high)*descent;
    drone.position.set(pad.x+(dest.x-pad.x)*u,y+0.09*Math.sin(t*3.4),pad.z+(dest.z-pad.z)*u);
    drone.rotation.y=flight ? Math.atan2(dest.x-pad.x,dest.z-pad.z)+(returning?Math.PI:0) : b.turn*Math.PI/2;
    // Lift the pallet clear of its berth before turning, then line it up
    // with the receiving pad before setting it down.
    const carried = THREE.MathUtils.smoothstep(lift-descent,0,0.12);
    const dockY = fraction<0.5 ? b.floor+0.36 : endY;
    cargo.position.set(drone.position.x,THREE.MathUtils.lerp(dockY,drone.position.y-1.53,carried),drone.position.z);
    const berthYaw = fraction<0.5 ? b.turn*Math.PI/2 : town.yaw;
    cargo.rotation.y=THREE.MathUtils.lerp(berthYaw,drone.rotation.y,carried);
    if (returning) {
      cargo.position.set(dest.x,endY,dest.z);
      cargo.rotation.y=town.yaw;
    }
  }
  function blocksShot(pos) {
    if (!worker || pos.y<cargo.position.y || pos.y>cargo.position.y+1.5) return false;
    const dx=pos.x-cargo.position.x, dz=pos.z-cargo.position.z;
    const s=Math.sin(cargo.rotation.y), c=Math.cos(cargo.rotation.y);
    return Math.abs(dx*c-dz*s)<1.21 && Math.abs(dx*s+dz*c)<0.86;
  }
  return { members, sync, update, blocksShot, get worker() { return worker; },
    status:c=>members.has(c) && posts[job][0]+' · '+env.base.name };
}
