"""Play a raid and a boarding action against the built game on port 8766."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out=os.getenv('SQUADS_SHOTS')
if out:
    Path(out).mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in os.getenv('SQUADS_TIERS','1,0').split(','):
        p=browser.new_page(viewport={'width':1280,'height':760},device_scale_factor=1 if out else .65)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:300]) if 'Shader Error' in m.text else None)
        p.set_default_timeout(30000)
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+tier+",autoQuality:false,music:false,bloom:false,footView:1}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function('()=>window.game && game.ui')
        p.add_style_tag(content='#lockhint,#toasts{display:none!important}')
        def snap(name):
            if out:
                p.screenshot(path=str(Path(out)/(name+tier+'.jpg')),quality=94)
        p.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Skipper',0);
          const planet=game.mode.planets[0].data;
          game.player.missions.push({id:'fort',type:'raid',level:2,faction:1,giver:0,targetName:'Rook',
            title:'Fort',sysId:game.player.systemId,planetId:planet.id,reward:{credits:150,xp:40,rep:2}});
          game.land(game.mode,planet);
          window.control=()=>{
            const m=window.M=game.mode;
            window.shots=[];
            const notify=m.proj.onFire;
            m.proj.onFire=(item,pos,a)=>{shots.push({time:m.time,actor:a});notify(item,pos,a)};
            // Drive the simulation at fixed steps while the renderer remains live.
            const update=m.update.bind(m);
            m.update=()=>{};
            window.tick=n=>{for(let i=0;i<n;i++){m.me.hp=m.ps.hpMax;update(.05)}};
          };
          control(); M.endIntro();
          const s=window.S=M.actors.find(a=>a.missionId==='fort').squad;
          if (s.members.length!==5 || !s.members.some(a=>a.reserve))throw Error('Missing fireteam');
          for (const a of M.actors) if (a.squad!==s) {a.alive=false;a.mesh.visible=false}
          const {x,z}=M.env.surface.camp;
          const blocks=M.env.boxes.filter(b=>b.barricade);
          if (!blocks.length || !M.scene.getObjectByName('Raid barricades'))throw Error('Missing barricades');
          for (const b of blocks) {
            const v=M.me.pos.clone().set((b.minX+b.maxX)/2,b.top-.14,(b.minZ+b.maxZ)/2);
            if (!M.env.blocksShot(v))throw Error('Shots pass through cover');
            const c=v.clone();M.env.collide(c,.5);
            if(c.equals(v))throw Error('No body collision');
          }
          // Let the posted watch complete its first pause.
          M.me.pos.set(x,M.env.height(x,z+65),z+65);
          tick(69);
          if(!s.members.some(a=>a.patrol && a.pos.distanceTo(a.home)>1))throw Error('No patrol');
          M.me.pos.set(x,M.env.height(x,z+19),z+19);
          M.yaw=0; M.pitch=-.09;
          for (const [i,a] of s.members.entries()){
            const u=x+[-2.7,-4,4,-5,0][i],v=z+[3,1,2,-6,-3][i];
            a.pos.set(u,M.env.height(u,v),v);
            a.mesh.rotation.y=Math.atan2(u-x,v-z-19);a.suspicion=1;
          }
          window.start=M.time;
          tick(12);
          M.updateHud();
          if(!S.engaged || !(S.release>start+2) || S.members.filter(a=>a.order==='Flank').length<2)
            throw Error('No ambush '+JSON.stringify(S.members.map(a=>[a.order,!!a.target])));
        }""")
        snap('ambush')
        p.evaluate("""()=>{
          tick(28);
          if (shots.some(o=>!o.actor.lance))throw Error('Shot before release');
          tick(13);
          if (!shots.some(o=>!o.actor.lance))throw Error('No opening fire');
          tick(21);
          const caller=S.call?.caller;
          if (!caller || !document.querySelector('#objective').textContent.includes('Hit the caller'))
            throw Error('Missing radio warning '+JSON.stringify(S.members.map(a=>[a.order,!!a.target,a.reserve])));
        }""")
        snap('radio')
        p.evaluate("""()=>{
          const a=S.call.caller;
          a.hit(1,'kinetic',{owner:M.meProxy,vel:a.pos.clone()});
          tick(3);
          if(S.call || !M.enemySignal.text.includes('stopped'))throw Error('Failed to interrupt');
          tick(72);
          if(S.call || !S.radio.used)throw Error('Repeat call');
          // Reload behind a physical barricade and step back into sight.
          const {x,z}=M.env.surface.camp;
          const b=M.env.boxes.find(o=>o.barricade && o.minZ>z+6);
          const cx=(b.minX+b.maxX)/2;
          const at=(o,u,v)=>o.pos.set(u,M.env.height(u,v),v);
          at(M.me,cx,z+16);
          at(a,cx,z+5.5);
          a.reload=1.8;a.rounds=0;a.tryCover=0;a.cover=null;
          a.hit(1,'kinetic',{owner:M.meProxy,vel:a.pos.clone()});
          tick(2);
          if (a.order!=='Cover' || !a.cover)throw Error('No usable cover '+a.order);
          const slot=a.cover;
          tick(25);
          if(a.pos.distanceTo(slot.hide)>.64)throw Error('Missed cover');
          tick(20);
          if(a.order!=='Peek' || a.pos.distanceTo(slot.peek)>1.2)throw Error('No peek '+a.order);
          game.leaveSurface(M);
          const space=game.mode;
          const ship=space.spawnGroup({cls:'gunship',faction:1,n:1,level:2,role:'hostile',at:space.player.pos.clone(),disabled:true})[0];
          game.board(space,ship,false);
          control();
          const s=window.S=M.squads.find(q=>q.room.index===1);
          window.roster=M.actors.length;
          const first=s.members[0];
          M.me.pos.set(15,0,0);M.yaw=-Math.PI/2;
          first.pos.set(30,0,0);first.mesh.rotation.y=Math.PI/2;first.suspicion=1;
          window.rear=M.actors.filter(a=>a.reserve || a.squad.room.index===2);
          window.captain=M.actors.find(a=>a.captain);
          tick(74);
          if (!s.call) throw Error('No request to second watch');
          tick(60);
          if (s.call || !s.radio.used || !rear.some(a=>a.squad===s && !a.reserve))
            throw Error('No response');
          window.reinforcement=rear.find(a=>a.squad===s && !a.reserve);
          window.before=reinforcement.pos.distanceTo(M.me.pos);
          tick(70);
          if (reinforcement.pos.distanceTo(M.me.pos)>=before || roster!==M.actors.length)
            throw Error('No movement or unplanned spawn '+JSON.stringify([before,reinforcement.pos.toArray(),reinforcement.order]));
          if(!captain.home.equals(captain.pos))throw Error('Abandoned bridge');
        }""")
        snap('deck')
        assert not errors,errors
        print('PASS',tier,'patrol, physical raid cover, reload, peek, timed opening, interrupt, deck reserve and captain')
        p.close()
    browser.close()
