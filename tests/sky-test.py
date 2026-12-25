"""Sky isles: up the lift, every hop flown with real controls, falls, puffs, rings, the serpent, stormcrows and the crown. Serve dist on 8766."""
import json
import os
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = None

SETUP = """()=>{game.ui.close(); game.newGame('ANGLE','Captain',0); clearTimeout(game.welcome); window.P=game.player; requestAnimationFrame=()=>0;
  // Starting weapons vary; a fixed blaster keeps the fight repeatable.
  Object.assign(P.pequip.pweapon1,{base:'Ion Blaster',affixes:[],specials:[]}); Object.assign(P.pequip.pweapon1.weapon,{dtype:'ion',dmg:12,rate:5,speed:120,spread:.015,count:1,mag:20,reload:1.6,range:70,aoe:0,gravity:0,homing:0,chain:0,pierce:0});
  window.keys=new Set(); window.tap=null; window.fire=false; const I=game.input, d0=I.down.bind(I), p0=I.pressed.bind(I), m0=I.mouse.bind(I); I.down=k=>keys.has(k)||d0(k); I.pressed=k=>k===tap||p0(k); I.mouse=b=>b===0&&fire||m0(b); I.lastDevice='kbm';
  window.find=b=>{ for(let s=0;s<80;s++){ if(game.mode.sysId!==s) game.startSpace(s,{type:'warp'}); const i=game.mode.planets.findIndex(q=>(q.data.biome?.id||q.data.biome)===b); if(i>=0) return [s,i]; } };
  window.land=([s,i])=>{ while(game.modes.length>1) game.popFoot(game.mode); game.ui.close(); if(game.mode.sysId!==s) game.startSpace(s,{type:'warp'}); game.land(game.mode,game.mode.planets[i].data); window.G=game.mode; G.endIntro?.(); G.nextHappening=1e9; for(const a of G.actors){a.alive=false;a.mesh.visible=false} G.actors=[]; window.H=G.env.pois.find(o=>o.kind==='lift'); };
  window.dive=()=>{ G.me.pos.copy(H.pos); const it=G.findInteract(); G.doInteract(it); window.F=game.mode; window.E=F.env; return it.label; };
  window.step=n=>{for(let i=0;i<n&&game.mode===F;i++){F.update(1/60); tap=null;}};
  window.put=(x,y,z)=>{F.me.pos.set(x,y,z); F.skyV.set(0,0,0);};
  window.face=p=>{ for(let i=0;i<3;i++){ const c=F.camera.position, dx=p.x-c.x, dz=p.z-c.z; F.yaw=Math.atan2(-dx,-dz); F.pitch=Math.max(-1.2,Math.min(1,Math.atan2(p.y-c.y,Math.hypot(dx,dz)))); F.updateCamera(0); } };
  window.bad=()=>{ let n=0; F.scene.traverse(o=>{ if(!Number.isFinite(o.position.x+o.position.y+o.position.z+o.quaternion.x+o.scale.x)) n++; const a=o.geometry?.attributes.position?.array; if(a) for(let i=0;i<a.length;i+=7) if(!Number.isFinite(a[i])) {n++;break;} }); return n; };
  window.print=()=>JSON.stringify([E.plan.isles.map(o=>[o.x,o.y]),E.crates.map(c=>[c.pos.x,c.pos.z]),E.deposits.map(d=>[d.pos.x,d.commodity]),E.living.flocks.map(s=>[s.R,s.w]),E.living.puffs.map(p=>p.base.x),E.living.hawks.map(h=>h.R)]);
  window.aim=(x,z)=>{ F.yaw=Math.atan2(F.me.pos.x-x,F.me.pos.z-z); };
  window.on=()=>F.me.onGround?E.plan.under(F.me.pos.x,F.me.pos.z,F.me.pos.y+.2)?.i:-1;
  // Fly one hop the way a player would: walk into the wind, jump, rise, point at the isle and go.
  window.hop=w=>{ const B=E.plan.isles[w.b]; let n=0; F.pitch=0; while(Math.hypot(w.x-F.me.pos.x,w.z-F.me.pos.z)>1&&n++<900){ aim(w.x,w.z); keys.add('KeyW'); step(1); } keys.clear(); tap='Space'; step(1); n=0; while(F.me.pos.y<w.top-1.6&&n++<900) step(1); const rose=F.me.pos.y-w.y; n=0; keys.add('KeyW'); while(!F.me.onGround&&n++<1500){ aim(B.x,B.z); const d=Math.hypot(B.x-F.me.pos.x,B.z-F.me.pos.z), over=F.me.pos.y-B.y; F.pitch=d<B.r&&over>2?-.6:0; if(d<4&&over>3){ keys.clear(); keys.add('KeyS'); } step(1); } keys.clear(); step(5); return {to:w.b,at:on(),rose:rose>8,falls:F.falls||0}; };
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    errors = []

    def open_page(quality):
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=.5)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:300]) if m.type == "error" and "NaN" in m.text else None)
        page.set_default_timeout(240000)
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:false,flight:'classic',footView:0}))" % quality)
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate(SETUP)
        return page

    page = open_page(0)
    # Up the lift, alone, onto solid ground. Walking off the edge drops you, and the clouds set you back.
    res = page.evaluate("""()=>{ window.at=find('desert'); land(at); const o={label:dive()}; o.kind=F.kind; o.party=F.party.length; F.ps.hpMax=F.me.hp=1e7; step(30); o.on=on(); o.hint=document.querySelector('#hint').textContent.includes('glider'); const s=E.plan.heading+2.2; F.yaw=Math.atan2(-Math.cos(s),-Math.sin(s)); keys.add('KeyW'); let n=0; const hp=F.me.hp; while(!F.falls&&n++<1500){ step(1); if(F.gliding) F.gliding=false; } keys.clear(); o.fell=F.falls===1; step(10); o.back=on(); o.hurt=F.me.hp<hp; o.bad=bad(); return o; }""")
    assert res['label'] == 'Ride the updraft' and res['kind'] == 'sky' and not res['party'] and res['on'] == 0 and res['hint'] and res['fell'] and res['back'] == 0 and res['hurt'] and not res['bad'], res

    # Every hop to the crown, by hand, on three worlds. Stormcrows are parked for this part.
    for biome in ['desert', 'volcanic', 'jungle']:
        res = page.evaluate("""b=>{ P.hp=1; land(find(b)); dive(); F.ps.hpMax=F.me.hp=1e7; for(const h of E.living.hawks){h.home.y+=400;h.pos.y+=400;} step(5); const o=[], c=P.credits; for(let i=0;i+1<E.plan.main.length;i++){ const w=E.plan.winds.find(w=>w.a===E.plan.main[i].i&&w.b===E.plan.main[i+1].i); o.push(hop(w)); } return {hops:o,crown:E.plan.crown.i,bad:bad(),rings:E.log.rings.length,paid:P.credits-c}; }""", biome)
        assert not res['bad'] and all(h['at'] == h['to'] and h['rose'] for h in res['hops']) and res['hops'][-1]['at'] == res['crown'] and res['hops'][-1]['falls'] == 0 and res['rings'] == 14 and res['paid'] > 400, (biome, res)
        print(biome, len(res['hops']), 'hops, rings passed', res['rings'])

    # Side isles too, then the glider's handling: diving is faster and steeper, floating is slower.
    res = page.evaluate("""()=>{ const o={side:[]}; for(const w of E.plan.winds.filter(w=>E.plan.isles[w.b].kind==='side')){ const A=E.plan.isles[w.a]; put(A.x,E.plan.surface(A,A.x,A.z),A.z); F.me.onGround=true; F.gliding=false; F.falls=0; step(2); o.side.push(hop(w)); }
      const run=p=>{ put(0,300,0); F.me.onGround=false; F.gliding=true; F.me.velY=0; F.yaw=0; F.pitch=p; step(150); const y=F.me.pos.y, z=F.me.pos.z; step(60); return [Math.abs(F.me.pos.z-z),y-F.me.pos.y]; }; o.flat=run(0); o.dive=run(-.7); o.float=run(.7); return o; }""")
    assert all(h['at'] == h['to'] for h in res['side']) and res['dive'][0] > res['flat'][0] > res['float'][0] and res['dive'][1] > res['flat'][1] > res['float'][1] > 0, res

    # Random flying never ends inside rock or below the clouds.
    res = page.evaluate("""()=>{ const o={rock:0,low:0,stuck:0}, ks=['KeyW','KeyA','KeyS','KeyD','ShiftLeft']; const A=E.plan.isles[2]; put(A.x,A.y+3,A.z); for(let i=0;i<9000;i++){ if(i%45===0){ keys.clear(); for(const k of ks) if(Math.random()<.5) keys.add(k); if(Math.random()<.6) tap='Space'; F.yaw+=Math.random()*3-1.5; F.pitch=Math.random()*1.6-.8; } step(1); const p=F.me.pos; if(E.plan.rock({x:p.x,y:p.y+1.2,z:p.z})) o.rock++; if(p.y<-43) o.low++; } keys.clear(); o.bad=bad(); return o; }""")
    assert res['rock'] < 25 and not res['low'] and not res['bad'], res

    # Puffs bounce you, rings pay once, and the serpent carries you right round.
    res = page.evaluate("""()=>{ const o={}, p=E.living.puffs[0]; put(p.pos.x,p.pos.y+3,p.pos.z); F.me.onGround=false; F.gliding=false; F.me.velY=-6; let top=-99; for(let i=0;i<60;i++){ step(1); top=Math.max(top,F.me.velY); } o.bounce=top>12;
      E.rings.forEach(r=>{ put(r.x,r.y-1,r.z); F.me.onGround=false; F.gliding=true; step(1); }); o.rings=E.log.rings.length===E.rings.length; put(E.rings[0].x,E.rings[0].y-1,E.rings[0].z); F.me.onGround=false; step(2); o.once=E.log.rings.length===E.rings.length;
      const W=E.living.serpent; F.me.pos.copy(W.segs[5].position); F.me.onGround=false; step(1); const it=F.findInteract(); o.label=it.label; F.doInteract(it); const a=W.a; let off=0; for(let i=0;i<60*60;i++){ step(1); if(i>60) off=Math.max(off,F.me.pos.distanceTo(W.segs[3].position)); } o.round=W.a-a>4; o.off=off<3; F.doInteract(F.findInteract()); step(5); o.free=!F.ray&&F.gliding; return o; }""")
    assert all(res[k] for k in ('bounce', 'rings', 'once', 'round', 'off', 'free')) and res['label'].startswith('Hold on'), res

    # Stormcrows, fought from the crown with a starting weapon. Then the skystone, once.
    res = page.evaluate("""()=>{ P.hp=1; land(at); dive(); F.refreshStats(); F.me.hp=F.ps.hpMax; const K=E.plan.crown, hs=E.living.hawks, st=new Set(), alive=()=>hs.filter(h=>h.alive); put(K.x+3,E.height(K.x+3,K.z),K.z); F.me.onGround=true; const t=F.time; let low=1;
      while(alive().length&&F.me.alive&&F.time-t<240){ const h=alive().sort((a,b)=>a.pos.distanceTo(F.me.pos)-b.pos.distanceTo(F.me.pos))[0]; face(h.pos); fire=true; keys.clear(); if(h.state==='wind'||h.state==='dash'){ keys.add(Math.floor(F.time/4)%2?'KeyD':'KeyA'); keys.add('ShiftLeft'); } if(Math.hypot(F.me.pos.x-K.x,F.me.pos.z-K.z)>9){ keys.clear(); put(K.x+3,E.height(K.x+3,K.z),K.z); F.me.onGround=true; } step(1); for(const x of hs) st.add(x.state); low=Math.min(low,(F.me.hp+F.me.shield)/(F.ps.hpMax+F.ps.pShieldMax)); }
      fire=false; keys.clear(); const o={states:[...st],secs:Math.round(F.time-t),left:alive().length,alive:F.me.alive,low:+low.toFixed(2)}; const c=P.credits,n=P.inventory.length; put(K.x+1.5,E.height(K.x+1.5,K.z),K.z); F.me.onGround=true; step(2); const it=F.findInteract(); o.label=it.label; F.doInteract(it); o.paid=P.credits-c; o.item=P.inventory.length>n; step(2); const h=F.findInteract(); o.home=h.act; F.doInteract(h); step(2); o.at=on(); return o; }""")
    print('stormcrows', json.dumps(res))
    assert res['alive'] and not res['left'] and {'stalk', 'wind', 'dash'} <= set(res['states']) and res['label'] == 'Take the skystone' and res['paid'] > 250 and res['item'] and res['home'] == 'home' and res['at'] == 0, res

    # Meet everything, leave, come back, wait two hours.
    res = page.evaluate("""()=>{ const o={}; F.ps.hpMax=F.me.hp=1e7; const L=E.living; for(const g of [()=>L.flocks[0].c,()=>L.drifters[0].pos,()=>L.puffs[0].pos,()=>L.serpent.pos]) for(let i=0;i<50;i++){ const s=g(); put(s.x+3,s.y,s.z); F.me.onGround=false; step(1); } if(!P.codex.skylife.includes(E.cast.hawk.name)) o.hawkUnseen=1; o.met=E.life.filter(n=>P.codex.skylife.includes(n)).length; const was=print();
      const x=F.exit.pos; put(x.x,x.y,x.z); F.me.onGround=true; step(1); const it=F.findInteract(); o.exit=it.label; F.doInteract(it); o.back=game.mode===G; dive(); o.kept=E.stone.taken; o.same=print()===was; while(game.modes.length>2) game.popFoot(game.mode); P.time+=7200; dive(); o.fresh=!E.stone.taken&&E.rings.every(r=>!r.got); return o; }""")
    assert res['met'] == 5 and res['exit'] == 'Drift back down' and res['back'] and res['kept'] and res['same'] and res['fresh'], res

    for biome in ['barren', 'crystal']:
        res = page.evaluate("b=>{ P.hp=1; const a=find(b); land(a); if(!H) return 'nolift'; dive(); step(90); return {bad:bad(),on:on()}; }", biome)
        assert res == {'bad': 0, 'on': 0}, (biome, res)
    prints = []
    for q in (0, 3):
        other = open_page(q)
        prints.append(other.evaluate("()=>{ land(find('desert')); dive(); return print(); }"))
        other.close()
    assert prints[0] == prints[1]
    assert not errors, errors[:3]
    print("PASS sky")
    browser.close()
