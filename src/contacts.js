import * as THREE from 'three';
import { samplePose, handling } from './combat.js';

const { clamp, smoothstep: ease } = THREE.MathUtils;
const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion();
const up = v().set(0,1,0), normal=v(), line=v(), bend=v(), next=v(), temp=v();
const first=q(), second=q(), orientation=q(), delta=q(), parent=q();

function groundNormal(out, height, x, z, radius) {
  const dx = height(x-radius,z)-height(x+radius,z);
  const dz = height(x,z-radius)-height(x,z+radius);
  return out.set(clamp(dx,-1.4*radius,1.4*radius),2*radius,clamp(dz,-1.4*radius,1.4*radius)).normalize();
}

// Keep yaw authoritative for targeting. The pitch and bank are visual only.
export function incline(mesh, height, weight) {
  const {x,z} = mesh.position, yaw = mesh.rotation.y;
  groundNormal(normal,height,x,z,Math.min(1.35,mesh.userData.radius || .6));
  normal.applyAxisAngle(up,-yaw);
  mesh.rotation.set(weight*Math.atan2(normal.z,normal.y),yaw,-weight*Math.asin(normal.x),'YXZ');
}

// Solve a two-link chain in the first joint's parent space. Keep the elbow
// or knee on its anatomical side and never stretch the mesh to reach a target.
function solve(a,b,end,target,px,py,pz,weight,rotation) {
  const upper=b.position, lower=end.position;
  const A=upper.length(), B=lower.length();
  line.copy(target).sub(a.position);
  const r=clamp(line.length(),Math.abs(A-B)+.0001,A+B-.0001);
  line.normalize();
  const along=(A*A-B*B+r*r)/(2*r);
  bend.set(px,py,pz);
  bend.addScaledVector(line,-bend.dot(line)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,A*A-along*along))).addScaledVector(line,along);
  next.copy(line).multiplyScalar(r).sub(bend);
  first.setFromUnitVectors(temp.copy(upper).normalize(),bend.normalize());
  second.setFromUnitVectors(temp.copy(lower).normalize(),next.normalize());
  a.quaternion.slerp(first,weight);
  b.quaternion.slerp(delta.copy(first).invert().multiply(second),weight);
  if (rotation) end.quaternion.slerp(second.invert().multiply(rotation),weight);
}

const points=[v(),v()], normals=[v(),v()], shift=v();
const sides=['L','R'];
const ankleFor=(u,s)=>u['boot'+s] || u.armor?.ankles?.[s];
export function plantFeet(ch, height, crouch=0) {
  const u=ch.userData;
  if (!u.kneeL) return;
  const scale=u.height/2.3*ch.scale.y;
  const proxy=!!u.armor?.ankles?.L;
  let lower=0, flat=!crouch && !proxy;
  // Sample the authored footfalls before lowering the pelvis. The stance
  // leg keeps its floor contact, while the swing leg retains its clearance.
  const drop=.19*scale*crouch;
  for (let i=0;i<2;i++) {
    const s=sides[i], point=points[i], boot=ankleFor(u,s);
    if (boot) boot.getWorldPosition(point);
    else u['knee'+s].localToWorld(point.set(0,-.4*u.height/2.3,0));
    const diff=height?clamp(height(point.x,point.z)-ch.position.y,-.34*scale,.34*scale):0;
    if (height) groundNormal(normals[i],height,point.x,point.z,.14*scale);
    else normals[i].copy(up);
    if (proxy) point.y=Math.max(point.y,ch.position.y+.14*scale);
    if (Math.abs(diff)>.0001 || normals[i].y<.99999) flat=false;
    // Keep the authored toe lift. Lower the pelvis just enough for the
    // downhill leg, leaving vertical space for the opposite knee to flex.
    const lift=Math.max(0,point.y-ch.position.y-(boot ? .14 : .08)*scale);
    lower=Math.min(lower,diff+lift);
    point.y+=diff;
  }
  if (flat) return;
  const unit=u.motion ? scale : ch.scale.y;
  u.hips.position.y+=(lower-drop)/unit;
  // Set the hips back as the knees flex without moving the planted soles.
  u.hips.position.z+=.09*crouch*scale/unit;
  u.hips.getWorldQuaternion(parent).invert();
  for (let i=0;i<2;i++) {
    const s=sides[i], boot=ankleFor(u,s);
    const ankle=boot || (u.ankle ??= {position:v().set(0,-.4*u.height/2.3,0)});
    if (boot) {
      if (proxy) ch.getWorldQuaternion(orientation);
      else boot.getWorldQuaternion(orientation);
      orientation.premultiply(delta.setFromUnitVectors(up,normals[i])).premultiply(parent);
    }
    solve(u['hip'+s],u['knee'+s],ankle,u.hips.worldToLocal(points[i]),0,0,-1,1,boot ? orientation : null);
  }
}

// Match the three Blender grip spacings. Project both wrist targets into
// the actual reach of the arms, including wide procedural shoulders. Keep
// recoil and aim from the right wrist and release the support arm to reload.
const support={Compact:.105,Rifle:.232,Heavy:.28};
const grip=q(),palm=q(),angles=new THREE.Euler(0,0,0,'YXZ'),offset=v(),wrist=v();
const qPalm=q().setFromEuler(angles.set(-.2,-.45,0));
export function braceWeapon(u,{weapon,reload=0,bash=0,pitch=0},lean) {
  const p=u.pose;
  // Guide the free wrist down to the belt, then give the authored cell
  // twist or magazine catch full control again before the weapon seats.
  const fetch=ease(reload,.15,.41)*(1-ease(reload,.44,.66));
  if (fetch) {
    const unit=u.motion?1:u.height/2.3;
    wrist.set(-.316,.015,-.251).multiplyScalar(unit);
    palm.setFromEuler(angles.set(-.24,-.38,.3));
    solve(u.shL,u.elL,u.handL,wrist,-.74,-.33,.65,fetch,palm);
  }
  const hold=ease(p.aim,.45,.96)*(1-ease(reload,0,.12)+ease(reload,.86,1))
    *(1-ease(bash,0,.15)+ease(bash,.83,1));
  if (!hold) return;
  const style=handling(weapon),unit=u.motion?1:u.height/2.3;
  const span=THREE.MathUtils.lerp(support[style],support[p.previous]??support[style],p.swap);
  if (u.motion) {
    // Reconstruct the animated trigger hand in spine space.
    grip.copy(u.shR.quaternion).multiply(u.elR.quaternion);
    wrist.copy(u.handR.position).applyQuaternion(grip)
      .add(temp.copy(u.elR.position).applyQuaternion(u.shR.quaternion)).add(u.shR.position);
    grip.multiply(u.handR.quaternion);
  } else {
    const angle=pitch*1.23+.16*p.kick+lean;
    grip.setFromEuler(angles.set(Math.PI/2+angle-.06,.18,0));
    wrist.set(.115,-.105,-.54+span+.085*p.kick).multiplyScalar(unit)
      .applyAxisAngle(line.set(1,0,0),angle);
    wrist.y+=u.shR.position.y;
  }
  offset.set(-.078,-span,.015).multiplyScalar(unit).applyQuaternion(grip);
  // Keep a small bend at full extension. Alternate between the two reach
  // limits instead of stretching the bracers or pulling the palms apart.
  for (let pass=0;pass<3;pass++) for (const s of sides) {
    line.copy(wrist).sub(u['sh'+s].position);
    if (s==='L') line.add(offset);
    const reach=u['el'+s].position.length()+u['hand'+s].position.length()-.008*unit;
    const length=line.length();
    if (length>reach) wrist.addScaledVector(line,reach/length-1);
  }
  solve(u.shR,u.elR,u.handR,wrist,.74,-1,.4,hold,grip);
  palm.copy(grip).multiply(qPalm);
  solve(u.shL,u.elL,u.handL,wrist.add(offset),-.74,-1,.4,hold,palm);
}

// The authored motion supplies weight transfer. Pin each palm to its own
// world point during support, then release the leading hand before the other.
export function handhold(ch, climb) {
  const u=ch.userData, t=climb.progress, w=ease(t,0,.13)*(1-ease(t,.84,1));
  if (u.motion) samplePose(u,'Mantle',t,w);
  else {
    const push=ease(t,.08,.46)*(1-ease(t,.55,.97));
    u.spine.rotation.x-=.67*push;
    u.hips.position.y-=.21*push*u.height/2.3;
    for (const s of sides) {
      const lift=Math.sin(Math.PI*ease(t,s==='L' ? .2:.37,.92));
      u['hip'+s].rotation.x+=lift*(s==='L'?1.4:.76);
      if (u['knee'+s]) u['knee'+s].rotation.x=-1.62*lift;
    }
  }
  // Plant the lead boot on the top while the trailing foot swings through.
  if (u.bootL && t>.595) {
    const scale=u.height/2.3*ch.scale.y;
    const weight=ease(t,.595,.69)*(1-ease(t,.84,.98));
    const stride=.55+.27*ease(t,.78,.98);
    const point=points[0].copy(climb.rim).addScaledVector(climb.forward,stride);
    point.x-=climb.forward.z*u.hipL.position.x*scale;
    point.z+=climb.forward.x*u.hipL.position.x*scale;
    point.y+=(.15+.27*(1-ease(t,.61,.69)))*scale;
    u.hips.getWorldQuaternion(orientation).invert().multiply(ch.quaternion);
    solve(u.hipL,u.kneeL,u.bootL,u.hips.worldToLocal(point),0,0,-1,weight,orientation);
  }
  // Project the shoulders into both reach spheres before bending elbows.
  // Displace the pelvis in rig space so short arms never need to stretch.
  const brace=ease(t,.03,.19)*(1-ease(t,.47,.64));
  if (brace && u.elL) {
    shift.set(0,0,0);
    for (let i=0;i<2;i++) u.spine.worldToLocal(points[i].copy(climb[sides[i]]));
    for (let pass=0;pass<3;pass++) for (let i=0;i<2;i++) {
      const s=sides[i];
      const reach=u['el'+s].position.length()+u['hand'+s].position.length()-.016;
      line.copy(points[i]).sub(u['sh'+s].position).sub(shift);
      const distance=line.length();
      if (distance>reach) shift.addScaledVector(line,1-reach/distance);
    }
    shift.multiply(u.spine.scale).applyQuaternion(u.spine.quaternion).applyQuaternion(u.hips.quaternion);
    u.hips.position.addScaledVector(shift,brace);
  }
  for (const s of sides) {
    const d=s==='L'?-1:1, elbow=u['el'+s], hand=u['hand'+s];
    const weight=ease(t,0,d<0 ? .08:.1)*(1-ease(t,d<0 ? .48:.5,d<0 ? .64:.68));
    if (!elbow || !weight) continue;
    // Arc over the lip on approach. Lift the palm before drawing it back.
    const reach=1-ease(t,d<0 ? .08:.1,.19);
    const release=ease(t,d<0 ? .42:.47,d<0 ? .6:.65);
    temp.copy(climb[s]).addScaledVector(climb.forward,-.36*reach-.15*release);
    temp.y+=.095*reach+.56*release;
    const target=u.spine.worldToLocal(temp);
    u.spine.getWorldQuaternion(orientation).invert().multiply(ch.quaternion)
      .multiply(delta.setFromAxisAngle(line.set(1,0,0),1.48));
    solve(u['sh'+s],elbow,hand,target,d*.8,-.84,.39,weight,orientation);
  }
}
