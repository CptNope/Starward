import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { makeSites } from '../src/surface.js';
import { makeGroundEnv } from '../src/ground.js';
import { offers, acceptLocal, activeHere, stepLocal, turnIn, objective } from '../src/settlements.js';

let ports = 0;
const districts = new Set();
for (let i=0; i<96; i++) {
  const U = genUniverse('ports-'+i), sys = getSystem(U,U.startSystem), planet = sys.planets[0];
  const sponsor = U.factions.find(f => f.ideology === 'mercantile');
  const sites = makeSites(U,sys,planet);
  assert.ok(sites.some(s => s.faction === sponsor.id));
  if (i >= 24) continue;
  const env = makeGroundEnv({U,player:{}},sys,planet);
  for (const town of env.towns) {
    ports++; districts.add(town.district.name);
    assert.equal(town.samples.length,2);
    const fac = U.factions[town.faction], args = [sys,planet,fac];
    const p = {time:599,missions:[],cargo:{}};
    const jobs = offers(p,town,...args);
    assert.equal(jobs.length,3);
    for (const m of jobs) {
      assert.ok(acceptLocal(p,town,m.id,...args));
      assert.ok(!acceptLocal(p,town,m.id,...args));
      assert.equal(turnIn(p,town,m.id),null);
    }
    assert.equal(offers(p,town,...args).length,0);
    const saved = JSON.parse(JSON.stringify(p));
    saved.time=601;
    assert.equal(offers(saved,town,...args).length,0);
    const [supply,power,survey] = activeHere(saved,town);
    const key = town.district.trade, needed=objective(saved,supply,town).need;
    saved.cargo[key]=needed-1;
    assert.equal(turnIn(saved,town,supply.id),null);
    assert.equal(saved.cargo[key],needed-1);
    saved.cargo[key]=needed+1;
    assert.equal(turnIn(saved,town,supply.id),supply);
    assert.equal(saved.cargo[key],1);
    assert.equal(turnIn(saved,town,supply.id),null);
    for (const m of [power,survey]) {
      assert.ok(!stepLocal(saved,town,m.id,1,m.steps[1]));
      for (const [index,pt] of m.steps.entries()) {
        assert.ok(!stepLocal(saved,town,m.id,index,town.board));
        assert.ok(!stepLocal(saved,{...town,id:'elsewhere'},m.id,index,pt));
        assert.ok(stepLocal(saved,town,m.id,index,pt));
        assert.ok(!stepLocal(saved,town,m.id,index,pt));
      }
      assert.equal(turnIn(saved,town,m.id),m);
      assert.equal(turnIn(saved,town,m.id),null);
    }
    saved.missions=[];
    assert.equal(offers(saved,town,...args).length,0);
    saved.time=1200;
    const fresh=offers(saved,town,...args);
    assert.equal(fresh.length,3);
    assert.ok(!acceptLocal(saved,town,jobs[0].id,...args));
    saved.missions=Array(5).fill({});
    assert.ok(!acceptLocal(saved,town,fresh[0].id,...args));
  }
}
assert.equal(districts.size,3);
console.log('PASS 96 starter systems,',ports,'settlements, all districts, job gates, handoffs, saves and shift rollover');
