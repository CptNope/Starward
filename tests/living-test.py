"""Crew actions and conversations. Serve dist on 8766 and run with Playwright."""
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = os.getenv('LIVING_SHOTS')
if out:
    Path(out).mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("LIVING_TIERS", "1,0,missing").split(","):
        tier = 1 if preset == 'missing' else int(preset)
        page = b.new_page(viewport={'width':1120,'height':660},device_scale_factor=1 if out else .64,has_touch=True)
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        if preset == 'missing':
            page.route('**/*.glb',lambda r:r.abort())
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+str(tier)+",autoQuality:false,bloom:false}))")
        page.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        page.wait_for_function('()=>window.game && game.ui')
        page.add_style_tag(content='#toasts{display:none!important}')
        page.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Captain',0);
          const s=game.mode,p=window.P=game.player;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          s.player.throttle=0;s.player.vel.set(0,0,0);p.credits=1e6;
          game.buyShip('corvette');
          game.ui.openStation(s.stations[0].data,s,'bar');
          game.ui.barNpcs.slice(0,3).forEach((c,i)=>{
            c.role=['scientist','pilot','engineer'][i];c.species=i===0?1:0;
            c.name=['Tala Venn','Iona Vale','Ren Tao'][i];c.speciesName=game.U.species[c.species].name;
            game.ui.handlers.hire.call(game.ui,c.id);
          });
          game.ui.close();game.enterCabin();
          const f=window.F=game.mode,w=window.W=f.env.watch;
          window.M=w.members.get(p.crew[0]);
          window.advance=n=>{for(let i=0;i<n;i++)w.update(.05)};
          window.seek=(m,action)=>{
            for(let i=0;i<2400;i++){
              w.update(.05);
              if(m.action===action && m.stopped>1.1 && m.wait>1)return;
            }
            throw Error('Missing '+action);
          };
        }""")
        if tier and preset!='missing':
            page.wait_for_function('()=>M.mesh.userData.motion && F.scene.getObjectByName("kit-bunk")')
        page.evaluate("()=>{game.ui.openMenu('crew');advance(22)}")

        def shot(name,view):
            if not out:
                return
            jpg = page.evaluate("""v=>{
              const cam=F.camera.clone(),visible=F.pmesh.visible;
              F.pmesh.visible=false;cam.clear();cam.position.set(...v.slice(0,3));
              cam.lookAt(...v.slice(3,6));cam.fov=v[6];cam.updateProjectionMatrix();
              game.renderFrame(F.scene,cam);F.pmesh.visible=visible;
              return game.canvas.toDataURL('image/jpeg',.95).split(',')[1];
            }""", view)
            (Path(out)/(name+'-'+preset+'.jpg')).write_bytes(base64.b64decode(jpg))

        shot('scan',[.65,2.27,2.25,-2.61,1.68,-.56,48])
        shot('repair',[.44,1.98,17.49,3.10,1.45,15.64,47])
        shot('bridge',[-.36,1.87,-5.24,-2.79,1.45,-7.22,47])
        assert page.evaluate('''()=>{
          const repair=W.members.get(P.crew[2]);
          if(repair.action!=='Repair'||!repair.mesh.userData.crewProps.Repair.visible)return false;
          seek(M,'Eat'); advance(17);
          return M.mesh.userData.crewProps.Eat.visible;
        }''')
        shot('food',[-.74,1.72,-6.39,-3.54,1.28,-4.7,51])
        page.evaluate("()=>{seek(M,'Drink');advance(30)}")
        assert page.evaluate("M.mesh.userData.crewProps.Drink.visible && !M.mesh.userData.crewProps.Eat.visible")
        shot('meal',[-.74,1.72,-6.39,-3.54,1.28,-4.7,51])
        page.evaluate("()=>seek(M,'Sleep')")
        assert page.evaluate('''()=>M.mesh.position.y>.4 && Math.abs(M.mesh.position.x)>3.5 &&
            Object.values(M.mesh.userData.crewProps).every(p=>!p.visible)''')
        shot('sleep',[.32,1.51,4.25,-3.77,.95,3.41,39])
        page.evaluate("()=>seek(M,'Console')")
        assert page.evaluate("M.mesh.position.y===0 && M.mesh.scale.z===1 && M.mesh.userData.crewProps.Console.visible")
        page.evaluate("()=>game.ui.crewTalk(P.crew[0])")
        page.wait_for_function("()=>game.ui.crewView?.action==='Talk'")
        now=page.evaluate("[P.time,M.t,M.wait]")
        assert page.evaluate("getComputedStyle(game.ui.hud).visibility==='hidden'")
        if out:
            page.wait_for_timeout(600)
            page.screenshot(path=str(Path(out)/('talk-'+preset+'.jpg')),quality=95)
        page.wait_for_function("()=>game.ui.crewView?.action==='Listen'")
        assert now==page.evaluate("[P.time,M.t,M.wait]")
        page.get_by_text("How are you holding up?",exact=True).click()
        page.wait_for_function("()=>game.ui.crewView?.action==='Talk'")
        if out:
            page.set_viewport_size({'width':390,'height':844})
            page.wait_for_timeout(370)
            page.screenshot(path=str(Path(out)/('phone-'+preset+'.jpg')),quality=94)
        page.get_by_text("Carry on",exact=True).click()
        page.wait_for_function("()=>!game.ui.crewView && !game.ui.modal")
        assert page.evaluate("getComputedStyle(game.ui.hud).visibility!=='hidden'")
        assert not errors,errors
        print('PASS',preset,'crew tasks and paused dialogue')
        page.close()
    b.close()
