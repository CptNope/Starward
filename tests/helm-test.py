"""Flight deck and cabin integration. Serve dist on port 8766 after building."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
setup = """() => {
  game.ui.close(); game.newGame('STARWARD','Captain',0);
  const s = window.space = game.mode, p = s.player;
  // Isolate the stationary flight fixture from random pirate ambushes after launch.
  s.ships = [p]; s.signals = []; s.spawnTimer = s.signalTimer = 1e6;
  p.vel.set(0,0,0); p.throttle=0;
  window.at = (x,z) => {
    const m = game.mode;
    m.me.pos.set(x,0,z); m.env.collide(m.me.pos, m.me.radius);
    return m.findInteract()?.id;
  };
  window.use = (x,z) => {
    at(x,z);
    const m=game.mode;
    m.doInteract(m.findInteract());
  };
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("HELM_TIERS", "0,1,missing").split(","):
        touch = preset == "0"
        page = browser.new_page(viewport={"width": 844, "height": 390}, has_touch=touch,
                                is_mobile=touch, device_scale_factor=0.65)
        errors, requests = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda req: requests.append(req.url) if "/kit-" in req.url else None)
        if preset == "missing":
            page.route("**/kit-*.glb", lambda r: r.abort())
        page.set_default_timeout(45000)
        tier = 1 if preset == "missing" else int(preset)
        page.add_init_script("localStorage.setItem('starward-settings', JSON.stringify({quality:" + str(tier) +
                             ",flight:'classic',autoQuality:false,bloom:true}))")
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate(setup)
        if touch:
            page.evaluate("()=>game.touch.activate()")
            page.locator("[data-t=view]").tap()
        else:
            page.keyboard.press("KeyV")
        page.wait_for_function("()=>space.seated && game.helmPass.enabled")
        assert page.evaluate("""()=> {
          const p=space.player;
          const handle=space.cockpit.scene.getObjectByName('throttle');
          const idle=handle.position.y;
          p.throttle=1; space.prepareCockpit();
          if(handle.position.y<=idle || handle.position.y>-3.6) return false;
          p.throttle=0; space.prepareCockpit();
          p.mesh.rotateZ(2.3); space.updateCamera(.05);
          return !p.mesh.visible && space.camera.quaternion.angleTo(p.quat)<1e-6 &&
            space.camera.position.distanceTo(p.mesh.userData.cockpit.clone().applyQuaternion(p.quat).add(p.pos))<.001;
        }""")
        # Exercise each guard before returning to stationary flight.
        page.evaluate("""()=> {
          for(const [obj,k,v] of [[space.player,'throttle',.2],[space,'cruiseOn',true],[space,'cruise',.5],
              [space,'jumpSpool',{}],[space,'descent',{}],[space,'scan',{}],[space.player,'lastHit',space.time],
              [space,'enemiesNear',()=>true],[space.player,'vel',space.player.forward().multiplyScalar(8)]]) {
            const old=obj[k]; obj[k]=v; game.enterCabin(); obj[k]=old;
            if(game.mode!==space)throw Error('Unsafe entry '+k);
          }
          window.heading=space.player.quat.clone();
          game.player.cargo={ore:3,med:1}; game.player.parts=100;
          game.player.crew.push({name:'Ada',species:0,role:'engineer',level:1,seed:14});
        }""")
        if touch:
            page.locator("[data-t=cabin]").tap()
        elif preset == "missing":
            page.evaluate("""()=>{window.pad={axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===12,value:0}))};
              navigator.getGamepads=()=>[pad]}""")
        else:
            page.keyboard.press("KeyB")
        page.wait_for_function("()=>game.mode.kind==='cabin'")
        if preset == "missing":
            page.evaluate("()=>pad.buttons[12].pressed=false")
        if tier and preset != "missing":
            page.wait_for_function("""()=>['seat','bunk','stick'].every(id=>game.mode.scene.getObjectByName('kit-'+id))""")
        else:
            assert page.evaluate("""()=>['seat','bunk','stick'].every(id=>game.mode.scene.getObjectByName('proxy-'+id).visible)""")
        assert page.evaluate("""()=> {
          const m=game.mode;
          window.paused=space.time;
          m.fp=true; m.updateCamera(.05);
          if (!m.scene.getObjectByName('crew-14') || m.viewGun.visible || m.ps.weapons.length || m.actors.length || m.crates.length || m.pmesh.userData.gun) return false;
          for(let z=-5.5;z<9;z+=.2) { at(0,z); if(Math.abs(m.me.pos.z-z)>.01) return false; }
          return at(0,-6)==='helm' && at(0,8)==='hatch' && at(-2,3.5)==='locker' &&
            at(2,3.5)==='cargo' && at(-2,-.5)==='bunk' && at(2,-.5)==='bench';
        }""")
        if touch:
            page.locator("[data-b=use]").tap()
        elif preset == "missing":
            page.evaluate("()=>pad.buttons[1].pressed=true")
        else:
            page.keyboard.press("KeyE")
        page.wait_for_function("()=>game.ui.modal==='dialog'")
        if preset == "missing":
            page.evaluate("()=>pad.buttons[1].pressed=false")
        assert page.evaluate("""()=> {
          const P=game.player, bag=P.inventory;
          P.inventory=Array(40).fill(bag[0]);
          game.ui.cabinBench();
          const full=game.ui.dlgButtons[1];
          full.fn();
          P.inventory=bag; game.ui.cabinBench();
          return full.disabled && P.cargo.med===1;
        }""")
        page.get_by_text("Refine 2 raw ore", exact=False).click()
        assert page.evaluate("()=>game.player.parts===101 && game.player.cargo.ore===1 && game.ui.dlgButtons[0].disabled")
        page.locator("[data-a=dlg][data-v='1']").click()
        assert page.evaluate("()=>game.player.cargo.med===0 && game.ui.dlgButtons[1].disabled")
        page.get_by_text("Fit survey lens", exact=False).click()
        assert page.evaluate("()=>game.player.surveyLens && game.player.parts===100")
        assert page.get_by_text("Fit survey lens", exact=False).count() == 0
        page.get_by_text("Upgrade equipped gear", exact=True).click()
        page.locator("[data-a=dlg][data-v='0']").click()
        assert page.evaluate("""()=> {
          const player=JSON.parse(localStorage.getItem('starward-save-v1')).player;
          if(player.equip.weapon1.tier!==2 || player.parts!==71 || player.credits>=2500) return false;
          game.ui.close(); use(0,-6);
          return game.mode===space && space.time===paused && space.player.throttle===0 &&
            heading.angleTo(space.player.quat)<1e-5 && game.player.boarded===0;
        }""")
        print(preset, "helm, guards, routes, controls and workshop passed")
        page.evaluate("""()=> {
          game.dock(space,space.stations[0].data);
          game.ui.openStation(game.ui.station,space,'services');
          game.player.crew[0].injured=true;
        }""")
        page.locator("[data-a=cabin]").click()
        assert page.evaluate("""()=>{use(0,8);return game.ui.modal==='station' && game.ui.stab==='services' &&
          game.player.crew[0].injured && game.mode===space}""")
        page.evaluate("""()=> {
          game.ui.close(); space.beginLanding(space.planets[0]);
          if(!game.ui.land.env.mineralSites.length || !game.ui.overlay.textContent.includes('Gold circles'))
            throw Error('Missing mineral survey');
          game.ui.close();game.land(space,space.planets[0].data);
          const f=window.surface=game.mode; f.endIntro();
          game.enterCabin(); if(game.mode!==f)throw Error('Hatch too far');
          f.me.pos.copy(f.exit.pos); f.me.pos.z+=7;
          f.me.hp=f.ps.hpMax*.45; f.me.shield=f.ps.pShieldMax*.2;
          f.deposits[0].remaining=2; window.deposit=f.deposits[0];
          game.enterCabin(); const m=game.mode;
          if(m.kind!=='cabin'||Math.abs(m.me.hp/m.ps.hpMax-.45)>.001)throw Error('Vitals on entry');
          m.useMedkit(); const fraction=m.me.hp/m.ps.hpMax;
          use(0,8);
          if(game.mode!==f || f.deposits[0]!==deposit || deposit.remaining!==2 ||
            Math.abs(f.me.hp/f.ps.hpMax-fraction)>.001 || Math.abs(f.me.shield/f.ps.pShieldMax-.2)>.001)
            throw Error('Surface state lost');
          game.enterCabin(); use(0,-6);
          if (!f.intro?.done) throw Error('Missing launch');
          f.endIntro();
          if(game.modes.length!==1 || game.mode!==space || game.player.landed!==1) throw Error('Launch');
        }""")
        print(preset, "station return, landed hatch, vitals and launch passed")
        if preset == "0":
            counts = page.evaluate("""async()=>{
              const samples=[];
              for(let i=0;i<20;i++) {
                game.enterCabin();
                if(game.mode.kind!=='cabin') throw Error('Cycle '+i+' '+game.ui.modal+' '+document.querySelector('#toasts').textContent);
                await new Promise(requestAnimationFrame);
                use(0,8); await new Promise(requestAnimationFrame);
                const {geometries,textures}=game.renderer.info.memory;
                samples.push([geometries,textures]);
              }
              return samples;
            }""")
            print("GPU objects after first and last return", counts[0], counts[-1])
            assert counts[1] == counts[-1], counts
            assert not requests, requests
        assert page.evaluate("""()=> {
          space.cycleView(); game.renderFrame(space.scene,space.camera);
          if(!space.player.mesh.visible || game.helmPass.enabled) return false;
          game.player.credits=1e6; game.buyShip('freighter');
          space.viewMode=1; game.renderFrame(space.scene,space.camera);
          if(space.cockpit.cls!=='freighter') return false;
          game.save(false);game.loadGame();
          return game.mode.kind==='space' && game.player.surveyLens && game.player.equip.weapon1.tier===2;
        }""")
        assert not errors, errors
        print(preset, "camera exit, hull swap and reload passed")
        page.close()
    browser.close()
