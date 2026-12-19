import * as T from 'three';
import { RNG, hashInts } from './rng.js';
import { Q } from './quality.js';
import { mat, bake } from './models.js';
import { nearTrail } from './trails.js';

// Reuse the existing prop footprints. Bake one vertex-coloured prototype
// per silhouette, then instance it across the terrain.
export function specimen(id,kind) {
  const root=new T.Group(), shore=id==='ocean', frost=id==='ice';
  function add(geo,color,x,y,z,yaw=0,tilt=0) {
    const o=new T.Mesh(geo,mat(color,{metal:0,rough:.89}));
    o.position.set(x,y,z);
    o.rotation.set(0,yaw,tilt,'YXZ');
    root.add(o);
    return o;
  }
  // Segmented, folded leaves replace the rigid triangular fans. Taper the
  // blade toward both ends, retaining the same local base and reach.
  function frond(color,y,angle,length,width,reach,rise) {
    const points=[];
    const rows=[0,.26,.61,.86,1].map((t,j)=>{
      const radius=width*[.08,.76,1,.54,.018][j];
      const h=t*2*length, arch=length*.43*Math.sin(Math.PI*t);
      const u=length*.13*t*t;
      return [[arch,h,u-radius],[arch-radius*.37,h,u],[arch,h,u+radius]];
    });
    for(let i=1;i<rows.length;i++) for(let k=0;k<2;k++){
      const a=rows[i-1][k],b=rows[i][k],c=rows[i][k+1],d=rows[i-1][k+1];
      points.push(...a,...b,...c,...a,...c,...d,...c,...b,...a,...d,...c,...a);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    return add(geo,color,Math.cos(angle)*reach,y,-Math.sin(angle)*reach,angle,-rise);
  }
  function blade(color,y,angle,length,width,reach,rise) {
    if (kind==='tree'||kind==='bush') return frond(color,y,angle,length,width,reach,rise);
    if (kind==='tuft' || (kind==='cover' && (shore||id==='jungle'))) {
      // A pointed leaflet with an arched central ridge and two folded sides.
      const o=[0,0,0],p=[-.21*width,length*.87,0],tip=[.28*length,2*length,0];
      const xyz=[];
      for (const side of [-1,1]) {
        const edge=[.32*width,.82*length,width*side];
        xyz.push(...o,...edge,...p,...p,...edge,...tip,...p,...edge,...o,...tip,...edge,...p);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      return add(g,color,Math.cos(angle)*reach,y,-Math.sin(angle)*reach,angle,-rise);
    }
    const geo=new T.OctahedronGeometry(1);
    geo.scale(width,length,.045*length);
    geo.translate(0,length,0);
    return add(geo,color,Math.cos(angle)*reach,y,-Math.sin(angle)*reach,angle,-rise);
  }
  function foliage(y,count,width,len,colors,tilt) {
    for(let i=0;i<count;i++) blade(colors[i%colors.length],y,i*2.4,len*(.71+.28*Math.sin(i*9)),width,.015,tilt+i%3*.28);
  }
  function stem(x,y,h,r,c,tilt=0) {
    return add(new T.CylinderGeometry(.78*r,r,h,7),c,x,y,0,0,tilt);
  }
  if(kind==='tree') {
    if(shore) {
      for(let j=0;j<6;j++) stem(.021*j*j,.48+j*.89,.99,.42-j*.024,j%2?0x98612e:0x70442c,-j*.04);
      for(let i=0;i<10;i++) {
        const a=i*2.4;
        // A bending midrib with a folded blade and a drooping tip.
        const leaf=blade(i%2?0x23835a:0x77b634,5.25,a,1.02,.39,0,1.13+.11*(i%4));
        leaf.position.x+=.59;
        const tip=blade(i%2?0x17614f:0x46a037,leaf.position.y+2.04*Math.cos(-leaf.rotation.z),a,.87,.33,2.04*Math.sin(-leaf.rotation.z),2.12);
        tip.position.x+=.59;
      }
    } else {
      stem(0,3,6.4,.61,0x553526);
      for(let i=0;i<7;i++) {
        const a=i*2.4;
        add(new T.CylinderGeometry(.16,.33,2.84,5),0x684530,Math.cos(a)*.85,4.7,-Math.sin(a)*.85,a,-.84);
        const x=2.35*Math.cos(a), z=-2.35*Math.sin(a), h=6+Math.sin(i*7);
        add(new T.DodecahedronGeometry(1),[0x1a5635,0x41964b,0x6fa538][i%3],x,h,z,a).scale.set(2.36,1.49,2.02);
        add(new T.CylinderGeometry(.07,.039,2.9,4),0x418e43,x, h-2,z);
      }
      add(new T.IcosahedronGeometry(1),0x79b632,0,7.54,0).scale.set(3.1,1.9,2.73);
      foliage(.02,8,.29,.96,[0x477331,0x759e31],.84);
    }
  } else if(kind==='cactus') {
    stem(0,1.77,3.62,.4,0x336e57);
    for(const s of [-1,1]){
      stem(.4*s,1.52+s*.35,1.08,.22,0x497f49,-s*1.09);
      stem(.84*s,2.18+s*.35,1.04,.199,0x59976b);
      add(new T.IcosahedronGeometry(.178),0xeb5d39,.84*s,2.76+s*.35,0);
    }
    foliage(3.4,7,.13,.21,[0xdf5144,0xff9951],.47);
  } else if(kind==='shroom' || (kind==='cover' && id==='toxic')) {
    const scale=kind==='shroom'?1:.26;
    for(const [x,h] of [[0,2.8],[1.16,1.44],[-.88,.78]]) {
      stem(x,h*.48,h,.13*h,0x9676a3,-x*.17);
      add(new T.CylinderGeometry(h*.48,h*.3,h*.09,9),0xd3fa47,x,h,0);
      add(new T.ConeGeometry(h*.52,h*.33,9),0x77398d,x,h*1.19,0);
      add(new T.IcosahedronGeometry(h*.082),0xffde6c,x,h*1.35,0);
    }
    for (const o of root.children) { o.position.multiplyScalar(scale);o.scale.multiplyScalar(scale); }
  } else if(kind==='crystal'||kind==='spike'||(kind==='cover' && (frost||id==='crystal'))) {
    const colors=frost?[0x8ed8ef,0xc5ebf8,0x70b0e3]:id==='crystal'?[0x6a37ba,0xad69ff,0x41bfd2]:[0x332637,0x503940,0x271e29];
    for(let i=0;i<5;i++){
      const h=(kind==='cover'?1:5.8)/(1+i*.36),a=i*2.4;
      const rot=i*.18;
      const prism=new T.Group(); root.add(prism);
      prism.rotation.set(0,a,rot,'YXZ');
      const body=add(new T.CylinderGeometry(.105*h,.14*h,h*.78,5),colors[i%3],0,h*.35,0);
      const tip=add(new T.ConeGeometry(.105*h,.26*h,5),colors[(i+1)%3],0,h*.87,0);
      prism.add(body,tip);
    }
  } else if(kind==='tuft') {
    // A second, lower layer of arching leaves breaks up the upright rosettes.
    const colors=shore ? [0x197966,0x69b43d,0x86b944] : [0x2e7b3f,0x559e39,0x88ba58];
    for(let i=0;i<7;i++){
      const a=i*2.4, rise=.66+.28*(i%3);
      blade(colors[i%3],0,a,.39,.14,0,rise);
      blade(colors[(i+1)%3],.78*Math.cos(rise),a,.3,.144,.78*Math.sin(rise),1.84);
    }
  } else if(id==='barren') {
    for(let i=0;i<6;i++){
      const n=add(new T.DodecahedronGeometry(.33),i%2?0xa2583c:0x6f5552,Math.cos(i)*.43,.025,Math.sin(i)*.38,i);
      n.scale.y=.37;
    }
  } else if(id==='volcanic') {
    foliage(0,8,.18,.37,[0x6c3246,0xc4472c],.77);
    foliage(.12,5,.12,.33,[0xff611b,0xffae33],.27);
  } else if(id==='desert'){
    foliage(.025,9,.122,.48,[0x45866c,0x356657,0x79a67c],.54);
    foliage(.55,5,.08,.145,[0xf24b32,0xffaf42],.37);
  } else {
    const tall=kind==='bush';
    foliage(.015,tall?15:10,tall ? .25:.14,tall?1.04:.61,
      shore?[0x218871,0x41a16c,0x9dc94d]:[0x116543,0x3e913e,0x93bd38],.52);
    foliage(tall ? .63:.31,5,.085,tall ? .49:.28,shore?[0xf06b66,0xffb655]:[0xfc864b,0xffd43c],.19);
  }
  if(kind==='cover' && (id==='desert'||id==='jungle'||id==='ocean'||id==='volcanic')) {
    const stemColor=id==='desert'?0x6b924c:id==='volcanic'?0x83433b:0x376347;
    stem(0,.22,.54,.052,stemColor);
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7;
      const o=add(new T.IcosahedronGeometry(.13),stemColor,.135*Math.sin(a),.09,.135*Math.cos(a),a);
      o.scale.set(1.53,1.4,.72);
    }
  }
  return bake(root).children[0];
}

// Stable patches around the player. No extra obstacles, loot RNG draws
// or map-wide grass buffers. Only refresh on crossing a 20 m cell.
export function understory(scene,env) {
  const {biome,profile,pad,surface}=env, plant=specimen(biome.id,'cover');
  const lush=biome.id==='jungle'||biome.id==='ocean';
  const tuft=lush ? specimen(biome.id,'tuft') : null;
  const half=4, slots=26, max=(half*2+1)**2*slots;
  const plants=new T.InstancedMesh(plant.geometry,plant.material,max);
  const gravel=new T.InstancedMesh(new T.IcosahedronGeometry(1),mat(profile.stone,{metal:0}),max*2);
  plants.name=profile.plant+' understory';
  gravel.name='Talus';
  const low=tuft && new T.InstancedMesh(tuft.geometry,tuft.material,max);
  const batches=low ? [plants,gravel,low] : [plants,gravel];
  for (const m of batches) {
    m.frustumCulled=false;
    m.userData.groundCover=true;
    scene.add(m);
  }
  if (lush || biome.id==='desert') env.wind.bend(plants,1.1,lush?.18:.067);
  if (low) env.wind.bend(low,1.03,.24);
  const o=new T.Object3D(), tint=new T.Color();
  let last;
  function update(pos) {
    const u=Math.floor(pos.x/20),v=Math.floor(pos.z/20);
    const key=[u,v,Q.tier,env.base?.x,env.base?.z].join('/');
    if(key===last) return;
    last=key;
    let count=0,stones=0,ferns=0;
    const limit=Math.min(slots,Math.ceil(Q.props*(lush?24:13)));
    const radius=[54,74,92][Q.tier];
    for(let i=u-half;i<=u+half;i++) for(let j=v-half;j<=v+half;j++){
      const r=new RNG(hashInts(env.planet.seed,i,j,3721));
      for(let k=0;k<limit;k++) {
        const x=(i+r.next())*20,z=(j+r.next())*20;
        const s=r.range(.43,1.42),a=r.next()*6.28;
        if ((x-u*20-10)**2+(z-v*20-10)**2>radius*radius ||
            Math.abs(x)>448||Math.abs(z)>448 || Math.hypot(x-pad.x,z-pad.z)<17 ||
            env.sites.some(t=>Math.hypot(t.x-x,t.z-z)<(t.kind==='ruins'?21:t.r)) ||
            env.base && Math.hypot(x-env.base.x,z-env.base.z)<10 ||
            nearTrail(env.trails,x,z,1.6)) continue;
        const h=env.height(x,z);
        if(biome.water && h<env.waterY+.04) continue;
        const noise=surface.noise.n2(x*.053,z*.053);
        if (noise>(lush?-.31:-.12) && surface.slope(x,z)<.64) {
          const scale=s*(.82+Math.min(.87,noise))*(lush?1.61:1.12);
          o.position.set(x,h-.059,z);o.scale.setScalar(scale);
          o.rotation.set(.08,a,.11);o.updateMatrix();
          if (low && (noise<.17 || k%3===0)) low.setMatrixAt(ferns++,o.matrix);
          else {
            plants.setMatrixAt(count,o.matrix);
            plants.setColorAt(count++,tint.setRGB(.62+s*.43,.73+s*.33,1.26-s*.28));
          }
        }
        for (let t=0;t<2;t++) {
          const size=s*(t ? .095:.27),xx=x+Math.cos(a+t)*s,zz=z+Math.sin(a+t)*s;
          o.position.set(xx,env.height(xx,zz),zz);
          o.rotation.set(.08,a+t,.15);
          o.scale.set(size*1.46,size*.62,size);o.updateMatrix();
          gravel.setMatrixAt(stones,o.matrix);
          gravel.setColorAt(stones++,tint.setScalar(.44+s*.47));
        }
      }
    }
    plants.count=count;gravel.count=stones;
    if(low) low.count=ferns;
    for (const m of batches) {
      m.instanceMatrix.needsUpdate=true;
      if (m.instanceColor) m.instanceColor.needsUpdate=true;
    }
  }
  update(pad);
  return update;
}
