"""Station bars and crew stories. Serve dist on 8766. BAR_SHOTS=dir saves screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html")
out = os.getenv("BAR_SHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1 if out else .6)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(60000)
    page.add_init_script("localStorage.setItem('starward-settings',JSON.stringify({quality:1,autoQuality:false,bloom:false,flight:'classic'}))")
    page.goto(url)
    page.wait_for_function("()=>window.game && game.ui")

    def shot(name):
        if out:
            page.add_style_tag(content="#toasts{display:none!important}")
            page.wait_for_timeout(700)
            page.screenshot(path=str(Path(out) / (name + '.jpg')), quality=90)

    page.evaluate("""()=>{game.ui.close(); game.newGame('CANTINA','Captain',0); clearTimeout(game.welcome);
      window.P=game.player; P.credits=20000; const m=game.mode; game.ui.openStation(m.stations[0].data,m,'bar');}""")
    shot('bar')
    click = lambda sel: page.locator(sel).first.click()

    # A drink, a rumor and a favour, all through the real buttons.
    click('[data-a=drink]')
    res = page.evaluate("()=>({drink:!!P.drink, paid:P.credits<20000})")
    assert res['drink'] and res['paid'], res
    click('[data-a=rumor]')
    assert page.evaluate("()=>!!game.ui.barTab().rumor && !document.querySelector('[data-a=rumor]')")
    if page.locator('[data-a=favour]').count():
        click('[data-a=favour]')
        assert page.evaluate("()=>P.missions.some(m=>m.title.startsWith('Favour')) && !document.querySelector('[data-a=favour]')")

    # Dice: five hands, credits always add up, then the table closes.
    for i in range(5):
        before = page.evaluate("()=>P.credits")
        click('[data-a=dice][data-v="200"]')
        assert page.evaluate("()=>P.credits") == before - 200
        if i == 0:
            shot('dice')
        for _ in range(12):
            if page.evaluate("()=>/Same again/.test(game.ui.dlgButtons[0].label)"):
                break
            page.evaluate("()=>{const b=game.ui.dlgButtons; b[/1[1-5]/.test(b[1].label)?1:0].fn()}")
        gain = page.evaluate("()=>P.credits") - before
        assert gain in (-200, 0, 200), gain
        page.evaluate("()=>game.ui.dlgButtons[1].fn()")
    assert page.evaluate("()=>[...document.querySelectorAll('[data-a=dice]')].every(b=>b.disabled)")

    # A drink wears off in play and the bonus goes with it.
    page.evaluate("()=>{game.ui.close(); P.time=P.drink.until+1;}")
    page.wait_for_function("()=>!P.drink")

    # A whole crew story through the Crew page: two chapters, a real showdown, loyalty.
    page.evaluate("""()=>{const c=game.barCache[Object.keys(game.barCache)[0]][0]; c.role='gunner'; c.trust=50; P.crew=[c]; window.C=c; game.statsChanged(); game.ui.openMenu('crew');}""")
    for kind in ('pirates', 'event'):
        click('[data-v="0/story"]')
        page.evaluate("()=>game.ui.openMenu('crew')")
        assert page.evaluate("()=>C.story.kind") == kind
        page.evaluate("k=>{game.orderProgress(k,C.story.need); game.ui.openMenu('crew');}", kind)
        click('[data-v="0/story"]')
        shot('story-' + kind)
        page.evaluate("()=>game.ui.openMenu('crew')")
    shot('crew')
    click('[data-v="0/story"]')
    res = page.evaluate("""()=>{
      const m=P.missions.find(x=>x.story===C.id); if(!m) return {err:'no showdown'};
      game.ui.close(); P.events=[]; P.rivals=[]; game.startSpace(m.sysId,{type:'warp'});
      const s=game.mode.ships.find(x=>x.missionId===m.id); if(!s) return {err:'no ship'};
      game.mode.shipDown(s,{owner:game.mode.player},false);
      return {done:m.done, loyal:C.story.done, trust:C.trust, codex:P.codex.crew};
    }""")
    assert res.get('done') and res['loyal'] and res['trust'] == 100 and len(res['codex']) == 1, res
    page.evaluate("()=>game.ui.openMenu('crew')")
    assert '★' in page.locator('.teamgrid h2').first.inner_text()

    # It all survives a save and reload.
    page.evaluate("()=>{game.ui.close(); game.save(false)}")
    page.reload()
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("()=>game.loadGame()")
    page.wait_for_function("()=>game.mode && game.mode.kind==='space'")
    assert page.evaluate("()=>game.player.crew[0].story.done && !!game.player.cantina")
    assert not errors, errors
    print('PASS drinks, rumor, favour, dice accounting and limit, wearing off, crew story to loyalty, saves')
    browser.close()
