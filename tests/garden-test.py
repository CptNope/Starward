"""Grow beds: seeds from the wild, planting, watering, harvests, crossing, saves. Serve dist on 8766. GARDEN_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("GARDEN_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .5)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(120000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:%d,autoQuality:false,bloom:%s,flight:'classic',footView:0}))" % ((2, 'true') if out else (0, 'false')))
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{game.ui.close(); game.newGame('ANGLE','Captain',0); clearTimeout(game.welcome); window.P=game.player; requestAnimationFrame=()=>0; if(%s) document.querySelector('#toasts').style.display='none';
      window.calm=m=>{ m.nextHappening=1e9; m.happening=null; for(const a of m.actors) if(!a.companion&&!a.pet) {a.alive=false; a.mesh.visible=false;} m.actors=m.actors.filter(a=>a.alive); };
      window.land=()=>{ while(game.modes.length>1) game.popFoot(game.mode); game.ui.close(); game.land(game.mode,game.mode.planets[0].data); window.F=game.mode; F.endIntro?.(); calm(F); };
      window.step=(n,dt=1/60)=>{for(let i=0;i<n;i++)F.update(dt)};
      window.spot=(x,z)=>{ const b=F.env.base, v=F.env.shelter.localToWorld(F.me.pos.clone().set(x,0,z)); F.me.pos.set(v.x,b.floor,v.z); F.me.vel?.set(0,0,0); };
      window.at=i=>{ spot(i<3?-3:3,-.45+i%%3*1.7); return F.findInteract(); };
      window.use=i=>{ F.doInteract(at(i)); return game.ui.modal; };
      window.press=re=>{ const i=game.ui.dlgButtons.findIndex(b=>re.test(b.label)); if(i<0) return false; game.ui.handlers.dlg.call(game.ui,String(i)); return true; };
      window.menu=(a,v)=>{ const n=[...document.querySelectorAll(`[data-a="${a}"][data-v="${v}"]`)][0]; if(!n||n.disabled) return false; n.click(); return true; };
      window.gather=()=>{ const o=F.env.pois.find(p=>p.kind==='forage'&&!p.used); if(!o) return false; F.me.pos.copy(o.pos); F.doInteract({type:'poi',poi:o}); return true; };
      land();}""" % ('true' if out else 'false'))

    # Wild plants give seeds, the first one always.
    res = page.evaluate("""()=>{ P.cargo={}; const o={}; o.start=!P.seeds; gather(); o.first=P.seeds?.[0]?.n===1; o.list=F.env.plants.length; let n=0; while(gather()) n++; o.kinds=P.seeds.length; o.more=n; o.up=!!game.suggestions?.length; return o; }""")
    assert res['start'] and res['first'] and res['list'] == 4 and res['more'] >= 2, res

    # Build a base, then solar, then the beds. Beds are locked until there's power.
    res = page.evaluate("""()=>{ P.parts=30; P.cargo={ore:12}; const o={}; game.ui.openMenu('bases'); menu('site','start'); o.placed=menu('placebase',''); o.none=F.env.garden===null; spot(0,0); o.base=F.findInteract()?.type; game.ui.openMenu('bases'); o.locked=!menu('upgrade','garden'); menu('upgrade','solar'); o.built=menu('upgrade','garden'); o.view=!!F.env.garden; o.page=/Garden/.test(document.querySelector('.base-grid').textContent); game.ui.close();
      // Every bed can be reached, the door and the middle of the room stay clear, and the locker still answers.
      o.reach=[0,1,2,3,4,5].every(i=>{ const it=at(i), was=F.me.pos.clone(); F.env.collide(F.me.pos,.5); return it?.type==='bed'&&it.i===i&&F.me.pos.distanceTo(was)<.05; }); o.walk=true; for(let z=9;z>-2;z-=.25){ spot(0,z); F.me.pos.y=F.env.height(F.me.pos.x,F.me.pos.z); const was=F.me.pos.clone(); F.env.collide(F.me.pos,.5); if(F.me.pos.distanceTo(was)>.02) o.walk=false; }
      spot(0,-1.5); o.locker=F.findInteract()?.type; return o; }""")
    assert res == {**res, 'none': True, 'base': 'base', 'locked': True, 'built': True, 'view': True, 'page': True, 'reach': True, 'walk': True, 'locker': 'base'}, res

    # Plant, water once, wait, harvest. You keep the seed whatever you do with the plant.
    res = page.evaluate("""()=>{ const o={}, mk=k=>{ const s=F.env.plants[k]; P.seeds=(P.seeds||[]).filter(x=>x.key!==s.key).concat({...s,n:2}); return s; }; const a=mk(0), b=mk(1), c=mk(2); o.ask=use(0)==='dialog'; o.planted=press(new RegExp('^'+a.name)); let B=()=>F.env.base.beds; o.in=B()[0].s.key===a.key&&P.seeds.find(s=>s.key===a.key).n===1&&P.bases[Object.keys(P.bases)[0]]===F.env.base;
      o.thirsty=/^Water/.test(at(0).label); const need=B()[0].need; use(0); o.wet=B()[0].wet&&B()[0].need<need; o.wait=/to go/.test(at(0).label)&&!/^Water/.test(at(0).label); step(2); const small=F.env.garden.spots[0].plant.scale.x;
      use(3); press(new RegExp('^'+b.name)); use(4); press(new RegExp('^'+c.name)); P.time+=2000; step(2); o.grew=F.env.garden.spots[0].plant.scale.x>small*2&&F.env.garden.spots[0].plant.bloom.visible; o.ready=/^Harvest/.test(at(0).label);
      use(0); o.art=!!document.querySelector('.fishart'); F.me.hp=2; press(/^Cook it/); o.meal=P.meal?.name===a.name&&F.me.hp>=F.ps.hpMax-1; o.empty=!B()[0]&&P.seeds.find(s=>s.key===a.key).n===2;
      const cr=P.credits; use(0); press(new RegExp('^'+a.name)); P.time+=2000; step(1); use(4); o.cross=press(/^Cross with/); o.born=/hybrid/.test(document.querySelector('.panel.dlg').textContent); o.pouch=P.seeds.some(s=>s.gen===1); press(/Wonderful/); o.mate=!!B()[0]&&!!B()[3]&&!B()[4];
      use(3); press(/^Sell it/); o.sold=P.credits>cr; o.book=Object.keys(P.garden).length; o.codex=P.codex.blooms.length; return o; }""")
    assert res['book'] == 3 and res['codex'] == 3 and all(v for v in res.values()), res

    # A failed save changes nothing. Then grow the hybrid; it counts as one.
    res = page.evaluate("""()=>{ const o={}, h=P.seeds.find(s=>s.gen), save=game.save; game.save=()=>false; const was=JSON.stringify([P.seeds,P.bases]); use(1); press(new RegExp('^'+h.name)); o.held=JSON.stringify([P.seeds,P.bases])===was&&!F.env.base.beds[1]; game.save=save; game.ui.close(); use(1); press(new RegExp('^'+h.name)); P.time+=2500; use(1); press(/^Cook it/); o.hybrid=P.codex.hybrids?.length===1; game.ui.close(); return o; }""")
    assert all(res.values()), res

    # It keeps growing while you're away, and Next up tells you.
    res = page.evaluate("""()=>{ const o={}; for(const i of [1,2,5]){ use(i); game.ui.dlgButtons?.[0]&&game.ui.handlers.dlg.call(game.ui,'0'); } game.ui.close(); o.left=F.env.base.beds.filter(Boolean).length; while(game.modes.length>1) game.popFoot(game.mode); P.time+=4000; game.ui.openMenu('missions'); o.next=/Garden ready on/.test(document.querySelector('.panel').textContent); game.save(false); game.ui.close(); land(); o.back=F.env.garden.spots.filter(s=>s.plant).length===o.left; return o; }""")
    assert res['left'] >= 3 and res['next'] and res['back'], res

    # Below ground there's a plant of its own, and taking the shelter down returns every seed.
    res = page.evaluate("""()=>{ const o={}, c=F.env.pois.find(p=>p.kind==='cave'); F.me.pos.copy(c.pos); F.doInteract({type:'poi',poi:c}); const C=game.mode, n=P.seeds.length; calm(C); const f=C.env.pois.filter(p=>p.kind==='fungus'); for(const p of f) C.doInteract({type:'poi',poi:p}); o.deep=!f.length||P.seeds.some(s=>s.deep); game.popFoot(C); const all=()=>P.seeds.reduce((a,s)=>a+s.n,0), had=all(), beds=F.env.base.beds.filter(Boolean).length; spot(0,0); game.ui.openMenu('bases'); o.scrap=menu('scrapbase',''); press(/^Dismantle/); o.gone=!F.env.base&&!F.env.garden; o.seeds=all()===had+beds; return o; }""")
    assert all(res.values()), res

    # A long wait and a staffed base: crew water what you plant and stay clear of the beds.
    res = page.evaluate("""()=>{ const o={}; P.parts=30; P.cargo={ore:12}; F.me.hp=F.ps.hpMax; game.ui.openMenu('bases'); menu('site','start'); menu('placebase',''); spot(0,0); for(const m of ['solar','garden']){ game.ui.openMenu('bases'); menu('upgrade',m); } const b=F.env.base; P.crew.push({id:'hand',name:'Hand',species:0,seed:7,role:'engineer',level:1,traits:[],posting:{key:b.system+'/'+b.planet,job:'engineer'}}); F.env.watch.sync(); game.ui.close(); let far=0; for(let i=0;i<900;i++){ F.env.watch.update(1/30); far=Math.max(far,Math.abs(F.env.watch.members.values().next().value.mesh.position.x)); } o.aisle=far<3.1; use(0); game.ui.handlers.dlg.call(game.ui,'0'); o.watered=F.env.base.beds[0].wet; return o; }""")
    assert all(res.values()), res

    # The biggest plants stay cheap to draw.
    res = page.evaluate("""()=>{ let most=0; for(const S of F.env.garden.spots) if(S.plant){ let n=0; S.plant.traverse(o=>{if(o.isMesh)n++}); most=Math.max(most,n); } return most; }""")
    assert 0 < res <= 5, res
    if out:
        def shot(js, name):
            page.evaluate(js)
            page.evaluate("()=>{F.updateCamera(0);game.renderFrame(F.scene,F.camera)}")
            page.wait_for_timeout(100)
            page.screenshot(path=f"{out}/{name}.jpg", type="jpeg", quality=85)
        page.evaluate("""()=>{ const T=P.time; const kinds=[]; const by={}; for(const s of P.seeds) by[s.look.form]??=s; const L=[...Object.values(by),...kinds,...P.seeds].slice(0,6); const b=F.env.base; b.beds=L.map((s,i)=>({s:{...s},at:T-(i===4?500:5000),need:900,wet:true})); F.env.garden.update(0,b); window.face=(x,z)=>{const v=F.env.shelter.localToWorld(F.me.pos.clone().set(x,0,z)); F.yaw=Math.atan2(F.me.pos.x-v.x,F.me.pos.z-v.z)}; }""")
        shot("()=>{ spot(1.2,3.6); face(-3,-1); F.pitch=-.12; step(30); }", "beds")
        shot("()=>{ spot(-2.6,1.2); face(-4.2,1.2); F.pitch=-.25; step(10); }", "close")
        shot("()=>{ spot(12,6); F.me.pos.y=F.env.height(F.me.pos.x,F.me.pos.z); face(0,0); F.pitch=.02; step(20); }", "outside")
        shot("()=>{ use(0); }", "card")
        shot("()=>{ game.ui.close(); use(4); game.ui.close(); spot(0,-1.5); game.ui.openMenu('bases'); }", "page")
    assert not errors, errors
    print("garden ok")
    browser.close()
