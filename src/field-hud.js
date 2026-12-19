import { direction } from './feedback.js';

const labels=['N','NE','E','SE','S','SW','W','NW'];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const rad=Math.PI/180;

export function bearing(yaw) {
  return (Math.round(-yaw/rad)%360+360)%360;
}

function compass(canvas,mode) {
  const heading=bearing(mode.yaw), pos=mode.me.pos, home=mode.exit.pos;
  const offset=Math.round(direction(pos,home,mode.yaw)/rad);
  const meters=Math.round(Math.hypot(pos.x-home.x,pos.z-home.z));
  const key=heading+' '+offset+' '+meters;
  if(canvas.dataset.view===key) return;
  canvas.dataset.view=key;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(2,0,0,2,0,0);
  ctx.clearRect(0,0,360,58);
  ctx.textAlign='center';
  ctx.font='bold 12px system-ui';
  for(let i=-75;i<=75;i++){
    const b=(heading+i+360)%360;
    if(b%5)continue;
    const x=180+2.25*i;
    ctx.fillStyle=b===0?'#ffcc72':'#d7f3fc';
    ctx.globalAlpha=clamp((77-Math.abs(i))/17,.2,1);
    if(!(b%45) && Math.abs(i)>14)ctx.fillText(labels[b/45],x,16);
    ctx.fillRect(x,23,1.4,b%15?4:8);
  }
  ctx.globalAlpha=1;
  ctx.fillStyle='#f4fcff';
  ctx.font='bold 15px monospace';
  ctx.fillText(String(heading).padStart(3,'0')+'°',180,17);
  ctx.fillStyle='#74f4df';
  ctx.fillRect(179,21,2,12);
  const x=180+clamp(offset*2.25,-150,150);
  ctx.font='bold 11px system-ui';
  ctx.fillText((offset<-67?'◂ ':'')+'SHIP  '+meters+' m'+(offset>67?' ▸':''),clamp(x,48,312),49);
  ctx.beginPath();ctx.moveTo(x,31);ctx.lineTo(x-4,36);ctx.lineTo(x+4,36);ctx.fill();
}

export function fieldHud(mode,hud) {
  const {env,heldWeapon:w,me,confirm,incoming,time}=mode;
  if(env.home)return;
  const $=id=>document.getElementById(id);
  if(env.type==='ground')compass($('heading'),mode);
  const mag=w?.weapon.mag||1;
  const rounds=w? w._mag??mag : 0;
  const gap=5+Math.min(17,(w?.weapon.spread||0)*125)*(1-.36*mode.focus)+
    mode.gunKick*11+mode.stride*(1-mode.focus)*3;
  hud.style.setProperty('--gap',Math.round(gap)+'px');
  hud.classList.toggle('loading',!!mode.reloading);
  hud.classList.toggle('lowmag',!!w && rounds<=mag*.24 && !mode.reloading);
  hud.classList.toggle('focused',mode.focus>.5);
  hud.style.setProperty('--charge',String(mode.reloading?mode.reloadPhase:rounds/mag));
  const feed=$('confirm'), arrow=$('dangerArc');
  if(confirm && time-confirm.time<.64) {
    const text=(confirm.down?'DOWN  ':confirm.kind==='break'?'BREAK  ':confirm.crit?'CRIT  ':'')+
      Math.max(1,Math.round(confirm.amount));
    if(feed.textContent!==text)feed.textContent=text;
    feed.style.color=confirm.down?'#ff9579':confirm.kind==='shield'?'#7aedff':confirm.crit?'#ffe28b':'#fff';
    feed.style.opacity=clamp((.64-time+confirm.time)*5,0,1);
  } else feed.style.opacity=0;
  if(incoming && time-incoming.time<.9) {
    arrow.style.transform='rotate('+direction(me.pos,incoming.pos,mode.yaw)+'rad)';
    arrow.style.color=incoming.kind==='shield'?'#62eaff':'#ff745b';
    arrow.style.opacity=clamp((.9-time+incoming.time)*2,0,1);
  } else arrow.style.opacity=0;
}
