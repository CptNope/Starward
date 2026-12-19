// Offline dialogue review. Bundle the same portraits, suit rigs, recordings
// and Web Audio graph that ship in the game.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';

const roles=['ranger','pilot','captain','engineer','smuggler'];
const characters=Object.fromEntries(roles.map(k=>[k,['character-'+k+'.glb']]));
const assets={'kit-pack.glb':readFileSync('models/kit-pack.glb','base64'),'kit-helmet.glb':readFileSync('models/kit-helmet.glb','base64')};
for (const file of Object.values(characters).flat()) assets[file]=readFileSync('models/'+file,'base64');
for (const group of ['greetings','reports','stories','advice']) for (const voice of 'abcd') {
  const file=group+'-'+voice+'.mp3';
  assets[file]=readFileSync('sfx/'+file,'base64');
}
const bundle=buildSync({entryPoints:['tools/starward-blender/scripts/dialogue-viewer.js'],
  bundle:true,write:false,minify:true,target:'es2020'}).outputFiles[0].text;

writeFileSync(process.argv[2] || 'dist/dialogue.html',`<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Starward · Armor and dialogue studio</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#091525;color:#eff6ff;font:16px system-ui}
canvas{position:fixed;inset:0;z-index:-1}
main{position:absolute;right:5%;width:min(46%,600px);top:50%;transform:translateY(-50%);background:#0b1929f5;border:1px solid #2c4864;border-radius:18px;padding:clamp(16px,3vw,40px);max-height:95vh;overflow:auto}
small{color:#84e8db;font:600 12px monospace;letter-spacing:.14em}
nav+nav{margin-top:9px} h1{font-size:clamp(23px,2.6vw,35px);margin:12px 0 2px;letter-spacing:-.04em}
#detail{color:#9dc2db;font-size:15px}
blockquote{font-size:clamp(18px,1.7vw,24px);line-height:1.44;margin:15px 0;min-height:3.7em}
nav,footer{display:flex;gap:8px;align-items:center}
button,select{border:1px solid #35556f;border-radius:9px;background:#142a40;color:#eff6ff;cursor:pointer;padding:11px;font:600 15px system-ui}
select{flex:1;min-width:0}option{background:#142a40}
button:hover,select:hover{border-color:#85eddb}
#play{background:#85eddb;color:#052632;min-width:110px}
footer{margin-top:20px;border-top:1px solid #243f54;padding-top:16px}
label{margin-left:auto;font-size:14px;color:#a7cadc}
input{accent-color:#85eddb;vertical-align:middle}
@media(max-width:700px) and (orientation:portrait){
 main{width:96%;right:2%;bottom:1%;top:auto;transform:none;max-height:57vh}
 h1{margin-top:9px}blockquote{margin:12px 0;min-height:3em}footer{margin-top:10px;padding-top:10px}
 button,select{font-size:14px;padding:9px}
}
</style>
<canvas></canvas>
<main>
<small>STARWARD &nbsp; / &nbsp; ARMOR &amp; DIALOGUE</small>
<h1 id="name">Loading crew…</h1><div id="detail"></div>
<blockquote aria-live="polite"></blockquote>
<nav><select aria-label="Speaker" id="speaker"></select><select aria-label="Line" id="line"></select></nav>
<nav><select id="helmet" aria-label="Suit"><option value="">No suit</option></select><select id="finish" aria-label="Finish"><option value="auto">Factory finish</option></select></nav>
<nav><select id="badge" aria-label="Insignia"><option value="none">Independent</option></select><select aria-label="Wear" id="health">
<option value="1">Pristine</option><option value=".75">Light wear</option><option value=".45">Damaged</option><option value=".19">Critical</option></select></nav>
<nav><button id="turn">Turn around</button><button id="zoom">Close-up</button><label><input type="checkbox" id="visor"> Helmet</label></nav>
<nav style="margin-top:10px"><select id="cut" aria-label="Hair"></select><select id="mark" aria-label="Markings"></select></nav>
<footer><button id="play" disabled>Play line</button><button id="next">Next →</button>
<label><input id="mute" type="checkbox"> Mute</label></footer>
</main>
<script>window.bank=${JSON.stringify({characters,assets})}</script>
<script type="module">${bundle.replaceAll('</script','<\\/script')}</script>`);
