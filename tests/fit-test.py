"""Inspect an equipped crouch from outside the player camera on both rigs."""
import os,base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out=os.getenv('FIT_SHOTS')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in os.getenv('FIT_TIERS','1,0').split(','):
        p=browser.new_page(viewport={'width':960,'height':620})
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:300]) if 'Shader Error' in m.text else None)
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+tier+",autoQuality:false,music:false,bloom:false,footView:0}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function('()=>window.game && game.ui')
        p.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Skipper',0);
          game.startSpace(4,{type:'warp'});
          game.land(game.mode,game.getSystem(4).planets[2]);
          const m=window.M=game.mode, inp=game.input;
          m.endIntro();
          for (const a of m.actors) {a.alive=false;a.mesh.visible=false}
          const update=m.update.bind(m);
          m.update=()=>{};
          window.tick=n=>{for(let i=0;i<n;i++){update(.016);inp.endFrame()}};
          m.yaw=0;m.pitch=0;
          m.me.pos.set(m.env.pad.x+10,m.env.padY+.7,m.env.pad.z);
          const w=m.ps.weapons[0];
          w.base='Longrifle'; w.tier=3;
          m.showWeapon(w);
          inp.keys.add('KeyC');
          window.U=m.pmesh.userData;
          tick(55);
          window.photo=()=>{
            const c=m.camera.clone(),pos=m.me.pos;
            c.position.copy(pos);c.position.x-=3.2;c.position.y+=1.43;c.position.z-=2.15;
            c.lookAt(pos.x,pos.y+1,pos.z-.29);c.fov=39;c.updateProjectionMatrix();
            game.renderFrame(m.scene,c);
            return game.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
          };
        }""")
        if tier!='0':
            p.wait_for_function("()=>{tick(1);return U.motion && U.gun.getObjectByName('kit-carbine')}")
        def capture(name):
            data=p.evaluate('photo()')
            if out:
                Path(out).mkdir(exist_ok=True,parents=True)
                (Path(out)/(name+tier+'.jpg')).write_bytes(base64.b64decode(data))
        p.evaluate("""()=>{
          tick(40);
          if(!M.sneaking || !U.armor || !U.gun.visible)throw Error('Missing worn armor');
          window.left=()=>U.handR.worldToLocal(U.handL.getWorldPosition(M.me.pos.clone()));
          window.grip=left();
          if(Math.abs(grip.y/(U.motion?1:U.height/2.3)+.28)>.01)throw Error('Support hand');
        }""")
        capture('hold')
        p.evaluate("""()=>{
          const w=M.ps.weapons[0];
          w._mag=w.weapon.mag-1;
          game.input.edges.add('KeyR');tick(1);
          for(let i=0;i<100 && M.reloadPhase<.41;i++)tick(1);
          if(!M.reloading || left().distanceTo(grip)<.13)throw Error('Wrist did not release');
        }""")
        capture('load')
        p.evaluate("""()=>{
          tick(230);
          if(M.reloading || left().distanceTo(grip)>.02)throw Error('Wrist did not return');
        }""")
        assert not errors,errors
        print('PASS',tier,'crouch, brace, release and return')
        p.close()
    browser.close()
