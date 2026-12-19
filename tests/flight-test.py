"""Measure flight rendering at fixed poses. Serve dist on 8766 and use Playwright."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=os.getenv('FLIGHT_SHOTS')
if out:
    Path(out).mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in os.getenv('FLIGHT_TIERS','1,0,2').split(','):
        p=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:350]) if 'Shader Error' in m.text else None)
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+tier+",autoQuality:false,music:false,bloom:false,flight:'classic'}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function('()=>window.game && game.ui')
        p.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Skipper',0);
          game.mode.update=()=>{};
        }""")
        if tier!='0':
            p.wait_for_function("()=>game.mode.player.mesh.getObjectByName('kit-cannon')")
        p.evaluate("""()=>{
          game.loop=()=>{};
          const now=Date.now;
          Date.now=()=>123456;
          game.settings.spaceView=1;
          game.startSpace(3,{type:'warp'});
          Date.now=now;
          const s=window.S=game.mode,p=window.P=s.player;
          const pl=s.planets[3];
          p.pos.copy(pl.pos);
          p.pos.x-=pl.radius*.76;p.pos.y+=pl.radius*.4;p.pos.z+=pl.radius*1.72;
          p.quat.identity();p.throttle=.73;p.vel.set(0,0,-193);
          p.shield=p.st.shieldMax*.68;p.energy=p.st.energyMax*.83;
          window.draw=(view=1)=>{
            s.viewMode=view;
            s.camPos.copy(p.pos).add(p.pos.clone().set(0,7,26).multiplyScalar(p.hc.size*2.2));
            s.updateCamera(.016);
            game.renderFrame(s.scene,s.camera);
            for(let i=0;i<3;i++)s.updateHud();
          };
          draw();
          document.querySelector('#toasts').replaceChildren();
        }""")
        def shot(name):
            if out:
                p.screenshot(path=str(Path(out)/(name+tier+'.jpg')),quality=94)
        p.wait_for_timeout(400)
        p.evaluate('draw()')
        shot('helm')
        p.evaluate('draw(0)')
        shot('chase')
        print('Tier',tier,p.evaluate("""()=>{
          const ships=S.spawnGroup({cls:'fighter',faction:1,level:2,n:16,role:'patrol',at:P.pos.clone()});
          ships.forEach((a,i)=>a.pos.copy(P.pos).add(P.pos.clone().set((i%4-1.5)*500,(Math.floor(i/4)-1.5)*470,-4200)));
          const r=game.renderer;
          r.info.autoReset=false;
          draw();
          r.info.reset();
          draw();
          const {calls,triangles}=r.info.render;
          if (ships.some(a=>a.mesh.visible || !a.alive))throw Error('Distant hulls still rendered');
          const traffic=S.scene.getObjectByName('Distant traffic');
          if(!traffic.visible || traffic.geometry.drawRange.count<16)throw Error('Missing contacts');
          S.target=ships[0];draw();
          if(!S.target.mesh.visible)throw Error('Missing selected ship');
          S.target=null;draw();
          const maps=[];
          S.cockpit.scene.traverse(o=>{if(o.material?.map?.isCanvasTexture)maps.push(o.material.map)});
          const versions=maps.map(m=>m.version);
          for(let i=1;i<=120;i++){
            S.time=i/60;P.vel.z=-193-i;
            S.prepareCockpit();
          }
          const uploads=maps.map((m,i)=>m.version-versions[i]);
          if(uploads.length!==2 || uploads[0]!==0 || uploads[1]<20 || uploads[1]>25)
            throw Error('Unexpected screen updates '+uploads);
          r.info.autoReset=true;
          game.settings.showFps=true;draw();
          if(r.info.render.calls!==calls || !r.info.autoReset)throw Error('Incomplete frame counters');
          game.settings.showFps=false;
          window.fleet=ships;
          return {calls,triangles,uploads,geometries:r.info.memory.geometries,textures:r.info.memory.textures};
        }"""),flush=True)
        if os.getenv('FLIGHT_PROFILE'):
            print('Frame intervals in ms',p.evaluate("""async()=>{
              const times=[];
              let previous;
              for(let i=0;i<43;i++){
                const now=await new Promise(requestAnimationFrame);
                if(i>6)times.push(now-previous);
                previous=now;
                S.time+=1/60;P.vel.z-=1;
                game.renderFrame(S.scene,S.camera);
                S.updateHud();
              }
              times.sort((a,b)=>a-b);
              return {median:times[18],p95:times[34]};
            }"""),flush=True)
        p.evaluate("""()=>{
          S.target=fleet[0];S.target.pos.copy(P.pos);S.target.pos.x-=45;S.target.pos.z-=165;
          P.shield=0;P.hull=P.st.hullMax*.19;P.energy=P.st.energyMax*.12;
          P.boosting=true;draw();
        }""")
        assert p.locator('#flight-alert').inner_text().lower()=='hull critical'
        shot('danger')
        p.evaluate("game.touch.activate()")
        for w,h in [(844,390),(390,844),(667,375),(375,667)]:
            p.set_viewport_size({'width':w,'height':h})
            p.evaluate("()=>{game.resize();draw()}")
            p.evaluate("""()=>{
              const rect=s=>document.querySelector(s).getBoundingClientRect();
              const blocks=['#tpanel','#tl','#ttop','#radar','#flight-alert'].map(rect);
              blocks.push(...[...document.querySelectorAll('#tbtns button')].map(b=>b.getBoundingClientRect()));
              const {camera,scene}=S.cockpit;
              for(const name of ['Navigation screen','Drive screen']){
                const panel=scene.getObjectByName(name);
                const a=panel.localToWorld(P.pos.clone().set(-2.05,.82,0)).project(camera);
                const b=panel.localToWorld(P.pos.clone().set(2.05,-.82,0)).project(camera);
                blocks.push({left:(1+a.x)*innerWidth/2,top:(1-a.y)*innerHeight/2,
                  right:(1+b.x)*innerWidth/2,bottom:(1-b.y)*innerHeight/2});
              }
              blocks.forEach((r,i)=>{
                if(r.left<0 || r.right>innerWidth+1 || r.bottom>innerHeight || r.top<0)
                  throw Error('Offscreen instrument '+i);
                blocks.slice(i+1).forEach((b,j)=>{
                  if(b.left<r.right && b.right>r.left && b.top<r.bottom && b.bottom>r.top)
                    throw Error('Overlap '+i+' / '+(i+j+1)+' at '+innerWidth);
                });
              });
            }""")
            shot('touch'+str(w))
            p.evaluate("""()=>{
              game.ui.prompt('L · Land on '+S.planets[3].data.name);
              const r=document.querySelector('#prompt').getBoundingClientRect();
              if(r.top<innerHeight/2+9 && r.bottom>innerHeight/2-9)throw Error('Prompt over reticle');
              game.ui.prompt(null);
            }""")
        p.evaluate("""()=>{
          game.governor.scale=.75;
          game.applyResolution();
          game.settings.bloom=true;
          game.settings.showFps=true;
          draw();
          const w=game.renderer.domElement.width,h=game.renderer.domElement.height;
          if(w!==Math.floor(innerWidth*.75)||h!==Math.floor(innerHeight*.75)||
             game.composer.readBuffer.width!==w || game.composer.readBuffer.height!==h)
            throw Error('Adaptive framebuffer mismatch');
          if(!game.renderer.info.autoReset) throw Error('Frame counters left enabled');
        }""")
        assert not errors,errors
        p.close()
    browser.close()
