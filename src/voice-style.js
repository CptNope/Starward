// Cast by personality, with a stable alternate per NPC. No save migration or
// random draws during playback. The computer has a dedicated fifth voice.
const characters = {
  // voice pair, rate, high shelf (dB)
  gruff:     ['c','a',.95,-3],
  cheerful:  ['b','d',1.035,2],
  paranoid:  ['a','d',.99,-1],
  curious:   ['d','b',1.025,1],
  greedy:    ['c','b',1.02,.5],
  loyal:     ['a','b',1,0],
  weary:     ['c','d',.95,-3],
  boastful:  ['a','c',1.035,1.5],
  pious:     ['b','c',.97,-1],
  sarcastic: ['d','a',.98,1.2],
  nervous:   ['b','a',1.045,2],
  stoic:     ['c','d',.985,-1.5],
};

export function voiceFor(npc) {
  if (!npc) return 'computer';
  const style=characters[npc.traits?.[0]], seed=npc.seed>>>0;
  return style ? style[seed%2] : ['b','a','d','c'][seed%4];
}

// Delay, drift, drift rate, carrier, band centre, dry pitch factor.
// The original signal stays present even at maximum effect.
export const resonances={
  crest: [12,1.4,3.7,84,2400,1.035],
  dome:  [23,2.7,1.5,38,750,.955],
  flat:  [7,.8,5.1,56,1200,.97],
  long:  [17,2,2.8,112,1900,1.02],
  round: [19,1.7,2.1,67,1500,1],
};

export function characterTone(npc,species,strength) {
  const style=characters[npc?.traits?.[0]];
  const effect=npc?.species>0 ? resonances[species?.head] || resonances.round : null;
  const mix=effect ? Math.max(0,Math.min(1,strength??.6)) : 0;
  const pitch=1+mix*((effect?.[5]??1)-1);
  const variation=npc ? ((npc.seed>>>0)%9-4)*.005 : 0;
  return {rate:((style?.[2]??1)+variation)*pitch,db:style?.[3]??0,mix,effect};
}

// Parallel resonant band, gently drifting double and ring modulation.
// Connect the wet path before positional panning, including on ship radio.
export function routeSpeech(ctx,src,output,tone) {
  let direct=src;
  if (tone.db) {
    const shelf=ctx.createBiquadFilter();
    shelf.type='highshelf';
    shelf.frequency.value=2300;
    shelf.gain.value=tone.db;
    direct=src.connect(shelf);
  }
  direct.connect(output);
  if (!tone.mix) return;
  const [ms,depth,hz,carrier,band]=tone.effect;
  const delay=ctx.createDelay(.06), filter=ctx.createBiquadFilter(), wet=ctx.createGain();
  delay.delayTime.value=ms/1000;
  filter.type='bandpass';
  filter.frequency.value=band;
  filter.Q.value=.58;
  wet.gain.value=.42*tone.mix;
  direct.connect(filter).connect(delay).connect(wet).connect(output);
  const sources=[];
  function modulate(target,frequency,amount) {
    const osc=ctx.createOscillator(), level=ctx.createGain();
    osc.frequency.value=frequency;
    level.gain.value=amount;
    osc.connect(level).connect(target);
    osc.start();
    sources.push(osc);
  }
  modulate(delay.delayTime,hz,depth/1000);
  modulate(wet.gain,carrier,.64*tone.mix);
  src.addEventListener('ended',()=>{
    for(const osc of sources) { osc.stop(); osc.disconnect(); }
    wet.disconnect();
  },{once:true});
}
