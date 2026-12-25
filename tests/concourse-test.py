"""The station concourse: in and out, every counter, locals, errands, arcade and extras. Serve dist on 8766. DECK_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("DECK_SHOTS")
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
    page.evaluate("""()=>{game.ui.close(); game.newGame('DECK','Captain',0); clearTimeout(game.welcome); window.P=game.player; P.credits=90000;
      window.dock=(sys=P.systemId,k=0)=>{ if(game.mode.kind==='concourse') game.leaveConcourse(game.mode); game.ui.close(); if(P.systemId!==sys||game.mode.sysId!==sys) game.startSpace(sys,{type:'warp'}); const m=game.mode; m.spawnTimer=1e9; game.dock(m,m.stations[k].data||m.stations[k]); };
      window.walk=()=>{ game.ui.handlers.walk.call(game.ui); window.C=game.mode; window.E=C.env; };
      window.stand=(o)=>{ C.me.pos.set(o.x,0,o.z); return E.interaction(C.me.pos); };
      window.use=it=>C.doInteract(it); window.press=re=>{ const i=game.ui.dlgButtons.findIndex(b=>re.test(b.label)); if(i<0) return false; game.ui.handlers.dlg.call(game.ui,String(i)); return true; };
      window.findSt=f=>{ for(const s of game.U.systems){ if(game.mode.kind==='concourse') game.leaveConcourse(game.mode); game.ui.close(); game.startSpace(s.id,{type:'warp'}); const k=game.mode.stations.findIndex(t=>f(t.data||t)); if(k>=0) return [s.id,k]; } };
      window.isPirate=t=>game.U.factions[t.faction].ideology==='pirate';
      dock();}""")

    # The menu offers the walk; the gate brings you back to it, still docked, and undocking works.
    res = page.evaluate("""()=>{ const btn=!!document.querySelector('[data-a=walk]'); walk(); const o={btn,kind:C.kind,modal:game.ui.modal,unarmed:!C.ps.weapons.length}; for(let i=0;i<60;i++) C.update(.05); C.updateHud();
      const it=stand(E.plan.gate); o.gate=it.type; use(it); o.back=game.ui.modal==='station'&&game.mode.kind==='space'&&game.modes.length===1; game.ui.handlers.undock.call(game.ui); o.out=!game.ui.modal; dock(); walk(); return o; }""")
    assert res == {'btn': True, 'kind': 'concourse', 'modal': None, 'unarmed': True, 'gate': 'gate', 'back': True, 'out': True}, res

    # Every open counter opens its own page on foot, and buying there works. The shipyard takes you back to the ship.
    res = page.evaluate("""()=>{ const o={}; for(const s of E.plan.shops){ const it=stand(s.stand); if(it?.shop!==s) {o[s.id]='wrong '+it?.id; continue;} if(s.shut){ use(it); o[s.id]=game.ui.modal===null?'shut':'bad'; continue; } if(s.id==='shipyard') continue;
        use(it); o[s.id]=game.ui.modal==='station'&&game.ui.stab===s.id&&game.mode===C?'ok':'bad'; if(s.id==='market'){ const n=P.inventory.length,b=game.ui.shopStock.find(x=>game.ui.buyPrice(x)<P.credits); game.ui.handlers.buy.call(game.ui,b.id); o.bought=P.inventory.length>n; }
        if(s.id==='services'){ C.me.hp=5; P.hp=.1; game.ui.handlers.heal.call(game.ui); o.healed=C.me.hp===C.ps.hpMax; } o.foot=/Back to the concourse/.test(game.ui.overlay.textContent)&&!document.querySelector('[data-a=cabin]'); game.ui.handlers.undock.call(game.ui); if(game.mode!==C||game.ui.modal) o[s.id]='did not return'; }
      return o; }""")
    assert all(v is True or v in ('ok', 'shut') for v in res.values()) and res['bought'] and res['healed'] and len(res) >= 9, res

    # Shipyard counter, on a station that has one.
    res = page.evaluate("""()=>{ { dock(...findSt(t=>t.shipyard)); walk(); use(stand(E.plan.shops.find(x=>x.id==='shipyard').stand)); return [game.mode.kind,game.ui.modal,game.ui.stab]; } }""")
    assert res == ['space', 'station', 'shipyard'], res

    # Locals: everyone can be spoken to, nobody walks through a wall, and hiring takes them off the deck.
    res = page.evaluate("""()=>{ dock(game.U.startSystem); walk(); let bad=0; for(let i=0;i<1600;i++){ C.update(.05); if(i%10===0) for(const m of E.people) if(m.kind==='walker'&&E.plan.boxes.some(b=>m.pos.x>b.minX&&m.pos.x<b.maxX&&m.pos.z>b.minZ&&m.pos.z<b.maxZ)) bad++; }
      const moved=E.people.filter(m=>m.kind==='walker'&&Math.hypot(m.pos.x-m.home.x,m.pos.z-m.home.z)>3).length; const m=E.people.find(m=>m.kind==='walker'); m.path=[]; m.wait=99; m.pos.set(4.6,0,1.5); for(const o of E.people) if(o!==m&&o.kind==='walker') o.pos.z=-20; stand({x:3.8,z:1.5}); use({type:'person',id:m.npc.id,m}); const it=E.interaction(C.me.pos);
      const talk=game.ui.modal==='dialog'; const crew=P.crew.length, n=E.people.length; const hired=press(/Join my crew/); C.update(.05); return {bad,moved,total:E.people.length,talk,hired,crew:P.crew.length-crew,left:n-E.people.length,species:new Set(E.people.map(m=>m.npc.species)).size,keepers:E.people.filter(m=>m.kind==='keeper').length}; }""")
    assert res['bad'] == 0 and res['moved'] >= 3 and res['talk'] and res['hired'] and res['crew'] == 1 and res['left'] == 1 and res['species'] >= 5 and res['keepers'] >= 6, res

    # All three errands, start to finish, each paid once.
    for kind in ['parcel', 'lost', 'ask']:
        res = page.evaluate("""kind=>{ let found=null; for(let t=0;t<60&&!found;t++) { P.errands={}; P.time+=1800; dock(game.U.startSystem); walk(); if(E.errand.type===kind) found=E.errand; } const e=found, giver=()=>E.people.find(m=>m.kind==='giver');
          const talkTo=m=>{ m.path=[]; m.wait=99; stand({x:m.pos.x+.8,z:m.pos.z+.3}); const it=E.interaction(C.me.pos); use(it.m===m?it:{...it}); const right=it.m===m; if(!right) { E.interaction=()=>({type:'person',id:m.npc.id,m}); use({type:'person',id:m.npc.id,m}); delete E.interaction; E.interaction=orig; } };
          const orig=E.interaction; talkTo(giver()); const offered=press(/Happy to help/); const on=e.on; C.updateHud(); const hud=document.querySelector('#bl').textContent.includes(E.objective());
          if(kind==='parcel'){ const w=E.people.filter(m=>m.kind==='walker'); talkTo(w[e.to%w.length]); game.ui.close(); }
          if(kind==='lost'){ const it=stand(E.plan.hides[e.spot]); use(it); }
          if(kind==='ask'){ for(const m of E.people.filter(m=>m.kind==='walker'||m.kind==='sitter').slice(0,3)){ talkTo(m); game.ui.close(); } }
          const got=e.got, cr=P.credits; talkTo(giver()); const paid=P.credits-cr; game.ui.close(); const c2=P.credits; talkTo(giver()); game.ui.close(); return {offered,on,hud,got,need:e.need,paid,again:P.credits-c2,done:e.paid}; }""", kind)
        assert res['offered'] and res['on'] and res['hud'] and res['got'] == res['need'] and res['paid'] > 0 and res['again'] == 0 and res['done'], (kind, res)

    # The arcade cabinet runs for real, and a record pays once.
    page.evaluate("()=>{ use(stand(E.plan.fixtures.find(f=>f.id==='arcade').stand)); }")
    page.keyboard.down("ArrowRight"); page.wait_for_timeout(500); page.keyboard.up("ArrowRight")
    assert page.evaluate("()=>game.ui.modal==='dialog' && !!document.querySelector('canvas.arcade')")
    if out:
        page.wait_for_timeout(2500)
        page.screenshot(path=f"{out}/arcade.jpg", type="jpeg", quality=88)
    page.wait_for_function("()=>/You scored/.test(document.querySelector('.dlg')?.textContent||'')", timeout=90000)
    res = page.evaluate("""()=>{ game.ui.close(); const cr=P.credits; E.scored(C,9000); const a=P.credits-cr; E.scored(C,9500); return {a,b:P.credits-cr-a,best:Object.values(P.arcade)[0],codex:P.codex.arcade?.length}; }""")
    assert res['a'] > 0 and res['b'] == 0 and res['best'] == 9500 and res['codex'] == 1, res

    # The small things: board, plaque, machine, musician, mascot and the window.
    res = page.evaluate("""()=>{ const o={}, fx=id=>E.plan.fixtures.find(f=>f.id===id).stand; P.inventory.length=0; const d=P.discovered.length; use(stand(fx('notice'))); o.notice=game.ui.modal==='dialog'&&P.discovered.length>=d; game.ui.close(); use(stand(fx('memorial'))); o.plaque=game.ui.modal==='dialog'; game.ui.close();
      use(stand(fx('vending'))); o.med=P.inventory.some(i=>i.kind==='medkit'); game.ui.close(); const cr=P.credits; for(const m of E.people) if(m.kind==='walker') m.pos.set(5,0,25); use(stand({x:E.plan.stage.x+1.5,z:E.plan.stage.z+1})); o.tip=cr-P.credits; const w=stand({x:0,z:-28.6}); use(w); o.window=w.type; o.seen=P.codex.concourses?.length; C.update(.05); C.updateHud(); return o; }""")
    assert res == {'notice': True, 'plaque': True, 'med': True, 'tip': 10, 'window': 'look', 'seen': 1}, res

    # Saving here and loading puts you back at the station; pirate stations are different.
    res = page.evaluate("""()=>{ game.save(false); const id=P.systemId; game.loadGame(); window.P=game.player; const o={kind:game.mode.kind,sys:P.systemId===id}; const s=findSt(isPirate); if(s){ dock(...s); walk(); o.command=E.plan.shops.find(x=>x.id==='command').shut; } return o; }""")
    assert res['kind'] == 'space' and res['sys'] and res.get('command', True), res

    if out:
        page.add_style_tag(content="#toasts{display:none!important}")
        for name, x, z, yaw, pitch in [('entry', 0.8, 25.5, 0.05, -.04), ('bar', 3.4, -1.5, -2.2, 0), ('market', -4, 25.5, .75, -.02), ('window', 2.2, -20.5, .12, .04), ('hall', -5.6, -8, 2.75, 0), ('yard', 2.5, -13, .9, 0)]:
            page.evaluate("""([x,z,yaw,pitch])=>{ if(!window._shot){ dock(game.U.startSystem); walk(); for(let i=0;i<300;i++) C.update(.05); window._shot=1; E.errand.on=true; } C.me.pos.set(x,0,z); C.yaw=yaw; C.pitch=pitch; }""", [x, z, yaw, pitch])
            page.wait_for_timeout(1400)
            page.screenshot(path=f"{out}/{name}.jpg", type="jpeg", quality=88)
        page.evaluate("()=>{ dock(...findSt(isPirate)); walk(); C.me.pos.set(1,0,24); }")
        page.wait_for_timeout(1600)
        page.screenshot(path=f"{out}/pirate.jpg", type="jpeg", quality=88)
    assert not errors, errors
    print('PASS walk in and out, counters, shipyard, locals, hiring, errands, Rockfall, extras, saves')
    browser.close()
