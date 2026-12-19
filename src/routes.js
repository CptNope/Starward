import { hostileToPlayer } from './gen/universe.js';
import { COMMODITIES } from './gen/items.js';
import { operator, shipment, baseKey } from './base-duty.js';
import { freightFor } from './settlements.js';
import { drawOre, hopper } from './bases.js';
import { experience } from './crew.js';
import { awardStanding, routeCredits, partner } from './standing.js';
import { recordDelivery } from './delivery-log.js';

export const cadences = [300,600,1200];
export const allowances = [0,250,500,1000];
const rate = id => COMMODITIES.find(c=>c.id===id).base;

export function quote(town) {
  const freight = freightFor(town.district.trade);
  const credits = 140 + freight.reduce((sum,line)=>sum+line.qty*rate(line.id),0);
  return {townId:town.id, townName:town.name, faction:town.faction, freight, credits};
}

// Use only the local locker, then mined ore. An optional supplier delivers
// missing units to the pallet at standard price for Partners, 125% otherwise.
export function planLoad(p,b,r) {
  const worker = operator(p,b);
  const multiplier = partner(p,r.townId) ? 1 : 1.25;
  const lines = r.freight.map(({id,label,qty})=>{
    const locker = Math.min(qty,b.cargo[id] || 0);
    const mined = id === 'ore' ? Math.min(qty-locker,hopper(b,p.time,worker)) : 0;
    const buy = qty-locker-mined;
    return {id,label,qty,locker,mined,buy,cost:buy*Math.ceil(rate(id)*multiplier)};
  });
  return {lines,cost:lines.reduce((sum,l)=>sum+l.cost,0)};
}

export function routeState(game,b) {
  const p=game.player, r=b.route;
  if (!r) return 'Inactive';
  if (r.flight) return 'In flight';
  if (r.paused) return 'Paused';
  if (hostileToPlayer(game.U,p,r.faction) || game.modes?.some(mode =>
    mode.kind==='ground' && mode.actors.some(a=>a.townId===r.townId && a.team==='h'))) return 'Hostile port';
  if (shipment(p,b)) return 'Manual contract first';
  const c=operator(p,b);
  if (!c || c.injured) return 'Needs crew';
  if (p.time<r.next) return 'Scheduled';
  const {cost} = planLoad(p,b,r);
  if (cost>r.remaining) return r.remaining ? 'Over budget' : 'Needs stock';
  if (cost>p.credits) return 'Insufficient credits';
  return 'Ready';
}

// Save first, then update the existing base object. A paused ground scene
// under the ship cabin still holds that same reference.
function publish(game,key,b,patch={}) {
  const p=game.player, current=p.bases[key];
  const bases={...p.bases,[key]:b};
  if (!game.save(false,{...patch,bases})) return false;
  Object.assign(current,b);
  const {crew,...changes}=patch;
  if (crew) for (const [i,c] of crew.entries()) {
    if (c!==p.crew[i]) Object.assign(p.crew[i],c);
  }
  Object.assign(p,changes);
  return true;
}

export function startRoute(game,townId,interval,budget) {
  const {player:p,mode} = game, env=mode?.env, b=env?.base;
  if (!b || mode.kind!=='ground' || mode.intro || mode.me.hp<=0 || !env.sheltered(mode.me.pos))
    return 'Enter your shelter first';
  const key=baseKey(env.sys.id,env.planet.id);
  const town=env.towns.find(t=>t.id===townId);
  const worker=operator(p,b);
  if (p.bases?.[key]!==b || b.route || !town || !cadences.includes(interval) || !allowances.includes(budget))
    return 'Route unavailable';
  if (!worker || worker.injured) return 'Post healthy crew at the shelter first';
  if (hostileToPlayer(game.U,p,town.faction) || mode.actors.some(a=>a.townId===townId && a.team==='h'))
    return 'Hostile port';
  const route={...quote(town), interval, remaining:budget, paid:0, spent:0, runs:0,
    next:Math.max(p.time,b.nextDeparture||0)};
  if (!publish(game,key,{...b,route})) return 'Could not save route';
  return null;
}

export function manageRoute(game,key,action,value) {
  const b=game.player.bases?.[key];
  if (!b?.route) return 'Route unavailable';
  const r={...b.route};
  if (action==='pause') r.paused=true;
  else if (action==='resume') r.paused=false;
  else if (action==='cadence' && cadences.includes(value)) r.interval=value;
  else if (action==='limit' && allowances.includes(value)) r.remaining=value;
  else if (action==='end' && !r.flight) return publish(game,key,{...b,route:null}) ? null : 'Could not end route';
  else return 'Wait for the current flight to finish';
  return publish(game,key,{...b,route:r}) ? null : 'Could not save changes';
}

function dispatch(game,key,b) {
  const p=game.player, c=operator(p,b), r=b.route;
  const {lines,cost}=planLoad(p,b,r);
  const draft={...b,cargo:{...b.cargo}};
  for (const line of lines) {
    if (line.locker) draft.cargo[line.id]-=line.locker;
    if (line.mined && !drawOre(draft,p.time,c,line.mined)) return false;
  }
  const flight={start:p.time,arrive:p.time+(c.posting.job==='dispatch'?30:60),
    crew:c.id, name:c.name, lines, cost, payout:routeCredits(p,r)};
  draft.nextDeparture=p.time+r.interval;
  draft.route={...r,next:draft.nextDeparture,spent:r.spent+cost,remaining:r.remaining-cost,flight};
  return publish(game,key,draft,{credits:p.credits-cost});
}

function deliver(game,key,b) {
  const p=game.player, r=b.route, f=r.flight;
  const credits=routeCredits(p,r);
  const route={...r,flight:null,deliveredAt:p.time,runs:r.runs+1,paid:r.paid+credits};
  const patch={credits:p.credits+credits,deliveries:p.deliveries,standings:p.standings};
  const notice=awardStanding(patch,{ townId:r.townId, townName:r.townName, giver:r.faction,
    sysId:b.system, planetId:b.planet, planetName:b.name },'route');
  recordDelivery(patch,{time:p.time,key,planet:b.name,town:r.townName,kind:'Route',crew:f.name,
    townId:r.townId, freight:f.lines,cost:f.cost,credits});
  const c=operator(p,b);
  if (c && c.id===f.crew) {
    const trained={...c};
    experience(trained,3);
    patch.crew=p.crew.map(member=>member===c?trained:member);
  }
  if (!publish(game,key,{...b,route},patch)) return false;
  game.ui.toast(notice+' · +'+credits+' cr','#74ffd1');
  return true;
}

// Only game time advances routes. Each base transitions at most once per tick,
// without backfilling missed slots or charging for time outside the game.
export function tickRoutes(game) {
  const p=game.player;
  if (!p?.bases) return;
  for (const [key,b] of Object.entries(p.bases)) {
    const r=b.route;
    if (!r) continue;
    const landing=!!r.flight;
    if (landing ? p.time<r.flight.arrive : r.next>p.time || routeState(game,b)!=='Ready') continue;
    const ok=landing ? deliver(game,key,b) : dispatch(game,key,b);
    if (!ok) {
      if (!game.routeSaveFailed) game.ui.toast('Route save failed · no changes made, retrying','#ff7a5a');
      game.routeSaveFailed=true;
      return;
    }
    game.routeSaveFailed=false;
    if (!landing) game.ui.toast('Courier launched · '+r.townName,'#9fd8ff');
  }
}
