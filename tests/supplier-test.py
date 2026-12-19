"""Build and serve dist on 8766. Use SUPPLIER_SHOTS for in-game captures."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("SUPPLIER_SHOTS")
if out:
    Path(out).mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("SUPPLIER_TIERS", "0,1,2,missing").split(","):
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

        def scene(name, camera):
            if not out:
                return
            data = page.evaluate("""v=>{
              const f=game.mode,c=f.camera.clone(),vis=f.pmesh.visible;
              f.pmesh.visible=false;c.clear();
              c.position.set(port.center.x+v[0],v[1],port.center.z+v[2]);
              c.lookAt(port.center.x+v[3],v[4],port.center.z+v[5]);
              c.fov=v[6];c.updateProjectionMatrix();
              game.renderFrame(f.scene,c);
              f.pmesh.visible=vis;
              return game.canvas.toDataURL('image/jpeg',.96).split(',')[1]
            }""",camera)
            (Path(out)/(name+'-'+preset+'.jpg')).write_bytes(base64.b64decode(data))

        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Skipper',0);
          const p=game.player;
          p.crew.push({id:'crewA',name:'Sam',role:'engineer',away:true,level:1,seed:16,species:0,faction:null});
          window.survey=()=>{
            const s=game.mode; s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
            s.player.throttle=0;s.player.vel.set(0,0,0);
            if(!game.player.supplierPaint){s.player.hull=s.player.st.hullMax*0.5; s.player.missiles=0;}
            game.ui.landing(s,s.planets[0]);
          };
          window.arrive=()=>{
            game.mode.updateDescent(3);
            const f=game.mode;f.endIntro();
            window.port=f.env.towns[0];
            window.at=(pos,dx=0,dz=0)=>{
              f.me.pos.set(pos.x+dx,f.env.height(pos.x+dx,pos.z+dz),pos.z+dz);
              f.env.collide(f.me.pos,.55);
              return f.findInteract();
            };
            window.use=(...args)=>{
              const it=at(...args);
              if(!it)throw Error('No interaction at '+JSON.stringify(args));
              f.doInteract(it);return it.type;
            };
            if(!f.party.length||port.name!=='Mica Field')throw Error('Landing');
          };
          survey();
        }""")
        shot('survey')
        page.get_by_text("Land near Mica Field", exact=False).tap()
        page.evaluate("()=>arrive()")
        def action(a, v=None):
            node=page.locator(f'[data-a="{a}"]'+(f'[data-v="{v}"]' if v else ''))
            node.first.tap(timeout=18000)

        if tier and preset!='missing':
            page.wait_for_function("()=>game.mode.scene.getObjectByName('kit-kiosk')?.visible")
        else:
            assert page.evaluate("game.mode.scene.getObjectByName('proxy-kiosk').visible")
        assert any(r.endswith('kit-kiosk.glb') for r in requests)==(tier!=0)
        scene('kiosk',[-1.75,2.45,-4.35,-4.4,1.97,-8.65,57])
        scene('plaza',[1.5,3.5,0,-2.25,2.8,-10,60])
        assert page.evaluate("use(port.kiosk,0,1.9)==='supplier'")
        assert "Visitor" in page.locator('.supplier').inner_text()
        assert not page.locator('[data-a="supplier"]').count()
        action('close')
        page.evaluate("""()=>{
          window.p=game.player;
          window.restock=()=>{
            p.cargo.med=1;
            if(use(port.board,0,1.7)!=='dispatch')throw Error('No board');
          };
          restock();
        }""")
        def stock(verb):
            page.locator('[data-a=local][data-v^="'+verb+'/"][data-v$="-supply"]').tap()
        stock('take')
        stock('pay')
        assert page.evaluate('p.standings[port.id].points===3')
        shot('board')
        action('trackSupplier')
        assert page.evaluate('game.mode.trackSupplier===port.id && use(port.kiosk,0,2)==="supplier"')
        shot('registered')
        page.evaluate("""()=>{
          window.original=game.save; window.balance=p.credits; game.save=()=>false;
        }""")
        action('supplier','claim-1')
        assert page.evaluate('p.credits===balance && !p.standings[port.id].claimed')
        page.evaluate('()=>{game.save=original}')
        action('supplier','claim-1')
        action('supplier','stock')
        assert page.evaluate('p.credits===balance+150 && p.cargo.med===2')
        assert page.locator('[data-v="stock"]').is_disabled()
        action('close')
        print(preset,'registered, stock and failed save passed',flush=True)
        page.evaluate("""()=>{
          for(let i=0;i<5;i++){
            p.time+=610;
            restock();
            const id=document.querySelector('[data-a=local][data-v$="-supply"]').dataset.v.split('/')[1];
            for(const op of ['take','pay'])game.ui.handlers.local.call(game.ui,op+'/'+id);
            game.ui.close();
          }
          if(p.standings[port.id].points!==18)throw Error('Progress');
          game.ui.openMenu('factions');
        }""")
        assert 'Reward ready' in page.locator('.supplier-ports').inner_text()
        shot('directory')
        action('trackSupplier')
        page.evaluate('use(port.kiosk,0,1.8)')
        action('supplier','claim-2')
        shot('partner')
        action('supplier','claim-3')
        action('supplier','repair')
        assert page.evaluate("""()=>{
          const ship=game.modes[0].player;
          return ship.hull===ship.st.hullMax && ship.missiles===ship.st.missileCap && p.supplierPaint &&
            p.standings[port.id].claimed===3 && !p.standings[game.mode.env.towns[1].id];
        }""")
        action('close')
        if preset == '1':
            page.evaluate("""()=>{
              const f=game.mode;
              f.me.pos.copy(f.exit.pos);
              game.enterCabin();
              if(!game.mode.env.home)throw Error('Missing crew cabin');
              game.ui.handlers.studio.call(game.ui);
            }""")
            action('style','body/gilt')
            shot('gold')
            action('style','apply')
            assert page.evaluate("p.finishes[p.ship.cls].body==='gilt'")
        page.evaluate("()=>{game.loadGame(); survey();}")
        page.get_by_text("Land near Mica Field",exact=False).tap()
        page.evaluate("()=>{arrive(); use(port.kiosk,0,2)}")
        assert not page.locator('[data-v^="claim-"]').count()
        assert page.evaluate('game.player.standings[port.id].points===18 && game.player.supplierPaint')
        if preset == '1':
            assert page.evaluate('game.player.finishes[game.player.ship.cls].body==="gilt"')
        page.set_viewport_size({"width":812,"height":375})
        action('supplier','stock')
        assert page.locator('[data-v="stock"]').is_disabled()
        action('close')
        page.evaluate("""()=>{
          game.player.rep[port.faction]=-40;use(port.kiosk,0,1.8);
          if(game.ui.modal)throw Error('Hostile access');
        }""")
        assert not errors,errors
        print("PASS",preset,"kiosk, tiers, rewards, services, reload, hostility and touch",flush=True)
        page.close()
    browser.close()
