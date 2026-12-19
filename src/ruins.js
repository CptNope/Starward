import * as T from 'three';
import { bake, mat } from './models.js';
import { patina as weatherStone } from './strata.js';
import { Q } from './quality.js';

const strata = {
  desert:[0xbd7648,0xffcb7e], ice:[0x52799b,0xc0edf5], jungle:[0x4e7163,0xacc178],
  volcanic:[0x443547,0xbe6255], toxic:[0x657354,0xbcc377], barren:[0x706369,0xca9684],
  ocean:[0x63777d,0xf1d49c], crystal:[0x51406d,0xa69ce1],
};
const TAU=Math.PI*2;

// Each site shares a sealed central disc. The outer architecture, approach
// and cover differ. Keep the old seed stream for existing vaults.
// Reserve the historical two random draws per post before rolling the vault.
export function buildRuin(scene,site,env,r,boxes) {
  const group=new T.Group(), decor=r.fork('observatory');
  const [rock,cap]=strata[env.biome.id];
  const stone=mat(rock,{rough:1,metal:0}), edge=mat(cap,{rough:.88,metal:.1});
  const basalt=mat(0x252337), metal=mat(0xb67a40,{metal:.6});
  const rune=mat(0xb07fff,{emissive:0x853bff,ei:1.7}), white=mat(0xffdfa5,{emissive:0xffae52,ei:1.1});
  const mesh=(geometry,m,x,y,z,yaw=0,roll=0)=>{
    const o=new T.Mesh(geometry,m);
    o.position.set(x,y,z);o.rotation.set(0,yaw,roll,'YXZ');group.add(o);
    return o;
  };
  const box=(m,x,y,z,w,h,d,yaw,roll)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,yaw,roll);
  const ring=(m,y,a,b,start=0,span=TAU)=>{
    const geo=new T.RingGeometry(a,b,Math.max(3,Math.round(48*span/TAU)),1,start,span);
    geo.rotateX(-Math.PI/2);
    mesh(geo,m,0,y,0);
  };
  group.position.set(site.x,0,site.z);
  group.userData.variant=decor.int(0,2);
  const variant=group.userData.variant;
  const back=decor.sign();
  group.name=['Ruined observatory','Processional avenue','Crescent court'][variant];
  group.userData.ruin=true;
  group.userData.back=back;
  const avenue=variant===1, court=variant===2;
  function solid(x,z,w,d,top,bottom) {
    boxes.push({minX:site.x+x-w/2,maxX:site.x+x+w/2,minZ:site.z+z-d/2,maxZ:site.z+z+d/2,top,bottom});
  }
  // Inlaid astrolabe and processional lanes sit flush with the site floor.
  ring(basalt,.021,.01,2.35);
  ring(metal,.025,2.17,2.28);
  ring(rune,.026,1.73,1.78);
  // Three different astronomical tables surround the reliquary. Tangent
  // bronze scales and broken concentric arcs leave the centre clear.
  for(let j=0;j<48;j++) {
    const a=j*TAU/48,major=j%4===0;
    box(major?white:metal,Math.sin(a)*1.96,.039,Math.cos(a)*1.96,
      major?.062:.033,.02,major?.29:.14,a);
    if(major) {
      ring(metal,.028,1.46,1.51,a,.42);
      const d=4.8+variant*.47;
      if(Math.abs(Math.sin(a))>.61) {
        box(basalt,Math.sin(a)*d,.009,Math.cos(a)*d,.87,.05,1.39,a);
        box(metal,Math.sin(a)*d,.038,Math.cos(a)*d,.64,.03,1.21,a);
        box(stone,Math.sin(a)*d,.06,Math.cos(a)*d,.52,.03,1.06,a);
        box(rune,Math.sin(a)*d,.083,Math.cos(a)*d,.12,.02,.58,a);
      }
    }
  }
  for (let i=0;i<24;i++) {
    const a=i*TAU/24;
    ring(i%3===0?basalt:stone,.016,2.41,3.55,a,.246);
    ring(i%3===0?rune:metal,.028,3.03,3.13,a,.209);
    if (!avenue && decor.chance(.72)) ring(stone,.018,13.67,14.68,a,.25);
    if (i%3===0) box(edge,4*Math.sin(a),.011,4*Math.cos(a),.29,.031,.81,a);
  }
  for (const s of [-1,1]) {
    if (court) {
      // Three interrupted arcs of stone seating around the open floor.
      for (let j=0;j<11;j++) {
        const a=(j+.35)*Math.PI/11;
        for(let row=0;row<3;row++) {
          const d=19+row*1.56, x=s*d*Math.sin(a), z=back*d*Math.cos(a);
          if (Math.abs(x)<4 || (row===2 && decor.chance(.28))) continue;
          const h=1.15+row*1.28;
          for(let n=0;n<=row;n++)
            box(stone,x,n*1.28+.55,z,4.99,1.23,1.78,s*back*a);
          box(j%3?edge:metal,x,h,z,5.1,.26,1.89,s*back*a);
          solid(x,z,3.65,3.65,h+.13);
        }
      }
      for(let j=0;j<4;j++) {
        const a=j*Math.PI/4;
        ring(stone,.016,6.4,8.7,a+(s>0?0:Math.PI),.74);
        ring(rune,.026,8.38,8.48,a+(s>0?0:Math.PI),.68);
      }
      continue;
    }
    for (let j=0;j<(avenue?15:10);j++) {
      const z=s*(4.69+j*1.52);
      if (j>5 && decor.chance(.27)) continue;
      for(const d of [-1,1]) {
        box(j%4?stone:basalt,d*1.07,.001,z,2.07,.032,1.45,decor.range(-.035,.035));
        box(j%3?rune:metal,d*1.86,.022,z,.055,.024,1.23);
        if (!(j%3)) box(edge,d*.28,.025,z,.68,.025,.104,d*s*.59);
      }
    }
  }
  // Ruined side galleries sit beyond the guardian spawn square. The
  // staggered courses keep the sightlines on both central lanes open.
  const patina=mat(env.profile.stone,{metal:0,rough:1});
  if (!variant) for (const s of [-1,1]) {
    for (let bay=0;bay<4;bay++) {
      const x=s*(6.8+bay*3.77), z=back*22;
      const count=decor.int(1,4)+(bay===variant?3:0);
      for(let i=0;i<count;i++) {
        const w=3.62-(i===count-1?decor.range(.12,1.42):0);
        box(i%3?stone:patina,x,i*1.19+.54,z,w,1.13,2.2,decor.range(-.027,.027));
        box(basalt,x,i*1.19+.54,z-back*1.13,.35,.85,.08);
      }
      box(edge,x,count*1.19,z,3.67,.26,2.44,0,decor.range(-.08,.08));
      boxes.push({minX:site.x+x-1.84,maxX:site.x+x+1.84,minZ:site.z+z-1.15,
        maxZ:site.z+z+1.15,top:count*1.19+.14});
    }
  }
  const gate=7.7+variant*.74;
  for(let i=0;i<10;i++) {
    const original=r.range(2,9), split=r.range(-.15,.15);
    const side=i%2?1:-1, bay=Math.floor(i/2);
    let angle=i*TAU/10, x=Math.cos(angle)*16,z=Math.sin(angle)*16;
    const pier=!variant && Math.abs(z)>14;
    let h=pier ? gate+(Math.sign(z)===back?3:0) : original*(i%3===variant?1.61:.89);
    let yaw=pier?0:Math.PI/2-angle;
    if (avenue) {
      x=side*6.35;
      z=back*(bay-2)*10;
      yaw=0;
      h=[6,10,14,10,18][bay];
      if (bay===1 && side===back) h=original*.66;
      // The far pylons carry a pair of sun blades.
      if (bay===4) {
        mesh(new T.CylinderGeometry(.08,1.54,6,4),metal,x,h+2.91,z,Math.PI/4);
        for(const d of [-1,1]) box(white,x,h+1.21,z+d*.87,.11,2.59,.1);
        solid(x,z,2,2,h+6,h-.13);
      }
    } else if (court) {
      angle=.31+bay*.54;
      x=side*15.7*Math.sin(angle);
      z=back*15.7*Math.cos(angle);
      yaw=side*back*angle;
      h=[17,13,10,7,4][bay];
      const length=2.3+bay*.5;
      // Inclined gold vanes echo the curve of the galleries.
      const vane=mesh(new T.OctahedronGeometry(1),metal,x,h+length*.69,z,yaw,side*.54);
      vane.scale.set(.83,length,.55);
      box(white,x,h+.16,z,2.21,.19,2.21,yaw);
      solid(x,z,2,2,h+1.5*length,h);
    }
    env.piers.push({x:site.x+x,z:site.z+z,h});
    const courses=Math.ceil(h/1.64);
    box(basalt,x,.26,z,2.25,.55,2.25,yaw);
    for(let n=0;n<courses;n++) {
      const w=1.92-.53*n/courses;
      box(n%4===1?edge:stone,x,(n+.5)*h/courses,z,w,h/courses-.036,w,
        yaw+(n===courses-1?split:0),n===courses-1&&!pier?split:0);
    }
    for (const sign of [-1,1]){
      for (const end of [-1,1]) {
        const dx=sign*.748,dz=end*.748;
        const px=x+dx*Math.cos(yaw)+dz*Math.sin(yaw), pz=z+dz*Math.cos(yaw)-dx*Math.sin(yaw);
        box(patina,px,h*.45,pz,.26,h*.86,.26,yaw);
        box(metal,px,h*.79,pz,.31,.19,.31,yaw);
      }
    }
    // Stepped plinths, collars and corbelled capitals.
    box(patina,x,.61,z,2.26,.21,2.26,yaw);
    box(metal,x,.77,z,2.08,.095,2.08,yaw);
    box(basalt,x,h-.28,z,2.11,.39,2.11,yaw);
    if (h>4) for (let j=0;j<3;j++) {
      const w=1.73+j*.15;
      box(j===1?edge:basalt,x,h-1.16+j*.22,z,w,.21,w,yaw);
    }
    box(metal,x,h-.5,z,2.03,.095,2.03,yaw);
    // Recessed vertical tablets and forked luminous inscriptions.
    for(const s of [-1,1]) {
      const stripe=(m,dx,dy,w,l,depth,roll=0)=>box(m,
        x+dx*Math.cos(yaw)+s*depth*Math.sin(yaw),dy,z-dx*Math.sin(yaw)+s*depth*Math.cos(yaw),
        w,l,.062,yaw,roll);
      stripe(basalt,0,h*.5,.61,h*.69,.942);
      stripe(rune,0,h*.455,.073,h*.42,.986);
      for(const d of [-1,1]) stripe(rune,d*.108,h*.67,.065,.35,.99,-d*.69);
      stripe(white,0,h*.74,.196,.196,.994,Math.PI/4);
      if (h>4) {
        for(const sign of [-1,1]){
          stripe(metal,sign*.316,h*.48,.053,h*.56,.981);
          for(let j=0;j<3;j++)
            stripe(j===variant?white:metal,sign*.169,h*.37+j*.24,.14,.058,1.005,sign*.54);
        }
        // A small compass set into the foot of each tablet.
        const dx=s*Math.sin(yaw),dz=s*Math.cos(yaw);
        mesh(new T.TorusGeometry(.241,.052,5,12),metal,x+dx*1.038,1.19,z+dz*1.038,yaw);
        stripe(rune,0,1.19,.18,.18,1.054,Math.PI/4);
      }
    }
    boxes.push({minX:site.x+x-1,maxX:site.x+x+1,minZ:site.z+z-1,maxZ:site.z+z+1,top:h});
    const debris=decor.fork('fall'+i);
    for (let j=0;j<7;j++) {
      const a=debris.range(0,TAU),d=debris.range(1.32,3.07);
      const px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d;
      mesh(new T.DodecahedronGeometry(.57),j%2?patina:stone,px,.087,pz,a).scale.set(1.44,.83,1);
      if (j%2 && env.biome.id!=='barren') {
        for (let k=0;k<4;k++) {
          const o=mesh(new T.OctahedronGeometry(.28),mat(env.profile.leaf),px,.4,pz,k*1.45,-.64);
          o.scale.set(.39,2.75,.41);
        }
      }
    }
    for(let j=0;j<(Q.tier?15:6);j++){
      const a=debris.range(0,TAU),d=debris.range(1.4,4.1),size=debris.range(.14,1.12);
      const o=box(j%3?stone:edge,x+Math.sin(a)*d,.02,z+Math.cos(a)*d,size,.31*size,size*.68,a,split*2);
      o.rotation.x=debris.range(-.23,.23);
    }
  }
  if (avenue) {
    for (const d of [-1,1]) {
      for (const k of [-2,-1,0,1]) {
        const z=back*(10*k+5),x=d*6.35;
        if ((k===-2 || k===-1) && d===back) continue;
        const y=k===-2 ? 6 : 10;
        box(basalt,x,y,z,1.97,1.34,10.32);
        box(edge,x,y+.72,z,2.43,.4,10.36);
        box(rune,x,y,z,2.04,.094,9.92);
        solid(x,z,2,10.3,y+.92,y-.67);
      }
      for(let j=0;j<12;j++){
        const y=8.17+j*.52, x=d*(6.35-j*.36);
        box(j%3?stone:metal,x,y,0,1.94,.55,1.97);
        solid(x,0,1.94,1.97,y+.28,y-.28);
      }
    }
    // Faceted pendant hung from the keystone over the vault.
    box(basalt,0,14,0,13,.91,1.92);
    box(metal,0,14.6,0,14,.31,2.24);
    box(metal,0,12.4,0,.18,2.77,.18);
    mesh(new T.OctahedronGeometry(1.38),rune,0,9.4,0).scale.y=1.62;
    solid(0,0,13,2,14.76,13.54);
    solid(0,0,1.71,1.71,11.5,7.3);
  } else if (court) {
    // A split crescent borne between the highest pair of pylons.
    const z=back*15.7*Math.cos(.31);
    for (const d of [-1,1]) {
      box(edge,d*4.8,12,z,2.4,1.12,2.31);
      for (let i=0;i<14;i++) {
        const a=(i+.5)*.137, x=d*5*Math.sin(a),y=14-5*Math.cos(a);
        box(i%4?basalt:metal,x,y,z,.79,1.18-i*.052,1.39,0,d*a);
        box(rune,x,y,z,.72,.13,1.41,0,d*a);
        solid(x,z,.8,1.4,y+.55,y-.55);
      }
    }
    mesh(new T.OctahedronGeometry(1.58),white,0,13,z).scale.y=1.78;
    solid(0,z,1.81,1.81,15.6,10.5);
  } else for(const s of [-1,1]){
    const z=s*Math.sin(TAU/5)*16, full=s===back;
    const h=gate+(full?3:0);
    for (const d of [-1,1]) {
      box(stone,d*4.25,h-.18,z,3.96,.97,1.83,0,d*.15);
      box(edge,d*3.48,h-1.03,z,.87,3.65,1.29,0,-d*.81);
    }
    if (full) {
      box(basalt,0,h+.46,z,12.48,.62,2.3);
      box(edge,0,h+1,z,12.23,.42,2.03);
      for(let i=-5;i<=5;i++) box(i%2?rune:metal,i*1.05,h+.48,z, .7,.114,2.34);
      // A broken brass meridian is visible from either approach.
      const radius=3.28+.38*variant;
      const axis=h+2.85;
      for(const d of [-1,1]){
        box(stone,d*4.67,h+1.92,z,1.6,1.47,1.65);
        box(metal,d*4.67,h+2.58,z,1.86,.26,1.89);
        mesh(new T.CylinderGeometry(.35,1.02,2.65,4),basalt,d*4.67,h+4,z,Math.PI/4);
        box(rune,d*4.67,h+3.48,z,.087,1.34,1.63);
      }
      const arc=(m,rad,tube,start,span)=>{
        const o=mesh(new T.TorusGeometry(rad,tube,5,Math.ceil(span*8),span),m,0,axis,z);
        o.rotation.z=start;
      };
      arc(basalt,radius,.42,0,TAU);
      arc(metal,radius-.32,.176,0,TAU);
      for(let i=0;i<12;i++) if(i!==variant+1) arc(rune,radius-.59,.066,i*TAU/12,.42);
      for(let j=0;j<16;j++) {
        const a=j*TAU/16;
        box(j%4?metal:edge,Math.cos(a)*radius,axis+Math.sin(a)*radius,z,
          j%4 ? .89:1.56,.25,.98,0,a);
      }
      arc(metal,1.51,.118,0,TAU);
      mesh(new T.OctahedronGeometry(.84),rune,0,axis,z).scale.y=1.59;
      box(white,0,axis,z,.09,1.23,1.67);
      boxes.push({minX:site.x-3.55,maxX:site.x+3.55,minZ:site.z+z-.9,maxZ:site.z+z+.9,
        bottom:h-.78,top:h+1.25});
    }
    for(const d of [-1,1]) boxes.push({minX:site.x+4.2*d-1.92,maxX:site.x+4.2*d+1.92,
      minZ:site.z+z-1,maxZ:site.z+z+1,bottom:h-2.64,top:h+(full?1.22:.53)});
  }
  scene.add(weatherStone(bake(group)));
}
