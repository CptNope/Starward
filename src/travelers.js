// Travelers: people of every species out on the surface, away from the towns. Prospectors,
// hunters, pilgrims, researchers, traders and the occasional stranded spacer. Each has
// something to offer once per landing.
import * as THREE from 'three';
import { genNPC } from './gen/universe.js';
import { COMMODITIES } from './gen/items.js';
import { speciesCount } from './fauna.js';

export const KINDS = {
  prospector: { title: 'Prospector', role: 'engineer' },
  hunter: { title: 'Hunter', role: 'soldier' },
  pilgrim: { title: 'Pilgrim', role: 'scientist' },
  researcher: { title: 'Xenobiologist', role: 'scientist' },
  trader: { title: 'Wandering trader', role: 'merchant' },
  stranded: { title: 'Stranded spacer', role: 'pilot' },
};

// Spawn specs for the travelers on this landing. Any species, mostly unaligned.
export function travelerSpecs(U, r, level, count, spot, hostileTo) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const at = spot();
    if (!at) continue;
    const kind = r.weighted([['prospector', 2], ['hunter', 2], ['pilgrim', 1.4], ['researcher', 1.6], ['trader', 1.6]]);
    const friendly = U.factions.filter(f => f.ideology !== 'pirate' && !hostileTo(f.id));
    const faction = r.chance(0.55) || !friendly.length ? null : r.pick(friendly).id;
    const group = kind === 'pilgrim' ? r.int(2, 3) : kind === 'hunter' ? r.int(1, 2) : 1;
    for (let k = 0; k < group; k++) {
      const npc = genNPC(U, r, { faction, role: KINDS[kind].role, level, speciesId: r.int(0, U.species.length - 1) });
      out.push({ kind: 'npc', npc, level: npc.level, team: 'p', aggro: 0, traveler: kind, roam: 22,
        pos: new THREE.Vector3(at.x + r.range(-3, 3), 0, at.z + r.range(-3, 3)) });
    }
  }
  return out;
}

export function strandedSpec(U, r, level, pos) {
  const npc = genNPC(U, r, { faction: null, role: 'pilot', level, speciesId: r.int(0, U.species.length - 1) });
  return { kind: 'npc', npc, level: npc.level, team: 'p', aggro: 0, traveler: 'stranded', stationary: true, pos };
}

// Extra dialog buttons for a traveler. `say` replaces the dialog text.
export function travelerOptions(game, foot, actor, say, esc) {
  const kind = actor.traveler, P = game.player, lvl = foot.env.level, out = [];
  if (!kind) return out;
  const done = actor._helped;
  const once = (label, fn) => out.push({ label, disabled: done, fn: () => { if (actor._helped) return; actor._helped = true; fn(); } });
  if (kind === 'researcher') {
    const here = Object.keys(P.xeno || {}).filter(k => k.startsWith(`${foot.env.sys.id}/${foot.env.planet.id}/`)).length;
    once(`Share your species data (${here} from this world)`, () => {
      if (!here) { actor._helped = false; return say('“Nothing from this world yet? Get close to the wildlife and your scanner logs it.”'); }
      const cr = here * (60 + lvl * 15);
      game.addCredits(cr, 'species data'); game.addXP(10 * here, null);
      say(`“Fascinating. ${here} species from one world!” (+${cr} cr) You have ${speciesCount(P)} species catalogued in all.`);
    });
  }
  if (kind === 'hunter') {
    const have = P.cargo.bio || 0, price = Math.round(COMMODITIES.find(c => c.id === 'bio').base * 1.5);
    once(`Sell Xeno Biomatter (${Math.min(have, 8)} × ${price} cr)`, () => {
      const n = Math.min(have, 8);
      if (!n) { actor._helped = false; return say('“Bring me hides and glands from the local wildlife. I pay better than the stations.”'); }
      P.cargo.bio -= n; game.addCredits(n * price, 'biomatter'); game.progress?.('trader', null, n);
      say(`“Good, clean cuts.” (+${n * price} cr)`);
    });
  }
  if (kind === 'prospector') {
    once('Seen anything worth digging up?', () => {
      const me = foot.me.pos;
      const spots = [...foot.crates.filter(c => !c.opened).map(c => c.pos), ...foot.deposits.filter(d => d.remaining !== 0).map(d => d.pos), ...(foot.env.pois || []).filter(p => !p.used).map(p => p.pos)];
      if (!spots.length) return say('“Picked clean, this rock. Try another world.”');
      const t = spots.reduce((a, b) => a.distanceTo(me) < b.distanceTo(me) ? a : b);
      const bearing = Math.atan2(t.x - me.x, -(t.z - me.z)), dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
      const dir = dirs[Math.round(((bearing + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
      for (const p of foot.env.pois || []) p.revealed = true;
      say(`“About ${Math.round(t.distanceTo(me))} metres ${dir}. I've marked a few more spots on your radar.”`);
    });
  }
  if (kind === 'pilgrim') {
    once('What brings you out here?', () => {
      game.addXP(15 + lvl * 3, null);
      if (Math.random() < 0.35) { game.precursorClue?.('The pilgrims told you where the old bells ring'); say('“We follow the old bells. One rings out past the rim, if you know how to listen.”'); }
      else say('“We walk to every world the first ones touched. This one remembers them, a little.” (+XP)');
    });
  }
  if (kind === 'stranded') {
    once('I’ll radio your people', () => {
      const cr = 150 + lvl * 60;
      game.addCredits(cr, 'rescue reward'); game.addXP(30 + lvl * 8, 'Spacer rescued');
      if (foot.env.log) foot.env.log.rescued = true;
      actor.stationary = false; actor.traveler = null;
      say(`“You’re a lifesaver. My crew sent this for your trouble.” (+${cr} cr)`);
    });
  }
  return out;
}

export const travelerTitle = a => a.traveler ? KINDS[a.traveler]?.title : null;
