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

const patterns={
  desert:`float crest=sin(soil.x*6.1+soil.y*2.3+wide.r*28.+grain.r*7.);
    albedo*=.92+.105*crest*mottle+.18*grain.r;
    albedo=mix(albedo,vec3(.53,.17,.055),.28*mottle);`,
  ocean:`float crest=sin(soil.x*5.-soil.y*3.+grain.r*6.);
    albedo*=.95+.065*crest+.13*grain.b;
    albedo=mix(albedo,vec3(.88,.68,.39),.27*mottle);`,
  ice:`float seam=1.-smoothstep(.008,.062,grain.g);
    albedo=mix(albedo,vec3(.12,.47,.64),seam*.57+mottle*.18);
    albedo+=.17*smoothstep(.53,.68,grain.r);`,
  jungle:`albedo=mix(albedo,vec3(.045,.08,.034),mottle*.8);
    albedo*=.6+.82*grain.r+.15*grain.g;`,
  volcanic:`float ember=(1.-smoothstep(.005,.058,grain.g)) * smoothstep(.48,.71,wide.r);
    albedo=mix(vec3(.036,.020,.032),albedo,.17+.22*wide.r)*(.74+.63*grain.g);
    albedo+=vec3(1.4,.18,.007)*ember;`,
  toxic:`albedo=mix(albedo,vec3(.067,.098,.041),mottle*.8);
    albedo+=vec3( .18,.21,.01)*(1.-smoothstep(.012,.07,abs(grain.a-.32)))*mottle;`,
  barren:`float lip=1.-smoothstep(.015,.095,abs(grain.a-.255));
    albedo*=.83+.15*grain.r+.41*lip*mottle-.27*(1.-smoothstep(.08,.25,grain.a));`,
  crystal:`albedo=mix(albedo,vec3(.09,.031,.24),mottle*.61);
    albedo+=vec3(.10,.43,.57)*(1.-smoothstep(.003,.033,grain.g))*mottle;`,
};

export function groundMaterial(id,seed) {
  const material=litMat({vertexColors:true,flatShading:true,roughness:.95,metalness:0,map:surfaceTile()});
  material.name='Strata · '+id;
  material.customProgramCacheKey=()=>'strata-'+id;
  material.onBeforeCompile=shader=>{
    shader.uniforms.shift={value:new T.Vector2(seed%57,seed%91)};
    shader.vertexShader='varying vec2 soil; uniform vec2 shift;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nsoil=position.xz+shift;');
    shader.fragmentShader='varying vec2 soil;\n'+shader.fragmentShader.replace('#include <map_fragment>','')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec4 wide=texture2D(map,soil/94.);
        vec4 grain=texture2D(map,soil/16.+.11*wide.rb);
        float mottle=smoothstep(.36,.63,wide.r*.70+grain.r*.30);
        vec3 albedo=diffuseColor.rgb*(.78+.41*grain.b);
        ${patterns[id]}
        diffuseColor.rgb=mix(diffuseColor.rgb,albedo,1.-smoothstep(46.,115.,gl_FragCoord.z/gl_FragCoord.w));`);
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
    shader.uniforms.deep={value:new T.Color(toxic?0x5a8c20:coast?0x07609a:0x196368)};
    shader.uniforms.shallow={value:new T.Color(toxic?0xd2ed4b:coast?0x29d6ce:0x4baba2)};
    const vary='varying vec2 surfaceCoord; varying float waterDepth;\n';
    shader.vertexShader=vary+'attribute float depth;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsurfaceCoord=position.xz; waterDepth=depth;');
    shader.fragmentShader=vary+'uniform float clock;uniform vec3 deep,shallow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      float curl=texture2D(map,surfaceCoord/26.+vec2(clock*.025,0.)).r;
      float wave=sin(surfaceCoord.x*.97+surfaceCoord.y*1.61+clock*1.48+curl*9.);
      float foam=1.-smoothstep(.02,.21,waterDepth+.065*wave);
      vec3 water=mix(shallow,deep,smoothstep(.12,1.16,waterDepth+.1*curl));
      diffuseColor=vec4(mix(water*(.82+curl*.32),vec3(.86,1.,.93),foam*.81+.26*smoothstep(.92,1.,wave)*curl),.76+.2*foam);`);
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
