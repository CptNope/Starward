import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { HULL_CLASSES } from '../src/data.js';
import { planDeck } from '../src/deck.js';
import { formSquads, updateSquads, squadHit, holdFire, squadWarning } from '../src/squads.js';
import { coverPosition, nextStep, safeGround, visible, detour } from '../src/squad-path.js';
import { openLine } from '../src/crew-path.js';

const pos=(x,z)=>new Vector3(x,0,z);
function unit(x,z,seed=1,id='gate') {
  return {team:'h',mesh:{rotation:{y:0}},suspicion:1,kind:'npc',npc:{seed,faction:1},squadId:id,pos:pos(x,z),home:pos(x,z),
    aggro:36,height:2.3,radius:.55,hp:100,hpMax:100,alive:true};
}
function arena() {
  const env={bound:200,height:()=>0,boxes:[],surface:{dry:(x,z)=>x>-45},collide(){},blocksShot:()=>false};
  const m={time:0,game:{audio:{tone(){}}},env,actors:[unit(0,0),unit(-4,0,2),unit(4,0,3),unit(0,6,4)],
    me:{isPlayer:true,team:'p',alive:true,pos:pos(0,-25)}};
  m.actors.push(unit(100,0,5,'other'),{...unit(6,4),kind:'creature',npc:null});
  formSquads(m);
  return m;
}
function tick(m,t) {
  m.time=t;
  updateSquads(m);
}
{
  const m=arena(), [a,b,c,reserve,far,beast]=m.actors;
  assert(!beast.squad);
  assert(!safeGround(m.env,-50,0));
  assert.notEqual(far.squad,a.squad);
  tick(m,0);
  assert.equal(a.target,m.me);
  assert.equal(a.order,'Ambush');
  assert(b.wing.x*c.wing.x<0);
  assert(b.plan.points.length && c.plan.points.length);
  assert(!far.target && !reserve.target);
  assert(holdFire(b,2) && !holdFire(b,2.26));
  assert.match(squadWarning(m),/Ambush/);
  tick(m,3.3);
  assert.equal(a.squad.call.caller,a);
  assert(holdFire(a,m.time));
  assert.match(squadWarning(m),/caller/);
  squadHit(m,a,m.me);
  assert(!a.squad.call);
  tick(m,7);
  assert(!a.squad.call && reserve.reserve);
  assert.equal(m.actors.length,6);
  // Lose sight. Nobody aims at a position updated through the wall.
  const last=a.squad.last.clone();
  m.env.blocksShot=p=>p.z<-8;
  m.me.pos.x=10;
  tick(m,7.3);
  assert.equal(b.target,null);
  assert(b.squad.last.equals(last));
  assert.equal(b.order,'Search');
  tick(m,13.4);
  assert.equal(b.order,'Patrol');
  assert(!b.squad.engaged);
  assert.equal(b.plan,null);
  tick(m,16);
  assert(nextStep(b));
  const repeat=arena();
  repeat.me.pos.z=-52;
  tick(repeat,0);
  assert.deepEqual(repeat.actors[1].patrol,b.patrol);
}
{
  const m=arena(), [a,,,reserve]=m.actors;
  tick(m,0);tick(m,3.4);tick(m,6.4);
  assert(a.squad.radio.used && !a.squad.call);
  assert(!reserve.reserve && reserve.responding && reserve.plan.points.length);
  assert.equal(reserve.order,'Reinforcing');
  assert.equal(m.actors.length,6);
  tick(m,11);
  assert.equal(reserve.target,m.me);
  assert(!a.squad.call);
}
{
  const m=arena(), [a]=m.actors;
  m.env.blocksShot=p=>p.z<-12;
  tick(m,0);
  assert(!a.squad.engaged && !a.target);
  m.env.blocksShot=()=>false;
  tick(m,1);
  m.me.pos.z=-4;
  tick(m,1.3);
  assert(!holdFire(a,m.time));
  assert.match(squadWarning(m),/broken/);
  tick(m,4.5);
  // Reserves close enough to fight on their own don't wait for the radio.
  assert(!m.actors[3].reserve);
}
{
  const m=arena(), [a,b]=m.actors;
  const wall={minX:-2,maxX:2,minZ:-6,maxZ:-4,top:2.2};
  m.env.boxes.push(wall);
  m.env.blocksShot=p=>Math.abs(p.x)<2 && p.z<-4 && p.z>-6 && p.y<wall.top;
  const eye=m.me.pos.clone().setY(1.3);
  const slot=coverPosition(m.env,a,eye);
  assert(slot);
  assert(!visible(m.env,slot.hide.clone().setY(1.3),eye));
  assert(visible(m.env,slot.peek.clone().setY(1.3),eye));
  a.reload=b.reload=1;
  tick(m,0);
  assert(a.cover && b.cover && !a.cover.hide.equals(b.cover.hide));
  assert.equal(a.order,'Cover');
  assert(holdFire(a,3));
  a.reload=0;
  a.pos.copy(a.cover.hide);
  tick(m,1.3);
  tick(m,2);
  assert.equal(a.order,'Peek');
  wall.top=.2;
  assert.equal(coverPosition(m.env,a,eye),null);
}
{
  const m=arena();
  m.env.peaceful=true;
  m.actors=[unit(0,0)];
  formSquads(m);
  assert.equal(m.squads.length,0);
  assert(!m.actors[0].squad);
}

// Walk each leg with the real collision solver. This includes capital ships
// whose two adjacent posts can be more than 40 metres apart.
let paths=0;
for (const {id:cls} of HULL_CLASSES) for (let seed=1;seed<=12;seed++) {
  const deck=planDeck({cls,seed}),env={deck,height:()=>0,collide:deck.collide,blocksShot:deck.blocksShot};
  for (let i=1;i<deck.free.length;i++) {
    const from=deck.free[i].at(-1),goal=deck.free[i-1][0];
    const path=detour(env,env,from,goal,.6);
    assert(path.length,cls+' '+seed+' '+i);
    let p=from;
    for (const q of path) {
      assert(openLine(env,p,q,.6),JSON.stringify({cls,seed,i,p,q}));
      p=q;
    }
    assert.equal(p.x,goal.x);
    assert.equal(p.z,goal.z);
    paths++;
  }
}
console.log('PASS squad sight, patrols, split attack, call, interruption, reserve, search, cover, peek and',paths,'deck routes');
