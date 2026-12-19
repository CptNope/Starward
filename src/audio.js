import { Soundscapes } from './soundscapes.js';
import { cues } from './sound-cues.js';

// A single local bank of short ComfyUI effects, with synthesized layers
// and a complete Web Audio fallback while loading or playing offline.
export class Audio {
  constructor() { this.ctx = null; this.vol = 0.35; this.last = {}; }
  ensure() {
    if (this.ctx) { if (this.ctx.state==='suspended') this.ctx.resume().catch(()=>{}); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
      this.ambience=new Soundscapes(this.ctx,this.master);
      this.ready=fetch('sfx/field.mp3').then(response=>{
        if (!response.ok) throw Error('No SFX bank');
        return response.arrayBuffer();
      }).then(bytes=>this.ctx.decodeAudioData(bytes)).then(buffer=>{
        this.bank=buffer;
        return true;
      }).catch(()=>false); } catch (e) { this.ctx = null; }
  }
  tone(freq, dur, type = 'square', vol = 0.2, slide = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
  }
  noise(dur, vol = 0.3) {
    if (!this.ctx) return;
    const n = Math.floor(this.ctx.sampleRate * dur), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(this.master); s.start();
  }
  throttle(key, gap) { const now = performance.now(); if (now - (this.last[key] || 0) < gap) return false; this.last[key] = now; return true; }
  // Short filtered transients share one noise buffer. All voices go through
  // the existing SFX volume bus, including their stereo placement.
  voice(freq,end,duration,level,type='sine',pan=0,delay=0) {
    const ctx=this.ctx;
    if(!ctx || !this.vol || level<.0001)return;
    const t=ctx.currentTime+delay, amp=ctx.createGain();
    const noise=type==='noise';
    const src=noise?ctx.createBufferSource():ctx.createOscillator();
    let pitch;
    if(noise) {
      if(!this.grit) {
        this.grit=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const samples=this.grit.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
      }
      src.buffer=this.grit;
      const filter=ctx.createBiquadFilter();
      filter.type='bandpass';
      filter.Q.value=.72;
      pitch=filter.frequency;
      src.connect(filter).connect(amp);
    } else {
      src.type=type;
      pitch=src.frequency;
      src.connect(amp);
    }
    pitch.setValueAtTime(freq,t);
    pitch.exponentialRampToValueAtTime(end,t+duration);
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(level,t+.002);
    amp.gain.exponentialRampToValueAtTime(.00001,t+duration);
    if(pan && ctx.createStereoPanner) {
      const stereo=ctx.createStereoPanner();
      stereo.pan.value=Math.max(-1,Math.min(1,pan));
      amp.connect(stereo).connect(this.master);
    } else amp.connect(this.master);
    if(noise) { this.offset=((this.offset||0)+.157)%.48; src.start(t,this.offset); }
    else src.start(t);
    src.stop(t+duration+.003);
  }
  sample(key,volume,pan=0,rate=1,cutoff=16000) {
    const ctx=this.ctx;
    if (!ctx || !this.bank || !this.vol || !cues[key] || volume<.001) return false;
    const [at,length]=cues[key],src=ctx.createBufferSource(),amp=ctx.createGain();
    src.buffer=this.bank;
    src.playbackRate.value=rate;
    amp.gain.value=volume;
    if (cutoff<15500) {
      const filter=ctx.createBiquadFilter();
      filter.frequency.value=cutoff;
      filter.Q.value=0;
      src.connect(filter).connect(amp);
    } else src.connect(amp);
    if(pan && ctx.createStereoPanner) {
      const stereo=ctx.createStereoPanner();
      stereo.pan.value=Math.max(-1,Math.min(1,pan));
      amp.connect(stereo).connect(this.master);
    } else amp.connect(this.master);
    src.start(ctx.currentTime,at,length);
    return true;
  }
  discharge(dtype,body,volume,pan,local,cutoff) {
    if (!local && !this.throttle('distantShot'+Math.round(pan),72))return;
    const key={energy:'beam',ion:'ion',plasma:'plasma',explosive:'heavy'}[dtype] ||
      (body>=1.25?'heavy':body<.95?'sidearm':'rifle');
    const rate=body<.8?1.19:body>1.42?.91:1;
    if(this.sample(key,volume*.76,pan,rate,cutoff)){
      this.voice(128/body,45,.19,.12*volume,'sine',pan);
      return;
    }
    const energy=['energy','ion','plasma'].includes(dtype);
    const f={energy:1260,ion:770,plasma:386,kinetic:195,explosive:109}[dtype]||230;
    this.voice(f/body,f*.26/body,.13*body,.19*volume,energy?'triangle':'sine',pan);
    this.voice(energy?3600:5200,energy?970:318,.106*body,.29*volume,'noise',pan);
    this.voice(110/body,39,.31*body,.23*volume*body,'sine',pan,.008);
    if(energy) this.voice(f*.52,f*1.5,.19,.056*volume,'sine',pan,.026);
    else this.voice(1350,420,.19*body,.11*volume,'noise',pan,.038);
  }
  contact(kind,volume,pan,cutoff) {
    if(!this.throttle('contact-'+kind,58))return;
    const shield=kind==='shield'||kind==='break';
    const key=shield?'shield':kind==='body'?'stone':kind;
    if(this.sample(key,volume*(kind==='body'?.28:.57),pan,kind==='body'?.8:1,cutoff)) {
      if(shield)this.voice(990,kind==='break'?115:1400,.29,.125*volume,'sine',pan);
      else if(kind==='body')this.voice(154,53,.19,.17*volume,'sine',pan);
      return;
    }
    this.voice(shield?1960:3100,shield?650:162,.18,.29*volume,'noise',pan);
    if(shield) this.voice(890,kind==='break'?117:1560,.25,.15*volume,'sine',pan);
    else if(kind==='stone') this.voice(730,264,.12,.081*volume,'triangle',pan);
    else this.voice(154,53,.19,.19*volume,'sine',pan);
    if(kind==='break') this.voice(2500,580,.26,.18*volume,'noise',pan,.045);
    if(kind==='blast') this.voice(122,25,.5,.51*volume,'sine',pan);
  }
  mechanism(cell,phase) {
    if(phase===1 && this.sample('reload',cell?.21:.44,0,cell?1.25:1) && !cell)return;
    const f=[324,610,960][phase];
    this.voice(cell?f:2100,cell?f*1.66:350,cell?.145:.085,.11,cell?'sine':'noise');
    this.voice(f*.5,f*.31,.071,.092,'triangle',0,.018);
  }
  step(surface,weight,index=1,mix) {
    if (!this.ctx || !this.vol) return;
    const rate=(weight>1 ? 1.08 : 1)+.046*Math.sin(index*2.47);
    const pan=mix?.pan ?? (index%2 ? -.09 : .09);
    if (surface!=='metal') {
      const id=surface+(index%2?'A':'B');
      if (this.ambience.start(id,{gain:.32*weight,rate,pan,cutoff:mix?.cutoff,effect:true})) {
        this.voice(117,58,.098,.051*weight,'sine',pan);
        return;
      }
    }
    if(surface==='metal' && this.sample('step',weight*.29,pan,rate,mix?.cutoff))return;
    const freq={metal:1800,desert:940,ice:2950,splash:4400,jungle:2120,toxic:640,ocean:1120,crystal:3680}[surface] || 1380;
    this.voice(freq,280,.13,.086*weight,'noise');
    this.voice(surface==='metal'?246:104,65,.108,.062*weight,'sine');
    if(surface==='splash')this.voice(510,920,.13,.052*weight,'sine',0,.039);
  }
  boom(big = false) { if (this.throttle('boom', 80)) { this.noise(big ? 0.9 : 0.4, big ? 0.5 : 0.25); this.tone(80, big ? 0.7 : 0.3, 'sine', 0.3, 0.3); } }
  // Short rising whine when an enemy starts aiming at you, quieter the farther away it is.
  aimIn(dist,pan=0) {
    if (this.throttle('aimIn',250)) this.voice(420,924,.32,.07*Math.max(.25,1-dist/45),'sine',pan);
  }
  ui() { this.tone(1200, 0.05, 'sine', 0.05); }
  loot(tier) { this.tone(500 + tier * 120, 0.12, 'triangle', 0.1, 1.6); }
  level() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.12), i * 90)); }
  warp() { this.tone(90, 1.4, 'sawtooth', 0.15, 8); }
}
