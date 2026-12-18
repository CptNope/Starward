// Starward v0.8.1 terrain baseline. Run with Node 24 from the checkout root.
// node /path/to/terrain-audit.mjs [universe-seed]
// The hook only replaces rendering dependencies imported by ground.js.
// No packages, file writes or GPU required. Revisit the water level if ground.js changes.
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const file = path => pathToFileURL(resolve('src', path)).href
const ground = file('ground.js')
const mock = `
class Dummy {
  constructor(x,y,z) {
    Object.assign(this, {x,y,z,position:this, rotation:this,
      attributes:{position:{count:0}}, userData:{engines:[]}})
  }
  set(){return this} translate(){return this} scale(){return this}
  setFromEuler(){} compose(){} setMatrixAt(){} rotateX(){} setAttribute(){}
  computeVertexNormals(){} getHex(){return 0} multiplyScalar(){return this}
}
export const buildShip=()=>new Dummy(), mat=buildShip, litMat=buildShip,
  starfield=buildShip, glowSprite=buildShip
export {Dummy as Color, Dummy as Vector3, Dummy as Matrix4, Dummy as Quaternion,
  Dummy as Euler, Dummy as Fog, Dummy as DirectionalLight, Dummy as HemisphereLight,
  Dummy as AmbientLight, Dummy as PlaneGeometry, Dummy as BufferAttribute, Dummy as Mesh,
  Dummy as MeshBasicMaterial, Dummy as CircleGeometry, Dummy as CylinderGeometry,
  Dummy as DodecahedronGeometry, Dummy as ConeGeometry, Dummy as IcosahedronGeometry,
  Dummy as SphereGeometry, Dummy as OctahedronGeometry, Dummy as InstancedMesh,
  Dummy as BoxGeometry}
`
registerHooks({
  resolve(spec, ctx, next) {
    if (ctx.parentURL===ground && ['three','./models.js','./ships.js'].includes(spec))
      return {url:'data:text/javascript,'+encodeURIComponent(mock), shortCircuit:true}
    return next(spec,ctx)
  }
})
const [{genUniverse,getSystem},{Q,PRESETS},{makeGroundEnv}]=await Promise.all(
  ['gen/universe.js','quality.js','ground.js'].map(p=>import(file(p))))
const seed=process.argv[2] || 'STARWARD'
const U=genUniverse(seed)
const game={U,player:{rep:{},missions:[],ship:{name:'Wayfarer',cls:'fighter'}}}
const rows=[],counts={}
for (const s of U.systems) {
  const sys=getSystem(U,s.id)
  for (const planet of sys.planets) {
    const id=planet.biome
    if ((counts[id]||0)>=10 && id!=='ocean') continue
    counts[id]=(counts[id]||0)+1
    const row={sys:sys.id, planet:planet.id, name:planet.name, seed:planet.seed, id}
    for (const [tier,preset] of PRESETS.entries()) {
      Object.assign(Q,preset,{tier})
      const env=makeGroundEnv(game,sys,planet)
      env.build({add(){}})
      const dp=env.deposits[0]
      if (!dp) throw Error('Missing first deposit on '+planet.name)
      row[preset.name]=[dp.commodity,dp.pos.x,dp.pos.z]
      if (id==='ocean' && preset.name==='High') {
        // In v0.8.1 Oceanic amp is 10, waterY is -0.55 * amp.
        const sea=env.waterY ?? -5.5
        let wet=0
        for (let j=0;j<180;j++) for(let i=0;i<180;i++)
          if (env.height(-447.5+5*i,-447.5+5*j)<sea) wet++
        row.water=wet/32400*100
      }
    }
    rows.push(row)
  }
}
const water=rows.filter(r=>r.id==='ocean').map(r=>r.water)
const result={seed,counts,total:rows.length,
  firstDepositMovedLowVsHigh:rows.filter(r=>r.Low[1]!==r.High[1]||r.Low[2]!==r.High[2]).length,
  firstCommodityChangedLowVsHigh:rows.filter(r=>r.Low[0]!==r.High[0]).length,
  oceanPercent:{mean:water.reduce((a,b)=>a+b,0)/water.length,min:Math.min(...water),max:Math.max(...water)},
  example:rows.find(r=>r.id==='ocean')}
console.log(JSON.stringify(result,null,2))
