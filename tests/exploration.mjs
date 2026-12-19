import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { RNG } from '../src/rng.js';
import { personalStats } from '../src/player.js';
import { recordCache, restoreCache, recordMining, mineralState, discovery, recoverySeconds } from '../src/exploration.js';
import { collectCache } from '../src/caches.js';

const env={sys:{id:4},planet:{id:1},type:'ground',level:3};
const pos=new Vector3(23.4,1.2,-2.3);
let p={time:100};
assert(!mineralState(p,env,pos));
assert(discovery(p,env.sys,env.planet));
assert(!discovery(p,env.sys,env.planet));
const d={pos,commodity:'crystal',remaining:3};
recordMining(p,env,d,6);
p.time+=2*recoverySeconds;
assert.deepEqual(mineralState(p,env,pos),{remaining:3,total:6});
d.remaining=0;
recordMining(p,env,d,3);
p.time+=recoverySeconds-1;
assert.equal(mineralState(p,env,pos).remaining,0);
p.time++;
assert(!mineralState(p,env,pos));
recordMining(p,env,{pos,commodity:'relic',remaining:0},1);
p.time+=recoverySeconds*2;
assert.equal(mineralState(p,env,pos).remaining,0);
assert(!mineralState(p,{...env,planet:{id:2}},pos));

const rewards=[],inventory=[];
const game={player:p,ui:{toast(){}},giveItem(item){if(inventory.length>=this.limit)return false;inventory.push(item);return true;},
  addCargo(){return this.room?1:0},addXP:n=>rewards.push(n),addCredits:n=>rewards.push(n),limit:1,room:false};
const mode={env,game,rng:new RNG(123),ps:{hack:0,luck:0}};
const chest={pos,relic:true,credits:60,locked:3};
assert(!collectCache(mode,chest));
recordCache(p,env,chest);
assert(!p.explored['4/1'].caches);
mode.ps.hack=3;
assert(collectCache(mode,chest));
assert(chest.items.length===1 && chest.relicPending);
const pending=chest.items[0].id;
recordCache(p,env,chest);
p=JSON.parse(JSON.stringify(p));
const restored={pos:pos.clone().setY(77),relic:true,locked:3};
restoreCache(p,env,restored);
assert(restored.opened && restored.items[0].id===pending);
const roll=mode.rng.s;
game.limit=10;
assert(!collectCache(mode,restored));
recordCache(p,env,restored);
assert(!restored.empty && restored.relicPending);
game.room=true;
const last={pos};
restoreCache(p,env,last);
collectCache(mode,last);
recordCache(p,env,last);
const empty={pos};
restoreCache(p,env,empty);
assert(empty.empty);
assert(!collectCache(mode,empty));
assert.deepEqual(rewards,[60,45,70]);
assert.equal(inventory.length,2);
assert.equal(mode.rng.s,roll);

function rollShip(seed,hacking,peaceful=false,locked=0) {
  const ps=personalStats({skills:{hacking},pequip:{},crew:[]});
  const contents=[];
  const g={...game,giveItem(it){contents.push([it.name,it.tier,it.value]);return true;}};
  collectCache({game:g,rng:new RNG(seed),env:{type:'interior',level:4,peaceful},ps},{locked});
  return contents;
}
let base=0,one=0,five=0;
for (let seed=1;seed<=1000;seed++) for(const locked of [0,1]) {
  const original=rollShip(seed,5,true,locked),low=rollShip(seed,1,false,locked),high=rollShip(seed,5,false,locked);
  assert.deepEqual(low.slice(0,original.length),original);
  assert(high.length>=low.length);
  assert.deepEqual(high.slice(0,original.length),original);
  base+=original.length;one+=low.length-original.length;five+=high.length-original.length;
}
assert(one/base>.07 && one/base<.13);
assert(five/base>.47 && five/base<.53);
assert.equal(rollShip(42,0,false,1).length,0);
console.log('PASS old records, one-time rewards, partial relic and deposit, recovery and boarding rolls',{base,one,five});
