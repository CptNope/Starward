import * as THREE from 'three';

// Restrict new effects to personal weapons. Use the existing bounded particle
// pool and sample only the segment that survived world collision this frame.
const point=new THREE.Vector3(), axis=new THREE.Vector3();
const white=0xfff0c2, gold=0xff822e, blue=0x5adcff, violet=0x918dff, acid=0x7eff6a;

export function trail(fx,p) {
  if (!p.signature || fx.fxBudget<=0) return;
  const length=p.prev.distanceTo(p.pos);
  if (length<.001) return;
  const n=Math.max(1,Math.ceil(Math.min(13,length*5)*fx.fxBudget));
  const at=t=>point.lerpVectors(p.prev,p.pos,t);
  switch (p.signature) {
    case 'lance':
      for (let i=0;i<n;i++) {
        const t=i/n, spin=p.life*42+t*3;
        at(t);
        fx.flash(point,white,.146,.113,1.6);
        point.y+=Math.sin(spin)*.102;
        point.x+=Math.cos(spin)*.102;
        fx.flash(point,gold,.32,.17,1.16);
      }
      break;
    case 'energy':
      for (let i=0;i<n;i++) fx.flash(at(i/n),blue,.132,.074,1.2);
      break;
    case 'ion':
      for (let i=0;i<n;i++) {
        at(i/n);
        point.y+=Math.sin(i*1.48+p.life*35)*.093;
        point.z+=Math.cos(i*1.72)*.062;
        fx.flash(point,i%3?violet:0xd2e8ff,.179,.106,1.18);
      }
      break;
    case 'plasma':
      for (let i=0;i<n;i+=2) fx.flash(at(i/n),acid,.27+i/n*.32,.19,.77);
      break;
    case 'explosive':
      fx.flash(at(.45),0xff7638,.24,.29,.61,true);
      break;
    case 'kinetic':
      fx.flash(at(.73),white,.104,.058,.85);
  }
}

export function contactFx(fx,p) {
  if (!p.signature || fx.fxBudget<=0) return;
  axis.copy(p.vel).normalize().negate();
  if (p.signature==='lance') {
    fx.flash(p.pos,gold,1.92,.21,1.1,true);
    fx.burst(p.pos,axis,white,12,6.3,13);
  } else if (p.signature==='ion' || p.signature==='plasma') {
    const ion=p.signature==='ion';
    fx.burst(p.pos,axis,ion?violet:acid,ion?9:6,ion?6.5:2.4,ion?0:8);
  } else if (p.signature==='kinetic') {
    fx.burst(p.pos,axis,0xffab56,3,6.8,18);
  }
}
