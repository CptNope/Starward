// A post lives on the crew member. Reserve their berth and issued equipment
// so returning to flight never requires evicting someone or dropping an item.
export const posts = {
  dispatch: ['Dispatcher', 'Cut courier flight time from 60 to 30 seconds'],
  engineer: ['Engineer', 'Produce one ore every 60 seconds with a powered drill'],
  medic: ['Medic', 'Recover 2 HP/s indoors after three seconds out of combat'],
};
export const baseKey = (system, planet) => system + '/' + planet;
export const operator = (p,b) => b && p.crew?.find(c => c.posting?.key === baseKey(b.system,b.planet));
export const shipment = (p,b) => b && p.missions?.find(m => m.job === 'resupply' && !m.done &&
  m.sysId === b.system && m.planetId === b.planet);
export const drillPeriod = c => c?.posting?.job === 'engineer' ? 60 : 90;
export const freeStock = (p,b,id) => {
  const m = shipment(p,b);
  const locked = m?.flight && m.freight.find(line => line.id === id);
  return (b.cargo[id] || 0) - (locked?.qty || 0);
};

export function changePost(game, id, job) {
  const {player:p, mode} = game, {env,me} = mode, b = env?.base;
  if (!b || mode.kind !== 'ground' || mode.intro || me.hp <= 0 || !env.sheltered(me.pos) ||
      p.bases?.[baseKey(env.sys.id,env.planet.id)] !== b) return 'Enter your shelter first';
  const c = p.crew.find(member => member.id === id);
  if (!c || c.injured || c.wing || c.away || mode.party?.some(a => a.npc === c)) return 'Choose healthy ship crew';
  const current = operator(p,b), recall = job === 'recall';
  if (b.route?.flight) return 'Wait for the scheduled delivery to arrive';
  if (shipment(p,b)?.flight) return 'Collect payment or abandon the shipment before changing duty';
  if ((current && current !== c) || (c.posting && c !== current) || (recall && current !== c) ||
      (!recall && !Object.hasOwn(posts,job))) return 'Post unavailable';
  if (job === c.posting?.job) return 'Already on duty';

  const previous = c.posting, since = b.since, oldPeriod = drillPeriod(c);
  if (recall) delete c.posting;
  else c.posting = { key:baseKey(b.system,b.planet), job };
  // Carry fractional drill progress across shift changes, even at the cap.
  if (b.drill && oldPeriod !== drillPeriod(c)) {
    const cycles = Math.min(8,(p.time-since)/oldPeriod);
    b.since = p.time - cycles*drillPeriod(c);
  }
  if (!game.save(false)) {
    if (previous) c.posting = previous;
    else delete c.posting;
    if (b.drill) b.since = since;
    return 'Could not save · duty unchanged';
  }
  game.statsChanged();
  env.watch.sync();
  return null;
}

export const manifest = m => m.freight.map(l => l.qty+' × '+l.label).join(' + ');
export function freightStatus(p,m) {
  const b = p.bases?.[baseKey(m.sysId,m.planetId)];
  if (!b) return 'Build a shelter';
  if (m.flight) {
    const left = Math.ceil(m.flight.arrive-p.time);
    return left > 0 ? 'Courier inbound · '+left+'s' : 'Delivered · collect payment';
  }
  if (!operator(p,b)) return 'Post crew at your base';
  const need = m.freight.filter(l => (b.cargo[l.id]||0)<l.qty);
  if (need.length) return 'Stock locker · '+need.map(l=>l.label+' '+(b.cargo[l.id]||0)+'/'+l.qty).join(' · ');
  return 'Launch courier at your base';
}

// The shipment is a reservation against the locker. Nothing is copied into
// the hold. Cancellation releases the reservation, including after a reload.
export function launch(game,id) {
  const {player:p, mode} = game, {env,me} = mode, b = env?.base;
  const m = shipment(p,b), c = operator(p,b);
  if (mode.kind !== 'ground' || mode.intro || me.hp <= 0 || !b || !env.sheltered(me.pos) ||
      p.bases?.[baseKey(env.sys.id,env.planet.id)] !== b || !m || m.id !== id || m.flight ||
      !env.towns.some(t => t.id === m.townId)) return 'Shipment unavailable';
  if (b.route?.flight) return 'Courier already in flight';
  if (!c || c.injured || m.freight.some(l => !(b.cargo[l.id] >= l.qty))) return freightStatus(p,m);
  const previous = p.trackedLocal;
  m.flight = { start:p.time, arrive:p.time+(c.posting.job === 'dispatch' ? 30 : 60), crew:c.id };
  p.trackedLocal = id;
  if (!game.save(false)) {
    delete m.flight;
    p.trackedLocal = previous;
    return 'Could not save · launch cancelled';
  }
  mode.trackSupplier = null;
  mode.trackBase = false;
  return null;
}
