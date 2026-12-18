import { crewView } from './crew-view.js';
import { posts } from './base-duty.js';
import { PACK_LIMIT } from './refit.js';
import { NPC_ROLES, TIERS } from './data.js';
import { npcLine } from './gen/universe.js';
import { RNG } from './rng.js';
import { assign, checkIn, canCheckIn, duty, duties, gear, grades, issue, morale, orders, rank, thresholds, trust } from './crew.js';
import { command } from './away.js';

const stories = {
  pilot: 'I flew mail through dust rings. I still count the gaps between rocks when I can’t sleep.',
  soldier: 'My first captain brought everyone home from a boarding that went wrong. That’s the standard I hold us to.',
  engineer: 'I grew up beside a salvage yard. I could tell a good reactor from a bad one by the pitch of its hum.',
  gunner: 'I used to clear debris from shipping lanes. Picking out a target is easy. Knowing when to let it go takes practice.',
  scientist: 'I keep a sample from every world I study. The first one was a handful of sand from home.',
  smuggler: 'I ran medicine through a blockade once. The customs officer helped me unload it.',
  merchant: 'My family traded water on a dry moon. A fair price bought us a berth in every port.',
  medic: 'I trained on a hospital ship. When the power failed, we finished a shift under the light of a blue giant.',
};

export const fieldMode = game => game.modes.find(m => m.kind === 'ground' || m.kind === 'interior');
const role = c => NPC_ROLES.find(r => r.id === c.role);
const post = c => c.posting ? 'Base' : c.wing ? 'Wing' : c.away ? 'Away' : 'Ship';
function button(key, label, selected = false, disabled = false) {
  return '<button data-a="crew" data-v="' + key + '" aria-pressed="' + selected + '" ' + (disabled ? 'disabled' : '') + '>' + label + '</button>';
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
      <h2>${esc(c.name)} <small>${esc(c.speciesName || '')} · ${role(c).name} · Lv ${c.level}</small></h2>
      <div class="up">${status} · ${Math.ceil(100 * (c.condition ?? 1))}% health</div>
      <div class="muted">${esc(summary)} · ${station ? 'Paused bonus' : 'Ship bonus'} · ${role(c).crew.label}</div>
      <div class="teamstats"><span>${grades[r]} · ${xp}${r < 3 ? ' / ' + thresholds[r+1] : ''} XP</span>
        <span>Trust ${trust(c)}%</span><span>Morale ${morale(c)}%</span></div>
      <p class="small">Earn XP from contracts, fights, caches and mining. Trust and morale boost damage.</p>
      ${station ? '<p class="gold">Recall at the shelter to resume ship duty. Your berth and issued kit are reserved.</p>' :
        active ? '<p class="gold">Change posts at your shelter. Return to flight before changing field assignments or equipment.</p>' :
        '<p class="small">Select Ship duty here to make crew available for a post inside a planetary base.</p>'}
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
  const feeling = c.injured ? 'I need a station clinic before I can go back out.' :
    morale(c) < 60 ? 'It’s been a hard run. A quiet watch would help.' :
    trust(c) >= 40 ? 'I know you’ll have my back out there, Captain.' : 'Still learning how you run this ship.';
  const respond = text => {
    ui.dlgText('“' + esc(text) + '”');
    ui.crewView.say(text);
  };
  ui.dialog(c.name, role(c).name + ' · ' + watch.status(c), '“' + esc(voice.greet) + '”', [
    { label: 'What brought you aboard?', fn: () => respond(stories[c.role]) },
    { label: 'How are you holding up?', fn: () => respond(feeling) },
    { label: 'Heard anything?', fn: () => respond(voice.rumor) },
    { label: canCheckIn(c) ? 'Check in · +6 trust, +5 morale' : (rank(c) === 3 ? 'Checked in · Elite' : 'Checked in · earn more field XP'), disabled: !canCheckIn(c),
      fn: () => {
        if (!checkIn(c)) return;
        g.save(false); conversation(ui, c, esc);
        respond('Thanks for making the time. I’ll look out for the others.');
      } },
    { label: 'Crew assignments', fn: () => { ui.crewIndex = g.player.crew.indexOf(c); ui.openMenu('crew'); } },
    { label: 'Carry on', fn: () => ui.close() },
  ]);
  ui.overlay.querySelector('.dlg').classList.add('crew-dialog');
  ui.crewView = crewView(g,c);
  ui.crewView.say(voice.greet);
}

export function manage(ui, key) {
  const g = ui.game, p = g.player, [index, action, value] = key.split('/');
  const c = p.crew[+index];
  if (!c || ui.modal !== 'menu') return;
  ui.crewIndex = +index;
  const refresh = () => ui.openMenu('crew');
  if (action === 'view') return refresh();
  if (action === 'talk') return ui.crewTalk(c);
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
