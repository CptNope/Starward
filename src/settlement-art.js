import * as THREE from 'three';
import { beam, fixture } from './helm.js';
import { bake } from './models.js';
import { signs } from './deck-art.js';
import { placement } from './kit.js';
import { genNPC, hostileToPlayer } from './gen/universe.js';
import { pending, tier, tiers } from './standing.js';
import { kioskPlot, localDay } from './settlements.js';
import { patina } from './strata.js';
import { dressSquare, plazaLife } from './plaza.js';
import { RNG } from './rng.js';

const ink = 0x172638, steel = 0x465e71, shell = 0xd4d8cf, amber = 0xf09237, ice = 0x74dfed;

// The service buildings have actual doorways, collision walls and covered
// floors. Habitat and market shells use fixed footprints on every preset.
export function buildTown(scene, town, env, game, boxes) {
  const { U, player } = game;
  const root = new THREE.Group(), batch = new THREE.Group();
  const { x, z } = town.center;
  root.name = town.name;
  root.position.set(x, env.height(x, z), z); root.rotation.y = town.yaw;
  root.add(batch); scene.add(root);
  const hostile = hostileToPlayer(U, player, town.faction);
  const accent = hostile ? 0xff573c : town.district.color;
  const lights = [];
  function indicator(x, y, z, width, depth) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(width,0.13,depth), new THREE.MeshBasicMaterial());
    strip.position.set(x,y,z);
    root.add(strip); lights.push(strip);
  }
  const parts = new Map();
  function part(id, x, y, z, w, h, d, yaw = 0) {
    if (!parts.has(id)) parts.set(id, []);
    parts.get(id).push(placement(x, y, z, w, h, d, yaw));
  }
  function solid(x, z, w, d, h, yaw = 0, bottom = 0) {
    const a = town.yaw, ca = Math.round(Math.cos(a)), sa = Math.round(Math.sin(a));
    const cx = root.position.x + x * ca + z * sa, cz = root.position.z + z * ca - x * sa;
    if (Math.abs(Math.sin(yaw + a)) > 0.5) [w, d] = [d, w];
    boxes.push({ minX: cx - w/2, maxX: cx + w/2, minZ: cz - d/2, maxZ: cz + d/2,
      top: root.position.y + bottom + h, bottom: bottom ? root.position.y + bottom : undefined });
  }
  function box(color, x, y, z, w, h, d, yaw = 0, lit = false) {
    beam(batch, color, x, y, z, w, h, d, 0, lit).rotation.y = yaw;
  }
  function label(text, x, y, z, angle, width, height = 0.84) {
    if (typeof document !== 'undefined') signs(root, text, new THREE.Vector3(x,y,z), angle,
      width, height, '#' + accent.toString(16).padStart(6,'0'));
  }
  // Service profiles face local +Z. The same transform places walls, signs and counters.
  function service(plot) {
    const { x, z, w, h, d, facing, kind } = plot;
    const yaw = facing * Math.PI / 2, c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw));
    const at = (u,v) => [x + u*c + v*s, z + v*c - u*s];
    const hall = kind === 'hall', clinic = kind === 'clinic';
    const tint = hall ? accent : clinic ? 0x54edac : amber;
    function panel(col,u,y,v,width,height,depth,wall=false,lit=false) {
      const [px,pz] = at(u,v);
      box(col,px,y,pz,width,height,depth,yaw,lit);
      if (wall) solid(px,pz,width,depth,height,yaw);
    }
    panel(steel,0,-0.04,0,w,0.2,d);
    panel(ink,0,h,0,w+0.8,0.46,d+0.9);
    solid(x,z,w+0.8,d+0.9,0.46,yaw,h-0.23);
    panel(shell,0,h+0.34,0,w+0.25,0.26,d+0.28);
    // Louvered heat exchangers above each service bay.
    panel(steel,0,h+0.81,-1,w*0.5,0.68,d*0.52);
    for (const sign of [-1,1]) {
      panel(ink,sign*w*0.14,h+1.15,-1,w*0.21,0.08,d*0.43);
      for (let j=-3;j<=3;j++) panel(steel,sign*w*0.14,h+1.23,-1+j*0.49,w*0.2,0.14,0.2);
      panel(steel,sign*(w/2-0.84),h+0.65,0,0.6,0.23,d-0.7);
      panel(ink,sign*(w/2-0.48),0.44,0,0.62,0.74,d-0.65);
      panel(ink,sign*(w/2-0.41),h-0.56,0,0.61,0.63,d-0.55);
      for (const rib of [-1,0,1]) {
        panel(steel,sign*(w/2-0.38),h/2,rib*3,0.51,h-0.68,0.22);
        panel(steel,sign*(w/2+0.23),h/2,rib*3,0.38,h,0.42);
      }
      panel(ink,sign*(w/2-0.37),2.26,0,0.18,1.4,d-1.3);
      for (let j=-2;j<=2;j++) panel(0x46657a,sign*(w/2-0.48),2.26,j*1.5,0.1,1.16,1.36);
      panel(tint,sign*(w/2-0.53),1.45,0,0.12,0.085,d-1.25,false,true);
      panel(ink,sign*(w/2-0.27),1.85,d/2+0.32,0.5,3.7,0.24);
      panel(ink,sign*(w/2-0.74),0.4,d/2+0.32,1.23,0.78,0.19);
      panel(ink,sign*(w/2+0.22),2.72,0,0.22,1.8,d-1.46);
      for (let j=-2;j<=2;j++) panel(0x87c6df,sign*(w/2+0.37),2.9,j*1.45,0.09,0.21,1.16);
    }
    // Service lines terminate at the bays. Equipment stays against the
    // walls so the board, medics and breaker keep their original approaches.
    for (const sign of [-1,1]) {
      const wall=sign*(w/2-.41);
      for (const y of [h-.74,h-.5]) {
        panel(ink,wall,y,0,.34,.19,d-.55);
        for (const j of [-3,0,3]) panel(steel,wall,y,j,.42,.26,.23);
      }
      for (const j of [-1,1]) {
        const v=j*(d/2-1.6);
        panel(ink,wall,2.37,v,.21,2.19,1.88);
        panel(steel,wall-sign*.13,2.36,v,.09,1.91,1.61);
        if (clinic) {
          const u=wall-sign*.19;
          panel(0x193142,u,2.38,v,.056,1.68,1.42);
          panel(tint,u-sign*.045,2.38,v,.065,.83,.27,false,true);
          panel(tint,u-sign*.045,2.38,v,.065,.27,.83,false,true);
        } else {
          for (let k=0;k<5;k++)
            panel(k===1?tint:ink,wall-sign*.22,1.69+k*.32,v,.11,.14,1.36,false,k===1);
        }
      }
      panel(steel,sign*2.37,h-.18,d/2+.26,1.47,.28,1.52);
      panel(ink,sign*2.37,h-.37,d/2+.88,1.49,.13,.35);
      panel(0xffe4ad,sign*2.37,h-.46,d/2+.88,1.13,.085,.22,false,true);
      for (let i=-2;i<=2;i++) {
        panel(ink,sign*1.83,.11,i*1.74,.37,.019,1.59);
        for (let j=-2;j<=2;j++)
          panel(steel,sign*1.83,.125,i*1.74+j*.28,.39,.02,.12);
      }
    }
    panel(steel,0,0.09,0,4.55,0.035,d+0.7);
    for (const s of [-1,1]) panel(tint,s*2.17,0.118,0,0.052,0.03,d+0.7,false,true);
    panel(tint,0,h-0.04,d/2+0.46,w-0.3,0.12,0.09,false,true);
    panel(shell,0,h/2,-d/2,w,h,0.42,true);
    panel(ink,0,2.22,-d/2+0.26,w-0.75,3.72,0.18);
    panel(0xabe3ea,0,h-0.28,0,w*0.67,0.1,0.31,false,true);
    for (const sign of [-1,1]) {
      panel(steel,sign*w/2,h/2,0,0.42,h,d,true);
      panel(shell,sign*(w/2-0.23),h*0.48,0,0.13,h*0.64,d-1);
      const jamb = (w-5)/2;
      panel(shell,sign*(2.5+jamb/2),h/2,d/2,jamb,h,0.52,true);
      panel(tint,sign*(2.5+jamb/2),1.32,d/2+0.27,jamb,0.51,0.06);
      panel(ink,sign*2.54,1.94,d/2,0.42,3.9,0.95);
      panel(tint,sign*2.47,1.9,d/2+0.49,0.1,3.35,0.06,false,true);
      panel(steel,sign*(w/2-0.16),h/2,d/2,0.64,h,0.86);
    }
    panel(ink,0,h-0.91,d/2+0.19,6.6,1.18,0.58);
    const [sx,sz] = at(0,d/2+0.5);
    label(hall ? 'Contracts' : clinic ? 'Clinic' : 'Workshop',sx,h-0.91,sz,yaw,5.5);
    if (hall) {
      const [bx,bz] = at(0,-1.62);
      part('console',bx,0.08,bz,3.5,1.56,1.44,yaw);
      solid(bx,bz,3.5,1.44,1.65,yaw);
      panel(ink,0,0.11,-1.62,4.1,0.19,2.15);
      panel(tint,0,0.22,-0.57,3.86,0.06,0.05,false,true);
      for (const side of [-1,1]) {
        // Recessed information displays and seating leave a five-meter clear aisle.
        panel(steel,side*4.85,1.86,-4.56,3.45,3.5,0.4);
        const [mx,mz] = at(side*4.85,-4.3);
        if (typeof document !== 'undefined') signs(root,side<0?'Survey':'Traffic',new THREE.Vector3(mx,2.26,mz),
          yaw,3.21,1.73,side<0?'#75dae7':'#ffb867',true);
        const [lx,lz] = at(side*5.76,1.83);
        part('cargo',lx,0.07,lz,1.36,1.24,1.64,yaw);
        solid(lx,lz,1.36,1.64,1.34,yaw);
        panel(steel,side*4.72,0.43,3.91,3.18,0.72,1,true);
        panel(ink,side*4.72,0.88,3.91,3.18,0.18,1);
        for (const n of [-1,0,1]) {
          panel(ink,side*4.76+n*1.04,2.46,d/2+0.29,0.96,1.23,0.09);
          panel(0x5489a0,side*4.76+n*1.04,2.52,d/2+0.36,0.84,0.95,0.06);
        }
      }
      panel(steel,0,h+1.52,-1,1.22,1,1.22);
      panel(ink,0,h+2.7,-1,0.25,2.6,0.25);
      panel(amber,0,h+4.1,-1,0.28,0.3,0.28,false,true);
      const [tx,tz] = at(0,-d/2+0.42);
      label(town.name,tx,2.75,tz,yaw,7.3,1.3);
    } else {
      const [bx,bz] = at(0,-2.17);
      part(clinic ? 'bunk' : 'fabricator',bx,0.07,bz,3.1,clinic ? 1.8 : 2.75,1.7,yaw);
      solid(bx,bz,3.1,1.7,clinic ? 1.9 : 2.85,yaw);
      if (!clinic) indicator(bx,2.92,bz,1.38,2.6);
    }
  }

  // Break up the paving and leave the two main lanes unobstructed.
  for (let i=-3;i<=3;i++) for(let j=-3;j<=4;j++) {
    if (Math.abs(i)>1 && Math.abs(j)>1) continue;
    box((i+j)%2 ? 0x546572 : 0x657885,i*4,-0.06,j*4,3.94,0.16,3.94);
  }
  for (const side of [-1,1]) {
    box(accent,side*2.1,0.035,3,0.09,0.025,28,0,true);
    // Recessed drains and passing bays break up the central boulevard.
    for(let j=-2;j<=4;j++){
      const v=j*4;
      box(ink,side*4.79,.024,v,.68,.019,3.76);
      for(let k=-4;k<=4;k++)
        box(steel,side*4.79,.04,v+k*.41,.62,.027,.22);
      for(const end of [-1,1]) {
        box(shell,side*2.49,.035,v+end*1.75,.51,.028,.097);
        box(ink,side*1.65,.037,v+end*1.49,.18,.032,.18,Math.PI/4);
      }
    }
    for (const z of [-7,6,19]) {
      const x = side*5.65;
      box(ink,x,2.65,z,0.23,5.3,0.26);
      solid(x,z,0.32,0.32,5.3);
      box(shell,x,5.27,z,0.7,0.28,0.86);
      box(ice,x,5.04,z,0.57,0.22,0.71,0,true);
      box(accent,x+side*0.62,3.9,z,1.02,2.34,0.09);
      box(ink,x+side*0.62,3.31,z,1.03,0.17,0.1);
    }
  }
  for (let i=0;i<4;i++) for (const s of [-1,1])
    box(0xffcd65,s*0.36,0.045,14-6*i,0.84,0.04,0.12,-s*0.56,true);
  for (const plot of town.plots) {
    const {kind,x,z,w,h,d,facing}=plot, yaw=facing*Math.PI/2;
    if (['hall','clinic','workshop'].includes(kind)) { service(plot); continue; }
    solid(x,z,w,d,h,yaw);
    box(steel,x,0.06,z,w+0.15,0.31,d+0.15,yaw);
    if (kind === 'hab') {
      for (const side of [-1,1]) {
        box(ink,x+side*w*0.43,0.25,z+d*0.445,0.73,0.63,1.32);
        box(accent,x+side*w*0.43,0.61,z+d*0.445,0.57,0.08,1.04,0,true);
      }
      box(steel,x,0.04,z+d/2+0.83,3.9,0.19,2.2);
      for (let j=-2;j<=2;j++) box(ink,x,0.14,z+d/2+0.83+j*0.31,3.44,0.04,0.11);
    }
    if (kind === 'depot') {
      for (let i=-1;i<=1;i++) for(let j=0;j<2;j++)
        part('cargo',x,0.22+1.8*j,z+i*3,2.8,1.74,5.8,yaw);
    } else part(kind,x,0.19,z,w,h,d,yaw);
    if (kind === 'relay') {
      box(amber,x,1.35,z+2.61,2.4,2.7,0.4);
      label('Relay',x,1.86,z+2.83,0,2.2,0.51);
      indicator(x,1.21,z+2.83,1.66,0.11);
    }
    if (kind === 'bazaar' && z === 0) label('Market',x+facing*3.14,3.86,z,yaw,4);
  }
  // A walk-up terminal to the left of the contract hall, clear of its aisle.
  const { x:kx,z:kz }=kioskPlot;
  part('kiosk',kx,0.16,kz,1.65,3.05,1.42);
  box(ink,kx,0.07,kz,2.22,0.18,1.96);
  solid(kx,kz,1.75,1.56,3.25);
  box(ink,kx,3.9,-9.42,3.23,1.08,0.31);
  label('SUPPLIER',kx,3.92,-9.24,0,3.02,0.72);
  // A live display over the angled screen keeps the chosen five-point
  // emblem readable at a distance and on the procedural model.
  beam(batch,0x07121e,kx,2.60,kz+0.435,0.93,0.82,0.06).rotation.x=-0.33;
  const outline=new THREE.Shape();
  for (let i=0;i<10;i++) {
    const r=i%2 ? 0.135 : 0.32, a=i*Math.PI/5;
    if (i===0) outline.moveTo(0,r);
    else outline.lineTo(r*Math.sin(a),r*Math.cos(a));
  }
  outline.closePath();
  const star=new THREE.Mesh(new THREE.ShapeGeometry(outline),new THREE.MeshBasicMaterial());
  star.position.set(kx,2.61,kz+0.48); star.rotation.x=-0.33; root.add(star);
  const rankLight = new THREE.Mesh(new THREE.BoxGeometry(2.88,0.11,0.12),new THREE.MeshBasicMaterial());
  rankLight.name='supplier-light';
  rankLight.position.set(kx,3.45,-9.18); root.add(rankLight);
  const berth = 10*town.side;
  box(steel,berth,0.14,21,4.3,0.42,3.8);
  solid(berth,21,4.3,3.8,0.35);
  solid(berth,19.2,3.45,0.18,3.2);
  for (const s of [-1,1]) box(amber,berth+1.9*s,0.36,21,0.17,0.06,3.65,0,true);
  box(ink,berth,1.6,19.2,3.45,3.2,0.18);
  label('FREIGHT',berth,2.49,19.31,0,3.2,0.72);
  const r = new RNG(town.seed).fork('residents');
  for (const p of town.people) {
    const role = hostile ? 'soldier' : p.role;
    const npc = genNPC(U, r, { faction: town.faction, role, level: env.level });
    if (player.crew?.some(c => c.id === npc.id)) continue;
    env.actors.push({kind:'npc',npc,level:npc.level,team:hostile?'h':'p',aggro:38,
      townId:town.id,stationary:!hostile && role!=='soldier',pos:new THREE.Vector3(p.x,0,p.z)});
  }
  for (const [id, poses] of parts) fixture(root,id,...poses);
  dressSquare(batch,town,box,solid,accent);
  patina(bake(batch));
  const visitors=hostile ? null : plazaLife(root,town,U);
  // The two lights follow the actual repair and persist through reloads.
  let last = -1, lastColor;
  const update = (dt,pos) => {
    visitors?.(dt,pos);
    const ready=pending(player,town.id)>0;
    const color=hostile ? '#ff644c' : ready ? '#ffce55' : tiers[tier(player,town.id)].color;
    if (color!==lastColor) {
      rankLight.material.color.set(color);
      star.material.color.set(ready || hostile ? color : '#49fff7');
      lastColor=color;
    }
    const receipt = player.localJobs?.[town.id];
    const powered = receipt?.day === localDay(player) && receipt.paid.includes('power');
    const n = powered ? 2 : player.missions.find(m => m.townId === town.id && m.job === 'power')?.step || 0;
    if (n === last) return;
    last = n;
    lights.forEach((lamp,i) => lamp.material.color.setHex(i < n ? 0x52ff96 : 0xffa327));
  };
  update();
  return update;
}
