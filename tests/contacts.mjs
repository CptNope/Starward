import assert from 'node:assert/strict';
import * as THREE from 'three';
import { localModels } from './local-models.mjs';
import { loadHeroes } from '../src/heroes.js';
import { buildCharacter, animateCharacter } from '../src/models.js';
import { genUniverse } from '../src/gen/universe.js';
import { startFall, fallPose, resetFall } from '../src/falls.js';
import { edgeAt, support, climbPosition, climbDuration } from '../src/climb.js';
import { applyPreset } from '../src/quality.js';

const {manifest,base}=await localModels('characters');
const U=genUniverse('STARWARD');
await loadHeroes(base);
const V=THREE.Vector3;
const near=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const slope=(x,z)=>.29*x-.21*z;
const env={type:'ground',height:slope};
const box={minX:-1.6,maxX:1.6,minZ:-3.2,maxZ:0,top:1.35};
const field={ledges:[box],blocksShot:()=>false};
const start=new V(0,0,.55);
assert.ok(!edgeAt(field,start,Math.PI));
assert.ok(!edgeAt(field,new V(1.5,0,.55),0));
assert.ok(!edgeAt({...field,blocksShot:p=>p.y>2},start,0));
assert.ok(!support(field,new V(0,0,-1)));
for (const [x,z,yaw] of [[0,.55,0],[0,-3.75,Math.PI],[2.15,-1.6,Math.PI/2],[-2.15,-1.6,-Math.PI/2]]) {
  const c=edgeAt(field,new V(x,0,z),yaw);
  assert.equal(support(field,c.end),box);
  near(c.L.distanceTo(c.R),.66);
}
for (const role of [...Object.keys(manifest.characters),'low']) {
  if (role==='low') applyPreset(0);
  const ch=buildCharacter(U.species[role==='ranger'?1:0],7,0x778899,
    {role:role==='ranger'?'scientist':role==='low'?'captain':role,companion:true,jointed:true});
  const u=ch.userData, scale=u.height/2.3;
  if (role!=='low') {
    const clip=u.motion.traversal.Mantle;
    assert.ok(clip.validate());
    near(clip.duration,climbDuration);
    assert.equal(clip.tracks.length,16);
  }
  for (const yaw of [0,1.38,Math.PI,-2.31]) {
    ch.rotation.y=yaw;
    for(let i=0;i<16;i++) animateCharacter(ch,1/30,{terrain:slope});
    if (u.motion) for(const b of [u.bootL,u.bootR]) {
      const ankle=b.getWorldPosition(new V());
      near(ankle.y-slope(ankle.x,ankle.z),.14*scale,.006);
      const n=new V(0,1,0).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()));
      near(n.dot(new V(-.29,1,.21).normalize()),1);
    }
    const f=startFall(ch,'Down',env);
    for(let i=0;i<40;i++)fallPose(f,.04);
    const normal=new V(0,1,0).applyQuaternion(ch.quaternion);
    near(normal.dot(new V(-.29,1,.21).normalize()),1);
    resetFall(f);
    near(ch.rotation.x,0); near(ch.rotation.z,0); near(ch.rotation.y,yaw);
  }
  ch.rotation.y=0;
  const c=edgeAt(field,start,0);
  let gap=0;
  for (let i=0;i<=36;i++) {
    climbPosition(ch.position,c,i/36);
    animateCharacter(ch,1/30,{climb:c});
    if (role==='captain') {
      // Check the skinned silhouette, including the coat and boot tips.
      ch.updateMatrixWorld(true);
      const mesh=ch.getObjectByProperty('isSkinnedMesh',true), p=new V();
      for (let j=0;j<mesh.geometry.attributes.position.count;j++) {
        mesh.getVertexPosition(j,p).applyMatrix4(mesh.matrixWorld);
        assert.ok(p.y>-.035 && (p.z>-.035 || p.y>box.top-.035),'clipped frame '+i);
      }
    }
    if (i>=7 && i<=15) for(const side of ['L','R']) {
      const hand=u['hand'+side].getWorldPosition(new V());
      gap=Math.max(gap,hand.distanceTo(c[side]));
    }
  }
  assert.equal(support(field,ch.position),box);
  near(ch.position.distanceTo(c.end),0);
  assert.ok(gap<.004,role+" grip gap "+gap);
}
console.log('PASS terrain contacts, four ledge faces, wrist anchors, mantle clearance, slope falls and Low');
