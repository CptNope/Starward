"""Living galaxy: war fronts, galaxy events, renown and the Next up list.
Serve dist on 8766 and run with Chrome and Playwright. WORLD_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("WORLD_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .6)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(60000)
    page.add_init_script("""localStorage.setItem('starward-settings',JSON.stringify(
      {quality:1,autoQuality:false,bloom:false,flight:'classic'}))""")
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")

    def shot(name):
        if out:
            page.screenshot(path=str(Path(out) / (name + '.jpg')), quality=90)

    page.evaluate("()=>{game.ui.close(); game.newGame('WORLD','Captain',0); clearTimeout(game.welcome);}")
    page.wait_for_function("()=>game.mode && game.mode.kind==='space'")
    state = page.evaluate("""()=>{const P=game.player;game.ui.nextUp();
      return {fronts:P.war.fronts.length,events:P.events.length,next:document.querySelector('#nextup').textContent}}""")
    assert state['fronts'] > 0 and state['events'] == 4, state
    assert 'Next up' in state['next'], state

    # Every event type, staged in the current system, runs to its payout.
    for kind in ['incursion', 'convoy', 'storm', 'graveyard', 'ace']:
        res = page.evaluate("""kind=>{
          const P=game.player, sys=P.systemId, credits=P.credits;
          P.events=[{id:'t'+kind,type:kind,sysId:sys,sysName:'Here',level:2,from:0,until:5,giver:0,title:'Test '+kind,desc:'',seed:7,
            faction:game.U.factions.find(f=>f.ideology==='pirate').id,ace:'"Test"',ship:'Testship',cls:'gunship'}];
          game.startSpace(sys,{type:'warp'});
          const m=game.mode, st=m.event;
          if(!st) return {err:'no event'};
          const kill=()=>{for(const s of m.ships) if(!s.isPlayer&&!s.ally&&s.alive&&(st.ships.includes(s)||s===st.ace)) m.shipDown(s,{owner:m.player},false)};
          for(let i=0;i<1500 && !st.over;i++){
            m.update(0.05);
            if(kind==='incursion'||kind==='convoy'||kind==='ace') kill();
            if(kind==='storm') for(const r of st.rocks) if(r.alive) r.hit(1e5,'kinetic');
            if(kind==='graveyard') for(const w of st.wrecks) w.countedBoarding=true;
          }
          return {over:st.over,done:st.ev.done,failed:!!st.ev.failed,label:st.label,paid:P.credits>credits,
            codex:(P.codex.events||[]).includes(kind),warden:P.career.warden||0};
        }""", kind)
        assert res.get('done') and res['paid'] and res['codex'], (kind, res)

    # A contested system has both sides fighting, and the player's kills move the front.
    res = page.evaluate("""()=>{
      const P=game.player,U=game.U,sys=P.systemId;
      const att=U.factions.find(f=>f.ideology==='militarist'), def=U.factions.find(f=>f.id!==att.id && (att.relations[f.id]??0)<=-45 && f.ideology!=='pirate') || U.factions.find(f=>f.ideology==='pirate');
      P.events=[];
      P.war.fronts=[{sys,att:att.id,def:def.id,p:50,since:P.war.day,you:0}];
      game.startSpace(sys,{type:'warp'});
      const m=game.mode, sides=new Set(m.ships.filter(s=>s.warSide).map(s=>s.warSide));
      const foe=m.ships.find(s=>s.warSide==='def');
      const before=P.war.fronts[0].p;
      m.shipDown(foe,{owner:m.player},false);
      return {sides:[...sides],before,after:P.war.fronts[0]?.p,you:P.war.fronts[0]?.you,ace:P.career.ace||0,front:!!m.front};
    }""")
    assert set(res['sides']) == {'att', 'def'} and res['after'] > res['before'] and res['front'], res

    # War contracts show up on a station board near a front, count kills and push the front.
    res = page.evaluate("""()=>{
      const P=game.player,U=game.U,m=game.mode,st=m.stations[0].data,f=P.war.fronts[0];
      st.faction=f.att;
      game.ui.station=st; game.boardCache={};
      game.ui.st_missions();
      const w=game.ui.board.find(x=>x.type==='war');
      if(!w) return {err:'no war contract'};
      P.missions=[w];
      const p0=f.p;
      for(let i=0;i<w.need;i++){ const [s]=m.spawnGroup({faction:w.faction,n:1,role:'patrol'}); m.shipDown(s,{owner:m.player},false); }
      return {done:w.done,p0,p:P.war.fronts[0]?.p ?? 'settled',title:w.title,warden:P.career.warden};
    }""")
    assert res.get('done'), res

    # The world ticks on its own as play time passes, with news and fresh events.
    res = page.evaluate("""()=>{
      const P=game.player; const day=P.war.day;
      P.time += 600*3; game.worldTick();
      return {day:P.war.day,was:day,events:P.events.filter(e=>!e.done&&!e.failed).length,log:P.war.log.length};
    }""")
    assert res['day'] == res['was'] + 3 and res['events'] >= 3, res

    # Market shortage: premium sales, no buying, pays out when the need is met.
    res = page.evaluate("""()=>{
      const P=game.player,sys=P.systemId;
      P.events=[{id:'s1',type:'shortage',sysId:sys,sysName:'Here',level:2,from:P.war.day,until:P.war.day+2,giver:0,title:'Short',desc:'',seed:3,commodity:'food',need:5,got:0}];
      game.startSpace(sys,{type:'warp'});
      P.cargo={food:8}; const cr=P.credits, price=game.getSystem(sys).market.food;
      game.tradeCommodity('food',2);
      const bought=(P.cargo.food||0)!==8;
      game.tradeCommodity('food',-8);
      return {bought,left:P.cargo.food,gain:P.credits-cr,normal:Math.round(price*.92)*8,done:P.events[0].done,label:game.mode.event?.label};
    }""")
    assert not res['bought'] and res['left'] == 0 and res['gain'] > res['normal'] and res['done'], res

    # Commission: enlist at the station, earn merit for kills, get promoted.
    res = page.evaluate("""()=>{
      const P=game.player,U=game.U,m=game.mode;
      const st=m.stations.find(s=>U.factions[s.data.faction].ideology!=='pirate')?.data;
      if(!st) return {skip:true};
      const f=U.factions[st.faction]; P.rep[f.id]=60; P.commission=null;
      game.ui.openStation(st,m,'command');
      game.ui.handlers.enlist.call(game.ui);
      const foe=U.factions.find(o=>o.id!==f.id && (f.relations[o.id]??0)<=-45);
      if(!foe) return {enlisted:!!P.commission?.fac===f.id, skip2:true};
      game.ui.close();
      const cr=P.credits;
      for(let i=0;i<16;i++){ const [s]=m.spawnGroup({faction:foe.id,n:1,role:'patrol'}); m.shipDown(s,{owner:m.player},false); }
      return {fac:P.commission?.fac===f.id,merit:P.commission?.merit,hostile:P.rep[foe.id]<=-35,paid:P.credits>cr};
    }""")
    assert res.get('skip') or res.get('skip2') or (res['fac'] and res['merit'] >= 15 and res['hostile'] and res['paid']), res

    # Rivals: a pilot who killed you comes back and escapes once before the end.
    res = page.evaluate("""()=>{
      const P=game.player,U=game.U,sys=P.systemId;
      P.events=[]; P.rivals=[];
      const pir=U.factions.find(f=>f.ideology==='pirate');
      game.onPlayerDeath('space',{name:'Kestrel',faction:pir.id,level:3,def:{name:'Kestrel',cls:'gunship',captain:{name:'Vex Arro'}},bounty:true});
      game.ui.close(); game.input.releaseLock();
      P.time+=1300;
      let ship=null;
      for(let i=0;i<30 && !ship;i++){ game.startSpace(sys,{type:'warp'}); ship=game.mode.ships.find(s=>s.rivalId); }
      const m=game.mode;
      if(!ship) return {err:'no rival', rivals:P.rivals};
      const R0=Math.random; Math.random=()=>0;
      m.shipDown(ship,{owner:m.player},false);
      Math.random=R0;
      return {rivals:P.rivals.length,grudge:P.rivals[0]?.grudge};
    }""")
    assert res.get('rivals') == 1 and res.get('grudge') == 1, res

    # Captain's orders: finishing all three pays the bonus once.
    res = page.evaluate("""()=>{
      const P=game.player, cr=P.credits, parts=P.parts||0;
      P.orders={period:Math.floor(P.time/3600),bonus:false,seen:[],list:[{kind:'pirates',need:1,got:0,done:false},{kind:'trade',need:1,got:0,done:false},{kind:'land',need:1,got:0,done:false}]};
      game.orderProgress('pirates'); game.orderProgress('trade',3); game.orderProgress('land',1,'x');
      return {bonus:P.orders.bonus,paid:P.credits>cr,parts:(P.parts||0)>parts};
    }""")
    assert res['bonus'] and res['paid'] and res['parts'], res
    page.evaluate("""()=>{const m=game.mode,st=m.stations[0]?.data; if(st){game.ui.openStation(st,m,'command');}}""")
    page.wait_for_timeout(200)
    shot('station-command')
    page.evaluate("()=>game.ui.close()")

    # Menus render.
    for tab in ['missions', 'factions', 'career', 'galaxy']:
        page.evaluate("t=>{game.ui.openMenu(t)}", tab)
        page.wait_for_timeout(200)
        shot('menu-' + tab)
    page.evaluate("()=>game.ui.close()")
    page.evaluate("()=>{game.ui.nextUpCache=null; game.ui.nextUp()}")
    page.wait_for_timeout(300)
    shot('hud-space')

    # Saves round-trip through a reload.
    page.evaluate("()=>game.save(false)")
    snap = page.evaluate("()=>({owners:JSON.stringify(game.player.war.owners),events:game.player.events.length,codex:JSON.stringify(game.player.codex)})")
    page.reload()
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("()=>game.loadGame()")
    page.wait_for_function("()=>game.mode && game.mode.kind==='space'")
    again = page.evaluate("()=>({owners:JSON.stringify(game.player.war.owners),events:game.player.events.length,codex:JSON.stringify(game.player.codex),same:game.U.systems.every(s=>s.owner===(game.player.war.owners[s.id]??s.owner0))})")
    assert again['owners'] == snap['owners'] and again['events'] == snap['events'] and again['same'], (snap, again)

    # Older saves without any of this load and get a war and events.
    page.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('starward-save-v1'));
      delete d.player.war; delete d.player.events; delete d.player.codex; delete d.player.eventSerial;
      localStorage.setItem('starward-save-v1',JSON.stringify(d)); game.loadGame();}""")
    page.wait_for_function("()=>game.mode && game.mode.kind==='space'")
    assert page.evaluate("()=>game.player.war.fronts.length>0 && game.player.events.length===4")

    assert not errors, errors
    print('PASS events pay out, fronts fight and move, war contracts, shortages, commissions, rivals, orders, world ticks, menus, saves, old saves')
    browser.close()
