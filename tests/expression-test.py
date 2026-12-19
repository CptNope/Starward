"""Serve dist on port 8766. Verify conversation transitions with real audio."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    p=browser.new_page(viewport={'width':1080,'height':700},device_scale_factor=.65)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(24000)
    p.add_init_script("""localStorage.setItem('starward-settings', JSON.stringify(
        {quality:1,autoQuality:false,bloom:false,music:false}))""")
    p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
    p.wait_for_function('()=>window.game && game.ui')
    p.keyboard.press('Control')
    p.evaluate("""()=>{
      game.ui.close();game.newGame('STARWARD','Skipper',0);
      const space=window.S=game.mode;
      window.ship=S.ships.find(a=>a!==S.player && a.def?.captain);
      window.C=game.comms;
      window.ui=game.ui;
      game.player.credits=1e6;
      ui.openStation(space.stations[0].data,space,'bar');
      window.first=ui.barNpcs[0];
      window.startTime=game.player.time;
    }""")
    p.locator('[data-a="bartalk"]').first.click()
    p.wait_for_function('()=>ui.crewView?.pose?.[0]>.25 && C.current?.kind==="dialog"')
    p.wait_for_function('()=>C.current?.key?.startsWith("rumor") && ui.crewView?.pose?.[0]>.25')
    p.get_by_text('Say that again',exact=True).click()
    p.wait_for_function('()=>C.current?.key && !C.current.key.startsWith("rumor")')
    p.evaluate('()=>ui.back()')
    assert p.evaluate('()=>!C.current && !ui.crewView && ui.stab==="bar" && ui.modal==="station"')
    p.locator('[data-a="bartalk"]').first.click()
    p.locator('[data-a="dlg"]').nth(1).click()
    assert p.evaluate('()=>game.player.crew.includes(first) && ui.modal==="station" && !ui.crewView')
    p.evaluate("()=>{ui.close();ui.hail(S,ship)}")
    p.wait_for_function("()=>ui.crewView?.pose?.[0]>.18")
    p.locator('[data-a="dlg"]').nth(3).click()
    p.wait_for_function("()=>['defiant','uneasy'].includes(ui.crewView?.expression.mood)")
    p.wait_for_function("()=>!C.current && ui.crewView?.action==='Listen' && ui.crewView.pose[0]===0")
    assert p.evaluate('()=>game.player.time===startTime')
    p.set_viewport_size({'width':390,'height':844})
    p.emulate_media(reduced_motion='reduce')
    p.evaluate("""()=>{
      ui.close();
      C.load=async()=>null;
      ui.talk(first,{}, {townId:1});
    }""")
    p.wait_for_function('()=>!C.current && ui.crewView?.pose?.[0]>.25')
    assert p.locator('.crew-dialog').bounding_box()['y']>300
    p.get_by_text('Goodbye',exact=True).click()
    assert p.evaluate('()=>!ui.crewView && !C.current')
    assert not errors,errors
    print('PASS bar pair, replay, hire, hail, threats, audio end, paused world, mobile and missing voice')
    browser.close()
