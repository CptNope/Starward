"""Build and serve dist on 8766. Use ROUTE_SHOTS for in-game captures."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("ROUTE_SHOTS")
if out:
    Path(out).mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("ROUTE_TIERS", "0,1,2,missing").split(","):
        tier = 1 if preset == 'missing' else int(preset)
        page = browser.new_page(viewport={"width": 1120, "height": 660}, has_touch=True, device_scale_factor=1 if out else .55)
        errors, requests = [], []
        page.set_default_timeout(60000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: requests.append(r.url) if "/kit-" in r.url else None)
        if preset == 'missing':
            page.route("**/kit-*.glb", lambda r: r.abort())
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({flight:'classic',quality:"+
                             str(tier)+",autoQuality:false,bloom:true}))")
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        if out:
            page.add_style_tag(content="#toasts{display:none!important}")

        def shot(name):
            if out:
                page.screenshot(path=str(Path(out)/(name+'-'+preset+'.jpg')),quality=93)

        def action(a, v=None):
            node = page.locator(f'[data-a="{a}"]' + (f'[data-v="{v}"]' if v else ''))
            node.first.tap(timeout=15000)

        def scene(name, camera):
            if not out:
                return
            data = page.evaluate("""v=>{
              const f=game.mode,c=f.camera.clone(),vis=f.pmesh.visible;
              f.pmesh.visible=false;c.clear();
              const root=f.env.shelter;
              root.updateMatrixWorld();
              const rel=(i)=>root.localToWorld(c.position.clone().set(...v.slice(i,i+3)));
              c.position.copy(rel(0)); c.lookAt(rel(3));
              c.fov=v[6];c.updateProjectionMatrix();
              game.renderFrame(f.scene,c);
              f.pmesh.visible=vis;
              return game.canvas.toDataURL('image/jpeg',.96).split(',')[1]
            }""",camera)
            (Path(out)/(name+'-'+preset+'.jpg')).write_bytes(base64.b64decode(data))

        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Dispatcher',0);
          const s=game.mode,p=game.player;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          p.credits=10000;
          game.ui.openStation(s.stations[0].data,s,'bar');
          const c=game.ui.barNpcs[0];
          c.name='Ren Tao';c.role='engineer';c.species=0;
          game.ui.handlers.hire.call(game.ui,c.id);
          game.ui.close();
          p.parts=2;p.cargo={med:2,ore:8};
          game.land(s,s.planets[0].data);game.mode.endIntro();
          game.ui.openMenu('bases');
        }""")
        action('site','start')
        action('placebase')
        def visit(target):
            page.evaluate("""where=>{
              const f=game.mode,e=f.env,t=where==='base'?e.base:e.towns[where].board;
              f.me.pos.set(t.x,e.height(t.x,t.z),t.z);
              const it=f.findInteract();
              if(it?.type!==(where==='base'?'base':'dispatch'))throw Error('Bad interaction at '+where);
              f.doInteract(it)
            }""",target)

        visit('base')
        action('postMenu')
        action('dlg','0')
        action('store','cargo/ore/all')
        action('store','cargo/med/all')
        action('routePage','routes')
        action('routeOption','interval|300')
        assert page.locator('[data-v="budget|0"]').get_attribute("aria-pressed")=="true"
        shot('plan')
        action('routeStart')
        assert page.evaluate('game.mode.env.base.route.townName==="Mica Field"')
        page.evaluate("""()=>{
          window.b=game.mode.env.base; window.balance=game.player.credits;
          game.player.time=Math.floor(game.player.time)+.9999;
          game.ui.close();
        }""")
        page.wait_for_function("()=>b.route.flight && game.mode.env.shelter.getObjectByName('route-beacon')")
        assert page.evaluate("b.cargo.ore===1 && !b.cargo.med && game.player.credits===balance")
        if preset in ("1","2"):
            page.wait_for_function("()=>game.mode.env.shelter.getObjectByName('kit-beacon')?.visible")
        else:
            assert page.evaluate("game.mode.env.shelter.getObjectByName('proxy-beacon')?.visible")
        assert any(r.endswith('kit-beacon.glb') for r in requests)==(tier!=0)
        scene("roof",[-11,10,15,0,2.6,0,48])
        page.evaluate("""()=>{
          const f=game.mode, p=game.player;
          p.time=b.route.flight.start+15; f.env.watch.update(0);
          if(f.scene.getObjectByName('resupply-pallet').position.y<24)throw Error('Missing shipment');
          p.time=b.route.flight.arrive+.9999;
        }""")
        page.wait_for_function("()=>b.route.runs===1")
        assert page.evaluate("game.player.credits===balance+410 && game.player.deliveries.length===1")
        page.evaluate("""()=>{
          const f=game.mode;
          game.player.time=b.route.deliveredAt+10; f.env.watch.update(0);
          const pallet=f.scene.getObjectByName('resupply-pallet'), drone=f.scene.getObjectByName('resupply-courier');
          if(pallet.position.distanceTo(drone.position)<10)throw Error('Courier failed to unload');
          game.player.time=b.route.next+.9999;
        }""")
        page.wait_for_function("()=>game.player.time>b.route.next+1")
        assert page.evaluate("!b.route.flight && b.cargo.ore===1 && game.player.credits===balance+410")
        visit('base')
        action('routePage','routes')
        assert "Needs stock" in page.locator('.route-box').inner_text()
        action('routeManage')
        assert page.evaluate("b.route.paused")
        page.locator('[data-v^="budget|"][data-a=routeManage]').tap()
        page.locator('[data-v$="|500"][data-a=routeManage]').tap()
        page.locator('[data-v^="resume|"]').tap()
        action('close')
        page.wait_for_function("()=>!!b.route.flight")
        assert page.evaluate("b.route.spent===302 && b.route.remaining===198 && !b.cargo.ore")
        visit('base')
        action('routePage','routes')
        shot("flight")
        assert page.locator('[data-v^="end|"]').is_disabled()
        print(preset,"2 flights, stock and spending checks passed",flush=True)
        page.reload()
        if out:
            page.add_style_tag(content="#toasts{display:none!important}")
        page.wait_for_function("()=>window.game && game.ui")
        action('continue')
        page.wait_for_function("()=>game.mode?.kind==='space'")
        page.evaluate("""()=>{
          const s=game.mode; s.ships=[s.player]; s.signals=[]; s.spawnTimer=s.signalTimer=1e6;
          window.b=Object.values(game.player.bases)[0];window.expected=game.player.credits+410;
          game.player.time=b.route.flight.arrive+.9999;
        }""")
        page.wait_for_function("()=>b.route.runs===2")
        assert page.evaluate("game.player.deliveries.length===2 && game.player.credits===expected && b.route.paid===820")
        page.evaluate("game.ui.openMenu('bases')")
        action('routePage','history')
        action('logKind','Route')
        assert page.locator('.route-entry').count()==2
        assert '+518 cr net' in page.locator('.route-top').last.inner_text()
        shot("history")
        action('routePage','routes')
        page.locator('[data-v^="timing|"]').tap()
        page.locator('[data-v^="cadence|"][data-v$="|1200"]').tap()
        assert page.evaluate('b.route.interval===1200')
        page.locator('[data-v^="log|"]').tap()
        assert page.locator('.route-entry').count()==2
        action('clearLogBase')
        action('routePage','routes')
        page.locator('[data-v^="end|"]').tap()
        assert page.evaluate("!b.route && JSON.parse(localStorage.getItem('starward-save-v1')).player.deliveries.length===2")
        assert not errors,errors
        print("PASS",preset,"route creation, status light, supply cap, reload, remote delivery and history",flush=True)
        page.close()
    browser.close()
