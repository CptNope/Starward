"""Render desktop and touch HUD, exercise focus, on-foot audio and cover."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in (1,0):
        p=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda msg:errors.append(msg.text[:200]) if 'Shader Error' in msg.text else None)
        p.set_default_timeout(60000)
        if not tier:
            p.route('**/field.mp3',lambda route:route.abort())
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+str(tier)+",autoQuality:false,bloom:false,footView:1}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function("()=>window.game && game.ui")
        p.keyboard.press('Control')
        p.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Rook',0);
          const sys=game.getSystem(2);
          game.startSpace(sys.id,{type:'warp'});
          game.land(game.mode,sys.planets[1]);
          const f=window.F=game.mode;
          f.endIntro();
          for(const a of f.actors){a.alive=false;a.mesh.visible=false;}
          const ruin=f.scene.children.find(g=>g.userData.ruin);
          const {x,z}=ruin.position;
          const sign=ruin.userData.back;
          f.me.pos.set(x,0,z-sign*12);f.yaw=sign===1?Math.PI:0;
          f.pitch=.065;
          f.updateCamera(0);
          game.audio.ensure();
        }""")
        p.add_style_tag(content='#toasts,#lockhint{display:none!important}')
        assert p.evaluate('()=>game.audio.ready')==bool(tier)
        p.evaluate("""tier=>{
          const a=game.audio;
          if(a.ctx.state!=='running')throw Error('Audio suspended');
          if(tier && a.bank.duration<6)throw Error('Short audio bank');
          if(!tier && a.bank)throw Error('Expected fallback');
          a.vol=0;
          if(a.sample('heavy',1))throw Error('Muted sample');
          a.vol=.35;
          if(a.sample('rifle',.12)!==!!tier)throw Error('Wrong sample path');
        }""",tier)
        def shot(name):
            if os.getenv('FIELD_SHOTS'):
                dest=Path(os.environ['FIELD_SHOTS'])
                dest.mkdir(exist_ok=True,parents=True)
                p.screenshot(path=str(dest/(name+'-'+str(tier)+'.jpg')),quality=94)
        p.wait_for_function("()=>document.querySelector('#heading').dataset.view")
        shot('explore')
        p.mouse.move(640,360)
        p.mouse.down(button='right')
        p.wait_for_function('()=>F.focus>.8 && F.camera.fov<63')
        shot('focus')
        p.mouse.up(button='right')
        p.wait_for_function('()=>F.camera.fov>69.8')
        p.evaluate("""()=>{
          const f=F,w=f.ps.weapons[0], wall=f.env.blocksShot;
          const a=window.foe=f.addActor({kind:'npc',team:'h',level:1,hp:180,stationary:true,
            pos:f.me.pos.clone().setZ(f.me.pos.z-8*Math.cos(f.yaw)),
            npc:{name:'Raider',seed:5,species:0,role:'soldier',weapon:w,faction:null}});
          a.target=f.me;a.reaction=100;a.cool=0;
          const mid=(f.me.pos.z+a.pos.z)/2;
          f.env.blocksShot=v=>Math.abs(v.z-mid)<.13;
          const rounds=w.weapon.mag;
          for(let i=0;i<40;i++)f.updateActor(a,.05);
          if(!a.blocked || a.aimTgt || a.rounds!==rounds)throw Error('Cover '+JSON.stringify([a.blocked,!!a.aimTgt,a.rounds,rounds,a.pos.toArray(),f.me.pos.toArray(),a.windup,a.sightAt]));
          f.env.blocksShot=wall;
          a.sightAt=0;f.updateActor(a,.016);
          if(a.windup<.7 || a.blocked)throw Error('Missing windup');
          a.cool=100;
          f.pitch=-.085;
          f.updateCamera(0);
        }""")
        p.mouse.down()
        p.wait_for_function('()=>F.confirm && F.confirm.amount>0')
        p.mouse.up()
        p.evaluate("""()=>{
          const f=F;
          if(foe.hp>=180 || !foe.nextFlinch)throw Error('Missing hit');
          f.playerHit(5,'kinetic',{owner:foe});
          if(!f.incoming || f.incoming.kind!=='shield')throw Error('Shield response');
          f.updateHud();
        }""")
        shot('hit')
        p.keyboard.press('r')
        p.wait_for_function("()=>F.reloadPhase>.15 && document.querySelector('#hud.loading')")
        shot('reload')
        p.wait_for_function('()=>!F.reloading')
        p.set_viewport_size({'width':844,'height':390})
        p.evaluate("()=>game.touch.activate()")
        p.wait_for_selector('[data-b=aim]')
        def overlaps():
            return p.evaluate("""()=>{
              const visible=['#tl','#heading','#bl','#radar','#objective','#ttop',...Array.from(document.querySelectorAll('#tbtns button'),b=>'[data-b='+b.dataset.b+']')];
              const hits=[];
              const readout=document.querySelector('.fieldweapon .ammo').getBoundingClientRect();
              if(readout.right>document.querySelector('#bl').getBoundingClientRect().right)hits.push('ammo');
              visible.forEach((s,i)=>{
                const r=document.querySelector(s).getBoundingClientRect();
                if(!r.width)return;
                if(r.x<0 || r.right>innerWidth+1 || r.y<0 || r.bottom>innerHeight+1)hits.push(s);
                for(const other of visible.slice(i+1)){
                  const o=document.querySelector(other).getBoundingClientRect();
                  if(o.width && r.x<o.right && r.right>o.x && r.y<o.bottom && r.bottom>o.y)hits.push(s+' '+other);
                }
              });
              return hits;
            }""")
        shot('touch')
        print('touch intersections',overlaps(),flush=True)
        assert not overlaps()
        p.evaluate("()=>{game.input.gp=null;game.touch.btn.aim=true;}")
        p.wait_for_function('()=>F.focus>.7')
        p.evaluate("()=>game.touch.btn.aim=false")
        p.set_viewport_size({'width':390,'height':844})
        shot('portrait')
        assert not overlaps(),overlaps()
        assert not errors,errors
        print('PASS',tier,'focus, hit, cover, audio, reload and HUD',flush=True)
        p.close()
    browser.close()
