import * as T from 'three';
import { bake, mat, glowSprite, disposeTree } from './models.js';
import { fitKit, placement } from './kit.js';
import { incline } from './contacts.js';
import { RNG, hashInts } from './rng.js';
import { Q } from './quality.js';
import { filters } from './survey.js';

export const yieldLeft=(d,skill)=>d.remaining ?? Math.max(1,Math.round(d.amount*skill));

// A dark mineral bed stays on the slope after the bright material is taken.
// The survey marker and interaction point never follow the moving parts.
export function depositModel(scene,env,d) {
  const root=new T.Group(),bed=new T.Group(),vein=new T.Group(),art=new T.Group();
  const {x,z}=d.pos, ore=d.commodity==='ore', relic=d.commodity==='relic';
  const rng=new RNG(hashInts(env.planet.seed,Math.round(x*100),Math.round(z*100)));
  const color=new T.Color(filters[d.commodity].color).getHex();
  const dark=mat(0x292532,{metal:.26}), stone=mat(0x595465,{rough:.95,metal:.13});
  const metal=mat(ore?0xc46c38:relic?0xb78947:0x504395,{metal:.54,rough:.34});
  const bright=mat(color,{emissive:color,ei:1.36});
  const prism=mat(0x4172c5,{emissive:0x3174db,ei:.47,metal:.18,rough:.31});
  root.name=d.label+' deposit';
  root.position.set(x,env.height(x,z),z);
  root.rotation.y=(x*.347+z*.719)%6.28;
  root.userData.radius=1.22;
  incline(root,env.height,1);
  scene.add(root);
  function piece(parent,geo,m,x,y,z,angle=0,tilt=0) {
    const o=new T.Mesh(geo,m);
    o.position.set(x,y,z);
    o.rotation.set(0,angle,tilt,'YXZ');
    parent.add(o);
    return o;
  }
  piece(bed,new T.CylinderGeometry(1.24,1.6,.69,9),dark,0,-.27,0);
  for(let i=0;i<22;i++) {
    const a=i*2.4,r=i<10?rng.range(.85,1.36):rng.range(1.4,1.98);
    const radius=i<10?rng.range(.49,.84):rng.range(.17,.38);
    const rock=piece(bed,new T.DodecahedronGeometry(radius),i%3?stone:dark,
      Math.cos(a)*r,-.08,-Math.sin(a)*r,a,rng.range(-.17,.17));
    rock.scale.set(.85,rng.range(.51,.82),1.29);
  }
  root.add(bake(bed));
  if (d.remaining===0) {
    root.name='Depleted '+d.label;
    return null;
  }
  if(relic) {
    // Fragmented brass gimbal around a violet core.
    for(let i=0;i<3;i++) {
      const a=i*2*Math.PI/3;
      piece(art,new T.TorusGeometry(.93,.13,6,14,1.86),metal,0,1.08,0).rotation.z=a;
      piece(art,new T.TorusGeometry(.79,.032,5,10,1.69),bright,0,1.08,0).rotation.z=a;
    }
    for(const j of [-1,1]) {
      piece(art,new T.BoxGeometry(.36,1.43,.61),dark,j*.98,.62,0);
      piece(art,new T.BoxGeometry(.41,.12,.66),metal,j*.98,1.34,0);
    }
    piece(art,new T.OctahedronGeometry(.41),bright,0,1.09,0).scale.y=1.5;
  } else {
    // Split copper plates or six-sided blue prisms with luminous tips.
    for(let i=0;i<10;i++) {
      const a=i*2.4, r=i?rng.range(.49,1.12):0;
      const h=(i?rng.range(.62,1.91):2.47)*(ore?.67:1);
      const radius=ore?.45:.27,tilt=-r*(ore?.37:.58);
      const add=(geo,m,t)=>piece(art,geo,m,
        (r-t*Math.sin(tilt))*Math.cos(a),t*Math.cos(tilt),-(r-t*Math.sin(tilt))*Math.sin(a),a,tilt);
      add(new T.CylinderGeometry(radius,radius*1.23,h,6),ore ? (i%3?metal:dark) : prism,h*.43);
      add(new T.CylinderGeometry(radius*1.04,radius*1.04,.058,6),bright,h*.76);
      add(new T.CylinderGeometry(ore?.31:.01,radius,h*.24,6),ore?metal:bright,h*1.04);
    }
  }
  root.add(vein);
  vein.name='Mineral yield';
  vein.add(bake(art));
  if(ore) fitKit(vein,'seam',[placement(0,-.22,0,3.6,2.5,3.2)],art);
  const halo=glowSprite(color,3.26,.42);
  halo.position.y=1.34;
  vein.add(halo);
  let total=d.total,age=0,start=1,goal=1,burst;
  if (total && d.remaining) {
    const h=.22+.78*d.remaining/total;
    vein.scale.set(.68+.32*h,h,.68+.32*h);
    halo.material.opacity=.42*h;
  }
  function extract(before,left) {
    total??=before;
    start=vein.scale.y;
    goal=left ? .22+.78*left/total : 0;
    age=0;
    if (!burst) {
      const n=Q.tier?28:12,geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(3*n),3));
      burst=new T.Points(geometry,new T.PointsMaterial({color,size:.078,transparent:true,depthWrite:false}));
      burst.frustumCulled=false;
      root.add(burst);
    }
    update(0);
  }
  function update(dt) {
    age=Math.min(.56,age+dt);
    const t=age/.56, k=T.MathUtils.smoothstep(t,0,.82);
    const h=start+(goal-start)*k;
    vein.scale.set(.68+.32*h,h,.68+.32*h);
    halo.material.opacity=.42*h+.48*Math.sin(t*Math.PI);
    const p=burst.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=i*2.4,r=.25+age*(1.6+i%5*.34);
      p.setXYZ(i,r*Math.cos(a),.78*start+age*(2.1+i%7*.53)-5.9*age*age,r*Math.sin(a));
    }
    p.needsUpdate=true;
    burst.material.opacity=1-t*t;
    if(t<1) return false;
    root.remove(burst);
    disposeTree(burst);
    burst=null;
    if (!goal) {
      root.remove(vein);
      disposeTree(vein);
      root.name='Depleted '+d.label;
    }
    return true;
  }
  return {...d,mesh:root,pos:root.position.clone().setY(root.position.y+1),extract,update};
}
