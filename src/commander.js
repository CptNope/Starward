import * as THREE from 'three';
import { fitKit, placement } from './kit.js';
import { muzzleWorld } from './models.js';
import { fireWeapon, coverEntry } from './projectiles.js';
import { actionSound, spatial } from './field-sound.js';

const up=new THREE.Vector3(0,1,0);
const single=[0], fan=[0,-.158,.158];
const gold=0xffaf42, red=0xff392b;

// A fallback rifle is already fitted to the grip. Replace only the shell.
// Preserve the muzzle, held-item pivot and late-loading skeleton hooks.
export function commandLance(actor,level) {
  const u=actor.userData, socket=u.gun;
  const root=new THREE.Group(), proxy=new THREE.Group();
  for (const child of [...socket.children]) if (child!==u.muzzle) proxy.add(child);
  root.name='Command lance';
  socket.add(root);
  root.add(proxy);
  const fit=placement(0,0,0,1.09,.492,.182,-Math.PI/2);
  fit.premultiply(new THREE.Matrix4().makeTranslation(0,-.325,0)
    .multiply(new THREE.Matrix4().makeRotationX(-Math.PI/2))
    .multiply(new THREE.Matrix4().makeTranslation(0,-.286,0)));
  fitKit(root,'lance',[fit],proxy);
  u.muzzle.position.y=-.88;
  const core=new THREE.Mesh(new THREE.SphereGeometry(.085,14,10),new THREE.MeshBasicMaterial({color:red}));
  core.scale.x=1.19;
  core.position.set(0,-.29,-.043);
  root.add(core);
  const geo=new THREE.CylinderGeometry(1,1,1,6);
  const sight=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({
    color:gold,transparent:true,opacity:.7,depthWrite:false,toneMapped:false
  }),3);
  sight.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sight.name='Lance targeting lanes';
  sight.frustumCulled=false;
  sight.visible=false;
  actor.add(sight);
  const item={kind:'pweapon',base:'Command Lance',weapon:{dtype:'energy',dmg:24*(1+.13*(level-1)),
    rate:1,speed:50,range:48,spread:0,mag:4,reload:2.15,crit:0}};
  return {item,core,sight,point:new THREE.Vector3(),angles:single,phase:'ready',
    end:new THREE.Vector3(),segment:new THREE.Object3D(),inverse:new THREE.Matrix4()};
}

export function cancelCharge(a,interrupted=false) {
  const l=a.lance;
  if (!l) return;
  l.cancelSound?.();
  l.cancelSound=null;
  l.sight.visible=false;
  l.core.material.color.setHex(red);
  l.phase=interrupted?'interrupted':'ready';
  a.aimTgt=null;
  a.windup=0;
  if (interrupted) a.cool=1.2;
}

function displayLanes(a,origin,blocksShot) {
  const {sight,angles,point,phase,core}=a.lance;
  const delta=point.clone().sub(origin);
  const {end,segment,inverse}=a.lance;
  inverse.copy(a.mesh.matrixWorld).invert();
  const radius=phase==='locked' ? .021 : .012;
  angles.forEach((angle,i)=>{
    end.copy(delta).applyAxisAngle(up,angle).add(origin);
    const wall=coverEntry(origin,end,blocksShot,.13);
    if (wall!==Infinity) end.lerpVectors(origin,end,wall);
    segment.position.lerpVectors(origin,end,.5);
    segment.scale.set(radius,origin.distanceTo(end),radius);
    segment.quaternion.setFromUnitVectors(up,end.sub(origin).normalize());
    segment.updateMatrix();
    sight.setMatrixAt(i,segment.matrix.premultiply(inverse));
  });
  sight.count=angles.length;
  sight.instanceMatrix.needsUpdate=true;
  sight.visible=true;
  sight.material.color.setHex(phase==='locked'?red:gold);
  sight.material.opacity=phase==='locked' ? .95 : .58;
  core.material.color.setHex(phase==='locked'?0xfff1ce:gold);
}

// Capture the target before release. Breaking sight, interrupting the wielder
// or changing targets discards the entire charge, including the stored aim.
export function charge(m,a,t,dt) {
  const l=a.lance;
  if (!t || !a.alive || a.reload || (a.cool>0 && !a.aimTgt) ||
      a.blocked || t.pos.distanceTo(a.pos)>=l.item.weapon.range) {
    if (a.aimTgt || !t || a.cool<=0) cancelCharge(a);
    return;
  }
  if (t!==a.aimTgt) {
    cancelCharge(a);
    a.aimTgt=t;
    a.windup=a.windMax=1.46;
    l.phase='charging';
    l.angles=a.hp<=a.hpMax*.5 && a.pos.distanceTo(t.pos)>6 ? fan : single;
    if (t.isPlayer) l.cancelSound=actionSound(m,'lanceCharge',a.pos,.48,68,.85,1.55);
  }
  if (l.angles===fan && a.pos.distanceTo(t.pos)<=6) l.angles=single;
  const origin=muzzleWorld(a.mesh).clone();
  if (l.phase==='charging') l.point.copy(t.isPlayer?m.meProxy.pos:t.center);
  a.windup=Math.max(0,a.windup-dt);
  if (a.windup<=.56 && l.phase==='charging') {
    l.phase='locked';
    if (t.isPlayer) {
      const mix=spatial(m,a.pos,68,1.55);
      if (mix) m.game.audio.voice?.(1260,720,.095,.09*mix.gain,'sine',mix.pan);
    }
  }
  displayLanes(a,origin,m.env.blocksShot);
  if (a.windup>0 || a.stagger>0) return;
  const current=t.isPlayer?m.meProxy.pos:t.center;
  if (coverEntry(origin,current,m.env.blocksShot,.09)<Infinity ||
      coverEntry(origin,l.point,m.env.blocksShot,.09)<Infinity) {
    cancelCharge(a);
    return;
  }
  const axis=l.point.clone().sub(origin).normalize();
  const volley=l.angles.length>1;
  for (const angle of l.angles) {
    fireWeapon(m.proj,l.item,origin,axis.clone().applyAxisAngle(up,angle),a,
      {dmg:volley ? .64 : 1,signature:'lance',silent:angle!==0});
  }
  a.kick=1;
  a.rounds--;
  a.cool=volley?1.63:1.22;
  cancelCharge(a);
  l.phase='recovering';
}
