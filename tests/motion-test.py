"""Run against dist/ on port 8766 with Playwright and Chrome."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1080, "height": 660})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""localStorage.setItem('starward-settings',
        JSON.stringify({quality:1,autoQuality:false,bloom:false,footView:0}))""")
    page.goto(os.getenv("STARWARD_URL", "http://127.0.0.1:8766/index.html"))
    page.wait_for_function("()=>window.game && game.ui")
    page.evaluate("""()=>{
      game.ui.close(); game.newGame('STARWARD','Captain',0);
      const space=game.mode;
      game.land(space,space.planets[0].data);
      const f=window.F=game.mode; f.endIntro();
      for(const a of f.actors){ a.alive=false; a.mesh.visible=false; }
      f.yaw=0;
      const {pad,padY,height}=f.env;
      if(Math.abs(height(pad.x+10,pad.z)-padY-.62)>.001) throw Error('Deck height');
      if(Math.abs(f.me.pos.y-height(f.me.pos.x,f.me.pos.z))>.001) throw Error('Spawn height');
      window.weight=name=>F.pmesh.userData.motion?.actions[name].weight || 0;
    }""")
    page.wait_for_function("()=>weight('Idle')>.95")
    # Exercise actual keyboard events and player code, including obstacle resolution.
    def hold(key, clip):
        page.keyboard.down(key)
        page.wait_for_function("k=>weight(k)>.68", arg=clip, timeout=8000)

    page.keyboard.down('c')
    hold('w', 'Walk')
    page.keyboard.up('c')
    page.wait_for_function("()=>weight('Jog')>.68")
    hold('Shift', 'Sprint')
    if os.getenv('MOTION_SHOTS'):
        page.add_style_tag(content='#toasts{display:none!important}')
        out = Path(os.environ['MOTION_SHOTS'])
        out.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=str(out/'sprint.jpg'), quality=94)
    page.keyboard.up('Shift')
    page.keyboard.up('w')
    hold('s', 'Back')
    page.keyboard.up('s')
    hold('a', 'StrafeL')
    page.keyboard.up('a')
    hold('d', 'StrafeR')
    page.keyboard.up('d')
    hold('ArrowLeft', 'TurnL')
    page.keyboard.up('ArrowLeft')
    hold('ArrowRight', 'TurnR')
    page.keyboard.up('ArrowRight')
    page.keyboard.press('Space')
    page.wait_for_function("()=>weight('Jump')>.55")
    page.wait_for_function("()=>weight('Land')>.45")
    page.wait_for_function("()=>weight('Idle')>.95")
    page.evaluate("""()=>{
      const {x,z}=F.me.pos;
      F.env.collide=p=>{p.x=x;p.z=z};
    }""")
    page.keyboard.down('w')
    page.wait_for_function("()=>game.input.down('KeyW')")
    page.wait_for_timeout(500)
    assert page.evaluate("weight('Idle')>.99")
    page.keyboard.up('w')
    assert not errors, errors
    print('PASS player locomotion, direction, turn, jump, landing and blocked steps')
    browser.close()
