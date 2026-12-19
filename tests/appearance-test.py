"""Exercise the saved appearance, preview controls, suit swaps and field rig."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

out=os.getenv('APPEARANCE_SHOTS')
if out:
    Path(out).mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for preset in os.getenv('APPEARANCE_TIERS','1,0,missing').split(','):
        p=b.new_page(viewport={'width':1160,'height':700},device_scale_factor=1 if out else .65)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:600]) if 'Shader Error' in m.text else None)
        p.set_default_timeout(28000)
        if preset=='missing':
            p.route('**/*.glb',lambda r:r.abort())
        tier=0 if preset=='0' else 1
        p.add_init_script("localStorage.setItem('starward-settings', JSON.stringify({quality:"+str(tier)+",autoQuality:false,bloom:false,music:false,voiceVol:0}))")
        p.goto(os.getenv('STARWARD_URL','http://127.0.0.1:8766/index.html'))
        p.wait_for_function('()=>window.game && game.ui')
        p.add_style_tag(content='#toasts,#lockhint{display:none!important}')
        p.evaluate("""()=>{
          game.ui.close(); game.newGame('STARWARD','Skipper',0);
          const s=window.S=game.mode;
          s.ships=[s.player];s.signals=[];s.spawnTimer=s.signalTimer=1e6;
          s.player.throttle=0;s.player.vel.set(0,0,0);
          window.ui=game.ui;
          window.P=game.player;
          P.seed=9;
          P.pequip.suit.base='Exo-Rig';
          P.credits=1e6;
          ui.openStation(s.stations[0].data,s,'bar');
          const c=ui.barNpcs[0];
          c.species=1;c.role='scientist';
          ui.handlers.hire.call(ui,c.id);
          P.crew[0].away=true;
          P.crew[0].kit={suit:{...P.pequip.suit,base:'Combat Armor'}};
          ui.close();game.enterCabin();
          window.cabinView=game.mode;
          if(!cabinView.pmesh) throw Error('Cabin entry failed '+cabinView.kind);
          ui.openMenu('character');
        }""")
        def click(text):
            p.get_by_text(text,exact=True).click()
        def shot(name):
            if out:
                p.wait_for_timeout(250)
                p.screenshot(path=str(Path(out)/(name+preset+'.jpg')),quality=94)
        click('Appearance')
        p.get_by_text('Hair ·',exact=False).first.click()
        click('Cancel')
        assert p.evaluate('()=>!P.look')
        click('Appearance')
        if out:
            for j in range(5):
                shot('cut'+str(j))
                p.get_by_text('Hair ·',exact=False).first.click()
                p.get_by_text('Markings ·',exact=False).first.click()
        p.get_by_text('Hair ·',exact=False).first.click()
        p.get_by_text('Markings ·',exact=False).first.click()
        p.get_by_text('Finish ·',exact=False).first.click()
        p.get_by_text('Insignia ·',exact=False).first.click()
        p.get_by_text('Insignia ·',exact=False).first.click()
        click('Full body')
        click('Preview helmet · Exo-Rig')
        shot('helmet')
        click('Turn around')
        shot('back')
        click('Apply look')
        assert p.evaluate("""()=>{
          const a=cabinView.pmesh.userData.appearance;
          const outfit=cabinView.pmesh.userData.armor;
          return outfit.style.finish==='Ceramic' && outfit.style.badge.id===0 &&
            !a.helmet && a.id.cut==='crop' && a.id.mark===P.look.mark &&
            JSON.stringify(P.look)===JSON.stringify(JSON.parse(localStorage.getItem('starward-save-v1')).player.look);
        }""")
        p.evaluate("""()=>{
          ui.close();game.leaveCabin(cabinView,false);game.land(S,S.planets[0].data);
          const m=window.M=game.mode;
          m.endIntro();
          window.A=m.pmesh.userData;
          window.socket=A.muzzle;
          window.H=()=>A.appearance;
          window.change=(base,tier=3)=>{
            P.pequip.suit={...P.pequip.suit,base,tier};
            m.refreshStats();
          };
        }""")
        p.wait_for_function('()=>H()?.helmet && M.party.length===1')
        assert p.evaluate("""()=>M.party[0].mesh.userData.appearance.helmet.name==='helmet-Combat Armor' &&
            H().helmet.name==='helmet-Exo-Rig' && H().id.cut===P.look.cut""")
        if preset=='1':
            p.wait_for_function("()=>A.motion && H().helmet.getObjectByName('kit-helmet')")
            p.wait_for_function("()=>M.pmesh.getObjectByName('kit-pack')")
        else:
            assert p.evaluate("()=>M.pmesh.getObjectByName('proxy-pack').visible")
        assert p.evaluate("""()=>{
          const friend=M.party[0], other=friend.mesh.userData.armor;
          if (!A.armor || A.armor.style.finish!=='Ceramic' || A.armor.style.badge.id!==0 ||
            !M.pmesh.getObjectByName('insignia-0') || !M.pmesh.getObjectByName('armor-Shin') ||
            other.style.family!=='Combat' || other.wear===A.armor.wear) return false;
          M.me.shield=100;
          M.playerHit(2,'kinetic');
          if(A.armor.stage!==0 || M.me.shield>=100)return false;
          M.me.shield=0;
          M.me.hp=.24*M.ps.hpMax;
          M.playerHit(1,'kinetic');
          if(A.armor.stage!==3 || other.stage!==0)return false;
          const cuff=M.viewGun.getObjectByName('Suit cuff');
          if(cuff?.material!==A.armor.material)return false;
          P.inventory.unshift({kind:'medkit',heal:9999});
          M.useMedkit();
          return M.me.hp===M.ps.hpMax;
        }""")
        p.wait_for_function("()=>A.armor.stage===0")
        for base in ['Flight Suit','Combat Armor','Vanguard Plate','Exo-Rig']:
            assert p.evaluate("""base=>{
              change(base);
              return H().helmet.name==='helmet-'+base && H().mount.parent===A.head &&
                H().collar.parent===A.spine && !H().head.visible && A.muzzle===socket;
            }""",base)
        assert p.evaluate("""()=>{
          const old=H().helmet;
          delete P.pequip.suit;M.refreshStats();
          return !M.pmesh.getObjectByName('armor-Chest') && !M.viewGun.getObjectByName('Suit cuff') &&
            !H().helmet && H().head.visible && old.userData.retired && !old.parent;
        }""")
        p.set_viewport_size({'width':390,'height':844})
        p.evaluate("()=>ui.openMenu('character')")
        click('Appearance')
        assert p.get_by_text('No suit equipped',exact=True).is_disabled()
        shot('phone')
        click('Cancel')
        assert not errors,errors
        print('PASS',preset,'appearance, suits, helmet, pack, damage, recovery, fallback, save, away team and swaps')
        p.close()
    b.close()
