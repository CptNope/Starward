"""Caverns: the way in and out, cave species, finds, the guardian and the heartstone. Serve dist on 8766. CAVE_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("CAVE_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .5)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if 'THREE.WebGLProgram' in m.text else None)
    page.set_default_timeout(90000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:%s,flight:'classic',footView:0}))" % ((2, 'true') if out else (0, 'false')))
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{game.ui.close(); game.newGame('CAVE','Captain',0); clearTimeout(game.welcome); window.P=game.player;
      window.land=i=>{ while(game.modes.length>1) game.popFoot(game.mode); const s=game.mode; game.land(s,s.planets[i%s.planets.length].data); window.F=game.mode; F.endIntro?.(); };
      window.near=(o,d=1.5)=>{ const m=game.mode; m.me.pos.set(o.x+d,0,o.z); m.me.pos.y=m.env.height(o.x+d,o.z); };
      window.down=()=>{ const c=F.env.pois.find(p=>p.kind==='cave'); for(const a of F.actors) if(a.team==='h') a.alive=false; F.actors=F.actors.filter(a=>a.alive); F.happening=null;
        F.me.pos.copy(c.pos); const it=F.findInteract(); F.doInteract(it); window.C=game.mode; return it; };}""")

    # Each world has a cave mouth in reach. It leads down, and back up to the same spot.
    n = page.evaluate("()=>game.mode.planets.length")
    for i in range(n):
        res = page.evaluate("""i=>{ land(i); const c=F.env.pois.filter(p=>p.kind==='cave'), at=c[0].pos.clone(), it=down(); const inside=C.kind==='cavern', e=C.env;
          const bad=[...e.actors.map(a=>a.pos),...e.pois,...e.crates.map(c=>c.pos),...e.deposits.map(d=>d.pos)].filter(p=>e.plan.dist(p.x,p.z)>-1).length;
          for(let k=0;k<20;k++) C.update(.05);
          C.me.pos.copy(C.exit.pos); const up=C.findInteract(); C.doInteract(up);
          return {n:c.length,it:it?.poi?.kind,inside,up:up?.type,back:game.mode===F&&F.me.pos.distanceTo(at)<2,bad,rooms:e.plan.rooms.length,
            species:new Set(e.actors.map(a=>a.species).filter(Boolean)).size,pois:e.pois.length,veins:e.deposits.length,crates:e.crates.length,guard:e.actors.filter(a=>a.guardian).length}; }""", i)
        assert res['n'] == 1 and res['it'] == 'cave' and res['inside'] and res['up'] == 'exit' and res['back'], res
        assert res['bad'] == 0 and res['species'] >= 2 and res['pois'] >= 7 and res['veins'] >= 2 and res['crates'] >= 2 and res['guard'] == 1, res

    # Walk the whole way to the heart with real movement: every step stays inside the rock.
    res = page.evaluate("""()=>{ land(0); down(); for(const a of C.actors) if(!a.companion&&!a.pet) a.alive=false; C.actors=C.actors.filter(a=>a.alive);
      const e=C.env, g=e.plan, me=C.me; let worst=-9, hops=0;
      for(const room of [...g.main.slice(1),g.heart]){ for(let n=0;n<600;n++){ const dx=room.x-me.pos.x,dz=room.z-me.pos.z,l=Math.hypot(dx,dz); if(l<4) break;
        const [gx,gz]=g.slope(me.pos.x,me.pos.z), d=g.dist(me.pos.x,me.pos.z), k=d>-2.4?.9:0; me.pos.x+=(dx/l-gx*k)*.25; me.pos.z+=(dz/l-gz*k)*.25; e.collide(me.pos,me.radius); worst=Math.max(worst,g.dist(me.pos.x,me.pos.z)); hops++; }
        if(Math.hypot(room.x-me.pos.x,room.z-me.pos.z)>5) return {stuck:room.kind}; }
      return {worst,hops}; }""")
    assert 'stuck' not in res and res['worst'] < -1.3, res

    # Cave species are logged, finds pay once, and the guardian keeps the heartstone until it falls.
    res = page.evaluate("""()=>{ land(1); down(); P.cargo={}; P.inventory.length=0; const e=C.env; C.playerHit=()=>{}; 
      for(const sp of e.roster){ const a=C.actors.find(x=>x.species===sp.key); if(a){ near(a.pos); C.scanT=0; C.update(.05); } }
      const logged=e.roster.filter(s=>P.xeno[s.key]).length;
      for(const a of C.actors) if(!a.guardian&&!a.companion&&!a.traveler) a.alive=false; C.actors=C.actors.filter(a=>a.alive);
      const paid={}; for(const p of e.pois.filter(p=>['fungus','fossil','mural'].includes(p.kind))){ near(p,1); const x=P.xp,l=P.level,it=C.findInteract(); C.doInteract(it); paid[p.kind]=(P.xp!==x||P.level>l)&&p.used; }
      const h=e.pois.find(p=>p.kind==='heart'); C.doInteract({type:'poi',poi:h}); const held=!h.used; const G=C.actors.find(a=>a.guardian); const boss=G.hpMax;
      for(let i=0;i<400&&G.alive;i++) G.hit(500,'kinetic',{owner:C.me}); C.actors=C.actors.filter(a=>a.alive); const cr=P.credits; near(h,1); const it=C.findInteract(); C.doInteract(it);
      const used=e.log.used.length, won=h.used&&P.credits>cr, codex=P.codex.caverns?.length;
      // Leave and come straight back: nothing is refilled. Two hours later it is.
      C.doInteract({type:'exit'}); down(); const again={g:C.env.actors.some(a=>a.guardian),u:C.env.pois.filter(p=>p.used).length};
      C.doInteract({type:'exit'}); P.time+=7200; down(); const fresh={g:C.env.actors.some(a=>a.guardian),u:C.env.pois.filter(p=>p.used).length};
      return {logged,paid,held,boss,it:it?.poi?.kind,won,codex,used,again,fresh,loot:P.inventory.length}; }""")
    assert res['logged'] >= 2 and all(res['paid'].values()) and len(res['paid']) == 3, res
    assert res['held'] and res['it'] == 'heart' and res['won'] and res['codex'] == 1 and res['loot'] >= 1, res
    assert not res['again']['g'] and res['again']['u'] == res['used'] and res['fresh'] == {'g': True, 'u': 0}, res

    # Dying below puts you back in space like anywhere else, and the camera never leaves the cave.
    res = page.evaluate("""()=>{ let outside=0; for(const o of C.env.plan.rooms) for(let k=0;k<8;k++){ near(o,0); C.yaw=k*.785; C.updateCamera(.05); const c=C.camera.position; if(C.env.plan.dist(c.x,c.z)>0) outside++; }
      game.save(false); game.respawn(); return {outside,kind:game.mode.kind,modes:game.modes.length}; }""")
    assert res == {'outside': 0, 'kind': 'space', 'modes': 1}, res

    if out:
        page.add_style_tag(content="#toasts{display:none!important}")
        shots = [(i, k) for i, k in [(0, 'mouth'), (0, 'entry'), (0, 'hall'), (0, 'heart'), (1, 'hall'), (1, 'heart'), (2, 'mural'), (3, 'fossil'), (4, 'hall')]]
        for i, k in shots:
            page.evaluate("""([i,k])=>{ land(i); const look=(o,d,a=0,p=-.12)=>{ const m=game.mode; const x=o.x+Math.cos(a)*d,z=o.z+Math.sin(a)*d; m.me.pos.set(x,m.env.height(x,z),z); m.yaw=Math.atan2(-(o.x-x),-(o.z-z)); m.pitch=p; m.playerHit=()=>{}; };
              if(k==='mouth'){ const c=F.env.pois.find(p=>p.kind==='cave'); const y=c.mesh.rotation.y; look(c,13,Math.PI/2-y+.25,-.02); return; }
              down(); const g=C.env.plan; if(k==='entry'){ C.pitch=-.05; C.playerHit=()=>{}; return; } const o=k==='hall'?g.main[1]:C.env.pois.find(p=>p.kind===k);
              if(k!=='hall'&&k!=='heart') C.actors=C.actors.filter(a=>{ if(a.kind==='creature') a.mesh.visible=false; return a.kind!=='creature' }); look(o,k==='heart'?9.5:k==='hall'?7:4.2,g.heading+Math.PI); C.env.collide(C.me.pos,.6); }""", [i, k])
            page.wait_for_timeout(1500)
            page.screenshot(path=f"{out}/{i}-{k}.jpg", type="jpeg", quality=88)
    assert not errors, errors
    print('PASS cave mouths, walkable route, species, finds, guardian, heartstone, refill, camera, respawn')
    browser.close()
