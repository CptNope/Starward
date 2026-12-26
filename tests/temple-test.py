"""Precursor temples: the gate, all four puzzles played with real movement, help, falls, the vault, saves and presets. Serve dist on 8766."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
SETUP = """()=>{game.ui.close(); game.newGame('ANGLE','Captain',0); clearTimeout(game.welcome); window.P=game.player; requestAnimationFrame=()=>0;
  window.keys=new Set(); const I=game.input, d0=I.down.bind(I); I.down=k=>keys.has(k)||d0(k); I.lastDevice='kbm';
  window.land=(s,i)=>{ while(game.modes.length>1) game.popFoot(game.mode); game.ui.close(); if(game.mode.sysId!==s) game.startSpace(s,{type:'warp'}); game.land(game.mode,game.mode.planets[i].data); window.G=game.mode; G.endIntro?.(); G.nextHappening=1e9; for(const a of G.actors){a.alive=false;a.mesh.visible=false} G.actors=[]; window.H=G.env.pois.find(o=>o.kind==='temple'); };
  window.find=(want,from=0)=>{ for(let s=from;s<90;s++){ if(game.mode.sysId!==s||game.modes.length>1){ while(game.modes.length>1) game.popFoot(game.mode); game.startSpace(s,{type:'warp'}); } for(let i=0;i<game.mode.planets.length;i++){ land(s,i); if(!H){ game.popFoot(G); continue; } enter(); if(want.every(k=>E.plan.halls.some(o=>o.kind===k))) return [s,i]; game.popFoot(F); game.popFoot(G); } } };
  window.enter=()=>{ G.me.pos.set(H.pos.x,G.env.height(H.pos.x,H.pos.z),H.pos.z); const it=G.findInteract(); if(it?.poi!==H) throw Error('no way in: '+it?.label); G.doInteract(it); window.F=game.mode; window.E=F.env; };
  window.step=n=>{for(let i=0;i<n&&game.mode===F;i++)F.update(1/60)};
  // Walk like a person: face the spot, hold W, stop when there.
  window.walk=(x,z,near=.35,most=1500)=>{ let n=0; while(Math.hypot(x-F.me.pos.x,z-F.me.pos.z)>near&&n++<most){ F.yaw=Math.atan2(F.me.pos.x-x,F.me.pos.z-z); keys.add('KeyW'); if(Math.hypot(x-F.me.pos.x,z-F.me.pos.z)<2) keys.add('KeyC'); else keys.delete('KeyC'); step(1); } keys.clear(); step(2); return n<most; };
  window.goTo=q=>{ // stand beside a thing on the side you come from
    const a=Math.atan2(F.me.pos.x-q.pos.x,F.me.pos.z-q.pos.z); for(const t of [0,.8,-.8,1.6,-1.6,2.4,-2.4,3.1]){ const x=q.pos.x+Math.sin(a+t)*1.75, z=q.pos.z+Math.cos(a+t)*1.75; F.me.pos.set(x,0,z); E.collide(F.me.pos,.55); if(Math.hypot(F.me.pos.x-x,F.me.pos.z-z)>.05) continue; const it=F.findInteract(); if(it?.i===q.i) return it; } return null; };
  window.use=i=>{ const part=E.parts[E.plan.open], q=part.parts.find(q=>q.i===i), it=goTo(q); if(!it) return false; F.doInteract(it); return true; };
  window.solve=()=>{ const at=E.plan.open, o=E.plan.halls[at], p=o.puzzle; let ok=true; F.me.pos.set(0,0,o.z1-1.2); step(5);
    if(o.kind==='light') p.key.forEach((k,i)=>{ if(k>=0&&k!==p.state[i]) { ok=use(i)&&ok; step(60); } });
    if(o.kind==='dials') { const need=[...p.need]; need.forEach((k,i)=>{ while(k--){ ok=use(i)&&ok; step(30); } }); }
    if(o.kind==='echo') { ok=use('ear')&&ok; for(let r=0;r<3;r++){ let n=0; while(E.echo.play>=0&&n++<900) step(1); const seq=p.seq.slice(0,p.round); for(const i of seq){ ok=use(i)&&ok; step(12); } } }
    if(o.kind==='steps') { step(240); const mid=([c,r])=>[(c+.5-2.5)*3.2,o.cz+(3-r-.5)*3.2]; for(const t of p.path) ok=walk(...mid(t))&&ok; const [x]=mid(p.path.at(-1)); ok=walk(x,o.z0+1.2)&&ok; if(E.parts[at].falls) ok='fell '+E.parts[at].falls; }
    step(150); return ok===true&&E.plan.open===at+1 ? true : [o.kind,ok,E.plan.open]; };
  window.bad=()=>{ let n=0; F.scene.traverse(o=>{ if(!Number.isFinite(o.position.x+o.position.y+o.position.z+o.quaternion.x+o.scale.x)) n++; const a=o.geometry?.attributes.position?.array; if(a) for(let i=0;i<a.length;i+=11) if(!Number.isFinite(a[i])) {n++;break;} }); return n; };
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    errors = []

    def open_page(quality):
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=.5)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(240000)
        page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:false,flight:'classic',footView:0}))" % quality)
        page.goto(url)
        page.wait_for_function("()=>window.game && game.ui")
        page.evaluate(SETUP)
        return page

    page = open_page(0)
    # A whole temple, start to finish, then the other kinds of hall elsewhere.
    at = page.evaluate("find(['light','echo'])")
    res = page.evaluate("""()=>{ const o={}; o.tl=/Temple/.test(document.querySelector('#tl').textContent)||(step(3),game.ui.top?.(),/Temple/.test(document.querySelector('#tl').textContent)); o.bad=bad(); o.alone=F.party.length===0&&!F.actors.length;
      // The first door holds: walk at it as hard as you like.
      const h=E.plan.halls[0]; F.me.pos.set(0,0,h.z0-.5); walk(0,h.door-6,.3,200); o.shut=F.me.pos.z>h.door; const it=F.findInteract(); o.ask=it?.act==='help'; F.me.pos.set(0,0,1); step(2);
      const cr=P.credits; o.solve=[0,1,2].map(()=>solve()); o.pay=P.credits>cr; const v=E.plan.vault; o.walked=walk(0,v.cz+2.2,.5); const t=F.findInteract(); o.take=t?.label; F.doInteract(t); o.read=game.ui.modal==='dialog'&&/tablet 1 of 12/.test(document.querySelector('.panel.dlg').textContent); game.ui.handlers.dlg.call(game.ui,'0');
      o.tablets=P.tablets===1&&P.codex.tablets.length===1; o.again=F.findInteract()?.act==='home'; F.doInteract(F.findInteract()); o.home=F.me.pos.z===2; o.saved=JSON.parse(JSON.stringify(P.temples)); F.me.pos.set(0,0,4.6); const x=F.findInteract(); o.exit=x?.type; F.doInteract(x); o.back=game.mode===G; G.update(1/60); for(let i=0;i<150;i++) G.update(1/60); const key=G.env.sys.id+'/'+G.env.planet.id; o.survey=P.worlds?.[key]?.done.includes('temple'); return o; }""")
    assert res['tl'] and res['bad'] == 0 and res['alone'] and res['shut'] and res['ask'], res
    assert res['solve'] == [True, True, True], res
    assert all(res[k] for k in ('pay', 'walked', 'read', 'tablets', 'again', 'home', 'back', 'survey')) and res['take'] == 'Take the tablet' and res['exit'] == 'exit', res

    # It stays open when you come back, and shifts after two hours.
    res = page.evaluate("""()=>{ const o={}; enter(); o.open=E.plan.open===3&&!E.vaultArt.slab.visible; const was=JSON.stringify(E.plan.halls.map(h=>h.kind)); game.leaveTemple(F); P.time+=7300; enter(); o.shut=E.plan.open===0&&E.vaultArt.slab.visible; o.same=was===JSON.stringify(E.plan.halls.map(h=>h.kind)); game.ui.openMenu('missions'); o.next=/temple|mirrors|stones|needle|pillar|Hall 1/i.test(document.querySelector('.panel').textContent); game.ui.close(); return o; }""")
    assert all(res.values()), res

    # Mistakes: a wrong pillar replays the tune, a wrong stone drops you back, and help always gets you through.
    page.evaluate("find(['steps','echo'])")
    res = page.evaluate("""()=>{ const o={}; const go=k=>{ const i=E.plan.halls.findIndex(h=>h.kind===k); E.plan.open=E.log.open=i; const h=E.plan.halls[i]; F.me.pos.set(0,0,h.z1-1.2); step(3); return h; };
      let h=go('echo'); o.quiet=!F.findInteract()||F.findInteract().type!=='temple'||F.findInteract().i==='ear'; use('ear'); let n=0; while(E.echo.play>=0&&n++<900) step(1); const wrong=[0,1,2,3].find(i=>i!==h.puzzle.seq[0]); use(wrong); o.replay=E.echo.play>=0&&h.puzzle.round===3;
      h=go('steps'); step(200); const bad=[0,1,2,3,4].find(c=>!h.puzzle.path.some(t=>t[0]===c&&t[1]===0)), hp=F.me.hp; walk((bad+.5-2.5)*3.2,h.cz+2.5*3.2,.4,60); o.fell=E.parts[E.plan.open].falls>=1&&F.me.pos.z>h.cz+9&&F.me.hp===hp; step(120);
      // Ask for help at each door until it opens.
      o.help={}; for(const k of ['light','echo','dials','steps']){ const i=E.plan.halls.findIndex(q=>q.kind===k); if(i<0) continue; h=go(k); let n=0; while(E.plan.open===i&&n++<30){ if(k==='steps'){ F.me.pos.set(0,0,h.z1-1); F.helpAt=0; F.doInteract({type:'temple',act:'help'}); step(60); o.lit=E.parts[i].showing; for(const t of h.puzzle.path) walk((t[0]+.5-2.5)*3.2,h.cz+(2.5-t[1])*3.2); walk((h.puzzle.path.at(-1)[0]+.5-2.5)*3.2,h.z0+1.2); } else { F.me.pos.set(0,0,h.door+1.4); step(400); if(E.plan.open!==i) break; const it=F.findInteract(); if(it?.act!=='help') return ['no help',k,it]; F.doInteract(it); } step(150); } o.help[k]=E.plan.open>i; }
      o.helped=E.log.help>0; return o; }""")
    assert res['quiet'] and res['replay'] and res['fell'] and all(res['help'].values()) and res.get('lit', True) and res['helped'], res

    # Leaving half way keeps the halls you've opened.
    page.evaluate("find(['dials'],8)")
    res = page.evaluate("""()=>{ const a=solve(); game.leaveTemple(F); game.save(false); enter(); return [a,E.plan.open,F.me.pos.z]; }""")
    assert res[0] is True and res[1] == 1, res

    # Every gate can be walked up to from the front, and nothing stands in the doorway.
    res = page.evaluate("""()=>{ const out=[]; let n=0; for(let s=0;s<14&&n<14;s++){ while(game.modes.length>1) game.popFoot(game.mode); game.startSpace(s,{type:'warp'}); for(let i=0;i<game.mode.planets.length&&n<14;i++){ land(s,i); if(H){ n++; const a=H.mesh.rotation.y, sx=Math.sin(a), cz=Math.cos(a), e=G.env, m=G.me.pos; let stuck=0; for(let d=8;d>0;d-=.4){ const x=H.pos.x+sx*d, z=H.pos.z+cz*d; m.set(x,Math.max(e.height(x,z),H.pos.y-1),z); e.collide(m,.55); if(Math.hypot(m.x-x,m.z-z)>.05) stuck++; } m.set(H.pos.x,H.pos.y-1,H.pos.z); if(stuck||G.findInteract()?.poi!==H) out.push([s,i,e.biome.id,stuck,G.findInteract()?.label]); } game.popFoot(G); } } return [n,out]; }""")
    assert res[0] >= 10 and not res[1], res
    fp = "()=>JSON.stringify([E.plan.halls.map(h=>[h.kind,h.puzzle.state||h.puzzle.at||h.puzzle.path]),E.crates.map(c=>[c.pos.x,c.locked]),H.x,H.z])"
    page.evaluate("()=>{ P.time=15000; find(['light','dials']); }")
    low = page.evaluate(fp)
    calls = page.evaluate("()=>{ let most=0; const R=game.renderer; for(const z of [1,...E.plan.halls.map(h=>h.z1-2),E.plan.vault.z1-2]){ F.me.pos.set(0,0,z); F.yaw=0; F.updateCamera(0); R.info.autoReset=false; R.info.reset(); R.render(F.scene,F.camera); most=Math.max(most,R.info.render.calls); } R.info.autoReset=true; return most; }")
    assert calls < 230, calls
    high = open_page(2)
    high.evaluate("()=>{ P.time=15000; find(['light','dials']); }")
    assert high.evaluate(fp) == low, "the temple is the same on every preset"
    assert not errors, errors[:4]
    print("temple ok", at, "calls", calls)
    browser.close()
