import * as THREE from 'three';
import { parts as regalia } from './regalia-data.js';
import { parts } from './armor-data.js';

// Plate colour, roughness and metalness. Undersuit seals and flex panels
// retain their own surface properties when the player changes finishes.
const finishes={
  Ceramic:[0xd4e1e5,.42,.15],
  Titanium:[0x8395b1,.3,.68],
  'Carbon weave':[0x364857,.66,.14],
  Enamel:[0xe18a36,.24,.28],
};
export const materials=Object.keys(finishes);
export const families={
  'Flight Suit':['Flight','Ceramic',.91],
  'Combat Armor':['Combat','Carbon weave',1],
  'Exo-Rig':['Exo','Enamel',1.02],
  'Vanguard Plate':['Vanguard','Titanium',1.09],
};

export function suitStyle(suit,look,universe,faction) {
  const [family,defaultFinish,width]=families[suit?.base] || families['Flight Suit'];
  const finish=materials.includes(look?.finish)?look.finish:defaultFinish;
  const factions=universe?.factions || [];
  const maker=factions.find(f=>f.makers?.includes(suit?.maker));
  const badge=look?.badge==='none' ? null :
    factions[look?.badge] || factions[faction] || maker || null;
  return {family,width,finish,badge,accent:badge?.color ?? 0x57d9db};
}

const shapes=new Map();
export function armorGeometry(family,part,regiment,commander=false) {
  const key=family+'_'+part;
  const trim=regalia[regiment+'_'+part], rank=commander && regalia['Commander_'+part];
  const variant=[key,trim?regiment:'',rank?'command':''].join('/');
  if (shapes.has(variant)) return shapes.get(variant);
  const xyz=[], slots=[];
  function append([positions,polys]) {
    for (const [slot,a,...rest] of polys) for (let i=1;i<rest.length;i++) {
      for (const v of [a,rest[i-1],rest[i]]) {
        xyz.push(positions[3*v]/1000,positions[3*v+1]/1000,positions[3*v+2]/1000);
        slots.push(slot);
      }
    }
  }
  append(parts['Base_'+part]);
  if (parts[key]) append(parts[key]);
  if (trim) append(trim);
  if (rank) append(rank);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('panel',new THREE.Float32BufferAttribute(slots,1));
  geo.computeVertexNormals();
  geo.userData.shared=true;
  shapes.set(variant,geo);
  return geo;
}

// Use bind coordinates for the weave, exposed metal and carbon scoring.
// The entire suit shares a single program and one condition uniform per wearer.
export function suitMaterial(style,wear) {
  const [tint,rough,metal]=finishes[style.finish];
  const mat=new THREE.MeshStandardMaterial({roughness:rough,metalness:metal});
  const swatches=[0x101925,0x2a3b48,tint,0x697e92,style.accent,0x8ff6ff,0x26394a].map(x=>new THREE.Color(x));
  mat.name=style.finish;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.plates={value:swatches};
    shader.uniforms.wear=wear;
    shader.uniforms.woven={value:style.finish==='Carbon weave'?1:0};
    shader.vertexShader='attribute float panel; varying float slot; varying vec3 rest;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        slot=panel;
        // Offset mirrored panels in texture space so impacts never form
        // identical pairs. Model handedness is stable during animation.
        float handed=sign(dot(cross(modelMatrix[0].xyz,modelMatrix[1].xyz),modelMatrix[2].xyz));
        rest=position+vec3(.243,.079,0.)*handed;
      `);
    shader.fragmentShader=`
      varying float slot;
      varying vec3 rest;
      uniform vec3 plates[7];
      uniform float wear, woven;
      float grit(vec2 p) {
        vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      int k=int(slot+.5);
      diffuseColor.rgb=plates[k];
      vec2 uv=vec2(rest.x+.39*rest.z,rest.y+.27*rest.z);
      float grain=grit(floor(uv*410.));
      float weave=sin(uv.x*580.)*sin(uv.y*580.)*.17;
      float cloth=k==1 ? 1.0 : k==2 ? woven : 0.;
      diffuseColor.rgb*=.96+.08*grain+cloth*weave/(1.+length(fwidth(uv))*250.);
      float loss=0.;
      // Brushed metal grain and raised edges remain visible under flat cabin light.
      if (k==2) diffuseColor.rgb*=1.+.042*metalness*sin((uv.y+grain*.003)*867.);
      if (wear>.0 && k!=5) {
        vec2 slash=vec2(uv.x*.84+uv.y*.54,uv.y*.84-uv.x*.54);
        vec2 cells=floor(slash*vec2(6.,165.));
        float gouge=smoothstep(.991-wear*.078,1.,grit(cells));
        vec2 tile=uv*3.75;
        vec2 impact=.23+.54*vec2(grit(floor(tile)),grit(floor(tile)+3.7));
        float pit=length(fract(tile)-impact);
        float charred=1.-smoothstep(.018,.182,pit+.081*grain);
        loss=clamp(charred*wear*1.55+gouge*wear,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.042,.034),wear*(.22+.34*grain));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.006,.008),loss);
        diffuseColor.rgb+=vec3(.38,.33,.27)*gouge*step(.46,grain)*wear;
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(k<2 ? .91 : roughnessFactor,.89,loss);
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=k<2 ? .02 : metalnessFactor*(1.-loss);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if (k==5) totalEmissiveRadiance+=mix(vec3(.09,.79,1.),vec3(1.,.046,.004),wear);
    `);
  };
  return mat;
}
