"""Serve dist on 8766. Use STUDIO_SHOTS for captures and STUDIO_TIERS to select presets."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("STUDIO_SHOTS")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("STUDIO_TIERS", "0,1,2,missing").split(","):
        tier = 1 if preset == "missing" else int(preset)
        page = browser.new_page(viewport={"width": 1140, "height": 710}, has_touch=True,
                                device_scale_factor=1 if out else .58)
        page.set_default_timeout(60000)
        errors, downloads = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if "Shader Error" in m.text else None)
        page.on("request", lambda r: downloads.append(r.url) if "/kit-prism" in r.url else None)
        if preset == "missing":
            page.route("**/*.glb", lambda r: r.abort())
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({flight:'classic',quality:" +
                             str(tier) + ",autoQuality:false,bloom:true}))")
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Captain',0);
          const s=window.space=game.mode;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          s.player.throttle=0;s.player.vel.set(0,0,0);
          window.paint=()=>space.player.mesh.userData.paint;
          window.glow=()=>game.mode.scene.getObjectByName('Cabin lighting').material.color.getHex();
          window.style=()=>game.player.finishes?.fighter;
          window.save=()=>localStorage.getItem('starward-save-v1');
          window.oldSave=save();
          game.enterCabin();
          window.before=glow();
          game.ui.cabinBench();
        }""")
        if tier and preset != "missing":
            page.wait_for_function("()=>game.mode.scene.getObjectByName('kit-prism')")
        else:
            assert page.evaluate("()=>game.mode.scene.getObjectByName('proxy-prism').visible")

        def pick(v):
            page.locator('[data-a=style][data-v="' + v + '"]').click()

        def drawn():
            page.wait_for_function("""()=>document.querySelector('.proof canvas')?.getContext('2d')
                .getImageData(400,270,1,1).data[3]===255""")
            return page.locator(".proof canvas").evaluate("c=>c.toDataURL()")

        def shot(name):
            if out:
                page.wait_for_function("()=>!document.querySelector('#toasts .toast')")
                Path(out).mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(Path(out)/(name+"-"+preset+".jpg")),quality=91)

        page.get_by_text("Hull paint & cabin lights", exact=True).click()
        initial = drawn()
        pick('body/lagoon')
        assert page.locator('[data-v="apply"]').is_disabled()
        assert drawn() != initial
        pick('reset')
        assert page.evaluate("()=>game.ui.design.draft.body==='stock'")
        pick('body/ember')
        assert drawn() != initial
        pick('angle/1')
        pick('tab/trim')
        pick('trim/sun')
        drawn()
        shot("paint")
        pick('tab/light')
        standard = drawn()
        pick('light/violet')
        pick('level/low')
        assert drawn() != standard
        shot("lights")
        page.get_by_text("Cancel", exact=True).click()
        assert page.evaluate("()=>!style() && paint()==='stock/stock' && glow()===before && save()===oldSave")
        page.evaluate("""()=>{
          const p=game.player;
          if(game.ui.upgradeGear(p.equip.engine)||p.career)throw Error('Failed upgrade credited');
          p.parts=500;p.credits=500000;
          if(!game.ui.upgradeGear(p.equip.engine)||p.career.craft!==1)throw Error('Craft credit');
          const m={title:'Proof',reward:{credits:1,xp:1,rep:0}};
          p.missions.push(m); game.completeMission(m);game.completeMission(m);
          if(p.career.jobs!==1)throw Error('Contract credit');
          game.leaveCabin(game.mode,false);
          game.land(space,space.planets[0].data);
          const f=window.surface=game.mode; f.endIntro();
          f.me.pos.copy(f.exit.pos);f.me.pos.z+=7;
          game.enterCabin();game.ui.openMenu('career');
        }""")
        assert page.evaluate("()=>game.player.career.biomes.length===1")
        assert page.locator(".biomelog .up").count() == 1
        shot("career")
        page.locator("[data-a=studio]").click()
        page.set_viewport_size({"width": 812, "height": 375})
        page.locator('[data-v="body/lagoon"]').tap()
        pick('tab/trim')
        pick('trim/copper')
        pick('tab/light')
        pick('light/dusk')
        pick('level/high')
        drawn()
        shot("touch")
        assert page.evaluate("()=>document.querySelector('.studio').scrollWidth<=innerWidth")
        page.locator('[data-v="apply"]').tap()
        assert page.evaluate("""()=>{
          const saved=JSON.parse(save()).player;
          return !game.ui.modal && style().level==='high' && saved.finishes.fighter.light==='dusk' &&
            glow()!==before && paint()==='lagoon/copper' && surface.env.shipMesh.userData.paint===paint() &&
            surface.env.shipMesh.userData.engines[0].material.opacity===.12;
        }""")
        if out:
            page.set_viewport_size({"width": 1140, "height": 710})
            page.evaluate("()=>{game.ui.cabinBench()}")
            page.get_by_text("Hull paint & cabin lights", exact=True).click()
            drawn()
            shot("unlocked")
            page.get_by_text("Cancel", exact=True).click()
        page.evaluate("()=>game.loadGame()")
        assert page.evaluate("""()=>{
          const p=game.player;
          if(game.mode.player.mesh.userData.paint!=='lagoon/copper'||p.career.craft!==1)return false;
          if(!game.buyShip('scout')||game.mode.player.mesh.userData.paint!=='stock/stock')return false;
          return game.buyShip('fighter') && game.mode.player.mesh.userData.paint==='lagoon/copper';
        }""")
        if tier and preset != "missing":
            assert page.evaluate("()=>!!game.mode.player.mesh.userData.hero")
        if not tier:
            assert not downloads
        assert not errors, errors
        print('PASS', preset, 'paint, lights, cancel, unlocks, parked hull, touch, reload and transfer', flush=True)
        page.close()
    browser.close()
