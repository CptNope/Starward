import * as THREE from 'three';
import { exposureAt, applyExposure, avoidZones } from './ecology.js';
import { localInteraction, localTarget, useLocal } from './dispatch.js';
import { deploy, command, updateCompanion, rewardTeam, down, rescue, scoutMarkers } from './away.js';
import { duty, orders } from './crew.js';
import { noise, silentTarget, takedown, visionFan } from './stealth.js';
import { placeDevices, devicePrompt, beginSabotage, updateDevices, deviceStatus, decoyStatus, deviceBlips } from './sabotage.js';
import { formSquads, updateSquads, squadHit, holdFire, squadWarning } from './squads.js';
import { nextStep, safeGround } from './squad-path.js';
import { trail, contactFx } from './fire-effects.js';
import { regiment, combatStyle, tactics, maneuver, fireInterval } from './opposition.js';
import { commandLance, cancelCharge, charge } from './commander.js';
import { dressArmor, showDamage } from './armor.js';
import { syncPersonal, syncHull } from './loadout.js';
import { depositModel, yieldLeft } from './deposits.js';
import { RNG, clamp } from './rng.js';
import { DAMAGE_TYPES } from './data.js';
import { personalStats, changeRep } from './player.js';
import { handlingStep, direction, footstep, discharge, registerHit, impact, flinch } from './feedback.js';
import { cellWeapon, bashDuration, bashImpact, bashTarget, magazine, react, viewCombat } from './combat.js';
import { fallPose, startFall } from './falls.js';
import { face, travel } from './motion.js';
import { crewPose } from './crew-poses.js';
import { buildCharacter, animateCharacter, muzzleWorld, glowSprite, disposeTree } from './models.js';
import { dockPose, padYaw } from './undercarriage.js';
import { incline } from './contacts.js';
import { edgeAt, support, climbPosition, climbDuration } from './climb.js';
import { actionSound, creatureSound, distantWildlife, flyby, guardStride, guardStep, terrainUnderfoot } from './field-sound.js';
import { hunt } from './wildlife.js';
import { buildCreature, animateCreature } from './creatures.js';

// Aim-in tell: an armed NPC who gets a shot on a new target raises the rifle and charges a glow
// at the muzzle for WINDUP seconds before its first shot, so you get a fair warning.
const WINDUP = 0.8, WINDUP_JITTER = 0.25;
import { Projectiles, fireWeapon, coverEntry, barrelOrigin } from './projectiles.js';
import { recordCache, restoreCache, recordDefeat, recordMining } from './exploration.js';
import { cacheLabel, cacheModel, collectCache } from './caches.js';
import { genLoot } from './gen/items.js';
import { Q } from './quality.js';
import { surveyTick } from './world-survey.js';
import { skyStep, skyPose, skyPrompt, useSky, skyMarks, skyBlips } from './sky.js';
import { swimStep, swimPose, reefPrompt, useReef, reefMarks, reefBlips, endReef } from './reef.js';
import { placeTitan, updateTitan, titanTargets, titanAims, titanPrompt, useTitan, hopOff, titanShake, titanMark, endTitan, angry } from './titans.js';
import { updateFishing, stopFishing, fishingPrompt, swimPools } from './fishing.js';
import { placeSkimmer, updateSkimmer, rideStep, riderPose, mount, dismount, mountable, callSkimmer, rideHud, rideMarks, glassBlips } from './skimmer.js';
import { templePrompt, useTemple, templeMarks } from './temple.js';
import { gardenPrompt, useBed } from './garden.js';
import { neutralMind, provoke, scanWildlife, creatureDrop, poiInteract, poiBlips, poiMarkers, usePoint, angryParent, wakeSurvivor } from './wilds.js';
import { TEMPERS } from './fauna.js';
import { travelerTitle, strandedSpec } from './travelers.js';
import { buildAmbient, updateAmbient } from './ambient.js';
import { tameable, tameLabel, tryTame, spawnPet, petFollow, petSniff } from './pets.js';
import { flicker, questLine } from './camps.js';
import { updateHappenings, happeningMarker, start as startHappening } from './happenings.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), retreat = new THREE.Vector3();

// The equipped model is swapped under the anchor without changing the firing ray.
function buildViewGun() {
  const g = new THREE.Group();
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.015, -0.55); g.add(muzzle);
  g.userData.muzzle = muzzle;
  g.scale.setScalar(0.62);
  return g;
}

// How each kind of creature fights. Multipliers on health, bite damage and speed; armor is per level.
const CREATURES = {
  beast: { name: 'Beast', hp: 2.0, dmg: 1.2, spd: 1.0 },
  raptor: { name: 'Raptor', hp: 1.5, dmg: 1.3, spd: 1.25 },
  crawler: { name: 'Crawler', hp: 2.2, dmg: 1.0, spd: 0.85, armor: 2 },
  spider: { name: 'Spider', hp: 1.3, dmg: 1.1, spd: 1.15 },
  floater: { name: 'Floater', hp: 1.2, dmg: 0.9, spd: 0.8 },
  flyer: { name: 'Flyer', hp: 1.0, dmg: 0.9, spd: 1.4 },
  golem: { name: 'Ruin Guardian', hp: 3.0, dmg: 1.6, spd: 0.75, armor: 2.5 },
};
const ALPHA = { hp: 1.8, dmg: 1.3, size: 1.3 };
// Seconds the ship takes to settle onto the pad when you arrive on a planet.
const TOUCHDOWN = 3.4, LAUNCH = 2.65;

class Actor {
  constructor(mode, spec) {
    Object.assign(this, spec);
    this.mode = mode; this.alive = true; this.cool = Math.random(); this.reaction = 0.4 + Math.random() * 0.5;
    this.pos = this.mesh.position; this.vel = new THREE.Vector3(); this.velY = 0;
    this.radius = this.mesh.userData.radius || 0.6; this.height = this.mesh.userData.height || 2;
    this.home = this.pos.clone(); this.wanderT = 0; this.wanderTo = this.pos.clone(); this.walkT = Math.random() * 10;
    this.hpMax = this.hp; this.shield = this.shieldMax || 0;
  }
  get center() { return _v2.copy(this.pos).setY(this.pos.y + this.height * 0.55); }
  hit(dmg, dtype, src) {
    if (!this.alive) return;
    const d = DAMAGE_TYPES[dtype] || DAMAGE_TYPES.energy;
    if (this.shield > 0) { const sd = dmg * d.shield; if (sd <= this.shield) { this.shield -= sd; this.aggroOn(src); return; } dmg = (sd - this.shield) / d.shield; this.shield = 0; }
    this.hp -= dmg * d.hull * (100 / (100 + (this.armor || 0) * 4));
    showDamage(this.mesh,this.hp/this.hpMax);
    if (this.lance && this.aimTgt && (!src?.vel || dmg>=this.hpMax*.08)) cancelCharge(this,true);
    this.aggroOn(src);
    if (this.companion) this.npc.condition = Math.max(0, this.hp / this.hpMax);
    if (this.hp <= 0) this.mode.actorDown(this, src);
    else {
      if (this.kind==='creature') creatureSound(this.mode,this,'Hurt');
      react(this.mesh); flinch(this,src,dmg);
    }
  }
  aggroOn(src) {
    const o = src && src.owner;
    if (!o) return;
    if (this.companion) return;
    if (o.isPlayer && this.team === 'p') this.mode.betray(this);
    if (this.team === 'n') { provoke(this.mode, this, o); if (this.team === 'n') return; }
    if (this.squad) { squadHit(this.mode,this,o); return; }
    this.target = o;
    // Hurt one animal and the rest of its pack comes for you.
    if (this.pack && !this._called) { this._called = true; for (const a of this.mode.actors) if (a !== this && a.alive && a.pack === this.pack && !a.target && a.pos.distanceTo(this.pos) < 45) { a._called = true; a.target = o; } }
  }
}

// Hit-test proxy so projectiles hit the body center, not the feet
function hitProxy(a) {
  return { get alive() { return a.alive; }, get pos() { return a.center; }, get radius() { return a.radius + 0.25; }, actor: a, hit: (d, t, s) => a.hit(d, t, s), team: a.team };
}

export class OnFootMode {
  constructor(game, env) {
    this.game = game; this.U = game.U; this.env = env; env.game = game; this.kind = env.type; this.time = 0;
    this.fallen = [];
    this.focus=this.recoil=this.gunKick=this.stride=0;
    this.actors = []; this.crates = []; this.opening = []; this.deposits = []; this.yaw = 0; this.pitch = -0.1; this.wIdx = 0;
    this.rng = new RNG(Date.now() & 0xffffff);
  }
  init() {
    const g = this.game, env = this.env;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, env.type !== 'ground' ? 140 : Q.drawDist + 80);
    const spawn = env.build(this.scene, this);
    // player
    const sp = this.U.species[g.player.species || 0];
    this.pmesh = buildCharacter(sp, g.player.seed || 7, 0x2f6f8f, { role: 'captain', jointed:true, unarmed: env.home, playerGear: true, fieldHead:true, look:g.player.look });
    this.scene.add(this.pmesh);
    // first-person view: hide your body and show a rifle held in front of the camera
    this.fp = g.settings.footView === 1;
    this.scene.add(this.camera);
    this.viewGun = buildViewGun(); this.camera.add(this.viewGun);
    this.refreshStats();
    const P = g.player;
    this.me = {
      isPlayer: true, alive: true, team: 'p', mesh: this.pmesh, pos: this.pmesh.position, velY: 0, onGround: true, radius: 0.55,
      hp: P.hp * this.ps.hpMax, shield: P.pshield * this.ps.pShieldMax, lastHit: -9,
      hit: (dmg, dtype) => this.playerHit(dmg, dtype),
    };
    this.me.pos.copy(spawn.pos); this.yaw = spawn.yaw || 0;
    this.meProxy = { get alive() { return true && thisRef.me.alive; }, get pos() { return _v.copy(thisRef.me.pos).setY(thisRef.me.pos.y + 1.3); }, radius: 0.75, isPlayer: true, team: 'p', hit: (d, t, src) => this.playerHit(d, t, src) };
    const thisRef = this;
    placeSkimmer(this, spawn);
    placeTitan(this);
    this.exit = spawn.exit;
    this.viewGun.visible = false;
    this.proj = new Projectiles(this.scene, {
      scale: 1, max: 300,
      canHit: (o, t) => {
        if (!o) return false;
        const ot = o.isPlayer ? 'p' : o.team, tt = t.isPlayer ? 'p' : t.team;
        if (t.titan) return !!o.isPlayer || (!!o.companion && angry(this.titan));
        if ((t.actor?.companion || t.actor?.pet) && ot === 'p') return false;
        if (o.companion || o.pet) return tt === 'h';
        if (o.isPlayer) return !t.isPlayer;
        return ot !== tt || (t.actor && t.actor === o.target) || (t.isPlayer && o.target && o.target.isPlayer);
      },
      onHit:(...args)=>registerHit(this,...args),
      onFire:(...args)=>discharge(this,...args),
      onImpact:(p,t,...rest)=>{
        impact(this,p,t,...rest);
        if (!t?.isPlayer && p.pos.distanceToSquared(this.me.pos)<64*64) contactFx(this.proj,p);
      },
      onTravel:p=>{
        flyby(this,p);
        if (p.pos.distanceToSquared(this.me.pos)<64*64) trail(this.proj,p);
      },
      collideWorld: (pos) => this.env.blocksShot(pos),
    });
    for (const a of env.actors) this.addActor(a);
    if (env.type === 'ground') { this.life = buildAmbient(this.scene, env); spawnPet(this); }
    else if (env.type === 'cavern') spawnPet(this);
    formSquads(this);
    placeDevices(this);
    this.party = deploy(this);
    for (const c of env.crates) this.addCrate(c);
    this.extracting=new Set();
    for (const d of env.deposits || []) {
      const site=depositModel(this.scene,env,d);
      if (site) this.deposits.push(site);
    }
    this.camPos = this.me.pos.clone().add(new THREE.Vector3(0, 3, 6));
    // Arriving on a planet: watch the ship come down onto the pad before you step out.
    if (env.type === 'ground' && env.shipMesh && !env.skipTouchdown) {
      this.intro = { t:0, progress:0 };
      dockPose(env.shipMesh,env.shipRest,0);
    }
    g.ui.setMode('foot');
    g.ui.toast(env.title, '#9fd8ff');
  }
  addActor(spec) {
    let mesh;
    const guard=spec.npc && !spec.companion && (spec.team==='h' || spec.boss || ['soldier','gunner'].includes(spec.npc.role));
    if (spec.kind === 'creature') {
      mesh = buildCreature(spec.seed, spec.level, spec.name === 'Ruin Guardian' ? 'guardian' : spec.plan || null);
      if (spec.scale) { mesh.scale.multiplyScalar(spec.scale); mesh.userData.radius *= spec.scale; mesh.userData.height *= spec.scale; }
    }
    else if (spec.companion) {
      const c = spec.npc;
      mesh = buildCharacter(this.U.species[c.species], c.seed, 0x428eaa, { role: c.role, companion: true, playerGear: true, jointed:true, fieldHead:true, traits:c.traits, suit:c.kit?.suit });
    }
    else { const sp = this.U.species[spec.npc.species]; const fc = spec.npc.faction !== null ? this.U.factions[spec.npc.faction].color : 0x666666; mesh = buildCharacter(sp, spec.npc.seed, new THREE.Color(fc).multiplyScalar(0.6).getHex(), { fieldHead:true, traits:spec.npc.traits, role: spec.captain ? 'captain' : spec.npc.role, boss: !!spec.boss, unarmed: !!spec.townId && spec.stationary, jointed:true }); }
    mesh.position.copy(spec.pos); mesh.position.y = this.env.height(spec.pos.x, spec.pos.z);
    mesh.rotation.y = this.rng.range(0, 6.28);
    if (spec.townId) {
      const town = this.env.towns.find(t => t.id === spec.townId);
      mesh.rotation.y = Math.atan2(mesh.position.x - town.center.x, mesh.position.z - town.center.z);
    }
    this.scene.add(mesh);
    const extra = {};
    if (spec.kind === 'creature') {
      const c = CREATURES[mesh.userData.plan] || CREATURES.beast, al = spec.alpha ? ALPHA : null;
      if (al) { mesh.scale.multiplyScalar(al.size); mesh.userData.radius *= al.size; mesh.userData.height *= al.size; }
      extra.hp = Math.round((60 + spec.level * 24) * c.hp * (al ? al.hp : 1));
      extra.bite = (6.5 + spec.level * 3.3) * c.dmg * (al ? al.dmg : 1);
      extra.spd = c.spd; extra.armor = spec.level * 1.5 * (c.armor || 1);
      extra.name = spec.name === 'Wildlife' ? (al ? `Alpha ${c.name.toLowerCase()}` : c.name) : (al ? 'Alpha ' : '') + spec.name;
      const T = spec.temper && TEMPERS[spec.temper];
      if (T) { extra.hp = Math.round(extra.hp * T.hp); extra.bite *= spec.temper === 'giant' ? 1.7 : spec.temper === 'skittish' ? 0.35 : 1; if (spec.temper === 'giant') extra.spd *= 0.6; if (spec.temper === 'skittish') extra.spd *= 1.3; }
      if (al) extra.boss = true;
    }
    const a = new Actor(this, { ...spec, mesh, hp: spec.hp || (spec.npc ? spec.npc.hp : 40 + spec.level * 12), armor: spec.level * 1.5, ...extra });
    if (spec.npc && !spec.companion) {
      a.style=combatStyle(this.U.species[spec.npc.species]);
      if (guard) dressArmor(mesh,regiment(this.U,spec.npc,spec.boss));
      if (spec.boss && spec.team==='h') a.lance=commandLance(mesh,a.level);
    }
    a.proxy = hitProxy(a);
    this.actors.push(a);
    return a;
  }
  addCrate(spec) {
    const c={opened:false,...spec};
    restoreCache(this.game.player,this.env,c);
    const {root,update}=cacheModel(c,tier=>this.game.audio.loot(tier));
    root.position.copy(c.pos);
    root.position.y=this.env.height(c.pos.x,c.pos.z);
    root.rotation.y=this.rng.range(0,Math.PI*2);
    if (this.env.type==='ground') incline(root,this.env.height,1);
    this.scene.add(root);
    // Keep the original interaction point through the lid motion.
    c.mesh=root;
    c.pos=root.position.clone();
    c.pos.y+=.4;
    c.update=update;
    if (c.opened) update(.86,this.time);
    if (!c.empty) this.crates.push(c);
    return c;
  }
  playerHit(dmg, dtype, src) {
    if (!this.me.alive) return;
    const d = DAMAGE_TYPES[dtype] || DAMAGE_TYPES.energy;
    const shield=this.me.shield;
    const kind=shield>0 ? (dmg*d.shield>=shield?'break':'shield') : 'body';
    this.me.lastHit=this.time;
    this.game.ui.damageFlash(kind);
    this.game.audio.contact(kind,1,src?.owner?.pos ? .84*Math.sin(direction(this.me.pos,src.owner.pos,this.yaw)) : 0);
    if(src?.owner?.pos) this.incoming={pos:src.owner.pos.clone(),time:this.time,kind};
    if (this.me.shield > 0) { const sd = dmg * d.shield; if (sd <= this.me.shield) { this.me.shield -= sd; return; } dmg = (sd - this.me.shield) / d.shield; this.me.shield = 0; }
    this.me.hp -= dmg * d.hull * (100 / (100 + this.ps.armor * 4));
    showDamage(this.pmesh,this.me.hp/this.ps.hpMax);
    if (this.me.hp <= 0) this.die();
    else react(this.pmesh);
  }
  die() {
    if (!this.me.alive) return;
    this.ray = null;
    this.me.alive = false;
    if (this.fishing) stopFishing(this);
    if (this.perch) hopOff(this);
    if (this.riding) dismount(this);
    this.death = startFall(this.pmesh, 'DeathBack', this.env);
    this.climb=null;
    this.game.input.releaseLock();
    this.pmesh.visible = true;
    this.viewGun.visible = false;
    this.game.ui.prompt('');
  }
  updateDeath(dt) {
    const f = this.death, p = this.me.pos;
    this.me.velY = Math.min(0,this.me.velY) - dt*25*this.env.gravity;
    p.y = Math.max(support(this.env,p)?.top ?? this.env.height(p.x,p.z),p.y+this.me.velY*dt);
    fallPose(f,dt);
    // Pull the view out of first person without changing the saved preference.
    const focus = p.clone();
    focus.y += 1.35 - .85*THREE.MathUtils.smoothstep(f.age,0,.9);
    const offset = new THREE.Vector3(1.9,1.35,3.3).applyAxisAngle(new THREE.Vector3(0,1,0),this.yaw);
    const eye = this.camera.position.copy(focus);
    for (let i=1; i<=30; i++) {
      _v.copy(focus).addScaledVector(offset,i/30);
      if (this.env.blocksShot(_v)) break;
      eye.copy(_v);
    }
    this.camera.lookAt(focus);
    if (f.age >= 1.2 && !f.finished) {
      f.finished = true;
      this.game.ui.showDeath('You were killed', () => this.game.respawn());
    }
  }
  betray(a) {
    const fac = a.npc && a.npc.faction;
    for (const o of this.actors) if (o.team === 'p' && !o.companion && o.alive && (o.npc?.faction === fac) && o.pos.distanceTo(a.pos) < 45) {
      o.team='h'; o.proxy.team='h'; o.target=this.me;
      if (o.npc && o.mesh.userData.gun && !o.mesh.userData.armor) dressArmor(o.mesh,regiment(this.U,o.npc));
    }
    a.team = 'h'; a.proxy.team = 'h';
    if (fac !== null && fac !== undefined && !this._betrayed) { this._betrayed = true; changeRep(this.U, this.game.player, fac, -8); this.game.ui.toast(`You attacked the ${this.U.factions[fac].name}!`, '#ff7a5a'); }
  }
  actorDown(a, src) {
    if (!a.alive) return;
    if (a.kind==='creature') creatureSound(this,a,'Down');
    a.alive = false;
    if (a.companion) return down(this, a);
    if (a.pet) { a.mesh.visible = false; this.game.ui.toast(`${a.name.split(' the ')[0]} is hurt and runs off. It'll be back on your next landing.`, '#ffb05a'); return; }
    this.campProgress?.('hunt', a, src);
    recordDefeat(this.env,a);
    if (a.tell) a.tell.visible = false;
    if (a.lance) cancelCharge(a);
    const source = src?.owner?.pos;
    const behind = source && (source.x-a.pos.x)*Math.sin(a.mesh.rotation.y) +
      (source.z-a.pos.z)*Math.cos(a.mesh.rotation.y) > 0;
    this.fallen.push(startFall(a.mesh, behind ? 'DeathFront' : 'DeathBack', this.env));
    if (!src?.owner?.isPlayer && !src?.owner?.companion && !src?.owner?.pet) return;
    if (a.team === 'h') rewardTeam(this, a.boss ? 18 : 6);
    const g = this.game;
    g.addXP(Math.round((a.temper && a.temper !== 'predator' && a.temper !== 'giant' ? 4 + a.level * 2 : 10 + a.level * 6) * (a.boss ? 4 : 1) * (a.temper === 'giant' ? 3 : 1)), a.name || 'Enemy down');
    if (a.kind === 'creature') g.orderProgress?.('hunt');
    if (a.npc && a.npc.faction !== null && a.team === 'h') { for (const f of this.U.factions) if ((f.relations[a.npc.faction] || 0) < -45) changeRep(this.U, g.player, f.id, 0.8); }
    if (a.missionId) g.missionProgress(a.missionId, 'kill');
    // drop
    const r = this.rng;
    const items = [];
    if (a.npc && r.chance(0.45)) { const it = JSON.parse(JSON.stringify(a.npc.weapon)); it.id = 'i' + Math.random().toString(36).slice(2); items.push(it); }
    if (r.chance(0.35 + this.ps.luck) || a.boss) items.push(genLoot(r, a.level, this.ps.luck + (a.boss ? 0.4 : 0)));
    const harvest = creatureDrop(a);
    if (harvest) { if (a.temper === 'giant' || a.boss) items.push(genLoot(r, a.level + 1, this.ps.luck + 0.3)); this.addCrate({ pos: a.pos.clone(), items: items.filter(it => !a.npc || it), credits: 0, drop: true, ...harvest }); }
    else if (items.length || r.chance(0.5)) this.addCrate({ pos: a.pos.clone(), items, credits: r.int(5, 25) * a.level, drop: true });
  }

  // The landing: the ship descends on its thrusters while the camera watches from the edge of the pad.
  // Any key, click or button skips it.
  startLaunch(done) {
    if (this.intro || !this.me.alive || this.game.mode!==this) return;
    this.focus=0;
    this.camera.fov=70;
    this.camera.updateProjectionMatrix();
    this.intro={t:0,progress:1,done};
    this.game.comms.computer('launch');
    this.updateIntro(0);
  }
  updateIntro(dt) {
    const it=this.intro, {game:g,env,camera:cam}=this, inp=g.input, ship=env.shipMesh;
    it.t+=dt;
    const skip=it.t>.35 && (inp.pressed('Space') || inp.pressed('KeyE') || inp.pressed('Enter') ||
      inp.click(0) || inp.gpPressed(0) || inp.gpPressed(1));
    const k=Math.min(1,it.t/(it.done ? LAUNCH : TOUCHDOWN));
    const t=it.progress=it.done ? 1-k : k;
    const kit=dockPose(ship,env.shipRest,t);
    // Follow the stern down, then move closer to the hatch after contact.
    const a=padYaw+.97-.46*t, px=env.pad.x, pz=env.pad.z;
    const distance=kit.span*(1.43-.57*t)+4;
    const x=px+Math.sin(a)*distance, z=pz+Math.cos(a)*distance;
    const y=ship.position.y;
    cam.position.set(x,Math.max(env.height(x,z)+2.8,y+3.8-3.08*t),z);
    cam.lookAt(px+Math.sin(padYaw)*3*t,y+.9+kit.height*.38*(1-t),pz+Math.cos(padYaw)*3*t);
    this.pmesh.visible=false; this.viewGun.visible=false;
    cam.updateMatrixWorld(); g.ui.navMarkers([]); g.ui.worldBars([]);
    g.ui.prompt((it.done ? 'Launching from ' : 'Landing on ')+env.planet.name+'…');
    if (k>=1 || skip) this.endIntro();
  }
  endIntro() {
    const it=this.intro;
    if (!it) return;
    this.intro=null;
    this.game.ui.prompt('');
    if (it.done) {
      dockPose(this.env.shipMesh,this.env.shipRest,0);
      it.done();
    } else {
      dockPose(this.env.shipMesh,this.env.shipRest,1);
      this.game.comms.computer('landed');
      this.updateCamera(0);
    }
  }
  update(dt) {
    if (this.death) return this.updateDeath(dt);
    this.time += dt;
    if (this.intro) { this.updateIntro(dt); return; }
    const g = this.game, inp = g.input, gp = inp.gp, me = this.me, ps = this.ps, env = this.env;
    if (me.alive) {
      // look
      const precision=1-.38*this.focus;
      const sens = .0024*precision;
      this.yaw -= inp.dx * sens; this.pitch -= inp.dy * sens;
      if (inp.down('ArrowLeft')) this.yaw += dt * 2.2; if (inp.down('ArrowRight')) this.yaw -= dt * 2.2;
      if (inp.down('ArrowUp')) this.pitch += dt * 1.6; if (inp.down('ArrowDown')) this.pitch -= dt * 1.6;
      if (gp && !gp.touch) { this.yaw -= gp.rx * dt * 3*precision; this.pitch -= gp.ry * dt * 2.2*precision; }
      this.pitch = clamp(this.pitch, -1.2, 1.0);
      // move
      let mx = 0, mz = 0;
      if (inp.down('KeyW')) mz -= 1; if (inp.down('KeyS')) mz += 1; if (inp.down('KeyA')) mx -= 1; if (inp.down('KeyD')) mx += 1;
      if (gp) { mx += gp.lx; mz += gp.ly; }
      if (this.fishing || this.perch) mx = mz = 0;
      const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
      const steady=!!ps.weapons.length && (inp.mouse(2) || gp?.lt>.4);
      const sprint = !steady && (inp.down('ShiftLeft') || inp.gpDown(10));
      if (gp?.touch && inp.gpPressed(4)) this.touchSneak=!this.touchSneak;
      if (sprint) this.touchSneak=false;
      const quiet=inp.down('KeyC') || (gp?.touch ? this.touchSneak : inp.gpDown(4));
      const pace = sprint ? 1.6 : quiet ? 2.28 / 9 : 1;
      const wasAirborne=!me.onGround;
      const falling=me.velY;
      const slowdown = this.field?.exposed ? this.field.profile.slow * ps.hazard : 0;
      const spd = ps.move * pace * (1 - slowdown);
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const vx = (mx * cos + mz * sin) * spd, vz = (-mx * sin + mz * cos) * spd;
      const oldX = me.pos.x, oldZ = me.pos.z;
      const jump=!this.fishing && !this.perch && (inp.pressed('Space') || inp.gpPressed(0));
      if (jump && !this.riding && me.onGround && !this.climb && !this.bashTime && !this.reloading)
        this.climb=edgeAt(env,me.pos,this.yaw);
      const climbing=this.climb;
      if (env.swim) swimStep(this, dt, mx, mz, sprint);
      else if (env.glide) skyStep(this, dt, mx, mz, sprint, jump);
      else if (this.riding) rideStep(this, dt, mx, mz, sprint, jump);
      else if (this.perch) me.velY = 0;
      else if (climbing) {
        this.yaw=climbing.yaw;
        climbPosition(me.pos,climbing,climbing.progress+dt/climbDuration);
        me.velY=0;
        me.onGround=climbing.progress>=1;
      } else {
        me.pos.x += vx * dt; me.pos.z += vz * dt;
        env.collide(me.pos, me.radius);
        if (env.bound) { me.pos.x = clamp(me.pos.x, -env.bound, env.bound); me.pos.z = clamp(me.pos.z, -env.bound, env.bound); }
        const deck = support(env,me.pos);
        const gy = deck?.top ?? env.height(me.pos.x, me.pos.z);
        // Stay planted on a downhill stride, but fall when stepping off cover.
        if (me.onGround && me.pos.y-gy>.72) me.onGround=false;
        if (jump && me.onGround) { me.velY = ps.jump * Math.sqrt(1 / env.gravity); me.onGround = false; }
        me.velY -= 25 * env.gravity * dt; me.pos.y += me.velY * dt;
        if (me.onGround || me.pos.y <= gy) { me.pos.y = gy; me.velY = 0; me.onGround = true; }
        if (env.base && Math.abs(me.pos.x-env.base.x) < 5.4 && Math.abs(me.pos.z-env.base.z) < 5.4 &&
            me.pos.y > env.base.floor+1.6) {
          me.pos.y = env.base.floor+1.6;
          me.velY = Math.min(0,me.velY);
        }
        if (env.ceiling && me.pos.y > env.ceiling - 2.4) { me.pos.y = env.ceiling - 2.4; me.velY = Math.min(0, me.velY); }
      }
      this.sneaking=!!(quiet && !this.riding && !sprint && me.onGround && !climbing && !env.home && !env.peaceful);
      this.sprinting=sprint;
      this.crouch=THREE.MathUtils.damp(this.crouch||0,this.sneaking?1:0,14,dt);
      const landed=wasAirborne && me.onGround && falling < -4;
      if (landed) {
        this.paces=0;
        this.steps=(this.steps||0)+1;
        g.audio.step(terrainUnderfoot(env,me.pos),Math.min(1.8,1-falling*.05),this.steps);
        noise(this,me.pos,13);
      }
      this.pmesh.rotation.y = this.yaw;
      const motion = climbing || this.riding ? {speed:0} : travel(this.pmesh, dt, me.pos.x-oldX, me.pos.z-oldZ);
      const moving = motion.speed > 0.05;
      const firing = this.fishing || this.perch ? false : inp.mouse(0) || (gp && gp.rt > 0.4);
      if (moving && me.onGround) {
        this.walkT=(this.walkT||0)+dt*motion.speed/9;
        if (!landed) footstep(this,dt*motion.speed,sprint);
      }
      // weapons
      if (inp.pressed('Digit1')) this.wIdx = 0; if (inp.pressed('Digit2') || inp.gpPressed(3)) this.wIdx = ps.weapons.length > 1 ? 1 - this.wIdx : 0;
      if (this.wIdx >= ps.weapons.length) this.wIdx = 0;
      const w = ps.weapons[this.wIdx];
      if (w !== this.heldWeapon) this.showWeapon(w);
      let shoot = false;
      if (w && !climbing) {
        w._mag ??= w.weapon.mag;
        this.fireCool = Math.max(0,(this.fireCool || 0) - dt);
        if (this.reloading > 0) {
          const before=this.reloading;
          this.reloading=Math.max(0,before-dt);
          if(before>this.reloadLength*.3 && this.reloading<=this.reloadLength*.3)
            g.audio.mechanism(cellWeapon(w),1);
          if(!this.reloading) {
            w._mag=w.weapon.mag;
            g.audio.mechanism(cellWeapon(w),2);
          }
        }
        if (!this.reloading && !this.bashTime) {
          if ((inp.pressed('KeyF') || inp.gpPressed(5)) && !env.peaceful && !this.riding && !this.fishing && !this.perch) {
            this.silentStrike=silentTarget(this);
            this.bashTime = bashDuration;
          } else if (((inp.pressed('KeyR') || inp.gpPressed(2)) && w._mag < w.weapon.mag) || (firing && !this.fireCool && !w._mag)) {
            this.reloadLength = this.reloading = w.weapon.reload * ps.weaponMods.reload;
            g.audio.mechanism(cellWeapon(w),0);
          } else shoot = firing && !this.fireCool;
        }
        if (this.bashTime > 0) {
          const before = bashDuration-this.bashTime;
          this.bashTime = Math.max(0,this.bashTime-dt);
          if (before < bashImpact && bashDuration-this.bashTime >= bashImpact) {
            const target=this.silentStrike?null:bashTarget(this);
            if (this.silentStrike) {
              if (!takedown(this,this.silentStrike)) g.ui.toast('Takedown missed','#ffbf71');
              this.silentStrike=null;
            } else if (target) {
              noise(this,me.pos,12);
              const strike={owner:this.meProxy};
              const kind=registerHit(this,target.proxy,18+2*g.player.level,'kinetic',strike,false);
              this.proj.burst(target.center,new THREE.Vector3(0,1,0),0xffc46c,8,2.6,9);
              g.audio.contact(kind,1,Math.sin(direction(me.pos,target.pos,this.yaw)));
            }
          }
        }
      }
      handlingStep(this,w,dt,steady && !climbing && !this.reloading && !this.bashTime,moving);
      this.reloadPhase = this.reloading ? 1-this.reloading/this.reloadLength : 0;
      this.bashPhase = this.bashTime ? 1-this.bashTime/bashDuration : 0;
      const carry = sprint && moving && !shoot && !this.reloading && !this.bashTime &&
        this.time-(this.lastFire ?? -9) > 1.2;
      animateCharacter(this.pmesh, dt, { ...motion, crouch:this.crouch, grounded:me.onGround || !!climbing, velocity:me.velY,
        climb:climbing, terrain:env.type==='ground' && !this.riding && !this.perch && !support(env,me.pos) ? env.height : null,
        aim:w && !climbing && !this.fishing && !this.perch ? (carry ? .3 : 1) : 0, pitch:this.pitch, weapon:w, kick:shoot ? 1 : 0,
        reload:this.reloadPhase, bash:this.bashPhase });
      if (this.pmesh.userData.gun && !climbing && this.fishing !== this._rod) { this._rod = this.fishing; this.pmesh.userData.gun.visible = !this.fishing; }
      if (env.swim) swimPose(this);
      if (env.glide) skyPose(this, dt);
      if (this.riding) riderPose(this);
      else if (this.skimmer && !this.perch && (inp.pressed('KeyX') || inp.gpPressed(15))) callSkimmer(this);
      if (climbing) {
        if (me.onGround) this.climb=null;
        if (this.pmesh.userData.gun) this.pmesh.userData.gun.visible=me.onGround;
      }
      if (shoot) {
        w._mag--; this.fireCool = 1 / (w.weapon.rate * ps.weaponMods.rate);
        // Resolve this frame's input and camera pose before measuring the muzzle.
        this.updateCamera(0);
        const tip = this.fp ? this.viewGun.userData.muzzle.getWorldPosition(new THREE.Vector3()) : muzzleWorld(this.pmesh).clone();
        const shoulder=this.fp ? this.camera.position :
          me.pos.clone().setY(me.pos.y+this.pmesh.userData.height*(.68-.08*this.crouch));
        const origin=barrelOrigin(shoulder,tip,env.blocksShot);
        this.lastFire = this.time;
        const aim = this.aimPoint();
        fireWeapon(this.proj, w, origin, aim.sub(origin).normalize(), this.meProxy,
          {...ps.weaponMods,accuracy:1-.36*this.focus},null,this.aimActor);
      }
      if (this.party.length && (inp.pressed('KeyQ') || inp.gpPressed(14)))
        command(this, this.order === 'follow' ? 'hold' : this.order === 'hold' ? 'quiet' : 'follow');
      // medkit
      if (inp.pressed('KeyH') || inp.gpPressed(13)) this.useMedkit();
      if (inp.pressed('KeyV') || inp.gpPressed(11)) this.cycleView();
      this.field = exposureAt(env, me.pos, this.time);
      applyExposure(me, ps, env, this.time, dt, this.field);
      if (me.hp <= 0) { showDamage(this.pmesh,0); return this.die(); }
      // interact
      const angling = !!this.fishing;
      if (angling) updateFishing(this, dt);
      this.interact = climbing || angling ? null : this.findInteract();
      if (this.interact && (inp.pressed('KeyE') || inp.gpPressed(1))) this.doInteract(this.interact);
      if (g.mode !== this || this.intro) return;
    }
    updateSkimmer(this, dt); swimPools(this, dt); this.titanStep(dt);
    updateDevices(this);
    updateSquads(this);
    if (this.life) updateAmbient(this.life, dt, this.me.pos, this.env.height);
    if (this.env.camp) flicker(this.env.camp, this.time);
    updateHappenings(this, dt); surveyTick(this, dt);
    this.sniffT = (this.sniffT ?? 40) - dt;
    if (this.sniffT <= 0) { this.sniffT = 60; const pet = this.actors.find(a => a.pet && a.alive); if (pet) petSniff(this, pet); }
    this.scanT = (this.scanT || 0) - dt;
    if (this.scanT <= 0 && this.env.roster) { this.scanT = 0.5; scanWildlife(this); }
    for (const a of this.actors) if (a.alive) {
      if (a.companion) updateCompanion(this, a, dt);
      else this.updateActor(a, dt);
      if (this.death) return;
    }
    this.actors = this.actors.filter(a => a.alive);
    this.thinOut();
    guardStep(this);
    distantWildlife(this);
    showDamage(this.pmesh,me.hp/ps.hpMax);
    for (const a of this.party) showDamage(a.mesh,a.hp/a.hpMax);
    for (const a of this.party) if (a.fall && a.fall.age < a.fall.duration) fallPose(a.fall, dt);
    for (let i=this.fallen.length-1; i>=0; i--) {
      const f = this.fallen[i];
      if (f.age < f.duration) fallPose(f, dt);
      else f.age += dt;
      if (f.age >= 4) {
        this.scene.remove(f.mesh);
        disposeTree(f.mesh);
        this.fallen.splice(i,1);
      }
    }
    const targets = [this.meProxy, ...this.actors.map(a => a.proxy), ...titanTargets(this), ...(env.targets || [])];
    this.proj.update(dt, targets);
    if (this.death) return;
    for (const d of this.extracting) if (d.update(dt)) this.extracting.delete(d);
    for (const c of this.crates) {
      if (c.opened || c.pos.distanceToSquared(me.pos)<10000) c.update(dt,this.time);
    }
    for (let i=this.opening.length-1;i>=0;i--) {
      const c=this.opening[i];
      if (!c.update(dt,this.time)) continue;
      this.opening.splice(i,1);
      if (c.drop) { this.scene.remove(c.mesh); disposeTree(c.mesh); }
    }
    env.update && env.update(dt, this);
    this.updateCamera(dt); titanShake(this);
    this.updateHud();
  }
  aimPoint() {
    const cam = this.camera; const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    let best = null, bt = 250;
    for (const a of this.actors) {
      if (!a.alive || a.companion) continue;
      const c = a.center; const toC = _v.copy(c).sub(cam.position); const t = toC.dot(dir);
      if (t < 0 || t > bt) continue;
      const perp = toC.addScaledVector(dir, -t).length();
      // generous snap for touch/gamepad aiming
      const tol = this.game.input.lastDevice === 'kbm' ? 0.4 : 1.2 + t * 0.06;
      if (perp < a.radius + tol && (a.team === 'h' || tol < 1) &&
          coverEntry(cam.position,c,this.env.blocksShot)===Infinity) { bt = t; best = a; }
    }
    let part = null;
    for (const p of [...titanAims(this), ...(this.env.targets || []).filter(t => t.alive)]) {
      const toC = _v.copy(p.pos).sub(cam.position), t = toC.dot(dir);
      if (t < 0 || t > bt) continue;
      const tol = this.game.input.lastDevice === 'kbm' ? .4 : p.team === 'h' ? 1.2 + t * .06 : .4;
      if (toC.addScaledVector(dir, -t).length() < p.radius + tol && coverEntry(cam.position, p.pos, this.env.blocksShot) === Infinity) { bt = t; part = p; }
    }
    this.aimActor = part || (best ? best.proxy : null);
    if (part) return part.pos.clone();
    if (best) return best.center.clone();
    // march to world
    const p=cam.position.clone().addScaledVector(dir,200);
    const at=coverEntry(cam.position,p,this.env.blocksShot,.14);
    return at<1 ? p.lerp(cam.position,1-at) : p;
  }
  useMedkit() {
    const g = this.game; const idx = g.player.inventory.findIndex(i => i.kind === 'medkit');
    if (idx < 0) return g.ui.toast('No medkits', '#ff7a5a');
    const mk = g.player.inventory.splice(idx, 1)[0];
    this.me.hp = Math.min(this.ps.hpMax, this.me.hp + mk.heal * this.ps.healPct);
    g.ui.toast(`+${Math.round(mk.heal * this.ps.healPct)} health`, '#7ee08a');
  }
  angryParent(p) { angryParent(this, p); }
  startHappening(type) { return startHappening(this, type); }
  // The camp elder's job for this landing.
  campProgress(type, a, src) {
    const q = this.campQuest;
    if (!q || q.done || q.type !== type) return;
    if (type === 'hunt' && (a.species !== q.species || !(src?.owner?.isPlayer || src?.owner?.pet || src?.owner?.companion))) return;
    if (type === 'log' && a.key !== q.species) return;
    if (type === 'gather' && a.name !== q.name) return;
    q.got++;
    if (q.got >= q.need) { q.done = true; this.game.ui.toast('Camp job done · return to the elder', '#ffd34d'); }
    else this.game.ui.toast(questLine(q), '#ffd34d');
  }
  sendScout() {
    const r = this.rng, at = this.env.pois?.filter(o => o.kind !== 'spring').sort((x, y) => y.pos.distanceTo(this.me.pos) - x.pos.distanceTo(this.me.pos))[0];
    const pos = at ? at.pos.clone().add(new THREE.Vector3(3, 0, 2)) : this.me.pos.clone().add(new THREE.Vector3(120, 0, 80));
    const scout = this.addActor({ ...strandedSpec(this.U, r, this.env.level, pos), traveler: null });
    scout.camper = 'scout'; scout.npc = { ...scout.npc, speciesName: scout.npc.speciesName };
    const sp = this.env.roster?.find(s => s.temper === 'predator');
    if (sp) for (let i = 0; i < 2; i++) this.addActor({ kind: 'creature', seed: sp.seed, plan: sp.plan, pack: sp.seed + 77, level: this.env.level, team: 'h', aggro: 30, name: sp.name, species: sp.key, temper: 'predator', scale: sp.scale, pos: pos.clone().add(new THREE.Vector3(9 + i * 3, 0, -6)) });
    return scout;
  }
  wakeSurvivor(p) { wakeSurvivor(this, p); }
  updateActor(a, dt) {
    const env = this.env, me = this.me;
    // Settlement staff hold their posts and never fire a hidden weapon.
    if (a.townId && a.stationary) {
      const nearby=me.pos.distanceTo(a.pos)<5;
      a.dutyYaw ??= a.mesh.rotation.y;
      face(a.mesh,nearby ? Math.atan2(a.pos.x-me.pos.x,a.pos.z-me.pos.z) : a.dutyYaw,dt);
      const time=this.time+a.npc.seed%13;
      const job=a.npc.role==='engineer'?'Repair':a.npc.role==='scientist'?'Console':'Inspect';
      const gesture=nearby ? (time%6<3?'Talk':'Listen') : job;
      if (a.gesture!==gesture) { a.gesture=gesture; a.gestureTime=0; }
      a.gestureTime+=dt;
      crewPose(a.mesh,dt,{terrain:env.height},gesture,a.gestureTime,Math.min(1,a.gestureTime*3));
      return;
    }
    const firearm=a.lance?.item || a.npc?.weapon;
    const reload=firearm ? magazine(a,firearm.weapon,dt) : 0;
    // pick target
    if (!a.squad) a.reaction -= dt;
    if (!a.squad && a.reaction <= 0) {
      a.reaction = 0.5;
      if (a.team === 'h') {
        const distance = me.pos.distanceTo(a.pos);
        const engaged = a.target?.companion && a.target.alive && a.target.pos.distanceTo(a.pos) < distance;
        if (!engaged && me.alive && distance < a.aggro) a.target = me;
        else if (a.target === me && distance > a.aggro * 1.8) a.target = null;
      }
      if (!a.target || (a.target.alive === false)) {
        a.target = null;
        if (a.team !== 'n') for (const o of this.actors) if (o !== a && o.alive && o.team !== a.team && o.team !== 'n' && o.pos.distanceTo(a.pos) < 30) { a.target = o; break; }
        if (a.team === 'h' && me.alive && me.pos.distanceTo(a.pos) < a.aggro) a.target = this.me;
      }
    }
    a.stagger=Math.max(0,(a.stagger||0)-dt);
    let moveTo = null, speed = a.kind === 'creature' ? (6 + a.level * 0.1) * (a.spd || 1) : 4.5;
    const t = a.target && (a.target.isPlayer ? (me.alive ? me : null) : (a.target.alive ? a.target : null));
    if (a.kind === 'creature') {
      const before=a.strike;
      const fleeing = a.team === 'n' ? neutralMind(this, a, dt) : null;
      const follow = a.pet ? petFollow(this, a) : null;
      moveTo = fleeing || follow || (a.team === 'n' ? hunt(this, a, null, dt) : hunt(this,a,a.pet ? (a.target?.alive ? a.target : null) : t,dt));
      if (follow) speed *= a.pos.distanceTo(me.pos) > 14 ? 3.2 : 2.4;
      if (a.strike && before!==a.strike) creatureSound(this,a,'Threat');
      speed *= fleeing ? 1.45 : t && a.team !== 'n' ? 1.25 : .35;
    } else if (t) {
      const d = t.pos.distanceTo(a.pos);
      a.mesh.rotation.y = Math.atan2(-(t.pos.x - a.pos.x), -(t.pos.z - a.pos.z));
      const w=firearm.weapon;
      a.cool -= dt;
      // A wall cancels the telegraph. Require a fresh wind-up on reacquisition.
      if(d<w.range && (this.time>=(a.sightAt||0) || t!==a.sightTarget || !a.blocked && a.cool<=0 && a.windup<=0)) {
        a.sightAt=this.time+.12; a.sightTarget=t;
        const start=a.center.clone(), end=t.isPlayer?this.meProxy.pos:t.center;
        a.blocked=coverEntry(start,end,env.blocksShot,.13)<Infinity;
      }
      if (a.team==='h') {
        if (a.squad && (a.plan && !a.plan.failed || a.order==='Calling' || a.order==='Ambush' || a.order==='Pin')) {
          moveTo=nextStep(a);
        } else moveTo=maneuver(a,t,this.time,reload>0);
        speed*=tactics[a.style].pace;
      } else if (!a.stationary) {
        const pref=Math.min(18,w.range*.5);
        if (a.blocked || d>pref) moveTo=t.pos;
        else if (d<pref*.5) moveTo=retreat.copy(a.pos).sub(t.pos).add(a.pos);
      }
      if (a.lance) {
        charge(this,a,t,dt);
        if (a.aimTgt || a.kick) moveTo=null;
      } else if (a.blocked || d>=w.range) {
        a.aimTgt=null;
        a.salvo=a.windup=0;
      } else if (t!==a.aimTgt) {
        a.aimTgt=t;
        a.salvo=0;
        a.windMax=WINDUP+Math.random()*WINDUP_JITTER+(a.team==='h' && a.style==='long' ? .34 : 0);
        a.windup=a.windMax;
        a.aimCue=false;
      } else if (a.windup>0) {
        a.windup -= dt;
        if (!a.aimCue && t.isPlayer) { a.aimCue = true; this.game.audio.aimIn(d,Math.sin(direction(me.pos,a.pos,this.yaw))); }
      }
      if (!a.lance && !holdFire(a,this.time) && !a.blocked && !a.stagger && !a.reload && a.cool <= 0 && d < w.range && a.windup <= 0) {
        a.cool=fireInterval(a,w,Math.random());
        const mz = muzzleWorld(a.mesh); const origin = mz ? mz.clone() : a.center.clone().setY(a.center.y + 0.2);
        a.rounds--; a.kick = 1;
        const tgt = t.isPlayer ? this.meProxy.pos.clone() : t.center.clone();
        const error=a.style==='long' && a.team==='h' ? .65 : 1;
        tgt.x+=(Math.random()-.5)*1.6*error;
        tgt.y+=(Math.random()-.5)*1.2*error;
        fireWeapon(this.proj, a.npc.weapon, origin, tgt.sub(origin).normalize(), a, { dmg: 0.5, rate: 1, vel: 1 }, null);
      }
    } else {
      if (a.lance) cancelCharge(a);
      a.aimTgt=null; a.windup=0;
      if (a.squad) {
        a.cool=Math.max(0,a.cool-dt);
        moveTo=nextStep(a);
        if (a.order==='Patrol' || a.order==='Reserve') speed*=.48;
        if (!moveTo && a.squad.engaged) {
          const last=a.squad.last;
          const bearing=Math.atan2(a.pos.x-last.x,a.pos.z-last.z);
          face(a.mesh,bearing+Math.sin(this.time*2)*.48,dt);
        }
      } else {
        a.wanderT -= dt;
        if (a.wanderT <= 0) { a.wanderT = 3 + Math.random() * 5; a.wanderTo.copy(a.home).add(new THREE.Vector3((Math.random() - .5) * 16, 0, (Math.random() - .5) * 16)); }
        if (!a.stationary && a.wanderTo.distanceTo(a.pos) > 1.5) { moveTo = a.wanderTo; speed *= 0.35; }
        if (a.team === 'p' && me.alive && me.pos.distanceTo(a.pos) < 6) { a.mesh.rotation.y = Math.atan2(-(me.pos.x - a.pos.x), -(me.pos.z - a.pos.z)); moveTo = null; }
      }
    }
    const oldX = a.pos.x, oldZ = a.pos.z;
    if (a.stagger) speed*=.28;
    if (a.stationary && a.squad) moveTo=null;
    if (moveTo) {
      const dir = _v.copy(moveTo).sub(a.pos).setY(0); const l = dir.length();
      if (l > 0.1) {
        dir.multiplyScalar(a.squad ? Math.min(1,speed*dt/l) : speed*dt/l);
        avoidZones(env.zones, a.pos, dir);
        a.pos.add(dir);
        if (!t) {
          if (a.kind === 'creature') a.mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
          else face(a.mesh, Math.atan2(-dir.x, -dir.z), dt);
        }
        env.collide(a.pos, a.radius);
        if (a.squad && !safeGround(env,a.pos.x,a.pos.z)) a.pos.set(oldX,a.pos.y,oldZ);
      }
    }
    a.pos.y = env.height(a.pos.x, a.pos.z);
    const terrain=env.type==='ground' && a.pos.distanceToSquared(me.pos)<55*55 ? env.height : null;
    if (a.kind === 'creature') {
      const plan=a.mesh.userData.plan;
      if (terrain && plan!=='flyer' && plan!=='floater') incline(a.mesh,terrain,1);
      else if (a.mesh.rotation.x || a.mesh.rotation.z) a.mesh.rotation.set(0,a.mesh.rotation.y,0,'YXZ');
      const movement = travel(a.mesh,dt,a.pos.x-oldX,a.pos.z-oldZ);
      animateCreature(a.mesh,dt,{speed:movement.speed,hunting:!!t,feeding:a.feeding,strike:a.strike});
    }
    else {
      let pitch = 0;
      if (t) { const tp = t.isPlayer ? this.meProxy.pos : t.center; pitch = Math.atan2(tp.y - (a.pos.y + a.height * 0.62), Math.hypot(tp.x - a.pos.x, tp.z - a.pos.z)); }
      const movement=travel(a.mesh,dt,a.pos.x-oldX,a.pos.z-oldZ);
      const phase=a.mesh.userData.motion?.phase;
      animateCharacter(a.mesh, dt, { terrain, ...movement, weapon: firearm, reload, aim: t || reload ? 1 : 0, pitch: clamp(pitch, -0.9, 0.9), kick: a.kick || 0 });
      guardStride(this,a,movement.speed*dt,phase);
      this.aimTell(a, t, dt);
      a.kick = 0;
    }
    if (env.bound) { a.pos.x = clamp(a.pos.x, -env.bound, env.bound); a.pos.z = clamp(a.pos.z, -env.bound, env.bound); }
  }
  // Muzzle glow that builds up while an NPC aims in, flares as it fires, then fades.
  aimTell(a, t, dt) {
    const mz = a.mesh.userData.muzzle; if (!mz) return;
    if (!a.tell) { a.tell = glowSprite(a.team === 'h' ? 0xff5030 : 0x6fdcff, 1, 0); a.tell.visible = false; mz.add(a.tell); }
    const s = a.tell, m = s.material;
    if (a.lance) m.color.setHex(a.lance.phase==='locked'?0xff321b:0xffb63a);
    let op, sc;
    if (t && a.windup > 0 && a.windMax) {
      const k = 1 - a.windup / a.windMax;
      op = 0.25 + 0.7 * k * (0.85 + 0.15 * Math.sin(this.time * 40));
      sc = 0.35 + 0.95 * k;
    } else if (a.kick) { op = 1; sc = 1.5; }
    else { op = Math.max(0, m.opacity - dt * 5); sc = a.flareSize || 1; }
    a.flareSize=sc;
    if (a.lance) sc*=.56;
    // keep the tell readable at range: past 15 m it stops shrinking with distance
    if (op > 0.01) sc *= Math.max(1, this.camera.position.distanceTo(a.pos) / 15);
    m.opacity = op; s.scale.setScalar(sc); s.visible = op > 0.01;
  }
  findInteract() {
    const p = this.me.pos;
    if (this.env.home) return this.env.interaction(p);
    if (this.perch) return titanPrompt(this);
    if (this.riding) return { type: 'dismount', label: 'Step off' };
    const device=devicePrompt(this);
    if (device) return device;
    const fallen = this.party.find(a => !a.alive && a.pos.distanceTo(p) < 3.2);
    if (fallen && this.game.player.inventory.some(it => it.kind === 'medkit'))
      return { type: 'revive', a: fallen, label: 'Revive ' + fallen.npc.name + ' · 1 medkit' };
    if (this.exit && p.distanceTo(this.exit.pos) < this.exit.r) return { type: 'exit', label: this.exit.label };
    const bed = gardenPrompt(this);
    if (bed) return bed;
    if (this.env.sheltered?.(p)) return { type: 'base', label: 'Base storage and upgrades' };
    if (this.env.towns) {
      const local = localInteraction(this);
      if (local) return local;
    }
    let best = null, bd = 3.2;
    for (const a of this.actors) if (a.team === 'p' && a.npc && !a.companion) { const d = a.pos.distanceTo(p); if (d < bd) { bd = d; best = { type: 'talk', a, label: `Talk to ${a.npc.name} (${a.quartermaster ? 'Quartermaster' : travelerTitle(a) || a.npc.roleName})` }; } }
    for (const c of this.crates) { const d = c.pos.distanceTo(p); if (d < bd) { bd = d; best = { type: 'crate', c, label: cacheLabel(c) }; } }
    // Keep the longer reach for a vein, but never replace a closer prompt.
    for (const dp of this.deposits) {
      const d=dp.pos.distanceTo(p);
      if (d >= (best ? bd : 4)) continue;
      bd=d;
      const n=yieldLeft(dp,this.ps.mining);
      best={type:'mine',d:dp,label:`Extract ${dp.label} · ${n}${dp.remaining ? ' left' : ''}`};
    }
    if (this.env.pois) best = poiInteract(this, p, best, best ? bd : 3.4);
    if (this.env.camp?.pos && Math.hypot(this.env.camp.x - p.x, this.env.camp.z - p.z) < 3.2) best = { type: 'fire', label: 'Rest by the campfire' };
    if (!best || best.type === 'poi') for (const a of this.actors) if (tameable(a) && a.pos.distanceTo(p) < 3.6 + (a.mesh.userData.radius || 0)) { best = { type: 'tame', a, label: tameLabel(this.game.player, a) }; break; }
    if (this.env.swim) return this.ray ? reefPrompt(this) : best || reefPrompt(this);
    if (this.env.temple) return best || templePrompt(this);
    if (this.env.glide) return this.ray ? skyPrompt(this) : best || skyPrompt(this);
    return best || titanPrompt(this) || (mountable(this) ? { type: 'mount', label: 'Ride the skimmer' } : null);
  }
  doInteract(it) {
    const g = this.game;
    if (this.env.home) this.env.use(this, it);
    else if (it.type === 'mount') mount(this);
    else if (it.type === 'titan') useTitan(this);
    else if (it.type === 'reef') useReef(this, it);
    else if (it.type === 'sky') useSky(this, it);
    else if (it.type === 'temple') useTemple(this, it);
    else if (it.type === 'dismount') dismount(this);
    else if (it.type === 'sabotage') beginSabotage(this,it.device);
    else if (it.type === 'exit') this.env.onExit(this);
    else if (it.type === 'bed') useBed(this, it.i);
    else if (it.type === 'base') g.ui.openMenu('bases');
    else if (it.type === 'revive') rescue(this, it.a);
    else if (it.type === 'dispatch' || it.type === 'supplier' || it.type === 'fieldwork') useLocal(this, it);
    else if (it.type === 'talk') g.ui.talk(it.a.npc, this, it.a);
    else if (it.type === 'poi') usePoint(this, it.poi);
    else if (it.type === 'fire') { this.me.hp = this.ps.hpMax; this.me.shield = this.ps.pShieldMax; g.ui.toast('You rest by the fire with the nomads · fully restored', '#ffb05a'); }
    else if (it.type === 'tame') {
      const res = tryTame(this, it.a, this.rng.next());
      if (res === 'cost') g.ui.toast(`You need ${2} Xeno Biomatter. Hunt or harvest some first.`, '#ff7a5a');
      else if (res === 'tamed') { g.ui.toast(`${g.player.pet.name} the ${g.player.pet.species} is yours now. It will follow you to every world.`, '#9fe8b0', { milestone: true }); g.save(false); }
      else if (res === 'spooked') { provoke(this, it.a, this.me); g.ui.toast(`The ${it.a.name} takes it badly!`, '#ff7a5a'); }
      else { it.a.fleeT = 3; it.a.fleeFrom = this.me.pos.clone(); g.ui.toast(`The ${it.a.name} sniffs the biomatter and backs away. Try again, maybe sneaking.`, '#ffd34d'); }
    }
    else if (it.type === 'crate') {
      const c=it.c, index=this.crates.indexOf(c);
      if (index<0) return;
      const first=collectCache(this,c);
      recordCache(g.player,this.env,c);
      if (first && !c.drop) {
        actionSound(this,c.relic?'vaultSeal':'caseLatch',c.pos,c.relic ? .51 : .74,12,1.24,.32);
        rewardTeam(this,5);
      }
      if (c.empty) {
        this.crates.splice(index,1);
        this.opening.push(c);
      }
    } else if (it.type === 'mine') {
      const d = it.d;
      const index=this.deposits.indexOf(d);
      if (index<0) return;
      const n=yieldLeft(d,this.ps.mining);
      const got = g.addCargo(d.commodity, n);
      if (got > 0) {
        g.ui.toast(`+${got} ${d.label}`, '#ffd34d');
        d.remaining = n - got;
        recordMining(g.player,this.env,d,n);
        d.extract(n,d.remaining);
        const ore=d.commodity==='ore';
        actionSound(this,ore?'oreBreak':'crystalBreak',d.pos,ore ? .79 : .86,15,
          d.commodity==='relic' ? .82 : ore ? 1.15 : 1.28);
        this.extracting.add(d);
        noise(this,d.pos,15);
        g.addXP(got + (d.remaining ? 0 : 4), null);
        if (d.remaining) return;
        rewardTeam(this, 4);
        this.deposits.splice(index,1);
      }
    }
  }
  cycleView() {
    this.fp = !this.fp;
    this.game.settings.footView = this.fp ? 1 : 0; this.game.persistSettings();
    this.game.ui.toast(this.fp ? 'First-person view' : 'Third-person view', '#9fd8ff');
  }
  updateCamera(dt) {
    const me = this.me, cam = this.camera;
    this.pmesh.visible = !this.fp; this.viewGun.visible = this.fp && !this.climb && !this.fishing && this.ps.weapons.length > 0;
    if (this.fp) {
      // eyes sit just below the top of the head; the view rifle bobs while walking and kicks when firing
      const h = this.pmesh.userData.height || 2.3;
      cam.position.set(me.pos.x, me.pos.y + h * 0.86 - .22*(this.crouch||0), me.pos.z);
      cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      cam.rotation.x += this.recoil;
      const vg = this.viewGun, bob = this.walkT || 0;
      const swing=.011*this.stride*(1-.76*this.focus);
      vg.position.set(.2-.116*this.focus+Math.sin(bob*8)*swing,
        -.196+.051*this.focus+Math.cos(bob*16)*swing*.65,-.58-.052*this.focus);
      viewCombat(this, vg, this.heldWeapon);
      return;
    }
    const head = _v.copy(me.pos); head.y += 1.9-.22*(this.crouch||0);
    const dist = this.env.swim ? (this.ray ? 8.5 : 5.2) : this.env.glide ? (this.ray ? 11 : this.gliding ? 7.5 : 4.8) : this.env.type !== 'ground' ? 3.9 : this.perch ? 8 : this.riding ? 6.6 + Math.min(2.4, (this.skimmer.speed || 0) * .06) : 4.8;
    const off = new THREE.Vector3(1.1, 0.45, dist);
    if (this.gliding) off.y += 2.1;
    off.applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const want = head.clone().add(off);
    // keep camera out of walls
    const step = want.clone().sub(head); const L = step.length(); step.divideScalar(L);
    const stop=coverEntry(head,want,this.env.blocksShot);
    const clear=stop===Infinity?L:Math.max(0,stop*L-.24);
    cam.position.copy(head).addScaledVector(step,clear);
    if (this.env.swim) cam.position.y = Math.min(cam.position.y, -.35);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    cam.rotation.x += this.recoil;
  }
  updateHud() {
    const ui = this.game.ui, me = this.me, ps = this.ps;
    const w = ps.weapons[this.wIdx];
    const local = this.env.towns ? localTarget(this) : null;
    ui.footHud({
      decoy: decoyStatus(this),
      destination: this.env.objective?.() || squadWarning(this) || (this.env.sheltered?.(me.pos) ? 'Sheltered' + (this.env.base.solar ? ' · Shield recovery ×2' : '') : local?.hud),
      hp: me.hp / ps.hpMax, shield: me.shield / ps.pShieldMax, hpTxt: `${Math.ceil(Math.max(0, me.hp))}/${Math.round(ps.hpMax)}`, shieldTxt: `${Math.ceil(me.shield)}/${Math.round(ps.pShieldMax)}`,
      weapon: this.env.home ? this.env.room(me.pos.z) : w ? w.name : 'Unarmed', tier: w ? w.tier : 0, ammo: w ? (this.reloading > 0 ? 'Reloading…' : `${w._mag ?? w.weapon.mag} / ${w.weapon.mag}`) : '',
      team: this.party.length ? orders[this.order] + ' · ' + this.party.map(a => a.alive ? Math.ceil(100 * a.hp / a.hpMax) + '%' : 'DOWN').join(' / ') : '',
      medkits: this.game.player.inventory.filter(i => i.kind === 'medkit').length, hazard: this.env.sheltered?.(me.pos) ? 0 : this.env.hazard, warning: this.field?.label, room: this.env.deck?.roomAt(me.pos.x, me.pos.z).name,
    });
    const edge = !this.climb && me.onGround && !this.bashTime && !this.reloading && edgeAt(this.env,me.pos,this.yaw);
    const jump = this.game.touch.active ? 'JUMP' : this.game.input.padActive ? 'A' : 'Space';
    const cabin = this.kind === 'ground' && this.interact?.type === 'exit';
    const key = this.game.touch.active ? 'CABIN' : this.game.input.padActive ? 'D-pad ↑' : 'B';
    const strike=!this.bashTime && silentTarget(this);
    const bash=this.game.touch.active?'BASH':this.game.input.padActive?'RB':'F';
    const device=deviceStatus(this);
    document.body.classList.toggle('riding', !!this.riding);
    // On touch, the call button shows only when the bike is far off and nothing else wants the space.
    const call=this.game.touch.callButton;
    if (call) call.hidden=!this.skimmer || this.riding || !!device || !!strike || !!this.interact || !!edge || this.skimmer.calling || this.skimmer.pos.distanceTo(me.pos)<15;
    ui.prompt(this.fishing ? fishingPrompt(this) : this.riding ? rideHud(this) : device || (strike ? bash+' · Silent takedown' : this.interact ? 'E · ' + (cabin ? 'Launch  /  ' + key + ' · Enter cabin' : this.interact.label) : edge ? jump + ' · Climb' : null));
    const bars = [];
    for (const a of this.actors) {
      const d = a.pos.distanceTo(me.pos); if (d > 45) continue;
      const top = a.pos.clone(); top.y += a.height + 0.5;
      const v = top.project(this.camera);
      if (v.z>1 || v.z< -1 || Math.abs(v.x)>.97 || Math.abs(v.y)>.92) continue;
      if (this.time>=(a.barCheck||0)) {
        a.barCheck=this.time+.16;
        a.obscured=coverEntry(this.camera.position,a.center,this.env.blocksShot,.22)<Infinity;
      }
      if (a.obscured || (a.team==='p' && !a.companion && d>13)) continue;
      const commander=!!a.lance;
      const phase=commander ? ({charging:a.lance.angles.length===3?'Fan charge':'Charging',locked:'Dodge',interrupted:'Interrupted',recovering:'Recovering'})[a.lance.phase] : '';
      const action=a.squad?.call?.caller===a?'Calling backup':a.order==='Flank'?'Moving wide':
        a.order==='Investigate'?'Investigating':a.order==='Reinforcing'?'Reinforcing':a.order==='Peek'?'Peeking':'';
      const label=action && !commander ? tactics[a.style].name+' · '+action : commander ? 'Commander · '+(phase || a.npc.name) :
        d<18 ? (a.npc?.name || a.name)+(a.companion?' · '+duty(a.npc):
          a.style && a.team==='h'?' · '+tactics[a.style].name+' '+a.level:' · '+a.level) : '';
      bars.push({commander,caller:a.squad?.call?.caller===a, x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, f: a.hp / a.hpMax, hostile: a.team === 'h', name: label });
    }
    const clear=[];
    for(const bar of bars.sort((a,b)=>Number(b.caller)-Number(a.caller) || Number(b.commander)-Number(a.commander) || Number(b.hostile)-Number(a.hostile))) {
      if(clear.length>=8) break;
      const overlaps=b=>Math.abs(b.x-bar.x)<Math.max(87,3.2*(b.name.length+bar.name.length)+10)
        && Math.abs(b.y-bar.y)<26;
      const caller=bar.commander && clear.find(b=>b.caller && overlaps(b));
      if (caller) bar.y=caller.y+(caller.y>60?-30:30);
      if (!clear.some(overlaps)) clear.push(bar);
    }
    ui.worldBars(clear);
    if (this.exit) { const v = this.exit.pos.clone(); v.y += 3; v.project(this.camera); ui.navMarkers([...(local?.markers || []), ...scoutMarkers(this), ...(this.env.pois ? poiMarkers(this) : []), ...this.rideMarkers(), ...[happeningMarker(this), titanMark(this)].filter(Boolean), ...(v.z < 1 ? [{ name: this.exit.label.replace(/^.*?· /, ''), d: Math.round(this.exit.pos.distanceTo(me.pos)), s: { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }, c: '#9fd8ff' }] : [])]); }
    const scale=this.sneaking?38:80;
    const blips = this.actors.filter(a=>a.alive && a.pos.distanceTo(me.pos)<scale).map(a=>{
      const rel=a.pos.clone().sub(me.pos).applyAxisAngle(new THREE.Vector3(0,1,0),-this.yaw);
      const fan=this.sneaking && a.squad ? visionFan(this,a) : null;
      return {x:rel.x/scale,z:rel.z/scale,y:0,c:a.team==='h'?'#ff4d4d':a.team==='n'?'#e6d36a':'#7ee08a',fan,
        alert:a.target===me,watch:a.suspicion>0};
    });
    if (this.env.pois && !this.sneaking) poiBlips(this, scale, blips);
    if (this.titan && !this.sneaking && this.titan.pos.distanceTo(me.pos) < scale) { const v = this.titan.pos.clone().sub(me.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw); blips.push({ x: v.x / scale, z: v.z / scale, y: 0, c: '#ffcf7a' }); }
    if (this.skimmer && !this.sneaking) {
      const dot = (x, z, c) => { const dx = x - me.pos.x, dz = z - me.pos.z; if (Math.hypot(dx, dz) > scale) return; const v = new THREE.Vector3(dx, 0, dz).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw); blips.push({ x: v.x / scale, z: v.z / scale, y: 0, c }); };
      for (const o of glassBlips(this)) dot(o.x, o.z, '#ffd98a');
      if (!this.riding) dot(this.skimmer.pos.x, this.skimmer.pos.z, '#7fe6ff');
    }
    for (const [x, z, c] of [...reefBlips(this), ...skyBlips(this)]) { const v = new THREE.Vector3(x - me.pos.x, 0, z - me.pos.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw); if (v.length() < scale) blips.push({ x: v.x / scale, z: v.z / scale, y: 0, c }); }
    if (this.sneaking) deviceBlips(this,blips,scale);
    else if (local) blips.push(local.radar);
    ui.radar(blips);
  }
  // On lighter presets, people too far off to make out aren't drawn. They still walk about.
  thinOut() {
    if (this.kind !== 'ground' || Q.drawDist > 300) return;
    const far = Q.drawDist * .56;
    for (const a of this.actors) if (a.npc && !a.companion) {
      const hide = a.team !== 'h' && a.pos.distanceTo(this.me.pos) > far;
      if (hide !== !!a.unseen) { a.unseen = hide; a.mesh.visible = !hide; }
    }
  }
  titanStep(dt) { updateTitan(this, dt); }
  rideMarkers() {
    return [...rideMarks(this), ...reefMarks(this), ...skyMarks(this), ...templeMarks(this)].map(([name, pos, c, up]) => {
      const v = pos.clone(); v.y += up; v.project(this.camera);
      return v.z < 1 ? { name, d: Math.round(pos.distanceTo(this.me.pos)), s: { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }, c } : null;
    }).filter(Boolean);
  }
  savePlayer() { const P = this.game.player; P.hp = Math.min(1, Math.max(0, this.me.hp / this.ps.hpMax)); P.pshield = this.me.shield / this.ps.pShieldMax; }
  showWeapon(item) {
    if (item !== this.heldWeapon) {
      this.silentStrike=null;
      this.reloading = this.reloadPhase = this.bashPhase = this.bashTime = this.gunKick = 0;
      this.recoil=0;
      this.pmesh.userData.pose.shot = 0;
    }
    this.heldWeapon = item;
    syncPersonal(this);
  }
  refreshStats() {
    const next = personalStats(this.game.player);
    if (this.env.home) next.weapons = [];
    if (this.me) {
      this.me.hp *= next.hpMax / this.ps.hpMax;
      this.me.shield *= next.pShieldMax / this.ps.pShieldMax;
    }
    this.ps = next;
    if (this.wIdx >= next.weapons.length) this.wIdx = 0;
    this.syncVisuals();
  }
  syncVisuals() {
    this.showWeapon(this.ps.weapons[this.wIdx]);
    if (this.env.shipMesh) {
      syncHull(this.env.shipMesh, this.game.player);
      dockPose(this.env.shipMesh,this.env.shipRest,this.intro?.progress ?? 1);
    }
    this.env.syncGear?.();
  }
  resume() {
    this.refreshStats();
    this.me.hp = this.game.player.hp * this.ps.hpMax;
    this.me.shield = this.game.player.pshield * this.ps.pShieldMax;
    showDamage(this.pmesh,this.game.player.hp);
    this.game.ui.setMode('foot');
  }
  dispose() {
    endTitan(); endReef();
    this.env.dispose?.();
    this.scene.traverse(o => { if (o.isGroup) o.userData.retired = true; });
    this.proj.clear(); disposeTree(this.scene);
  }
}
