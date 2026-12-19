import * as T from 'three';
import { RNG } from './rng.js';
import { Q } from './quality.js';
import { buildCharacter, mat } from './models.js';
import { face, travel } from './motion.js';
import { crewPose } from './crew-poses.js';
import { beam } from './helm.js';

// The shop fronts, strings and signs all join the existing town batch.
export function dressSquare(batch,town,box,solid,accent) {
  const side=town.side, dark=0x213148, brass=0xc58140, warm=0xffcc73;
  const r=new RNG(town.seed).fork('market');
  const trade=town.district.trade;
  for(const z of [-7,6,19]) {
    const y=x=>4.29+.028*x*x;
    const span=11.3/16;
    for(let i=-8;i<8;i++) {
      const x=(i+.5)*span;
      beam(batch,dark,x,y(x),z,span*1.08,.048,.048,Math.atan(.056*x));
      if(i%2) continue;
      box(dark,x,y(x)-.115,z,.076,.28,.076);
      box(i%4?accent:warm,x,y(x)-.31,z,.2,.24,.2,0,true);
      box(dark,x,y(x)-.47,z,.24,.054,.24);
    }
  }
  for(const plot of town.plots) {
    const {x,z,w,h,d,kind}=plot;
    if (kind==='hab') {
      for(let j=-2;j<=2;j++) {
        const u=x+j*1.62;
        box(dark,u,h*.64,z+d*.5,1.57,1.39,.35);
        for(const sign of [-1,1]) {
          const lit=r.chance(.7);
          box(lit?r.pick([warm,0xffad5a,0xffe89d]):0x467183,u+sign*.36,h*.64,z+d*.5+.21,.66,1.04,.12,0,lit);
        }
        box(brass,u,h*.64+.76,z+d*.5,1.63,.13,1);
      }
    }
    if (kind!=='bazaar') continue;
    // Striped canvas, service rails and trays of the local export. Keep the
    // centre free for trade and leave a gap between the two display islands.
    for(let i=-5;i<=5;i++){
      const col=i%2?0xf4dfbb:trade==='food'?0xcb4f36:trade==='med'?0x23818a:0x4262ac;
      beam(batch,col,-9.64*side,3.41,z+i*.64,3.93,.11,.64,-side*.21);
      box(col,-7.73*side,2.85,z+i*.64,.1,.41,.64);
      box(warm,-7.86*side,2.99,z+i*.64,.11,.074,.51,0,true);
    }
    solid(-9.64*side,z,3.93,7.04,.88,0,2.98);
    for(const sign of [-1,1]){
      const v=z+sign*2.67,u=-9.19*side;
      box(dark,u,.48,v,1.67,.97,1.44);
      solid(u,v,1.67,1.44,1.2);
      box(brass,u,.96,v,1.8,.16,1.52);
      box(accent,u+side*.84,.79,v,.075,.098,1.38,0,true);
      box(dark,u,1.95,v+sign*.62,.105,2.61,.105);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const px=u+i*.44,pz=v+j*.36;
        if (trade==='med') {
          box(0x93f2db,px,1.29,pz,.29,.53,.28);
          box(dark,px,1.59,pz,.22,.09,.21);
          box(0xf3fcff,px,1.24,pz,.31,.14,.3);
        } else {
          const fruit=trade==='food';
          const color=r.pick(fruit?[0xef5340,0xffbc37,0xbfcb40]:[0x70a9e3,0x496f9d,0xc2ecfa]);
          const item=new T.Mesh(fruit?new T.DodecahedronGeometry(.19):new T.OctahedronGeometry(.23),mat(color));
          item.position.set(px,1.21,pz);
          item.scale.y=fruit?1:r.range(1.2,2.7);
          item.rotation.z=r.range(-.4,.4);
          batch.add(item);
        }
      }
    }
  }
}

// Background residents stay out of the combat and interaction lists. Walk in
// local coordinates so a rotated or mirrored town keeps the same clear lanes.
export function plazaLife(root,town,U) {
  const side=town.side, people=[], r=new RNG(town.seed).fork('pedestrians');
  const crowd=new T.Group();
  crowd.name='Market visitors';
  crowd.visible=false;
  root.add(crowd);
  const local=new T.Vector3();
  // Soft grounding shadows, sharing a single draw over the paving.
  const shadowGeo=new T.PlaneGeometry(1.85,1.35);
  shadowGeo.rotateX(-Math.PI/2);
  const shadows=new T.InstancedMesh(shadowGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 uv2d;
      void main(){uv2d=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 uv2d;
      void main(){gl_FragColor=vec4(.028,.023,.057,.56*(1.-smoothstep(.1,.5,length(uv2d-.5))));}`
  }),4);
  shadows.count=0;
  shadows.frustumCulled=false;
  const shadow=new T.Matrix4();
  crowd.add(shadows);
  let seconds=0;
  function resident(role,coat,x,z,stops,partner) {
    const sp=U.species[U.factions[town.faction].species];
    const mesh=buildCharacter(sp,r.int(1,1e9),coat,{role,unarmed:true,jointed:true,fieldHead:true});
    mesh.position.set(x*side,.045,z);
    mesh.rotation.y=partner===1 ? Math.PI : 0;
    crowd.add(mesh);
    people.push({mesh,stops,partner,index:0,wait:0});
  }
  function populate() {
    resident('pilot',0xce6c46,-3.6,5,[
      [-3.6,1.2],[-7.1,1.2,4],[-3.6,1.2],[-3.6,14],[-7.4,14,6],[-3.6,14]]);
    resident('engineer',0x546d98,3.6,2,[
      [3.6,12],[8.6,12,5],[3.6,12],[3.6,-1],[8.6,-1,4],[3.6,-1]]);
    if (Q.tier) {
      resident('merchant',0xc69249,-7.45,10.02,null,1);
      resident('scientist',0x429890,-7.45,12.32,null,-1);
    }
  }
  return (dt,pos)=>{
    if (!pos) return;
    crowd.visible=Math.hypot(pos.x-town.center.x,pos.z-town.center.z)<(Q.tier?75:47);
    if (!crowd.visible) return;
    if (!people.length) populate();
    local.copy(pos).sub(root.position);
    local.applyAxisAngle(T.Object3D.DEFAULT_UP,-town.yaw);
    seconds+=dt;
    shadows.count=0;
    for(const person of people) {
      const {mesh,stops,partner}=person, p=mesh.position;
      shadows.setMatrixAt(shadows.count++,shadow.makeTranslation(p.x,.049,p.z));
      if (partner) {
        const speaking=(Math.floor(seconds/3)%2===0)===(partner===1);
        crewPose(mesh,dt,{},speaking?'Talk':'Listen',seconds%3,Math.min(1,4*(seconds%3),4*(3-seconds%3)));
        continue;
      }
      const [x,z,pause]=stops[person.index];
      const dx=x*side-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
      const px=local.x-p.x,pz=local.z-p.z;
      const nearby=Math.hypot(px,pz)<1.86 && Math.abs(local.y)<3;
      if (person.wait>0) {
        person.wait=Math.max(0,person.wait-dt);
        face(mesh,nearby?Math.atan2(-px,-pz):-Math.sign(p.x)*Math.PI/2,dt);
        crewPose(mesh,dt,{},nearby?'Listen':'Inspect',seconds,Math.min(1,person.wait*3));
      } else if (nearby && px*dx+pz*dz>0) {
        face(mesh,Math.atan2(-px,-pz),dt);
        crewPose(mesh,dt,{},'Listen',seconds);
      } else {
        const k=Math.min(1,dt*1.93/Math.max(d,.001));
        face(mesh,Math.atan2(-dx,-dz),dt);
        p.x+=dx*k; p.z+=dz*k;
        crewPose(mesh,dt,travel(mesh,dt,dx*k,dz*k));
        if (k===1) {
          person.wait=pause||0;
          person.index=(person.index+1)%stops.length;
        }
      }
    }
    shadows.instanceMatrix.needsUpdate=true;
  };
}
