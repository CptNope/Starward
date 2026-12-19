import { lines } from './voice-cues.js';
import { settlementCues } from './settlement-cues.js';
import { direction } from './field-sound.js';
import { voiceFor, characterTone, routeSpeech } from './voice-style.js';
export { voiceFor };

function speakers(m) {
  if (m.kind==='cabin') {
    return [...m.env.watch.members].filter(([c,v])=>!c.injured && v.post.id!=='bunk' && !v.path.length)
      .map(([npc,v])=>({npc,pos:v.mesh.position,job:v.post.id}));
  }
  return m.actors.filter(a=>a.townId && a.alive && a.team==='p' && !a.target);
}

// Only people actually present take part. Avoid drawing a second speaker
// from a neighbouring settlement or talking through distant compartments.
export function conversationNear(m,index) {
  const limit=m.kind==='ground' ? 17 : 9;
  const near=speakers(m).filter(a=>a.pos.distanceTo(m.me.pos)<limit)
    .sort((a,b)=>a.pos.distanceToSquared(m.me.pos)-b.pos.distanceToSquared(m.me.pos));
  if (!near.length) return [];
  const a=near[index%Math.min(2,near.length)];
  const b=near.find(v=>v!==a && v.townId===a.townId && v.pos.distanceTo(a.pos)<limit);
  const line=(actor,key)=>({npc:actor.npc,pos:actor.pos,key});
  if (m.kind==='ground') {
    const town=m.env.towns.find(t=>t.id===a.townId);
    if (!town || !b) return [];
    const trade=town.district.trade;
    const role={food:'merchant',med:'scientist',ore:'engineer'}[trade];
    const lead=near.find(v=>v.townId===a.townId && v.npc.role===role);
    if (lead && index%2===0) {
      const other=near.find(v=>v!==lead && v.townId===a.townId && v.pos.distanceTo(lead.pos)<limit);
      if (other) return [line(lead,trade+'A'),line(other,trade+'B')];
    }
    return [line(a,'shiftA'),line(b,'shiftB')];
  }
  if (b && (a.job==='meal' || index%2)) {
    const [start,answer]=a.job==='meal' ? ['meal','mealReply'] :
      index%4===1 ? ['shifts','watchReply'] : ['lights','lightsReply'];
    return [line(a,start),line(b,answer)];
  }
  return [line(a,a.job)];
}

const rank={ambient:1,system:2,crew:3,alert:4,dialog:5};
const urgent=new Set(['hull','shield','warning','interrupt','spool']);
const captioned=new Set(['cruise','interrupt','approach','launch','spool','helm','landed']);
const inCombat=m=>m.time-m.me.lastHit<7 || m.actors.some(a=>a.alive && a.target===m.me);

// One speech channel. Late network responses may fill the cache but may
// never resume a conversation in a different scene or over a newer reply.
export class Comms {
  constructor(game) {
    this.game=game;
    this.banks=new Map();
    this.last=new Map();
  }
  get volume() {
    return this.game.audio.vol ? this.game.settings.voiceVol ?? 1 : 0;
  }
  load(bank) {
    const cache=this.banks;
    // Keep the short computer bank and three recent dialogue banks decoded.
    if (cache.has(bank)) {
      const task=cache.get(bank);
      cache.delete(bank);
      cache.set(bank,task);
    } else {
      if (cache.size>=4) cache.delete([...cache.keys()].find(k=>k!=='computer'));
      const task=fetch('sfx/'+bank+'.mp3').then(r=>{
        if (!r.ok) throw Error(bank);
        return r.arrayBuffer();
      }).then(data=>this.game.audio.ctx.decodeAudioData(data)).catch(()=>null);
      cache.set(bank,task);
    }
    return cache.get(bank);
  }
  stop() {
    const turn=this.current;
    if (!turn) return;
    this.current=null;
    turn.view?.listen();
    if (turn.amp) {
      const t=this.game.audio.ctx.currentTime;
      turn.amp.gain.setTargetAtTime(0,t,.012);
      for (const src of turn.sources) src.stop(t+.06);
    }
  }
  valid(turn) {
    const g=this.game;
    return this.current===turn && g.mode===turn.mode && g.ui.modal===turn.modal &&
      !g.mode?.death && !document.hidden && !!this.volume;
  }
  dialog(npc,key,second) {
    const view=this.game.ui.crewView;
    const started=this.say('dialog',[{npc,key},...(second?[{npc,key:second}]:[])]);
    // Hold the mouth closed during decoding. With sound off the same
    // performance runs on the animation clock instead.
    view?.reply(key,started,second);
  }
  computer(key) {
    const isAlert=urgent.has(key);
    if (this.current?.kind==='alert' && this.valid(this.current)) {
      const active=this.current.parts[0].key;
      if (active==='hull' || (active==='shield' && key==='interrupt')) return;
    }
    const now=this.game.audio.ctx?.currentTime;
    if (now===undefined || now-(this.last.get(key)??-100)<(isAlert?12:3)) return;
    if (this.say(isAlert?'alert':'system',[{key}])) this.last.set(key,now);
  }
  crew(npc,key) {
    if (npc) this.say('crew',[{npc,key}]);
  }
  say(kind,parts) {
    const g=this.game, ctx=g.audio.ctx, mode=g.mode;
    if (!ctx || !mode || mode.death || document.hidden || !this.volume ||
      !parts.length || parts.some(p=>!lines[p.key]) ||
      (this.current && this.valid(this.current) && rank[this.current.kind]>rank[kind])) return false;
    this.stop();
    const turn=this.current={kind,mode,modal:g.ui.modal,parts,sources:[]};
    if (kind==='dialog') turn.view=g.ui.crewView;
    this.play(turn,0);
    return true;
  }
  async play(turn,i) {
    const {game:g}=this, {ctx,ambience,master}=g.audio;
    const {key,npc,pos}=turn.parts[i];
    turn.index=i;
    turn.started=ctx.currentTime;
    turn.key=null;
    const line=lines[key], [bank,at,length]=line[voiceFor(npc)];
    const buffer=await this.load(bank);
    if (!this.valid(turn)) return;
    const background=turn.kind==='ambient';
    if (!buffer || at+length>buffer.duration || ctx.currentTime-turn.started>4 ||
      (background && !speakers(turn.mode).some(a=>a.npc===npc && a.pos.distanceTo(turn.mode.me.pos)<19))) {
      this.stop();
      turn.view?.reply(key,false,turn.parts[i+1]?.key);
      return;
    }
    const now=ctx.currentTime;
    const amp=turn.amp=ctx.createGain();
    const pan=turn.pan=pos && ctx.createStereoPanner?.();
    turn.pos=pos;
    amp.gain.value=this.volume*(background ? .34 : .81);
    if (pan) {
      pan.pan.value=.78*Math.sin(direction(turn.mode.me.pos,pos,turn.mode.yaw));
      amp.connect(pan).connect(master);
    } else amp.connect(master);
    const tone={alert:'alertChime',system:'computerChime',crew:'openChannel',dialog:'localComm'}[turn.kind];
    let delay=i ? .29 : 0;
    if (tone && !i && ambience?.banks.get('services')) {
      const [name,start,duration]=settlementCues[tone];
      const src=ctx.createBufferSource(), gain=ctx.createGain();
      src.buffer=ambience.banks.get(name);
      gain.gain.value=.19;
      src.connect(gain).connect(amp);
      src.start(now,start,duration);
      turn.sources.push(src);
      delay=Math.min(.28,duration);
    }
    const src=ctx.createBufferSource();
    src.buffer=buffer;
    const toneShape=characterTone(npc,npc && g.U?.species?.[npc.species],g.settings.alienVol);
    const rate=toneShape.rate;
    src.playbackRate.value=rate;
    if (turn.kind==='crew' || turn.kind==='alert' || turn.kind==='system') {
      const filter=ctx.createBiquadFilter();
      filter.frequency.value=turn.kind==='crew'?4200:6400;
      filter.connect(amp);
      routeSpeech(ctx,src,filter,toneShape);
    } else routeSpeech(ctx,src,amp,toneShape);
    turn.sources.push(src);
    turn.key=key;
    src.onended=()=>{
      amp.disconnect(); pan?.disconnect();
      if (!this.valid(turn)) return;
      turn.view?.listen();
      if (i+1<turn.parts.length) {
        turn.view?.reply(turn.parts[i+1].key,true);
        this.play(turn,i+1);
      }
      else this.current=null;
    };
    src.start(now+delay,at,length);
    if (turn.kind==='dialog') turn.view?.sync(key,ctx,now+delay,length,rate);
    else if (!captioned.has(key)) g.ui.toast((npc?.name || 'Ship computer')+' · '+line.text,turn.kind==='alert'?'#ffae77':'#9adce8');
  }
  update() {
    const g=this.game,m=g.mode,ctx=g.audio.ctx;
    const turn=this.current;
    if (turn && !this.valid(turn)) this.stop();
    else if (turn && !turn.key && ctx.currentTime-turn.started>4) {
      this.stop();
      turn.view?.reply(turn.parts[turn.index].key,false,turn.parts[turn.index+1]?.key);
    }
    if (!ctx || !m || m.death || !this.volume || document.hidden) {
      this.scene=null;
      return;
    }
    if (this.current?.kind==='ambient') {
      const pos=this.current.pos;
      if (m.intro || inCombat(m) || (pos && pos.distanceTo(m.me.pos)>(m.kind==='ground'?19:11))) this.stop();
    }
    if (this.current?.pan) {
      const {pos,pan}=this.current;
      pan.pan.setTargetAtTime(.78*Math.sin(direction(m.me.pos,pos,m.yaw)),ctx.currentTime,.09);
    }
    if (g.ui.modal || g.jumping) return;
    if (this.scene!==m) {
      this.scene=m;
      this.exposed=false;
      this.at=m.time+5;
      this.index=0;
      g.audio.ambience?.load('services');
      this.load('computer');
    }
    if (m.kind==='space') return;
    const exposed=!!m.field?.exposed;
    if (exposed && !this.exposed) this.computer('warning');
    this.exposed=exposed;
    if (this.current || m.intro || m.time<this.at || !['ground','cabin'].includes(m.kind)) return;
    this.at=m.time+2;
    if (inCombat(m)) return;
    const parts=conversationNear(m,this.index);
    if (this.say('ambient',parts)) {
      this.index++;
      this.at=m.time+28+(this.index*7)%15;
    }
  }
}
