"""Reefs: diving in, swimming, air, life, pearls, hunters, rays and what's remembered. Serve dist on 8766. REEF_SHOTS=dir saves screenshots."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("REEF_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

SETUP = """()=>{game.ui.close(); game.newGame('ANGLE','Captain',0); clearTimeout(game.welcome); window.P=game.player; requestAnimationFrame=()=>0;
  // Starting weapons vary; a fixed blaster keeps the fight repeatable.
  Object.assign(P.pequip.pweapon1,{base:'Ion Blaster',affixes:[],specials:[]}); Object.assign(P.pequip.pweapon1.weapon,{dtype:'ion',dmg:12,rate:5,speed:120,spread:.015,count:1,mag:20,reload:1.6,range:70,aoe:0,gravity:0,homing:0,chain:0,pierce:0});
  window.keys=new Set(); window.tap=null; window.fire=false; const I=game.input, d0=I.down.bind(I), p0=I.pressed.bind(I), m0=I.mouse.bind(I); I.down=k=>keys.has(k)||d0(k); I.pressed=k=>k===tap||p0(k); I.mouse=b=>b===0&&fire||m0(b); I.lastDevice='kbm';
  window.find=b=>{ for(let s=0;s<80;s++){ if(game.mode.sysId!==s) game.startSpace(s,{type:'warp'}); const i=game.mode.planets.findIndex(q=>(q.data.biome?.id||q.data.biome)===b); if(i>=0) return [s,i]; } };
  window.land=([s,i])=>{ while(game.modes.length>1) game.popFoot(game.mode); game.ui.close(); if(game.mode.sysId!==s) game.startSpace(s,{type:'warp'}); game.land(game.mode,game.mode.planets[i].data); window.G=game.mode; G.endIntro?.(); G.nextHappening=1e9; for(const a of G.actors){a.alive=false;a.mesh.visible=false} G.actors=[]; window.H=G.env.pois.find(o=>o.kind==='hole'); };
  window.dive=()=>{ G.me.pos.copy(H.pos); const it=G.findInteract(); G.doInteract(it); window.F=game.mode; window.E=F.env; return it.label; };
  window.step=n=>{for(let i=0;i<n&&game.mode===F;i++){F.update(1/60); tap=null;}};
  window.put=(x,y,z)=>{F.me.pos.set(x,y,z); F.swimV.set(0,0,0);};
  window.face=p=>{ for(let i=0;i<3;i++){ const c=F.camera.position, dx=p.x-c.x, dz=p.z-c.z; F.yaw=Math.atan2(-dx,-dz); F.pitch=Math.max(-1.2,Math.min(1,Math.atan2(p.y-c.y,Math.hypot(dx,dz)))); F.updateCamera(0); } };
  window.bad=()=>{ let n=0; F.scene.traverse(o=>{ if(!Number.isFinite(o.position.x+o.position.y+o.position.z+o.quaternion.x+o.scale.x)) n++; const a=o.geometry?.attributes.position?.array; if(a) for(let i=0;i<a.length;i+=7) if(!Number.isFinite(a[i])) {n++;break;} }); return n; };
  window.print=()=>JSON.stringify([E.clams.map(c=>c.pos.toArray()),E.crates.map(c=>[c.pos.x,c.pos.z]),E.deposits.map(d=>[d.pos.x,d.commodity]),E.living.schools.map(s=>[s.home.x,s.n,s.w]),E.living.jelly.map(j=>j.base.x),E.living.hunters.map(h=>h.R)]);
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    errors = []

    def open_page(quality, bloom):
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .5)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:300]) if m.type == "error" and "NaN" in m.text else None)
        page.set_default_timeout(240000)
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:%s,flight:'classic',footView:0}))" % (quality, bloom))
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate(SETUP)
        return page

    page = open_page(2 if out else 0, 'true' if out else 'false')

    def shot(name):
        if out:
            page.evaluate("()=>{F.updateCamera(0);game.renderFrame(F.scene,F.camera)}")
            page.screenshot(path=f"{out}/{name}.png")

    # Down the hole. You go alone, and swimming works in every direction.
    res = page.evaluate("""()=>{ window.at=find('ocean'); land(at); const o={label:dive()}; o.kind=F.kind; o.party=F.party.length; step(20); const y0=F.me.pos.y; keys.add('KeyC'); step(60); o.sank=y0-F.me.pos.y; keys.clear(); keys.add('Space'); step(150); o.top=F.me.pos.y; keys.clear();
      const a=F.me.pos.clone(); F.pitch=-.5; keys.add('KeyW'); step(90); o.dived=F.me.pos.y<a.y-2&&Math.hypot(F.me.pos.x-a.x,F.me.pos.z-a.z)>3; keys.clear(); step(120); const b=F.me.pos.clone(); step(60); o.stops=b.distanceTo(F.me.pos)<.3; o.bad=bad(); o.hint=document.querySelector('#hint').textContent.includes('sink'); return o; }""")
    assert res['label'].startswith('Dive') and res['kind'] == 'reef' and not res['party'] and res['sank'] > 2 and abs(res['top'] + 1.55) < .1 and res['dived'] and res['stops'] and not res['bad'] and res['hint'], res

    # Two minutes of thrashing about never leaves the water or enters rock.
    res = page.evaluate("""()=>{ const o={out:0,rock:0,sand:0}, ks=['KeyW','KeyA','KeyS','KeyD','Space','KeyC','ShiftLeft']; F.ps.hpMax=F.me.hp=1e7; for(let i=0;i<7200;i++){ if(i%40===0){ keys.clear(); for(const k of ks) if(Math.random()<.45) keys.add(k); F.yaw+=Math.random()*3-1.5; F.pitch=Math.random()*2-1; } step(1); const p=F.me.pos; if(p.y>-1.5||Math.hypot(p.x,p.z)>89.2) o.out++; if(p.y<E.height(p.x,p.z)) o.sand++; if(E.plan.posts.some(q=>p.y<q.top&&Math.hypot(p.x-q.x,p.z-q.z)<q.r)) o.rock++; if(F.camera.position.y>-.3) o.out++; } keys.clear(); o.bad=bad(); return o; }""")
    assert not any(res.values()), res

    # Air runs down, warns you, hurts, and comes back at a vent.
    res = page.evaluate("""()=>{ const o={}, clear=()=>{for(const j of E.living.jelly) j.hit=1e9;}; clear(); F.refreshStats(); F.me.hp=F.ps.hpMax; const open=[[25,0],[0,25],[-25,0],[0,-25],[20,20]].find(([x,z])=>E.plan.vents.every(v=>Math.hypot(v.x-x,v.z-z)>7)&&E.plan.posts.every(v=>Math.hypot(v.x-x,v.z-z)>7)); const mid=()=>put(open[0],-6,open[1]); mid(); F.air=1; const t=F.time; let n=0; while(F.air>0&&n<9000){ mid(); step(1); n++; if(!o.warn&&F.air<.24) o.warn=document.body.textContent.includes('Air running low'); } o.secs=Math.round(F.time-t); const hp=F.me.hp; for(let i=0;i<60;i++){mid();step(1);} o.hurt=(hp-F.me.hp)/F.ps.hpMax;
      const v=E.plan.vents[2]; for(let i=0;i<150;i++){ put(v.x+1,E.height(v.x,v.z)+1.5,v.z); step(1);} o.air=F.air; const h2=F.me.hp; step(20); o.safe=F.me.hp>=h2; return o; }""")
    assert 78 <= res['secs'] <= 82 and res['warn'] and .05 < res['hurt'] < .1 and res['air'] > .9 and res['safe'], res

    # Every clam pays once and only when open.
    res = page.evaluate("""()=>{ const o={}, c0=P.credits; F.ps.hpMax=F.me.hp=1e7; let waits=0, took=0; for(const c of E.clams){ for(let i=0;i<520&&!c.taken;i++){ F.air=1; put(c.pos.x+1.4,c.pos.y+.6,c.pos.z); F.me.pos.y=c.pos.y+.6; step(1); const it=F.findInteract(); if(it?.act==='wait') waits++; if(it?.act==='clam'){ F.doInteract(it); took++; } else if(it&&it.act!=='wait') { o.other=it.label; break; } } } o.took=took; o.n=E.clams.length; o.waits=waits>20; o.paid=P.credits>c0+300; o.log=E.log.clams.length; return o; }""")
    assert res['took'] == res['n'] == res['log'] >= 6 and res['waits'] and res['paid'], res

    # A ray takes you round its ring, up for a breath, and lets you go.
    res = page.evaluate("""()=>{ const o={}, r=E.living.rays[1]; put(r.pos.x,r.pos.y,r.pos.z); step(1); const it=F.findInteract(); o.label=it.label; F.doInteract(it); F.air=.5; let top=-99, off=0; const a=r.a; for(let i=0;i<60*45;i++){ step(1); top=Math.max(top,F.me.pos.y); off=Math.max(off,F.me.pos.distanceTo(r.pos)); } o.round=r.a-a; o.top=top; o.off=off; o.air=F.air; F.doInteract(F.findInteract()); step(60); o.free=!F.ray&&r.pos.distanceTo(F.me.pos)>1; return o; }""")
    assert res['label'].startswith('Hold on') and res['round'] > 5.5 and res['top'] > -3.2 and res['off'] < 1.6 and res['free'], res

    # Hunters: a careful diver with a starting weapon wins; the pearl pays once and wakes the rest.
    res = page.evaluate("""()=>{ const o={}; F.refreshStats(); F.me.hp=F.ps.hpMax; F.me.shield=F.ps.pShieldMax; const L=E.living, hs=L.hunters, g=E.great.pos, v=E.plan.vents[0]; const alive=()=>hs.filter(h=>h.alive); put(v.x,E.height(v.x,v.z)+2,v.z); const t=F.time; let low=1; o.states=new Set();
      while(alive().length&&F.me.alive&&F.time-t<200){ const h=alive().sort((a,b)=>a.pos.distanceTo(F.me.pos)-b.pos.distanceTo(F.me.pos))[0]; face(h.pos); fire=true; keys.clear(); if(h.state==='wind'||h.state==='dash'){ keys.add('KeyD'); keys.add('ShiftLeft'); } else { const d=Math.hypot(v.x-F.me.pos.x,v.z-F.me.pos.z); if(d>3){ keys.add('KeyA'); } } step(1); for(const x of hs) o.states.add(x.state); low=Math.min(low,(F.me.hp+F.me.shield)/(F.ps.hpMax+F.ps.pShieldMax)); }
      fire=false; keys.clear(); o.states=[...o.states]; o.secs=Math.round(F.time-t); o.left=alive().length; o.alive=F.me.alive; o.low=+low.toFixed(2); return o; }""")
    print('hunters', json.dumps(res))
    assert res['alive'] and not res['left'] and res['secs'] < 200 and {'roam', 'stalk', 'wind', 'dash'} <= set(res['states']), res
    res = page.evaluate("""()=>{ const o={}, g=E.great.pos, c=P.credits, n=P.inventory.length; F.air=1; put(g.x+1.5,g.y-1,g.z); step(2); const it=F.findInteract(); o.label=it.label; F.doInteract(it); o.paid=P.credits-c; o.item=P.inventory.length>n; o.once=F.findInteract()?.act!=='great'; o.codex=P.codex.pearls.length; return o; }""")
    assert res['label'] == 'Take the great pearl' and res['paid'] > 250 and res['item'] and res['once'] and res['codex'] == 1, res

    # Meet everything that lives here.
    res = page.evaluate("""()=>{ F.ps.hpMax=F.me.hp=1e7; const L=E.living, c=P.credits; for(const s of [...L.schools.map(s=>s.c),...L.rays.map(r=>r.pos),L.giant.pos,L.jelly[0].pos]) for(let i=0;i<40;i++){ F.air=1; put(s.x+2,Math.min(-2,s.y),s.z); step(1); } const names=E.life.map(s=>s.name); return {left:names.filter(n=>!P.codex.reef.includes(n)),bonus:P.credits>c+300}; }""")
    assert not res['left'] and res['bonus'], res

    # What you took stays taken for two hours of play, and the surface is as you left it.
    res = page.evaluate("""()=>{ const o={}, was=print(); put(0,-2,0); step(1); const it=F.findInteract(); o.exit=it.label==='Climb out'; F.doInteract(it); o.back=game.mode===G; o.bar=document.querySelector('#airbar').hidden; dive(); o.pearl=E.great.taken; o.clams=E.clams.every(c=>c.taken); while(game.modes.length>2) game.popFoot(game.mode); P.time+=7200; dive(); o.fresh=!E.great.taken&&E.clams.every(c=>!c.taken); o.same=JSON.parse(was)[0][0][0]===E.clams[0].pos.x; return o; }""")
    assert all(res.values()), res

    # Drowning puts you through the ordinary death screen.
    res = page.evaluate("""()=>{ F.refreshStats(); F.me.hp=2; F.me.shield=0; F.air=0; const p=E.plan; put(30,-6,8); for(let i=0;i<400&&F.me.alive;i++){ if(!p.vents.some(v=>Math.hypot(v.x-F.me.pos.x,v.z-F.me.pos.z)<4)) F.air=Math.min(F.air,.0001); step(1);} const dead=!F.me.alive; step(200); return {dead,bad:bad()}; }""")
    assert res['dead'] and not res['bad'], res

    # Under ice only the hole and the vents are open. Every kind of sea builds.
    for biome in ['ice', 'jungle', 'toxic', 'desert', 'crystal']:
        res = page.evaluate("""b=>{ game.ui.close(); P.hp=1; const a=find(b); if(!a) return 'none'; land(a); if(!H) return 'nohole'; dive(); F.ps.hpMax=F.me.hp=1e7; const o={}; step(60); o.bad=bad(); const s=[[30,0],[0,30],[-30,0],[0,-30]].find(([x,z])=>E.plan.vents.every(v=>Math.hypot(v.x-x,v.z-z)>6)); F.air=.5; put(s[0],-1.55,s[1]); step(40); o.breath=F.air>.5; o.iced=!!E.iced; return o; }""", biome)
        assert res not in ('none', 'nohole') and res['bad'] == 0 and res['breath'] == (not res['iced']) and res['iced'] == (biome == 'ice'), (biome, res)
    # The same reef on every graphics preset.
    prints = []
    for q in (0, 3):
        other = open_page(q, 'false')
        prints.append(other.evaluate("()=>{ land(find('ocean')); dive(); return print(); }"))
        other.close()
    assert prints[0] == prints[1]

    if out:
        page.evaluate("()=>{ P.hp=1; land(at); dive(); step(200); }")
    assert not errors, errors[:3]
    print("PASS reef")
    browser.close()
