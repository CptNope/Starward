"""Fishing: pools on worlds and in caverns, bites, reeling, meals, sales, legends. Serve dist on 8766. FISH_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("FISH_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .5)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(120000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:%s,flight:'classic',footView:0}))" % ((2, 'true') if out else (0, 'false')))
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{game.ui.close(); game.newGame('ANGLE','Captain',0); clearTimeout(game.welcome); window.P=game.player;
      window.land=(sys,i)=>{ while(game.modes.length>1) game.popFoot(game.mode); game.ui.close(); if(game.mode.sysId!==sys) game.startSpace(sys,{type:'warp'}); const s=game.mode; game.land(s,s.planets[i%s.planets.length].data); window.F=game.mode; F.endIntro?.(); calm(F); };
      window.calm=m=>{ m.nextHappening=1e9; m.happening=null; for(const a of m.actors) if(!a.companion&&!a.pet) {a.alive=false; a.mesh.visible=false;} m.actors=m.actors.filter(a=>a.alive); };
      window.keys=new Set(); window.tap=null; const I=game.input, d0=I.down.bind(I), p0=I.pressed.bind(I); I.down=k=>keys.has(k)||d0(k); I.pressed=k=>k===tap||p0(k);
      window.step=(n,dt=1/60)=>{for(let i=0;i<n;i++){F.update(dt); tap=null;}};
      window.pool=(k=0)=>F.env.pois.filter(p=>p.kind==='pool')[k];
      window.bank=p=>{ F.me.pos.set(p.x+3.9,F.env.height(p.x+3.9,p.z),p.z); };
      // Fish the way a person does, through the same keys. how: 'good', 'mash' or 'idle'.
      window.angle=(p,how='good')=>{ bank(p); keys.clear(); const it=F.findInteract(); if(it?.poi!==p) return 'no prompt '+it?.type; F.doInteract(it); if(!F.fishing) return 'quiet'; let n=0;
        while(F.fishing&&n++<6000){ const X=F.fishing; keys.clear(); if(X.phase==='bite'&&how!=='idle'&&X.t>.2) keys.add('KeyE'); if(X.phase==='reel'&&(how==='mash'||(X.fight.run<=0&&X.fight.strain<.8))) keys.add('KeyE'); if(how==='idle'&&n>2500) keys.clear(), tap='KeyW'; step(1); }
        keys.clear(); return game.ui.modal==='dialog'?'landed':'none'; };
      window.press=re=>{ const i=game.ui.dlgButtons.findIndex(b=>re.test(b.label)); if(i<0) return false; game.ui.handlers.dlg.call(game.ui,String(i)); return true; };
      land(game.U.startSystem,0);}""")

    # Every world has level, dry-land pools in reach, and one below ground.
    for s in range(3):
        for i in range(2):
            res = page.evaluate("""([s,i])=>{ land(game.U.systems[(game.U.startSystem+s*5)%game.U.systems.length].id,i); const e=F.env, ps=e.pois.filter(p=>p.kind==='pool'); let sunk=0;
              for(const p of ps) for(let a=0;a<12;a++) if(p.y-e.height(p.x+Math.cos(a*.52)*3.2,p.z+Math.sin(a*.52)*3.2)>1.7) sunk++;
              const wet=ps.filter(p=>!e.surface.mainland(p.x,p.z)).length; bank(ps[0]); const label=F.findInteract()?.label; const c=e.pois.find(p=>p.kind==='cave'); F.me.pos.copy(c.pos); F.doInteract({type:'poi',poi:c}); const C=game.mode, cp=C.env.pois.filter(p=>p.kind==='pool');
              const o={n:ps.length,sunk,wet,label,cave:cp.length,inside:cp.every(p=>C.env.plan.dist(p.x,p.z)<-4)}; return o; }""", [s, i])
            assert res['n'] >= 2 and res['sunk'] == 0 and res['wet'] == 0 and res['label'] == 'Cast a line' and res['cave'] == 1 and res['inside'], res

    # Three ways to deal with a catch. A masher and a sleeper go home empty.
    res = page.evaluate("""()=>{ land(game.U.startSystem,0); const o={}, p=pool(); o.masher=angle(p,'mash'); o.idle=angle(p,'idle'); o.none=Object.keys(P.fish||{}).length; o.gun=F.pmesh.userData.gun?.visible!==false;
      F.me.hp=3; o.a=angle(p); o.art=!!document.querySelector('.fishart'); o.cook=press(/Cook it/); o.meal=!!P.meal; o.hp=F.me.hp>=F.ps.hpMax-1; o.closed=!game.ui.modal;
      const cr=P.credits; o.b=angle(p); o.sold=press(/Sell it/)&&P.credits>cr; const xp=P.xp+P.level*1e6; o.c=angle(p); press(/Let it go/); o.free=P.xp+P.level*1e6>xp;
      for(let i=0;i<3;i++){ angle(p); press(/Let it go/); } o.quiet=angle(p); o.label=F.env.pois&&(bank(p),F.findInteract()?.label); o.other=angle(pool(1)); press(/Let it go/); P.time+=1800; o.back=angle(p); press(/Let it go/);
      P.meal.until=P.time-1; return o; }""")
    assert res['masher'] == 'none' and res['idle'] == 'none' and res['none'] == 0 and res['gun'], res
    assert res['a'] == res['b'] == res['c'] == res['other'] == res['back'] == 'landed' and res['quiet'] == 'quiet' and 'quiet' in res['label'], res
    assert all(res[k] for k in ('art', 'cook', 'meal', 'hp', 'closed', 'sold', 'free')), res

    # Moving away or being shot ends it cleanly.
    res = page.evaluate("""()=>{ P.time+=1800; const p=pool(); bank(p); F.doInteract(F.findInteract()); step(60); const parts=F.fishing.parts, at=F.me.pos.clone(); tap='KeyW'; step(2); const walked=!F.fishing&&!parts.parent; bank(p); F.doInteract(F.findInteract()); step(60); F.playerHit(1,'kinetic',{}); step(2); return {walked,shot:!F.fishing,bars:document.querySelector('#reel')?.hidden!==false}; }""")
    assert all(res.values()), res

    # Catch the set and the legend comes; it goes in the Codex. Caverns have their own fish.
    res = page.evaluate("""()=>{ let n=0; const all=F.env.fishes, legend=all.find(f=>f.rarity===3); while(!P.fish[legend.key]&&n++<90){ P.time+=1800; if(angle(pool(n%2))==='landed') press(/Sell it/); } const codex=P.codex.legends?.length;
      const c=F.env.pois.find(p=>p.kind==='cave'); F.me.pos.copy(c.pos); F.doInteract({type:'poi',poi:c}); F=game.mode; calm(F); const r=angle(pool()); press(/Cook it/); const deep=Object.keys(P.fish).some(k=>k.includes('/deep/')); game.save(false); return {n,got:all.filter(f=>P.fish[f.key]).length,codex,r,deep}; }""")
    assert res['got'] == 6 and res['codex'] == 1 and res['r'] == 'landed' and res['deep'], res

    if out:
        page.add_style_tag(content="#toasts{display:none!important}")
        for n, (s, i, cave) in enumerate([(0, 0, False), (1, 0, False), (2, 1, False), (0, 1, True)]):
            page.evaluate("""([s,i,cave])=>{ land(game.U.systems[(game.U.startSystem+s*5)%game.U.systems.length].id,i); if(cave){ const c=F.env.pois.find(p=>p.kind==='cave'); F.me.pos.copy(c.pos); F.doInteract({type:'poi',poi:c}); F=game.mode; calm(F); } P.time+=1800; const p=pool(); bank(p); F.pitch=-.2; F.doInteract(F.findInteract()); let n=0; while(F.fishing.phase!=='reel'&&n++<900){ keys.clear(); if(F.fishing.phase==='bite'&&F.fishing.t>.2) keys.add('KeyE'); step(1);} keys.clear(); step(20); F.yaw+=.55; keys.add('KeyE'); step(25); keys.clear(); F.updateHud(); const u=F.update.bind(F); F.update=()=>{}; F.updateCamera(0); }""", [s, i, cave])
            page.wait_for_timeout(1500)
            page.screenshot(path=f"{out}/{n}.jpg", type="jpeg", quality=88)
            page.evaluate("()=>{delete F.update;}")
        page.evaluate("()=>{ land(game.U.startSystem,0); P.time+=1800; angle(pool()); }")
        page.wait_for_timeout(500)
        page.screenshot(path=f"{out}/catch.jpg", type="jpeg", quality=88)
    assert not errors, errors
    print('PASS pools, bites, reeling, cooking, selling, release, quiet water, interruptions, legend, cavern fish')
    browser.close()
