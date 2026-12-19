import * as T from 'three';
import { RNG } from './rng.js';
import { Q } from './quality.js';
import { SIZE, SEGMENTS } from './surface.js';
import { surfaceTile } from './strata.js';

// Width and height in metres, wind speed, optical density and scattered light.
// These are landscape effects. Exposure and hazardous plumes use ecology.js.
const layers={
  desert:  [55, 4.2, 6.4, .46, 0xffc07e],
  ice:     [44, 2.6, 4.8, .56, 0xd1f4ff],
  jungle:  [48, 8.5,  .7, .31, 0xbbf5de],
  volcanic:[36,  15, 1.3, .54, 0x815969],
  toxic:   [47, 6.1, 1.1, .4, 0xc5de73],
  barren:  [32, 1.6, 2.4, .22, 0xd3ad98],
  ocean:   [39, 4.6, 4.2, .62, 0xd3faff],
  crystal: [31, 7.2,  .9, .29, 0xa08bff],
};

// Anchor each bank to a patch of terrain. A jittered grid keeps density
// consistent from the landing pad to the survey boundary. No gameplay RNG.
export function groundAir(env,clock,gust) {
  const id=env.biome.id;
  const [width,height,speed,density,tint]=layers[id];
  const random=new RNG(env.planet.seed).fork('ground-air');
  const cells=42,step=SIZE/cells,anchors=[],seeds=[];
  for (let i=0;i<cells;i++) for (let j=0;j<cells;j++) {
    const x=(i+random.next())*step-SIZE/2,z=(j+random.next())*step-SIZE/2;
    const y=env.height(x,z);
    const level=y-env.waterY;
    const basin=(env.height(x-10,z)+env.height(x+10,z)+env.height(x,z-10)+env.height(x,z+10))*.25-y;
    let weight=1;
    if (id==='ocean') weight=1-T.MathUtils.smoothstep(Math.abs(level),.5,3.4);
    if (id==='jungle' || id==='toxic') weight=.24+.88*T.MathUtils.smoothstep(basin,-1,1.2);
    if (id==='volcanic') weight=.22+.95*T.MathUtils.smoothstep(-level,-3,1);
    if (weight<.01) continue;
    anchors.push(x,env.biome.water ? Math.max(env.waterY,y) : y,z);
    seeds.push(random.next(),weight);
  }
  // Fade intersections against the actual terrain triangles. One channel,
  // nearest filtering, no depth buffer copies or extra scene passes.
  const stride=SEGMENTS+1;
  const heights=new Float32Array(stride*stride);
  for (let j=0;j<stride;j++) for (let i=0;i<stride;i++) {
    const y=env.height((i/SEGMENTS-.5)*SIZE,(j/SEGMENTS-.5)*SIZE);
    heights[j*stride+i]=env.biome.water ? Math.max(env.waterY,y) : y;
  }
  const floor=new T.DataTexture(heights,stride,stride,T.RedFormat,T.FloatType);
  floor.needsUpdate=true;
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  geo.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(anchors),3));
  geo.setAttribute('variation',new T.InstancedBufferAttribute(new Float32Array(seeds),2));
  const wind=new T.Vector2(env.profile.wind[0],env.profile.wind[2]).normalize();
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,forceSinglePass:true,
    uniforms:{floorMap:{value:floor},clock,gust,wind:{value:wind},noiseMap:{value:surfaceTile()},
      dimensions:{value:new T.Vector2(width,height)},speed:{value:speed},
      tint:{value:new T.Color(tint)},opacity:{value:density},sun:{value:env.sun.dir},
      reach:{value:0}},
    defines:{SMOKE:+(id==='volcanic'),PRISM:+(id==='crystal'),SPRAY:+(id==='ocean')},
    vertexShader:`
      attribute vec3 anchor;
      attribute vec2 variation;
      uniform vec2 dimensions,wind;
      uniform vec3 sun;
      uniform float clock,gust,speed,reach;
      varying vec3 world;
      varying vec2 local,flow;
      varying float strength,backlight;
      void main(){
        vec3 ray=anchor-cameraPosition;
        float d=length(ray);
        strength=variation.y*smoothstep(14.,39.,d)*(1.-smoothstep(.61*reach,reach,d));
        if(strength<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 side=vec2(viewMatrix[0].x,viewMatrix[2].x);
        float crosswind=dot(side,wind);
        float seed=variation.x;
        float phase=clock*speed/dimensions.x;
        float drift=sin(phase*2.+seed*38.);
        vec3 center=anchor;
        center.xz+=wind*dimensions.x*.075*drift;
        vec2 span=dimensions*(.71+seed*.58);
        float rise=uv.y-.12;
        center.y+=rise*span.y*(.79+.33*gust);
        #if SMOKE
          center.xz+=wind*rise*rise*12.;
        #endif
        center.xz+=side*position.x*span.x;
        world=center;
        local=uv;
        flow=vec2(seed*3.+uv.x*.53-phase*.5*crosswind,uv.y*.21+seed+phase*.06);
        #if SMOKE
          flow.y-=phase*.66;
        #endif
        backlight=pow(max(0.,dot(ray/d,sun)),4.);
        strength*=.52+.48*gust;
        gl_Position=projectionMatrix*viewMatrix*vec4(center,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      varying vec2 local,flow;
      varying float strength,backlight;
      uniform sampler2D noiseMap;
      uniform vec3 tint;
      uniform sampler2D floorMap;
      uniform float opacity;
      float elevation(vec2 xz){
        vec2 coord=clamp((xz/${SIZE}.+.5)*${SEGMENTS}.,0.,${SEGMENTS}.);
        ivec2 cell=min(ivec2(coord),ivec2(${SEGMENTS-1}));
        vec2 f=coord-vec2(cell);
        float b=texelFetch(floorMap,cell+ivec2(1,0),0).r;
        float c=texelFetch(floorMap,cell+ivec2(0,1),0).r;
        if(f.x+f.y<=1.) return (1.-f.x-f.y)*texelFetch(floorMap,cell,0).r+b*f.x+c*f.y;
        return (f.x+f.y-1.)*texelFetch(floorMap,cell+ivec2(1),0).r+b*(1.-f.y)+c*(1.-f.x);
      }
      void main(){
        vec2 p=2.*local-1.;
        float soft=1.-smoothstep(.04,1.,dot(p,p));
        vec4 field=texture2D(noiseMap,flow);
        float detail=texture2D(noiseMap,flow*3.1+field.r*.11).r;
        float veil=smoothstep(.31,.67,.68*field.r+.32*detail);
        vec3 c=tint*(.82+backlight*.72+.34*detail);
        #if SMOKE
          c+=vec3(.48,.073,.011)*pow(1.-local.y,3.);
        #elif PRISM
          c=mix(c,vec3(.15,.96,1.),smoothstep(.36,.69,field.r)*.84);
        #elif SPRAY
          veil*=.58+.42*field.b;
        #endif
        float clearance=world.y-elevation(world.xz);
        soft*=smoothstep(0.,${Math.min(2.4,height*.35).toFixed(2)},clearance);
        gl_FragColor=vec4(c,opacity*strength*soft*veil);
        #include <colorspace_fragment>
      }`
  });
  material.addEventListener('dispose',()=>floor.dispose());
  geo.instanceCount=anchors.length/3;
  const mesh=new T.Mesh(geo,material);
  mesh.name='Ground air · '+id;
  mesh.frustumCulled=false;
  mesh.renderOrder=1;
  function update(far) {
    // All tiers use the same coordinates. Cull distant banks in the vertex
    // shader before shading fragments, and fade out before the fog limit.
    material.uniforms.reach.value=Math.min(far*.91,Q.tier?179:108);
  }
  update(Q.drawDist);
  return {mesh,update};
}
