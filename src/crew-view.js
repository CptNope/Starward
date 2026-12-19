import * as THREE from 'three';
import { buildCharacter, disposeTree } from './models.js';
import { crewPose } from './crew-poses.js';

// A presentation rig keeps the actual worker, watch clock and path paused
// in place while the player is reading. Use the existing WebGL renderer.
export function crewView(game, c) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2,2,2,-2,.1,16);
  const body = buildCharacter(game.U.species[c.species], c.seed, c.posting ? 0xc86c25 : 0x397999,
    {role:c.role, unarmed:true, companion:true, jointed:true});
  body.scale.setScalar(2.3/body.userData.height);
  body.rotation.y = .29;
  scene.background = new THREE.Color(0x091525);
  scene.add(body, new THREE.HemisphereLight(0xc5e4ff,0x8590b4,1.62));
  for (const [x,y,z,color,power] of [[-3,4,-4,0xffe4bf,2.5],[2,3,3,0x73eaff,4]]) {
    const lamp = new THREE.DirectionalLight(color,power);
    lamp.position.set(x,y,z);
    scene.add(lamp);
  }
  // Recessed bulkhead with a lit ring behind the speaker.
  const plate = new THREE.Mesh(new THREE.CircleGeometry(1.27,96),
    new THREE.MeshBasicMaterial({color:0x102b40,side:THREE.DoubleSide}));
  plate.position.set(0,1.67,1.9);
  scene.add(plate);
  for (const [radius,width,color] of [[1.21,.012,0x246481],[1.24,.004,0x4999ac],[.99,.005,0x1a526b]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius,radius+width,96),
      new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
    ring.position.set(0,1.67,1.85);
    scene.add(ring);
  }
  let elapsed = 0, speaking = 0;
  const view = {
    say(text,duration) { elapsed = 0; speaking = duration ?? THREE.MathUtils.clamp(text.length/24,2.35,5.8); },
    draw(dt) {
      elapsed += dt;
      const upright = innerWidth<=700 && innerHeight>innerWidth;
      const aspect = innerWidth/innerHeight;
      const span = upright ? Math.max(3.5,1.73/aspect) : Math.max(2.13,3.87/aspect);
      const shift = upright ? 0 : span*aspect*.235;
      camera.left = -span*aspect/2 + shift;
      camera.right = span*aspect/2 + shift;
      camera.top = span/2;
      camera.bottom = -span/2;
      camera.position.set(0,upright ? 1.65-.275*span : 1.50,-5);
      camera.lookAt(0,camera.position.y,0);
      camera.updateProjectionMatrix();
      const talk = elapsed < speaking;
      view.action = talk ? 'Talk' : 'Listen';
      const fade = talk ? Math.min(elapsed+.05,speaking-elapsed) : elapsed-speaking;
      crewPose(body,dt,{},view.action,talk ? elapsed : elapsed-speaking,THREE.MathUtils.smoothstep(fade,0,.28));
      game.renderer.render(scene,camera);
    },
    dispose() { disposeTree(scene); }
  };
  return view;
}
