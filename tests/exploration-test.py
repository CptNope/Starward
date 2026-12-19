"""Run against dist on port 8766 with Chromium and Playwright."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in os.getenv('EXPLORATION_TIERS','1,0,2').split(','):
        p=b.new_page(viewport={'width':960,'height':600},device_scale_factor=.65)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(45000)
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+tier+",autoQuality:false,music:false,bloom:false}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function('()=>window.game && game.ui')
        p.evaluate("""()=>{
          const g=game;
          g.ui.close();g.newGame('STARWARD','Scout',0);
          // Pre-history save.
          delete g.player.explored;
          if (!g.save(false)) throw Error('Save failed');
          g.loadGame();
          window.land=site=>{
            g.land(g.mode,g.mode.planets[0].data,site);
            const f=g.mode;
            f.endIntro();f.update=()=>{};
            return f;
          };
          const f=land(),e=f.env;
          const rock=e.scenery.find(p=>Math.abs(p.x-195.945)<.01 && Math.abs(p.z-55.797)<.01);
          if(!rock)throw Error('Regression boulder moved');
          const y=e.height(rock.x,rock.z),at=(z,h)=>f.me.pos.clone().set(rock.x,y+h,rock.z+z);
          const body=at(.1,0);e.collide(body,.55);
          if(body.z-rock.z<3)throw Error('Lost player collision');
          const fire=h=>{
            const pos=at(7,h),end=at(-7,h);
            const shot=f.proj.spawn({pos,dir:end.clone().sub(pos).normalize(),speed:110,range:45,owner:f.meProxy});
            shot.pos.copy(end);
            const stop=f.proj.traceFoot(shot,[]);
            f.proj.clear();
            return stop;
          };
          if(!fire(1.3) || fire(9))throw Error('Bad boulder height');
          f.fp=false;f.me.pos.copy(at(-3.6,0));f.yaw=f.pitch=0;
          f.updateCamera(0);
          if(f.camera.position.z>=rock.z || e.blocksShot(f.camera.position))throw Error('Camera through rock');

          const P=g.player,c=f.crates.find(c=>!c.locked && !c.relic),ore=f.deposits.find(d=>d.commodity==='ore');
          const loc=o=>[o.pos.x,o.pos.z];
          window.find=(list,[x,z])=>list.find(o=>o.pos.x===x && o.pos.z===z);
          window.cacheAt=loc(c);window.oreAt=loc(ore);
          f.doInteract({type:'crate',c});
          if(!c.empty)throw Error('Fresh cache failed');
          const other=f.crates.find(o=>!o.locked && !o.relic);
          window.partialAt=loc(other);
          while(P.inventory.length<40)P.inventory.push({...P.inventory[0],id:'test'+P.inventory.length});
          f.doInteract({type:'crate',c:other});
          window.ids=other.items.map(o=>o.id);
          if(!other.opened || !ids.length)throw Error('Full inventory');
          P.cargo={ore:11};
          f.doInteract({type:'mine',d:ore});
          window.left=ore.remaining;
          if(left!==ore.amount-1 || !left)throw Error('Partial mining');
          window.xp=P.xp;
          g.leaveSurface(f);g.loadGame();
        }""")
        p.evaluate("""()=>{
          const f=land({x:-120,z:110}),P=game.player;
          if(find(f.crates,cacheAt) || P.xp!==xp)throw Error('Repeated loot or XP');
          const c=find(f.crates,partialAt), d=find(f.deposits,oreAt);
          if(!c.opened || c.items.map(o=>o.id).join()!==ids.join())throw Error('Rerolled partial cache');
          if(!d || d.remaining!==left || d.mesh.getObjectByName('Mineral yield').scale.y>=1)
            throw Error('Reset partial vein');
          P.inventory.splice(12);
          f.doInteract({type:'crate',c});f.doInteract({type:'crate',c});
          if(!ids.every(id=>P.inventory.filter(o=>o.id===id).length===1))throw Error('Partial pickup failed');
          P.cargo={};
          f.doInteract({type:'mine',d});f.doInteract({type:'mine',d});
          if(P.cargo.ore!==left)throw Error('Repeated ore');
          game.leaveSurface(f);game.loadGame();
          const next=land();
          if(find(next.crates,partialAt) || find(next.deposits,oreAt) ||
             !next.env.mineralSites.some(o=>o.x===oreAt[0] && o.z===oreAt[1] && o.remaining===0) ||
             !next.scene.getObjectByName('Depleted Raw Ore'))throw Error('World reset');
          game.leaveSurface(next); game.player.time+=601;
          const recovered=land();
          if(!find(recovered.deposits,oreAt) || find(recovered.crates,cacheAt))throw Error('Recovery rules');
          game.leaveSurface(recovered);
        }""")
        p.evaluate("""()=>{
          const g=game,s=g.mode;
          const ship=s.spawnGroup({cls:'frigate',faction:1,n:1,level:2,role:'hostile',at:s.player.pos.clone(),disabled:true})[0];
          const enter=()=>{g.board(s,ship,false);return g.mode};
          g.player.skills.hacking=5;
          let m=enter();
          const total=m.actors.length,c=m.crates[0],captain=m.actors.find(a=>a.captain);
          m.doInteract({type:'crate',c});
          if(!c.empty)throw Error('Locked cache should be empty');
          captain.hit(1e5,'kinetic',{owner:m.meProxy});
          const drop=m.crates.find(o=>o.drop),loot=drop.items[0].id;
          g.finishBoarding(m,'leave');
          m=enter();
          if(m.actors.length!==total-1 || m.actors.some(a=>a.captain) ||
            m.crates.some(o=>!o.drop && o.pos.equals(c.pos)))throw Error('Deck reset');
          const saved=m.crates.find(o=>o.drop);
          if(saved.items[0].id!==loot)throw Error('Missing salvage');
          m.doInteract({type:'crate',c:saved});
          for(const a of m.actors)a.hit(1e5,'kinetic',{owner:m.meProxy});
          g.finishBoarding(m,'leave');
          m=enter();
          if(m.actors.length || m.crates.some(o=>o.items?.some(i=>i.id===loot)) || g.player.boarded!==1)
            throw Error('Repeat boarding rewards');
          g.finishBoarding(m,'claim');
          if(g.mode.kind!=='space' || g.player.ship.cls!=='frigate' || g.player.boarded!==1)
            throw Error('Cannot claim cleared ship');
        }""")
        assert not errors,errors
        print('PASS',tier,'solid cover, camera, old save, relocated pad, cargo, cache, recovery, ship casualties and claim')
        p.close()
    b.close()
