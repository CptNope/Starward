import { lines } from './voice-cues.js';
import { posts } from './base-duty.js';
import { PACK_LIMIT } from './refit.js';
import { NPC_ROLES, TIERS } from './data.js';
import { npcLine } from './gen/universe.js';
import { RNG } from './rng.js';
import { assign, checkIn, canCheckIn, duty, duties, gear, grades, issue, morale, orders, rank, thresholds, trust } from './crew.js';
import { command } from './away.js';
import { stage, begin, closeChapter, storyOf, goalText, loyal, TRUST } from './crew-stories.js';

export const fieldMode = game => game.modes.find(m => m.kind === 'cavern') || game.modes.find(m => m.kind === 'ground' || m.kind === 'interior');
const role = c => NPC_ROLES.find(r => r.id === c.role);
const post = c => c.posting ? 'Base' : c.wing ? 'Wing' : c.away ? 'Away' : 'Ship';
function button(key, label, selected = false, disabled = false) {
  return '<button data-a="crew" data-v="' + key + '" aria-pressed="' + selected + '" ' + (disabled ? 'disabled' : '') + '>' + label + '</button>';
}

// The personal story block on a crew member's page.
function storyBlock(p, c, i, esc) {
  const s = c.story, st = stage(p, c), S = storyOf(c), ch = (s?.ch || 0) + 1;
  const started = st !== 'locked' && st !== 'offer' || ch > 1;
  const line = { locked: 'They keep to themselves. Reach ' + TRUST[ch - 1] + '% trust to hear ' + (ch > 1 ? 'more.' : 'what they’re carrying.'),
    offer: 'They have something to tell you.', ready: 'They want to talk about what happened.',
    active: s?.kind ? goalText(s.kind, s.need) + ' · ' + s.got + '/' + s.need : '',
    hunt: 'The showdown is marked on the galaxy map.', lost: 'You let the trail go cold. It isn’t too late.',
    done: '“' + S.end + '”' }[st];
  const label = { offer: 'Hear them out', ready: 'Talk it over', lost: 'Pick up the trail' }[st];
  return '<h3>' + (started ? esc(S.title) : 'Personal story') + ' <small>' + (st === 'done' ? 'loyal · ship bonus doubled' : 'chapter ' + ch + ' of 3') + '</small></h3><p class="small">' + esc(line) + '</p>' +
    (st === 'active' ? '<progress value="' + s.got + '" max="' + s.need + '"></progress>' : '') + (label ? '<div class="teamrow">' + button(i + '/story', label) + '</div>' : '');
}

function tellStory(ui, c, esc) {
  const g = ui.game, p = g.player, back = () => ui.openMenu('crew');
  const after = closeChapter(p, c);
  const next = after ? null : begin(g.U, p, c);
  if (!after && !next) return back();
  g.save(false);
  const more = after && stage(p, c) === 'offer';
  ui.dialog(c.name, storyOf(c).title, '“' + esc(after || next.text) + '”' + (next ? '<p class="gold">' + esc(next.goal) + '</p>' : '<p class="muted">Trust +8</p>'), [
    ...(more ? [{ label: 'And then?', fn: () => tellStory(ui, c, esc) }] : []),
    ...(next?.mission ? [{ label: 'Show on map', fn: () => ui.handlers.mapto.call(ui, next.mission.sysId) }] : []),
    { label: 'Back to crew', fn: back },
  ], c);
}

export function crewPage(ui, esc) {
  const g = ui.game, p = g.player, active = fieldMode(g);
  const team = active?.party || [], roster = p.crew;
  if (!roster.length) return '<h3>Crew quarters</h3><p>Hire crew at station bars or talk to friendly travelers. Assign up to two for landings and hostile boardings.</p>';
  const c = roster[ui.crewIndex] || roster[0], i = roster.indexOf(c);
  const r = rank(c), job = duty(c), xp = c.fieldXP || 0;
  const member = team.find(a => a.npc === c);
  const station = c.posting && p.bases?.[c.posting.key];
  const status = station ? esc(station.name)+' · '+posts[c.posting.job][0] : c.injured ? 'Injured · dock for treatment' : member ? orders[active.order] :
    g.mode.env?.watch?.status(c) || (c.wing ? 'Flying escort' : c.away ? 'Ready for deployment' : 'Ship duty');
  const tabs = roster.map((npc, j) => button(j + '/view', esc(npc.name) +
    '<small>' + role(npc).name + ' · ' + (npc.injured ? 'Injured' : post(npc)) + '</small>', c === npc)).join('');
  const edit = (action, label, on = false, disabled = false) => button(i + '/' + action, label, on, disabled || !!active || !!station);
  const dutyButtons = Object.entries(duties).map(([id, [label]]) => edit('duty/' + id, label, job === id)).join('');
  const commandButtons = Object.entries(orders).map(([k,v]) => button(i + '/order/' + k, v, active?.order === k)).join('');
  const loadout = ['pweapon','suit'].map(k => {
    const item = k === 'pweapon' ? gear(c) : c.kit?.suit;
    const label = item ? '<span style="color:' + TIERS[item.tier].color + '">' + esc(item.name) + '</span>' : 'Standard issue';
    return '<div class="gearline"><div><small>' + (k === 'suit' ? 'Suit' : 'Weapon') + ' · </small>' + label + '</div>' + edit('kit/' + k, k === 'suit' ? 'Change suit' : 'Change weapon') + '</div>';
  }).join('');
  const summary = (c.traits || []).join(' · ');
  return `<div class="teamhead"><h3>Away team · ${roster.filter(c => c.away).length} / 2</h3>
    ${team.length ? commandButtons : '<span class="muted">Deploys on planets and hostile boardings. Wing pilots stay in space.</span>'}</div>
    <div class="teamgrid"><nav>${tabs}</nav><section>
      <h2>${loyal(c) ? '★ ' : ''}${esc(c.name)} <small>${esc(c.speciesName || '')} · ${role(c).name} · Lv ${c.level}</small></h2>
      <div class="up">${status} · ${Math.ceil(100 * (c.condition ?? 1))}% health</div>
      <div class="muted">${esc(summary)} · ${station ? 'Paused bonus' : 'Ship bonus'} · ${role(c).crew.label}</div>
      <div class="teamstats"><span>${grades[r]} · ${xp}${r < 3 ? ' / ' + thresholds[r+1] : ''} XP</span>
        <span>Trust ${trust(c)}%</span><span>Morale ${morale(c)}%</span></div>
      <p class="small">Earn XP from contracts, fights, caches and mining. Trust and morale boost damage.</p>
      ${station ? '<p class="gold">Recall at the shelter to resume ship duty. Your berth and issued kit are reserved.</p>' :
        active ? '<p class="gold">Change posts at your shelter. Return to flight before changing field assignments or equipment.</p>' :
        '<p class="small">Select Ship duty here to make crew available for a post inside a planetary base.</p>'}
      ${storyBlock(p, c, i, esc)}
      <h3>Assignment</h3><div class="teamrow">${edit('post/ship','Ship',post(c)==='Ship')}
      ${['away','wing'].map(id => edit('post/'+id, id === 'wing' ? 'Wing pilot' : 'Away team', c[id], c.injured || (!c[id] && roster.filter(o => o[id]).length >= 2))).join('')}</div>
      <h3>Field role</h3><div class="teamrow">${dutyButtons}</div><p class="small">${duties[job][1]}</p>
      ${loadout}
      <div class="teamrow">${g.mode.env?.watch?.members.has(c) && (!station || g.mode.env.sheltered(g.mode.me.pos)) ? button(i + '/talk','Talk') : ''}
      ${edit('dismiss','Dismiss',false,c.kit?.suit || c.kit?.pweapon)}</div>
      ${c.kit?.suit || c.kit?.pweapon ? '<small>Return issued gear before dismissal.</small>' : ''}
    </section></div>`;
}

export function conversation(ui, c, esc) {
  const g = ui.game, watch = g.mode.env?.watch;
  if (!watch?.members.has(c) || (c.posting && !g.mode.env.sheltered(g.mode.me.pos))) return;
  const seed = c.seed + (c.fieldXP || 0);
  const voice = npcLine(g.U, { ...c, faction: c.faction ?? null, traits: c.traits || ['stoic'] },
    new RNG(seed), g.U.systems[g.player.systemId].name);
  const feeling = c.injured ? 'injured' : morale(c)<60 ? 'low' : trust(c)>=40 ? 'trust' : 'newCrew';
  const respond = (key,text=lines[key].text) => {
    ui.dlgText('“' + esc(text) + '”');
    g.comms.dialog(c,key);
  };
  ui.dialog(c.name, role(c).name + ' · ' + watch.status(c), '“' + esc(voice.greet) + '”', [
    { label: 'What brought you aboard?', fn: () => respond(c.role) },
    { label: 'How are you holding up?', fn: () => respond(feeling) },
    { label: 'Heard anything?', fn: () => respond(voice.rumorKey,voice.rumor) },
    { label: canCheckIn(c) ? 'Check in · +6 trust, +5 morale' : (rank(c) === 3 ? 'Checked in · Elite' : 'Checked in · earn more field XP'), disabled: !canCheckIn(c),
      fn: () => {
        if (!checkIn(c)) return;
        g.save(false); conversation(ui, c, esc);
        respond('checkIn');
      } },
    { label: 'Crew assignments', fn: () => { ui.crewIndex = g.player.crew.indexOf(c); ui.openMenu('crew'); } },
    { label: 'Carry on', fn: () => ui.close() },
  ], c);
  g.comms.dialog(c,voice.greetKey);
}

export function manage(ui, key) {
  const g = ui.game, p = g.player, [index, action, value] = key.split('/');
  const c = p.crew[+index];
  if (!c || ui.modal !== 'menu') return;
  ui.crewIndex = +index;
  const refresh = () => ui.openMenu('crew');
  if (action === 'view') return refresh();
  if (action === 'talk') return ui.crewTalk(c);
  if (action === 'story') return tellStory(ui, c, s => String(s).replace(/[&<>"]/g, x => '&#' + x.charCodeAt(0) + ';'));
  if (action === 'order') { command(fieldMode(g), value); return refresh(); }
  if (fieldMode(g) || c.posting) return;
  if (action === 'kit') {
    const give = id => {
      if (ui.dlgButtons !== choices || !issue(p, c, value, id)) return;
      g.save(false); refresh();
    };
    const choices = p.inventory.filter(it => it.kind === value).map(it => ({
      label: it.name + ' · ' + TIERS[it.tier].name + ' · Lv ' + it.level, fn: () => give(it.id),
    }));
    if (c.kit?.[value]) choices.push({ label: 'Return to pack', disabled: p.inventory.length >= PACK_LIMIT, fn: () => give(null) });
    choices.push({ label: 'Back', fn: refresh });
    ui.dialog('Issue equipment', 'Crew · ' + role(c).name, choices.length > 1 ?
      'Equipment moves out of your pack. Swapping returns the previous item.' : 'No matching equipment in your pack.', choices);
    return;
  }
  if (action === 'dismiss') {
    if (c.kit?.pweapon || c.kit?.suit) return;
    return ui.dialog(c.name, 'Leave the crew', 'Dismiss this crew member and lose their ship bonus?', [
      { label: 'Cancel', fn: refresh },
      { label: 'Dismiss', fn: () => {
        if (p.crew[+index] !== c || c.posting) return;
        assign(p, c, 'ship');
        p.crew.splice(+index, 1); g.statsChanged(); g.wingmenChanged(); g.save(false); refresh();
      } },
    ]);
  }
  if (action === 'post') {
    const wasWing = !!c.wing;
    if (!assign(p, c, value)) return;
    if (wasWing !== c.wing) g.wingmenChanged();
  }
  if (action === 'duty' && Object.hasOwn(duties, value)) c.duty = value;
  g.save(false); refresh();
}
