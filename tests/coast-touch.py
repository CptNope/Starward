"""Touch-layout smoke test and relative rendering cost, not a physical phone benchmark."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:0,autoQuality:false,bloom:false}))")
    page.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
    page.wait_for_function('()=>window.game && game.ui')
    page.evaluate("""()=>{
      game.ui.close(); game.newGame('STARWARD','Captain',0);
      game.startSpace(3,{type:'warp'}); game.mode.beginLanding(game.mode.planets[3]);
    }""")
    page.wait_for_selector('#padstatus')
    assert page.evaluate("""()=>{const r=document.querySelector('#landmap').getBoundingClientRect();
      return r.x>=0 && r.right<=innerWidth && r.bottom<=innerHeight && r.y>=0 && !!game.ui.land.env.trails;}""")
    page.locator('[data-a=landgo][data-v=sel]').tap()
    page.wait_for_function("()=>game.mode.kind==='ground' && !game.mode.intro")
    print(page.evaluate("""async()=>{
      const m=game.mode, e=m.env, d=m.deposits[0];
      if (e.pad.x || e.pad.z || e.trails.seam.x!==d.pos.x) throw Error('Trailhead or seam moved');
      const start=performance.now(), frames=[];
      let last=start;
      for(let i=0;i<45;i++) {
        await new Promise(r=>requestAnimationFrame(r));
        const now=performance.now();frames.push(now-last);last=now;
      }
      const stats=game.renderer.info.render;
      const result={fps:Math.round(45000/(last-start)),calls:stats.calls,triangles:stats.triangles,points:stats.points};
      const cargo=game.player.cargo;
      cargo.ore=11;
      m.doInteract({type:'mine',d});
      if (cargo.ore!==12 || d.remaining!==d.amount-1 || !m.deposits.includes(d)) throw Error('Partial mining');
      cargo.ore=0;
      m.doInteract({type:'mine',d});
      if (cargo.ore!==d.amount-1 || m.deposits.includes(d)) throw Error('Mining remainder');
      return result;
    }"""))
    assert not errors, errors
    browser.close()
