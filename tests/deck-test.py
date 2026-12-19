"""Exercise boarding in Chrome. Set DECK_SHOTS to save in-game room views."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.environ.get("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("DECK_SHOTS")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("DECK_TIERS", "0,1,missing").split(","):
        page = browser.new_page(viewport={"width": 960, "height": 600})
        errors, requests = [], []
        page.set_default_timeout(80000)
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("request", lambda req: requests.append(req.url) if "/kit-" in req.url else None)
        if preset == 'missing':
            page.route('**/kit-*.glb', lambda route: route.abort())
        tier = 1 if preset == 'missing' else int(preset)
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:" +
                             str(tier) + ",autoQuality:false,bloom:false}))")
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("()=>{game.ui.close();game.newGame('STARWARD','Skipper',0)}")
        if out:
            page.add_style_tag(content='#toasts{display:none!important}')
        for hull, kind in [('fighter','visit'), ('freighter','visit'), ('gunship','hostile'),
                           ('dreadnought','hostile'), ('frigate','derelict')]:
            page.evaluate("""([cls,kind])=>{
              const s=game.mode;
              const ship=s.spawnGroup({cls,faction:1,n:1,level:2,role:kind,at:s.player.pos.clone(),
                    disabled:kind!=='visit',missionId:kind==='derelict'?'test-salvage':null})[0];
              game.board(s,ship,kind==='visit');
              const m=game.mode;
              if (m.kind!=='interior') throw Error('Wrong mode');
              m.actors.forEach(a=>{a.aggro=0;a.stationary=true;});
              if (!m.exit || m.findInteract().type!=='exit') throw Error('Airlock blocked');
              if (kind==='derelict' && (!m.env.ship.derelict || !m.crates.some(c=>c.missionId)))
                throw Error('Derelict mission missing');
            }""", [hull, kind])
            if tier and preset != 'missing':
                page.wait_for_function("""()=>{const m=game.mode;
                  return m.env.deck.fixtures.every(o=>m.scene.getObjectByName('kit-'+o.id))}""")
            else:
                assert page.evaluate("""()=>{const m=game.mode;
                    return m.env.deck.fixtures.every(o=>m.scene.getObjectByName('proxy-'+o.id).visible)}""")
            for _ in range(2):
                old = page.evaluate("()=>game.mode.fp")
                page.keyboard.press("KeyV")
                page.wait_for_function("old=>game.mode.fp!==old", arg=old)
            if hull == 'freighter':
                page.evaluate("""()=>{
                  const m=game.mode, a=m.actors.find(o=>o.quartermaster);
                  m.me.pos.copy(a.pos); m.doInteract(m.findInteract());
                }""")
                page.get_by_text("Trade with the quartermaster", exact=True).click()
                assert page.evaluate("()=>game.ui.modal==='shop'")
                page.evaluate("()=>game.ui.close()")
            if out:
                Path(out).mkdir(parents=True,exist_ok=True)
                import base64
                for rm in page.evaluate("()=>game.mode.env.deck.rooms"):
                    shot = page.evaluate("""room=>{
                      const m=game.mode,c=m.camera;
                      m.pmesh.visible=false;
                      c.position.set(room.start*5-1.6,2.48,0.75);
                      c.fov=77;
                      c.lookAt(room.cx*5+3,2,0); c.updateProjectionMatrix();
                      game.renderFrame(m.scene,c);
                      return game.canvas.toDataURL('image/jpeg',.93).split(',')[1]
                    }""",rm)
                    (Path(out)/f"{hull}-{rm['index']}-{preset}.jpg").write_bytes(base64.b64decode(shot))
            result = page.evaluate("""([hull,kind])=>{
              const m=game.mode,deck=m.env.deck;
              if (kind==='derelict') m.doInteract({type:'crate',c:m.crates.find(c=>c.missionId)});
              const s=game.modes[0], oldParts=game.player.parts||0;
              const action=hull==='gunship'?'claim':kind==='hostile'?'scuttle':'leave';
              if (action!=='leave') m.actors.forEach(a=>a.alive=false);
              m.me.pos.copy(m.exit.pos);m.doInteract(m.findInteract());
              const wanted=action==='claim'?'Claim':action==='scuttle'?'Strip':'Leave';
              const button=Array.from(document.querySelectorAll('#overlay button')).find(b=>b.textContent.startsWith(wanted));
              if (!button) throw Error('Missing exit option '+wanted);
              button.click();
              if (game.mode!==s || game.modes.length!==1) throw Error('Did not resume');
              if (action==='claim' && game.player.ship.cls!==hull) throw Error('Claim failed');
              if (action==='scuttle' && !(game.player.parts>oldParts)) throw Error('No salvage');
              return action;
            }""", [hull,kind])
            assert not errors, errors
            print('PASS',preset,hull,result,flush=True)
        if not tier:
            assert not requests
        if preset == 'missing':
            assert requests
        page.close()
    browser.close()
