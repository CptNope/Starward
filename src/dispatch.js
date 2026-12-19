import { closed, atKiosk } from './supplier.js';
import { supplierPanel, supplierLabel } from './supplier-panel.js';
import { contractCredits, pointsFor } from './standing.js';
import { duty, duties } from './crew.js';
import { activeHere, acceptLocal, distance, objective, offers, stepLocal } from './settlements.js';

function inReach(mode, target) {
  const pos = mode.me.pos;
  return distance(pos, target) <= 3.2 && Math.abs(mode.env.height(target.x,target.z) - pos.y) < 3;
}

export function localInteraction(mode) {
  const p = mode.game.player;
  for (const town of mode.env.towns) {
    if (atKiosk(mode,town)) {
      return { type:'supplier', town, label:closed(mode,town)?'Supplier · Access denied':'Supplier · '+supplierLabel(p,town.id) };
    }
    if (inReach(mode, town.board)) {
      return { type: 'dispatch', town, label: town.name + (closed(mode, town) ? ' · Access denied' : ' · Local contracts') };
    }
    for (const m of activeHere(p, town)) {
      const target = m.steps[m.step];
      if (target && inReach(mode, target)) return { type: 'fieldwork', town, id: m.id, step: m.step, label: target.label };
    }
  }
  return null;
}

export function useLocal(mode, it) {
  const g = mode.game, p = g.player, town = it.town;
  if (g.mode !== mode || !mode.env.towns.includes(town)) return;
  if (it.type === 'supplier') return supplierPanel(g.ui,town);
  if (it.type === 'dispatch') {
    if (inReach(mode, town.board)) board(g.ui, town);
    return;
  }
  const current = localInteraction(mode);
  if (current?.id !== it.id || current.step !== it.step) return;
  if (stepLocal(p,town,it.id,it.step,mode.me.pos)) {
    mode.trackSupplier=null;
    mode.trackBase = false;
    p.trackedLocal = it.id;
    const m = p.missions.find(job => job.id === it.id);
    g.ui.toast(m.step === m.steps.length ? 'Report to ' + town.name : 'Next · ' + m.steps[m.step].label, '#ffd34d');
    g.audio.ui(); g.save(false);
  }
}

function bonus(mode, m) {
  return mode.party.some(a => a.alive && duty(a.npc) === m.specialty && distance(a.pos,mode.me.pos) <= 12);
}

// The board only accepts actions at its own terminal. Rebuild the offer on
// every click and consume the receipt before paying any credits or crew XP.
export function board(ui, town, action, id) {
  const g = ui.game, p = g.player, mode = g.mode, env = mode.env;
  if (!town || !env?.towns?.includes(town) || !inReach(mode, town.board)) return;
  if (closed(mode, town)) return ui.toast('Hostile settlement · contracts unavailable', '#ff785c');
  const faction = g.U.factions[town.faction];
  if (action) {
    if (ui.modal !== 'dispatch' || ui.terminal !== town) return;
    if (action === 'take' && acceptLocal(p,town,id,env.sys,env.planet,faction)) {
      const tracked = p.trackedLocal;
      p.trackedLocal = id;
      if (!g.save(false)) {
        p.missions.pop(); p.trackedLocal = tracked;
        return ui.toast('Could not save · contract declined','#ff7a5a');
      }
      mode.trackSupplier=null;
      mode.trackBase = false;
      ui.toast('Contract accepted · follow the gold marker', '#ffda74');
    }
    if (action === 'pay') {
      const m = activeHere(p,town).find(m => m.id === id);
      if (m) g.completeMission(m,{town, bonus:bonus(mode,m)});
    }
  }
  ui.terminal = town;
  const active = activeHere(p,town), available = offers(p,town,env.sys,env.planet,faction);
  const full = p.missions.length >= 5;
  function card(m, taken) {
    const target = objective(p,m,town), perk = duties[m.specialty][0];
    const text = taken ? target.ready ? 'Collect payment' : m.job === 'resupply' ? (m.flight ? 'In transit · close to resume' : 'At base') : target.need ? 'Cargo needed' : 'In progress' : full ? 'Log full' : 'Accept';
    const credits = contractCredits(p,m);
    const enabled = taken ? target.ready : !full;
    return `<article class="localJob"><div><b>${m.title}</b>
      <div class="small">${m.desc}</div>
      ${taken ? '<div class="up">' + (target.ready ? 'Ready for handoff' : target.label) + '</div>' : ''}
      <div class="localPay">${credits} cr · ${m.reward.xp} XP · +${m.reward.rep} faction · +${pointsFor[m.job]} standing</div>
      <small class="${bonus(mode,m) ? 'up' : ''}">${perk} nearby at handoff · +1 part</small></div>
      <button data-a="local" data-v="${taken ? 'pay' : 'take'}/${m.id}" ${enabled ? 'class="primary"' : 'disabled'}>${text}</button></article>`;
  }
  const seconds = 600 - Math.floor(p.time % 600);
  ui.open('dispatch', `<section class="panel dispatch">
    <header><div><small>${town.district.name} · ${faction.name}</small><h2>${town.name}</h2></div>
    <button data-a="close" aria-label="Close">×</button></header>
    <div class="localSummary"><b>Local contracts</b><span>Log ${p.missions.length} / 5 · New shift in ${Math.floor(seconds/60)}m ${seconds%60}s</span></div>
    <div class="localList"><div class="supplier-link"><span>${supplierLabel(p,town.id)}</span>
      <button data-a="trackSupplier" data-v="${town.id}">Find supplier kiosk</button></div>${active.map(m => card(m,true)).join('')}${available.map(m => card(m,false)).join('')}
    ${!active.length && !available.length ? '<p>All work complete for this shift.</p>' : ''}</div>
    <footer>Collect payment here. ${env.base?.route?.flight ? 'Base courier in flight. New orders unlock after arrival.' : env.base ? 'Manual shipments take priority over scheduled runs.' : 'Build a shelter to unlock base resupply.'}</footer></section>`);
}

// Prefer the tracked contract on this planet, then another local job, then
// the closest open board. A compass cue remains usable behind the camera.
export function localTarget(mode) {
  const p = mode.game.player, pos = mode.me.pos;
  let nearest, mission, best = Infinity;
  for (const town of mode.env.towns) {
    for (const m of activeHere(p,town)) {
      if (mission && p.trackedLocal !== m.id) continue;
      const target = objective(p,m,town);
      mission = { ...target, name: target.ready ? town.name + ' · Payment' : target.label };
      if (target.need) {
        const source = mode.deposits.filter(d => d.commodity === town.district.trade)
          .sort((a,b) => distance(pos,a.pos)-distance(pos,b.pos))[0];
        const next = source?.pos || mode.exit.pos;
        mission = { x: next.x, z: next.z, name: (source ? 'Mine ' : 'To ship · ') + target.label };
      }
    }
    const d = distance(pos,town.board);
    if (d < best && !closed(mode,town)) { nearest = { ...town.board, name: town.name }; best = d; }
  }
  const base = mode.env.base;
  const home = base && (mode.trackBase || distance(pos,base) < best) ? { ...base, name: 'My base' } : null;
  const port = mode.trackSupplier && mode.env.towns.find(t=>t.id===mode.trackSupplier && !closed(mode,t));
  const target = port ? {...port.kiosk,name:port.name+' · Supplier'} : (mode.trackBase && home) || mission || home || nearest;
  if (!target) return null;
  const dx = target.x - pos.x, dz = target.z - pos.z;
  const side = dx * Math.cos(mode.yaw) - dz * Math.sin(mode.yaw);
  const forward = -dx * Math.sin(mode.yaw) - dz * Math.cos(mode.yaw);
  const d = Math.hypot(dx,dz);
  const arrow = forward > 0.8*d ? '↑' : forward < -0.92*d ? '↓' : side < 0 ? '←' : '→';
  const v = pos.clone().set(target.x, mode.env.height(target.x,target.z) + 2.8, target.z).project(mode.camera);
  const color = port ? '#ffcf50' : target === home ? '#74ffd1' : mission ? '#ffcf50' : '#81efff';
  const scale = Math.max(80,d*1.1);
  return {
    hud: (d < 3 ? '◆ ' : arrow + ' ') + target.name + ' · ' + Math.round(d) + ' m',
    radar: { x: side/scale, y: 0, z: -forward/scale, c: color, t: true },
    markers: v.z < 1 && d > 5 ? [{ name: target.name, d, s: { x: (1+v.x)*innerWidth/2, y: (1-v.y)*innerHeight/2 }, c: color }] : [],
  };
}
