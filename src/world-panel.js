// Menus, map layers and the HUD list for the living galaxy: war fronts, events, renown.
import { dist } from './gen/universe.js';
import { EVENTS, hoursLeft } from './events.js';
import { frontLabel, WAR_DAY } from './war.js';
import { suggestions } from './nextup.js';
import { RANKS, rankOf, serving, enlistBlock, ENLIST_REP, warBonus } from './commission.js';
import { orderText, orderReward, minutesLeft } from './orders.js';
import { factionsAtWar } from './gen/universe.js';
import { searchRing, riftOpen, riftSystem, trail, BEACONS } from './precursor.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
const left = (p, e) => { const m = Math.round(hoursLeft(p, e) * WAR_DAY / 60); return m < 2 ? 'ending soon' : '~' + m + ' min left'; };

// The HUD list under the system name. Touch screens get two lines, others three.
export function nextUpHTML(game, esc, max = 3) {
  const list = suggestions(game).slice(0, max);
  if (!list.length) return '';
  return '<b>Next up</b>' + list.map(s => `<div style="--c:${s.color}"><i>${s.icon}</i><span>${esc(s.text)}<small>${esc(s.sub)}</small></span></div>`).join('');
}

// Missions tab: the full captain's log with map buttons.
export function logHTML(game, esc) {
  const list = suggestions(game).slice(0, 8);
  return '<h3>Next up <small>captain’s log</small></h3><div class="nextlog">' + list.map(s =>
    `<div class="nl" style="--c:${s.color}"><i>${s.icon}</i><div><b>${esc(s.text)}</b><div class="muted">${esc(s.sub)}</div></div>${s.sys !== undefined && s.sys !== game.player.systemId ? `<button data-a="mapto" data-v="${s.sys}">Map</button>` : ''}</div>`).join('') + '</div>';
}

export function eventsHTML(game, esc) {
  const P = game.player, U = game.U, here = U.systems[P.systemId];
  const list = (P.events || []).slice().sort((a, b) => dist(here, U.systems[a.sysId]) - dist(here, U.systems[b.sysId]));
  return '<h3>Galaxy events <small>new ones roll in every ten minutes of play</small></h3>' + (list.length ? list.map(e => {
    const T = EVENTS[e.type], d = dist(here, U.systems[e.sysId]);
    const state = e.done ? '<span class="up">Resolved</span>' : e.failed ? '<span class="down">Failed</span>' : left(P, e);
    return `<div class="mcard ev" style="--c:${T.color}"><div class="mt"><span style="color:${T.color}">${T.mark}</span> ${esc(e.title)}</div><div class="md">${esc(e.desc)}</div><div class="mm">${esc(e.sysName)} · ${d < 0.1 ? 'this system' : d.toFixed(1) + ' ly'} · Lv ${e.level} · ${state}</div>${e.sysId !== P.systemId ? `<button data-a="mapto" data-v="${e.sysId}">Show on map</button>` : ''}</div>`;
  }).join('') : '<div class="empty pad">Nothing nearby right now. Check back soon.</div>');
}

// Factions tab: open fronts and the war news.
export function warHTML(game, esc) {
  const P = game.player, U = game.U, here = U.systems[P.systemId], w = P.war;
  if (!w) return '';
  const fronts = w.fronts.slice().sort((a, b) => dist(here, U.systems[a.sys]) - dist(here, U.systems[b.sys]));
  const rows = fronts.map(f => {
    const L = frontLabel(U, f), s = U.systems[f.sys], d = dist(here, s);
    return `<div class="front"><div><b>⚔ ${esc(s.name)}</b> <small class="muted">${d < 0.1 ? 'this system' : d.toFixed(1) + ' ly'}${f.you ? ' · you fought here' : ''}</small></div>
      <div class="fbar"><i style="width:${L.pct}%;background:${hex(L.att.color)}"></i><em style="background:${L.def ? hex(L.def.color) : '#556'}"></em></div>
      <div class="muted small"><span style="color:${hex(L.att.color)}">${esc(L.att.name)}</span> ${L.def ? `vs <span style="color:${hex(L.def.color)}">${esc(L.def.name)}</span>` : 'claiming unclaimed space'} · ${L.pct}% to capture</div>
      <button data-a="mapto" data-v="${f.sys}">Show on map</button></div>`;
  }).join('');
  const log = w.log.map(l => `<li><small class="muted">Day ${l.day + 1}</small> ${esc(l.text)}</li>`).join('');
  return `<h3>War fronts <small>borders move as factions fight · take war contracts or join a battle to tip one</small></h3><div class="fronts">${rows || '<div class="empty pad">No open fronts.</div>'}</div>
    ${log ? `<h3>War news</h3><ul class="warlog">${log}</ul>` : ''}`;
}

// Galaxy map layer: fronts as pulsing rings with a progress arc, events as coloured glyphs.
export function drawWorld(ctx, game, tx, ty, V) {
  const P = game.player, U = game.U, t = performance.now() / 600;
  const ring = searchRing(U, P);
  if (ring) {
    const x = tx(ring.x), y = ty(ring.y), rad = Math.max(10, ring.radius * V.z);
    ctx.strokeStyle = 'rgba(127,243,255,.75)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.29); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    ctx.fillStyle = '#7ff3ff'; ctx.font = 'bold 13px "Chakra Petch", sans-serif';
    ctx.fillText('◬ Precursor beacon ' + (trail(P).found.length + 1) + '/' + BEACONS, x - 50, y - rad - 6);
  }
  if (riftOpen(U, P)) {
    const s = U.systems[riftSystem(U)];
    ctx.fillStyle = '#b98bff'; ctx.font = 'bold 15px "Chakra Petch", sans-serif'; ctx.fillText('◉', tx(s.x) + 8, ty(s.y) - 8);
  }
  for (const f of P.war?.fronts || []) {
    const s = U.systems[f.sys], x = tx(s.x), y = ty(s.y), A = U.factions[f.att];
    ctx.strokeStyle = 'rgba(255,176,90,' + (0.45 + 0.25 * Math.sin(t)) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = hex(A.color); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 11, -Math.PI / 2, -Math.PI / 2 + Math.max(0, f.p) / 100 * 6.283); ctx.stroke();
    ctx.lineWidth = 1;
    if (V.z > 6) { ctx.fillStyle = '#ffb05a'; ctx.font = 'bold 11px "Chakra Petch", sans-serif'; ctx.fillText('⚔', x - 5, y - 14); }
  }
  for (const e of P.events || []) {
    if (e.done || e.failed) continue;
    const s = U.systems[e.sysId], T = EVENTS[e.type], x = tx(s.x), y = ty(s.y);
    ctx.fillStyle = T.color; ctx.font = 'bold 13px "Chakra Petch", sans-serif';
    ctx.fillText(T.mark, x - 16, y + 16);
  }
}

export function mapInfoHTML(game, sysId, esc) {
  const P = game.player, U = game.U;
  const f = P.war?.fronts.find(x => x.sys === sysId);
  const e = (P.events || []).find(x => x.sysId === sysId && !x.done && !x.failed);
  let out = '';
  if (f) { const L = frontLabel(U, f); out += `<div style="color:#ffb05a">⚔ ${esc(L.text)}</div>`; }
  if (e) { const T = EVENTS[e.type]; out += `<div style="color:${T.color}">${T.mark} ${esc(EVENTS[e.type].name)} · ${left(P, e)}</div>`; }
  return out;
}

// ---------------- Commission, orders and rivals ----------------

// Station "Command" tab.
export function commandHTML(game, station, esc) {
  const P = game.player, U = game.U, f = U.factions[station.faction], c = serving(P);
  const name = s => `<span style="color:${hex(s.color)}">${esc(s.name)}</span>`;
  const ladder = '<ol class="ranks">' + RANKS.map((r, i) => {
    const mine = c?.fac === f.id && rankOf(c.merit).i >= i;
    return `<li class="${mine ? 'up' : ''}"><b>${mine ? '✓' : r.merit}</b>${r.name}</li>`;
  }).join('') + '</ol>';
  const enemies = U.factions.filter(o => o.id !== f.id && factionsAtWar(U, o.id, f.id));
  const fronts = (P.war?.fronts || []).filter(x => x.att === f.id || x.def === f.id).map(x => {
    const L = frontLabel(U, x);
    return `<div class="nl" style="--c:#ffb05a"><i>⚔</i><div><b>${esc(U.systems[x.sys].name)}</b><div class="muted">${esc(L.text)}</div></div><button data-a="mapto" data-v="${x.sys}">Map</button></div>`;
  }).join('');
  let head;
  if (c?.fac === f.id) {
    const R = rankOf(c.merit), prev = R.stars ? R.next - 200 : RANKS[R.i].merit;
    head = `<div class="renown"><b>${esc(R.name)}</b><div><div class="t">${name(f)}</div><div class="muted">Merit ${c.merit} · next promotion at ${R.next} · war contracts for the ${esc(f.name)} pay +${Math.round(warBonus(P, f.id) * 100)}%</div>
      <progress value="${c.merit - prev}" max="${R.next - prev}"></progress></div><button data-a="resign">Resign commission (merit is lost)</button></div>`;
  } else if (c) {
    head = `<div class="empty pad">You hold a commission with the ${name(U.factions[c.fac])}. Resign at one of their stations before signing on here.</div>`;
  } else {
    const why = enlistBlock(U, P, f.id);
    head = `<p>Sign on with the ${name(f)} and earn <b>merit</b> by destroying ships of factions at war with them (double in a system they're fighting over), finishing their war contracts and resolving events in their space. Each promotion pays a requisition and issues gear.</p>
      <p class="${enemies.length ? 'down' : 'muted'}">${enemies.length ? 'Enlisting makes these factions treat you as hostile: ' + enemies.map(name).join(', ') + '.' : 'They are at war with nobody right now.'}</p>
      <button class="primary" data-a="enlist" ${why ? 'disabled' : ''}>Enlist with the ${esc(f.name)}</button> <span class="muted">${why ? esc(why) : 'Needs reputation ' + ENLIST_REP + '.'}</span>`;
  }
  return `<div class="cols2"><div><h3>Commission</h3>${head}<h3>Ranks</h3>${ladder}</div><div><h3>Their fronts</h3>${fronts || '<div class="empty pad">No open fronts.</div>'}</div></div>`;
}

export function ordersHTML(game, esc) {
  const P = game.player, o = P.orders;
  if (!o) return '';
  const rows = o.list.map(it => `<div class="nl" style="--c:${it.done ? '#5be37d' : '#ffd34d'}"><i>${it.done ? '✓' : '◇'}</i><div><b>${esc(orderText(it))}</b><div class="muted">${it.got}/${it.need} · ${orderReward(P, it)} cr</div><progress value="${it.got}" max="${it.need}"></progress></div></div>`).join('');
  return `<h3>Captain’s orders <small>${o.bonus ? 'all done · ' : 'finish all three for parts and requisitioned gear · '}new orders in ${minutesLeft(P)} min</small></h3><div class="nextlog">${rows}</div>`;
}

export function rivalsHTML(game, esc) {
  const P = game.player, U = game.U, list = P.rivals || [];
  if (!list.length) return '';
  return '<h3>Rivals <small>they find you; finish them three times to end it</small></h3><div class="nextlog">' + list.map(r =>
    `<div class="nl" style="--c:#ff5a8a"><i>☠</i><div><b>${esc(r.name)} ${esc(r.epithet)}</b><div class="muted">${esc(r.ship)} · Lv ${r.level} · ${r.why === 'killed you' ? 'killed you' : 'got away'} · last seen at ${esc(U.systems[r.sysId]?.name || '?')}${r.grudge ? ' · beaten ' + r.grudge + '×' : ''}</div></div></div>`).join('') + '</div>';
}
