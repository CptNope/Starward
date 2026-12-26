"""World surveys: the checklist, lines that stay done, mastering a world, and an older save. Serve dist on 8766. SURVEY_SHOTS=dir saves a screenshot."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("SURVEY_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(240000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:false,flight:'classic',footView:0}))" % (2 if out else 0))
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{ game.ui.close(); game.newGame('ANGLE','Captain',0); clearTimeout(game.welcome); window.P=game.player; requestAnimationFrame=()=>0;
      window.land=(s,i)=>{ while(game.modes.length>1) game.popFoot(game.mode); game.ui.close(); if(game.mode.sysId!==s) game.startSpace(s,{type:'warp'}); game.land(game.mode,game.mode.planets[i].data); window.G=game.mode; G.endIntro?.(); G.nextHappening=1e9; for(const a of G.actors) if(a.team!=='p'&&!a.camper){a.alive=false;a.mesh.visible=false} G.me.hp=1e6; };
      window.step=(m,n)=>{ for(let i=0;i<n;i++) m.update(1/60); };
      window.lines=()=>{ game.ui.close(); game.ui.openMenu('missions'); const o=[...document.querySelectorAll('.survey>div')].map(d=>[d.classList.contains('done'),d.textContent]); game.ui.close(); return o; }; }""")
    # An older save has no `worlds`; the list appears on foot and nowhere else.
    res = page.evaluate("()=>{ delete P.worlds; const o={space:lines().length}; land(1,0); step(G,200); o.list=lines(); return o; }")
    assert res["space"] == 0 and 7 <= len(res["list"]) <= 13, res
    if out:
        page.evaluate("()=>game.ui.openMenu('missions')")
        page.screenshot(path=f"{out}/survey.png")
        page.evaluate("()=>game.ui.close()")
    # Do each thing for real where it's quick, otherwise through the state it leaves behind.
    res = page.evaluate("""()=>{ const o={}, c0=P.credits, e=G.env, was=lines().filter(l=>l[0]).length; for(const s of e.roster) (P.xeno??={})[s.key]=1; step(G,70); o.life=lines().filter(l=>l[0]).length-was; o.paid=P.credits>c0; const c1=P.credits; step(G,200); o.once=P.credits===c1;
      const cave=e.pois.find(p=>p.kind==='cave'); G.me.pos.copy(cave.pos); G.doInteract(G.findInteract()); const F=game.mode; for(const s of F.env.roster) P.xeno[s.key]=1; for(const a of F.actors) if(a.guardian) a.alive=false; F.me.hp=1e6; const h=F.env.pois.find(p=>p.kind==='heart'); F.me.pos.set(h.x+1,0,h.z+1); F.doInteract({type:'poi',poi:h}); step(F,150); o.under=P.worlds['1/0'].done.includes('heart')&&P.worlds['1/0'].done.includes('deep'); game.popFoot(F); return o; }""")
    assert res["life"] == 1 and res["paid"] and res["once"] and res["under"], res
    res = page.evaluate("""()=>{ const o={}, hole=G.env.pois.find(p=>p.kind==='hole'); o.hole=!!hole; if(hole){ G.me.pos.copy(hole.pos); G.doInteract(G.findInteract()); const F=game.mode; F.me.hp=1e6; for(const s of F.env.life) ((P.codex??={}).reef??=[]).push(s.name); F.doInteract({type:'reef',act:'great'}); step(F,150); game.popFoot(F); }
      const up=G.env.pois.find(p=>p.kind==='lift'); o.lift=!!up; if(up){ G.me.pos.copy(up.pos); G.doInteract(G.findInteract()); const F=game.mode; F.me.hp=1e6; F.doInteract({type:'sky',act:'crown'}); for(let i=0;i<F.env.rings.length;i++) if(!F.env.log.rings.includes(i)) F.env.log.rings.push(i); step(F,150); game.popFoot(F); }
      const gate=G.env.pois.find(p=>p.kind==='temple'); if(gate){ G.me.pos.copy(gate.pos); G.doInteract(G.findInteract()); const F=game.mode; F.env.plan.open=F.env.log.open=3; F.me.pos.set(0,0,F.env.plan.vault.cz+2); F.doInteract(F.findInteract()); game.ui.close(); step(F,150); game.popFoot(F); }
      for(const f of G.fishes) (P.fish??={})[f.key]={n:1}; if(G.titan) (P.titans??={})[G.titan.spec.key]={...(P.titans[G.titan.spec.key]||{}),seen:true}; if(G.run) (P.runs??={})[G.run.key]={best:30,medal:1}; for(const s of G.glass?.list||[]) s.got=true; const items=P.inventory.length; step(G,70); o.before=!!P.worlds['1/0'].mastered; G.campQuest={paid:true}; step(G,70); o.after=P.worlds['1/0'].mastered; o.item=P.inventory.length>items||G.crates.some(c=>c.drop); o.codex=P.codex.worlds; return o; }""")
    assert res["hole"] and res["lift"] and not res["before"] and res["after"] and res["item"] and len(res["codex"]) == 1, res
    # Two hours on, the heart and pearl are back but the survey stays finished, through a save and load.
    res = page.evaluate("""()=>{ P.time+=9000; game.save(); while(game.modes.length>1) game.popFoot(game.mode); game.loadGame(); P=game.player; land(1,0); step(G,70); const l=lines(), c=P.credits; step(G,200); return {all:l.every(x=>x[0]),n:l.length,still:P.credits===c,codex:P.codex.worlds.length}; }""")
    assert res["all"] and res["still"] and res["codex"] == 1, res
    # Every world of three systems gives a sensible list.
    res = page.evaluate("()=>{ const o=[]; for(const s of [0,2,5]) { while(game.modes.length>1) game.popFoot(game.mode); game.startSpace(s,{type:'warp'}); const n=game.mode.planets.length; for(let i=0;i<n;i++){ land(s,i); step(G,130); o.push(lines().length); } } return o; }")
    assert min(res) >= 5, res
    assert not errors, errors[:3]
    print("PASS survey", res)
    browser.close()
