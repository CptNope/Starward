"""Exercise live wildlife encounters on the served game with Chrome and Playwright."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for tier, blocked in [(1, False), (0, False), (1, True), (2, False)]:
        page = browser.new_page(viewport={"width": 960, "height": 600}, device_scale_factor=.65)
        errors, missing = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        if blocked:
            def reject(route):
                missing.append(route.request.url)
                route.abort()
            page.route("**/creature-*.glb", reject)
        page.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
          {quality:%d,autoQuality:false,bloom:false}))""" % tier)
        page.goto(os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html"))
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Captain',0);
          game.land(game.mode,game.mode.planets[0].data);
          const m=window.F=game.mode; m.endIntro(); m.yaw=0;
          for(const a of m.actors){a.alive=false;a.mesh.visible=false}
          m.actors.length=0;
          m.me.pos.set(m.env.pad.x+9,m.env.padY+.62,m.env.pad.z);
          const a=window.A=m.addActor({kind:'creature',team:'h',name:'Wildlife',level:1,seed:55,
            aggro:30,pos:m.me.pos.clone().setZ(m.me.pos.z-1.5)});
          a.reaction=100; a.cool=0; a.mesh.rotation.y=Math.PI;
          window.hits=0; m.playerHit=()=>hits++;
          game.ui.openMenu('crew');
        }""")
        if tier:
            if not blocked:
                page.wait_for_function("()=>{F.updateActor(A,.001);return !!A.mesh.userData.wild}")
            else:
                page.wait_for_function("()=>performance.getEntriesByType('resource').some(r=>r.name.includes('creature-'))")
                assert missing
        assert page.evaluate("!!A.mesh.userData.wild") == bool(tier and not blocked)
        print("PASS", tier, blocked, page.evaluate("""()=>{
          const p=A.mesh.userData.pose;
          const tick=n=>{for(let i=0;i<n;i++) F.updateActor(A,.05)};
          A.routine=1; A.wanderT=2; tick(2);
          if(p.action!=='Feed') throw Error('feeding');
          A.target=F.me; tick(6);
          if(p.action!=='Attack'||hits)throw Error('windup '+p.action);
          tick(13);
          if(hits!==1)throw Error('impact '+hits);
          tick(5);
          F.me.pos.z+=6;
          tick(17);
          if(hits!==1||p.action!=='Hunt')throw Error('evasion '+p.action);
          A.hit(1,'kinetic',null); tick(1);
          if(p.action!=='Hit')throw Error('flinch');
          A.hit(1e5,'kinetic',null);
          if(A.alive||!F.fallen.length)throw Error('defeat');
          for(let i=0;i<90;i++)F.update(.05);
          if(F.fallen.length||A.mesh.parent)throw Error('cleanup');
          return A.name+' feeding, impact, dodge, chase, hit and defeat';
        }"""))
        assert not errors, errors
        page.close()
    browser.close()
