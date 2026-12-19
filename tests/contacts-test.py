"""Run against dist on port 8766 with Chrome and Playwright."""
from playwright.sync_api import sync_playwright
import os

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for tier, missing in [(1, False), (0, False), (1, True), (2, False)]:
        page = browser.new_page(viewport={"width": 960, "height": 600}, device_scale_factor=.7)
        errors, failures = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        if missing:
            def abort(route):
                failures.append(route.request.url)
                route.abort()
            page.route("**/character-*.glb", abort)
        page.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
            {quality:%d,autoQuality:false,bloom:false,footView:%d}))""" % (tier, int(missing or tier==2)))
        page.goto(os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html"))
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Captain',0);
          game.land(game.mode,game.mode.planets[0].data);
          const m=window.F=game.mode;
          m.endIntro();
          for(const a of m.actors){a.alive=false; a.mesh.visible=false}
          const b=window.B=m.env.ledges[0];
          if(!b) throw Error('No climbable edge');
          window.stage=()=>{
            m.yaw=0; m.me.velY=0; m.me.onGround=true;
            m.me.pos.set((b.minX+b.maxX)/2,b.top-1.35,b.maxZ+.55);
          };
          stage();
        }""")
        if tier and not missing:
            page.wait_for_function("()=>!!F.pmesh.userData.motion")
        if missing:
            page.wait_for_function("()=>performance.getEntriesByType('resource').some(r=>r.name.includes('character-'))")
            assert failures
        assert page.evaluate("!!F.pmesh.userData.motion") == bool(tier and not missing)
        page.keyboard.press("Space")
        page.wait_for_function("()=>F.climb?.progress>0")
        assert page.evaluate("!F.me.onGround && !F.viewGun.visible && !F.pmesh.userData.gun.visible")
        page.wait_for_function("()=>!F.climb && F.me.onGround")
        assert page.evaluate("""Math.abs(F.me.pos.y-B.top)<.001 && F.me.pos.z<B.maxZ &&
          F.pmesh.userData.gun.visible && F.viewGun.visible===F.fp""")
        page.keyboard.down("s")
        page.wait_for_function("()=>F.me.pos.z>B.maxZ+.5")
        page.keyboard.up("s")
        page.wait_for_function("()=>F.me.onGround")
        assert page.evaluate("Math.abs(F.me.pos.y-F.env.height(F.me.pos.x,F.me.pos.z))<.001")
        page.evaluate("""()=>{
          stage();
          game.ui.openMenu('crew');
          const inp=game.input;
          const orig=inp.gpPressed;
          inp.gpPressed=i=>i===0;
          F.update(.03);
          inp.gpPressed=orig;
          if(!F.climb) throw Error('Jump button');
          const ammo=F.heldWeapon._mag;
          const mouse=inp.mouse;
          inp.mouse=()=>true;
          for(let i=0;i<19;i++) F.update(.05);
          if(F.heldWeapon._mag!==ammo) throw Error('fired while climbing');
          inp.mouse=mouse;
          F.playerHit(1e6,'kinetic');
          if(F.climb || !F.death || F.viewGun.visible) throw Error('interrupted climb');
        }""")
        assert not errors, errors
        print("PASS", tier, missing, "climb, weapon, step off, jump button and defeat")
        page.close()
    browser.close()
