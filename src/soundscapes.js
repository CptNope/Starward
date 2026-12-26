import { front, underRoof } from './atmosphere.js';
import { direction, spatial } from './field-sound.js';
import { settlementCues } from './settlement-cues.js';
import { actionCues } from './action-cues.js';
import { wildCues } from './wild-cues.js';
import { ambienceCues } from './ambience-cues.js';

const clamp = x => Math.min(1, Math.max(0, x));
const distance = (p,q) => Math.hypot(p.x-q.x, p.z-q.z);
const balance = (m,q) => .68*Math.sin(direction(m.me.pos,q,m.yaw));
const volumes = { desert:.18, ice:.23, jungle:.14, volcanic:.32, toxic:.21, barren:.29, ocean:.32, crystal:.13 };
const equipment = { helm:'bridge', scan:'bridge', console:'bridge', power:'reactor', reactor:'reactor',
  fabricator:'workshop', bench:'workshop' };

// Use the same weather, machinery and listener coordinates as the visible scene.
// Several fixtures of a kind share one voice, weighted toward the nearest one.
export function soundscapeMix(m) {
  const layers = {};
  function add(id, gain, rate=1, cutoff=16000, pan=0) {
    if (gain > .003 && gain > (layers[id]?.gain || 0)) layers[id] = {gain,rate,cutoff,pan};
  }
  if (!m || m.death) return layers;
  const {env, time} = m;
  if (m.kind === 'space') {
    const p=m.player;
    if (!p.alive) return layers;
    const load=clamp(.72*p.throttle+.28*clamp(p.vel.length()/p.st.speed));
    const boost=p.boosting ? 1 : 0, cruise=m.cruise;
    const pitch=Math.max(.72,1.06-.06*p.hc.size);
    const cabin=m.seated, level=cabin ? .74 : 1, cutoff=cabin ? 1300 : 12500;
    add('idle',(.32-.19*load)*level, pitch*(.91+load*.22),cutoff);
    add('thrust',(.31*load+.15*boost)*(1-.72*cruise)*level,pitch*(.74+.44*load+.21*boost),cutoff);
    add('cruise',.33*cruise*level,.85+.27*cruise,cutoff);
    if (cabin) add('bridge',.12);
    if (m.descent) add('gust',.13*clamp(m.descent.t/2),1.12,3200);
  } else if (m.kind === 'ground') {
    const pos=m.me.pos, id=env.biome.id, seed=env.planet.seed;
    const weather=front(seed,time), wet=id==='ocean'||id==='jungle';
    const cover=env.sheltered(pos)||underRoof(pos,env.roofs);
    const level=cover ? .32 : 1, cutoff=cover ? 730 : 14500;
    const drift=.94+((seed>>>0)%17)*.007+.016*Math.sin(time*.21);
    // Surf and bubbling pools recede as you climb above the waterline.
    const shore=id==='ocean' || id==='toxic' ? .46+.69*clamp(1-(pos.y-env.waterY)/9) : 1;
    const presence=m.field?.exposed ? 1.3 : 1;
    add(id,volumes[id]*level*shore*presence*(.86+.24*weather),id==='crystal' ? drift*.68 : drift,cutoff);
    add(wet?'rain':'gust',(.018+.15*weather**2)*level,.82+.22*weather,cutoff);
    if (cover) add('vent',.09,.83);
    if (m.riding) add('thrust',.1+Math.min(.2,m.skimmer.speed*.006),.75+m.skimmer.speed*.018,2600);
    if (m.intro) {
      const load=clamp((.73-m.intro.progress)/.41);
      add('thrust',.34*load,.81+.29*load);
      add('idle',.18,.93);
    } else {
      add('idle',.19*clamp(1-distance(pos,env.pad)/30)*level,.84,1200,balance(m,env.pad));
      for (const town of env.towns) {
        const d=distance(pos,town.center);
        if (d>74) continue;
        const near=clamp(1-d/57), pan=balance(m,town.center);
        add('port',.13*clamp(1-d/74),.91,950,pan);
        if (!town.district) continue;
        const district={food:'exchange',med:'outpost',ore:'quarry'}[town.district.trade];
        add(district,.18*near,.94+(town.seed%7)*.016,cover?1900:6900,pan);
        const locals=[
          ['bazaar',town.people[0],.24], ['infirmary',town.people[1],.105],
          ['fabrication',town.breaker,.18], ['antenna',town.relay,.32], ['freight',town.receiving,.15],
        ];
        for (const [key,point,volume] of locals) {
          const proximity=clamp(1-distance(pos,point)/14);
          add(key,volume*proximity,1,1500+7700*proximity,balance(m,point));
        }
      }
      for (const site of env.sites) if (site.kind==='ruins')
        add('ruins',.19*clamp(1-distance(pos,site)/62)*level,.82,cutoff,balance(m,site));
    }
  } else if (m.kind==='concourse') {
    add('vent',.09,.9); add('port',.13,.92,5200);
    for (const s of env.plan.shops) if (!s.shut) { const near=clamp(1-distance(m.me.pos,s)/11); add(s.id==='workshop'?'workshop':'bazaar',(s.id==='bar'?.24:.13)*near,1,1500+6500*near,balance(m,s)); }
  } else if (m.kind==='cavern' || m.kind==='reef' || m.kind==='sky' || m.kind==='temple') {
    add('vent',.13,.42,420);
  } else if (m.kind==='cabin' || m.kind==='interior') {
    const wreck=env.ship?.derelict;
    add('vent',wreck ? .085:.19,wreck ? .64:1);
    if (wreck) return layers;
    const fixtures=env.home ? env.plan.stations : env.deck.fixtures;
    for (const q of fixtures) {
      const id=equipment[q.id];
      if (!id) continue;
      const near=clamp(1-distance(m.me.pos,q)/(env.home ? 9 : 26));
      const level=id==='reactor' ? .42 : id==='bridge' ? .24 : .14;
      add(id,level*near,1,950+near*9400,balance(m,q));
    }
  }
  return layers;
}

// One mixer for the active mode. Loads only populate the cache, so a late
// response can never start a sound from a scene the player has left.
export class Soundscapes {
  constructor(ctx,master) {
    this.ctx=ctx;
    this.master=master;
    this.bus=ctx.createGain();
    this.bus.gain.value=0;
    this.bus.connect(master);
    this.banks=new Map();
    this.loops=new Map();
    this.shots=new Set();
    this.next=0;
  }
  load(bank) {
    if (this.banks.has(bank)) return;
    this.banks.set(bank,null);
    fetch('sfx/'+bank+'.mp3').then(response=>{
      if (!response.ok) throw Error(bank);
      return response.arrayBuffer();
    }).then(bytes=>this.ctx.decodeAudioData(bytes)).then(buffer=>{
      this.banks.set(bank,buffer);
    }).catch(()=>this.banks.set(bank,false));
  }
  start(id,{gain,rate=1,cutoff=16000,pan=0,effect=false,carry}) {
    const [bank,at,length,loop]=ambienceCues[id] || wildCues[id] || settlementCues[id] || actionCues[id];
    this.load(bank);
    const buffer=this.banks.get(bank);
    if (!buffer || at+length>buffer.duration || gain<=0) return;
    const ctx=this.ctx, t=ctx.currentTime;
    const src=ctx.createBufferSource(), amp=ctx.createGain(), filter=ctx.createBiquadFilter();
    const stereo=ctx.createStereoPanner?.();
    src.buffer=buffer;
    src.playbackRate.value=rate;
    amp.gain.value=loop ? 0 : gain;
    filter.frequency.value=cutoff;
    filter.Q.value=0;
    src.connect(filter).connect(amp);
    const output=effect ? this.master : this.bus;
    if (stereo) {
      stereo.pan.value=pan;
      amp.connect(stereo).connect(output);
    } else amp.connect(output);
    const voice={src,amp,filter,stereo,effect,carry};
    src.onended=()=>{
      this.shots.delete(voice);
      src.disconnect(); filter.disconnect(); amp.disconnect(); stereo?.disconnect();
    };
    if (loop) {
      src.loop=true;
      src.loopStart=at;
      src.loopEnd=at+length;
      this.loops.set(id,voice);
      src.start(t,at+(t%length));
    } else {
      this.shots.add(voice);
      src.start(t,at,length);
    }
    return voice;
  }
  fade(voice,seconds) {
    const t=this.ctx.currentTime;
    voice.amp.gain.setTargetAtTime(0,t,seconds/6);
    voice.src.stop(t+seconds);
  }
  events(m) {
    if (m.kind==='space') {
      if (m.player.boosting && !this.boost && m.player.alive && this.ctx.currentTime>=this.boostReady) {
        this.start('boost',{gain:m.seated ? .22:.33,cutoff:m.seated?1800:13000});
        this.boostReady=this.ctx.currentTime+.85;
      }
      this.boost=m.player.boosting;
    }
    if (m.intro) {
      this.load('decks');
      this.load('drives');
      const {progress:p,done}=m.intro;
      const last=this.intro===m.intro ? this.progress : (done?1:0);
      if (done) {
        if (last===1 && p<1) this.start('ramp',{gain:.39,rate:1.18});
        if (last>.72 && p<=.72) this.start('gear',{gain:.37,rate:.87});
      } else {
        if (last<.13 && p>=.13) this.start('gear',{gain:.37});
        if (last<.6 && p>=.6) this.start('touchdown',{gain:.56});
        if (last<.68 && p>=.68) this.start('ramp',{gain:.4});
      }
      this.progress=p;
    }
    this.intro=m.intro;
    if (m.kind==='cabin') for (const door of m.env.pressure.doors) {
      const last=this.doors.get(door);
      const q=door.frame.position, opening=last===0 && door.progress>0;
      if (opening || (last>0 && door.progress===0)) {
        this.start('door',{gain:.32*clamp(1-distance(m.me.pos,q)/12),rate:opening?1.09:.82,pan:balance(m,q)});
      }
      this.doors.set(door,door.progress);
    }
  }
  update(mode,volume,transition) {
    // Threats and footsteps stay on the SFX master when ambience is off.
    const active=mode && !mode.death ? mode : null;
    const m=volume ? active : null;
    if (this.active!==active || this.transition!==transition) {
      this.transition=transition;
      for (const shot of this.shots) {
        // Only the matching transfer can survive this scene boundary.
        if (shot.carry && (shot.carry===transition || shot.carry===active)) {
          shot.carry=null;
          continue;
        }
        this.fade(shot,.08);
        this.shots.delete(shot);
      }
      if (active?.kind==='space') {
        this.load('transit');
        this.load('services');
        this.load('decks');
      }
      if (active?.kind==='ground' || active?.kind==='cavern') this.load('boots');
      if (active?.kind==='ground' || active?.kind==='interior' || active?.kind==='cavern' || active?.kind==='reef' || active?.kind==='sky') {
        this.load('recovery');
        this.load('counterplay');
        this.load('fangs');
      }
      this.active=active;
    }
    if (m?.kind==='ground') this.load('calls');
    const t=this.ctx.currentTime;
    if (this.mode!==m) {
      for (const shot of this.shots) if (!shot.effect) {
        this.fade(shot,.08);
        this.shots.delete(shot);
      }
      this.boost=!!m?.player?.boosting;
      this.boostReady=t;
      // A muted or hidden stretch can span several animation markers.
      // Start listening at the current pose instead of replaying them.
      this.intro=m?.intro;
      this.progress=m?.intro?.done && m.intro.t<=.05 ? 1 : m?.intro?.progress;
      this.doors=new WeakMap();
      this.next=0;
      this.mode=m;
    }
    const level=m ? volume : 0;
    if (this.level!==level) {
      this.bus.gain.setTargetAtTime(level,t,.04);
      this.level=level;
    }
    if (!m && !this.loops.size && !this.shots.size) return;
    if (m) this.events(m);
    if (t<this.next) return;
    this.next=t+.05;
    for (const shot of this.shots) if (active && shot.follow) {
      if (shot.source) {
        // Recheck occlusion while a caller moves or the listener ducks behind cover.
        const {gain,range,height}=shot.source;
        const mix=spatial(active,shot.follow,range,height);
        shot.amp.gain.setTargetAtTime(mix ? gain*mix.gain : 0,t,.04);
        if (!mix) continue;
        shot.filter.frequency.setTargetAtTime(mix.cutoff,t,.04);
        shot.stereo?.pan.setTargetAtTime(mix.pan,t,.04);
      } else shot.stereo?.pan.setTargetAtTime(.92*Math.sin(direction(active.me.pos,shot.follow,active.yaw)),t,.05);
    }
    const layers=soundscapeMix(m);
    for (const [id,voice] of this.loops) if (!layers[id]) {
      this.fade(voice,m ? .62:.2);
      this.loops.delete(id);
    }
    for (const [id,layer] of Object.entries(layers)) {
      const v=this.loops.get(id) || this.start(id,layer);
      if (!v) continue;
      v.amp.gain.setTargetAtTime(layer.gain,t,.14);
      v.src.playbackRate.setTargetAtTime(layer.rate,t,.13);
      v.filter.frequency.setTargetAtTime(layer.cutoff,t,.13);
      v.stereo?.pan.setTargetAtTime(layer.pan,t,.09);
    }
  }
}
