import * as THREE from 'three';
import { loadHeroes } from '../../../src/heroes.js';
import { crewView } from '../../../src/crew-view.js';
import { cuts, marks, identity } from '../../../src/head-sculpt.js';
import { materials } from '../../../src/suit-material.js';
import { helmets } from '../../../src/headgear.js';
import { Comms } from '../../../src/comms.js';
import { lines } from '../../../src/voice-cues.js';
import { genUniverse } from '../../../src/gen/universe.js';

const cast=[
  ['Tala Venn','scientist',1,'curious',7214,{Discovery:'scientist',Question:'curious1',Trust:'trust'}],
  ['Iona Vale','pilot',0,'cheerful',1844,{Home:'pilot',Greeting:'cheerful0',Exhaustion:'low'}],
  ['Rook','captain',4,'gruff',8772,{Standoff:'fight',Surrender:'giveIn',Warning:'rumor5'}],
  ['Ren Tao','engineer',0,'loyal',6218,{Workshop:'engineer',Gratitude:'checkIn',Injury:'injured'}],
  ['Kess','merchant',3,'sarcastic',6272,{Trading:'tipMerchant',Gossip:'rumor4',Greeting:'sarcastic0'}]
];
const $=id=>document.getElementById(id);
const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true});
renderer.toneMapping=THREE.ACESFilmicToneMapping;
function resize() {
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight);
}
resize();
window.addEventListener('resize',resize);
const g={renderer,U:genUniverse('STARWARD'),mode:{},settings:{alienVol:.6},audio:{vol:1},ui:{modal:'dialog'}};
const comms=new Comms(g);
let npc,back=false,full=true;
function inspect() {
  const item=$('helmet').value;
  const suit=item?{base:item,tier:4}:null;
  const gear=suit?{suit,shieldgen:{tier:3},implant:{tier:2}}:{};
  const look={badge:$('badge').value,finish:$('finish').value};
  $('visor').disabled=!suit;
  $('zoom').textContent=full?'Close-up':'Full body';
  g.ui.crewView.inspect($('visor').checked?suit:null,back ? Math.PI+.28 : .235,
    {full,gear,look,hp:Number($('health').value)});
  $('turn').textContent=back?'Face front':'Turn around';
}
function dress() {
  comms.stop();
  g.ui.crewView?.dispose();
  npc.look={cut:$('cut').value,mark:$('mark').value};
  g.ui.crewView=crewView(g,npc,npc.role==='captain');
  inspect();
}
function select() {
  const [name,role,species,trait,seed,choices]=cast[+$('speaker').value];
  npc={name,role,species,traits:[trait],seed};
  $('line').replaceChildren();
  for (const [label,key] of Object.entries(choices)) $('line').add(new Option(label,key));
  $('name').textContent=name;
  $('detail').textContent=[g.U.species[species].name,role,trait].join('  ·  ');
  const id=identity(g.U.species[species],seed);
  $('cut').value=id.cut;
  $('cut').hidden=!id.human;
  $('mark').value=id.mark;
  dress();
  document.querySelector('blockquote').textContent='“'+lines[$('line').value].text+'”';
}
async function play() {
  const ctx=g.audio.ctx ??= new AudioContext();
  g.audio.master=ctx.destination;
  await ctx.resume();
  const key=$('line').value;
  document.querySelector('blockquote').textContent='“'+lines[key].text+'”';
  g.settings.voiceVol=$('mute').checked?0:1;
  comms.stop();
  comms.dialog(npc,key);
  $('play').textContent='Replay';
}

async function boot() {
  const {characters,assets}=window.bank;
  const fetchFile=window.fetch.bind(window);
  window.fetch=async input=>{
    const url=input.url || input;
    if (url.startsWith('blob:')) return fetchFile(input);
    const file=url.split('/').pop();
    if (file==='manifest.json') return new Response(JSON.stringify({characters}));
    if (!assets[file]) return new Response(null,{status:404});
    return new Response(Uint8Array.from(atob(assets[file]),s=>s.charCodeAt(0)));
  };
  await loadHeroes();
  cast.forEach(([name],i)=>$('speaker').add(new Option(name,''+i)));
  for (const key of cuts) $('cut').add(new Option('Hair · '+key,key));
  for (const key of [...marks,'none']) $('mark').add(new Option('Markings · '+key,key));
  $('cut').onchange=$('mark').onchange=()=>{
    $('visor').checked=false;
    full=false;
    back=false;
    dress();
  };
  for (const key of helmets) $('helmet').add(new Option(key,key));
  for (const key of materials) $('finish').add(new Option(key,key));
  for (const f of g.U.factions) $('badge').add(new Option(f.name,String(f.id)));
  $('helmet').value='Flight Suit';
  $('badge').value='3';
  for (const name of ['helmet','badge','health','finish','visor']) $(name).onchange=inspect;
  $('zoom').onclick=()=>{full=!full;inspect();};
  $('turn').onclick=()=>{back=!back;inspect();};
  select();
  $('play').disabled=false;
  $('play').onclick=$('line').onchange=$('mute').onchange=play;
  $('speaker').onchange=()=>{select();play();};
  $('next').onclick=()=>{
    $('speaker').selectedIndex=($('speaker').selectedIndex+1)%cast.length;
    select();
    play();
  };
  document.addEventListener('visibilitychange',()=>{if (document.hidden) comms.stop();});
  const timer=new THREE.Clock();
  renderer.setAnimationLoop(()=>g.ui.crewView.draw(Math.min(timer.getDelta(),.1)));
}
boot();
