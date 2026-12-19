"""Serve dist on port 8766. Test a landing, launch and boarding in the live game with fixed simulation steps."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=os.getenv('PATROL_SHOTS')
if out:
    Path(out).mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in os.getenv('PATROL_TIERS','1,0').split(','):
        p=browser.new_page(viewport={'width':1280,'height':760},has_touch=True)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:300]) if 'Shader Error' in m.text else None)
        p.set_default_timeout(30000)
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+tier+",autoQuality:false,music:false,bloom:false,footView:0}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function('()=>window.game && game.ui')
        p.add_style_tag(content='#lockhint{display:none!important}')
        def shot(name):
            if out:
                p.screenshot(path=str(Path(out)/(name+tier+'.jpg')),quality=94)
        p.evaluate("""()=>{
          // Reproduce the ship layout and guard facing across quality tiers.
          const now=Date.now;
          Date.now=()=>123456;
          game.ui.close();game.newGame('STARWARD','Skipper',0);
          const space=game.mode,inp=game.input;
          const tick=()=>{game.mode.update(.05);inp.endFrame()};
          const notices=()=>document.querySelector('#toasts').textContent;
          game.land(space,space.planets[0].data);
          const ground=game.mode;
          for(let i=0;i<150;i++)tick();
          inp.keys.add('KeyW');
          for(let i=0;i<80 && ground.interact?.type!=='exit';i++){
            const delta=ground.me.pos.clone().sub(ground.exit.pos);
            ground.yaw=Math.atan2(delta.x,delta.z);
            tick();
          }
          inp.keys.clear();
          if(ground.intro || ground.interact?.type!=='exit')throw Error('Landing '+ground.interact?.type);
          inp.edges.add('KeyE');tick();
          for(let i=0;i<160 && game.mode===ground;i++)tick();
          if(game.mode!==space || !notices().includes('Launched'))throw Error('Launch '+notices());
          const ship=space.spawnGroup({cls:'scout',faction:1,n:1,level:2,role:'hostile',
            at:space.player.pos.clone(),disabled:true})[0];
          game.board(space,ship,false);
          Date.now=now;
          const m=game.mode,d=m.devices.find(d=>d.kind==='decoy');
          if(/Welcome|Launched|Entered/.test(notices()))throw Error('Stale notices '+notices());
          inp.keys.add('KeyC');
          inp.keys.add('KeyW');
          for(let i=0;i<200 && m.interact?.device!==d;i++) {
            m.yaw=Math.atan2(m.me.pos.x-d.pos.x,m.me.pos.z-(Math.abs(m.me.pos.x-d.pos.x)>2?0:d.pos.z));
            tick();
          }
          inp.keys.delete('KeyW');
          if(m.interact?.device!==d)throw Error('No approach '+JSON.stringify([m.me.pos,d.pos,m.time,m.me.hp]));
          inp.edges.add('KeyE');tick();
          for(let i=0;i<28;i++)tick();
          if(!d.fireAt)throw Error('Failed to arm '+JSON.stringify([m.me.pos,d.pos,m.time,m.me.hp]));
          m.yaw=-Math.PI/2;
          // Move off the centre line and break sight behind the hatch.
          inp.keys.add('KeyD');
          for(let i=0;i<65 && d.fireAt && !m.death;i++)tick();
          inp.keys.clear();
          const a=m.actors.find(a=>a.order==='Investigate');
          if(!a || !document.querySelector('#decoy')?.textContent.includes('Patrol investigating'))
            throw Error('No investigator '+JSON.stringify([m.me.pos,d.pos,m.time,m.me.hp,m.decoyResult]));
          const before=a.pos.distanceTo(d.pos);
          for(let i=0;i<20;i++)tick();
          if(a.pos.distanceTo(d.pos)>=before || a.target || m.squads.some(s=>s.call))throw Error('Patrol failed to approach '+JSON.stringify([before,a.pos,d.pos,m.me.pos]));
          m.yaw=Math.atan2(m.me.pos.x-a.pos.x,m.me.pos.z-a.pos.z);
          m.pitch=-.1;
          for(let i=0;i<6;i++)tick();
          m.update=()=>{};
        }""")
        p.wait_for_timeout(650)  # The welcome tips normally fire at 600 ms.
        assert 'Welcome' not in p.locator('#toasts').inner_text()
        shot('patrol')
        assert not errors,errors
        print('PASS',tier,'landing, launch, board, sneak to speaker, take cover and draw live patrol')
        p.close()
    browser.close()
