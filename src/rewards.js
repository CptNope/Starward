import { changeRep, gainXP } from './player.js';
import { advance } from './career.js';
import { experience } from './crew.js';
import { turnIn } from './settlements.js';
import { awardStanding, contractCredits } from './standing.js';
import { logContract } from './delivery-log.js';
import { baseKey } from './base-duty.js';

// Stage rewards and local handoff together. A rejected save must leave the
// reservation, payment receipt, crew XP and all live scene references intact.
export function prepareRewards(U,p,m,local) {
  if (m.done || !p.missions.includes(m) || !!local !== (m.type === 'local')) return null;
  const draft = { ...p, rep:{...p.rep}, crew:p.crew.map(c=>({...c})),
    career:p.career && {...p.career} };
  const key = baseKey(m.sysId,m.planetId);
  if (local) {
    draft.cargo = {...p.cargo};
    draft.localJobs = {...p.localJobs};
    const receipt = draft.localJobs[m.townId];
    if (receipt) draft.localJobs[m.townId] = {...receipt,paid:[...receipt.paid]};
    if (m.job === 'resupply') {
      const b = p.bases?.[key];
      if (!b) return null;
      draft.bases = {...p.bases,[key]:{...b,cargo:{...b.cargo}}};
    }
    if (turnIn(draft,local.town,m.id) !== m) return null;
    if (local.bonus) draft.parts = (draft.parts || 0)+1;
    if (p.trackedLocal === m.id) draft.trackedLocal = undefined;
  }
  const milestone = advance(draft,'jobs');
  const promotions = [];
  for (const [i,c] of draft.crew.entries()) {
    if (c.injured) continue;
    const dispatched = m.flight?.crew === c.id;
    if (experience(c,dispatched ? 15 : 5)) promotions.push(p.crew[i]);
  }
  const credits = contractCredits(p,m);
  const standing = local && awardStanding(draft,m,m.job);
  draft.credits += credits;
  if (local) logContract(draft,m,credits);
  gainXP(draft,m.reward.xp);
  changeRep(U,draft,m.giver,m.reward.rep);
  draft.missions = p.missions.filter(x=>x!==m && !x.done);
  const patch = Object.fromEntries(Object.entries(draft).filter(([k,v])=>p[k]!==v));
  return { patch, credits, standing, milestone, promotions, base:draft.bases?.[key], commit() {
    // Cabin, field and wing actors share the actual crew objects.
    const {crew,...rest} = patch;
    crew.forEach((next,i)=>Object.assign(p.crew[i],next));
    Object.assign(p,rest);
    m.done = true;
  }};
}
