"""Serve dist on 8766 and run with Playwright and Chrome."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    p=browser.new_page(viewport={'width':1080,'height':700},device_scale_factor=.6)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(35000)
    p.add_init_script("""localStorage.setItem('starward-settings', JSON.stringify(
        {quality:0,autoQuality:false,bloom:false,music:false,voiceVol:.6}))""")
    p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
    p.wait_for_function('()=>window.game && game.ui')
    p.keyboard.press('Control')
    p.evaluate("""()=>{
      game.ui.close();game.newGame('STARWARD','Skipper',0);
      const s=window.S=game.mode;
      window.C=game.comms;
      window.A=game.audio.ambience;
      s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
      s.player.throttle=0;s.player.vel.set(0,0,0);
      game.player.credits=1e6;
      game.ui.openStation(s.stations[0].data,s,'bar');
      game.ui.barNpcs.slice(0,2).forEach((c,i)=>{
        c.role=i?'pilot':'scientist'; c.species=i?0:1;
        game.ui.handlers.hire.call(game.ui,c.id);
      });
      game.ui.close();
      window.events=[];
      const play=C.play.bind(C);
      C.play=async(turn,i)=>{
        await play(turn,i);
        if(C.current===turn && turn.key) events.push([turn.kind,turn.key,turn.amp.gain.value]);
      };
    }""")
    p.wait_for_function("()=>C.banks.has('computer') && A.banks.get('services')")
    p.evaluate("()=>game.dock(S,S.stations[0].data)")
    p.wait_for_function("()=>events.some(e=>e[1]==='dock')")
    p.evaluate("""()=>{
      game.ui.close(); game.enterCabin(); window.F=game.mode;
      const v=F.env.watch.members.get(game.player.crew[0]);
      F.me.pos.copy(v.mesh.position);
    }""")
    p.wait_for_function("()=>C.scene===F")
    p.evaluate("()=>{C.at=0}")
    p.wait_for_function("()=>events.some(e=>e[0]==='ambient')")
    p.evaluate("()=>game.ui.crewTalk(game.player.crew[0])")
    p.wait_for_function("()=>C.current?.kind==='dialog' && C.current.key")
    p.get_by_text('What brought you aboard?',exact=True).click()
    p.wait_for_function("()=>C.current?.key==='scientist'")
    p.evaluate("""()=>{
      const meter=window.meter=C.current.amp.context.createAnalyser();
      // The channel also carries a chime before the portrait starts
      // speaking. Measure the voice source itself, after the chime.
      C.current.sources.at(-1).connect(meter);
    }""")
    p.wait_for_function("""()=>{
      const x=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(x);
      return x.some(v=>Math.abs(v)>.0001) && game.ui.crewView.pose?.[0]>.15;
    }""")
    assert p.evaluate("()=>game.ui.crewView.action==='Talk' && Math.abs(C.current.amp.gain.value-.486)<.001")
    p.get_by_text('How are you holding up?',exact=True).click()
    p.wait_for_function("()=>C.current?.key==='newCrew'")
    p.evaluate("""()=>{
      game.ui.close();game.leaveCabin(F,false);game.land(S,S.planets[0].data);
      const m=window.M=game.mode;
      m.endIntro();
      const town=window.town=m.env.towns[0];
      const point=town.people[0];
      m.me.pos.set(point.x,m.env.height(point.x,point.z),point.z);
      window.vendor=m.actors.find(a=>a.townId===town.id && a.npc.role==='merchant');
    }""")
    p.wait_for_function("()=>A.loops.has('outpost') && A.loops.has('bazaar')")
    p.evaluate("()=>{C.stop();C.at=0;M.time=12}")
    p.wait_for_function("()=>events.some(e=>['medA','shiftA'].includes(e[1]))")
    p.wait_for_function("()=>events.some(e=>['medB','shiftB'].includes(e[1]))")
    p.evaluate("()=>game.ui.talk(vendor.npc,M,vendor)")
    p.wait_for_function("()=>C.current?.kind==='dialog' && C.current.key")
    p.get_by_text('Any tips for a visitor?',exact=True).click()
    p.wait_for_function("()=>C.current?.key==='tipMerchant'")
    assert 'restock orders' in p.locator('.dt').inner_text()
    p.get_by_text('Any news?',exact=True).click()
    p.wait_for_function("()=>C.current?.key?.startsWith('rumor')")
    p.evaluate("()=>game.ui.graphics()")
    assert p.evaluate('()=>!C.current')
    p.locator('[data-v="alienVol:0"]').click()
    assert p.evaluate("()=>game.settings.alienVol===0 && game.settings.voiceVol===.6")
    p.locator('[data-v="voiceVol:0"]').click()
    p.evaluate("()=>{game.ui.close();game.ui.talk(vendor.npc,M,vendor)}")
    assert p.evaluate("""()=>!C.current && document.querySelector('.dt').innerText.length>1 &&
        JSON.parse(localStorage.getItem('starward-settings')).voiceVol===0 && game.settings.alienVol===0 && game.audio.vol>0""")
    p.evaluate("""()=>{
      game.ui.close();game.settings.voiceVol=1;
      game.startSpace(game.player.systemId,{type:'warp'});
      const s=game.mode;
      s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
      s.player.shield=1;
      s.player.hit(5,'kinetic',null);
    }""")
    p.wait_for_function("()=>events.some(e=>e[1]==='shield')")
    p.evaluate("""()=>{
      const ship=game.mode.player;
      ship.hull=ship.st.hullMax*.26;
      ship.hit(ship.st.hullMax*.1,'kinetic',null);
    }""")
    p.wait_for_function("()=>events.some(e=>e[1]==='hull')")
    print('PASS alerts, station, cabin, speaker animation, audible dialogue, town, rumor and stored mute',p.evaluate("()=>events.map(e=>e[1])"))
    assert not errors,errors
    browser.close()
