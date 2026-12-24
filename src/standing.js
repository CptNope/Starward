import { renownCredits } from './career.js';
// Each port owns its points and claims, even when it shares a faction or
// planet with another settlement. Only successful handoffs call awardStanding.
export const tiers = [
  { name:'Visitor', goal:0, color:'#9fb7cb' },
  { name:'Registered', goal:3, color:'#59e4d4', credits:150, parts:2 },
  { name:'Trusted', goal:8, color:'#82baff', credits:350, parts:4 },
  { name:'Partner', goal:16, color:'#ffd571', credits:700, parts:6 },
];
export const pointsFor = { supply:3, resupply:5, power:2, survey:2, route:1 };
export const points = (p,id) => p.standings?.[id]?.points || 0;
export function tier(p,id) {
  const n=points(p,id);
  for (let i=tiers.length-1;i>0;i--) if (n>=tiers[i].goal) return i;
  return 0;
}
export const partner = (p,id) => tier(p,id)===tiers.length-1;
export const pending = (p,id) => tier(p,id) - (p.standings?.[id]?.claimed || 0);

export function awardStanding(p,source,job) {
  const id=source.townId, gain=pointsFor[job];
  if (!id || !gain) return;
  const before=tier(p,id);
  const current=p.standings?.[id] || {
    town:source.townName, system:source.sysId, planet:source.planetName,
    planetId:source.planetId, faction:source.giver, points:0, claimed:0,
  };
  // Keep the original save untouched until the delivery transaction succeeds.
  p.standings={...p.standings,[id]:{...current,points:current.points+gain}};
  const after=tier(p,id);
  return source.townName+' · +'+gain+' standing'+(before!==after?' · '+tiers[after].name+' reward ready':'');
}

export function contractCredits(p,m) {
  const bonus=(m.job==='resupply' || m.job==='supply') && partner(p,m.townId);
  return Math.round(m.reward.credits*(1+(p.skills.bounty||0)*0.1)*(bonus?1.1:1)*(1+renownCredits(p)));
}

export function routeCredits(p,r) {
  if (r.flight) return r.flight.payout ?? r.credits;
  return Math.round(r.credits*(partner(p,r.townId)?1.1:1));
}
