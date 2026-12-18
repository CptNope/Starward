"""Serve dist on 8766 and run with Chrome and Playwright."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for tier in (1, 0):
        page = browser.new_page(viewport={"width": 960, "height": 600}, device_scale_factor=.65)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
          {quality:%d,autoQuality:false,bloom:false,footView:1}))""" % tier)
        page.goto(os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html"))
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Captain',0);
          game.land(game.mode,game.mode.planets[0].data);
          const m=window.F=game.mode; m.endIntro(); m.yaw=0;
          for(const a of m.actors){a.alive=false;a.mesh.visible=false}
          m.me.pos.set(m.env.pad.x+9,m.env.padY+.62,m.env.pad.z);
          const w=window.W=m.ps.weapons[0];
          if (m.ps.weapons.length===1) m.ps.weapons.push({...w,base:'Longrifle',id:'spare'});
          window.spawn=()=>m.addActor({kind:'npc',team:'h',level:1,hp:12,
            pos:m.me.pos.clone().setZ(m.me.pos.z-1.55),
            npc:{seed:5,species:0,role:'soldier',weapon:w,faction:null}});
        }""")
        if tier:
            page.wait_for_function("()=>F.pmesh.userData.motion")
        page.mouse.move(480,300)
        page.mouse.down()
        page.wait_for_function("()=>W._mag<W.weapon.mag")
        page.mouse.up()
        page.keyboard.press('r')
        page.wait_for_function("()=>F.reloadPhase>.1")
        assert page.evaluate("F.fp && Math.abs(F.viewGun.rotation.z)>.015")
        page.keyboard.press('2')
        page.wait_for_function("()=>F.wIdx===1")
        assert page.evaluate("!F.reloading && W._mag<W.weapon.mag")
        page.keyboard.press('1')
        page.wait_for_function("()=>F.wIdx===0")
        page.keyboard.press('r')
        page.wait_for_function("()=>W._mag===W.weapon.mag && !F.reloading")
        page.evaluate("""()=>{
          const a=window.enemy=spawn();
          a.stationary=true; a.reaction=a.cool=1e5;
          a.hit(1,'kinetic',null);
          if (!a.mesh.userData.pose.hit) throw Error('hit reaction');
          window.xp=0;
          const original=game.addXP.bind(game);
          game.addXP=(...args)=>{xp++;original(...args)};
        }""")
        page.keyboard.press('f')
        page.wait_for_function("()=>F.bashPhase>0 && F.bashPhase<.44")
        assert page.evaluate("enemy.alive")
        page.wait_for_function("()=>!enemy.alive")
        assert page.evaluate("""()=>{
          enemy.hit(50,'kinetic',{owner:F.meProxy});
          return xp===1 && W._mag===W.weapon.mag && !F.actors.includes(enemy)
            && enemy.mesh.parent===F.scene && F.fallen.length===1;
        }""")
        page.evaluate("""()=>{
          const second=spawn();
          second.mesh.rotation.y=0;
          second.hit(1e4,'kinetic',{owner:F.meProxy});
          if(F.fallen.at(-1).clip!=='DeathFront')throw Error('direction');
          const critter=F.addActor({kind:'creature',name:'Wildlife',team:'h',level:1,seed:55,
            pos:F.me.pos.clone()});
          critter.hit(1e5,'kinetic',null);
          for(let i=0;i<90;i++)F.update(.05);
          if(F.fallen.length || enemy.mesh.parent || critter.mesh.parent)throw Error('cleanup');
          F.playerHit(1e6,'kinetic');
        }""")
        assert page.evaluate("F.death && F.pmesh.visible && !F.viewGun.visible && !F.me.alive")
        page.wait_for_function("()=>game.ui.modal==='death'")
        assert page.evaluate("F.death.age>=1.2 && game.settings.footView===1")
        page.locator('[data-a=respawn]').click()
        page.wait_for_function("()=>game.mode.kind==='space'")
        assert not errors, errors
        print("PASS", tier, "fire, reload, swap, bash, hit, death, cleanup and respawn")
        page.close()
    browser.close()
