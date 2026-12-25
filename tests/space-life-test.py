"""Life, curios and ring races in open space. Serve dist on 8766. LIFE_SHOTS=dir saves screenshots."""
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
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .5)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if 'THREE.WebGLProgram' in m.text else None)
    page.set_default_timeout(60000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:1,autoQuality:false,bloom:false,flight:'classic'}))")
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    if out:
        page.add_style_tag(content="#toasts{display:none!important}")
    page.evaluate("""()=>{game.ui.close(); game.newGame('SPACELIFE','Captain',0); clearTimeout(game.welcome); window.P=game.player;
      window.go=id=>{game.startSpace(id,{type:'warp'}); window.m=game.mode; m.spawnTimer=1e9; m.signalTimer=1e9;
        for(const s of [...m.ships]) if(!s.isPlayer) m.removeShip(s); m.ships=m.ships.filter(s=>s.alive); m.player.vel.set(0,0,0); m.viewMode=0;};
      window.step=(n,dt=.05)=>{for(let i=0;i<n;i++) m.update(dt)};
      window.at=(pos,x=0,y=0,z=0)=>{m.player.pos.copy(pos).add({x,y,z}); m.player.vel.set(0,0,0); m.player.throttle=0;};
      // face a point, for pictures
      window.look=(pos)=>{m.player.mesh.lookAt(m.player.pos.clone().multiplyScalar(2).sub(pos)); m.camPos.copy(m.player.pos).add({x:0,y:20,z:60}); };
      window.find=f=>game.U.systems.find(s=>{go(s.id); return f(m)});
      go(game.U.startSystem);}""")

    # Every system has life and things adrift; the first one is safe and has a race.
    res = page.evaluate("""()=>{
      const start={herds:m.life.herds.length,lurk:m.life.beasts.length,curios:m.curios.length,race:!!m.race};
      let bare=0, kinds=new Set(), cur=new Set(), races=0, n=0, inside=0;
      for (const s of game.U.systems.slice(0,30)) { go(s.id); n++;
        if (m.life.herds.filter(h=>h.kind!=='lurker').length<2 || m.curios.length<3) bare++;
        for (const h of m.life.herds) kinds.add(h.kind); for (const c of m.curios) cur.add(c.kind); if (m.race) races++;
        for (const q of [...m.race?.pts||[], ...m.curios.map(c=>c.pos), ...m.life.herds.map(h=>h.pos)]) if (m.planets.some(p=>p.pos.distanceTo(q)<p.radius+200)) inside++; }
      return {start,bare,kinds:kinds.size,cur:cur.size,races,n,inside};}""")
    assert res['start']['herds'] >= 2 and res['start']['lurk'] == 0 and res['start']['race'], res
    assert res['bare'] == 0 and res['kinds'] == 5 and res['cur'] == 7 and 10 < res['races'] < 30 and res['inside'] == 0, res

    # Scan each peaceful kind through the real prompt, then take its gift.
    for kind in ['leviathan', 'jelly', 'ray', 'shoal']:
        res = page.evaluate("""kind=>{ find(m=>m.life.herds.some(h=>h.kind===kind));
          const h=m.life.herds.find(h=>h.kind===kind), stay=()=>at(h.pos,0,30,h.T.reach*.6);
          m.curios=[]; stay(); m.interactTarget=null; const it=m.findInteract(); const cr=P.credits; m.doInteract(it); 
          for(let i=0;i<70;i++){stay(); step(1)}
          const logged=!!P.xeno[h.sp.key], paid=P.credits>cr; stay(); const it2=m.findInteract(); P.cargo={}; m.player.shield=1; m.doInteract(it2);
          for(let i=0;i<240&&!h.gifted;i++){stay(); step(1)}
          return {a:it.type,b:it2.type,logged,paid,gifted:h.gifted,cargo:{...P.cargo},shield:m.player.shield, again:(stay(),m.findInteract()?.type)};}""", kind)
        assert res['a'] == 'life' and res['b'] == 'gift' and res['logged'] and res['paid'] and res['gifted'], (kind, res)
        assert res['again'] not in ('life', 'gift'), (kind, res)
        if kind == 'jelly':
            assert res['cargo'].get('bio'), res
        if kind == 'shoal':
            assert res['cargo'].get('crystal'), res
        if kind == 'leviathan':
            assert res['shield'] > 50, res
        if out:
            page.evaluate("""kind=>{ const h=m.life.herds.find(h=>h.kind===kind), d={leviathan:560,jelly:330,ray:330,shoal:330}[kind];
              at(h.pos,d*.7,d*.25,d*.7); look(h.pos); game.ui.close(); }""", kind)
            page.wait_for_timeout(500)
            page.screenshot(path=f"{out}/{kind}.jpg", type="jpeg", quality=88)

    # Lurkers sleep until you come close, bite, can be locked and killed, and pay for the nest.
    res = page.evaluate("""()=>{ find(m=>m.life.beasts.length); const h=m.life.herds.find(h=>h.kind==='lurker'), p=m.player;
      at(h.pos,2600,0,0); step(20); const calm=m.life.beasts.every(b=>b.state==='idle') && !m.foes().some(b=>b.beast);
      at(h.pos,900,0,0); step(2); const awake=m.life.beasts.every(b=>b.state==='hunt'), lock=m.foes().filter(b=>b.beast).length===m.life.beasts.length && (m.target=null, m.cycleTarget(), !!m.target);
      p.shield=p.st.shieldMax; p.hull=p.st.hullMax; const was=p.hull+p.shield; let min=was; for(let i=0;i<400;i++){step(1); min=Math.min(min,p.hull+p.shield); p.hull=p.st.hullMax}
      m.updateHud();
      const cr=P.credits, crates=m.crates.length, hits=m.canHit(p,m.life.beasts[0]);
      for(const b of m.life.beasts) for(let i=0;i<60&&b.alive;i++) b.hit(50,'kinetic',{owner:p});
      return {calm,awake,lock,bitten:min<was,hits,dead:m.life.beasts.every(b=>!b.alive),paid:P.credits>cr,crates:m.crates.length>crates};}""")
    assert all(res.values()), res
    if out:
        page.evaluate("""()=>{ find(m=>m.life.beasts.length>2); const h=m.life.herds.find(h=>h.kind==='lurker'); at(h.pos,900,0,0); step(60); look(m.life.beasts[0].pos); }""")
        page.wait_for_timeout(500)
        page.screenshot(path=f"{out}/lurker.jpg", type="jpeg", quality=88)

    # Every curio pays once, is saved, and comes back in the next period.
    for kind in ['probe', 'wreck', 'monument', 'buoy', 'cache', 'reef', 'comet']:
        if out:
            page.evaluate("""kind=>{ find(m=>m.curios.some(c=>c.kind===kind)); const c=m.curios.find(c=>c.kind===kind); const d=kind==='comet'?320:230; at(c.pos,d*.7,d*.3,d*.7); look(c.pos); }""", kind)
            page.wait_for_timeout(700)
            page.screenshot(path=f"{out}/{kind}.jpg", type="jpeg", quality=88)
        res = page.evaluate("""kind=>{ find(m=>m.curios.some(c=>c.kind===kind)); P.cargo={}; const c=m.curios.find(c=>c.kind===kind); at(c.pos,0,0,200);
          const it=m.findInteract(), xp=P.xp, lv=P.level, n=m.curios.length, id=m.sysId; m.doInteract(it); game.ui.close(); step(1);
          const again=m.findInteract()?.type; go(id); const back=m.curios.length===n-1; const t=P.time; P.time+=7200; go(id); const fresh=m.curios.length>=3; P.time=t;
          return {it:it.type,xp:P.xp!==xp||P.level>lv,again,back,fresh,codex:P.codex.curios.includes(kind)};}""", kind)
        assert res['it'] == 'curio' and res['again'] != 'curio' and all(res[k] for k in ('xp', 'back', 'fresh', 'codex')), (kind, res)

    # A full hold keeps the reef in place.
    assert page.evaluate("""()=>{ find(m=>m.curios.some(c=>c.kind==='reef')); const c=m.curios.find(c=>c.kind==='reef'), add=game.addCargo; game.addCargo=()=>0; m.doInteract({type:'curio',c}); game.addCargo=add; return !c.taken }""")

    # Race the course: gates in order, medal, one payout, cruise ends it.
    res = page.evaluate("""()=>{ go(game.U.startSystem); const R=m.race, p=m.player; P.races={}; P.orders.list=[]; /* orders pay separately */
      const fly=(v)=>{ // move along the course at speed v
        at(R.pts[0].clone().sub(R.pts[1]).setLength(200).add(R.pts[0])); R.prev.copy(p.pos);
        for (let i=0;i<R.pts.length;i++){ const to=R.pts[i].clone(); if(i===R.pts.length-1) to.add(to.clone().sub(R.pts[i-1]).setLength(60)); let g=0;
          while(p.pos.distanceTo(to)>1 && g++<900){ const d=to.clone().sub(p.pos); p.pos.add(d.setLength(Math.min(d.length(),v*.05))); p.vel.set(0,0,0); m.time+=.05; __race(m,.05);} } };
      window.__race=(m,dt)=>{ const was=m.descent; m.raceStep(dt); };
      let cr=P.credits; fly(p.st.speed*.8); const first={...P.races[m.sysId]}, pay1=P.credits-cr;
      cr=P.credits; fly(p.st.speed*1.5); const gold={...P.races[m.sysId]}, pay2=P.credits-cr;
      cr=P.credits; fly(p.st.speed*1.5); const pay3=P.credits-cr;
      at(R.pts[0].clone().sub(R.pts[1]).setLength(200).add(R.pts[0])); R.prev.copy(p.pos); p.pos.copy(R.pts[0]).add(R.pts[1].clone().sub(R.pts[0]).setLength(40)); m.raceStep(.05); const on=R.at;
      m.cruise=.5; m.raceStep(.05); const off=R.at; m.cruise=0;
      return {first,gold,pay1,pay2,pay3,on,off,codex:P.codex.races?.length};}""")
    assert res['first']['medal'] == 1 and res['gold']['medal'] == 3 and res['pay1'] > 0 and res['pay2'] > res['pay1'] and res['pay3'] == 0, res
    assert res['on'] == 1 and res['off'] == -1 and res['codex'] == 1, res
    if out:
        page.evaluate("()=>{const R=m.race; at(R.pts[0].clone().sub(R.pts[1]).setLength(420).add(R.pts[0]),0,30,0); look(R.pts[0]);}")
        page.wait_for_timeout(500)
        page.screenshot(path=f"{out}/race.jpg", type="jpeg", quality=88)

    # Regression: every interaction near you has a HUD prompt, including an open Rift gate.
    res = page.evaluate("""()=>{ P.precursor={found:game.U.beacons.slice(0,3),clues:0}; go(game.U.beacons[2]); at(m.riftGate.pos,0,0,300); step(2); return [m.interactTarget.type, document.querySelector('#prompt')?.textContent] }""")
    assert res[0] == 'rift' and 'Rift' in (res[1] or ''), res

    assert page.evaluate("()=>{game.save(false); const s=JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.includes('save')))); return !!s.player.curios && !!s.player.races && s.player.codex.spacelife.length===5}")
    assert not errors, errors
    print('PASS space species scanned and gifts, lurkers, seven curios, ring race medals, rift prompt, saves')
    browser.close()
