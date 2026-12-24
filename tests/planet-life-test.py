"""Planet life: species rosters, neutral wildlife, cataloguing, travelers and points of interest.
Serve dist on 8766. LIFE_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("LIFE_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for tier in ([1, 0] if not out else [2]):
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .6)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(60000)
        page.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
          {quality:%d,autoQuality:false,bloom:true,flight:'classic',footView:1}))""" % tier)
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate("()=>{game.ui.close(); game.newGame('LIFE','Captain',0); clearTimeout(game.welcome);}")
        page.wait_for_function("()=>game.mode && game.mode.kind==='space'")

        def land(i):
            return page.evaluate("""i=>{
              const s=game.mode; game.land(s, s.planets[i % s.planets.length].data); const m=window.F=game.mode; m.endIntro?.();
              const env=m.env, c=m.actors.filter(a=>a.kind==='creature');
              return {roster:env.roster.map(r=>r.temper), species:new Set(c.map(a=>a.species).filter(Boolean)).size, creatures:c.length,
                neutral:c.filter(a=>a.team==='n').length, travelers:m.actors.filter(a=>a.traveler).length,
                travelerSpecies:new Set(m.actors.filter(a=>a.traveler).map(a=>a.npc.species)).size, pois:env.pois.length, kinds:[...new Set(env.pois.map(p=>p.kind))]};
            }""", i)

        info = land(0)
        assert len(info['roster']) >= 4 and 'grazer' in info['roster'] and 'predator' in info['roster'], info
        assert info['species'] >= 3 and info['neutral'] > 0 and info['travelers'] >= 2 and info['pois'] >= 6, info

        # Cataloguing: walk up to a species and it's logged with a bounty.
        res = page.evaluate("""()=>{
          const m=F, P=game.player, cr=P.credits, a=m.actors.find(x=>x.alive&&x.species);
          m.me.pos.copy(a.pos).add({x:6,y:0,z:0,isVector3:true}); m.scanT=0; m.update(0.05);
          return {logged:Object.keys(P.xeno||{}).length, paid:P.credits>cr, xeno:P.career?.xeno||0};
        }""")
        assert res['logged'] >= 1 and res['paid'], res

        # A grazer bolts when you crowd it; hitting one sends the herd running but keeps them neutral.
        res = page.evaluate("""()=>{
          const m=F, a=m.actors.find(x=>x.alive&&x.temper==='grazer');
          if(!a) return {skip:true};
          for(const o of m.actors) if(o.team==='h') {o.alive=false; o.mesh.visible=false;}
          m.me.pos.copy(a.pos).add({x:3,y:0,z:0,isVector3:true});
          const d0=a.pos.distanceTo(m.me.pos);
          for(let i=0;i<40;i++){ m.me.pos.copy(m.me.pos); m.updateActor(a,0.05); }
          const fled=a.pos.distanceTo(m.me.pos)>d0+1;
          a.hit(1,'kinetic',{owner:m.me});
          return {fled, team:a.team, flee:a.fleeT>0};
        }""")
        assert res.get('skip') or (res['fled'] and res['team'] == 'n' and res['flee']), res

        # A territorial animal charges when you come close.
        res = page.evaluate("""()=>{
          const m=F, a=m.actors.find(x=>x.alive&&x.temper==='territorial') || Object.assign(m.actors.find(x=>x.alive&&x.team==='n'), {temper:'territorial'});
          m.me.pos.copy(a.pos).add({x:4,y:0,z:0,isVector3:true}); m.updateActor(a,0.05);
          return {team:a.team,target:a.target===m.me};
        }""")
        assert res['team'] == 'h' and res['target'], res

        # Hunting pays in biomatter.
        res = page.evaluate("""()=>{
          const m=F, P=game.player, a=m.actors.find(x=>x.alive&&x.temper);
          P.cargo={}; a.hit(1e6,'kinetic',{owner:m.me});
          const c=m.crates.at(-1); if(!c) return {err:'no drop'};
          m.me.pos.copy(c.pos); m.doInteract({type:'crate',c});
          return {bio:P.cargo.bio||0};
        }""")
        assert res.get('bio', 0) > 0, res

        # Every kind of point of interest does its thing.
        res = page.evaluate("""()=>{
          const m=F, P=game.player, out={};
          for (const p of m.env.pois) {
            if (out[p.kind]) continue;
            m.me.pos.set(p.x+1, m.env.height(p.x+1,p.z), p.z);
            const it=m.findInteract(); if(it?.type!=='poi') { out[p.kind]='no prompt '+(it&&it.type); continue; }
            const before={cargo:JSON.stringify(P.cargo),crates:m.crates.length,actors:m.actors.length,xp:P.xp+P.level*1e6};
            m.me.hp=1; m.doInteract(it);
            out[p.kind]= p.kind==='forage' ? JSON.stringify(P.cargo)!==before.cargo
              : p.kind==='pod' ? m.crates.length>before.crates
              : p.kind==='nest' ? m.actors.length>before.actors
              : p.kind==='shrine'||p.kind==='spring' ? m.me.hp===m.ps.hpMax
              : p.kind==='cairn' ? m.env.pois.every(o=>o.revealed) : true;
          }
          return out;
        }""")
        assert all(v is True for v in res.values()), res

        # Travelers have something to offer.
        res = page.evaluate("""()=>{
          const m=F, P=game.player, out=[];
          P.cargo.bio=5;
          for (const a of m.actors.filter(x=>x.alive&&x.traveler)) {
            game.ui.talk(a.npc,m,a);
            const btns=[...document.querySelectorAll('.dlg [data-a=dlg]')].map(b=>b.textContent);
            out.push({kind:a.traveler,btns:btns.length});
            const i=game.ui.dlgButtons.findIndex(b=>!b.disabled && /Share|Sell Xeno|worth digging|brings you|radio/.test(b.label));
            if(i>=0) game.ui.handlers.dlg.call(game.ui,String(i));
            out.at(-1).text=document.querySelector('.dlg .dt')?.textContent.slice(0,60);
            game.ui.close();
          }
          return out;
        }""")
        assert res and all(r['btns'] >= 3 for r in res), res

        if out:
            for i in range(4):
                page.evaluate("""i=>{const s=game.modes[0]; game.leaveSurface(F); game.land(s,s.planets[i%s.planets.length].data); window.F=game.mode; F.endIntro?.();
                  const a=F.actors.filter(x=>x.alive&&x.species).sort((p,q)=>p.pos.distanceTo(F.me.pos)-q.pos.distanceTo(F.me.pos))[0];
                  if(a){ F.me.pos.copy(a.pos).add({x:12,y:0,z:9,isVector3:true}); F.me.pos.y=F.env.height(F.me.pos.x,F.me.pos.z); F.yaw=Math.atan2(F.me.pos.x-a.pos.x,F.me.pos.z-a.pos.z); }
                  for(let k=0;k<20;k++) F.update(0.05); game.ui.nextUpCache=null; game.ui.nextUp();}""", i)
                page.wait_for_timeout(1500)
                page.screenshot(path=str(Path(out) / f'land-{i}.jpg'), quality=88)
        assert not errors, errors
        page.close()
    print('PASS rosters, neutral herds, territorial charges, cataloguing, biomatter, points of interest, travelers')
    browser.close()
