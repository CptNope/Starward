import assert from 'node:assert/strict';
import { lines } from '../src/voice-cues.js';
import { mouths } from '../src/mouth-cues.js';
import { lipPose, stresses, accentAt, performance } from '../src/expression.js';
import { crewView } from '../src/crew-view.js';
import { genUniverse } from '../src/gen/universe.js';
import { voiceFor } from '../src/voice-style.js';

let count=0;
for (const [key,line] of Object.entries(lines)) {
  if (line.computer || line.a[0].startsWith('chatter-')) {
    assert.ok(!mouths[key]);
    continue;
  }
  for (const voice of 'abcd') {
    const track=mouths[key][voice];
    assert.match(track,/^[nmfsaeuoAEUO-]+$/);
    assert.ok(Math.abs(track.length/40-line[voice][2])<=.026,key+' '+voice);
    assert.ok(/[AEUOaeuo]/.test(track),key);
    assert.equal(lipPose(track,-.01)[0],0);
    assert.equal(lipPose(track,track.length/40)[0],0);
    count++;
  }
}
assert.equal(count,264);
const closed=lipPose('aammaa',.05);
assert.equal(closed[0],0);
assert.ok(lipPose('uuuu',.025)[1]<lipPose('eeee',.025)[1]);
assert.equal(lipPose('aa------aa',.1)[0],0);
const beats=stresses('AAAAnnEEEEnnnn'+'n'.repeat(17)+'UU');
assert.equal(beats.length,2);
assert.equal(accentAt(beats,beats[1]),1);
assert.equal(accentAt(beats,beats[1]+.5),0);
const c={species:0,traits:['cheerful'],role:'pilot',seed:48};
assert.ok(performance(c,'fight').smile<0 && performance(c,'checkIn').smile>0);
assert.ok(performance(c,'low').eyes<performance(c,'giveIn').eyes);

globalThis.innerWidth=1024;
globalThis.innerHeight=700;
globalThis.matchMedia=()=>({matches:false});
const game={U:genUniverse('STARWARD'),renderer:{render(scene,camera){
  scene.updateMatrixWorld(true);
  scene.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
}}};
const view=crewView(game,c), clock={currentTime:11};
const track=mouths.pilot[voiceFor(c)];
view.reply('pilot',true);
view.draw(.04);
assert.equal(view.action,'Listen');
view.sync('pilot',clock,11.28,track.length/40,.95);
view.draw(.04);
assert.equal(view.pose[0],0);
clock.currentTime=11.28+.41/.95;
view.draw(.06);
assert.equal(view.action,'Talk');
const pose=lipPose(track,.41);
view.pose.forEach((value,i)=>assert.ok(Math.abs(value-pose[i])<1e-8));
view.draw(.1);
view.pose.forEach((value,i)=>assert.ok(Math.abs(value-pose[i])<1e-8));
view.reply('fight',true);
view.sync('pilot',clock,0,10,1);
view.draw(.04);
assert.equal(view.action,'Listen');
view.reply('checkIn',false,'rumor0');
view.draw(.14);
assert.equal(view.action,'Talk');
view.draw(3.8);
assert.equal(view.action,'Listen');
view.draw(.31);
assert.equal(view.action,'Talk');
view.listen();
view.draw(.02);
assert.equal(view.pose[0],0);
view.dispose();
globalThis.innerWidth=390;
globalThis.innerHeight=844;
for (const head of ['long','crest','flat','dome','round']) for (let eyes=1;eyes<=4;eyes++) {
  Object.assign(game.U.species[1],{head,eyes,horns:eyes%3});
  const v=crewView(game,{...c,species:1});
  v.reply('soldier',false);
  v.draw(.31);
  v.draw(.08);
  v.dispose();
}
console.log('PASS',count,'tracks, closures, stress, audio clock, interruptions, silent pairs and 20 alien faces');
