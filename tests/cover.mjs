import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BIOMES } from '../src/data.js';
import { outcrop } from '../src/outcrops.js';
import { coverGrid, rockCover, stemCover, propTransform } from '../src/cover.js';
import { coverEntry, Projectiles, barrelOrigin } from '../src/projectiles.js';
import { coverPosition } from '../src/squad-path.js';
import { sees, visionFan } from '../src/stealth.js';

{
  const from=new Vector3(0,1.4,0), tip=new Vector3(0,1.5,-1.15);
  const wall=p=>p.z<-.65 && p.z>-.8;
  const origin=barrelOrigin(from,tip,wall);
  assert(origin.z>=-.65 && origin.z<-.64 && !wall(origin));
  assert.equal(barrelOrigin(from,tip,()=>false),tip);
  assert.equal(tip.z,-1.15);
}

const transform=propTransform();
for (const {id} of BIOMES) for(let variant=0;variant<3;variant++) {
  // Span two sector boundaries, including a negative coordinate.
  const rock=outcrop(id,variant);
  const m=transform(-20,-.9,20,.09,variant*2,3,3);
  const grid=coverGrid(),shape=rockCover(rock.geometry,m);
  grid.add(shape);
  const env={blocksShot:grid.blocks};
  const at=(z,y)=>new Vector3(-20,y,20+z);
  const a=at(6,1.3),b=at(-6,1.3);
  assert(grid.blocks(at(0,.35)));
  assert(coverEntry(a,b,grid.blocks)<1);
  assert.equal(coverEntry(at(6,shape.top+.01),at(-6,shape.top+.01),grid.blocks),Infinity);
  const guard={pos:at(6,0),height:2.3,mesh:{rotation:{y:0}},aggro:25,squad:{}};
  assert(!sees(env,guard,b));
  if (id==='ice' && variant===0) {
    const terrain={...env,height:()=>0,collide(){},boxes:[],
      naturalCover:[{x:-20,z:20,rx:2.4,rz:2.4,top:shape.top,natural:true}]};
    guard.squad={nav:terrain,members:[guard]};
    guard.radius=.55;
    assert(coverPosition(terrain,guard,b),'Expected a safe firing edge');
  }
  const fan=visionFan({time:0,env},guard);
  assert(Math.abs(fan.points[7][1])<6);
  let stopped=false;
  const projectile={prev:a,pos:b.clone()};
  const mode={collideWorld:grid.blocks,impact(){stopped=true}};
  assert(Projectiles.prototype.traceFoot.call(mode,projectile,[]));
  assert(stopped && projectile.pos.z>20);
  // The next placement reuses the working matrix but not the baked shape.
  transform(100,0,100,0,0,1,1);
  assert(grid.blocks(at(0,.35)));
  rock.geometry.dispose();
}
for(const kind of ['tree','shroom','cactus','spike','crystal']) {
  const grid=coverGrid();
  grid.add(stemCover(kind,'jungle',transform(0,0,0,0,0,1,1)));
  assert(grid.blocks(new Vector3(0,1.2,0)));
  assert(!grid.blocks(new Vector3(1.5,1.2,0)));
  assert(!grid.blocks(new Vector3(0,10,0)));
}
console.log('PASS 24 outcrop shapes, sector boundaries, shot traces, cones, guard sight, clearance and stems');
