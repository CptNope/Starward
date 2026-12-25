"""Titans: walking, studying, climbing, a whole fight with real shots, sleep and waking. Serve dist on 8766. TITAN_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("TITAN_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .5)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(240000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:%s,flight:'classic',footView:0}))" % ((2, 'true') if out else (0, 'false')))
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{game.ui.close(); game.newGame('ANGLE','Captain',0); clearTimeout(game.welcome); window.P=game.player; requestAnimationFrame=()=>0;
      // Starting weapons vary; a fixed blaster keeps the fight repeatable.
      Object.assign(P.pequip.pweapon1,{base:'Ion Blaster',affixes:[],specials:[]}); Object.assign(P.pequip.pweapon1.weapon,{dtype:'ion',dmg:12,rate:5,speed:120,spread:.015,count:1,mag:20,reload:1.6,range:70,aoe:0,gravity:0,homing:0,chain:0,pierce:0});
      window.calm=m=>{ m.nextHappening=1e9; m.happening=null; for(const a of m.actors) {a.alive=false; a.mesh.visible=false;} m.actors=[]; };
      window.land=(sys,i)=>{ while(game.modes.length>1) game.popFoot(game.mode); game.ui.close(); if(game.mode.sysId!==sys) game.startSpace(sys,{type:'warp'}); const s=game.mode; game.land(s,s.planets[i].data); window.F=game.mode; F.endIntro?.(); calm(F); window.T=F.titan; };
      window.keys=new Set(); window.tap=null; window.fire=false; const I=game.input, d0=I.down.bind(I), p0=I.pressed.bind(I), m0=I.mouse.bind(I); I.down=k=>keys.has(k)||d0(k); I.pressed=k=>k===tap||p0(k); I.mouse=b=>b===0&&fire||m0(b); I.lastDevice='kbm';
      window.step=n=>{for(let i=0;i<n;i++){F.update(1/60); tap=null;}};
      window.put=(x,z)=>{ F.me.pos.set(x,F.env.height(x,z),z); F.me.velY=0; F.me.onGround=true; };
      window.stand=(d,a=.4)=>put(T.pos.x+Math.sin(T.yaw+a)*d,T.pos.z+Math.cos(T.yaw+a)*d);
      window.face=p=>{ for(let i=0;i<3;i++){ const c=F.camera.position, dx=p.x-c.x, dz=p.z-c.z; F.yaw=Math.atan2(-dx,-dz); F.pitch=Math.max(-1.2,Math.min(1,Math.atan2(p.y-c.y,Math.hypot(dx,dz)))); F.updateCamera(0); } };
      window.draw=()=>game.renderFrame(F.scene,F.camera);
      window.bad=()=>{ let n=0; T.root.traverse(o=>{ for(const v of [o.position,o.scale,o.quaternion]) if(!Number.isFinite(v.x+v.y+v.z)) n++; }); return n; };
      land(game.U.startSystem,0);}""")

    def shot(name):
        if out:
            page.evaluate("draw()")
            page.screenshot(path=f"{out}/{name}.png")

    # It walks its loop for eight minutes: feet on the ground, clear of the pad, towns and camp, no slipping.
    res = page.evaluate("""()=>{ put(F.env.pad.x+20,F.env.pad.z); const a=T.pos.clone(); let far=0, bad_=0, near=1e9, air=0, slip=0; const last=T.legs.map(L=>L.foot.clone());
      for(let i=0;i<9600;i++){ F.time+=.05; F.titanStep(.05); far=Math.max(far,T.pos.distanceTo(a)); if(i%60===0) bad_+=bad(); for(const c of T.clear) near=Math.min(near,Math.hypot(T.pos.x-c.x,T.pos.z-c.z)-c.r);
        T.legs.forEach((L,k)=>{ if(!L.swinging){ air=Math.max(air,Math.abs(L.foot.y-F.env.height(L.foot.x,L.foot.z))); if(last[k].still) slip=Math.max(slip,Math.hypot(L.foot.x-last[k].x,L.foot.z-last[k].z)); } last[k].copy(L.foot); last[k].still=!L.swinging; }); }
      return {far,bad:bad_,near,air,slip,state:T.state}; }""")
    assert res['far'] > 80 and res['bad'] == 0 and res['near'] > -1 and res['air'] < .2 and res['slip'] < .5 and res['state'] == 'walk', res

    # Studying pays once. Climbing works, the amber pays, and you come down on the ground.
    res = page.evaluate("""()=>{ const o={}, cr=P.credits; stand(34); step(160); o.seen=P.credits>cr&&!!P.titans[T.spec.key].seen; const c2=P.credits; step(200); o.once=P.credits===c2; o.codex=P.codex.titans?.length;
      put(T.pos.x,T.pos.z); const it=F.findInteract(); o.label=it?.label; F.doInteract(it); step(130); o.up=F.me.pos.y-F.env.height(F.me.pos.x,F.me.pos.z); fire=true; keys.add('KeyW'); const mag=F.ps.weapons[0]._mag; step(60); o.held=F.ps.weapons[0]._mag===mag&&!!F.perch; fire=false; keys.clear(); return o; }""")
    assert res['seen'] and res['once'] and res['codex'] == 1 and res['label'].startswith('Climb ') and res['up'] > 14 and res['held'], res
    page.evaluate("()=>{ F.yaw=T.yaw+Math.PI+.5; F.pitch=-.1; F.updateCamera(0); }"); shot('perch')
    res = page.evaluate("""()=>{ const o={}, c=P.credits; tap='KeyE'; step(1); o.amber=P.credits>c; o.next=F.findInteract().label; tap='KeyE'; step(2); o.down=!F.perch&&Math.abs(F.me.pos.y-F.env.height(F.me.pos.x,F.me.pos.z))<.3;
      F.doInteract({type:'titan'}); step(120); o.empty=F.findInteract().label==='Climb down'; F.doInteract({type:'titan'}); step(2); return o; }""")
    assert res['amber'] and res['next'] == 'Climb down' and res['down'] and res['empty'], res

    # Fight it with the starting weapon, through the real trigger. `dodge` steps out of rings and jumps waves.
    page.evaluate("""()=>{ window.battle=(dodge,limit=400)=>{ let t=0, hurt=0, lost=0, kneels=0, was=T.state, mags=0; F.me.hp=F.ps.hpMax; const start=F.time, reach=Math.min(34,F.ps.weapons[F.wIdx].weapon.range*.8); stand(reach,.15); step(2); if(!dodge) T.legs[0].part.hit(1,'kinetic');
        while(F.time-start<limit && F.me.alive && T.state!=='sleep'){ const aim=F.titan.parts.filter(p=>p.weak&&p.alive).sort((a,b)=>a.pos.distanceTo(F.me.pos)-b.pos.distanceTo(F.me.pos))[0]; keys.clear(); fire=false;
          if(aim&&dodge){ face(aim.pos); fire=true; if(T.pos.distanceTo(F.me.pos)>reach+4) keys.add('KeyW'); }
          if(T.state==='kneel'&&T.pos.distanceTo(F.me.pos)<Math.min(26,reach*.8)) keys.add('KeyS');
          if(dodge){ const danger=[T.strike&&{p:T.strike.at,r:7.5},...T.rocks.map(r=>({p:r.to,r:6.5}))].filter(Boolean).find(d=>Math.hypot(d.p.x-F.me.pos.x,d.p.z-F.me.pos.z)<d.r); if(danger){ keys.clear(); const now=Math.hypot(F.me.pos.x-(F._px??0),F.me.pos.z-(F._pz??0)); if(F._run&&now<.05) F._stuck=(F._stuck||0)+1; if(F._stuck>4){ F._side=F._side==='KeyA'?'KeyD':'KeyA'; F._stuck=0; F._turns=(F._turns||0)+1; } keys.add(F._side||'KeyD'); keys.add('ShiftLeft'); fire=false; F._run=true; F._px=F.me.pos.x; F._pz=F.me.pos.z; } else F._run=false; if(T.rings.some(r=>{const d=Math.hypot(F.me.pos.x-r.mesh.position.x,F.me.pos.z-r.mesh.position.z)-r.r; return d>0&&d<4;})) tap='Space'; }
          const h=F.me.hp+F.me.shield; F.update(1/60); tap=null; lost+=Math.max(0,h-F.me.hp-F.me.shield); if(T.state==='kneel'&&was!=='kneel') kneels++; was=T.state; }
        fire=false; keys.clear(); return {secs:Math.round(F.time-start),alive:F.me.alive,state:T.state,lost:Math.round(lost),of:Math.round(F.ps.hpMax+F.ps.pShieldMax),kneels,turns:F._turns||0,at:[F.me.pos.x|0,F.me.pos.z|0],bad:bad()}; }; }""")
    res = page.evaluate("()=>{ const c=P.credits, n=P.inventory.length; const o=battle(true); o.paid=P.credits-c; o.loot=P.inventory.length>n; o.codex=P.codex.titansdown?.length; return o; }")
    print('careful', res)
    assert res['alive'] and res['state'] == 'sleep' and 14 < res['secs'] < 380 and res['paid'] > 900 and res['loot'] and res['codex'] == 1 and res['bad'] == 0, res
    page.evaluate("()=>{ step(200); stand(48,.9); step(2); face(T.pos.clone().setY(T.pos.y+6)); }"); shot('asleep')

    # Asleep it stays asleep across landings, then walks again.
    res = page.evaluate("""()=>{ const s=game.U.startSystem, o={}; land(s,0); o.asleep=T.state==='sleep'&&!T.parts.some(p=>p.alive); step(60); o.quiet=T.state==='sleep'; P.time+=7200; land(s,0); o.awake=T.state==='walk'; stand(5); step(1); o.amber=T.amber.visible; return o; }""")
    assert all(res.values()), res

    # Nothing else turns up mid-fight.
    res = page.evaluate("()=>{ F.me.hp=F.ps.hpMax; stand(34); F.nextHappening=.01; T.legs[0].part.hit(1,'kinetic'); step(60); const o={held:!F.happening&&F.nextHappening>20}; F.nextHappening=1e9; return o; }")
    assert res['held'], res

    # Standing still through it hurts. Running away ends it. Leaving mid-fight is clean.
    res = page.evaluate("()=>{ P.hp=1; const o=battle(false,45); return {...o,ui:!document.querySelector('#titanbar').hidden||!F.me.alive}; }")
    print('standing still', res)
    assert res['lost'] > 60 and res['ui'], res
    res = page.evaluate("""()=>{ const s=game.U.startSystem, o={}; land(s,0); F.me.hp=F.ps.hpMax; stand(36); T.legs[0].part.hit(1,'kinetic'); o.angry=T.state==='fight'; step(30); F.me.pos.x=T.pos.x>0?-300:300; F.me.pos.z=T.pos.z>0?-300:300; put(F.me.pos.x,F.me.pos.z); step(560); o.calm=T.state==='walk'&&T.core.hp===T.core.max&&!T.rocks.length&&!T.rings.length; o.bar=document.querySelector('#titanbar').hidden;
      stand(30); T.legs[0].part.hit(1,'kinetic'); F.me.hp=F.ps.hpMax; step(260); land(s,0); o.left=document.querySelector('#titanbar').hidden&&T.state==='walk'; return o; }""")
    assert all(res.values()), res

    # On the horizon it still draws, whatever the draw distance.
    res = page.evaluate("""()=>{ put(T.pos.x>0?-280:280,T.pos.z>0?-280:280); step(2); const c=F.camera, d=T.root.position.distanceTo(c.position); return {far:Math.round(T.pos.distanceTo(c.position)),near:d<c.far, scaled:T.root.scale.x<=1}; }""")
    assert res['near'] and res['scaled'] and res['far'] > 250, res

    # Several worlds: each kind builds, walks and falls.
    kinds = {}
    for s in range(12):
        for i in range(page.evaluate("s=>{ const g=game; while(g.modes.length>1) g.popFoot(g.mode); g.startSpace(s,{type:'warp'}); return g.mode.planets.length; }", s)):
            if len(kinds) == 3: break
            r = page.evaluate("""([s,i])=>{ land(s,i); if(!T) return null; stand(40,.7); step(120); const o={kind:T.spec.kind,bad:bad(),tall:T.H}; for(const L of T.legs) L.part.hit(1e6,'kinetic'); step(150); o.kneel=T.state==='kneel'&&T.heartPart.alive; o.reach=T.heartPart.pos.y-F.env.height(T.heartPart.pos.x,T.heartPart.pos.z); T.heartPart.hit(1e7,'kinetic'); step(200); o.bad+=bad(); o.down=T.state==='sleep'; return o; }""", [s, i])
            if r:
                assert r['bad'] == 0 and r['kneel'] and r['down'] and -1 < r['reach'] < 14, r
                kinds[r['kind']] = r
    assert len(kinds) == 3, kinds
    assert not errors, errors[:3]
    print("PASS titans", {k: round(v['tall'], 1) for k, v in kinds.items()})
    browser.close()
