import { getSystem, hostileToPlayer } from './gen/universe.js';
import { makeSites } from './surface.js';
import { townsFor, localDay, distance } from './settlements.js';
import { awardStanding, tier, tiers } from './standing.js';
import { cargoUsed, shipStats } from './player.js';

export const allotments = {
  med:{ label:'Medical Supplies', qty:2 },
  ore:{ label:'Raw Ore', qty:6 },
  food:{ label:'Rations', qty:4 },
};

// Old delivery logs saved a system/planet key and a unique local name.
// Recreate only the town list, without generating terrain or replaying payouts.
export function restoreStanding(U,p) {
  if (p.standings) return;
  p.standings={};
  const worlds=new Map();
  function ports(key) {
    if (!worlds.has(key)) {
      const [system,id]=key.split('/').map(Number);
      if (!U.systems[system]) return [];
      const sys=getSystem(U,system), planet=sys.planets[id];
      if (!planet) return [];
      const towns=townsFor(sys,planet,makeSites(U,sys,planet),[]);
      worlds.set(key,towns.map(t=>({townId:t.id,townName:t.name,sysId:system,
        planetId:id,planetName:planet.name,giver:t.faction})));
    }
    return worlds.get(key);
  }
  for (const entry of p.deliveries||[]) {
    if (entry.cancelled || !entry.key || !(entry.credits>0)) continue;
    const port=ports(entry.key).find(t=>t.townName===entry.town);
    const job={Route:'route',Hold:'supply',Contract:'resupply'}[entry.kind];
    if (port && job) awardStanding(p,port,job);
  }
  // The ledger retains only the latest paid shift. Count non-delivery work
  // here so a delivery in both the ledger and history cannot count twice.
  for (const [id,receipt] of Object.entries(p.localJobs||{})) {
    const [,sys,planet]=id.split('-');
    const port=ports(sys+'/'+planet).find(t=>t.townId===id);
    if (!port) continue;
    for (const job of ['power','survey']) if (receipt.paid.includes(job)) awardStanding(p,port,job);
  }
}

export function closed(mode,town) {
  const {U,player}=mode.game;
  return hostileToPlayer(U,player,town.faction) ||
    mode.actors.some(a=>a.townId===town.id && a.team==='h');
}

export function atKiosk(mode,town) {
  if (mode?.kind!=='ground' || mode.intro || !town || !mode.env.towns.includes(town) || mode.me.hp<=0) return false;
  const p=mode.me.pos, k=town.kiosk;
  const front=(p.x-k.x)*Math.sin(town.yaw)+(p.z-k.z)*Math.cos(town.yaw);
  return front>=0 && distance(p,k)<=3.2 && Math.abs(p.y-mode.env.height(k.x,k.z))<3;
}

export function serviceBlock(p,town,service) {
  const level=tier(p,town.id), record=p.standings?.[town.id];
  if (service==='stock') {
    if (level<1) return 'Requires Registered';
    if (record.stockDay===localDay(p)) return 'Collected this shift';
    const need=allotments[town.district.trade].qty;
    if (cargoUsed(p)+need>shipStats(p).cargo) return 'Need '+need+' hold space';
  } else if (service==='repair') {
    if (level<2) return 'Requires Trusted';
    if (record.repairDay===localDay(p)) return 'Serviced this shift';
    const cap=shipStats(p).missileCap;
    if (p.ship.hull>=1 && (p.ship.missiles??cap)>=cap) return 'Ship fully stocked';
  } else return 'Unknown service';
  return null;
}

// Recheck the active terminal and save claims with their contents. A stale
// click or a rejected write leaves both the reward and the ship untouched.
export function redeem(game,town,action) {
  const {player:p,mode}=game;
  if (!atKiosk(mode,town) || closed(mode,town)) return 'Supplier unavailable';
  const record=p.standings?.[town.id], level=tier(p,town.id);
  if (!record || !level) return 'Complete local work to unlock rewards';
  const next={...record}, patch={standings:{...p.standings,[town.id]:next}};
  if (action.startsWith('claim-')) {
    const rank=Number(action.slice(6));
    if (rank!==record.claimed+1 || rank>level) return 'Reward unavailable';
    next.claimed=rank;
    patch.credits=p.credits+tiers[rank].credits;
    patch.parts=(p.parts||0)+tiers[rank].parts;
    if (rank===3) patch.supplierPaint=true;
  } else {
    const blocked=serviceBlock(p,town,action);
    if (blocked) return blocked;
    if (action==='stock') {
      const id=town.district.trade;
      patch.cargo={...p.cargo,[id]:(p.cargo[id]||0)+allotments[id].qty};
      next.stockDay=localDay(p);
    } else {
      patch.ship={...p.ship,hull:1,missiles:shipStats(p).missileCap};
      next.repairDay=localDay(p);
    }
  }
  if (!game.save(false,patch)) return 'Save failed · nothing collected';
  Object.assign(p,patch);
  if (patch.ship) game.statsChanged(true);
  return null;
}
