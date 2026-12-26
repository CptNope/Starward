"""Captains who hail you: every scene and choice, duels, defectors, friends and grudges. Serve dist on 8766. FOLK_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("FOLK_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .5)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(60000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:0,autoQuality:false,bloom:false,flight:'classic'}))")
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{game.ui.close(); game.newGame('FOLK','Captain',0); clearTimeout(game.welcome); window.P=game.player;
      window.sysId=game.U.systems.find(s=>s.id!==game.U.startSystem && s.owner!==null && game.U.factions[s.owner].ideology!=='pirate' && s.owner!==undefined && (P.rep[s.owner]??0)>-5).id;
      window.go=id=>{game.startSpace(id,{type:'warp'}); window.m=game.mode; m.spawnTimer=m.signalTimer=1e9; m.event=null; m.front=null;
        for(const s of [...m.ships]) if(!s.isPlayer) m.removeShip(s); m.ships=m.ships.filter(s=>s.alive); m.signals=[]; m.life.herds=[]; m.life.beasts=[];
        const far=m.planets.at(-1).pos; m.player.pos.copy(far).multiplyScalar(1+9000/far.length()); m.player.vel.set(0,0,0); m.player.throttle=0;};
      window.step=(n,dt=.05)=>{for(let i=0;i<n;i++) m.update(dt)};
      window.meet=(id,owed)=>{ m.encounterIn=1e9; const e=m.startEncounterNow(id,owed); for(let i=0;i<900&&m.findInteract()?.type!=='answer';i++) step(1); return e; };
      window.press=i=>game.ui.handlers.dlg.call(game.ui,String(i));
      window.stock=()=>{P.credits=50000; P.cargo={food:3,med:1}; P.parts=20; P.inventory.length=0; m.player.hull=m.player.st.hullMax*.8; P.xeno={'1/space/0':{}}; P.folk.sold=0;};
      go(sysId);}""")

    # Left alone, someone turns up by themselves within a few minutes, flies up and hails.
    res = page.evaluate("""()=>{ let n=0; while(!m.encounter && n++<3000) step(1); const t=n*.05; for(let i=0;i<900&&m.findInteract()?.type!=='answer';i++) step(1);
      const it=m.findInteract(); step(1); return {t,it:it?.type,told:m.encounter.told,calm:!m.isHostileToPlayer(m.encounter.s)&&!m.enemiesNear(4000),prompt:document.querySelector('#prompt').textContent,d:m.encounter.s.pos.distanceTo(m.player.pos)}; }""")
    assert 60 < res['t'] < 140 and res['calm'] and res['it'] == 'answer' and res['told'] and 'Answer' in res['prompt'], res

    # Every choice in every scene resolves to a reply, once, and is recorded.
    ids = page.evaluate("()=>m.sceneIds")
    assert len(ids) == 14, ids
    ran = 0
    for sid in ids:
        i = 0
        while True:
            res = page.evaluate("""([id,i])=>{ go(sysId); game.mode.encounterIn=1e9; P.folk??={seen:[],owed:[]}; stock(); P.folk.hot=false;
              const owed=['friend','grudge'].includes(id)?{kind:id,ship:'Old Tin',cls:'freighter',npc:structuredClone({...m.spawnGroup({faction:null,n:1,role:'patrol'})[0].def.captain,weapon:null}),at:0}:undefined;
              for(const s of [...m.ships]) if(!s.isPlayer) m.removeShip(s); m.ships=m.ships.filter(s=>s.alive);
              if(id==='customs') P.cargo.relic=1; const e=meet(id,owed), it=m.findInteract(); if(it?.type!=='answer') return {bad:'no answer '+it?.type};
              m.doInteract(it); const n=game.ui.dlgButtons.length; if(i>=n) return {end:n}; if(game.ui.dlgButtons[i].disabled) return {bad:'disabled '+game.ui.dlgButtons[i].label};
              press(i); if(!e.settled && game.ui.dlgButtons.length) press(0);
              const shop=game.ui.shopOpen, text=document.querySelector('.dt')?.textContent||''; const ok=e.settled && (shop || text.length>10 && !/undefined|NaN|null/.test(text));
              game.ui.close(); game.ui.shopOpen=false; step(40); return {ok,text,again:m.findInteract()?.type,codex:P.codex.folk.includes(id)}; }""", [sid, i])
            if 'end' in res:
                break
            assert res.get('ok') and res['again'] != 'answer' and res['codex'], (sid, i, res)
            ran += 1; i += 1
    assert ran >= 36, ran
    assert page.evaluate("()=>P.codex.folk.length===14 && P.folk.owed.length<=5 && P.folk.owed.length>0")

    # Refusing the toll starts a fight; ignoring a hail lets them leave.
    res = page.evaluate("""()=>{ go(sysId); const e=meet('toll'); m.doInteract({type:'answer'}); press(2); game.ui.close(); const hostile=e.ships.every(s=>m.isHostileToPlayer(s)&&s.state==='attack');
      go(sysId); const q=meet('mechanic'); for(let i=0;i<3200&&!q.over;i++) step(1); return {hostile,left:q.over,calm:!m.isHostileToPlayer(q.s)}; }""")
    assert all(res.values()), res

    # A battered ship can still duel: it doesn't lose the stake before a shot is fired.
    res = page.evaluate("""()=>{ go(sysId); stock(); const e=meet('duellist'); m.player.hull=m.player.st.hullMax*.2; const h=m.player.hull; m.doInteract({type:'answer'}); press(0); game.ui.close(); m.player.hit=()=>{}; step(30); const on=!!m.duel?.on; delete m.player.hit; m.player.hull=h; e.s.hit(1e6,'kinetic',{owner:m.player}); step(1); return {on,over:!m.duel,alive:e.s.alive}; }""")
    assert all(res.values()), res

    # Duels: neither side can die, winning pays, losing costs the stake and nothing else.
    res = page.evaluate("""()=>{ const run=win=>{ go(sysId); stock(); const e=meet('duellist'); m.doInteract({type:'answer'}); const cr=P.credits; press(0); game.ui.close(); step(30); const on=!!m.duel?.on, foe=m.target===e.s;
        const h=m.player.hull; if(win) e.s.hit(1e6,'kinetic',{owner:m.player}); else m.player.hit(1e6,'kinetic',{owner:e.s}); const alive=e.s.alive&&m.player.alive; step(1);
        e.s.hit(5,'kinetic',{owner:m.player}); return {on,foe,alive,over:!m.duel,d:P.credits-cr,truce:!m.canHit(m.player,e.s),hull:m.player.hull>=h-1}; }; return [run(true),run(false)]; }""")
    for r in res:
        assert r['on'] and r['foe'] and r['alive'] and r['over'] and r['truce'] and r['hull'], res
    assert res[0]['d'] > 0 and res[1]['d'] == -res[0]['d'], res

    # A defector you defend pays up and comes back later as a friend.
    res = page.evaluate("""()=>{ go(sysId); P.folk.owed=[]; const e=meet('defector'); m.doInteract({type:'answer'}); press(0); game.ui.close(); const foes=m.guarding.foes, cr=P.credits;
      for(const f of foes){ f.hull=0; m.shipDown(f,{owner:m.player},false); f.disabled=true } step(2); const o=P.folk.owed[0]; const paid=P.credits>cr;
      P.time+=1300; m.rng.chance=()=>true; const f=m.startEncounterNow(); return {n:foes.length,paid,kind:o?.kind,back:f.id,same:f.s.name===o.ship,left:P.folk.owed.length}; }""")
    assert res['n'] >= 2 and res['paid'] and res['kind'] == 'friend' and res['back'] == 'friend' and res['same'] and res['left'] == 0, res

    # Regression: shooting an unaligned ship or a derelict no longer throws.
    page.evaluate("""()=>{ go(sysId); const [d]=m.spawnGroup({faction:null,n:1,role:'derelict',cls:'freighter',disabled:true}); d.hit(5,'kinetic',{owner:m.player}); const [q]=m.spawnGroup({faction:null,n:1,role:'patrol'}); q.hit(5,'kinetic',{owner:m.player}); step(5); }""")

    if out:
        page.evaluate("()=>{const s=document.createElement('style'); s.textContent='#toasts{display:none!important}'; document.head.append(s)}")
        page.evaluate("""()=>{ go(sysId); const e=meet('pilgrims'); step(60); const p=m.player; p.mesh.lookAt(p.pos.clone().multiplyScalar(2).sub(e.s.pos)); step(5); }""")
        page.wait_for_timeout(600)
        page.screenshot(path=f"{out}/hail.jpg", type="jpeg", quality=88)
        for sid in ['refugees', 'customs', 'riddler', 'gambler']:
            page.evaluate("""id=>{ game.ui.close(); go(sysId); stock(); if(id==='customs') P.cargo.relic=1; meet(id); m.doInteract({type:'answer'}); }""", sid)
            page.wait_for_timeout(1200)
            page.screenshot(path=f"{out}/{sid}.jpg", type="jpeg", quality=88)
    assert not errors, errors
    print(f'PASS hails arrive, {ran} choices in 14 scenes, tolls, patience, duels, defector returns as a friend, derelict hit')
    browser.close()
