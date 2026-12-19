// Compare the same undetected patrols at several points on their circuits.
import assert from 'node:assert/strict';
import {HULL_CLASSES} from '../src/data.js';
import {genShipDef,genUniverse} from '../src/gen/universe.js';
import {RNG} from '../src/rng.js';
import {planDeck} from '../src/deck.js';
import {populateDeck} from '../src/interior.js';
import {nextStep} from '../src/squad-path.js';
import {formSquads,updateSquads} from '../src/squads.js';
import {placeDevices,updateDevices,decoyStatus} from '../src/sabotage.js';
import {openLine} from '../src/crew-path.js';
import {Scene,Vector3} from 'three';

const U=genUniverse('STARWARD');
for (const {id} of HULL_CLASSES) {
  for (let i=0;i<100;i++) {
    const name=id+' deck-'+i;
    const def=genShipDef(U,new RNG('deck-'+i),{cls:id,faction:1,level:4});
    const deck=planDeck(def);
    const env={ship:{def},deck,actors:[],crates:[],height:()=>0,blocksShot:deck.blocksShot,collide:deck.collide};
    populateDeck(env,U);
    const m={actors:env.actors,env,me:{pos:new Vector3(deck.air.x,0,0),alive:false},time:0,
      scene:new Scene(),game:{audio:{tone(){}}}};
    for (const a of m.actors)
      Object.assign(a,{alive:true,radius:.55,height:2.3,home:a.pos.clone(),lance:!!a.captain});
    formSquads(m);
    placeDevices(m);
    const d=m.devices.find(d=>d.kind==='decoy');
    assert(d && m.devices.some(d=>d.kind==='relay'),name);
    assert(openLine(env,{x:d.pos.x,z:0},d.pos,.6),name+' inaccessible');
    assert(Math.abs(d.pos.z)>1.4,name+' in aisle');
    const first=m.squads[0];
    function sound() {
      // Trigger the actual device. Restore scan deadlines after each probe
      // so that earlier samples don't redirect guards or alter patrol timing.
      const next=m.squads.map(s=>s.nextScan);
      d.fireAt=m.time||-1;
      updateDevices(m);
      const guard=first.heard?.listener;
      assert(guard && !guard.stationary && !guard.lance,name+' silent at '+m.time);
      if (m.time<10) m.squads.forEach((s,j)=>{s.nextScan=next[j];s.heard=null});
    }
    sound();
    for (let k=0;k<=200;k++) {
      m.time=k*.05;
      updateSquads(m);
      for (const a of m.actors) {
        const target=nextStep(a);
        if (!target || a.stationary) continue;
        const delta=target.clone().sub(a.pos);
        a.pos.addScaledVector(delta.normalize(),.05*4.5*.48);
        env.collide(a.pos,a.radius);
      }
      if (k===100 || k===140 || k===200) sound();
    }
    updateSquads(m);
    assert.equal(decoyStatus(m),'Patrol investigating',name);
    assert.equal(first.members.filter(a=>a.order==='Investigate').length,1,name);
    assert(first.last.equals(d.pos) && !first.seen && !first.call,name);
  }
  console.log('PASS',id,'100 accessible speakers, mobile listeners at 0, 5, 7 and 10s');
}
