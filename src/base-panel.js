import * as THREE from 'three';
import { COMMODITIES } from './gen/items.js';
import { cargoUsed, shipStats } from './player.js';
import { PACK_LIMIT } from './refit.js';
import { retire } from './loadout.js';
import { modules, capacity, stored, affordable, inside, inspectSite, suggestSite, baseAction, hopper } from './bases.js';

const cost = m => m.parts+' parts · '+m.ore+' Raw Ore';
const button = (action,value,label,disabled=false,cls='') =>
  `<button data-a="${action}" data-v="${value}" class="${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const buildButton = (id,p,b) => {
  const m = modules[id], locked = id === 'drill' && !b.solar;
  return `<div class="base-row"><div><b>${m.name}</b><div class="muted small">${m.effect}</div></div>
    ${b[id] ? '<span class="up">Online</span>' : button('upgrade',id,locked ? 'Needs solar' : cost(m),locked || !affordable(p,m))}</div>`;
};

function manifest(p,b,deposit,esc) {
  const src = deposit ? p : b, verb = deposit ? 'Store' : 'Take', action = verb.toLowerCase();
  const cargoFull = deposit ? stored(b)>=capacity(b) : cargoUsed(p)>=shipStats(p).cargo;
  const packFull = deposit ? cargoFull : p.inventory.length>=PACK_LIMIT;
  const cargo = COMMODITIES.filter(c => src.cargo[c.id]>0).map(c =>
    `<div class="base-row"><span>${c.name} × ${src.cargo[c.id]}</span><span>
    ${button(action,'cargo/'+c.id,verb+' 1',cargoFull)} ${button(action,'cargo/'+c.id+'/all','Max',cargoFull)}</span></div>`);
  const gear = src.inventory.map(i => `<div class="base-row" data-tip="${i.id}"><span>${esc(i.name)} <small class="muted">Lv ${i.level}</small></span>
    ${button(action,'gear/'+i.id,verb,packFull)}</div>`);
  return cargo.concat(gear).join('') || '<p class="muted">Empty</p>';
}

export function basesPage(game,esc) {
  const { mode,player:p,U } = game, ground = mode.kind === 'ground' && !mode.intro;
  const b = ground && mode.env.base, here = b && inside(b,mode.me.pos);
  const resources = `<span class="muted">${p.parts||0} parts · ${p.cargo.ore||0} Raw Ore available</span>`;
  const network = Object.values(p.bases||{}).map(a =>
    `<div class="base-row"><div><b>${esc(a.name)}</b> · ${esc(U.systems[a.system].name)}
    <div class="muted small">${stored(a)} / ${capacity(a)} stored${a.drill ? ' · '+hopper(a,p.time)+' / 8 ore ready' : ''}</div></div>
    ${a===b ? '<span class="up">Here</span>' : button('mapto',a.system,'Map')}</div>`).join('');
  if (!here) {
    const local = b ? `<h3>${esc(b.name)} · ${Math.round(Math.hypot(mode.me.pos.x-b.x,mode.me.pos.z-b.z))} m</h3>
      <p>Walk inside to access storage and modules. The entrance faces ${['south','east','north','west'][b.turn]}.</p>
      ${button('routebase','',mode.trackBase ? 'Resume local guidance' : 'Track my base',false,'primary')}` :
      `<h3>Field shelter · ${cost(modules.shelter)}</h3><p>${modules.shelter.effect}. Build one per planet. Expand with a vault, rooftop solar and an ore drill.</p>
       <p>${resources}</p><p class="muted">Refine two Raw Ore into one part at the cabin fabricator. Find a clear, level site away from landing pads, trails and settlements.</p>
       ${ground ? button('site','start','Preview placement',false,'primary') : '<p class="gold">Land and finish touchdown to build.</p>'}`;
    return `<div class="base-grid"><section>${local}</section><section><h3>My bases</h3>${network || '<p class="muted">No bases built yet</p>'}
      <p class="muted">Use Land near my base on the planetary survey to return. Each locker stays on its planet.</p></section></div>`;
  }
  const ready = hopper(b,p.time);
  return `<div class="base-grid"><section>
    <h3>${esc(b.name)} · Sheltered</h3>${resources}
    ${['vault','solar','drill'].map(id=>buildButton(id,p,b)).join('')}
    ${b.drill ? '<div class="base-row">Hopper · '+ready+' / 8'+button('collect','','Collect ore',!ready || cargoUsed(p)>=shipStats(p).cargo)+'</div>' : ''}
    <p class="muted small">Each item or unit takes one slot. Max moves as much as fits. Changes save immediately.</p>
    ${button('scrapbase','',stored(b) ? 'Empty storage to dismantle' : 'Dismantle…',!!stored(b))}
    </section><section><h3>Base storage · ${stored(b)} / ${capacity(b)}</h3>${manifest(p,b,false,esc)}
    <h3>Hold ${cargoUsed(p)} / ${shipStats(p).cargo} · Pack ${p.inventory.length} / ${PACK_LIMIT}</h3>${manifest(p,b,true,esc)}</section></div>`;
}

// Use the live landscape with a separate camera while the menu pauses simulation.
function preview(ui,action) {
  const { mode,player } = ui.game;
  if (mode.kind !== 'ground' || mode.env.base || mode.intro) return;
  if (action === 'start') {
    clearDraft(ui);
    const site = suggestSite(mode);
    if (!site) return ui.toast('No clear site within 120 m · move toward open ground','#ffb457');
    const camera = new THREE.PerspectiveCamera(44,innerWidth/innerHeight,0.2,500);
    const ghost = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({transparent:true,opacity:0.46,depthWrite:false});
    function block(x,y,z,w,h,d,material=mat) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
      o.position.set(x,y,z); ghost.add(o);
    }
    block(0,-0.16,0,16,0.3,16);
    block(0,2,0,10,4,10);
    block(6.62,0.2,0,2.9,0.42,3.3);
    const frame = new THREE.MeshBasicMaterial({color:0x132d3d});
    for (const k of [-1,1]) {
      block(8*k,0,0,0.15,0.1,16,frame);
      block(0,0,8*k,16,0.1,0.15,frame);
      block(0,4,5*k,10,0.13,0.13,frame);
      block(5*k,4,0,0.13,0.13,10,frame);
      for (const j of [-1,1]) block(5*k,2,5*j,0.13,4,0.13,frame);
    }
    block(0,0.08,6.53,3.5,0.08,3.24,frame);
    const doorway = new THREE.MeshBasicMaterial({color:0xff9f23});
    block(0,1.5,5.04,3,3,0.1,doorway);
    block(0,0.16,6.5,3,0.08,2.8,doorway);
    mode.scene.add(ghost);
    ui.draft = { camera,site,ghost,mat };
  }
  if (!ui.draft) return;
  const { camera,site,ghost,mat } = ui.draft;
  if (action === 'rotate') site.turn = (site.turn+1)%4;
  if (action === 'reset') Object.assign(site,suggestSite(mode));
  const [dx,dz] = ({north:[0,-4],south:[0,4],east:[4,0],west:[-4,0]})[action] || [0,0];
  if (Math.hypot(site.x+dx-mode.me.pos.x,site.z+dz-mode.me.pos.z)<=120 &&
      Math.max(Math.abs(site.x+dx),Math.abs(site.z+dz))<=410) { site.x+=dx; site.z+=dz; }
  const result = inspectSite(mode,site), ok = typeof result !== 'string';
  const y = ok ? result.floor : mode.env.height(site.x,site.z)+1;
  mat.color.setHex(ok ? 0x32ffc1 : 0xff4935);
  ghost.position.set(site.x,y,site.z); ghost.rotation.y = site.turn*Math.PI/2;
  camera.position.set(site.x,y+38,site.z+24); camera.lookAt(site.x,y,site.z+5);
  const range = Math.round(Math.hypot(site.x-mode.me.pos.x,site.z-mode.me.pos.z));
  const can = affordable(player,modules.shelter);
  const label = ok ? (can ? 'Site clear · ' : 'Need ') + cost(modules.shelter) : result;
  ui.open('placement',`<div class="siting"><div class="small">FIELD SHELTER　 /　 ${range} m　 ·　 Door faces ${['south','east','north','west'][site.turn]}</div>
    <div role="status" class="${ok && can ? 'up' : 'down'}">${label}</div>
    <div>${[['west','←'],['north','↑'],['south','↓'],['east','→'],['rotate','Rotate'],['reset','Auto']].map(([v,t])=>button('site',v,t)).join('')}
    ${button('placebase','','Build',!ok || !can,'primary')}${button('close','','Cancel')}</div></div>`);
}

export function clearDraft(ui) {
  if (ui.draft) { retire(ui.draft.ghost); ui.draft = null; }
}

function apply(ui,action,value) {
  const error = baseAction(ui.game,action,value);
  if (error) return ui.toast(error,'#ff7a5a');
  if (action === 'shelter' || action === 'remove') {
    ui.game.mode.trackBase = action === 'shelter';
    ui.close();
    ui.toast(action === 'remove' ? 'Shelter recovered · parts returned' : 'Shelter built · follow the marker and walk inside','#74ffd1');
  } else {
    const scroll = ui.overlay.querySelector('.pbody').scrollTop;
    ui.openMenu('bases');
    ui.overlay.querySelector('.pbody').scrollTop = scroll;
  }
}
export const baseHandlers = {
  site(v) { preview(this,v); },
  placebase() { if (this.draft) apply(this,'shelter',this.draft.site); },
  routebase() { const m = this.game.mode; m.trackBase = !m.trackBase; this.close(); },
  store(v) { apply(this,'store',v); },
  take(v) { apply(this,'take',v); },
  upgrade(v) { if (['vault','solar','drill'].includes(v)) apply(this,v); },
  collect() { apply(this,'collect'); },
  scrapbase() {
    this.dialog('Dismantle this base?', '', 'Recover all construction parts. Raw Ore and any uncollected drill output will be lost.', [
      { label:'Cancel',fn:()=>this.openMenu('bases') },
      { label:'Dismantle',fn:()=>apply(this,'remove') },
    ]);
  },
};
