"""Surface happenings: meteor showers, crash landings, apex predators, camp raids, lightning storms.
Serve dist on 8766. HAP_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("HAP_SHOTS")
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
      {quality:1,autoQuality:false,bloom:true,flight:'classic',footView:0}))""")
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{game.ui.close(); game.newGame('HAPPEN','Captain',0); clearTimeout(game.welcome);
      const s=game.mode; game.land(s,s.planets[0].data); window.F=game.mode; F.endIntro?.();}""")

    # The scheduler fires on its own after the first minute or so.
    res = page.evaluate("""()=>{ const m=F; m.me.hp=m.ps.hpMax; for(let i=0;i<2400 && !m.happening;i++){ m.me.hp=m.ps.hpMax; m.update(0.05);} return {type:m.happening?.type}; }""")
    assert res['type'], res
    page.evaluate("()=>{F.happening.over=true; F.env.storm=1;}")

    for kind in ['meteors', 'crash', 'apex', 'raid', 'storm']:
        res = page.evaluate("""kind=>{
          const m=F, P=game.player, cr=P.credits, cargo=JSON.stringify(P.cargo), items=P.inventory.length;
          P.cargo={}; for(const a of m.actors) if(a.team==='h'){a.alive=false;a.mesh.visible=false;}
          const H=m.startHappening(kind);
          if(!H || H.over) return {err:'did not start'};
          let shot=false;
          for(let i=0;i<4000 && !H.over;i++){
            m.me.hp=m.ps.hpMax; m.me.shield=m.ps.pShieldMax; m.update(0.05);
            if(kind==='storm' && H.t>3 && !shot){ shot=true; window.__stormFog=m.scene.fog.far; }
            // Do what a player would.
            for(const p of m.env.pois) if((p.kind==='meteorite'||p.kind==='fulgurite') && !p.used && (kind!=='storm' || H.left<=0)) m.doInteract({type:'poi',poi:p});
            if(H.crates) for(const c of H.crates) if(!c.opened){ c.locked=0; m.me.pos.copy(c.pos); m.doInteract({type:'crate',c}); }
            if(H.apex?.alive && H.t>2) H.apex.hit(1e7,'kinetic',{owner:m.me});
            if(H.raiders && H.t>2) for(const a of H.raiders) if(a.alive) a.hit(1e7,'kinetic',{owner:m.me});
          }
          return {over:H.over, label:H.label, cr:P.credits-cr, cargo:JSON.stringify(P.cargo), items:P.inventory.length-items, storm:m.env.storm, fog:window.__stormFog};
        }""", kind)
        assert res.get('over'), (kind, res)
        if kind in ('meteors', 'storm'):
            assert res['cargo'] != '{}' or kind == 'storm', (kind, res)
        if kind in ('apex', 'raid'):
            assert res['cr'] > 0, (kind, res)
        if kind == 'crash':
            assert res['items'] > 0 or res['cr'] > 0, (kind, res)
        if kind == 'storm':
            assert res['storm'] == 1, res
        print(kind, 'ok', res['cargo'], res['cr'])

    # Next up shows a running happening, and its HUD marker exists.
    res = page.evaluate("""()=>{const m=F; m.startHappening('apex'); for(let i=0;i<5;i++) m.update(0.05); game.ui.nextUpCache=null; game.ui.nextUp();
      return document.querySelector('#nextup').textContent}""")
    assert 'Apex predator' in res, res
    if out:
        page.evaluate("()=>{const m=F; m.happening.over=true; m.startHappening('storm'); for(let i=0;i<120;i++) m.update(0.05); }")
        page.wait_for_timeout(800)
        page.screenshot(path=str(Path(out) / 'storm.jpg'), quality=88)
    assert not errors, errors
    print('PASS scheduler, meteor shower, crash landing, apex predator, camp raid, lightning storm, next up')
    browser.close()
