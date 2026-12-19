"""Run against dist on port 8766. Use real decoded MP3s with voices and ambience muted."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=.6)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(35000)
    p.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
        {quality:0,autoQuality:false,music:false,bloom:false,voiceVol:0,ambienceVol:0}))""")
    p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
    p.wait_for_function('()=>window.game && game.ui')
    p.keyboard.press('Control')
    p.evaluate("""()=>{
      game.ui.close();game.newGame('STARWARD','Scout',0);
      const s=window.S=game.mode;
      s.update=()=>{};
      const a=window.A=game.audio.ambience;
      const start=a.start.bind(a);
      window.heard=[];
      a.start=(id,opt)=>{
        const v=start(id,opt);
        if (v) heard.push({id,opt,v});
        return v;
      };
      window.events=id=>heard.filter(e=>e.id===id);
      window.once=id=>{
        if (events(id).length!==1 || !events(id)[0].v.effect) throw Error(id+' '+events(id).length);
        return events(id)[0];
      };
      window.meter=a.ctx.createAnalyser();
      game.audio.master.connect(meter);
    }""")
    p.wait_for_function("()=>['transit','services','decks'].every(k=>A.banks.get(k))")
    p.evaluate("""()=>{
      S.viewMode=1;S.player.energy=0;S.prepareCockpit();S.prepareCockpit();
      once('alertChime');
      game.dock(S,S.stations[0].data);
      A.update(null,0,'station');
      if(!A.shots.has(once('clamps').v))throw Error('Clamps faded on dock');
    }""")
    p.wait_for_function("""()=>{
      const data=new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(data);
      return data.some(x=>Math.abs(x)>.0005);
    }""")
    p.evaluate("""()=>{
      game.ui.close(); S.viewMode=0; A.update(S,0);
      S.startDescent(S.planets[0]); S.descent.t=1.3;
      S.updateDescent(.05);S.updateDescent(.05);once('entryRush');
      S.descent.t=2.2; S.updateDescent(.05);
      const f=window.F=game.mode;
      f.endIntro();f.update=()=>{};f.yaw=0;
      f.env.blocksShot=()=>false;
    }""")
    p.wait_for_function("()=>['recovery','counterplay'].every(k=>A.banks.get(k))")
    p.evaluate("""()=>{
      const P=game.player;
      const near=(o,x)=>{F.me.pos.copy(o.pos);F.me.pos.x-=x};
      for(const commodity of ['ore','crystal']){
        const d=F.deposits.find(d=>d.commodity===commodity);
        near(d,2);
        P.cargo={ore:12}; F.doInteract({type:'mine',d});
        if(events(commodity+'Break').length)throw Error('Full cargo');
        P.cargo={};F.doInteract({type:'mine',d});
        if(once(commodity+'Break').opt.pan<.85)throw Error('Mining direction');
      }
      let chimes=0;
      game.audio.loot=()=>chimes++;
      for(const relic of [false,true]){
        const pos=F.me.pos.clone();
        pos.z+=6;
        F.addCrate({relic,pos,level:2});
        const c=F.crates.at(-1);
        near(c,-2);
        c.locked=99;
        F.doInteract({type:'crate',c});
        if(c.opened)throw Error('Hacking bypassed');
        c.locked=0;P.cargo={};
        F.doInteract({type:'crate',c});
        const v=once(relic?'vaultSeal':'caseLatch');
        if(v.opt.pan>-.85 || !c.empty || chimes)throw Error('Opening');
        c.update(.3,1);
        if(chimes)throw Error('Early chime');
        c.update(.24,1);c.update(.4,1);
        F.doInteract({type:'crate',c});
        if(chimes!==1)throw Error('Repeated reward');
        chimes=0;
      }
      game.leaveSurface(F);
      const s=game.mode;
      const ship=s.spawnGroup({cls:'frigate',faction:1,n:1,level:2,role:'visit',at:s.player.pos.clone()})[0];
      game.board(s,ship,true); A.update(game.mode,0);
      if(!A.shots.has(once('door').v))throw Error('Boarding');
      game.finishBoarding(game.mode,'leave');
      A.update(game.mode,0);
      game.doJump(P.systemId);
      A.update(null,0,'jump');
      if(!A.shots.has(once('jumpRelease').v))throw Error('Jump muted');
    }""")
    assert not errors,errors
    print('PASS',p.evaluate('()=>heard.map(e=>e.id)'))
    b.close()
