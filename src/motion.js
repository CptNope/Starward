import * as THREE from 'three';
import { combatClips } from './combat.js';

// Measure accepted horizontal travel in the actor's facing frame. An away-team
// catch-up teleport must not count as a sprint or advance a whole walk cycle.
export function travel(ch, dt, dx, dz) {
  const yaw = ch.rotation.y, sin = Math.sin(yaw), cos = Math.cos(yaw);
  const distance = Math.hypot(dx, dz);
  if (!dt || distance < 1e-6 || distance > dt * 24) return { speed: 0 };
  return { speed: distance / dt, forward: -(dx * sin + dz * cos) / distance,
    right: (dx * cos - dz * sin) / distance };
}

export function face(ch, yaw, dt) {
  const delta = yaw - ch.rotation.y;
  ch.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-13 * dt));
}

export const traversalClips = ['Mantle'];
export const lifeClips = ['Sit','Eat','Drink','Sleep','Console','Repair','Inspect','Talk','Listen'];
export const clips = ['Idle', 'Walk', 'Jog', 'Sprint', 'Back', 'StrafeL', 'StrafeR', 'TurnL', 'TurnR', 'Jump', 'Land'];

export function animator(root, animations) {
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of animations) {
    if (!clips.includes(clip.name)) continue;
    const action = mixer.clipAction(clip);
    action.paused = true;
    action.weight = clip.name === 'Idle' ? 1 : 0;
    actions[clip.name] = action.play();
  }
  const combat = Object.fromEntries(animations.filter(c => combatClips.includes(c.name)).map(c => [c.name,c]));
  const life = Object.fromEntries(animations.filter(c => lifeClips.includes(c.name)).map(c => [c.name,c]));
  const traversal = Object.fromEntries(animations.filter(c => traversalClips.includes(c.name)).map(c => [c.name,c]));
  return { mixer, actions, combat, life, traversal, samples:{}, phase: 0, landing: 0, air: false, restore: [] };
}

export function playMotion(u, dt, { speed = 0, forward = 1, right = 0, grounded = true, velocity = 0 }, yaw) {
  const m = u.motion, p = u.pose, actions = m.actions;
  const delta = yaw - (m.yaw ?? yaw);
  m.yaw = yaw;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  const normalized = speed / (u.height / 2.3);
  const target = {};
  if (m.air && grounded) m.landing = actions.Land.getClip().duration;
  m.air = !grounded;
  if (!grounded) {
    m.landing = 0;
    target.Jump = 1;
    // Hold the apex in low gravity and extend the legs on descent.
    m.jump = THREE.MathUtils.clamp(.5 - velocity / 22, 0, 1);
  } else if (m.landing > 0) {
    m.landing = Math.max(0, m.landing - dt);
    target.Land = 1;
  } else if (normalized > .025) {
    // Weight by the distance each gait covers so diagonals retain their heading.
    const run = THREE.MathUtils.smoothstep(normalized, 3, 6);
    const sprint = THREE.MathUtils.smoothstep(normalized, 9, 13);
    const length = (1-run)*1.672 + (run-sprint)*3.6 + sprint*5.6;
    const along = Math.abs(forward) / (forward < 0 ? 1.45 : length);
    const across = Math.abs(right) / 1.16;
    const cycles = along + across;
    const ratio = cycles ? along / cycles : 1;
    if (forward < 0) target.Back = ratio;
    else {
      target.Walk = ratio * (1-run);
      target.Jog = ratio * (run-sprint);
      target.Sprint = ratio * sprint;
    }
    target[right < 0 ? 'StrafeL' : 'StrafeR'] = 1-ratio;
    m.phase += dt * Math.min(2.75, normalized * cycles);
  } else if (Math.abs(turn) > .2 * dt) {
    target[turn > 0 ? 'TurnL' : 'TurnR'] = 1;
    m.phase += Math.min(.13, Math.abs(turn) / 2.4);
  } else target.Idle = 1;
  m.phase %= 1;
  const blend = 1 - Math.exp(-dt * (target.Land ? 26 : 17));
  // Restore unmodified samples before Three compares its cached values. Crew
  // tasks and aiming can override the arms even on consecutive identical frames.
  for (const [joint, q] of m.restore) joint.quaternion.copy(q);
  if (m.pelvis) u.hips.position.copy(m.pelvis);
  for (const name of clips) {
    const a = actions[name], duration = a.getClip().duration;
    const goal = target[name] || 0;
    const w = a.weight + (goal - a.weight) * blend;
    a.weight = Math.abs(w - goal) < .0001 ? goal : w;
    a.time = name === 'Idle' ? p.breath % duration
      : name === 'Jump' ? (m.jump || 0) * duration
      : name === 'Land' ? duration - m.landing : m.phase * duration;
  }
  m.mixer.update(0);
  if (!m.restore.length) {
    m.pelvis = u.hips.position.clone();
    for (const b of [u.hips,u.hipL,u.hipR,u.kneeL,u.kneeR,u.bootL,u.bootR,
      u.spine,u.head,u.shL,u.shR,u.elL,u.elR,u.handL,u.handR]) m.restore.push([b,b.quaternion.clone()]);
  } else for (const [b,q] of m.restore) q.copy(b.quaternion);
  m.pelvis.copy(u.hips.position);
}
