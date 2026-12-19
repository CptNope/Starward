import * as THREE from 'three';
import { link, mount, sample } from './machinery.js';
import { bake, mat } from './models.js';
import { fixture } from './helm.js';
import { placement } from './kit.js';
import { equipmentRack, retire, gearKey } from './loadout.js';

const dark = 0x152130, steel = 0x415571, ivory = 0xc8d3d4, amber = 0xff9a45;
const names = { bunk: 'Crew quarters', bench: 'Fabricator', cargo: 'Cargo hold', locker: 'Equipment',
  scan: 'Astrogation', guns: 'Weapons', power: 'Engineering' };

// Each bay uses the same sockets for art, floor clearance and interaction.
export function dressBays(scene, plan, player, { block, light, label, seats }) {
  const { accent } = plan;
  const color = '#' + accent.toString(16).padStart(6, '0');
  const bins = [], charts = [], racks = [], berths = [];
  const rotors=[], rings=[];
  let clock=0;
  // Recessed air circulators flank the bridge. The grilles and their
  // mounting plates remain fixed when the rotors counter-rotate.
  for (const s of [-1,1]) {
    const x=s*3.79,z=-9.28;
    const housing=mount(scene,x,2.32,z);
    const plate=new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,.19,16),mat(dark));
    plate.rotation.x=Math.PI/2; housing.add(plate);
    const rotor=link(mount(housing,0,0,.12),'Rotor');
    rotor.scale.setScalar(.53);
    rotors.push(rotor);
    const guard=new THREE.Mesh(new THREE.TorusGeometry(.59,.055,6,24),mat(ivory));
    guard.position.z=.21; housing.add(guard);
    for (const y of [-.31,0,.31]) block(steel,x,2.32+y,z+.26,1.13,.035,.038);
  }
  function chart(x, z, height, radius) {
    const globe = new THREE.Group();
    globe.position.set(x, height, z); scene.add(globe); charts.push(globe);
    const wire = new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.37 });
    globe.add(new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 2), wire));
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.36, 0.014, 5, 48), mat(amber, { emissive: amber }));
    orbit.rotation.x = 1.18; globe.add(orbit);
    const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), mat(ivory, { emissive: ivory }));
    dot.position.x = radius * 1.36; globe.add(dot);
  }
  function bay(id, s, z) {
    const yaw = -s * Math.PI / 2;
    const place = (type, y, w, h, d, x = 3.86) => fixture(scene, type, placement(x * s, y, z, w, h, d, yaw));
    block(dark, s * 4.1, 3.23, z, 1.12, 0.65, 3.04);
    label(names[id], s * 3.52, 3.23, z, 2.84, yaw, color);
    for (const edge of [-1, 1]) {
      block(steel, s * 4.12, 1.69, z + edge * 1.54, 1.18, 3.38, 0.11);
      light(accent, s * 3.48, 1.75, z + edge * 1.54, 0.065, 1.9, 0.067);
    }
    if (id === 'cargo') {
      block(dark, s * 4.61, 1.47, z, 0.16, 2.95, 2.8);
      for (let i = 0; i < 3; i++) {
        block(steel, s * 3.98, i * 0.93 + 0.08, z, 1.48, 0.16, 2.72);
        for (const offset of [-0.63, 0.63]) bins.push(fixture(scene, 'cargo',
          placement(s * 3.94, i * 0.93 + 0.16, z + offset, 1.16, 0.77, 1.3, yaw)));
      }
    } else if (id === 'bench') {
      place('fabricator', 0, 2.65, 2.5, 1.63);
      light(accent, s * 3.03, 2.06, z, 0.055, 0.045, 1.64);
    } else if (id === 'bunk') {
      const stacked = plan.rooms.length >= 4;
      const h = stacked ? 1.38 : 1.88;
      const pod = place('bunk', 0, 2.96, h, 1.62);
      // Retract the closed pod while a crew member uses the open mattress.
      const bed = new THREE.Group();
      bed.position.set(s*3.86,0,z); scene.add(bed);
      const y = stacked ? .46 : .62;
      function slab(color,cy,w,depth,height) {
        const part = new THREE.Mesh(new THREE.BoxGeometry(w,height,depth),mat(color));
        part.position.y = cy; bed.add(part);
      }
      slab(dark,(y-.14)/2,1.58,2.96,y-.14);
      slab(steel,y-.138,1.62,2.96,.053);
      slab(0x387989,y-.056,1.56,2.88,.112);
      bed.visible = false;
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.1,.115,.5),mat(0xbad2dc));
      pillow.position.set(0,y+.02,1.12); bed.add(pillow);
      const upper = stacked && place('bunk', h + 0.07, 2.96, h, 1.62);
      berths.push({pod,bed,upper,s,z});
    } else if (id === 'scan') {
      place('console', 0, 2.78, 1.4, 1.52);
      chart(s * 3.79, z, 2.12, 0.52);
    } else if (id === 'locker') {
      place('locker', 0, 2.32, 2.78, 1.26, 4.04);
    } else {
      block(dark, s * 4.34, 1.53, z, 0.59, 3.03, 3.06);
      block(steel, s * 3.79, 0.24, z, 1.47, 0.48, 2.93);
      racks.push({ id, x: s * 3.84, z, yaw });
    }
  }
  for (const { port, starboard, z, island } of plan.rooms) {
    bay(port, -1, z); bay(starboard, 1, z);
    if (!island) continue;
    // Striped edges and split paths around the large center fixtures.
    block(dark, 0, 0.13, z, 1.65, 0.26, 2.04);
    for (const s of [-1, 1]) {
      light(amber, s * 0.8, 0.27, z, 0.045, 0.04, 2);
      for (let i = -3; i <= 3; i++)
        block(amber, 0.22 * i, 0.24, z + s * 1.04, 0.09, 0.25, 0.04, -0.43);
    }
    if (island === 'core') {
      fixture(scene, 'reactor', placement(0, 0.26, z, 1.54, 3.86, 1.68));
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.035, 6, 36),
          mat(accent, { emissive: accent, ei: 1.6 }));
        const cage=mount(scene,0,1.5+i*.5,z);
        cage.name='Reactor collar';
        ring.rotation.x=Math.PI/2;
        cage.add(ring);
        for (let j=0;j<4;j++) {
          const vane=mount(cage,0,0,0,j*Math.PI/2);
          const clamp=new THREE.Mesh(new THREE.BoxGeometry(.28,.17,.13),mat(steel));
          clamp.position.z=.83; vane.add(clamp);
          const lamp=new THREE.Mesh(new THREE.BoxGeometry(.17,.06,.025),mat(j?accent:amber,{emissive:j?accent:amber}));
          lamp.position.z=.91; vane.add(lamp);
        }
        bake(cage);
        rings.push(cage);
      }
    } else if (island === 'chart') {
      block(steel, 0, 0.73, z, 1.54, 0.96, 1.94);
      light(accent, 0, 1.22, z, 1.43, 0.05, 1.76);
      chart(0, z, 2.03, 0.69);
    } else if (island === 'ordnance') {
      for (const s of [-1, 1]) fixture(scene, 'capacitor', placement(0, 0.26, z + s * 0.48, 0.93, 2.87, 0.89));
    } else {
      // Fixed guides make the loading platform visible even when the hold is empty.
      for (const s of [-1, 1]) {
        for (const end of [-1, 1]) block(steel, s * 0.79, 1.72, z + end * 0.98, 0.092, 2.94, 0.092);
        light(amber, s * 0.79, 3.18, z, 0.065, 0.06, 2.01);
      }
      block(dark, 0, 3.12, z, 1.65, 0.13, 2.04);
      for (let i = 0; i < 3; i++) bins.push(fixture(scene, 'cargo', placement(0, 0.26 + i * 0.94, z, 1.56, 0.92, 1.95)));
    }
  }
  // A paired equipment display by the aft hatch is present even on the smallest ship.
  for (const s of [-1, 1]) {
    const z = plan.aft - 1.83;
    const yaw = -s * Math.PI / 2;
    const id = s < 0 ? 'guns' : 'power';
    block(dark, s * 4.55, 1.65, z, 0.29, 3.23, 2.8);
    label(names[id], s * 4.27, 3.23, z, 2.63, yaw, color);
    racks.push({ id, x: s * 4.05, z, yaw });
  }
  let gear, last;
  function syncGear() {
    const key = gearKey(player);
    if (key === last) return;
    last = key;
    if (gear) retire(gear);
    gear = new THREE.Group(); scene.add(gear);
    for (const rack of racks) equipmentRack(gear, player, rack);
  }
  syncGear();
  return {
    syncGear,
    occupy(post, mix, scale=1) {
      const side = Math.sign(post.x);
      if (post.id==='meal') seats.get(side).scale.y = 1+mix*(scale-1);
      if (post.id!=='bunk') return;
      const berth = berths.find(b=>b.s===side && b.z===post.z);
      if (!berth) return;
      berth.pod.visible = mix<=0;
      berth.bed.visible = mix>0;
      if (berth.upper) berth.upper.position.y = .32*mix;
    },
    update(used, capacity, dt) {
      clock=(clock+dt)%60;
      rotors.forEach((rotor,i)=>sample(rotor,i ? 1-clock%1 : clock%1));
      rings.forEach((ring,i)=>{ ring.rotation.y=clock*Math.PI*(i===1 ? -.5 : .3)+i*.51; });
      const full = Math.ceil(bins.length * used / capacity);
      bins.forEach((bin, i) => { bin.visible = i < full; });
      for (const globe of charts) globe.rotation.y += dt * 0.34;
    },
  };
}
