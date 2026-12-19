import * as T from 'three';
import { bake, mat } from './models.js';
import { patina } from './strata.js';

// One pair of batches for the entire camp. Keep the original building rolls
// in ground.js so details here cannot change the residents or their loot.
export function campKit(scene,site,color) {
  const root=new T.Group();
  root.name='Raider compound';
  root.position.set(site.x,0,site.z);
  const steel=mat(0x586570), ink=mat(0x16202c), plate=mat(0x948577);
  const rust=mat(0x9c3e2b), red=mat(color,{emissive:color,ei:1.32});
  const amber=mat(0xffab37,{emissive:0xff821d,ei:1.47});
  const lamp=mat(0xfff1ce,{emissive:0xffdc98,ei:1.24});
  function part(geo,m,x,y,z,yaw=0,roll=0){
    const mesh=new T.Mesh(geo,m);
    mesh.position.set(x,y,z);
    mesh.rotation.set(0,yaw,roll,'YXZ');
    root.add(mesh);
    return mesh;
  }
  const box=(m,x,y,z,w,h,d,yaw,roll)=>part(new T.BoxGeometry(w,h,d),m,x,y,z,yaw,roll);
  const drum=(m,x,y,z,r,h)=>part(new T.CylinderGeometry(r,r,h,10),m,x,y,z);

  function bunker(cx,cz,w,h,d,i) {
    const x=cx-site.x,z=cz-site.z;
    box(ink,x,-.08,z,w+1.14,.21,d+1.14);
    box(steel,x,h*.5-.16,z,w-.31,h,d-.31);
    box(ink,x,.61,z,w,1.29,d);
    box(ink,x,h-.28,z,w+.46,.72,d+.46);
    box(rust,x,h+.13,z,w+.67,.16,d+.67);
    const front=Math.round(Math.atan2(-x,-z)/(Math.PI/2));
    for(let k=0;k<4;k++) {
      const yaw=(front+k)*Math.PI/2;
      const c=Math.round(Math.cos(yaw)),s=Math.round(Math.sin(yaw));
      const width=s?d:w,offset=(s?w:d)/2;
      function panel(m,u,y,v,b,a,t,rot=0) {
        box(m,x+u*c+(offset+v)*s,y,z-u*s+(offset+v)*c,b,a,t,yaw,rot);
      }
      for(const sign of [-1,1]) {
        const side=sign*(width/2-.46);
        panel(ink,side,h*.5,0,.84,h,.51);
        panel(plate,side,h*.57,.26,.52,h*.66,.16);
        panel(rust,side,1,.28,.76,1.13,.26);
        panel(amber,side,h-.88,.33,.46,.15,.16);
      }
      panel(ink,0,h-1.34,-.05,width-1.48,.94,.24);
      for(let j=-2;j<=2;j++){
        panel((j+i)%3?red:ink,j*(width-1.8)/5,h-1.29,.067,(width-2.7)/5,.28,.06);
        panel(steel,j*(width-1.8)/5,h-1.59,.08,(width-2.32)/5,.11,.17);
      }
      if (!k) {
        // Shuttered loading bay faces the centre of the compound.
        // Recessed freight apron and a striped work zone.
        panel(steel,0,-.052,1.84,width-.97,.17,3.74);
        for (const sign of [-1,1]) {
          panel(ink,sign*2.26,.044,2,.48,.023,3.15);
          for(let j=0;j<7;j++) panel(plate,sign*2.26,.058,.64+.44*j,.39,.026,.17);
          panel(rust,sign*3.07,h*.4,.02,.59,h*.75,.19);
          panel(ink,sign*3.07,h*.4,.12,.28,h*.74,.13);
          for(let j=0;j<5;j++) panel(steel,sign*3.07,.65+j*.9,.22,.56,.19,.17);
        }
        panel(ink,0,.041,3.32,3.92,.028,.42);
        for(let j=-5;j<=5;j++) panel(j%2?rust:plate,j*.35,.064,3.32,.31,.022,.32);
        if(h>6.2){
          panel(ink,0,h-2.44,.05,5.33,1.06,.32);
          for(let j=-6;j<=6;j++) panel(plate,j*.4,h-2.44,.26,.18,.81,.23,.36);
        }
        panel(ink,0,1.68,0,5.12,3.51,.4);
        for(let j=0;j<9;j++) panel(j%2?plate:steel,0,.27+.33*j,.21,4.16,.30,.09);
        for(const sign of [-1,1]){
          panel(rust,sign*2.28,1.62,.25,.34,3.25,.23);
          for(let j=0;j<4;j++) panel(amber,sign*2.28,.41+j*.55,.38,.27,.11,.04,.55*sign);
          panel(ink,sign*.51,1.67,.29,1.38,.36,.06,-sign*.62);
          panel(ink,sign*.51,1.12,.29,1.38,.19,.06,-sign*.62);
        }
        panel(ink,0,3.38,.31,5.43,.29,1.17);
        panel(lamp,0,3.26,.78,2.38,.16,.12);
      } else {
        const n=Math.floor(width/2);
        for(let j=0;j<n;j++) {
          const span=(width-1.86)/n, u=span*(j-(n-1)/2);
          panel(j%2?steel:plate,u,h*.5-.37,-.08,span-.065,h-3.05,.32);
          panel(ink,u,1.35,.1,span-.29,.58,.11);
          for(let l=0;l<3;l++) panel(steel,u,1.17+l*.18,.16,span-.39,.065,.05);
        }
      }
    }
    // Split the skyline between refinery stacks and signal dishes.
    box(steel,x,h+.4,z,w*.71,.52,d*.69);
    for(let j=0;j<8;j++) box(ink,x+w*.17,h+.69,z+(j-3.5)*.53,1.97,.12,.28);
    if (i%2) {
      drum(ink,x-1.3,h+1.4,z,.32,2.07);
      const dish=part(new T.CylinderGeometry(1.87,.52,.87,16),plate,x-1.3,h+2.61,z,i,.81);
      dish.rotation.x=.36;
      drum(red,x-1.3,h+1.5,z,.39,.14);
    } else {
      for(const sign of [-1,1]) {
        const px=x-1.66,pz=z+sign*1.02,top=h+3.44+sign*.59;
        drum(steel,px,(top+h)/2,pz,.71,top-h);
        for(const dy of [-1,-.18]) drum(ink,px,top+dy,pz,.79,.33);
        drum(red,px,top-.5,pz,.74,.13);
      }
    }
  }
  function finish(){
    // A recessed service hub with gaps between the inspection plates.
    const ring=(m,a,b,y,start,arc)=>{
      const geom=new T.RingGeometry(a,b,Math.max(3,Math.ceil(arc*9)),1,start,arc);
      part(geom.rotateX(-Math.PI*.5),m,0,y,0);
    };
    ring(ink,.1,3.74,.017,0,Math.PI*2);
    ring(rust,1,1.21,.032,0,Math.PI*2);
    for (let i=0;i<24;i++) {
      const a=i*Math.PI/12;
      ring(i%4?steel:plate,1.32,3.35,.028,a,.245);
      ring(i%3?plate:amber,3.45,3.59,.034,a,.202);
      ring(ink,2.48,2.79,.04,a+.03,.13);
      if(i%3===0) ring(steel,4.02,4.78,.022,a,.37);
    }
    drum(ink,0,5.95,0,.42,12);
    for(let i=0;i<4;i++){
      const a=i*Math.PI*.5;
      box(steel,.53*Math.sin(a),4.66,.53*Math.cos(a),.26,9.3,.22,a);
      box(red,.56*Math.sin(a),10.7,.56*Math.cos(a),.46,2.2,.17,a);
    }
    for(const y of [1.1,4.5,8.1,9.52,11.91]) drum(plate,0,y,0,.78,.28);
    drum(amber,0,12.27,0,.42,.48);
    scene.add(patina(bake(root)));
  }
  return {bunker,finish};
}

// Existing raid clearings are not flat. Sink the base into the low edge
// and keep the collision top level with the visible cap on each section.
export function raidCover(scene,env,center) {
  const root=new T.Group();
  root.name='Raid barricades';
  root.position.set(center.x,0,center.z);
  const iron=mat(0x243341), armor=mat(0x946452), trim=mat(0xb6b8ac);
  const lamp=mat(0xff983d,{emissive:0xff540c,ei:1.7});
  for (const s of [-1,1]) for (const turn of [0,1]) {
    const x=turn?s*8.5:s*3.4, z=turn?-s*3.4:s*8.5;
    const rx=turn?.73:2.32,rz=turn?2.32:.73;
    const cx=center.x+x,cz=center.z+z;
    const corners=[-1,1].flatMap(i=>[-1,1].map(j=>[cx+i*rx,cz+j*rz]));
    if (corners.some(([u,v])=>!env.surface.dry(u,v) ||
        Math.hypot(u-env.pad.x,v-env.pad.z)<17 ||
        env.boxes.some(b=>u>b.minX-1 && u<b.maxX+1 && v>b.minZ-1 && v<b.maxZ+1))) continue;
    const heights=corners.map(([u,v])=>env.height(u,v));
    const top=Math.max(...heights)+2.12,low=Math.min(...heights)-.24;
    if (top-low>4.4) continue;
    function panel(m,u,v,t,w,h,d,roll=0) {
      const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);
      o.position.set(x+(turn?t:u),top+v,z+(turn?-u:t));
      o.rotation.set(0,turn?Math.PI/2:0,roll,'YXZ');
      root.add(o);
    }
    panel(iron,0,(low-top)/2,0,4.54,top-low,1.17);
    panel(trim,0,-.09,0,4.64,.18,1.46);
    for (const i of [-1,1]) {
      panel(armor,1.01*i,-1.13,0,1.86,1.74,1.31);
      panel(iron,2.12*i,-1,0,.27,1.97,1.45);
      panel(lamp,2.12*i,-.38,0,.28,.18,1.47);
      panel(iron,i,-1.54,0,1.82,.48,1.34);
      for (let j=0;j<3;j++) {
        panel(iron,i*(.52+j*.38),-.68,0,.17,.53,1.32);
        panel(trim,i*(.52+j*.38),-1.53,0,.16,.36,1.36,-i*.55);
      }
    }
    env.boxes.push({minX:cx-rx,maxX:cx+rx,minZ:cz-rz,maxZ:cz+rz,top,barricade:true});
  }
  if (root.children.length) scene.add(patina(bake(root)));
}
