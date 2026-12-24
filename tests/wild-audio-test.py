"""On a served build, exercise live creature, step and bullet cues in Chrome."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for missing in (False, True):
        p=browser.new_page(viewport={"width":900,"height":600},device_scale_factor=.6)
        p.set_default_timeout(30000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        if missing:
            p.route('**/boots.mp3',lambda route:route.abort())
        p.add_init_script("""localStorage.setItem('starward-settings', JSON.stringify(
            {quality:0,autoQuality:false,bloom:false,music:false}))""")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function("()=>window.game && game.ui")
        p.keyboard.press('Control')
        p.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Rook',0);
          game.land(game.mode,game.mode.planets[0].data);
          const f=window.F=game.mode;
          f.endIntro();
          const a=window.animal=f.actors.find(a=>a.kind==='creature' && a.team==='h') || f.actors.find(a=>a.kind==='creature');
          a.team='h'; a.proxy.team='h'; // neutral grazers don't attack
          f.actors=[a];
          f.env.blocksShot=()=>false;
          a.aggro=0; a.reaction=900; a.stationary=true;
          a.pos.copy(f.me.pos); a.pos.x+=42;
          f.yaw=0; f.nextCall=1e4;
          const sound=window.A=game.audio.ambience, start=sound.start.bind(sound);
          window.heard=[];
          sound.start=(id,opt)=>{
            const v=start(id,opt);
            if (v) heard.push({id,...opt});
            return v;
          };
        }""")
        p.wait_for_function("()=>A.banks.get('calls') && A.banks.get('fangs') && A.banks.get('boots')!==null")
        p.evaluate("""()=>{
          F.nextCall=0; F.time=8;
          animal.pos.copy(F.me.pos);animal.pos.x+=42;
        }""")
        p.wait_for_function("()=>heard.some(s=>s.id.endsWith('Call'))")
        assert p.evaluate("()=>heard.find(s=>s.id.endsWith('Call')).pan>.75")
        p.evaluate("""()=>{
          game.settings.ambienceVol=0;
          const old=game.audio.voice.bind(game.audio);
          window.notes=0;
          game.audio.voice=(...args)=>{notes++;old(...args)};
          F.me.pos.x+=38;
          F.me.pos.y=F.env.height(F.me.pos.x,F.me.pos.z);
          F.paces=2.17;
        }""")
        p.keyboard.down('w')
        p.wait_for_function("()=>notes>0")
        p.keyboard.up('w')
        assert p.evaluate("()=>heard.some(s=>s.id===F.env.biome.id+'A' || s.id==='splashA')")== (not missing), p.evaluate("()=>heard")
        p.evaluate("""()=>{
          const a=animal,f=F;
          a.pos.copy(f.me.pos); a.pos.x+=1;
          a.mesh.rotation.y=Math.PI/2;
          a.cool=0;a.target=f.me;
          f.updateActor(a,.05);
          a.pos.copy(f.me.pos);a.pos.x+=1;
          for(let i=0;i<8;i++) f.updateActor(a,.05);
          a.hit(1,'kinetic',{owner:f.me});
          a.hit(100000,'kinetic',{owner:f.me});
          const point=f.meProxy.pos.clone();
          point.x-=1.3; point.z-=4;
          f.proj.spawn({owner:{team:'h'},dir:point.clone().set(0,0,1),pos:point,speed:170,range:12});
          f.proj.update(.05,[f.meProxy]);
        }""")
        result=p.evaluate("()=>heard.map(s=>s.id)")
        assert any(k.endswith('Threat') for k in result) and result.count('swipe')==1,result
        assert len([k for k in result if k.endswith('Hurt')])==2,result
        assert p.evaluate("()=>heard.find(s=>s.id==='whizz')?.pan<-.75 && !A.level"),result
        p.evaluate("()=>game.ui.graphics()")
        p.wait_for_function("()=>A.shots.size===0 && !A.loops.size")
        print('PASS', 'fallback' if missing else 'samples',result)
        assert not errors,errors
        p.close()
    browser.close()
