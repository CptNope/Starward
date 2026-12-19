import * as THREE from 'three';
import { Human, Alien, half, rows } from './heads-data.js';
import { RNG } from './rng.js';

const {smoothstep,lerp}=THREE.MathUtils;
const tones=[0x8b503b,0xba7353,0xd79770,0xe2a681,0x965b46,0xc8815f];
const shades=[0x201a23,0x723b2c,0x171829,0x87452d,0x293243,0xb57942,0x474257,0x312535];
export const cuts=['sweep','crop','braid','bob','curls'];
export const marks=['freckles','slash','chevrons','stars','stripes'];

export function identity(sp,seed,look) {
  const r=new RNG(seed), human=sp.id===0;
  const skin=human ? new THREE.Color(r.pick(tones)) :
    new THREE.Color().setHSL(sp.skin[0],sp.skin[1],sp.skin[2]*r.range(.85,1.1));
  const hair=r.pick(shades), cut=r.pick(cuts), mark=r.pick(marks);
  return {human,skin,hair,cut:cuts.includes(look?.cut)?look.cut:cut,
    mark:marks.includes(look?.mark) || look?.mark==='none' ? look.mark : mark,
    side:r.sign(),jaw:r.range(.92,1.09),arch:r.range(.88,1.14),
    iris:human?r.pick([0x397b78,0x975239,0x607f50,0x5376b4]):new THREE.Color().setHSL((sp.skin[0]+.45)%1,.86,.66)};
}

// Mirror the Blender sculpt. Keep the bind surface for the jaw and for
// mounting cheek paint, nostrils and brows on different face shapes.
export function sculpt(sp,id,coarse=false) {
  const {human,skin,jaw}=id;
  const data=(human?Human:Alien).points;
  const step=coarse?2:1, columns=half*2/step;
  const points=[], colors=[], faces=[], moving=[];
  for (let j=0;j<rows;j+=step) for (let i=0;i<half*2;i+=step) {
    const k=3*(j*(half+1)+Math.min(i,2*half-i));
    let x=data[k]/1000,y=data[k+1]/1000,z=data[k+2]/1000;
    x*=(i>half?-1:1)*(1+(jaw-1)*(1-smoothstep(y,-.85,-.17)));
    if (sp.head==='dome') {
      const size=1+.21*smoothstep(y,.29,1.15);
      x*=size; y*=size; z*=size;
    }
    const n=points.length/3;
    if (y<-.42) moving.push([n,y,.165*(1-smoothstep(y,-.95,-.42))]);
    const side=Math.abs(x);
    const cheek=Math.exp(-(((side-.51)/.245)**2+((y+.2)/.215)**2));
    const under=Math.exp(-(((side-.37)/.23)**2+((y-.043)/.166)**2));
    const c=skin.clone().lerp(new THREE.Color(human?0xaa3828:sp.color2),cheek*(human ? .34 : .26));
    c.multiplyScalar(.73+.27*smoothstep(y,-1,-.44)-.27*under);
    if (!human) c.lerp(new THREE.Color(sp.color2),.39*smoothstep(y,.46,1.35));
    colors.push(...c.toArray());
    points.push(x,y,z);
    if (j+step<rows) {
      const b=(i+step===half*2)?n-columns+1:n+1;
      faces.push(n,n+columns,b,b,n+columns,b+columns);
    }
  }
  const geo=new THREE.BufferGeometry();
  const pos=new THREE.Float32BufferAttribute(points,3);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const depth=(x,y)=>{
    x=Math.abs(x);
    function sample(k) {
      let a=k;
      while (a<k+columns/4-1 && points[(a+1)*3]<x) a++;
      const t=THREE.MathUtils.clamp((x-points[a*3])/(points[a*3+3]-points[3*a] || 1),0,1);
      return lerp(points[3*a+2],points[3*a+5],t);
    }
    let k=0;
    while ((k+2*columns)*3<points.length && points[3*(k+columns)+1]<y) k+=columns;
    return lerp(sample(k),sample(k+columns),(y-points[k*3+1])/(points[(k+columns)*3+1]-points[k*3+1]));
  };
  return {geo,depth,open(amount){
    for (const [i,y,delta] of moving) pos.setY(i,y-amount*delta);
    pos.needsUpdate=true;
  }};
}
