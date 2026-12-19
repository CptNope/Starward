"""Player ship tests. Serve dist on port 8766 and run with Playwright and Chrome."""
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
shots = os.getenv("CABIN_SHOTS")
classes = "fighter scout interceptor gunship corvette freighter frigate dreadnought".split()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for preset in os.getenv("CABIN_TIERS", "0,1,missing").split(","):
        tier = 1 if preset == 'missing' else int(preset)
        page = browser.new_page(viewport={"width": 1120, "height": 650}, device_scale_factor=1 if shots else .48)
        page.set_default_timeout(70000)
        errors, downloads = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: downloads.append(r.url) if "/kit-" in r.url else None)
        if preset == 'missing':
            page.route('**/kit-*.glb', lambda r: r.abort())
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({flight:'classic',quality:" +
                             str(tier) + ",autoQuality:false,bloom:true}))")
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Captain',0);
          const s=window.space=game.mode, p=game.player;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          s.player.throttle=0;s.player.vel.set(0,0,0);
          p.credits=5000000;p.parts=500;p.cargo.ore=7;
          window.useStation=id=>{
            const m=game.mode, st=m.env.plan.stations.find(t=>t.id===id);
            m.me.pos.set(st.x ? Math.sign(st.x)*2.13 : 0,0,st.z+(id==='helm'?1.75:id==='hatch'?-1.45:0));
            m.env.collide(m.me.pos,.55);
            const it=m.findInteract();
            if(it?.id!==id) throw Error('Cannot use '+id);
            m.doInteract(it);
          }
        }""")

        def capture(name, camera):
            if not shots:
                return
            data = page.evaluate("""cam=>{
              const m=game.mode, c=m.camera;
              if(m.pmesh)m.pmesh.visible=false;
              if(cam) {
                c.position.set(...cam.slice(0,3)); c.lookAt(...cam.slice(3,6));
                c.fov=cam[6]||72; c.updateProjectionMatrix();
              }
              game.renderFrame(m.scene,c);
              return game.canvas.toDataURL('image/jpeg',.94).split(',')[1]
            }""", camera)
            Path(shots).mkdir(exist_ok=True, parents=True)
            (Path(shots)/(name+'-'+preset+'.jpg')).write_bytes(base64.b64decode(data))

        detailed = tier and preset != 'missing'
        for hull in classes:
            page.evaluate("""id=>{
              game.player.cargo.ore=0;
              if(id!==game.player.ship.cls && !game.buyShip(id)) throw Error('Purchase '+id);
              game.player.cargo.ore=space.player.st.cargo;
              game.enterCabin();
              const m=game.mode;
              if(m.kind!=='cabin' || m.env.plan.aft<9)throw Error('Cabin entry');
              if(m.ps.weapons.length || m.actors.length || m.crates.length) throw Error('Unsafe home');
              m.env.update(0);
            }""",hull)
            if detailed:
                page.wait_for_function("""()=>['cannon','capacitor','bunk','cargo'].every(id=>game.mode.scene.getObjectByName('kit-'+id))""")
                if hull in ('frigate', 'dreadnought'):
                    page.wait_for_function("()=>game.mode.scene.getObjectByName('kit-reactor')")
            else:
                assert page.evaluate("""()=>['cannon','capacitor','bunk','cargo'].every(id=>game.mode.scene.getObjectByName('proxy-'+id).visible)""")
            z = page.evaluate("""()=>game.mode.env.plan.rooms.find(b=>b.island)?.z ?? -.55""")
            capture(hull,[1.46 if hull in ('freighter','gunship','frigate') else .24,2.14,z-3.58,0,1.75,z+.87,80])
            if hull == 'fighter':
                capture('common',[-.18,1.91,7.64,-4.11,1.85,7.64,47])
                page.evaluate("""()=>{
                  const lamps=game.mode.scene.getObjectByName('Loadout lamps').instanceColor;
                  const gun=lamps.getX(4);
                  window.prior=game.mode.scene.getObjectByName('rack-guns');
                  window.oldHull=space.player.mesh.getObjectByName('External equipment');
                  if(!game.ui.upgradeGear(game.player.equip.weapon1)) throw Error('Upgrade');
                  game.mode.env.update(0);
                  if(lamps.getX(4)===gun || lamps.getY(4)<=lamps.getX(4))throw Error('Gun tier lamp');
                  if(prior===game.mode.scene.getObjectByName('rack-guns') || oldHull.parent)
                    throw Error('Stale gear');
                }""")
                if detailed:
                    page.wait_for_function("()=>game.mode.scene.getObjectByName('kit-cannon')")
                capture('upgraded',[-.18,1.91,7.64,-4.11,1.85,7.64,47])
            page.evaluate("""()=>{
              if(game.mode.env.plan.stations.some(s=>s.id==='scan')){
                useStation('scan');
                if(game.ui.tab!=='galaxy')throw Error('Chart');
                game.ui.close();
              }
              useStation('power');
              if(game.ui.tab!=='inventory'||game.ui.sel!==game.player.equip.reactor.id)throw Error('Reactor selection');
              game.ui.close();useStation('hatch');
              if(game.mode!==space || game.modes.length!==1)throw Error('Bad return');
            }""")
            if shots and hull in ('fighter','frigate'):
                coords=page.evaluate('''()=>{
                  const p=space.player, r=p.mesh.userData.radius;
                  const pos=p.pos.clone().set(.83*r,1.28*r,1.85*r).applyQuaternion(p.quat).add(p.pos);
                  return [...pos.toArray(), ...p.pos.toArray(), 56];
                }''')
                capture('exterior-'+hull,coords)
            assert not errors, errors
            print('PASS',preset,hull,flush=True)

        page.evaluate("""()=>{
          game.land(space,space.planets[0].data);
          const f=game.mode;f.endIntro();f.fp=true;
          const p=game.player;
          game.equip(p.inventory.find(i=>i.kind==='pweapon'),'pweapon2');
          window.first=f.viewGun.children.at(-1);
          window.anchor=f.viewGun.userData.muzzle;
        }""")
        if detailed:
            page.wait_for_function("()=>game.mode.viewGun.getObjectByName('kit-carbine')")
        if shots:
            page.evaluate('''()=>{const f=game.mode; f.me.pos.copy(f.exit.pos); f.me.pos.z+=14; f.yaw=2.76; f.pitch=-.08; f.updateCamera(.05)}''')
            capture('field',None)
        page.keyboard.press('Digit2')
        page.wait_for_function("()=>game.mode.wIdx===1")
        if detailed:
            page.wait_for_function("()=>game.mode.viewGun.getObjectByName('kit-carbine')")
        assert page.evaluate("""()=>{
          const f=game.mode, p=game.player, g=f.pmesh.userData.gun;
          if(first.parent||f.viewGun.userData.muzzle!==anchor||!g.children.some(o=>o.name.startsWith(p.pequip.pweapon2.base)))return false;
          const pack=f.pmesh.getObjectByName('Personal equipment');
          if(!game.ui.upgradeGear(p.pequip.suit)||pack.parent||!f.pmesh.getObjectByName('Personal equipment'))return false;
          game.unequip('pweapon2'); game.unequip('pweapon1');
          if(f.viewGun.children.length!==1||g.children.length!==1||f.ps.weapons.length)return false;
          const old=f.env.shipMesh.getObjectByName('External equipment');
          game.unequip('engine');
          if(old.parent||f.env.shipMesh.getObjectByName('External equipment').children.some(o=>o.name.startsWith('Engine ')))return false;
          f.me.pos.copy(f.exit.pos); f.me.pos.z+=7;game.enterCabin();
          const paused=f.env.shipMesh.getObjectByName('External equipment');
          game.unequip('weapon1');
          if(paused.parent || game.mode.kind!=='cabin')return false;
          useStation('helm');
          if (!f.intro?.done) throw Error('Missing launch');
          f.endIntro();
          return game.mode===space && space.seated && game.modes.length===1;
        }""")
        if not tier:
            assert not downloads, downloads
        assert not errors, errors
        print('PASS',preset,'weapon swap, suit upgrade, unarmed, parked hull, cabin edits and launch',flush=True)
        page.close()
    browser.close()
