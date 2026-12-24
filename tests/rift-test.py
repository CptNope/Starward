"""Precursor trail and the Void Rift. Serve dist on 8766. RIFT_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("RIFT_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .6)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(60000)
    page.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
      {quality:1,autoQuality:false,bloom:true,flight:'classic'}))""")
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")

    def shot(name):
        if out:
            page.screenshot(path=str(Path(out) / (name + '.jpg')), quality=90)

    page.evaluate("()=>{game.ui.close(); game.newGame('RIFT','Captain',0); clearTimeout(game.welcome);}")
    page.wait_for_function("()=>game.mode && game.mode.kind==='space'")
    page.evaluate("()=>{game.ui.nextUpCache=null; game.ui.nextUp()}")
    log = page.evaluate("()=>{game.ui.openMenu('missions'); const t=document.querySelector('.nextlog').textContent; game.ui.close(); return t}")
    assert 'Precursor beacon 1/7' in log, log

    # Attune three beacons in order: wardens wake, the dialog tells the story, the Rift opens.
    for i in range(3):
        res = page.evaluate("""()=>{
          const P=game.player, U=game.U, id=U.beacons? U.beacons[P.precursor.found.length] : null;
          P.events=[]; P.rivals=[];
          game.startSpace(id,{type:'warp'});
          const m=game.mode, sig=m.signals.find(s=>s.beacon);
          if(!sig) return {err:'no beacon', id};
          m.player.pos.copy(sig.pos).add({x:150,y:0,z:0,isVector3:true}); m.player.vel.set(0,0,0);
          const it=m.findInteract(); if(it?.type!=='scan') return {err:'not interactable', it:it?.type};
          m.doInteract(it);
          const guards=m.ships.filter(s=>s.name==='Precursor warden').length;
          for(const s of m.ships) if(s.name==='Precursor warden') m.shipDown(s,{owner:m.player},false);
          for(let k=0;k<200 && game.ui.modal!=='dialog';k++){ m.player.pos.copy(sig.pos).add({x:150,y:0,z:0,isVector3:true}); m.player.hull=m.player.st.hullMax; m.update(0.05); }
          const text=document.querySelector('.dlg')?.textContent||'';
          game.ui.close();
          return {found:P.precursor.found.length,guards,text};
        }""")
        assert res.get('found') == i + 1 and res['guards'] >= 2, res
        if i == 2:
            assert 'Void Rift has opened' in res['text'], res
    page.evaluate("()=>{game.ui.openMenu('galaxy')}")
    page.wait_for_timeout(300)
    shot('map-precursor')
    page.evaluate("()=>game.ui.close()")

    # The gate, a tier, going deeper, banking on the way out.
    res = page.evaluate("""()=>{
      const P=game.player,U=game.U;
      game.startSpace(U.beacons[2],{type:'warp'});
      const m=game.mode; if(!m.riftGate) return {err:'no gate'};
      m.player.pos.copy(m.riftGate.pos).add({x:0,y:0,z:200,isVector3:true});
      const it=m.findInteract(); if(it?.type!=='rift') return {err:'gate not interactable',it:it?.type};
      m.doInteract(it); game.ui.handlers.dlg.call(game.ui,'0');
      if(!m.rift) return {err:'not in rift'};
      const run=()=>{ for(let k=0;k<2000 && !m.rift.cleared;k++){ m.player.hull=m.player.st.hullMax; m.player.shield=m.player.st.shieldMax;
          for(const s of m.rift.ships) if(s.alive&&!s.disabled) m.shipDown(s,{owner:m.player},false); m.update(0.05);} };
      run();
      const t1={cleared:m.rift.cleared,essence:m.rift.essence,modal:game.ui.modal};
      game.ui.handlers.dlg.call(game.ui,'0');
      const d2=m.rift.depth; run();
      const cr=P.credits; game.ui.handlers.dlg.call(game.ui,'1');
      return {t1,d2,inRift:!!m.rift,gained:P.credits-cr,best:P.rift.best,runs:P.rift.runs,delver:P.career.delver};
    }""")
    assert res.get('t1', {}).get('cleared') and res['t1']['modal'] == 'dialog' and res['d2'] == 2, res
    assert not res['inRift'] and res['gained'] > 0 and res['best'] == 2 and res['delver'] == 2, res

    # Inside the pocket, then out through the edge; then death inside loses the essence.
    res = page.evaluate("""()=>{
      const P=game.player, m=game.mode;
      m.player.pos.copy(m.riftGate.pos).add({x:0,y:0,z:200,isVector3:true});
      m.doInteract({type:'rift'}); game.ui.handlers.dlg.call(game.ui,'0');
      for(let k=0;k<120;k++){ m.player.hull=m.player.st.hullMax; m.update(0.05); }
      return {inRift:!!m.rift, ships:m.rift.ships.length};
    }""")
    assert res['inRift'] and res['ships'] > 0, res
    page.evaluate("()=>{game.ui.nextUpCache=null; game.ui.nextUp(); const m=game.mode, foe=m.rift.ships[0]; m.target=foe;}")
    page.wait_for_timeout(1200)
    shot('rift-inside')
    res = page.evaluate("""()=>{
      const P=game.player, m=game.mode, runs=P.rift.runs;
      m.rift.essence=10; m.player.pos.copy(m.rift.center).add({x:6000,y:0,z:0,isVector3:true}); m.update(0.05);
      const exited=!m.rift;
      return {exited,runs:P.rift.runs-runs};
    }""")
    assert res['exited'] and res['runs'] == 1, res
    res = page.evaluate("""()=>{
      const P=game.player, m=game.mode, cr=P.credits;
      m.player.pos.copy(m.riftGate.pos).add({x:0,y:0,z:200,isVector3:true});
      m.doInteract({type:'rift'}); game.ui.handlers.dlg.call(game.ui,'0');
      m.rift.essence=50; game.jump(P.systemId);
      const blocked=!!m.rift;
      m.player.hull=1; m.shipDown(m.player,{owner:null},false);
      return {blocked};
    }""")
    assert res['blocked'], res
    page.wait_for_timeout(1500)
    page.evaluate("()=>{game.ui.close(); game.respawn()}")
    page.wait_for_function("()=>game.mode && game.mode.kind==='space' && !game.mode.rift")

    # Saves keep the trail and the Rift record.
    page.evaluate("()=>game.save(false)")
    page.reload()
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("()=>game.loadGame()")
    page.wait_for_function("()=>game.mode && game.mode.kind==='space'")
    assert page.evaluate("()=>game.player.precursor.found.length===3 && game.player.rift.best===2")

    assert not errors, errors
    print('PASS beacons with wardens and lore, rift gate, tiers, deeper, bank, edge exit, jump block, death, saves')
    browser.close()
