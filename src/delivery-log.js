import { baseKey } from './base-duty.js';

export const HISTORY_LIMIT = 50;

// Store the actual handoff, independent of later roster, base and price changes.
export function recordDelivery(p,entry) {
  p.deliveries = [entry,...(p.deliveries || [])].slice(0,HISTORY_LIMIT);
}

export function logContract(p,m,credits,cancelled=false) {
  if (m?.job !== 'resupply' && m?.job !== 'supply') return;
  const freight = m.freight || [{id:m.cargo.commodity, label:m.cargo.label, qty:m.cargo.amount}];
  recordDelivery(p,{
    time:p.time, key:baseKey(m.sysId,m.planetId), planet:m.planetName, town:m.townName, townId:m.townId,
    kind:m.job === 'supply' ? 'Hold' : 'Contract', cancelled, freight,
    crew:m.flight && p.crew.find(c=>c.id===m.flight.crew)?.name, credits, cost:0,
  });
}
