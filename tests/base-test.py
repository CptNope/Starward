"""Build and serve dist on 8766. Use BASE_SHOTS for in-game captures."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("BASE_SHOTS")
if out:
    Path(out).mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("BASE_TIERS", "0,1,2,missing").split(","):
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
          game.ui.close(); game.newGame('STARWARD','Builder',0);
          const s=game.mode, p=game.player;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          p.parts=15;p.cargo={ore:12};
          game.land(s,s.planets[0].data);game.mode.endIntro();
        }""")
        page.keyboard.press("n")
        page.wait_for_selector('[data-a="site"]')
        action("site")
        initial = page.evaluate('({...game.ui.draft.site})')
        action("site","rotate")
        assert page.evaluate('game.ui.draft.site.turn') == (initial['turn']+1)%4
        action("site","east")
        assert page.evaluate('game.ui.draft.site.x') == initial['x']+4
        action("site","reset")
        assert page.evaluate('game.ui.draft.site') == initial
        shot("site")
        action("close")
        assert page.evaluate("!game.ui.draft && !game.mode.env.base && game.player.parts===15")
        page.evaluate("game.ui.openMenu('bases')")
        action("site")
        action("placebase")
        print(preset, 'placed', page.evaluate('game.mode.env.base'),flush=True)
        enter = """()=>{
          const f=game.mode, e=f.env,b=e.base;
          if(!b||!e.shelter) throw Error('missing base');
          const local=(x,y,z)=>e.shelter.localToWorld(f.me.pos.clone().set(x,y,z));
          const wall=local(4.8,1.5,0),door=local(0,1.5,4.9);
          if(!e.blocksShot(wall)||e.blocksShot(door)) throw Error('cover');
          for(let i=9;i>0;i-=.22){
            const target=local(0,0,i);
            f.me.pos.copy(target);f.me.pos.y=e.height(target.x,target.z);
            e.collide(f.me.pos,.5);
            if(Math.hypot(f.me.pos.x-target.x,f.me.pos.z-target.z)>.01)throw Error('door obstructed');
          }
          const it=f.findInteract();
          if(it?.type!=='base')throw Error('missing prompt');
          f.doInteract(it);
        }"""
        page.evaluate(enter)
        assert page.evaluate("game.mode.env.base && game.mode.trackBase")
        for m in ["vault","solar","drill"]:
            action("upgrade",m)
        assert page.evaluate('game.player.parts===4 && game.player.cargo.ore===0')
        page.evaluate("game.player.time+=900")
        page.evaluate("game.ui.openMenu('bases')")
        action('collect')
        action('store','cargo/ore/all')
        gear = page.evaluate("game.player.inventory[0]")
        action('store','gear/'+gear['id'])
        assert page.locator('[data-a="scrapbase"]').is_disabled()
        assert page.evaluate("game.mode.env.base.cargo.ore===8")
        detailed = preset in ("1","2")
        if detailed:
            page.wait_for_function("""()=>['solar','drill','vault'].every(id=>
              game.mode.env.shelter.getObjectByName('kit-'+id)?.visible)""")
        else:
            assert page.evaluate("""['solar','drill','vault'].every(id=>
              game.mode.env.shelter.getObjectByName('proxy-'+id)?.visible)""")
        for m in ["vault","solar","drill"]:
            assert any(r.endswith('kit-'+m+'.glb') for r in requests) == (tier!=0)
        shot('storage')
        scene("outside",[12,10,18,0,2,0,47])
        scene("inside",[1.1,2.2,4.45,-1.15,1.67,-3.1,68])
        page.reload()
        page.wait_for_function('()=>window.game && game.ui')
        action('continue')
        page.wait_for_function('()=>game.mode?.kind==="space"')
        page.evaluate("""()=>{
          const s=game.mode;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          game.ui.landing(s,s.planets[0])
        }""")
        action('landgo','base')
        page.evaluate("""()=>{
          if(game.mode.kind==='space')game.mode.updateDescent(3);
          const f=game.mode;f.endIntro();
          const b=f.env.base,pad=f.env.pad;
          if(!b.drill || !f.trackBase || Math.hypot(b.x-pad.x,b.z-pad.z)<62)throw Error('unsafe return');
          game.ui.openMenu('bases');
        }""")
        assert not page.locator('[data-a="take"]').count()
        action('routebase')
        assert not page.evaluate("game.mode.trackBase")
        page.evaluate("game.ui.openMenu('bases')")
        action('close')
        page.evaluate(enter)
        page.evaluate("()=>{ window.save=game.save; game.save=()=>false }")
        action('take','cargo/ore')
        assert page.evaluate('game.mode.env.base.cargo.ore===8 && !game.player.cargo.ore')
        page.evaluate("()=>{ game.save=window.save }")
        action('take','cargo/ore/all')
        action('take','gear/'+gear['id'])
        assert page.evaluate("game.player.inventory.at(-1)") == gear
        action('scrapbase')
        action('dlg','0')
        assert page.evaluate('!!game.mode.env.base')
        action('scrapbase')
        action('dlg','1')
        assert page.evaluate("""!game.mode.env.base && !game.mode.env.shelter &&
          game.player.cargo.ore===8 && game.player.parts===15 &&
          !Object.keys(JSON.parse(localStorage.getItem('starward-save-v1')).player.bases).length""")
        assert not errors, errors
        print("PASS",preset,"placement, protection, transfers, upgrades, reload, teardown",flush=True)
        page.close()
    browser.close()
