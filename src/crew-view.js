import * as THREE from 'three';
import { buildCharacter, disposeTree } from './models.js';
import { mouths } from './mouth-cues.js';
import { voiceFor } from './voice-style.js';
import { performance, lipPose, stresses, accentAt } from './expression.js';
import { portraitFace } from './portrait-face.js';
import { syncHelmet } from './headgear.js';
import { regiment } from './opposition.js';
import { dressArmor } from './armor.js';
import { crewPose } from './crew-poses.js';

// A presentation rig keeps the actual worker, watch clock and path paused
// in place while the player is reading. Use the existing WebGL renderer.
export function crewView(game, c, hail=false) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2,2,2,-2,.1,16);
  const sp=game.U.species[c.species];
  const body = buildCharacter(sp, c.seed, c.posting ? 0xc86c25 : 0x397999,
    {role:hail?'captain':c.role, unarmed:true, companion:true, jointed:true, portrait:true});
  body.scale.setScalar(2.3/body.userData.height);
  body.rotation.y = .235;
  scene.background = new THREE.Color(hail?0x10142c:0x091525);
  scene.add(body, new THREE.HemisphereLight(0xc5e4ff,0x8590b4,1.62));
  for (const [x,y,z,color,power] of [[-3,4,-4,0xffe4bf,2.5],[2,3,3,0x73eaff,4]]) {
    const lamp = new THREE.DirectionalLight(color,power);
    lamp.position.set(x,y,z);
    scene.add(lamp);
  }
  // Recessed bulkhead with a lit ring behind the speaker.
  const plate = new THREE.Mesh(new THREE.CircleGeometry(.845,96),
    new THREE.MeshBasicMaterial({color:hail?0x252c54:0x102b40,side:THREE.DoubleSide}));
  plate.position.set(0,1.935,1.9);
  scene.add(plate);
  for (const [radius,width,color] of [[.82,.006,0x246481],[.84,.003,0x4999ac],[.662,.003,0x1a526b]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius,radius+width,96),
      new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
    ring.position.set(0,1.935,1.85);
    scene.add(ring);
  }
  const face=portraitFace(body,sp,c.seed,false,c.look);
  const u=body.userData, voice=voiceFor(c);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let time=0, idle=0, reply=null, full=false;
  if (c.kit?.suit) dressArmor(body,{gear:c.kit,universe:game.U,faction:c.faction,pack:false,hp:c.condition});
  else if (['soldier','gunner'].includes(c.role)) dressArmor(body,regiment(game.U,c));
  const view = {
    inspect(suit,yaw=.235,options) {
      u.appearance ??= face;
      syncHelmet(body,suit);
      body.rotation.y=yaw;
      if (options) {
        full=options.full;
        dressArmor(body,{universe:game.U,...options});
      }
    },
    expression:performance(c),
    action:'Listen',
    reply(key,waiting,second) {
      const track=mouths[key]?.[voice] || '';
      reply={key,track,beats:stresses(track),waiting,start:time,rate:1,length:track.length/40,second};
      view.expression=performance(c,key);
    },
    sync(key,ctx,start,length,rate) {
      if (reply?.key===key) Object.assign(reply,{waiting:false,ctx,start,length,rate});
    },
    listen() { reply=null; idle=0; },
    draw(dt) {
      time+=dt;
      const upright = innerWidth<=700 && innerHeight>=innerWidth;
      const aspect = innerWidth/innerHeight;
      const span = full ? (upright ? Math.max(6.46,2.06/aspect) : Math.max(2.81,3.72/aspect)) : upright ? Math.max(2.55,1.35/aspect) : Math.max(1.46,1.96/aspect);
      const shift = upright ? 0 : span*aspect*.235;
      camera.left = -span*aspect/2 + shift;
      camera.right = span*aspect/2 + shift;
      camera.top = span/2;
      camera.bottom = -span/2;
      const target=full?1.23:upright?2.01:1.88;
      camera.position.set(0,upright ? target-.28*span : target,-5);
      camera.lookAt(0,camera.position.y,0);
      camera.updateProjectionMatrix();

      let t=reply && !reply.waiting ? ((reply.ctx?.currentTime ?? time)-reply.start)*reply.rate : -1;
      if (reply && t>=reply.length) {
        const next=!reply.ctx && reply.second;
        view.listen();
        if (next) {
          view.reply(next,false);
          reply.start+=.29;
          t=-.29;
        }
      }
      const talk=reply && t>=0;
      if (!talk) idle+=dt;
      view.action=talk?'Talk':'Listen';
      const movement=reduced.matches ? .12 : 1;
      const p=view.expression;
      const fade=talk ? Math.min(t+.05,reply.length-t) : idle;
      const mix=THREE.MathUtils.smoothstep(fade,0,.26)*movement;
      const beat=talk ? accentAt(reply.beats,t)*mix : 0;
      const accent=p.energy*beat;
      crewPose(body,dt,{},view.action,talk ? t : idle,mix*(talk ? Math.min(1,p.energy+.23) : 1));
      // Blender restores the sampled joint rotations each frame. The
      // procedural head has no base track so clear its last offset here.
      if (!u.motion) u.head.rotation.set(0,0,0);
      u.head.rotation.y-=.105;
      u.head.rotation.x+=movement*(p.mood==='tired'?-.11:.016)-.087*accent;
      u.head.rotation.z+=movement*p.tilt+.039*accent;
      u.spine.rotation.x-=.025*accent;
      if (talk) {
        const arm=t%3<1.39?'R':'L';
        u['sh'+arm].rotation.x+=.146*accent;
        u['el'+arm].rotation.x+=.204*accent;
        u['hand'+arm].rotation.z+=(arm==='L'?-1:1)*.27*accent;
      }
      view.pose=lipPose(talk ? reply.track : '',t);
      face.animate(p,view.pose,beat,time,movement);
      game.renderer.render(scene,camera);
    },
    dispose() { disposeTree(scene); }
  };
  return view;
}
