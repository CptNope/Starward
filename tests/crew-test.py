"""Crew integration. Serve dist on 8766 and run with Playwright and Chrome."""
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("CREW_SHOTS")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("CREW_TIERS", "0,1,2,missing").split(","):
        tier = 1 if preset == "missing" else int(preset)
        page = browser.new_page(viewport={"width": 1120, "height": 660}, has_touch=True,
                                device_scale_factor=1 if out else .55)
        page.set_default_timeout(45000)
        errors, downloads = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: downloads.append(r.url) if ".glb" in r.url else None)
        if preset == "missing":
            page.route("**/*.glb", lambda r: r.abort())
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({flight:'classic',quality:" +
                             str(tier) + ",autoQuality:false,bloom:true}))")
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        if out:
            Path(out).mkdir(parents=True, exist_ok=True)
            page.add_style_tag(content='#toasts{display:none!important}')

        def select(key):
            page.locator('[data-a=crew][data-v="' + key + '"]').tap()

        def shot(name):
            if out:
                page.screenshot(path=str(Path(out)/(name+"-"+preset+".jpg")), quality=92)

        def render(name, view):
            if not out:
                return
            data = page.evaluate("""v=>{
              const f=game.mode, cam=f.camera.clone(), visible=f.pmesh.visible;
              f.pmesh.visible=false;cam.clear();cam.position.set(...v.slice(0,3));
              cam.lookAt(...v.slice(3,6));cam.fov=v[6];cam.updateProjectionMatrix();
              game.renderFrame(f.scene,cam);f.pmesh.visible=visible;
              return game.canvas.toDataURL('image/jpeg',.95).split(',')[1];
            }""", view)
            (Path(out)/(name+"-"+preset+".jpg")).write_bytes(base64.b64decode(data))

        page.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Captain',0);
          const s=window.space=game.mode,p=window.P=game.player;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          s.player.throttle=0;s.player.vel.set(0,0,0);p.credits=1e6;
          game.buyShip('corvette');
          game.ui.openStation(s.stations[0].data,s,'bar');
          game.ui.barNpcs.slice(0,3).forEach((c,i)=>{
            c.role=['scientist','medic','engineer'][i];c.species=i === 0 ? 1 : 0;
            c.name=['Tala Venn','Iona Vale','Ren Tao'][i];c.speciesName=game.U.species[c.species].name;
            game.ui.handlers.hire.call(game.ui,c.id);
          });
          if(p.crew.length!==3)throw Error('Recruitment');
          game.ui.close();game.ui.openMenu('crew');
        }""")
        select('0/post/away')
        select('0/kit/pweapon')
        page.locator('[data-a=dlg][data-v="0"]').click()
        assert page.locator('[data-v="0/dismiss"]').is_disabled()
        select('1/view')
        select('1/post/away')
        select('2/view')
        assert page.locator('[data-v="2/post/away"]').is_disabled()
        select('2/post/wing')
        page.evaluate("""()=>{
          game.ui.close(); game.enterCabin();
          const m=game.mode, w=m.env.watch;
          if(w.members.size!==2||w.members.has(P.crew[2]))throw Error('Crew duplication');
          window.initial=w.members.get(P.crew[0]).mesh.position.clone();
          game.ui.openMenu('crew');
        }""")
        if out:
            page.wait_for_function("()=>game.mode.scene.getObjectByName('kit-console') || game.mode.scene.getObjectByName('proxy-console')")
            render('watch',[0.6,1.94,1.84,-2.48,1.57,-.55,61])
        page.evaluate("""()=>{
          const m=game.mode,w=m.env.watch;
          for(let i=0;i<155;i++)w.update(.05);
          if(initial.distanceTo(w.members.get(P.crew[0]).mesh.position)<.5)throw Error('Watch not moving');
          const m1=w.members.get(P.crew[0]).mesh;
          m.me.pos.copy(m1.position);m.me.pos.x*=.78;
          if(m.findInteract()?.type!=='crew')throw Error('Cannot talk on watch');
          game.ui.openMenu('crew')
        }""")
        select("0/view")
        shot("roster")
        select("0/talk")
        page.get_by_text("What brought you aboard?", exact=True).click()
        shot("talk")
        page.get_by_text("Check in", exact=False).click()
        assert page.get_by_text("Checked in", exact=False).is_disabled()
        assert page.evaluate("()=>P.crew[0].trust===6")
        page.evaluate("""()=>{
          game.ui.close();game.leaveCabin(game.mode,false);
          game.land(space,space.planets[0].data);
          const f=window.F=game.mode; f.endIntro();
          if(f.party.length!==2)throw Error('Deployment');
          for(const a of f.actors)if(!a.companion){a.alive=false;a.mesh.visible=false}
          f.me.hp=0.35*f.ps.hpMax;
          window.medStart=f.me.hp;
          window.leader=f.party[0];
          if(f.proj.canHit(f.meProxy,leader.proxy)||f.proj.canHit(leader,f.meProxy))throw Error('Friendly fire');
          f.me.pos.z+=8;
        }""")
        page.wait_for_function("()=>F.me.hp>medStart && F.me.pos.distanceTo(leader.pos)<4")
        page.keyboard.press('KeyQ')
        page.wait_for_function("()=>game.mode.order==='hold'")
        detailed = tier and preset != 'missing'
        if detailed:
            page.wait_for_function("()=>F.party.every(a=>a.mesh.getObjectByName('kit-fieldpack'))")
            assert page.evaluate("()=>leader.mesh.userData.hero==='character-ranger.glb'&&F.party[1].mesh.userData.hero==='character-medic.glb'")
        else:
            assert page.evaluate("()=>leader.mesh.getObjectByName('proxy-fieldpack').visible")
        if out:
            coords=page.evaluate("""()=>{
              const {x,y,z}=F.me.pos;
              F.party.forEach((a,i)=>{a.pos.set(x+(i?1.05:-1.05),F.env.height(x+(i?1.05:-1.05),z),z);a.mesh.rotation.y=Math.PI});
              game.ui.openMenu('crew');
              return [x,y,z];
            }""")
            x,y,z=coords
            render('away',[x,y+1.5,z+5.5,x,y+1.49,z,39])
            render('packs',[x,y+1.58,z-5.5,x,y+1.49,z,39])
            page.evaluate("()=>game.ui.close()")
        page.evaluate("()=>game.ui.openMenu('crew')")
        select("0/order/quiet")
        assert page.evaluate("()=>F.order==='quiet'&&F.party.every(a=>!a.target)")
        select("0/order/hold")
        page.evaluate("""()=>{
          game.ui.close();
          const old=leader.pos.clone(); F.me.pos.x+=6;
          for(let i=0;i<10;i++) F.update(.04);
          if(old.distanceTo(leader.pos)>.01)throw Error('Hold');
          F.me.pos.copy(leader.pos); F.me.pos.z+=1;
          const kits=P.inventory.length;
          leader.hit(99999,'kinetic',null);
          for(let i=0;i<25;i++) F.update(.04);
          if(leader.fall?.clip!=='Down'||leader.mesh.userData.gun.visible)throw Error('Down pose');
          const it=F.findInteract();
          if(it?.type!=='revive'||!leader.npc.injured)throw Error('Injury');
          F.doInteract(it);F.doInteract(it);
          if(!leader.alive||leader.fall||!leader.mesh.userData.gun.visible||kits-P.inventory.length!==1||leader.npc.injured)throw Error('Rescue');
          F.me.pos.copy(F.exit.pos);F.me.pos.z+=7;game.enterCabin();
          if(game.mode.env.watch.members.size)throw Error('Paused field duplicate');
          game.leaveCabin(game.mode,false); game.leaveSurface(F);
          window.board=peace=>{
            const target=space.spawnGroup({cls:'fighter',faction:1,n:1,level:1,role:'visit',at:space.player.pos.clone(),disabled:!peace})[0];
            game.board(space,target,peace);
          };
          board(true);
          if(game.mode.party.length)throw Error('Peaceful visit');
          game.finishBoarding(game.mode,'leave');board(false);
          const m=game.mode;
          if (m.party.length!==2)throw Error('Boarding party');
          const enemies=m.actors.filter(a=>a.team==='h');
          for (const a of enemies) {a.alive=false;a.mesh.visible=false}
          const t=window.enemy=enemies[0];
          t.alive=true;t.mesh.visible=true;t.hp=1;t.shield=0;t.pos.copy(m.me.pos);t.pos.x+=5;
          t.stationary=true;t.cool=1e5;t.aggro=0;
          const mission={id:'crew-proof',type:'raid',giver:null,title:'Test',reward:{credits:1,xp:1,rep:0}};
          P.missions.push(mission);t.missionId=mission.id;
          P.crew[0].fieldXP=29;
        }""")
        if out:
            page.evaluate("""()=>{
              const f=game.mode;
              for (const a of f.party) { a.cool=4; a.reaction=0; }
              for(let i=0;i<9;i++)f.update(0.04);
              game.ui.openMenu('crew');
            }""")
            pos = page.evaluate("()=>game.mode.me.pos.toArray()")
            x,y,z=pos
            render('boarding',[x+4.1,1.5,z+3.9,x+.25,1.54,z,48])
            page.evaluate("()=>game.ui.close()")
        page.wait_for_function("()=>!enemy.alive")
        assert page.evaluate("""()=>{
          const m=game.mode;
          if(P.crew[0].fieldXP<30 || P.crew[2].fieldXP!==5 || P.missions.length)throw Error('Party kill credit');
          m.party[0].hit(1e5,'kinetic',null);
          game.finishBoarding(m,'leave');
          game.save(false); game.loadGame();
          const s=game.mode,p=game.player,c=p.crew[0];
          if(!c.away||!c.injured||!c.kit.pweapon||c.fieldXP<30)throw Error('Save');
          game.dock(s,s.stations[0].data);
          return !c.injured&&c.condition===1;
        }""")
        if not tier:
            assert not downloads
        assert not errors, errors
        print('PASS',preset,'watch, gear, orders, treatment, boarding, assist, promotion and save',flush=True)
        page.close()
    browser.close()
