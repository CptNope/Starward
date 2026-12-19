"""Hostile boarding, commander lock, dodge, impact and death. Serve dist on port 8766."""
from pathlib import Path
import os
import base64
from playwright.sync_api import sync_playwright

out=os.getenv('OPPOSITION_SHOTS')
if out:
    Path(out).mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for preset in os.getenv('OPPOSITION_TIERS','1,0,missing').split(','):
        p=browser.new_page(viewport={'width':1100,'height':680},device_scale_factor=1 if out else .6)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:500]) if 'Shader Error' in m.text else None)
        if preset=='missing':
            p.route('**/kit-lance.glb',lambda r:r.abort())
        tier=0 if preset=='0' else 1
        p.set_default_timeout(22000)
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+str(tier)+",autoQuality:false,music:false,bloom:false}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function('()=>window.game && game.ui')
        p.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Captain',0);
          const s=game.mode;
          const ship=s.spawnGroup({cls:'frigate',faction:1,n:1,level:2,role:'hostile',
            at:s.player.pos.clone(),disabled:true})[0];
          game.board(s,ship,false);
          const m=window.M=game.mode;
          game.ui.openMenu('character');
          const a=window.A=m.actors.find(v=>v.captain);
          if(!a.lance || m.actors.filter(v=>v.lance).length!==1)throw Error('Missing commander');
          if(m.actors.some(v=>!v.mesh.userData.armor))throw Error('Unarmored defender');
          for(const other of m.actors)if(other!==a)other.mesh.visible=false;
          a.target=m.me;a.cool=0;a.reaction=200;
          m.me.pos.copy(a.pos);m.me.pos.z+=10;
          window.tick=n=>{for(let i=0;i<n;i++){m.time+=.02;m.updateActor(a,.02)}};
          window.wall=true;
          m.env.blocksShot=pos=>wall && Math.abs(pos.z-a.pos.z-4)<.16;
          tick(12);
        }""")
        if preset=='1':
            p.wait_for_function("()=>A.mesh.getObjectByName('kit-lance')")
        def shot(name,side):
            if not out:
                return
            data=p.evaluate("""side=>{
              const c=M.camera.clone();c.clear();
              const center=A.pos.clone().setY(A.height*.54);
              c.position.copy(center);
              c.position.x+=side*A.height;
              if(side<0)c.position.y+=A.height*.69;
              c.position.z+=1.13*A.height;
              c.lookAt(center); c.fov=58; c.updateProjectionMatrix();
              game.renderFrame(M.scene,c);
              return game.canvas.toDataURL('image/jpeg',.96).split(',')[1];
            }""",side)
            (Path(out)/(name+preset+'.jpg')).write_bytes(base64.b64decode(data))
        assert p.evaluate("()=>A.blocked && !A.lance.sight.visible && !M.proj.list.length")
        p.evaluate("()=>{wall=false;tick(22)}")
        assert p.evaluate("()=>A.lance.phase==='charging' && A.lance.sight.visible")
        shot('commander',.76)
        p.evaluate("()=>{wall=true;tick(8)}")
        assert p.evaluate("()=>!A.lance.sight.visible && !A.aimTgt && !M.proj.list.length")
        p.evaluate("()=>{wall=false;tick(56);window.lock=A.lance.point.clone();M.me.pos.x+=2;tick(4)}")
        assert p.evaluate("()=>A.lance.phase==='locked' && A.lance.point.equals(lock)")
        p.evaluate("()=>tick(24)")
        assert p.evaluate("()=>M.proj.list.length===1 && M.proj.list[0].signature==='lance' && !A.lance.sight.visible")
        p.evaluate("""()=>{
          M.proj.clear(); A.hp=A.hpMax*.44;tick(84);
          if (A.lance.angles.length!==3 || A.lance.sight.count!==3)throw Error('Missing volley warning');
          A.hit(A.hpMax*.13,'kinetic',{owner:M.me,vel:A.pos.clone()});
          if(A.lance.phase!=='interrupted'||A.lance.sight.visible)throw Error('No interrupt');
          tick(113);
        }""")
        shot('fan',-.76)
        p.evaluate("()=>tick(26)")
        assert p.evaluate("()=>M.proj.list.length===3 && M.proj.list.every(v=>v.signature==='lance')")
        p.evaluate("()=>{tick(97);A.hit(100000,'kinetic',{owner:M.me})}")
        assert p.evaluate("()=>!A.alive && !A.lance.sight.visible && !!M.fallen.length")
        assert not errors,errors
        print('PASS',preset,'boarding, charge, cover, lock, fan, interruption and fall')
        if preset=='1':
            p.reload()
            p.wait_for_function('()=>window.game && game.ui')
            p.evaluate('''()=>{
              game.ui.close(); game.newGame('STARWARD','Captain',0);
              const planet=game.mode.planets[0].data;
              const job={id:'raid-demo',type:'raid',level:2,faction:1,giver:0,targetName:'Rook',
                title:'Camp',sysId:game.player.systemId,planetId:planet.id,reward:{credits:150,xp:40,rep:2}};
              game.player.missions.push(job);
              game.land(game.mode,planet);
              const m=game.mode;
              m.endIntro();
              const a=m.actors.find(v=>v.missionId===job.id);
              if (!a.lance || a.stationary || a.npc.name!=='Rook')throw Error('Missing raid chief');
              if (m.actors.some(v=>v.kind==='creature' && v.lance))throw Error('Armed wildlife');
              const before=game.player.credits;
              a.hit(1e5,'kinetic',{owner:m.meProxy});
              const after=game.player.credits;
              if (!job.done || after<=before || game.player.missions.includes(job))throw Error('Missing payout');
              a.hit(1e5,'kinetic',{owner:m.meProxy});
              if (game.player.credits!==after)throw Error('Double payout');
            }''')
            assert not errors,errors
            print('PASS surface raid, named commander and one contract payout')
        p.close()
    browser.close()
