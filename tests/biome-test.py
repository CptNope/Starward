# Smoke test the locally served browser build. Use optional biome IDs to narrow the run.
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = os.environ.get("STARWARD_URL", "http://127.0.0.1:8766/index.html")
ids = sys.argv[1:] or "desert ice jungle volcanic toxic barren ocean crystal".split()
out = os.getenv("BIOME_SHOTS")
tiers = [int(x) for x in os.getenv("BIOME_TIERS", "0,1").split(",")]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for tier in tiers:
        pg = browser.new_page(viewport={"width": 960, "height": 600})
        errors, downloads = [], []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda msg: errors.append(msg.text) if "Shader Error" in msg.text else None)
        pg.on("request", lambda request: downloads.append(request.url) if "/models/biome-" in request.url else None)
        pg.set_default_timeout(90000)
        pg.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:" +
                           str(tier) + ",autoQuality:false,bloom:false}))")
        pg.goto(URL)
        pg.wait_for_function("()=>window.game && game.ui")
        if out:
            pg.add_style_tag(content="#toasts{display:none!important}")
        pg.evaluate("()=>{game.ui.close(); game.newGame('STARWARD','Seeker',0)}")
        for biome in ids:
            pg.evaluate("""id=>{
              if(game.mode.kind==='ground') game.popFoot(game.mode);
              const sys=game.U.systems.map(s=>game.getSystem(s.id)).find(s=>s.planets.some(p=>p.biome===id));
              const planet=sys.planets.find(p=>p.biome===id);
              game.startSpace(sys.id,{type:'warp'});
              game.mode.beginLanding(game.mode.planets[planet.id]);
            }""", biome)
            pg.wait_for_selector("#padstatus")
            pg.evaluate("""()=>{
              const e=game.ui.land.env,z=e.zones[0];
              if (!z || !document.querySelector('.land').textContent.includes(e.profile.danger)) throw Error('Missing warning');
              game.ui.land.sel={x:z.x,z:z.z}; game.ui.drawLandMap();
              window.safePad=e.resolvePad(z);
              if (Math.hypot(z.x-safePad.x,z.z-safePad.z)<z.r+40) throw Error('Unsafe pad');
              const pl=game.ui.land.pl;
              game.ui.close(); game.land(game.mode,pl.data,z);
              const m=game.mode;
              m.endIntro();
              m.actors.forEach(a=>{a.aggro=0;a.stationary=true;});
              if (JSON.stringify(safePad)!==JSON.stringify(m.env.pad)) throw Error('Survey mismatch');
            }""")
            pg.wait_for_function("""()=>{const m=game.mode;return m.scene.getObjectByName(m.env.profile.weather) &&
                m.scene.getObjectByName('Hazard boundaries') && m.scene.getObjectByName('Distant '+m.env.profile.rock)}""")
            if tier:
                pg.wait_for_function("()=>game.mode.scene.getObjectByName(game.mode.env.profile.plant)?.count>0")
            else:
                assert not downloads, downloads
            # Check actual shield loss in the first active field, then move to a formation.
            detail = pg.evaluate("""()=>{
              const m=game.mode, e=m.env, z=e.zones[0], me=m.me;
              me.pos.set(z.x,e.height(z.x,z.z),z.z);
              m.time=e.profile.period-z.phase+0.1; me.shield=10; me.lastHit=-100;
              m.update(0.05);
              if (!(m.field?.exposed && me.shield<10 && document.querySelector('#spd').textContent.includes(e.profile.danger)))
                throw Error('Hazard did not reach HUD and player');
              const p=e.formations.find(x=>x.span>6 && Math.hypot(x.x-e.pad.x,x.z-e.pad.z)<100) || e.formations[0];
              if (!e.blocksShot({x:p.x,z:p.z,y:e.height(p.x,p.z)+0.4})) throw Error('Cover failed');
              const d=p.span*1.9, a=p.yaw+Math.PI;
              const x=p.x+d*Math.sin(a), zz=p.z+d*Math.cos(a);
              me.pos.set(x,e.height(x,zz),zz);
              m.pitch=Math.atan2(e.height(p.x,p.z)+p.span*0.45-me.pos.y-2,d);
              m.yaw=a; me.shield=m.ps.pShieldMax;
              m.update(0.016);
              return [p.span,e.profile.danger,e.zones.length,e.formations.length];
            }""")
            pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
            if out:
                Path(out).mkdir(exist_ok=True, parents=True)
                pg.screenshot(path=str(Path(out) / f"{biome}-{tier}.jpg"),quality=88)
            assert not errors, errors
            print("PASS", tier, biome, detail, flush=True)
        pg.close()
    browser.close()
