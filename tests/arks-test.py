"""Arks: finding one, flying the whole run with the real stick and throttle in several hulls, clamps, the fire, both ways out, saves and presets. Serve dist on 8766."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
SETUP = r"""()=>{game.ui.close(); game.newGame('ARKS','Captain',0); clearTimeout(game.welcome); window.P=game.player; requestAnimationFrame=()=>0; P.level=4;
  const I=game.input, d0=I.down.bind(I), p0=I.pressed.bind(I); window.keys=new Set(); window.tap=null; I.down=k=>keys.has(k)||d0(k); I.pressed=k=>k===tap||p0(k); I.lastDevice='kbm'; I.locked=false;
  window.go=id=>{game.ui.close(); game.startSpace(id,{type:'warp'}); window.m=game.mode; window.A=m.ark; m.spawnTimer=m.signalTimer=m.encounterIn=1e9; m.event=null; m.front=null; for(const s of [...m.ships]) if(!s.isPlayer) m.removeShip(s); m.ships=m.ships.filter(s=>s.alive); m.life.beasts.length=0; m.life.herds=[]; m.viewMode=0; m.player.vel.set(0,0,0); };
  window.V=m0=>m0.clone();
  window.step=(n,dt=1/30)=>{for(let i=0;i<n&&game.mode===m;i++){m.update(dt); tap=null;}};
  window.loc=p=>p.clone().sub(A.root.position).applyQuaternion(A.inv);
  window.pt=(z,x=0,y=0)=>{const c=A.plan.center(z), v=m.player.pos.clone().set(c[0]+x,c[1]+y,z); return v.applyQuaternion(A.root.quaternion).add(A.root.position)};
  window.face=q=>{ m.player.mesh.lookAt(m.player.pos.clone().multiplyScalar(2).sub(q)); m.camPos.copy(m.player.forward()).multiplyScalar(-40).add(m.player.pos); };
  window.put=(z,x=0,y=0,toZ=z+200)=>{ m.player.pos.copy(pt(z,x,y)); m.player.vel.set(0,0,0); m.player.throttle=0; face(pt(toZ)); A.prev.copy(loc(m.player.pos)); };
  window.HOLD={x:0,y:0};
  // Fly to a point in the ark with the stick and the throttle keys, the way a careful player would.
  window.steer=(q,want)=>{ const p=m.player, e=m.localErr(q.clone().sub(p.pos)), c=v=>Math.max(-1,Math.min(1,v)); I.vc.x=c(-e.yaw*2.6)*.9; I.vc.y=c(-e.pitch*2.6)*.9; if(Math.abs(I.vc.x)<.07) I.vc.x*=2; keys.delete('KeyW'); keys.delete('KeyS'); if(p.throttle<want-.04) keys.add('KeyW'); if(p.throttle>want+.04) keys.add('KeyS'); };
  window.fly=(dir,stopAt,most=9000,top=1)=>{ const R=window.RULES, p=m.player; let n=0, bumps=0, hitAt=A.hitAt; while(n++<most&&p.alive&&game.mode===m){ const l=loc(p.pos); if(dir>0?l.z>stopAt:l.z<stopAt) break; if(A.fire&&!A.inside) break; if(A.hitAt!==hitAt){bumps++; hitAt=A.hitAt;}
      const sp=Math.max(40,p.vel.length()), g=A.gates.map(G=>G.o).filter(o=>(o.z-l.z)*dir>-6).sort((a,b)=>(a.z-b.z)*dir)[0]; let q, want=top;
      if(g&&(g.z-l.z)*dir<900&&(stopAt-g.z)*dir>0){ const d=Math.max(0,(g.z-l.z)*dir), eta=d/sp, o=R.opening(g,m.time+eta); q=pt(g.z+dir*(d<120?80:0),o[0],o[1]); const c=A.plan.center(l.z), off=Math.hypot(l.x-c[0]-o[0],l.y-c[1]-o[1]); if(d<330){ want=Math.min(top,off>45?.42:top); let ok=true; for(const k of [0,.12,.25]) if(R.shut(g,o[0]*.6+(l.x-c[0])*.4,o[1]*.6+(l.y-c[1])*.4,m.time+eta+k,14)) ok=false; if(!ok) want=d<150?.05:.3; } }
      else q=pt(Math.max(-400,Math.min(6100,l.z+dir*320)));
      steer(q,want); step(1); } keys.clear(); I.vc.x=I.vc.y=0; return {z:Math.round(loc(p.pos).z),t:+(n/30).toFixed(1),bumps,hull:+(p.hull/p.st.hullMax).toFixed(2),inside:A.inside,alive:p.alive}; };
}"""
# The autopilot reads the gates with the game's own rules.
plan = (Path(__file__).parent.parent / "src/ark-plan.js").read_text()
RULES = "()=>{" + (plan[plan.index("export const LEN"):plan.index("export const KINDS")] + plan[plan.index("const ease"):plan.index("const NAMES")] + plan[plan.index("export const HUB"):plan.index("// The fire waits")]).replace("export ", "") + ";window.RULES={shut,opening,irisAt,LEN,CORE,TR};}"
RUN = """(cls)=>{ P.ship.cls=cls; go(game.U.startSystem); const o={cls}, p=m.player; o.name=A.name; put(-700); m.player.hull=p.st.hullMax; m.player.shield=p.st.shieldMax; o.in=fly(1,2440,16000); if(!A.inside) return o;
  // Clear the clamps with the guns: hold station, point at each and fire.
  let n=0; for(const c of A.clamps){ let k=0; while(c.alive&&k++<1500){ const l=loc(p.pos); if(Math.hypot(l.x,l.y)>90||l.z<2300||l.z>2560){ steer(pt(2460),.25); } else { m.target=c; steer(c.pos,0); keys.add('Space'); } step(1); } keys.clear(); n+=!c.alive; } o.clamps=n; o.hullAfter=+(p.hull/p.st.hullMax).toFixed(2); game.input.vc.x=game.input.vc.y=0;
  let k=0; while(m.findInteract()?.type!=='ark'&&k++<900){ steer(pt(2750),.3); step(1); } o.prompt=m.findInteract()?.type; const cr=P.credits, parts=P.parts||0, items=P.inventory.length; m.doInteract(m.findInteract()); const F=A.fire; o.speed=Math.round(F.speed); p.throttle=1;
  // Round the reactor's cradle and out of the stern.
  o.out=fly(1,5700,16000); step(3); o.done=!!A.log.done; o.burnt=F.burnt; o.gap=Math.round(F.gap); o.paid=P.credits>cr&&P.parts>parts&&P.inventory.length>items; return o; }"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    errors = []

    def open_page(quality):
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=.5)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(280000)
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:false,flight:'classic',spaceView:0}))" % quality)
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate(SETUP)
        page.evaluate(RULES)
        return page

    page = open_page(0)
    # Every ark has room around it, and other systems have them too.
    res = page.evaluate("""()=>{ let n=0, tight=[], none=0; for(const s of game.U.systems.slice(0,40)){ go(s.id); if(!A){ none++; continue; } n++; if(A.gap<500) tight.push([s.id,Math.round(A.gap)]); } return {n,none,tight}; }""")
    assert res["n"] >= 8 and res["none"] >= 12 and not res["tight"], res

    # The whole run, in ships from a scout to a freighter.
    for cls in ("fighter", "interceptor", "freighter", "dreadnought"):
        res = page.evaluate(RUN, cls)
        assert res["in"]["inside"] and res["clamps"] == 4 and res["prompt"] == "ark", res
        assert res["done"] and res["paid"] and res["out"]["alive"], res
        page.evaluate("()=>{ game.ui.close(); delete P.arks; P.time=(P.time||0)+7300; }")

    # What some passenger wrote down turns up a moment later, and the wreck is cold when you go back.
    res = page.evaluate("""()=>{ P.ship.cls='fighter'; const o={}; go(game.U.startSystem); put(2700); A.inside=true; for(const c of A.clamps) c.hit(1e6,'kinetic'); m.doInteract(m.findInteract()); put(5590,0,0,6000); A.inside=true; m.player.vel.copy(m.player.forward()).multiplyScalar(400); m.player.throttle=1; step(120); o.log=game.ui.modal==='dialog'&&/reactor/.test(document.querySelector('.panel.dlg').textContent); game.ui.close();
      const name=A.name; game.save(false); go(game.U.startSystem); o.cold=A.name===name&&!!A.log.done&&!A.core.visible&&!A.clamps.length&&!A.cans.length; put(2700); A.inside=true; o.nothing=m.findInteract()===null; P.time+=7300; go(game.U.startSystem); o.fresh=!A.log.done&&A.clamps.length===4; return o; }""")
    assert all(res.values()), res

    # Solid things are solid, and the hull keeps trouble out.
    res = page.evaluate("""()=>{ const o={}, p=m.player; P.level=4; p.hull=p.st.hullMax;
      const g=A.gates.map(G=>G.o).find(o=>o.kind==='wall'); put(g.z-160,-g.ox*1.2,-g.oy*1.2,g.z+400); A.inside=true; const sh=p.shield; p.throttle=1; p.vel.copy(p.forward()).multiplyScalar(260); let far=0; for(let i=0;i<90;i++){ step(1); far=Math.max(far,loc(p.pos).z); } o.gate=far<g.z&&p.shield<sh;
      // Drive hard into the side of the tunnel: you stay inside it.
      put(1800); A.inside=true; face(pt(1800,900,300)); p.throttle=1; let out=0; for(let i=0;i<120;i++){ step(1); const l=loc(p.pos), c=A.plan.center(l.z); out=Math.max(out,Math.hypot(l.x-c[0],l.y-c[1])); } o.wall=out<=RULES.TR+.5&&A.inside;
      // From outside, the hull and the end wall both turn you away.
      p.pos.copy(pt(1500,700,0)); A.inside=false; A.prev.copy(loc(p.pos)); p.vel.set(0,0,0); face(pt(1500)); p.throttle=1; let near=1e9; for(let i=0;i<200;i++){ step(1); const l=loc(p.pos); near=Math.min(near,Math.hypot(l.x,l.y)); } o.side=near>235&&!A.inside;
      p.pos.copy(pt(-300,190,0)); A.prev.copy(loc(p.pos)); p.vel.set(0,0,0); face(pt(400,190,0)); p.throttle=1; let deep=-1e9; for(let i=0;i<120;i++){ step(1); deep=Math.max(deep,loc(p.pos).z); } o.face=deep<=0&&!A.inside;
      // Raiders outside can't shoot you in here, and you can't lock them or be hailed.
      put(1500); A.inside=true; p.throttle=0; const [r]=m.spawnGroup({faction:game.U.factions.find(f=>f.ideology==='pirate').id,n:1,role:'raid',at:pt(1500,500,0)}); r.aggro.add(p); o.shield=!m.canHit(r,p)&&!m.foes().includes(r); step(3); o.marks=(()=>{ m.updateHud(); const s=[...document.querySelectorAll('#navlayer>*')].filter(n=>n.style.display!=='none'&&!n.hidden).map(n=>n.textContent).join('|'); return /Gate|Reactor/.test(s)&&!/Cold wreck|Asteroid|signal|Ring race/i.test(s); })(); m.removeShip(r); m.ships=m.ships.filter(s=>s.alive);
      // The clamps shoot back.
      put(2480); A.inside=true; p.shield=p.st.shieldMax; const s0=p.shield+p.hull; let low=s0; for(let i=0;i<260;i++){ const z=loc(p.pos); step(1); low=Math.min(low,p.shield+p.hull); } o.clamps=low<s0; o.locked=m.foes().length===4; return o; }""")
    assert all(res.values()), res

    # Dawdle and the fire takes nearly everything, but never the ship. You can leave by the bow, too.
    res = page.evaluate("""()=>{ const o={}, p=m.player; for(const c of A.clamps) c.hit(1e6,'kinetic'); p.shield=p.st.shieldMax; p.hull=p.st.hullMax; put(2660); A.inside=true; m.doInteract(m.findInteract()); o.warned=/Get out/.test(document.querySelector('#prompt').textContent)||(step(1),/Get out/.test(document.querySelector('#prompt').textContent)); step(1400); o.alive=p.alive&&p.hull>=p.st.hullMax*.079&&p.hull<p.st.hullMax*.2&&p.shield<1; o.burnt=A.fire.burnt; put(140,0,0,-600); A.inside=true; p.vel.copy(p.forward()).multiplyScalar(300); p.throttle=1; step(40); o.bow=!A.inside&&!!A.log.done&&loc(p.pos).z<0; game.ui.close(); return o; }""")
    assert all(res.values()), res

    # Leave without the reactor and everything is still there. Canisters stay taken.
    res = page.evaluate("""()=>{ const o={}; P.time+=7300; go(game.U.startSystem); const p=m.player, c=A.cans[0], parts=P.parts||0; put(c.z-60); A.inside=true; p.pos.copy(pt(c.z).copy(c.m.position).applyQuaternion(A.root.quaternion).add(A.root.position)); step(2); o.can=P.parts===parts+1&&A.log.cans.length===1; put(60,0,0,-400); A.inside=true; p.vel.copy(p.forward()).multiplyScalar(250); p.throttle=1; step(30); o.left=!A.inside&&!A.log.done; const n=A.cans.length; go(game.U.startSystem); o.still=A.clamps.length===4&&A.cans.length===n-1; game.ui.openMenu('missions'); o.next=/Ark adrift/.test(document.querySelector('.panel').textContent); game.ui.close(); return o; }""")
    assert all(res.values()), res

    # The same ark on every preset, and cheap enough for the lowest.
    fp = "()=>JSON.stringify([A.name,A.root.position.toArray().map(Math.round),A.gates.map(G=>[G.o.kind,Math.round(G.o.z)]),A.clamps.map(c=>c.hull)])"
    page.evaluate("()=>{ P.time=20000; P.arks={}; go(game.U.startSystem); }")
    low = page.evaluate(fp)
    calls = page.evaluate("""()=>{ const R=game.renderer; R.info.autoReset=false; const count=()=>{ m.updateCamera(1); R.info.reset(); R.render(m.scene,m.camera); return R.info.render.calls; }; m.player.pos.copy(pt(-1500,-1500,500)); face(pt(2500)); step(1); const seen=count(); A.root.visible=false; const bare=count(); A.root.visible=true; put(600,0,0,2700); A.inside=true; step(1); const inside=count(); R.info.autoReset=true; return [seen,seen-bare,inside]; }""")
    assert calls[1] < 150 and calls[2] < 330, calls
    high = open_page(2)
    high.evaluate("()=>{ P.time=20000; P.arks={}; go(game.U.startSystem); }")
    assert high.evaluate(fp) == low, "the ark is the same on every preset"
    assert not errors, errors[:4]
    print("arks ok, draw calls", calls)
    browser.close()
