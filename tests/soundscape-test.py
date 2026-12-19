"""Run against the built game. Exercise real Web Audio decoding and scene changes."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    p = browser.new_page(viewport={"width":960,"height":640}, device_scale_factor=.65)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(45000)
    p.add_init_script("""localStorage.setItem('starward-settings', JSON.stringify(
        {quality:0, autoQuality:false, bloom:false, music:false, ambienceVol:.6}))""")
    p.goto(os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html"))
    p.wait_for_function("()=>window.game && game.ui")
    p.keyboard.press('Control')
    p.evaluate("""()=>{
      game.ui.close(); game.newGame('STARWARD','Rook',0);
      const s=window.S=game.mode;
      window.visitor=s.ships.find(q=>!q.isPlayer && q.def.captain && !q.derelict);
      s.ships=[s.player]; s.signals=[]; s.spawnTimer=s.signalTimer=1e6;
      s.player.throttle=.8; s.viewMode=0;
      const a=window.A=game.audio.ambience;
      const start=a.start.bind(a);
      window.heard=[];
      a.start=(id,mix)=>{
        const voice=start(id,mix);
        if (voice) heard.push(id);
        return voice;
      };
      window.meter=a.ctx.createAnalyser();
      a.bus.connect(meter);
    }""")
    p.wait_for_function("()=>A.loops.has('thrust') && A.level===.6")
    p.wait_for_function("""()=>{
      const samples=new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      return samples.some(v=>Math.abs(v)>.0002);
    }""")
    print('Flight audio',p.evaluate("()=>heard"))
    p.keyboard.down('Shift')
    p.wait_for_function("()=>heard.includes('boost')")
    p.keyboard.up('Shift')
    p.evaluate("()=>{S.viewMode=1;S.cruiseOn=true}")
    p.wait_for_function("()=>A.loops.has('bridge') && A.loops.has('cruise')")
    assert p.evaluate("()=>heard.filter(x=>x==='boost').length===1")
    p.evaluate("()=>game.ui.graphics()")
    p.wait_for_function("()=>!A.loops.size && A.level===0")
    p.locator('[data-v="ambienceVol:0"]').click()
    p.evaluate("()=>game.ui.close()")
    assert p.evaluate("""()=>JSON.parse(localStorage.getItem('starward-settings')).ambienceVol===0
      && game.audio.master.gain.value>0 && A.level===0""")
    p.evaluate("()=>game.ui.graphics()")
    p.locator('[data-v="ambienceVol:1"]').click()
    p.evaluate("""()=>{
      game.ui.close();
      S.player.throttle=S.cruise=0; S.cruiseOn=false; S.viewMode=0;
      game.land(S,S.planets[0].data);
      window.F=game.mode;
    }""")
    p.wait_for_function("()=>!F.intro && A.loops.has(F.env.biome.id)")
    assert p.evaluate("""()=>['gear','touchdown','ramp'].every(id=>heard.filter(x=>x===id).length===1)"""),p.evaluate("()=>heard")
    print('On the pad',p.evaluate('()=>[...A.loops.keys()]'))
    p.evaluate("""()=>{
      F.me.pos.copy(F.exit.pos);
      game.enterCabin();
      window.C=game.mode;
    }""")
    p.wait_for_function("()=>C.kind==='cabin' && A.loops.has('vent')")
    p.evaluate("()=>C.me.pos.set(0,0,-3.1)")
    p.wait_for_function("()=>heard.includes('door') && A.loops.has('bridge')")
    p.evaluate("""()=>{
      const q=C.env.plan.stations.find(q=>q.id==='bench');
      C.me.pos.set(q.x*.58,0,q.z);
    }""")
    p.wait_for_function("()=>A.loops.has('workshop')")
    p.evaluate("""()=>{
      game.leaveCabin(C,false);
      F.env.onExit(F);
    }""")
    p.wait_for_function("()=>game.mode===S && A.loops.has('idle')")
    assert p.evaluate("()=>heard.filter(x=>x==='ramp').length===2"),p.evaluate("()=>heard")
    p.evaluate("()=>game.board(S,visitor,true)")
    p.wait_for_function("()=>game.mode.kind==='interior' && A.loops.has('vent')")
    p.evaluate("""()=>{
      const f=game.mode,q=f.env.deck.captain;
      f.me.pos.set(q.x,0,q.z);
      for(const bank of ['air','frontiers','wilds','decks','drives']) A.load(bank);
    }""")
    p.wait_for_function("()=>A.loops.has('bridge') && [...A.banks.values()].every(Boolean)")
    assert p.evaluate("()=>['air','frontiers','wilds','decks','drives'].every(k=>A.banks.get(k).duration>24)")
    print('Decoded banks',p.evaluate('()=>[...A.banks.keys()]'),p.evaluate("()=>heard"))
    p.evaluate("()=>{game.audio.vol=0}")
    p.wait_for_function("()=>A.loops.size===0 && A.level===0")
    assert not errors,errors
    browser.close()
