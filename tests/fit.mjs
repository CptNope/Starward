import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { localModels } from './local-models.mjs';
import { loadHeroes } from '../src/heroes.js';
import { buildCharacter, animateCharacter, disposeTree } from '../src/models.js';
import { genUniverse } from '../src/gen/universe.js';
import { applyPreset } from '../src/quality.js';
import { syncPersonal } from '../src/loadout.js';
import { handling } from '../src/combat.js';
import { PERSONAL_WEAPONS, PERSONAL_GEAR } from '../src/data.js';

const {base,manifest}=await localModels('characters');
await loadHeroes(base);
const U=genUniverse('STARWARD');
const span={Compact:.105,Rifle:.232,Heavy:.28};
for(const tier of [1,0]) {
  applyPreset(tier);
  let maxGap=0,maxError=0,count=0;
  for (const [i,name] of Object.keys(manifest.characters).entries()) {
    const role=name==='ranger'?'scientist':name;
    const species=U.species[name==='ranger'?1:tier?0:i%U.species.length];
    const actor=buildCharacter(species,7,0x778899,{role,companion:true,jointed:true,fieldHead:true,playerGear:true});
    const u=actor.userData, scale=u.height/2.3;
    if (tier) assert.equal(u.hero,'character-'+name+'.glb');
    else assert(!u.motion);
    const viewGun=new Group(),viewTip=viewGun.userData.muzzle=new Group(),tip=u.muzzle;
    viewGun.add(viewTip);
    const player={pequip:{suit:{base:PERSONAL_GEAR.suit.base[i%4],tier:1}}};
    const mode={game:{player,U},pmesh:actor,ps:{weapons:[]},wIdx:0,viewGun};
    actor.rotation.y=1.33;
    actor.position.set(-7,3,11);
    for(const data of PERSONAL_WEAPONS){
      const weapon={base:data.base,tier:2,weapon:data};
      mode.ps.weapons[0]=weapon;
      syncPersonal(mode);
      const [hand,view]=mode.worn;
      const boots=actor.getObjectsByProperty('name','armor-Boot');
      const state={weapon,aim:1,crouch:1,speed:2.25*scale};
      for(let k=0;k<85;k++){
        const pitch=.5*Math.sin(k/11);
        animateCharacter(actor,1/60,{...state,pitch,kick:k===50?1:0});
        if (k<32) continue;
        actor.updateMatrixWorld();
        const sole=Math.min(...boots.map(b=>new Box3().setFromObject(b,true).min.y));
        maxGap=Math.max(maxGap,Math.abs(sole-actor.position.y)/scale);
        const left=u.handR.worldToLocal(u.handL.getWorldPosition(new Vector3()));
        if (!tier) left.divideScalar(scale);
        const expected=new Vector3(-.078,-span[handling(weapon)],.015);
        maxError=Math.max(maxError,left.distanceTo(expected));
        if(k===50){
          for(const [mount,socket] of [[hand,tip],[view,viewTip]]){
            const end=mount.localToWorld(new Vector3(0,0,mount.userData.tip));
            assert(end.distanceTo(socket.getWorldPosition(new Vector3()))<1e-6);
          }
        }
      }
      const before=u.handR.worldToLocal(u.handL.getWorldPosition(new Vector3()));
      animateCharacter(actor,1/60,{...state,reload:.43});
      const after=u.handR.worldToLocal(u.handL.getWorldPosition(new Vector3()));
      assert(before.distanceTo(after)>.12,'reload release '+name);
      count++;
    }
    disposeTree(actor);disposeTree(viewGun);
  }
  console.log({tier,count,maxGap,maxError});
  assert(maxGap<.055,'ground contact');
  assert(maxError<.025,'wrist contact');
}
console.log('PASS crouch gait, grip, reload and both muzzle sockets');
