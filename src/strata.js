import * as T from 'three';
import { RNG } from './rng.js';
import { litMat } from './models.js';
import { SIZE, SEGMENTS } from './surface.js';

// One repeating 256² texture for the whole surface set. Pack smooth patches,
// distance to the nearest cell seam, fine grain and distance to the centre.
// Mipmaps keep high frequency features from crawling in flight.
let tile;
export function surfaceTile() {
  if (tile) return tile;
  const n=256, r=new RNG('strata'), pixels=new Uint8Array(n*n*4);
  const cells=Array.from({length:64},()=>[r.range(.13,.87),r.range(.13,.87)]);
  const index=(i,j)=>(i&7)+(j&7)*8;
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y);
    const at=(a,b)=>cells[index(a,b)][0];
    return mix(mix(at(i,j),at(i+1,j),x-i),mix(at(i,j+1),at(i+1,j+1),x-i),y-j);
  }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const u=x*8/n,v=y*8/n,i=Math.floor(u),j=Math.floor(v);
    let a=10,b=10;
    for(let m=i-1;m<=i+1;m++) for(let k=j-1;k<=j+1;k++){
      const cell=cells[index(m,k)], d=(m+cell[0]-u)**2+(k+cell[1]-v)**2;
      if(d<a) {b=a;a=d;} else if(d<b) b=d;
    }
    const p=4*(x+y*n);
    pixels[p]=255*(noise(u,v)*.69+noise(u*2,v*2)*.31);
    pixels[p+1]=255*Math.min(1,Math.sqrt(b)-Math.sqrt(a));
    pixels[p+2]=255*(.46*noise(5*u,5*v)+.54*r.next());
    pixels[p+3]=255*Math.min(1,Math.sqrt(a));
  }
  tile=new T.DataTexture(pixels,n,n);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  tile.magFilter=T.LinearFilter; tile.minFilter=T.LinearMipmapLinearFilter;
  tile.generateMipmaps=true;
  tile.needsUpdate=true;
  tile.userData.keep=true;
  return tile;
}

// Each pattern contributes colour and relief in metres. Broad erosion follows
// the actual heightfield. Small fissures and ripples fade before they alias.
const patterns={
  desert:`
    float crest=sin(soil.x*9.7+soil.y*3.4+wide.r*32.+grain.r*6.+fine.r);
    float ripple=pow(.5+.5*crest,2.)*closeUp;
    albedo=mix(albedo,vec3(.51,.172,.052),.42*mottle);
    albedo*=.92+.19*ripple+.27*(grain.r-.5);
    relief+=.022*ripple*(1.-exposed);
  `,
  ocean:`
    float ripple=sin(soil.x*8.4-soil.y*3.1+grain.r*6.+fine.r*2.);
    float wet=1.-smoothstep(0.,1.6,level+.26*grain.r);
    albedo=mix(albedo,vec3(.95,.71,.4),.35*mottle);
    albedo*=1.+.09*ripple*closeUp-.32*wet;
    albedo+=vec3(.26,.23,.19)*smoothstep(.67,.8,fine.b);
    relief+=.009*ripple*closeUp;
  `,
  ice:`
    float seam=1.-smoothstep(.01,.08,grain.g);
    float frost=smoothstep(.38,.66,wide.r+.34*(fine.r-.5));
    albedo=mix(albedo,vec3(.075,.35,.57),seam*.74+mottle*.15);
    albedo=mix(albedo,vec3(.92,.98,1.),.49*frost);
    albedo+=vec3(.37,.54,.61)*smoothstep(.69,.88,fine.b);
    relief+=.08*frost-.037*seam;
  `,
  jungle:`
    float loam=smoothstep(.36,.66,wide.r*.54+grain.r*.31+fine.r*.18+fine.g*.045);
    albedo=mix(albedo,vec3(.106,.052,.027),loam*.87);
    albedo=mix(albedo,vec3(.24,.37,.047),.4*smoothstep(.56,.75,fine.r)*grain.a);
    albedo*=.53+.81*grain.r+.31*fine.b;
    relief+=.055*fine.r-.05*loam;
  `,
  volcanic:`
    float heat=smoothstep(.41,.66,wide.r+.19*(fine.r-.5));
    float cracks=1.-smoothstep(.012,.106,grain.g);
    albedo=mix(vec3(.032,.021,.039),albedo,.12+.17*wide.r)*(.56+.83*grain.g);
    albedo+=vec3(.56,.072,.007)*heat*cracks;
    glow=vec3(1.42,.16,.006)*heat*(1.-smoothstep(.004,.045,grain.g));
    relief+=.09*grain.g-.064*cracks;
  `,
  toxic:`
    float salt=1.-smoothstep(.016,.088,abs(grain.a+.14*fine.r-.4));
    albedo=mix(albedo,vec3(.052,.087,.033),mottle*.85);
    albedo+=vec3(.22,.27,.024)*salt*(.25+.75*mottle);
    albedo+=vec3(.29,.32,.08)*smoothstep(.59,.72,fine.r);
    relief+=.046*salt-.053*grain.a;
  `,
  barren:`
    float basin=1.-smoothstep(.045,.27,grain.a);
    float lip=1.-smoothstep(.016,.106,abs(grain.a-.31));
    albedo*=.74+.44*grain.r+.43*lip*mottle-.44*basin;
    albedo=mix(albedo,vec3(.39,.145,.049),.39*mottle*grain.g);
    relief+=.079*lip*mottle-.14*basin;
  `,
  crystal:`
    float veins=1.-smoothstep(.004,.059,grain.g);
    float mica=smoothstep(.53,.81,fine.g);
    albedo=mix(albedo,vec3(.063,.021,.18),mottle*.72);
    albedo+=vec3(.28,.14,.46)*mica;
    glow=vec3(.08,.49,.83)*veins*mottle;
    relief+=.03*mica-.055*veins;
  `,
};

export function groundMaterial(id,seed,waterY,wind) {
  const material=litMat({vertexColors:true,roughness:.92,metalness:0,map:surfaceTile()});
  material.name='Strata · '+id;
  material.customProgramCacheKey=()=>'strata-'+id;
  material.onBeforeCompile=shader=>{
    shader.uniforms.shift={value:new T.Vector2(seed%57,seed%91)};
    shader.uniforms.tideLevel={value:waterY};
    shader.uniforms.windTime=wind.windTime;
    shader.uniforms.windStrength=wind.strength;
    shader.uniforms.windDir={value:wind.wind};
    const vary='varying vec2 soil; varying vec2 reliefInfo;\n';
    shader.vertexShader=vary+'uniform vec2 shift; uniform float tideLevel;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        soil=position.xz+shift;
        reliefInfo=vec2(position.y-tideLevel,length(normal.xz));`);
    shader.fragmentShader=vary+'uniform float windTime,windStrength; uniform vec2 windDir;\n'+shader.fragmentShader.replace('#include <map_fragment>','')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float level=reliefInfo.x;
        float viewDepth=1./gl_FragCoord.w;
        float closeUp=1.-smoothstep(15.,42.,viewDepth);
        vec4 wide=texture2D(map,soil/94.);
        vec4 grain=texture2D(map,soil/16.+.095*wide.rb);
        vec4 fine=texture2D(map,mat2(.8,.6,-.6,.8)*soil/3.83+grain.rb*.055);
        float exposed=smoothstep(.18,.56,reliefInfo.y+.31*(wide.r-.5)+.17*(grain.g-.38));
        float mottle=smoothstep(.36,.63,wide.r*.7+grain.r*.3);
        float relief=(fine.b-.5)*.008+fine.g*.011;
        vec3 glow=vec3(0.);
        vec3 albedo=diffuseColor.rgb*(.65+.48*grain.b+.24*fine.b);
        ${patterns[id]}
        float shelf=sin(level*3.9+wide.r*24.+grain.r*4.8+fine.r);
        float bed=smoothstep(-.85,-.36,shelf);
        vec3 stone=mix(albedo,vec3(dot(albedo,vec3(.3,.6,.1))),.4);
        albedo=mix(albedo,stone*(.58+.21*bed+.27*fine.g),exposed*(.42+.58*mottle));
        relief+=exposed*(.031*bed+.046*grain.r);
        float detail=1.-smoothstep(84.,174.,viewDepth);
        diffuseColor.rgb=mix(diffuseColor.rgb,albedo,detail);
        // Broad, world-anchored patches move with the wind. Keep direct
        // sunlight on exposed ridges between the passing cloud banks.
        float cloud=texture2D(map,(soil-windDir*windTime*3.8)/390.).r;
        float cover=smoothstep(.41,.69,cloud+windStrength*.065);
        diffuseColor.rgb*=1.-cover*windStrength*${({barren:'.03',crystal:'.09',ice:'.16',desert:'.15',volcanic:'.24'})[id]||'.29'};
        ${id==='ocean'||id==='jungle'?`
          float rain=smoothstep(.49,.91,windStrength)*(1.-exposed);
          diffuseColor.rgb*=1.-rain*.13;
          diffuseColor.rgb+=vec3(.03,.063,.08)*rain*smoothstep(.61,.79,fine.b)*closeUp;
        `:''}
        totalEmissiveRadiance+=glow*detail;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        // Transform screen-space height derivatives into the local tangent plane.
        vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
        vec3 tx=cross(dy,normal),ty=cross(normal,dx);
        float area=dot(dx,tx);
        vec3 ramp=tx*dFdx(relief)+ty*dFdy(relief);
        normal=normalize(normal-ramp*sign(area)*closeUp/max(.000001,abs(area)));`);
  };
  return material;
}


// The bake helper shares material instances across the game. Give only
// the first (non-emissive) batch this finish, leaving the inlays untouched.
export function patina(batch) {
  const lit=batch.children[0];
  const material=lit.material.clone();
  material.userData.shared=false;
  lit.material=weathered(material);
  return batch;
}

// World-space grain runs over cut faces, overhangs and caps without UV seams.
// The shared texture also supplies flecks and hairline cracks on the ruins.
export function weathered(material) {
  material.map=surfaceTile();
  material.customProgramCacheKey=()=>'stone-grain';
  material.onBeforeCompile=shader=>{
    const vary='varying vec3 facePoint;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 fp=vec4(position,1.);
      #ifdef USE_INSTANCING
        fp=instanceMatrix*fp;
      #endif
      facePoint=(modelMatrix*fp).xyz;`);
    shader.fragmentShader=vary+'uniform float windTime,windStrength; uniform vec2 windDir;\n'+shader.fragmentShader.replace('#include <map_fragment>','')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 w=abs(normalize(cross(dFdx(facePoint),dFdy(facePoint))));
        w/=max(.0001,w.x+w.y+w.z);
        vec3 p=facePoint*vec3(.104,.191,.104);
        vec4 rock=w.x*texture2D(map,p.zy)+w.y*texture2D(map,p.xz)+w.z*texture2D(map,p.xy);
        float grain=texture2D(map,(p.xz+p.y*vec2(.69,.84))*5.).b;
        float seam=smoothstep(.005,.046,rock.g);
        float occlusion=.48+.44*rock.r+.23*grain+.2*seam;
        diffuseColor.rgb*=mix(occlusion,1.,smoothstep(43.,110.,1./gl_FragCoord.w));`);
  };
  return material;
}

// Surface depth is interpolated over the same diagonals as the walk mesh.
export function waterSurface(terrain,env) {
  const geo=new T.PlaneGeometry(SIZE,SIZE,SEGMENTS,SEGMENTS);
  geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position, depth=new Float32Array(p.count);
  for(let i=0;i<p.count;i++) depth[i]=env.waterY-terrain(p.getX(i),p.getZ(i));
  geo.setAttribute('depth',new T.BufferAttribute(depth,1));
  const time={value:0}, toxic=env.biome.id==='toxic', coast=env.biome.id==='ocean';
  const mat=new T.MeshBasicMaterial({map:surfaceTile(),transparent:true,depthWrite:false});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.clock=time;
    shader.uniforms.modelHeight={value:env.waterY};
    shader.uniforms.sunDir={value:env.sun.dir};
    shader.uniforms.skyGlow={value:new T.Color(env.biome.fog)};
    shader.uniforms.deep={value:new T.Color(toxic?0x5a8c20:coast?0x07609a:0x196368)};
    shader.uniforms.shallow={value:new T.Color(toxic?0xd2ed4b:coast?0x29d6ce:0x4baba2)};
    const vary='varying vec2 surfaceCoord; varying float waterDepth;\n';
    shader.vertexShader=vary+'attribute float depth;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsurfaceCoord=position.xz; waterDepth=depth;');
    shader.fragmentShader=vary+'uniform float clock,modelHeight;uniform vec3 deep,shallow,sunDir,skyGlow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      float curl=texture2D(map,surfaceCoord/26.+vec2(clock*.025,0.)).r;
      float wave=sin(surfaceCoord.x*.97+surfaceCoord.y*1.61+clock*1.48+curl*9.);
      float foam=1.-smoothstep(.02,.21,waterDepth+.065*wave);
      vec3 water=mix(shallow,deep,smoothstep(.12,1.16,waterDepth+.1*curl));
      vec3 eye=normalize(cameraPosition-vec3(surfaceCoord.x,modelHeight,surfaceCoord.y));
      vec2 chop=texture2D(map,surfaceCoord/9.-vec2(clock*.016,clock*.021)).rb-.5;
      vec3 up=normalize(vec3(.49*chop.x+.08*wave,1.,.48*chop.y));
      float glint=pow(max(0.,dot(reflect(-sunDir,up),eye)),92.);
      float sheen=pow(1.-clamp(dot(up,eye),0.,1.),3.);
      water=mix(water*(.77+curl*.4),skyGlow,.12+.55*sheen)+vec3(.73,.89,1.)*glint;
      float edge=foam*(.52+.43*smoothstep(.28,.63,curl+.62*chop.y));
      diffuseColor=vec4(mix(water,vec3(.86,1.,.93),edge+.17*smoothstep(.92,1.,wave)),.72+.23*foam);`);
  };
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Shallows';
  mesh.position.y=env.waterY;
  return {mesh,update(t){time.value=t;}};
}

// Project soft occlusion onto the exact terrain triangles under scenery.
// The whole landing area shares a single draw. No extra shadow camera.
export function surfaceShadows(scene,env,terrain) {
  const vertices=[],coords=[],indices=[], step=SIZE/SEGMENTS;
  const {x:sx,z:sz,y:altitude}=env.sun;
  function shade(x,z,r,strength,reach=1,offset=0) {
    x-=sx*offset;
    z-=sz*offset;
    const radius=r*reach;
    const n=Math.ceil((radius*2)/step)+1;
    const x0=Math.floor((x-radius)/step)*step,z0=Math.floor((z-radius)/step)*step;
    for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
      const xx=x0+i*step,zz=z0+j*step,dx=xx-x,dz=zz-z;
      const k=vertices.length/3;
      vertices.push(xx,terrain(xx,zz)+.012,zz);
      coords.push((dx*sx+dz*sz)/radius,(dz*sx-dx*sz)/r,strength);
      if (i<n && j<n) indices.push(k,k+n+1,k+1,k+n+1,k+n+2,k+1);
    }
  }
  for(const p of env.scenery) shade(p.x,p.z,1.28*p.r,.55,1.32,.29*p.r);
  for(const p of env.formations) shade(p.x,p.z,p.r*1.72,.6,1.35,.45*p.r);
  for(const p of env.buildings) {
    const offset=Math.min(6,p.h*.45/altitude);
    shade(p.x,p.z,p.r,.63,1+offset/p.r,offset);
  }
  for(const p of env.piers) {
    const offset=Math.min(4,p.h*.34/altitude);
    shade(p.x,p.z,2.43,.63,1+offset/2.43,offset);
  }
  const v=env.surface.vista;
  if (v) {
    const offset=8/altitude;
    shade(v.x,v.z,6.4,.73,1+offset/6.4,offset);
    shade(v.x,v.z,6.7,.57);
  }
  for(const b of env.ledges) shade(b.minX+1.11,b.minZ+1.31,3.05,.59,1.15);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('falloff',new T.Float32BufferAttribute(coords,3));
  geo.setIndex(indices);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`
      attribute vec3 falloff;
      varying vec4 local;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        local=vec4(falloff,-pos.z);
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying vec4 local;
      void main(){
        float a=(1.-smoothstep(.16,1.,length(local.xy)))*local.z;
        a*=1.-smoothstep(75.,153.,local.w);
        if(a<.008) discard;
        gl_FragColor=vec4(.012,.009,.023,a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Surface shadows';
  mesh.renderOrder=-1;
  scene.add(mesh);
}
