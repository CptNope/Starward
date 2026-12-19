import * as T from 'three';
import { weathered } from './strata.js';
import { RNG } from './rng.js';
import { litMat } from './models.js';

// Bedrock, exposed face, mineral seam and weathered cap.
const stone={
  desert:[0x70392e,0xc76539,0xf1a264,0xe9975b],
  ice:[0x26476e,0x497a9c,0x92dbf5,0xe3fbff],
  jungle:[0x2e3433,0x526657,0x8e935f,0x65963a],
  volcanic:[0x1e1a26,0x403440,0xb74829,0x624441],
  toxic:[0x292938,0x525235,0xb8b93f,0x898f37],
  barren:[0x272535,0x655457,0xbf693d,0x97817a],
  ocean:[0x465054,0x938679,0xc8b48d,0xeee1c7],
  crystal:[0x302448,0x604493,0x90bafb,0xb184d7],
};

// The bottom course extends below grade to keep the roots on sloping terrain.
// Cross sections share fault lines, with independent offsets at each break.
export function outcrop(id,variant=0) {
  const r=new RNG('outcrop/'+id+'/'+variant);
  const palette=stone[id].map(c=>new T.Color(c));
  const positions=[],colors=[];
  const columns=id==='volcanic'||id==='crystal';
  const slab=id==='desert'||id==='ocean';
  const lean=r.range(-.19,.19);
  function rock(x,z,width,depth,height,n,main) {
    const phase=r.next()*Math.PI;
    const ring=Array.from({length:n},(_,i)=>{
      const a=phase+(i+r.range(-.11,.11))*2*Math.PI/n;
      const scale=r.range(.83,1.13);
      return [Math.cos(a)*scale,Math.sin(a)*scale,r.range(-.08,.08)];
    });
    const courses=columns
      ? [[-.92,1.19,0],[.58,1,1],[.61,.96,2],[.93,.94,1],[1,.71,3]]
      : slab
      ? [[-.92,1.1,0],[.36,1.09,1],[.47,.92,0],[.51,.96,2],[.69,.88,1],[.73,1.03,0],[.93,1,1],[1,.78,3]]
      : [[-.87,1.13,0],[.52,1,1],[.58,.95,2],[.84,.81,1],[1,.47,3]];
    const slope=r.range(-.18,.18), skew=r.range(-.08,.13);
    function face(a,b,c,col) {
      positions.push(...a,...b,...c);
      const tint=palette[col].clone().multiplyScalar(r.range(.78,1.15));
      for(const v of [a,b,c]) {
        const light=v[1]<.24 ? .53 : .99;
        colors.push(tint.r*light,tint.g*light,tint.b*light);
      }
    }
    let last;
    for(const [h,w,tint] of courses) {
      const row=ring.map(([u,v,noise])=>[
        x+width*(u*w+lean*h),.31+height*(h+slope*u+noise+skew*v),
        z+depth*(v*w+skew*h)
      ]);
      if(last) for(let j=0;j<n;j++){
        const k=(j+1)%n;
        face(last[j],row[j],row[k],tint);
        face(last[j],row[k],last[k],tint);
      }
      last=row;
    }
    for(let i=1;i<n-1;i++) face(last[0],last[i+1],last[i],main?3:1);
  }
  // A split, a shelf and a broken stack share the original collision radius.
  if (columns) {
    rock(0,0,.54,.58,variant===2?1.94:1.54,6,true);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      rock(.55*Math.sin(a),.55*Math.cos(a),.37,.36,r.range(.39,1.34),6,i%2);
    }
  } else {
    rock(-.18,0,.72,.86,[1.17,.78,1.42][variant],slab?9:7,true);
    rock(.54,.12,.42,.61,r.range(.48,.99),6,true);
    rock(.06,-.57,.66,.41,r.range(.35,.61),6,false);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return new T.Mesh(g,weathered(litMat({vertexColors:true,roughness:.92,metalness:.035})));
}
