import { atKiosk, closed, allotments, redeem, serviceBlock } from './supplier.js';
import { pending, tier, tiers, points } from './standing.js';
import { hostileToPlayer } from './gen/universe.js';

export function supplierLabel(p,id) {
  const rank=tiers[tier(p,id)];
  return rank.name+' · '+points(p,id)+' pts'+(pending(p,id)?' · Reward ready':'');
}

function progress(p,id) {
  const value=points(p,id), i=tier(p,id), current=tiers[i], next=tiers[i+1];
  return `<div class="supplier-level" style="--rank:${current.color}">
    <div><b>${current.name}</b><span>${value} pts · ${next?(next.goal-value)+' to '+next.name:'Highest tier'}</span></div>
    <progress aria-label="Settlement standing" value="${value}" max="${next?.goal||value}"></progress>
  </div>`;
}

export function directory(game,esc) {
  const {player:p,U,mode}=game;
  const entries=Object.entries(p.standings||{}).sort(([a,x],[b,y])=>pending(p,b)-pending(p,a)||y.points-x.points);
  if (!entries.length) return '<h3>Settlement standing</h3><p class="muted">Complete local contracts or deliveries to earn standing with individual settlements.</p>';
  return `<h3>Settlement standing</h3><div class="supplier-ports">${entries.map(([id,r])=>{
    const local=mode.env?.towns?.find(t=>t.id===id);
    const hostile=hostileToPlayer(U,p,r.faction) || (local && closed(mode,local));
    return `<article><b>${esc(r.town)}</b> · ${esc(r.planet)}
      <div class="muted small">${esc(U.systems[r.system].name)} · ${esc(U.factions[r.faction].name)}</div>
      ${progress(p,id)}
      <div class="route-top">${hostile?'<span class="down">Hostile</span>':
        pending(p,id)?'<span class="gold">Reward ready</span>':'<span class="muted">Up to date</span>'}
        ${local && !hostile ? `<button data-a="trackSupplier" data-v="${id}">Find kiosk</button>` :
          `<button data-a="mapto" data-v="${r.system}">Map</button>`}</div></article>`;
  }).join('')}</div>`;
}

export function findKiosk(ui,id) {
  const m=ui.game.mode, town=m?.env?.towns?.find(t=>t.id===id);
  if (!town || closed(m,town)) return;
  m.trackBase=false;
  m.trackSupplier=id;
  ui.close();
  ui.toast('Supplier kiosk · left of the Contracts entrance','#ffda68');
}

export function supplierPanel(ui,town,action) {
  const g=ui.game, m=g.mode, p=g.player;
  if (!atKiosk(m,town)) return;
  if (closed(m,town)) return ui.toast('Hostile settlement · services unavailable','#ff785c');
  if (action) {
    if (ui.modal!=='supplier' || ui.terminal!==town) return;
    const error=redeem(g,town,action);
    if (error) return ui.toast(error,'#ff785c');
    ui.toast(action.startsWith('claim-')?'Reward collected':action==='stock'?'Supplies loaded':'Ship serviced','#74ffd1');
  }
  m.trackSupplier=null;
  ui.terminal=town;
  const rank=tier(p,town.id), record=p.standings?.[town.id], claimed=record?.claimed||0;
  const next=tiers[claimed+1], reward=rank>claimed && next;
  const lot=allotments[town.district.trade], seconds=600-Math.floor(p.time%600);
  const services=[
    ['stock','District supplies',lot.qty+' × '+lot.label+' available for your hold each shift','Collect supplies'],
    ['repair','Ship servicing','Restore the landed ship’s hull and refill missiles once per shift','Service ship'],
    [null,'Partner terms','+10% on deliveries here. Route purchases at standard price.','Active'],
  ];
  const cards=services.map(([id,name,desc,label],i)=>{
    const t=tiers[i+1], open=rank>i, disabled=id && serviceBlock(p,town,id);
    return `<article class="localJob"><div><small style="color:${t.color}">${t.name.toUpperCase()}　 /　 ${t.goal} PTS</small>
      <h3>${name}</h3><div class="small">${desc}</div></div>
      ${!open ? `<span class="muted">${t.goal-points(p,town.id)} pts to unlock</span>` :
        !id?'<b class="up">Active</b>':`<button data-a="supplier" data-v="${id}" ${disabled?'disabled':''}>${disabled||label}</button>`}</article>`;
  }).join('');
  ui.open('supplier',`<section class="panel dispatch supplier">
    <header><div><small>SUPPLIER　 /　 ${town.district.name}</small><h2>${town.name}</h2></div>
      <button data-a="close" aria-label="Close">×</button></header>
    <div class="localList">
      ${progress(p,town.id)}
      <div class="supplier-grant"><div><b>${next?next.name+' reward':'All rewards claimed'}</b>
        <div class="small">${next?next.credits+' cr · '+next.parts+' parts'+(claimed===2 && !p.supplierPaint?' · Guild gold paint':''):'Guild gold available in the cabin studio'}</div></div>
        ${reward?`<button data-a="supplier" data-v="claim-${claimed+1}" class="primary">Claim reward</button>` :
          next?`<span class="muted">${next.goal} pts</span>`:'<span class="up">✓</span>'}</div>
      ${cards}
      <p class="muted small">Earn points here from base contracts (+5), Restock (+3), repairs or surveys (+2) and automated deliveries (+1).</p>
    </div>
    <footer>Free services reset in ${Math.floor(seconds/60)}m ${seconds%60}s · Tier rewards are permanent.</footer></section>`);
}
