import { basesPage } from './base-panel.js';
import { manifest, operator, shipment } from './base-duty.js';
import { hostileToPlayer } from './gen/universe.js';
import { allowances, cadences, startRoute, manageRoute, quote, planLoad, routeState } from './routes.js';
import { routeCredits, partner, tier, tiers } from './standing.js';
import { HISTORY_LIMIT } from './delivery-log.js';

const button = (action,id,label,on=false,disabled=false)=>
  `<button data-a="${action}" data-v="${id}" aria-pressed="${on}" ${disabled?'disabled':''}>${label}</button>`;
const money = n => n.toLocaleString()+' cr';
const clock = time => {
  const n=Math.max(0,Math.ceil(time));
  return Math.floor(n/60)+'m '+String(n%60).padStart(2,'0')+'s';
};
const choices = (field,items,value,label)=>items.map(n=>button('routeOption',field+'|'+n,label(n),value===n)).join('');

function source(lines) {
  const parts=[];
  for (const [field,name] of [['locker','locker'],['mined','drill'],['buy','supplier']]) {
    const n=lines.reduce((total,l)=>total+(l[field]||0),0);
    if (n) parts.push(n+' from '+name);
  }
  return parts.join(' · ');
}

function planner(ui,b,esc) {
  const {mode,player:p,U}=ui.game;
  const towns=mode.env.towns.filter(t=>!hostileToPlayer(U,p,t.faction) &&
    !mode.actors.some(a=>a.townId===t.id && a.team==='h'));
  if (!towns.length) return '<p>No friendly settlements are available on this planet.</p>';
  const worker=operator(p,b);
  const draft=ui.routeDraft ??= {interval:600,budget:0,town:towns[0].id};
  const town=towns.find(t=>t.id===draft.town)||towns[0];
  const r=quote(town), load=planLoad(p,b,r);
  const warning=!worker ? 'Post a crew member in the shelter first.' :
    shipment(p,b) ? 'The accepted resupply contract goes first.' :
    b.nextDeparture>p.time ? 'Courier available in '+clock(b.nextDeparture-p.time) :
    load.cost>draft.budget ? 'Waiting for stock or a higher allowance.' :
    load.cost>p.credits ? 'Waiting for credits.' : 'First departure when play resumes.';
  return `<section class="route-box">
    <small>NEW ROUTE　 /　 ${esc(b.name)}</small>
    <h3>Destination</h3><div class="route-tools">${towns.map(t=>button('routeOption','town|'+t.id,esc(t.name),town===t)).join('')}</div>
    <h3>Departure interval</h3><div class="route-tools">${choices('interval',cadences,draft.interval,n=>n/60+' min')}</div>
    <h3>Total purchase allowance</h3><div class="route-tools">${choices('budget',allowances,draft.budget,n=>n?money(n):'Stock only')}</div>
    <p class="muted small">Use the locker, then the ore hopper. Buy missing units at ${partner(p,r.townId)?100:125}% of base price only within this allowance. It never refills automatically.</p>
    </section>
    <section class="route-box"><small>${esc(town.district.name.toUpperCase())}　 /　 ${worker?esc(worker.name):'NO CREW'}</small>
    <h2>${esc(town.name)} <small>${tiers[tier(p,r.townId)].name}</small></h2>
    ${load.lines.map(l=>`<div class="base-row"><div>${l.qty} × ${esc(l.label)}<div class="muted small">${source([l])}</div></div><span>${l.cost?money(l.cost):'In stock'}</span></div>`).join('')}
    <div class="base-row">Delivery payout <b>${money(routeCredits(p,r))}</b></div>
    <div class="base-row">Estimated purchases <span>${money(load.cost)}</span></div>
    <div class="base-row">Credit gain this run <b class="up">+${money(routeCredits(p,r)-load.cost)}</b></div>
    <p class="gold">${warning}</p>
    ${button('routeStart',town.id,'Start route',true,!worker)}
    <p class="muted small">Payment on arrival · +3 crew XP · +1 standing</p></section>`;
}

function card(ui,key,b,esc) {
  const p=ui.game.player, r=b.route, c=operator(p,b), state=routeState(ui.game,b);
  const trip=r.flight||planLoad(p,b,r);
  const time=r.flight ? clock(r.flight.arrive-p.time)+' to arrival'+(r.paused?' · then paused':'') :
    state==='Scheduled' ? clock(r.next-p.time)+' to launch' : state;
  const status=['Scheduled','Ready','In flight'].includes(state) ? 'up' : 'gold';
  const command=(op,label,disabled=false)=>button('routeManage',op+'|'+key,label,false,disabled);
  const edit=ui.routeLimit===key;
  const timing=ui.routeTiming===key;
  const progress=r.flight ? Math.min(100,Math.max(0,100*(p.time-r.flight.start)/(r.flight.arrive-r.flight.start))) : 0;
  return `<section class="route-box">
    <div class="route-top"><small>${esc(b.name)}　 /　 ${esc(c?.name||'Unstaffed')}</small><strong class="${status}">${time}</strong></div>
    <h2>→ ${esc(r.townName)} <small>${tiers[tier(p,r.townId)].name}</small></h2>
    <div>${esc(manifest(r))}</div>
    ${r.flight?`<progress aria-label="Delivery progress" max="100" value="${progress}"></progress>`:''}
    <p class="muted small">Every ${r.interval/60} min · ${money(routeCredits(p,r))} on delivery · +1 standing · ${r.runs} completed</p>
    <div class="base-row"><div>${r.flight?'In transit':'Next load'}<div class="small muted">${source(trip.lines)}</div></div>${money(trip.cost)}</div>
    <div class="base-row">Allowance left <b>${money(r.remaining)}</b></div>
    <p class="muted small">Paid ${money(r.paid)} · Spent ${money(r.spent)}</p>
    <div class="route-tools">${r.paused?command('resume','Resume'):command('pause','Pause')}
    ${command('timing','Interval')}${command('budget','Set allowance')}${command('log','History')}${command('end','End route',!!r.flight)}</div>
    ${timing?`<p>Interval after the next departure</p><div class="route-tools">${cadences.map(n=>button('routeManage','cadence|'+key+'|'+n,n/60+' min',r.interval===n)).join('')}</div>`:''}
    ${edit?`<p>Replace remaining allowance</p><div class="route-tools">${allowances.map(n=>button('routeManage','limit|'+key+'|'+n,n?money(n):'Stock only',r.remaining===n)).join('')}</div>`:''}
    ${r.flight?'<p class="small muted">Pausing stops the next departure. This flight will finish.</p>':''}
    </section>`;
}

function history(ui,esc) {
  const log=ui.game.player.deliveries||[];
  const shown=log.filter(d=>(!ui.logKind || ui.logKind===d.kind) && (!ui.logBase || ui.logBase===d.key));
  const net=shown.reduce((n,d)=>n+d.credits-d.cost,0);
  return `<div class="route-top"><div class="route-tools">${['','Route','Contract','Hold'].map((kind,i)=>
    button('logKind',kind,['All','Recurring','Base contracts','Restock'][i],(ui.logKind||'')===kind)).join('')}</div>
    <b class="up">+${money(net)} net</b></div>
    ${ui.logBase ? button('clearLogBase','','All planets ×') : ''}
    <p class="muted small">Last ${HISTORY_LIMIT} deliveries and cancellations · ${ui.logBase ? esc(ui.game.player.bases[ui.logBase].name) : 'All planets'} · game time</p>
    ${shown.map(d=>`<article class="route-entry"><div><small>${d.kind}　 /　 ${clock(d.time)}</small>
      <h3>${esc(d.planet)} → ${esc(d.town)}</h3><div>${esc(manifest(d))}</div>
      <div class="small muted">${esc([d.crew,source(d.freight)].filter(Boolean).join(' · '))}</div></div>
      <div>${d.cancelled?'<span class="gold">Cancelled</span>':`<b class="up">+${money(d.credits-d.cost)}</b>
        <div class="small muted">Paid ${money(d.credits)} · Cost ${money(d.cost)}</div>`}</div></article>`).join('') ||
        '<p>No deliveries in this view yet.</p>'}`;
}

export function logisticsPage(ui,esc) {
  const {game}=ui, {player:p,mode}=game, page=ui.logistics||'overview';
  const routes=Object.entries(p.bases||{}).filter(([,b])=>b.route);
  const b=mode.kind==='ground' && mode.env.base;
  const create=b && !b.route && mode.env.sheltered(mode.me.pos);
  const tabs=[['overview','Overview'],['routes','Routes · '+routes.length],['history','Delivery history']];
  const nav=`<div class="route-top route-nav"><div class="route-tools">${tabs.map(([id,label])=>button('routePage',id,label,id===page)).join('')}</div>
    <b class="gold">${money(p.credits)}</b></div>`;
  if (page==='history') return nav+history(ui,esc);
  if (page==='overview') return nav+basesPage(game,esc);
  return nav+`<div class="route-grid">${create?planner(ui,b,esc):''}${routes.map(([key,home])=>card(ui,key,home,esc)).join('')}</div>
    <p class="muted">Set up one route inside each staffed base. Manual orders take priority. Close menus for game time to advance.</p>`;
}

export const routeHandlers={
  routePage(page) {
    this.logistics=page; this.routeLimit=this.routeTiming=this.logBase=null;
    this.logKind=''; this.refresh();
  },
  clearLogBase() { this.logBase=null; this.refresh(); },
  routeOption(v) {
    const [field,value]=v.split('|');
    if (this.routeDraft && ['town','interval','budget'].includes(field)) {
      this.routeDraft[field]=field==='town'?value:+value;
      this.refresh();
    }
  },
  routeStart(id) {
    if (!this.routeDraft) return;
    const {interval,budget}=this.routeDraft;
    const error=startRoute(this.game,id,interval,budget);
    if (error) return this.toast(error,'#ff7a5a');
    this.routeDraft=null;
    this.refresh();
  },
  routeManage(v) {
    const [op,key,value]=v.split('|');
    if (op==='log') {
      this.logistics='history'; this.logKind='Route'; this.logBase=key;
    } else if (op==='budget') {
      this.routeTiming=null;
      this.routeLimit=this.routeLimit===key?null:key;
    } else if (op==='timing') {
      this.routeLimit=null;
      this.routeTiming=this.routeTiming===key?null:key;
    } else {
      const error=manageRoute(this.game,key,op,+value);
      if (error) return this.toast(error,'#ff7a5a');
      this.routeLimit=this.routeTiming=null;
    }
    this.refresh();
  },
  logKind(kind) { this.logKind=kind; this.refresh(); },
};
