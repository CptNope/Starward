// Build a single local review page with the same meshes, skins and masks as the game.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
const wildlife = process.argv.includes('--wildlife');
const crew = process.argv.includes('--crew');
const terrain = process.argv.includes('--terrain');
const machinery = process.argv.includes('--machinery');
const title = machinery ? 'Ship machinery' : terrain ? 'Terrain studio' : wildlife ? 'Wildlife studio' : crew ? 'Living crew' : 'Combat studio';
const hint = machinery ? 'Scrub through touchdown or launch. Choose Struts or Ramp for a close view, or Helm for a control check.' : terrain ? 'Scrub the climb to check palm contact, knee lift and release. Switch to a slope to inspect the boots or a fall.' : wildlife ? 'Pause and scrub to inspect the gait, wing stroke or strike. Attacks make contact on frame 13.' : crew ? 'Pause and scrub to inspect hands, carried items and contact with the seat or mattress.' :
  'Pause and scrub to check the wrists, the moment of contact, or the final resting pose. The studio uses a plain weapon for a clear view of the hands.';
const characters = JSON.parse(readFileSync('models/manifest.json'))[machinery ? 'hulls' : wildlife ? 'creatures' : 'characters'];
const files = Object.values(characters).flat().map(file => [file,
  readFileSync('models/'+file).toString('base64')]);
if (machinery) files.push(['kit-stick.glb', readFileSync('models/kit-stick.glb').toString('base64')]);
const bundle = buildSync({
  entryPoints:[machinery ? 'tools/starward-blender/scripts/machine-viewer.js' : 'tools/starward-blender/scripts/viewer.js'], bundle:true, write:false,
  format:'iife', minify:true, target:'es2020'
}).outputFiles[0].text;
writeFileSync(process.argv.slice(2).find(s=>!s.startsWith('--')) || (machinery ? 'dist/machinery.html' : terrain ? 'dist/terrain-preview.html' : wildlife ? 'dist/wildlife-preview.html' : crew ? 'dist/crew-preview.html' : 'dist/combat-preview.html'), `<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Starward · ${title}</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#0b1017;color:#f0f6ff;max-width:1160px;padding:clamp(13px,3vw,34px);font:15px system-ui}
header,footer,nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header{justify-content:space-between;margin-bottom:20px}
small{font:600 11px monospace;color:#70e6d7;letter-spacing:2px}h1{margin:6px 0;font-size:clamp(23px,3vw,34px);letter-spacing:-.04em}
select,button{font:600 14px system-ui;color:#e6f0fc;background:#1d2936;border:1px solid #36465d;padding:10px 14px;border-radius:8px;cursor:pointer}
main{position:relative;overflow:hidden;border-radius:14px;border:1px solid #354a61}canvas{display:block;width:100%;height:clamp(360px,60vh,700px);cursor:grab;touch-action:none}
canvas:active{cursor:grabbing}aside{position:absolute;top:20px;left:20px;pointer-events:none}strong{display:block;font-size:20px;margin-top:5px}
footer{margin:16px 0}input{flex:1;min-width:100px;accent-color:#70e6d7}button:hover,select:hover{border-color:#70e6d7}
#toggle{min-width:80px;background:#70e6d7;color:#11232f}p{color:#a6bece;line-height:1.6;font-size:14px}
@media(max-width:600px){nav,footer{gap:6px}button,select{padding:8px}aside{top:12px;left:12px}strong{font-size:15px}#view{display:none}}
</style>
<header><div><small>STARWARD &nbsp; / &nbsp; ANIMATION ${machinery ? '07' : terrain ? '06' : wildlife ? '05' : crew ? '04' : '03'}</small><h1>${title}</h1></div>
<nav><select id="role" aria-label="Model"></select><select id="action" aria-label="Action"></select></nav></header>
<main><canvas></canvas><aside><small id="counter">LOADING</small><strong id="label"></strong></aside></main>
<footer><button id="toggle">Pause</button><input id="timeline" aria-label="Scrub action" type="range" min="0" max="1" step=".001" value="0">
<select id="rate" aria-label="Playback rate"><option value=".25">¼×</option><option value=".5" ${crew ? "" : "selected"}>½×</option><option value="1" ${crew ? "selected" : ""}>1×</option></select>
<button id="view">Side view</button></footer><p>Drag to rotate. ${hint}</p>
<script>window.models=${JSON.stringify({characters,crew,wildlife,terrain,assets:Object.fromEntries(files)})}</script>
<script type="module">${bundle.replaceAll('</script','<\\/script')}</script>`);
