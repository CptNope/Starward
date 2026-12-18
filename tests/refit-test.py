"""Check the shipyard, capture and advanced mineral scan in Chrome."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

shots = os.getenv("REFIT_SHOTS")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1120, "height": 700}, has_touch=True)
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:0,bloom:false,autoQuality:false}))")
    page.goto(os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html"))
    page.wait_for_function("()=>window.game && game.ui")

    def snap(name):
        if shots:
            page.wait_for_timeout(240)
            page.screenshot(path=str(Path(shots) / (name + '.jpg')), quality=92)

    page.evaluate("""()=>{
      game.ui.close();game.newGame('STARWARD','Captain',0);
      const p=game.player;
      game.startSpace(3,{type:'warp'});
      const s=game.mode;
      s.signals=[];s.ships=[s.player];s.player.throttle=0;s.player.vel.set(0,0,0);
      p.surveyLens=true;p.cargo={crystal:2};p.parts=4;
      game.enterCabin();
    }""")
    page.wait_for_function("()=>game.mode.kind==='cabin' && game.mode.time>0.1")
    page.evaluate("""()=>{
      const m=game.mode;
      m.me.pos.set(2,0,-.55);m.doInteract(m.findInteract());
    }""")
    page.get_by_text("Fit mineral filters", exact=False).click()
    assert page.evaluate("""()=> {
      const p=game.player;
      if(!p.mineralFilter || p.parts || p.cargo.crystal) return false;
      game.ui.close(); const m=game.mode;m.me.pos.set(0,0,-5.8);m.doInteract(m.findInteract());
      game.mode.beginLanding(game.mode.planets[3]);return true;
    }""")
    page.add_style_tag(content="#toasts{display:none!important}")
    page.locator("#landmap").click(position={"x": 90, "y": 120})
    location = page.evaluate("()=>game.ui.land.sel")
    for key in ["ore", "relic", "all", "crystal"]:
        page.locator('[data-a=scanfilter][data-v='+key+']').click()
        assert page.evaluate("""key=>{
          const l=game.ui.land, n=l.env.mineralSites.filter(d=>key==='all'||key===d.commodity).length;
          return l.filter===key && document.querySelector('#scanStatus').textContent.includes(n?n+' deposit':'No deposits')
            && document.querySelector('[aria-pressed=true][data-a=scanfilter]').dataset.v===key;
        }""", key)
        assert page.evaluate("()=>game.ui.land.sel") == location
    snap("Scan-II")
    page.set_viewport_size({"width":844,"height":390})
    page.locator('[data-a=scanfilter][data-v=ore]').tap()
    assert page.evaluate("""()=>game.ui.land.filter==='ore' && document.querySelector('.land').scrollWidth <=
      document.querySelector('.land').clientWidth""")
    snap("Scan-touch")
    page.set_viewport_size({"width":1120,"height":700})
    page.evaluate("""()=>{
      game.ui.close();game.loadGame();const p=game.player,s=game.mode;
      if(!p.mineralFilter)throw Error('Save missing scanner');
      p.credits=200000;p.cargo={ore:12};
      const st={...s.stations[0].data,shipyard:true};
      // Find a station offering a scout in this deterministic fixture.
      for(let i=1;i<50;i++){
        st.seed=i;game.ui.openStation(st,s,'shipyard');
        if(document.querySelector('[data-a=buyship][data-v=scout]')) break;
      }
    }""")
    review = page.locator('[data-a=buyship][data-v=scout]')
    review.click()
    confirm = page.locator('[data-a=confirmship]')
    assert confirm.is_disabled() and "Unload 2" in page.locator('.refit').inner_text()
    snap("Hull-review")
    page.keyboard.press("Escape")
    page.wait_for_function("()=>game.ui.modal==='station'")
    assert page.evaluate("""()=> {
      const p=game.player;
      if(p.ship.cls!=='fighter'||p.credits!==200000||game.ui.stab!=='shipyard')return false;
      p.cargo.ore=10;window.gun=p.equip.weapon2.id;return true;
    }""")
    review.click()
    confirm.click()
    assert page.evaluate("""()=>{
      const p=game.player,s=game.mode;
      if(p.ship.cls!=='scout'||p.credits!==199100||p.equip.weapon2||!p.inventory.some(i=>i.id===gun)||
        !p.mineralFilter || s.player.throttle!==0)return false;
      game.ui.close();
      const ship=s.spawnGroup({cls:'interceptor',faction:1,n:1,level:2,role:'hostile',
        at:s.player.pos.clone(),disabled:true})[0];
      game.board(s,ship,false);return true;
    }""")
    page.wait_for_function("()=>game.mode.kind==='interior' && game.mode.time>0.1")
    assert page.evaluate("""()=>{
      const f=game.mode;
      f.actors.forEach(a=>a.alive=false);f.me.pos.copy(f.exit.pos);f.doInteract(f.findInteract());
      return true;
    }""")
    claim=page.get_by_text("Claim the",exact=False)
    assert claim.is_disabled()
    assert page.evaluate("""()=>{
      const f=game.mode;
      game.finishBoarding(f,'claim');
      if(game.mode!==f||game.player.boarded!==0||game.player.cargo.ore!==10)return false;
      game.player.cargo.ore=8;game.leaveInterior(f);return true;
    }""")
    snap("Capture-review")
    claim.click()
    assert page.evaluate("""()=> {
      const p=game.player;
      return game.mode.kind==='space' && p.boarded===1 && p.ship.cls==='interceptor' &&
        p.cargo.ore===8 && p.credits===199100 && p.mineralFilter;
    }""")
    assert not errors, errors
    print('PASS fabricator, four mineral modes, pad retention, touch, save, purchase, blocked and successful claim')
    browser.close()
