import * as THREE from 'three';
import { nearTrail } from './trails.js';
import { mat, bake } from './models.js';

// One lit batch and one emissive batch for the pad and trail furniture.
export function dressLanding(scene, env) {
  const g = new THREE.Group();
  const { pad, padY, trails } = env;
  const dark = mat(0x263849), panel = mat(0x566c7e), edge = mat(0xb3c8cc);
  const cyan = mat(0x67faff, { emissive: 0x36d5ff, ei: 1.7 });
  const amber = mat(0xffcc50, { emissive: 0xff8e24, ei: 1.5 });
  const add = (geometry, material, x, y, z, yaw = 0) => {
    const o = new THREE.Mesh(geometry, material);
    o.position.set(x, y, z); o.rotation.y = yaw; g.add(o);
  };
  function ring(inner, outer, y, m) {
    add(new THREE.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2), m, pad.x, padY + y, pad.z);
  }
  ring(0, 8.4, 0.616, panel); ring(8.4, 8.65, 0.62, dark);
  ring(9.8, 10, 0.62, edge); ring(11.7, 13.65, 0.62, dark);
  for (let i = 0; i < 16; i++) {
    const a = 2 * Math.PI * i / 16;
    const strip = (radius, width, depth, material, y) => add(new THREE.BoxGeometry(width, 0.035, depth),
      material, pad.x + Math.sin(a) * radius, padY + y, pad.z + Math.cos(a) * radius, a);
    strip(10, 0.085, 6.8, dark, 0.64);
    strip(12.45, 2.15, 0.32, i % 4 ? panel : amber, 0.65);
    if (!(i % 4)) {
      strip(8, 2.6, 0.32, edge, 0.65);
      strip(8.9, 0.32, 1.8, edge, 0.65);
    }
  }
  if (trails) {
    for (const [path, lamp, double] of [[trails.ridge, cyan, false], [trails.short, amber, true]]) {
      for (let i = 1; i < path.length; i++) {
        const p = path[i - 1], q = path[i], dx = q.x - p.x, dz = q.z - p.z;
        const len = Math.hypot(dx, dz);
        for (let j = 0; j < len; j += 12) {
          const x = p.x + (dx * j - dz * 2) / len, z = p.z + (dz * j + dx * 2) / len;
          if (Math.hypot(x - pad.x, z - pad.z) < 17) continue;
          const y = Math.max(env.waterY, env.height(x, z));
          add(new THREE.CylinderGeometry(0.11, 0.17, 2.1, 6), dark, x, y + 0.3, z);
          add(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 6), lamp, x, y + 1.4, z);
          if (double) add(new THREE.CylinderGeometry(0.16, 0.16, 0.19, 6), lamp, x, y + 1, z);
        }
      }
    }
  }
  g.name = 'Landing apron';
  scene.add(bake(g));
}

// Mark all four usable edges with the same amber lip and paired lights.
// Geometry, collision, handholds and the walkable top share one footprint.
export function buildLedges(scene, env, boxes) {
  const g=new THREE.Group();
  const dark=mat(0x182634), frame=mat(0x485f71), rim=mat(0xffb443);
  const light=mat(0x85faff,{emissive:0x4aedff,ei:1.4});
  const part=(x,y,z,w,h,d,m,yaw=0)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    mesh.position.set(x,y,z); mesh.rotation.y=yaw; g.add(mesh);
  };
  function platform(x,z,ruin=false) {
    const y=env.height(x,z), top=y+1.35;
    const b={minX:x-1.6,maxX:x+1.6,minZ:z-1.6,maxZ:z+1.6,top,ledge:true};
    env.ledges.push(b); boxes.push(b);
    const skin=ruin ? mat(0x897a6c,{metal:0,rough:1}) : frame;
    if (ruin) {
      const basalt=mat(0x413850), glyph=mat(0xb37bff,{emissive:0xa347ff,ei:1.4});
      for (let j=0;j<4;j++) part(x,y+.16+j*.312,z,3.12-j*.07,.29,3.12-j*.07,j%2?basalt:skin);
      part(x,top-.08,z,3.2,.16,3.2,skin);
      for (let i=0;i<4;i++) {
        const a=i*Math.PI/2, s=Math.sin(a), c=Math.cos(a);
        part(x+s*1.48,y+.66,z+c*1.48,.49,1.16,.18,basalt,a);
        part(x+s*1.58,y+.66,z+c*1.58,.078,.85,.05,glyph,a);
        for (const d of [-1,1]) part(x+s*1.48+d*.43*c,top,z+c*1.48-d*.43*s,.48,.021,.17,rim,a);
      }
      return;
    }
    part(x,y+.6,z,3.04,1.32,3.04,dark);
    part(x,top-.07,z,3.2,.14,3.2,skin);
    part(x,top-.18,z,3.18,.085,3.18,rim);
    part(x,top-.015,z,2.74,.036,2.74,dark);
    for (let i=0;i<4;i++) {
      const a=i*Math.PI/2, s=Math.sin(a), c=Math.cos(a);
      function strip(u,v,h,w,d,t,m) {
        part(x+u*c+v*s,y+h,z-u*s+v*c,w,t,d,m,a);
      }
      strip(0,1.54,.61,2.47,.085,.85,skin);
      strip(0,1.59,.97,1.24,.04,.12,dark);
      strip(0,1.6,1.23,1.34,.035,.07,rim);
      for (const sign of [-1,1]) {
        strip(sign*.87,1.59,.96,.17,.055,.06,light);
        strip(sign*.40,1.48,1.35,.45,.18,.014,rim);
        strip(sign*1.38,1.45,.58,.24,.25,1.16,skin);
      }
    }
  }
  // Leave both coastal paths and their roadside lights unobstructed.
  for (const [dx,dz] of [[-10,0],[0,-10],[0,10],[10,0],[-7,-7],[-7,7],[7,-7]]) {
    const x=env.pad.x+dx, z=env.pad.z+dz;
    if (!nearTrail(env.trails,x,z,5)) { platform(x,z); break; }
  }
  for (const site of env.sites) if (site.kind==='ruins' || site.kind==='pirate') {
    for (const dx of [-9,9]) {
      const x=site.x+dx, z=site.z;
      if (nearTrail(env.trails,x,z,5) ||
          boxes.some(b=>x>b.minX-3 && x<b.maxX+3 && z>b.minZ-3 && z<b.maxZ+3) ||
          [...env.actors,...env.crates].some(a=>Math.hypot(a.pos.x-x,a.pos.z-z)<3.6)) continue;
      platform(x,z,site.kind==='ruins');
    }
  }
  g.name='Climbable cover';
  scene.add(bake(g));
}
