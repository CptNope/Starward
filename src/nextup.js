// Captain's log "Next up": a short, always-current list of things worth doing from where you
// are. It reads the game state only; nothing here changes the save.
import { skyLog, skyKey, skyTally } from './sky.js';
import { templeLog, templeKey, goal } from './temple.js';
import { BEDS, ripeCount } from './garden-rules.js';
import { surveyNow } from './world-survey.js';
import { titanLine, angry } from './titans.js';
import { BIOMES } from './data.js';
import { dist, getSystem } from './gen/universe.js';
import { shipStats } from './player.js';
import { tracks, count, rank } from './career.js';
import { EVENTS, hoursLeft } from './events.js';
import { frontLabel, frontsNear, WAR_DAY } from './war.js';
import { serving, rankOf } from './commission.js';
import { orderText, minutesLeft } from './orders.js';
import { searchRing, trail, riftOpen, riftSystem, BEACONS } from './precursor.js';
import { riftState } from './rift.js';
import { POI } from './pois.js';
import { KINDS } from './travelers.js';
import { questLine } from './camps.js';
import { HAPPENINGS } from './happenings.js';
import { reefLog, reefKey, reefTally } from './reef.js';
import { caveLog, caveKey } from './cavern.js';
import { runLimits } from './skimmer.js';
import { roster } from './fishing.js';
import { caught } from './fishing-rules.js';
import { SPACE_KINDS, isLogged } from './spacelife.js';
import { CURIOS } from './curios.js';
import { limits, MEDALS } from './races.js';
import { stage, storyOf, goalText } from './crew-stories.js';

const ly = d => d < 0.1 ? 'here' : d.toFixed(1) + ' ly';
const minutes = (p, e) => {
  const m = Math.round(hoursLeft(p, e) * WAR_DAY / 60);
  return m < 2 ? 'ending soon' : '~' + m + ' min left';
};

// Each suggestion: { icon, text, sub, color, score, sys }. Higher score shows first.
export function suggestions(game) {
  const P = game.player, U = game.U;
  if (!P || !U) return [];
  const here = U.systems[P.systemId], range = shipStats(P).jumpRange, mode = game.modes[0];
  const out = [];
  const add = (score, icon, text, sub, color, sys) => out.push({ score, icon, text, sub, color, sys });

  // The Rift and the Precursor trail.
  if (mode?.rift) add(110, '◉', 'Void Rift', mode.rift.label || 'Tier ' + mode.rift.depth, '#b98bff');
  const beacon = mode?.kind === 'space' && mode.signals?.find(s => s.beacon && s.mesh);
  if (beacon) add(88, '◬', 'Attune the Precursor beacon', 'Follow the marker · E within 400 m for 8 s', '#7ff3ff', P.systemId);
  else {
    const ring = searchRing(U, P);
    if (ring) {
      const near = U.systems.reduce((a, b) => Math.hypot(b.x - ring.x, b.y - ring.y) < Math.hypot(a.x - ring.x, a.y - ring.y) ? b : a);
      const d = dist(here, U.systems[ring.id]);
      add(ring.exact ? Math.max(36, 48 - d) : 36, '◬', `Precursor beacon ${trail(P).found.length + 1}/${BEACONS}`,
        ring.exact ? `At ${U.systems[ring.id].name} · ${ly(d)}` : `Within ${ring.radius} ly of ${near.name} · scan anomalies to narrow it`, '#7ff3ff', ring.exact ? ring.id : near.id);
    }
  }
  if (riftOpen(U, P) && !mode?.rift) {
    const id = riftSystem(U), d = dist(here, U.systems[id]);
    add(id === P.systemId ? 80 : 24, '◉', id === P.systemId ? 'Void Rift gate in this system' : 'Void Rift at ' + U.systems[id].name, `${ly(d)} · best tier ${riftState(P).best}`, '#b98bff', id);
  }

  const deck = game.mode?.kind === 'concourse' ? game.mode.env : null;
  if (deck) {
    const e = deck.errand;
    if (!e.paid) add(e.on ? 92 : 70, '!', e.on ? deck.objective() : `${deck.folk.giver.name} needs a hand`, e.on ? 'On this concourse' : 'Near the dock gate', '#ffd34d');
    if (!P.arcade?.[P.systemId + '/' + deck.station.id]) add(40, '▲', 'Beat the Rockfall record', 'The purple cabinet by the shops', '#ff8ae0');
  }
  const S = surveyNow(game);
  if (S && !S.mastered && S.next) add(S.of - S.n <= 2 ? 57 : 30, '☑', `World survey: ${S.n}/${S.of}`, S.next.label, '#ffd98a');
  if (game.mode?.kind === 'temple') add(72, '◈', goal(game.mode.env, game.mode), 'Stuck? Ask for help at the sealed door', '#7ff3ff');
  if (game.mode?.kind === 'sky') {
    const env = game.mode.env, [n, of] = skyTally(P, env), left = env.rings.filter(o => !o.got).length;
    if (!env.stone.taken) add(66, '❖', 'Take the skystone', 'Follow the updrafts to the highest isle', '#bfe8ff');
    if (n < of) add(60, '◎', `Sky life: ${n}/${of} met`, 'Glide up close to each kind', '#9fe8b0');
    if (left) add(54, '◯', 'Wind rings', `${left} left, on the glide between isles`, '#ffe07a');
  }
  if (game.mode?.kind === 'reef') {
    const m = game.mode, env = m.env, [n, of] = reefTally(P, env), clams = env.clams.filter(o => !o.taken).length;
    if (m.air < .25) add(99, '○', 'Get some air', env.iced ? 'Find a bubbling vent, or the hole you came down' : 'Find a bubbling vent or swim to the surface', '#ff8f5a');
    if (!env.great.taken) add(66, '❖', 'Take the great pearl', 'In the trench. Things hunt there', '#cfeaff');
    if (n < of) add(60, '◎', `Reef life: ${n}/${of} met`, 'Swim up close to each kind', '#9fe8b0');
    if (clams) add(54, '◒', 'Pearls', `${clams} clams left. Grab when they open`, '#ffd6ee');
  }
  // The garden: something ripe is worth a trip, and seeds want a bed.
  const plots = Object.values(P.bases || {}).filter(b => b.garden), ready = plots.map(b => [b, ripeCount(b, P.time || 0)]).filter(([, n]) => n).sort((a, b) => dist(here, U.systems[a[0].system]) - dist(here, U.systems[b[0].system]))[0];
  if (ready) { const [b, n] = ready, d = dist(here, U.systems[b.system]); add(d < .1 ? 58 : 50 - Math.min(20, d), '❀', `Garden ready on ${b.name}`, `${n} plant${n > 1 ? 's' : ''} to harvest or cross · ${ly(d)}`, '#9fe8b0', b.system); }
  else if (P.seeds?.length) { const b = plots.find(b => b.system === P.systemId && (b.beds || []).filter(Boolean).length < BEDS); if (b) add(41, '❀', `Plant a seed on ${b.name}`, 'There’s an empty bed at your base', '#9fe8b0', b.system); else if (!plots.length) add(23, '❀', 'You have seeds to plant', Object.keys(P.bases || {}).length ? 'Add solar and grow beds to your base' : 'Build a base, then add solar and grow beds', '#9fe8b0'); }
  // On a planet: species still to log, places to explore, people to meet.
  const foot = ['ground', 'cavern'].includes(game.mode?.kind) ? game.mode : null;
  if (foot?.env?.roster) {
    const env = foot.env, logged = env.roster.filter(sp => P.xeno?.[sp.key]).length;
    if (logged < env.roster.length) add(52, '◎', `Species here: ${logged}/${env.roster.length} catalogued`, 'Get within 14 m of an animal to log it', '#9fe8b0');
    const me = foot.me.pos, open = (env.pois || []).filter(o => o.pos && !o.used && !['spring', 'cave', 'heart', 'pool', 'hole', 'lift', 'temple'].includes(o.kind));
    const cave = (env.pois || []).find(o => o.kind === 'cave' && o.pos), heart = (env.pois || []).find(o => o.kind === 'heart' && !o.used);
    if (cave && !caveLog(P, caveKey(env.sys, env.planet)).heart) add(45, '◗', 'Cavern below', `${Math.round(cave.pos.distanceTo(me))} m · a heartstone waits at the bottom`, '#ffc26a');
    const hole = (env.pois || []).find(o => o.kind === 'hole' && o.pos);
    const lift = (env.pois || []).find(o => o.kind === 'lift' && o.pos);
    if (lift && !skyLog(P, skyKey(env.sys, env.planet)).crown) add(42, '⇧', 'Updraft', `${Math.round(lift.pos.distanceTo(me))} m · isles above the clouds, and a skystone`, '#e8f4ff');
    const gate = (env.pois || []).find(o => o.kind === 'temple' && o.pos);
    if (gate && !templeLog(P, templeKey(env.sys, env.planet)).vault) add(44, '◈', 'Precursor temple', `${Math.round(gate.pos.distanceTo(me))} m · three sealed halls and a vault of stars`, '#7ff3ff');
    if (hole && !reefLog(P, reefKey(env.sys, env.planet)).pearl) add(43, '◉', 'Blue hole', `${Math.round(hole.pos.distanceTo(me))} m · a reef and a great pearl below`, '#6ae0ff');
    if (heart) add(60, '❖', 'Find the heartstone', foot.actors.some(a => a.guardian && a.alive) ? 'Something large sleeps beside it' : 'The guardian is down. Take it', '#ffc26a');
    if (open.length) {
      const o = open.reduce((a, b) => a.pos.distanceTo(me) < b.pos.distanceTo(me) ? a : b);
      add(46, POI[o.kind].mark, o.kind === 'forage' ? 'Harvest ' + o.name : POI[o.kind].label, `${Math.round(o.pos.distanceTo(me))} m · ${open.length} to explore here`, POI[o.kind].color);
    }
    const won = P.runs?.[foot.run?.key]?.medal || 0, glass = foot.glass?.list.filter(o => !o.got).length;
    if (foot.run && won < 3) add(34, '◠', foot.run.name, `${won ? MEDALS[won] + ' held · ' : ''}Gold in ${runLimits(foot.run.length).gold.toFixed(0)} s on the skimmer`, '#7dffb0');
    if (glass) add(20, '✦', 'Starglass', `${glass} of ${foot.glass.list.length} left on this world`, '#ffd98a');
    const pool = (env.pois || []).filter(o => o.kind === 'pool' && o.pos).sort((a, b) => a.pos.distanceTo(me) - b.pos.distanceTo(me))[0];
    if (pool) { const all = roster(env), left = all.filter(f => !caught(P, f)); if (left.length) add(left.length === 1 ? 44 : 22, '≈', left.length === 1 ? `${left[0].name} is in this water` : 'Fishing pool', `${Math.round(pool.pos.distanceTo(me))} m · ${all.length - left.length}/${all.length} caught`, '#7fd8ff'); }
    if (foot.titan) { const T = foot.titan, L = titanLine(P, T); if (angry(T)) add(97, '◆', T.state === 'kneel' ? `Strike ${T.spec.name}’s heart` : `Break ${T.spec.name}’s knees`, 'Run from the red rings, jump the shockwave', '#ff8f5a'); else if (L) add(T.amber.visible ? 49 : 26, '◆', L[0], `${Math.round(T.pos.distanceTo(me))} m · ${L[1]}`, '#ffcf7a'); }
    const H = foot.happening;
    if (H && !H.over && H.label) { const T = HAPPENINGS[H.type]; add(96, T.mark, T.name, H.label, T.color); }
    const q = foot.campQuest, camp = env.camp;
    if (camp?.pos) {
      const d = Math.round(camp.pos.distanceTo(me));
      if (q && !q.paid) add(q.done ? 75 : 58, '⛺', q.done ? 'Return to the camp elder' : questLine(q), `Nomad camp · ${d} m`, '#ffb05a');
      else if (!q) add(44, '⛺', 'Nomad camp', `${d} m · the elder has work, and the fire restores you`, '#ffb05a');
    }
    if (P.pet && !foot.actors.some(a => a.pet && a.alive)) add(12, '♥', `${P.pet.name} is resting`, 'Back on your next landing', '#9fe8b0');
    const tame = foot.actors.find(a => a.alive && a.kind === 'creature' && a.team === 'n' && a.temper !== 'giant' && a.pos.distanceTo(me) < 40);
    if (!P.pet && tame) add(36, '♥', `Tame the ${tame.name}`, (P.cargo.bio || 0) >= 2 ? 'Walk up to it and press E (sneaking helps)' : 'Needs 2 Xeno Biomatter: hunt or harvest some', '#9fe8b0');
    const tr = foot.actors.filter(a => a.alive && a.traveler && !a._helped);
    if (tr.length) {
      const t = tr.reduce((a, b) => a.pos.distanceTo(me) < b.pos.distanceTo(me) ? a : b);
      add(40, '☺', `Talk to ${t.npc.name}`, `${KINDS[t.traveler].title} · ${t.npc.speciesName} · ${Math.round(t.pos.distanceTo(me))} m`, '#7ee08a');
    }
  }

  // What's happening right here.
  const st = mode?.kind === 'space' && mode.event && !mode.event.over ? mode.event : null;
  if (st) { const T = EVENTS[st.ev.type]; add(100, T.mark, T.name, st.label, T.color, P.systemId); }

  const active = P.missions.filter(m => !m.done);
  for (const m of active) {
    const d = U.systems[m.sysId] ? dist(here, U.systems[m.sysId]) : 0;
    const prog = m.type === 'war' ? ` · ${m.count || 0}/${m.need}` : '';
    add(d < 0.1 ? 90 : 60 - d, '◆', m.title, (d < 0.1 ? m.townName || 'In this system' : `${m.sysName} · ${ly(d)}`) + prog, '#ffd34d', m.sysId);
  }

  const f = P.war?.fronts.find(x => x.sys === P.systemId);
  if (f) {
    const L = frontLabel(U, f);
    add(85, '⚔', 'Contested system', `${L.text} · shoot either side to tip it`, '#ffb05a', f.sys);
  }

  // Events near you, soonest-reachable first. Only the nearest two rank high so the list stays varied.
  const evs = (P.events || []).filter(e => !e.done && !e.failed && !(st && st.ev === e))
    .map(e => ({ e, d: dist(here, U.systems[e.sysId]) })).sort((a, b) => a.d - b.d);
  for (const [i, { e, d }] of evs.entries()) {
    const T = EVENTS[e.type];
    add((d <= range ? 70 - d : 40 - d) - (i >= 2 ? 40 : 0), T.mark, T.name + ' · ' + e.sysName, `${ly(d)}${d > range ? ' (out of range)' : ''} · ${minutes(P, e)}`, T.color, e.sysId);
  }

  // A nearby front, with a nudge toward war contracts.
  const war = frontsNear(U, P, P.systemId, 12).find(x => x.f.sys !== P.systemId);
  if (war) {
    const L = frontLabel(U, war.f);
    add(45 - war.d, '⚔', 'Front at ' + U.systems[war.f.sys].name, `${ly(war.d)} · ${L.att.name} ${L.pct}% · war contracts at their stations`, '#ffb05a', war.f.sys);
  }

  // A rival in the system right now tops everything.
  const rivalShip = mode?.kind === 'space' && mode.ships?.find(s => s.alive && s.rivalId && !s.disabled);
  if (rivalShip) add(98, '☠', 'Rival: ' + rivalShip.name, 'Hunting you in this system', '#ff5a8a', P.systemId);
  else if (P.rivals?.length) add(16, '☠', `${P.rivals.length} rival${P.rivals.length > 1 ? 's' : ''} hunting you`, P.rivals.map(r => r.name).join(', '), '#ff5a8a');

  const c = serving(P);
  if (c) {
    const R = rankOf(c.merit);
    add(30, '★', `${R.name} · ${c.merit}/${R.next} merit`, `Fight the ${U.factions[c.fac].name}'s enemies`, '#ffd34d');
  }

  const open = (P.orders?.list || []).filter(o => !o.done).sort((a, b) => b.got / b.need - a.got / a.need)[0];
  if (open) add(34 + 20 * open.got / open.need, '◇', `Order: ${orderText(open)}`, `${open.got}/${open.need} · ${minutesLeft(P)} min left`, '#ffd34d');

  // One crew story at a time: someone waiting to talk beats a chapter in progress.
  const tales = P.crew.map(c => ({ c, st: stage(P, c) }));
  const wait = tales.find(t => ['ready', 'offer', 'lost'].includes(t.st)), going = tales.find(t => t.st === 'active');
  if (wait) add(49, '☺', `${wait.c.name} wants a word`, 'Open Crew to hear their story', '#ffd34d');
  else if (going) add(25 + 15 * going.c.story.got / going.c.story.need, '☺', `${going.c.name}: ${storyOf(going.c).title}`, `${goalText(going.c.story.kind, going.c.story.need)} · ${going.c.story.got}/${going.c.story.need}`, '#ffd34d');

  if (P.skillPoints) add(55, '★', `${P.skillPoints} skill point${P.skillPoints > 1 ? 's' : ''} to spend`, 'Press K', '#ffd34d');

  const call = mode?.kind === 'space' && mode.encounter;
  if (call && !call.over && call.told) add(97, '📡', `${call.s.name} is hailing you`, 'Press E within 900 m to answer', call.S.color, P.systemId);
  if (mode?.kind === 'space' && mode.ark && !mode.ark.log.done && !mode.rift) add(mode.ark.inside ? 90 : 48, '⬢', mode.ark.inside ? `Inside the ${mode.ark.name}` : `Ark adrift: the ${mode.ark.name}`, mode.ark.fire ? 'Get out!' : mode.ark.inside ? 'Reach the reactor and break its clamps' : `${(mode.ark.root.position.distanceTo(mode.player.pos) / 1000).toFixed(1)} km · fly inside and take its reactor`, '#ffb45a', P.systemId);
  // Open space: unlogged animals, things adrift, then the local race. Only the first of these
  // ranks high, so they never crowd out the longer trails.
  if (game.mode?.kind === 'space' && mode.life && !mode.rift) {
    const me = mode.player.pos, km = d => (d / 1000).toFixed(1) + ' km';
    const h = mode.life.herds.filter(x => x.kind !== 'lurker' && !isLogged(P, x)).sort((a, b) => a.d - b.d)[0];
    if (h) add(47, '◎', 'Unknown life signs', `${SPACE_KINDS[h.kind].label} · ${km(h.d)} · scan it with E`, h.T.color, P.systemId);
    const adrift = mode.curios.filter(c => !c.taken).sort((a, b) => a.pos.distanceTo(me) - b.pos.distanceTo(me));
    if (adrift.length) add(h ? 14 : 43, CURIOS[adrift[0].kind].mark, CURIOS[adrift[0].kind].label, `${km(adrift[0].pos.distanceTo(me))} · ${adrift.length} adrift in this system`, CURIOS[adrift[0].kind].color, P.systemId);
    const won = P.races?.[P.systemId]?.medal || 0;
    if (mode.race && won < 3) add(h || adrift.length ? 13 : 38, '◯', mode.race.name, `${won ? MEDALS[won] + ' held · ' : ''}Gold in ${limits(mode.race.length, mode.player.st.speed).gold.toFixed(0)} s`, '#7dffb0', P.systemId);
  }

  // Unvisited worlds in this system, new biomes first.
  if (game.mode?.kind === 'space') {
    const det = getSystem(U, P.systemId), seen = P.career?.biomes || [];
    const fresh = det.planets.filter(pl => !P.explored?.[P.systemId + '/' + pl.id]);
    const novel = fresh.find(pl => !seen.includes(pl.biome));
    const pl = novel || fresh[0];
    if (pl) add(novel ? 50 : 22, '◎', 'Land on ' + pl.name, (BIOMES.find(b => b.id === pl.biome)?.name || pl.biome) + (novel ? ' · new biome' : ' · unexplored'), '#9fd8ff', P.systemId);
  }

  // The career track closest to its next rank.
  let best = null;
  for (const [id, t] of Object.entries(tracks)) {
    const r = rank(P, id), n = count(P, id), goal = r < 3 ? t.goals[r] : t.step ? t.goals[2] + (Math.floor((n - t.goals[2]) / t.step) + 1) * t.step : null;
    if (!goal) continue;
    const frac = n / goal;
    if (!best || frac > best.frac) best = { id, t, n, goal, frac, reward: r < 3 ? t.rewards[r] : 'a renown star' };
  }
  if (best) add(18 + best.frac * 20, '▲', `${best.t.name} ${best.n}/${best.goal}`, `${best.t.task} · next: ${best.reward}`, '#b8e0ff');

  // Unexplored stars within reach.
  const unseen = U.systems.filter(s => !P.discovered.includes(s.id) && dist(here, s) <= range).sort((a, b) => dist(here, a) - dist(here, b));
  if (unseen.length) add(20, '✧', `${unseen.length} undiscovered star${unseen.length > 1 ? 's' : ''} in range`, `Nearest: ${unseen[0].name} · ${ly(dist(here, unseen[0]))}`, '#cfe6ff', unseen[0].id);

  if (!active.length && game.mode?.kind === 'space' && getSystem(U, P.systemId).stations.length)
    add(30, '⌂', 'Pick up contracts', 'Dock at a station for its mission board', '#9fd8ff');

  // On a planet, what's around you matters more than what's a jump away.
  if (foot) for (const o of out) if (o.sys !== undefined && o.sys !== P.systemId) o.score -= 30;
  return out.sort((a, b) => b.score - a.score);
}
