"""Serve dist on port 8766. Test sneak controls in the live game with fixed simulation steps."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=os.getenv('STEALTH_SHOTS')
if out:
    Path(out).mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in os.getenv('STEALTH_TIERS','1,0').split(','):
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
          window.board=peaceful=>{
            const s=game.mode;
            const ship=s.spawnGroup({cls:'frigate',faction:1,n:1,level:2,role:peaceful?'visit':'hostile',
              at:s.player.pos.clone(),disabled:!peaceful})[0];
            game.board(s,ship,peaceful);
          };
          board(true);
          if(game.mode.devices.length)throw Error('Peaceful devices');
          game.finishBoarding(game.mode,'leave');
          board(false);
          Date.now=now;
          const m=window.M=game.mode, inp=window.I=game.input;
          const update=m.update.bind(m);
          m.update=()=>{};
          window.tick=n=>{for(let i=0;i<n;i++){update(.05);inp.endFrame()}};
          window.press=k=>{inp.edges.add(k);tick(1)};
          window.relay=m.devices.find(d=>d.kind==='relay');
          window.decoy=m.devices.find(d=>d.kind==='decoy');
          if (!relay || !decoy || relay.radio!==decoy.radio)throw Error('Missing deck devices');
          window.guard=m.squads.find(s=>s.room.index===1).members[0];
          for(const a of m.actors) {
            a.stationary=true;
            if(a!==guard) a.aggro=0;
            a.mesh.rotation.y=-Math.PI/2;
          }
          guard.pos.set(Math.max(relay.pos.x,decoy.pos.x)+8,0,0);m.yaw=-Math.PI/2;m.pitch=-.11;
          inp.keys.add('KeyC');
          tick(10);
          if(!m.sneaking || guard.target || !guard.fan || m.crouch<.95)throw Error('No sneak');
        }""")
        shot('approach')
        p.evaluate("""()=>{
          window.near=d=>{M.me.pos.copy(d.pos);M.me.pos.z-=Math.sign(d.pos.z)*1.55;tick(5)};
          guard.mesh.rotation.y=-Math.PI/2;
          near(relay);
          if(M.interact?.device!==relay)throw Error('Relay unreachable');
          press('KeyE');tick(11);
        }""")
        shot('jam')
        p.evaluate("""()=>{
          I.keys.delete('KeyC');tick(2);
          if(M.operation || relay.used)throw Error('Failed cancel');
          I.keys.add('KeyC');tick(1);
          press('KeyE');tick(28);
          if(!relay.used || M.squads.some(s=>!s.radio.jammed))throw Error('Radio stayed active');
          guard.mesh.rotation.y=-Math.PI/2;near(decoy);press('KeyE');tick(27);
          if(!decoy.fireAt || guard.squad.engaged)throw Error('Decoy timer');
          M.me.pos.copy(M.exit.pos);tick(2);
          const text=id=>document.querySelector(id)?.textContent||'';
          if(!text('#prompt').includes('airlock') || !text('#decoy').includes('Decoy'))throw Error('Hidden exit');
          M.me.pos.copy(guard.pos);M.me.pos.x-=1.68;tick(3);
          if(!text('#prompt').includes('F · Silent takedown'))throw Error('Countdown hid strike');
          I.lastDevice='pad';I.gp={};M.updateHud();
          if(!text('#prompt').includes('RB · Silent takedown'))throw Error('Controller strike '+text('#prompt'));
          I.lastDevice='kbm';I.gp=null;
          game.addXP(4,'Cache hacked');
          game.addCredits(65,'cache');
          for(let i=0;i<3;i++)game.giveItem({...M.heldWeapon});
          if(!text('.receipt').includes('+4 XP · +65 cr · 3 items'))throw Error('Receipt '+text('.receipt'));
          M.updateHud();
        }""")
        shot('timer')
        p.evaluate("()=>{game.touch.activate();M.updateHud()}")
        for width,height in [(390,844),(844,390),(375,667),(667,375)]:
            p.set_viewport_size({'width':width,'height':height})
            shot('timer'+str(width))
            p.evaluate("""()=>{
              const prompt=document.querySelector('#prompt');
              if(!prompt.textContent.includes('BASH · Silent takedown'))throw Error('Touch strike');
              const panels=['#prompt','#stealth','#objective','.receipt','#bl','#radar','#tl','#ttop'];
              const rect=s=>document.querySelector(s).getBoundingClientRect();
              for(const [i,selector] of panels.entries()){
                const r=rect(selector);
                if(!r.width || r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight)
                  throw Error('Hidden '+selector);
                for(const other of panels.slice(i+1).map(rect).concat(
                    [...document.querySelectorAll('#tbtns button')].map(b=>b.getBoundingClientRect())))
                  if(other.width && r.left<other.right && r.right>other.left && r.top<other.bottom && r.bottom>other.top)
                    throw Error('Overlap '+selector+' '+JSON.stringify([r,other]));
              }
            }""")
        p.set_viewport_size({'width':1280,'height':760})
        p.evaluate("""()=>{
          game.touch.active=false;I.touchActive=false;I.lastDevice='kbm';
          document.body.classList.remove('is-touch');game.touch.refreshVisible();
        }""")
        p.evaluate("""()=>{
          M.me.pos.copy(M.exit.pos);tick(61);
          if(decoy.fireAt || !guard.squad.engaged || guard.squad.last.distanceTo(decoy.pos)>.1)
            throw Error('Decoy did not draw investigation');
          // The guard has turned toward the decoy. Approach from behind it.
          M.yaw=Math.PI/2;
          M.me.pos.copy(guard.pos);M.me.pos.x+=1.68;
          tick(7);
          if(!document.querySelector('#decoy')?.textContent.includes('Sentry listening'))throw Error('No response feedback');
          if(!document.querySelector('#prompt').textContent.includes('Silent takedown'))throw Error('Missing strike '+JSON.stringify([guard.mesh.rotation.y,guard.suspicion,guard.squad.seen,M.me.onGround,M.me.pos.toArray(),guard.pos.toArray()]));
        }""")
        shot('strike')
        p.evaluate("""()=>{
          const before=M.crates.length;
          press('KeyF');tick(8);
          if(guard.alive || !M.fallen.length || M.noisePulse || M.enemySignal.text!=='Silent takedown')
            throw Error('No silent defeat '+M.enemySignal?.text);
          if(M.crates.length>before+1)throw Error('Duplicate loot');
          tick(12);
          const captain=M.actors.find(a=>a.captain);
          M.yaw=-Math.PI/2;M.me.pos.copy(captain.pos);M.me.pos.x-=1.6;
          tick(2);
          if(document.querySelector('#prompt').textContent.includes('Silent takedown'))throw Error('Captain bypass');
          M.me.pos.set(6,0,0);
          I.keys.delete('KeyC');
          I.keys.add('KeyW');I.keys.add('ShiftLeft');tick(5);
          if(M.noisePulse?.radius!==20)throw Error('No sprint pulse');
          I.keys.clear();
          I.gp={lx:0,ly:0,rx:0,ry:0,b:[false,false,false,false,true]};tick(2);
          if(!M.sneaking)throw Error('LB failed');
          I.gp=null;tick(2);
          game.touch.activate();
          game.touch.pressed.add('sneak');I.pollGamepad();tick(1);I.pollGamepad();tick(2);
          if(!M.sneaking)throw Error('Touch toggle failed');
        }""")
        p.set_viewport_size({'width':390,'height':844})
        shot('touch')
        p.evaluate("""()=>{
          game.finishBoarding(M,'leave');
          const planet=game.mode.planets[0].data;
          game.player.missions.push({id:'stealth',type:'raid',level:2,faction:1,giver:0,targetName:'Rook',
            title:'Camp',sysId:game.player.systemId,planetId:planet.id,reward:{credits:150,xp:40,rep:2}});
          game.land(game.mode,planet);
          const f=game.mode;
          const s=f.actors.find(a=>a.missionId==='stealth').squad;
          const devices=f.devices.filter(d=>d.radio===s.radio);
          if(devices.length!==2)throw Error('Missing surface pair');
          for(const d of devices) {
            const c=d.pos.clone();
            f.env.collide(c,.65);
            if(!c.equals(d.pos))throw Error('Device in solid');
          }
        }""")
        assert not errors,errors
        print('PASS',tier,'sneak, radar, radio cancel and jam, delayed decoy, takedown, captain, sprint, LB, touch, surface')
        p.close()
    browser.close()
