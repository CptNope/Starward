"""Exercise real flight, landing, boarding and departure on the served build."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for tier, missing in [(1, False), (0, False), (1, True), (2, False)]:
        page = browser.new_page(viewport={"width":960,"height":600}, device_scale_factor=.58)
        errors, failed = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        if missing:
            def abort(route):
                failed.append(route.request.url)
                route.abort()
            page.route("**/*.glb", abort)
        page.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
            {quality:%d,autoQuality:false,bloom:false}))""" % tier)
        page.goto(os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html"))
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Captain',0);
          const s=window.S=game.mode;
          s.ships=[s.player]; s.signals=[]; s.spawnTimer=s.signalTimer=1e6;
          s.player.throttle=0; s.viewMode=1; s.prepareCockpit();
          const {scene}=s.cockpit;
          s.stickRoll=.8; s.stickPitch=.75; s.stickYaw=-.6; s.player.throttle=.8;
          s.prepareCockpit();
          if(scene.getObjectByName('Roll').rotation.z>-.6 ||
            scene.getObjectByName('Gimbal').rotation.z>-.18 ||
            scene.getObjectByName('Pitch').rotation.x<.5 ||
            scene.getObjectByName('throttle').position.y< -4.1) throw Error('controls');
          const gun=s.player.mesh.userData.guns[0];
          s.firePlayerGuns();
          if(gun.elapsed!==0) throw Error('recoil');
          gun.elapsed=.2;
          s.player.throttle=0;
          game.land(s,s.planets[0].data);
          const f=window.F=game.mode, e=f.env, ship=e.shipMesh;
          if(!f.intro || ship.position.y<e.shipRest+50)throw Error('descent');
          f.updateIntro(2.1);
          const rig=ship.userData.parking;
          if(rig.hatch.progress || rig.ramp.rotation.x || rig.legs[0].arm.rotation.z>.45)
            throw Error('gear first');
          f.updateIntro(1.4);
          if(f.intro || rig.hatch.progress!==1 || Math.abs(ship.position.y-e.shipRest)>.001)
            throw Error('not parked');
          const yaw=ship.rotation.y;
          f.yaw=yaw;
          let last=-Infinity;
          for(let z=9;z>=4.25;z-=.1) {
            const p=f.me.pos;
            p.set(e.pad.x+Math.sin(yaw)*z,e.padY+.62,e.pad.z+Math.cos(yaw)*z);
            e.collide(p,.55);
            p.y=e.height(p.x,p.z);
            if(p.y<last-.001) throw Error('ramp discontinuity');
            last=p.y;
          }
          if(last<e.padY+2 || f.findInteract()?.type!=='exit')throw Error('ramp access');
          game.enterCabin();
          const c=game.mode;
          if(!c.env.home)throw Error('boarding');
          const doors=c.env.pressure.doors, d=doors[0];
          c.me.pos.set(0,0,d.frame.position.z);
          c.env.update(.05,c);
          if(d.progress!==1) throw Error('portal closed on player');
          c.me.pos.z=c.env.plan.aft-1;
          const rotor=c.scene.getObjectByName('Rotor'), before=rotor.quaternion.clone();
          for(let i=0;i<14;i++) c.env.update(.05,c);
          if(d.progress || rotor.quaternion.angleTo(before)<.1)throw Error('cabin mechanisms');
          game.leaveCabin(c,false);
          if(game.mode!==f || ship.userData.parking!==rig)throw Error('lost surface');
          f.doInteract(f.findInteract());
          f.updateIntro(.92);
          if(!f.intro?.done || rig.hatch.progress!==0 || rig.tongue.position.z>.01 ||
            rig.legs[0].arm.rotation.z>.46)throw Error('retraction order');
          f.updateIntro(2);
          if(game.mode!==s || game.modes.length!==1)throw Error('departure');
        }""")
        if missing:
            assert failed
        assert not errors, errors
        print("PASS",tier,missing,"controls, gear, ramp, cabin doors, ventilation and launch")
        page.close()
    browser.close()
