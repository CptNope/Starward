// 40 Hz Kokoro token timing. Each pose is [jaw, width, lip rounding, teeth].
// Blend neighbouring phones over 100 ms, retaining the seal on M/B/P.
const poses = {
  '-':[0,1,0,0], m:[0,.9,0,0], f:[.16,.96,0,.8], s:[.24,1.11,0,.92],
  n:[.32,.94,0,.23], a:[.96,1,0,.19], e:[.55,1.22,0,.53],
  o:[.74,.72,.8,.1], u:[.46,.57,1,0],
};

export function lipPose(track, seconds) {
  if (seconds<0 || seconds*40>=track.length) return poses['-'];
  const t=seconds*40, i=Math.floor(t);
  const phone=track[i].toLowerCase();
  if (phone==='m') return poses.m;
  const result=[0,0,0,0];
  for (let j=i-1;j<=i+2;j++) {
    const w=Math.max(0,2-Math.abs(j-t))*.25;
    const pose=poses[track[j]?.toLowerCase()] || poses['-'];
    for (let k=0;k<4;k++) result[k]+=w*pose[k];
  }
  return result;
}

// The strongest beats are spaced apart so hands follow phrases, not syllables.
export function stresses(track) {
  const beats=[];
  for (const m of track.matchAll(/[AEUO]+/g)) {
    const t=(m.index+m[0].length/2)/40;
    if (!beats.length || t-beats[beats.length-1]>.59) beats.push(t);
  }
  return beats;
}

export function accentAt(beats,t) {
  let peak=0;
  for (const beat of beats) {
    const x=(t-beat)/(t<beat ? .18 : .32);
    if (Math.abs(x)<1) peak=Math.max(peak,(1+Math.cos(Math.PI*x))*.5);
  }
  return peak;
}

// Smile, brow lift, brow slant (inner end high), eyelid opening, tilt, gesture size.
const moods={
  calm:    [.12,0,0,1,0,.68],
  warm:    [1,.045,.08,.89,.062,1],
  alert:   [.28,.088,.04,1.1,-.086,1.05],
  defiant: [-.57,-.055,-.42,.79,-.04,1.16],
  uneasy:  [-.57,.04,.31,1.09,.074,.74],
  tired:   [-.42,-.035,.2,.66,.115,.36],
  wry:     [.64,.01,-.12,.82,-.075,.74],
};
const readings={
  cheerful:'warm', loyal:'warm', boastful:'warm', curious:'alert', nervous:'uneasy',
  paranoid:'uneasy', gruff:'defiant', weary:'tired', sarcastic:'wry', greedy:'wry',
  fight:'defiant', giveIn:'uneasy', low:'tired', injured:'tired', rumor0:'uneasy', rumor5:'uneasy',
  checkIn:'warm', trust:'warm', treated:'warm', taught:'warm', newCrew:'alert',
};

export function performance(npc,key) {
  const trait=npc.traits?.[0];
  const mood=readings[key] || readings[trait] || 'calm';
  const [smile,lift,slant,eyes,tilt,energy]=moods[mood];
  return {mood,smile,lift,slant,eyes,tilt,energy,asymmetry:mood==='wry' || trait==='curious' ? .085 : .015};
}
