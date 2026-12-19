"""Chrome visual checks for the existing exploration and loot loop."""
import os,base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out=os.getenv('SURFACE_SHOTS')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME_PATH'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for tier in os.getenv('SURFACE_TIERS','1,0').split(','):
        p=b.new_page(viewport={'width':1120,'height':670})
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda msg: errors.append(msg.text[:340]) if 'Shader Error' in msg.text else None)
        p.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:"+tier+",autoQuality:false,bloom:false}))")
        p.goto(os.environ.get('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function("()=>window.game && game.ui")
        p.evaluate("""()=>{
          game.ui.close();game.newGame('STARWARD','Seeker',0);
          window.visit=id=>{
            if(game.mode.kind==='ground')game.popFoot(game.mode);
            const [system,index]={desert:[2,1],ice:[4,2],jungle:[4,1],volcanic:[4,0],
              barren:[1,0],ocean:[3,3],toxic:[2,5],crystal:[16,0]}[id];
            const sys=game.getSystem(system), planet=sys.planets[index];
            if(planet.biome!==id) throw Error('Fixture changed');
            game.startSpace(sys.id,{type:'warp'});
            game.land(game.mode,planet);
            const f=window.F=game.mode, e=window.E=f.env;
            f.endIntro();f.pmesh.visible=f.viewGun.visible=false;
            for(const a of f.actors){a.alive=false;a.mesh.visible=false}
            game.ui.openMenu('crew');
            window.shot=(x,y,z,tx,ty,tz,fov=54)=>{
              const c=f.camera.clone();c.fov=fov;c.position.set(x,y,z);c.lookAt(tx,ty,tz);c.updateProjectionMatrix();
              f.me.pos.set(x,e.height(x,z),z); e.update(.02,f);
              game.renderFrame(f.scene,c);
              return game.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
            };
          };
          window.ruin=()=>{
            const f=F,e=E,b=f.crates.find(c=>c.relic);
            if(!b)return false;
            const {x,z}=b.pos, y=e.height(x,z);
            window.B=b;
            const arch=f.scene.children.find(g=>g.userData.ruin);
            const {back,variant}=arch.userData;
            window.ruinShot=()=>variant===1
              ? shot(x+1.7,y+2.7,z-back*24,x,y+6.5,z,69)
              : shot(x+3.7,y+3.6,z-back*12,x,y+5.97,z+back*3,71);
            window.boxShot=c=>{
              const {x,y,z}=c.pos,a=c.mesh.rotation.y+.65,d=c.relic?3.85:2.35;
              return shot(x+d*Math.sin(a),y+d*.47,z+d*Math.cos(a),x,y+(c.relic ? .55 : .07),z,48);
            };
            return true;
          };
        }""")
        def capture(name,code):
            if out:
                dest=Path(out)
                dest.mkdir(exist_ok=True,parents=True)
                (dest/(name+'-'+tier+'.jpg')).write_bytes(base64.b64decode(p.evaluate(code)))
        found=False
        seen=set()
        for biome in os.getenv("SURFACE_BIOMES","desert ice jungle volcanic toxic barren ocean crystal").split():
            p.evaluate("id=>{game.ui.close();visit(id)}",biome)
            if tier!='0':
                p.wait_for_function("()=>F.scene.getObjectByName(E.profile.plant)",timeout=15000)
            p.evaluate("""()=>{
              const f=F,e=E;
              const curtain=f.scene.getObjectByName(e.profile.weather);
              const sky=f.scene.getObjectByName('Atmosphere');
              const rock=f.scene.getObjectByName(e.biome.id+' rock');
              if(!curtain || !sky || !rock.count || !rock.geometry.attributes.color ||
                !f.scene.getObjectByName('Exposed beds').count) throw Error('Missing ground detail');
              const camps=f.scene.children.filter(g=>g.name==='Raider compound');
              if(camps.length!==e.sites.filter(s=>s.kind==='pirate').length ||
                camps.some(g=>g.children.length!==2))throw Error('Camp batches');
              const air=f.scene.getObjectByName('Ground air · '+e.biome.id);
              const night=['barren','crystal'].includes(e.biome.id);
              const stars=f.scene.getObjectByName('Night sky');
              if(!!stars!==night || stars?.material.fog)throw Error('Sky visibility');
              if(!air?.geometry.instanceCount || air.material.depthWrite ||
                 air.material.uniforms.gust!==sky.material.uniforms.gust ||
                 air.material.uniforms.clock!==curtain.material.uniforms.time)
                throw Error('Detached ground weather');
              const t=f.time;
              f.time=11; e.update(.02,f);
              const old=f.scene.fog.far, front=sky.material.uniforms.gust;
              if(front!==curtain.material.uniforms.gust || !curtain.visible) throw Error('Weather mismatch');
              f.time=23;e.update(.02,f);
              if(air.material.uniforms.clock.value!==23 || f.scene.fog.far===old || !(front.value>=0 && front.value<=1))
                throw Error('Static weather');
              f.time=11;e.update(.02,f);
              if(f.scene.fog.far!==old)throw Error('Clock drift');
              f.time=t;e.update(.02,f);
            }""")
            capture(biome,"""()=>{
              const e=E, k=e.formations.find(m=>m.span>5 && Math.hypot(m.x-e.pad.x,m.z-e.pad.z)<100)||e.formations[0];
              const d=k.span*2.14,a=k.yaw+Math.PI, x=k.x+d*Math.sin(a),z=k.z+d*Math.cos(a);
              return shot(x,e.height(x,z)+2.25,z,k.x,e.height(k.x,k.z)+k.span*.32,k.z,62);
            }""")
            assert p.evaluate("""()=>!!F.scene.getObjectByName(E.profile.plant+' understory') &&
                !!F.scene.getObjectByName('Surface shadows') && F.scene.children.some(g=>g.userData.ruin) &&
                !!F.scene.getObjectByName('Shallows')===!!E.biome.water""")
            capture('vista-'+biome,"""()=>{
              const p=E.surface.vista,a=p.yaw+.24,d=37;
              const x=p.x+d*Math.sin(a),z=p.z+d*Math.cos(a);
              return shot(x,Math.max(E.height(x,z)+3,E.height(p.x,p.z)+4),z,
                p.x,E.height(p.x,p.z)+12,p.z,53);
            }""")
            variant=p.evaluate("""()=>{
              const {x,z}=E.surface.vista;
              const mesh=F.scene.getObjectByName(E.biome.id+' landmark');
              if(!mesh || mesh.children.length>2 || !E.blocksShot({x,z,y:E.height(x,z)+2}))
                throw Error('Missing landmark or collision');
              if (!ruin()) throw Error('Missing vault');
              return F.scene.children.find(g=>g.userData.ruin).userData.variant;
            }""")
            capture('site-'+str(variant)+'-'+biome,'ruinShot()')
            if biome in ['desert','ice','volcanic','barren','ocean','crystal']:
                capture('camp-'+biome,"""()=>{
                  const s=E.sites.find(t=>t.kind==='pirate');
                  return shot(s.x-7.5,5.2,s.z+6.5,s.x+15,4,s.z-1,68);
                }""")
            capture('rock-'+biome,"""()=>{
              const k=E.scenery.filter(o=>o.kind==='rock').sort((a,b)=>b.r-a.r)[0];
              const x=k.x+6,z=k.z+8,y=E.height(k.x,k.z);
              return shot(x,Math.max(E.height(x,z)+1.8,y+2.4),z,k.x,y+1.6,k.z,58);
            }""")
            for kind in ('ore','crystal','relic'):
                if kind in seen:
                    continue
                if p.evaluate("""kind=>{
                  const m=window.M=F.deposits.find(d=>d.commodity===kind);
                  if(!m) return false;
                  window.seamShot=()=>{
                    const {x,y,z}=m.pos, a=m.mesh.rotation.y+.32;
                    const px=x+5*Math.sin(a),pz=z+5*Math.cos(a);
                    return shot(px,Math.max(y+1.45,E.height(px,pz)+1.85),pz,x,y-.12,z,53);
                  };
                  return true;
                }""",kind):
                    seen.add(kind)
                    capture('mineral-'+kind,'seamShot()')
                    if kind=='ore':
                        p.evaluate("""()=>{
                          const p=game.player,old=p.cargo;
                          window.oldCargo=old;
                          p.cargo={ore:11};
                          const d=M;
                          F.doInteract({type:'mine',d});
                          if(!(d.remaining>0) || p.cargo.ore!==12)throw Error('Partial yield');
                          for(let i=0;i<12;i++)F.update(.05);
                          F.me.pos.copy(d.pos);
                          if(!F.findInteract()?.label.includes(d.remaining+' left') ||
                            d.mesh.getObjectByName('Mineral yield').scale.y>=1 || F.extracting.has(d))
                            throw Error('Missing partial vein');
                          F.viewGun.visible=F.pmesh.visible=false;
                        }""")
                        capture('partial','seamShot()')
                        p.evaluate("""()=>{
                          const p=game.player,d=M,before=F.deposits.length,left=d.remaining;
                          p.cargo.ore=0;
                          F.doInteract({type:'mine',d});
                          F.doInteract({type:'mine',d});
                          for(let i=0;i<12;i++)F.update(.05);
                          if(p.cargo.ore!==left || F.deposits.includes(d) || F.deposits.length!==before-1 ||
                             d.mesh.getObjectByName('Mineral yield') || !d.mesh.parent ||
                             F.extracting.size)throw Error('Stale mining or cleanup');
                          F.viewGun.visible=F.pmesh.visible=false;
                          p.cargo=oldCargo;
                        }""")
                        capture('spent','seamShot()')
            if not found:
                found=True
                capture('ruin','ruinShot()')
                capture('relic','boxShot(B)')
                capture('case',"boxShot(F.crates.filter(c=>!c.relic).at(-1))")
                p.evaluate("""()=>{
                  const p=game.player;
                  const it={type:'crate',c:B};
                  B.locked=2; F.ps.hack=0; F.doInteract(it);
                  if(B.opened) throw Error('Lock bypassed');
                  const length=p.inventory.length;
                  const cargo=p.cargo;
                  p.cargo={ore:999};
                  while(p.inventory.length<39) p.inventory.push(p.inventory[0]);
                  F.ps.hack=2; F.doInteract(it);
                  if(!B.opened || B.empty || !B.relicPending || B.items.length!==1 ||
                     p.inventory[39].tier<3 || !F.crates.includes(B))throw Error('Partial loot');
                  F.me.pos.copy(B.pos);
                  if(!F.findInteract()?.label.includes('Xeno Relic'))throw Error('Missing remainder');
                  B.update(.85,1);
                  if (!B.mesh.getObjectByName('Reward · '+B.previewKind)?.visible ||
                      !F.findInteract()?.label.includes(B.items[0].name))throw Error('Pending preview');
                  window.vaultState={length,cargo};
                }""")
                capture('preview','boxShot(B)')
                p.evaluate("""()=>{
                  const {cargo,length}=vaultState,p=game.player,it={type:'crate',c:B};
                  p.inventory.length=length;
                  p.cargo=cargo;
                  const previous=p.cargo.relic||0;
                  F.doInteract(it); F.doInteract(it);
                  if(!B.empty || p.inventory.length!==length+1 || !F.opening.includes(B) ||
                     p.cargo.relic!==previous+1 || F.crates.includes(B))throw Error('Duplicate loot');
                  for(let i=0;i<14;i++)F.update(.05);
                  if(F.opening.includes(B) || B.mesh.getObjectByName('WestSeal').position.x>-.76)
                    throw Error('Vault animation');
                  const c=F.crates.find(c=>!c.relic);
                  F.doInteract({type:'crate',c});
                  for(let i=0;i<21;i++)F.update(.05);
                  if(!c.empty || c.mesh.getObjectByName('Lid').rotation.x> -1.7)
                    throw Error('Case animation');
                  F.pmesh.visible=F.viewGun.visible=false;
                }""")
                capture('open','boxShot(B)')
            assert p.evaluate("""tier=>{
              const {sun,dir}=E.sun;
              game.renderFrame(F.scene,F.camera);
              return sun.castShadow===!!tier && !!sun.shadow.map===!!tier &&
                sun.position.clone().sub(sun.target.position).normalize().dot(dir)>.99999;
            }""",int(tier)),errors
            assert not errors,errors
            print('PASS',tier,biome,variant,flush=True)
        assert found
        p.close()
    b.close()
