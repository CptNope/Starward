"""The skimmer: mount, ride, boost, hop, ram, call, dust runs and starglass on every world. Serve dist on 8766. RIDE_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("RIDE_SHOTS")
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
    page.evaluate("""()=>{game.ui.close(); game.newGame('RIDE','Captain',0); clearTimeout(game.welcome); window.P=game.player;
      window.land=(sys,i)=>{ while(game.modes.length>1) game.popFoot(game.mode); if(game.mode.sysId!==sys) game.startSpace(sys,{type:'warp'}); const s=game.mode; game.land(s,s.planets[i%s.planets.length].data); window.F=game.mode; F.endIntro?.(); F.playerHit=()=>{};
        F.nextHappening=1e9; for(const a of F.actors) if(!a.companion&&!a.pet) a.alive=false; F.actors=F.actors.filter(a=>a.alive); };
      window.keys=new Set(); const I=game.input, d0=I.down.bind(I), p0=I.pressed.bind(I); I.down=k=>keys.has(k)||d0(k); window.tap=null; I.pressed=k=>k===tap||p0(k);
      window.step=(n,dt=1/60)=>{for(let i=0;i<n;i++){F.update(dt); tap=null;}};
      window.on=()=>{ F.me.pos.set(F.skimmer.pos.x+1.5,F.skimmer.pos.y,F.skimmer.pos.z); F.doInteract({type:'mount'}); };
      // A plain autopilot: steer at the next gate, boost when lined up.
      window.drive=(boost,cap)=>{ const R=F.run, s=F.skimmer; on(); const a=R.gates[0].position,b=R.gates[1].position,d=b.clone().sub(a).setY(0).setLength(30);
        F.me.pos.set(a.x-d.x,F.env.height(a.x-d.x,a.z-d.z)+.6,a.z-d.z); R.prev.copy(F.me.pos); s.v.set(0,0,0); s.fuel=1; let t=0, began=false, last=null; keys.clear(); keys.add('KeyW');
        while(t<cap){ const g=R.gates[Math.max(0,R.at)].position, dx=g.x-F.me.pos.x, dz=g.z-F.me.pos.z, want=Math.atan2(-dx,-dz), off=Math.atan2(Math.sin(want-F.yaw),Math.cos(want-F.yaw)); F.yaw=want;
          if(boost&&Math.abs(off)<.3) keys.add('ShiftLeft'); else keys.delete('ShiftLeft'); step(1); t+=1/60; if(R.at>0) {began=true; last=R.t;} else if(began) break; }
        keys.clear(); F.doInteract({type:'dismount'}); return {began,t:last,gold:null}; };
      land(game.U.startSystem,0);}""")

    # Mount by walking up to it, drive, boost, hop, step off, and call it back.
    res = page.evaluate("""()=>{ const s=F.skimmer, o={}; F.me.pos.set(s.pos.x+Math.cos(s.yaw)*2.6,s.pos.y,s.pos.z-Math.sin(s.yaw)*2.6); o.near=F.findInteract()?.type; F.doInteract(F.findInteract()); o.riding=F.riding;
      const p0=F.me.pos.clone(); const g=F.run.gates; F.yaw=Math.atan2(-(g[0].position.x-p0.x),-(g[0].position.z-p0.z)); keys.add('KeyW'); step(100); o.cruise=s.speed; keys.add('ShiftLeft'); step(60); o.boost=s.speed; o.fuel=s.fuel; keys.clear();
      o.moved=F.me.pos.distanceTo(p0); tap='Space'; const y=F.me.pos.y; let top=0; step(1); for(let i=0;i<30;i++){step(1); top=Math.max(top,F.me.pos.y-F.env.height(F.me.pos.x,F.me.pos.z));} o.hop=top; step(400); o.stop=s.speed;
      F.updateHud(); o.hud=document.querySelector('#prompt').textContent; o.it=F.findInteract().type; F.doInteract(F.findInteract()); step(30); o.off=!F.riding&&F.me.pos.distanceTo(s.pos)<3; o.rot=F.pmesh.rotation.x;
      F.me.pos.set(F.env.pad.x+20,0,F.env.pad.z+20); F.me.pos.y=F.env.height(F.me.pos.x,F.me.pos.z); tap='KeyX'; step(600); o.came=s.pos.distanceTo(F.me.pos); return o; }""")
    assert res['near'] == 'mount' and res['riding'] and res['it'] == 'dismount' and res['off'] and res['rot'] == 0, res
    assert 17 < res['cruise'] < 26 and res['boost'] > 28 and res['fuel'] < .8 and res['moved'] > 40 and res['hop'] > 1.8 and res['stop'] < 1.5, res
    assert 'km/h' in res['hud'] and res['came'] < 9, res

    # On touch the call button appears only when it is useful.
    res = page.evaluate("""()=>{ game.touch.activate(); game.touch.setMode('foot'); const s=F.skimmer, b=game.touch.callButton, see=()=>{F.interact=F.findInteract(); F.updateHud(); return !b.hidden}; F.me.pos.set(s.pos.x+1.5,s.pos.y,s.pos.z); const near=see();
      const p=F.glass.list[0]; F.me.pos.set(p.x,F.env.height(p.x,p.z),p.z); const far=see(); game.touch.active=false; game.input.touchActive=false; document.body.classList.remove('is-touch'); game.touch.refreshVisible(); return [near,far]; }""")
    assert res == [False, True], res

    # Every world has a rideable course and starglass, all on clear, dry ground.
    worlds = []
    for s in range(3):
        for i in range(3):
            res = page.evaluate("""([s,i])=>{ P.runs={}; land(game.U.systems[(game.U.startSystem+s*7)%game.U.systems.length].id,i); const e=F.env, R=F.run;
              const pts=[...(R?.gates.map(g=>g.position)||[]),...F.glass.list]; const wet=pts.filter(p=>!e.surface.mainland(p.x,p.z)).length;
              const slow=R?drive(false,120):null, L=R?R.length:0; const m1=P.runs?.[R?.key]?.medal||0; const quick=R?drive(true,120):null; const m2=P.runs?.[R?.key]?.medal||0;
              return {biome:e.biome.id,gates:R?.gates.length||0,len:Math.round(L),glass:F.glass.list.length,wet,slow:slow?.t,quick:quick?.t,m1,m2,gold:L/26+1.5}; }""", [s, i])
            worlds.append(res)
    assert all(w['wet'] == 0 and w['glass'] >= 12 for w in worlds)
    # Gold is there for the taking with boost, and silver without it.
    assert all(w['m1'] >= 2 and w['m2'] == 3 for w in worlds if w['gates']), worlds
    assert sum(w['gates'] >= 5 for w in worlds) >= 8

    # Medals pay once; sweeping up the starglass pays, and stays swept until it regrows.
    res = page.evaluate("""()=>{ land(game.U.startSystem,0); P.cargo={}; P.runs={}; P.orders.list=[]; const c0=P.credits; const a=drive(true,120); const c1=P.credits, m=P.runs[F.run.key]?.medal; P.runs[F.run.key].medal=3; drive(true,120); const c2=P.credits;
      on(); for(const o of F.glass.list){ F.me.pos.set(o.x,F.env.height(o.x,o.z)+.6,o.z); F.run.prev.copy(F.me.pos); step(1);} const got=F.glass.list.every(o=>o.got), c3=P.credits; F.doInteract({type:'dismount'});
      land(game.U.startSystem,0); const kept=F.glass.list.every(o=>o.got); P.time+=7200; land(game.U.startSystem,0); return {m,paid:c1>c0,again:c2-c1,got,glass:c3>c2,kept,back:F.glass.list.every(o=>!o.got),xtal:P.cargo.crystal||0}; }""")
    assert res['m'] >= 1 and res['paid'] and res['again'] == 0 and res['got'] and res['glass'] and res['kept'] and res['back'] and res['xtal'] == 2, res

    # Ramming hurts hostiles, calm animals run instead, and dying or walls never leave you stuck.
    res = page.evaluate("""()=>{ on(); const s=F.skimmer, me=F.me.pos, mk=team=>F.addActor({kind:'creature',seed:5,plan:'beast',level:1,team,aggro:0,name:'X',temper:team==='n'?'grazer':'predator',pos:me.clone().add({x:0,y:0,z:-9})});
      const h=mk('h'), hp=h.hp; F.yaw=0; s.v.set(0,0,-24); keys.add('KeyW'); for(let i=0;i<40;i++){ h.pos.x=me.x; step(1);} const hurt=!h.alive||h.hp<hp; h.alive=false; const n=mk('n'), nh=n.hp; s.v.set(0,0,-24); step(20); const ran=n.fleeT>0&&n.hp===nh; n.alive=false;
      const b=F.env.boxes.find(b=>b.ship)||F.env.boxes[0]; const cx=(b.minX+b.maxX)/2; me.set(cx,F.env.height(cx,b.maxZ+20)+.6,b.maxZ+20); F.yaw=0; s.v.set(0,0,-38); keys.add('ShiftLeft'); step(60); const through=me.z<b.minZ; keys.clear();
      F.die(); const off=!F.riding; return {hurt,ran,through,off}; }""")
    assert res == {'hurt': True, 'ran': True, 'through': False, 'off': True}, res

    if out:
        page.add_style_tag(content="#toasts{display:none!important}")
        for n, (s, i, k) in enumerate([(0, 0, 'park'), (0, 0, 'ride'), (0, 1, 'run'), (1, 0, 'boost'), (2, 1, 'glass'), (1, 1, 'ride')]):
            page.evaluate("""([s,i,k])=>{ land(game.U.systems[(game.U.startSystem+s*7)%game.U.systems.length].id,i); const S=F.skimmer; F.pitch=-.16;
              if(k==='park'){ F.me.pos.set(S.pos.x+2.4,S.pos.y,S.pos.z+3.4); F.yaw=.7; return; }
              on(); const aim=(p,d)=>{ F.me.pos.set(p.x+d,F.env.height(p.x+d,p.z+d)+.6,p.z+d); F.yaw=Math.atan2(d,d); F.run&&F.run.prev.copy(F.me.pos); S.yaw=F.yaw; };
              if(k==='run'&&F.run) { const a=F.run.gates[0].position,b=F.run.gates[1].position,d=b.clone().sub(a).setY(0).setLength(24); F.me.pos.set(a.x-d.x,F.env.height(a.x-d.x,a.z-d.z)+.6,a.z-d.z); F.yaw=Math.atan2(-d.x,-d.z); F.run.prev.copy(F.me.pos);} 
              if(k==='glass') aim(F.glass.list[0],14);
              keys.add('KeyW'); if(k==='boost') keys.add('ShiftLeft'); S.v.set(-Math.sin(F.yaw)*20,0,-Math.cos(F.yaw)*20); step(k==='ride'?70:12); if(k==='ride') {F.yaw+=.7; step(10);} game.loopFrozen=true; F.updateCamera(0); F.update=()=>{}; }""", [s, i, k])
            page.wait_for_timeout(1500)
            page.screenshot(path=f"{out}/{n}-{k}.jpg", type="jpeg", quality=88)
            page.evaluate("()=>{keys.clear(); delete F.update;}")
    assert not errors, errors
    print('PASS mount, drive, boost, hop, call, courses on every world, medals, starglass, ramming, walls, death')
    browser.close()
