"""Build and serve dist on 8766. Use RESUPPLY_SHOTS for in-game captures."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("RESUPPLY_SHOTS")
if out:
    Path(out).mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("RESUPPLY_TIERS", "0,1,2,missing").split(","):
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
            data = page.evaluate("""([v,delivery])=>{
              const f=game.mode,c=f.camera.clone(),vis=f.pmesh.visible;
              f.pmesh.visible=false;c.clear();
              const root=delivery?window.receiving:f.env.shelter;
              root.updateMatrixWorld();
              const rel=(i)=>root.localToWorld(c.position.clone().set(...v.slice(i,i+3)));
              c.position.copy(rel(0)); c.lookAt(rel(3));
              c.fov=v[6];c.updateProjectionMatrix();
              game.renderFrame(f.scene,c);
              f.pmesh.visible=vis;
              return game.canvas.toDataURL('image/jpeg',.96).split(',')[1]
            }""",[camera,name=="delivery"])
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
        action('dlg','1')
        assert page.evaluate("game.player.crew[0].posting.job==='engineer' && game.mode.env.watch.members.size===1")
        action('postMenu')
        action('dlg','0')
        action('baseTalk')
        assert page.evaluate("game.ui.modal==='dialog'")
        action('dlg','5')
        visit(0)
        order = page.locator('[data-a="local"][data-v$="-resupply"]')
        order.tap()
        assert order.is_disabled()
        shot('contract')
        action('close')
        visit('base')
        assert page.locator('[data-a="sendFreight"]').is_disabled()
        action('store','cargo/ore/all')
        action('store','cargo/med/all')
        if preset in ('1','2'):
            page.wait_for_function("""()=>['courier','freight'].every(id=>
              game.mode.scene.getObjectByName('kit-'+id)?.visible)""")
        else:
            assert page.evaluate("""['courier','freight'].every(id=>
              game.mode.scene.getObjectByName('proxy-'+id)?.visible)""")
        for asset in ('freight','courier'):
            assert any(r.endswith('kit-'+asset+'.glb') for r in requests)==(tier!=0)
        scene('crew',[1.45,2.05,3.85,-1,1.46,-2,63])
        scene('courier',[-11,5.1,8,-5.6,2.12,0,52])
        shot('dispatch')
        action('sendFreight')
        assert page.evaluate("game.player.missions[0].flight.arrive-game.player.missions[0].flight.start===30")
        visit('base')
        assert not page.locator('[data-a="post"]').count()
        assert page.locator('[data-a="take"][data-v="cargo/med"]').is_disabled()
        action('take','cargo/ore/all')
        assert page.evaluate("game.player.cargo.ore===1 && game.mode.env.base.cargo.ore===3")
        print(preset,'dispatch saved',flush=True)
        page.reload()
        page.wait_for_function("()=>window.game && game.ui")
        action('continue')
        page.wait_for_function("()=>game.mode?.kind==='space'")
        page.evaluate("""()=>{
          const s=game.mode;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          s.player.throttle=0;s.player.vel.set(0,0,0);s.player.lastHit=-10;
          game.enterCabin();
          if(game.mode.env.watch.members.size)throw Error('Duplicate crew aboard');
          game.leaveCabin(game.mode,false);
          game.land(s,s.planets[0].data);game.mode.endIntro();
          const f=game.mode, e=f.env, p=game.player;
          if(e.watch.worker!==p.crew[0] || !p.missions[0].flight)throw Error('Lost post');
          p.time=p.missions[0].flight.start+15;
          e.watch.update(0);
          const drone=f.scene.getObjectByName('resupply-courier'), load=f.scene.getObjectByName('resupply-pallet');
          if(drone.position.y<25 || load.position.distanceTo(drone.position)>1.6)throw Error('No freight in flight');
        }""")
        visit(0)
        assert order.is_disabled()
        action('close')
        page.evaluate("""()=>{
          game.player.time+=610;
          game.mode.env.watch.update(0);
          const f=game.mode,t=f.env.towns[0],drop=f.scene.getObjectByName('resupply-pallet');
          if(!drop.visible || Math.hypot(drop.position.x-t.receiving.x,drop.position.z-t.receiving.z)>.01)throw Error('Delivery');
        }""")
        if out:
            page.evaluate("""()=>{
              const f=game.mode,t=f.env.towns[0];
              window.receiving=f.env.shelter.clone(false);
              receiving.position.set(t.receiving.x,f.env.height(t.receiving.x,t.receiving.z),t.receiving.z);
              receiving.rotation.set(0,t.yaw,0);
            }""")
            scene('delivery',[-4,4.5,7,0,2,0,52])
        visit(1)
        assert not page.locator('[data-v^="pay/"][data-v$="-resupply"]').count()
        action('close')
        visit(0)
        page.evaluate("""()=>{
          const p=game.player;
          window.before=p.credits;window.reward=p.missions[0].reward.credits;
          window.origSave=game.save; game.save=()=>false;
        }""")
        order.tap()
        assert page.evaluate("game.player.credits===before && game.mode.env.base.cargo.med===2 && game.player.missions.length===1")
        page.evaluate("()=>{game.save=window.origSave}")
        order.tap()
        assert not order.count()
        assert page.evaluate("""()=>{
          const p=game.player,b=game.mode.env.base;
          return p.credits===before+reward && !p.missions.length && p.crew[0].fieldXP===15 &&
            p.career.jobs===1 && p.deliveries.length===1 && p.deliveries[0].kind==='Contract' &&
            p.deliveries[0].credits===reward && !b.cargo.med && !b.cargo.ore && p.cargo.ore===1
        }""")
        action('close')
        visit('base')
        action('post')
        assert page.evaluate("""!game.player.crew[0].posting && !game.mode.env.watch.members.size &&
          !JSON.parse(localStorage.getItem('starward-save-v1')).player.crew[0].posting""")
        assert not errors,errors
        print('PASS',preset,'hire, post, dispatch, reservation, reload, arrival, failed save, payment, recall',flush=True)
        page.close()
    browser.close()
