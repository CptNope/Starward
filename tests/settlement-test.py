"""Build and serve dist on 8766. Use SETTLEMENT_SHOTS for in-game captures."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("SETTLEMENT_SHOTS")
if out:
    Path(out).mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("SETTLEMENT_TIERS", "0,1,2,missing").split(","):
        tier = 1 if preset == 'missing' else int(preset)
        page = browser.new_page(viewport={"width": 1120, "height": 660}, has_touch=True, device_scale_factor=1 if out else .55)
        errors, requests = [], []
        page.set_default_timeout(60000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: requests.append(r.url) if "/kit-" in r.url else None)
        if preset == 'missing':
            page.route("**/kit-*.glb", lambda r: r.abort())
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({flight:'classic',quality:"+
                             str(tier)+",autoQuality:false,bloom:true}))")
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        if out:
            page.add_style_tag(content="#toasts{display:none!important}")

        def shot(name):
            if out:
                page.screenshot(path=str(Path(out)/(name+'-'+preset+'.jpg')),quality=93)

        def scene(name, camera):
            if not out:
                return
            data = page.evaluate("""v=>{
              const f=game.mode,c=f.camera.clone(),vis=f.pmesh.visible;
              f.pmesh.visible=false;c.clear();
              c.position.set(port.center.x+v[0],v[1],port.center.z+v[2]);
              c.lookAt(port.center.x+v[3],v[4],port.center.z+v[5]);
              c.fov=v[6];c.updateProjectionMatrix();
              game.renderFrame(f.scene,c);
              f.pmesh.visible=vis;
              return game.canvas.toDataURL('image/jpeg',.96).split(',')[1]
            }""",camera)
            (Path(out)/(name+'-'+preset+'.jpg')).write_bytes(base64.b64decode(data))

        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Skipper',0);
          const p=game.player;
          p.crew.push({id:'crewA',name:'Sam',role:'engineer',away:true,level:1,seed:16,species:0,faction:null});
          window.survey=()=>{
            const s=game.mode; s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
            s.player.throttle=0;s.player.vel.set(0,0,0);
            game.ui.landing(s,s.planets[0]);
          };
          window.arrive=()=>{
            game.mode.updateDescent(3);
            const f=game.mode;f.endIntro();
            window.port=f.env.towns[0];
            window.at=(pos,dx=0,dz=0)=>{
              f.me.pos.set(pos.x+dx,f.env.height(pos.x+dx,pos.z+dz),pos.z+dz);
              f.env.collide(f.me.pos,.55);
              return f.findInteract();
            };
            window.use=(...args)=>{
              const it=at(...args);
              if(!it)throw Error('No interaction at '+JSON.stringify(args));
              f.doInteract(it);return it.type;
            };
            if(!f.party.length||port.name!=='Mica Field')throw Error('Landing');
          };
          survey();
        }""")
        shot('survey')
        page.get_by_text("Land near Mica Field", exact=False).tap()
        page.evaluate("()=>arrive()")
        if tier and preset!='missing':
            page.wait_for_function("()=>['hab','bazaar','relay'].every(id=>game.mode.scene.getObjectByName('kit-'+id))")
        else:
            assert page.evaluate("()=>['hab','bazaar','relay'].every(id=>game.mode.scene.getObjectByName('proxy-'+id).visible)")
        page.evaluate("""()=>{
          const f=game.mode, e=f.env, square=f.scene.getObjectByName(port.name);
          const crowd=square.getObjectByName('Market visitors'), prev=f.me.pos.clone();
          const weather=f.scene.getObjectByName(e.profile.weather);
          at(port.board);e.update(.01,f);
          if(weather.visible) throw Error('Weather through hall roof');
          at(port.center);
          e.update(.01,f);
          if(!weather.visible) throw Error('Missing weather on street');
          if(!crowd.visible) throw Error('No visitors');
          const walkers=crowd.children.filter(c=>c.isGroup);
          if(walkers.length<2 || walkers.some(w=>w.userData.gun)) throw Error('Visitor kit');
          const start=walkers.map(w=>w.position.clone());
          let walked=false, paused=false;
          for(let i=0;i<340;i++) {
            e.update(.1,f);
            for (const [j,w] of walkers.entries()){
              if(w.position.distanceTo(start[j])>4) walked=true;
              if(w.userData.crewProps?.Inspect?.visible) paused=true;
              const v=square.localToWorld(w.position.clone()), before=v.clone();
              e.collide(v,.49);
              if(v.distanceTo(before)>.01)throw Error('Visitor hit a stall');
            }
          }
          if(!walked || !paused) throw Error('Missing errands');
          f.me.pos.set(port.center.x+105,0,port.center.z);
          e.update(.1,f);
          if(crowd.visible) throw Error('Distant crowd');
          at(port.center);
          e.update(.05,f);
          f.me.pos.copy(prev);
        }""")
        scene('skyline',[26,24,38,0,1,-3,55])
        scene('square',[1,3.1,16,0,2.7,-8,76])
        scene('market',[-1,2.5,3,13,2.25,0,45])
        scene('hall',[0,2,-8.5,0,2,-16,75])
        assert page.evaluate("""()=>{
          for(const role of ['merchant','medic','engineer']){
            const resident=port.people.find(p=>p.role===role);
            if(at(resident).a?.npc?.role!==role)throw Error('Missing '+role);
          }
          return use(port.board,0,1.7)==='dispatch';
        }""")
        shot('board')
        def job(action, name):
            return page.locator('[data-a=local][data-v^="'+action+'/"][data-v$="-'+name+'"]')

        job('take','power').tap()
        job('take','supply').tap()
        job('take','survey').tap()
        assert job('pay','supply').is_disabled()
        page.evaluate("""()=>{
          const p=game.player;
          if(p.missions.length!==3)throw Error('Acceptance');
          game.ui.close();
          if(use(port.breaker,-1,0)!=='fieldwork')throw Error('Breaker');
          use(p.missions.find(m=>m.job==='survey').steps[0]);
          game.loadGame(); survey();
        }""")
        page.locator('[data-a=landgo]').filter(has_text="Mica Field").tap()
        page.evaluate("""()=>{
          arrive();
          const p=game.player,m=p.missions.find(m=>m.job==='survey');
          if(m.step!==1||p.missions.find(m=>m.job==='power').step!==1)throw Error('Lost progress');
          use(m.steps[1]);
          use(port.relay,0,1);
          const other=game.mode.env.towns[1];
          use(other.board,-1.8,0);
          if(game.ui.terminal!==other || document.querySelector('[data-v^="pay/"]'))throw Error('Wrong terminal');
          game.ui.close();
          p.cargo.med=1;
          p.orders={period:Math.floor(p.time/3600),bonus:false,seen:[],list:[]}; // captain's orders pay separately
          window.before={credits:p.credits,rep:p.rep[port.faction],parts:p.parts||0,crew:p.crew[0].fieldXP||0,
             rewards:p.missions.reduce((n,m)=>n+m.reward.credits,0)};
          use(port.board,0,1.8);
          game.mode.party[0].pos.copy(game.mode.me.pos);
        }""")
        page.set_viewport_size({"width": 812, "height": 375})
        shot('handoff')
        for name in ['power','supply','survey']:
            job('pay',name).tap()
        assert page.evaluate("""()=>{
          const p=game.player;
          if(p.cargo.med||p.missions.length||p.career.jobs!==3||p.credits!==before.credits+before.rewards||
             p.rep[port.faction]!==before.rep+6||p.parts!==before.parts+1||p.crew[0].fieldXP!==before.crew+15)
            throw Error('Payout '+JSON.stringify([p.cargo,p.credits,p.career,p.rep,p.parts,p.crew[0].fieldXP,before]));
          if(document.querySelector('[data-a=local]'))throw Error('Duplicate jobs');
          game.ui.close();
          p.rep[port.faction]=-40;use(port.board,0,1.7);
          if(game.ui.modal)throw Error('Hostile access');
          game.loadGame();
          return game.player.career.jobs===3 && game.player.localJobs[port.id].paid.length===3;
        }""")
        if not tier:
            assert not requests,requests
        assert not errors,errors
        print('PASS',preset,'landing, services, contracts, return, cargo, crew credit and persistence',flush=True)
        page.close()
    browser.close()
