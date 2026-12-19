// Build a self-contained encounter viewer from the actual game modules.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';

const characters={captain:['character-captain.glb'],soldier:['character-soldier.glb']};
const assets={};
for (const file of [...Object.values(characters).flat(),'kit-lance.glb'])
  assets[file]=readFileSync('models/'+file,'base64');
const bundle=buildSync({entryPoints:['tools/starward-blender/scripts/opposition-viewer.js'],
  bundle:true,write:false,minify:true,target:'es2020'}).outputFiles[0].text;
writeFileSync(process.argv[2] || 'dist/opposition.html',`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Starward · Threat identification</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#071424;color:#f4f6fb;font:16px system-ui}
canvas{position:fixed;inset:0;z-index:-1}
main{position:absolute;right:5%;top:50%;transform:translateY(-50%);width:min(42%,510px);max-height:96vh;overflow:auto;background:#0c1929f7;border:1px solid #34516c;padding:clamp(16px,2.7vw,38px);border-radius:16px}
header,#phase,label{font:600 12px monospace;letter-spacing:.13em;text-transform:uppercase;color:#9cbcd8}
header{color:#8df1df}
h1{font-size:clamp(25px,3vw,40px);letter-spacing:-.045em;margin:12px 0 4px}
#kit{color:#afc9df;font-size:15px}
section{border-left:3px solid currentColor;padding:2px 14px;color:#ffc470;margin:22px 0}
p{color:#f1f6ff;line-height:1.45;min-height:4.35em;margin:6px 0 0}
#phase{color:inherit}
nav,footer{display:flex;gap:10px}
label{display:block;margin-bottom:14px;min-width:0;flex:1}
button,select{width:100%;border:1px solid #3d607b;border-radius:7px;background:#13293f;color:#edf6ff;cursor:pointer;padding:10px;font:600 15px system-ui}
select{margin-top:6px}
button:hover,select:hover{border-color:#8df1df}
footer{margin-top:6px}
#pause{color:#07212b;background:#8df1df}
@media(max-width:720px) and (orientation:portrait){
 main{right:2%;width:96%;bottom:1%;top:auto;transform:none;max-height:55vh}
 h1{margin-top:4px}section{margin:10px 0}p{font-size:14px;min-height:0}
 button,select{font-size:14px;padding:7px}label{margin-bottom:8px}
}
</style>
<canvas></canvas>
<main>
<header>Starward &nbsp; / &nbsp; Threat identification</header>
<h1 id="name">Loading range…</h1><div id="kit"></div>
<section><span id="phase"></span><p id="tip"></p></section>
<label>Faction<select id="faction"></select></label>
<nav>
<label>Combat style<select id="style"></select></label>
<label>Loadout<select id="loadout">
<option value="full">Commander</option>
<option value="half">Commander · 45%</option>
</select></label>
</nav>
<footer><button id="turn">Rotate</button><button id="slow" aria-pressed="false">Slow motion</button>
<button id="pause">Pause</button></footer>
</main>
<script>window.bank=${JSON.stringify({characters,assets})}</script>
<script type="module">${bundle.replaceAll('</script','<\\/script')}</script></html>`);
