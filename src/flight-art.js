import * as T from 'three';

// A narrow scattering rim and a faint unlit hemisphere keep the planet
// legible when approaching from behind the terminator. Reuse its base pass.
export function orbitalLight(material,biome) {
  material.customProgramCacheKey=()=>'orbit-rim';
  material.onBeforeCompile=shader=>{
    shader.uniforms.airTint={value:new T.Color(biome.sky).lerp(new T.Color(0x92cbff),.38)};
    shader.fragmentShader='uniform vec3 airTint;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float limb=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        totalEmissiveRadiance+=diffuseColor.rgb*.058+
          airTint*(.16*pow(limb,3.)+.65*pow(limb,15.));
      `);
  };
}

export function ringBands(material,radius) {
  material.forceSinglePass=true;
  material.onBeforeCompile=shader=>{
    shader.uniforms.orbitRadius={value:radius};
    shader.vertexShader='varying float band; uniform float orbitRadius;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        band=(length(position.xy)/orbitRadius-1.4)/.8;`);
    shader.fragmentShader='varying float band;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        float gap=smoothstep(.017,.027,abs(band-.66));
        float ripple=.67+.2*sin(36.*band)+.12*sin(93.*band)+.12*cos(179.*band);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.68,.59),.37+.18*sin(13.*band));
        diffuseColor.a*=gap*ripple*smoothstep(0.,.04,band)*(1.-smoothstep(.84,1.,band));
      `);
  };
}

// Keep the full Ship and all combat sockets. Only the drawing changes when
// the hull is smaller than a few pixels. Hysteresis avoids flicker at range.
const delta=new T.Vector3(), forward=new T.Vector3();
export function distantFleet(scene) {
  const geo=new T.BufferGeometry();
  const points=new T.Points(geo,new T.PointsMaterial({
    size:2.4,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:.8,depthWrite:false
  }));
  points.name='Distant traffic';
  points.frustumCulled=false;
  scene.add(points);
  let capacity=0;
  return function update(space,camera,height) {
    const {ships,target}=space;
    if (!capacity || ships.length>capacity) {
      if (capacity) geo.dispose();
      capacity=Math.max(32,ships.length*2);
      for (const key of ['position','color'])
        geo.setAttribute(key,new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage));
    }
    const {position,color}=geo.attributes;
    const focal=height*camera.projectionMatrix.elements[5];
    camera.getWorldDirection(forward);
    let count=0;
    for (const s of ships) {
      if (s.isPlayer || !s.alive) continue;
      const depth=delta.subVectors(s.pos,camera.position).dot(forward);
      const tiny=depth>0 && s!==target && !s.ally &&
        s.radius*focal < depth*(s.distant?4.5:3.5);
      s.distant=tiny;
      s.mesh.visible=!tiny;
      if (!tiny) continue;
      position.setXYZ(count,s.pos.x,s.pos.y,s.pos.z);
      const c=s.mesh.userData.engines[0].material.color;
      if (s.disabled) color.setXYZ(count,.48,.37,.22);
      else color.setXYZ(count,.28+.72*c.r,.32+.68*c.g,.4+.6*c.b);
      count++;
    }
    points.visible=count>0;
    geo.setDrawRange(0,count);
    if (count) {
      position.needsUpdate=true;
      color.needsUpdate=true;
    }
  };
}

// The player's nozzles live on the hull, including after a paint or class
// change. Reuse the flight scene's single exhaust batch across all hulls.
export function drivePlumes(scene) {
  const shape=new T.ConeGeometry(1,1,12,5,true);
  const geo=new T.InstancedBufferGeometry().copy(shape);
  shape.dispose();
  const uniforms={trim:{value:new T.Color()},power:{value:0},boost:{value:0},clock:{value:0}};
  const jets=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 nozzle;
      uniform float power,clock;
      varying float along;
      void main(){
        along=position.y+.5;
        float ripple=1.+.045*sin(clock*19.+nozzle.x+along*9.);
        vec3 pos=nozzle.xyz;
        pos.xy+=position.xz*nozzle.w*(.7+.15*power)*ripple;
        pos.z+=along*(.36+power*1.96)*ripple;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform vec3 trim;
      uniform float power,boost;
      varying float along;
      void main(){
        vec3 core=mix(trim,vec3(.31,.73,1.),.36+.34*boost);
        core=mix(vec3(.85,1.,1.),core,smoothstep(.0,.37,along));
        float fade=pow(1.-along,1.6);
        gl_FragColor=vec4(core,fade*(.21+.53*power));
        #include <colorspace_fragment>
      }`
  }));
  jets.name='Drive plumes';
  jets.frustumCulled=false;
  jets.visible=false;
  scene.add(jets);
  let last=null;
  return function update(space) {
    const p=space.player, hull=p.mesh;
    jets.visible=p.alive && !space.seated && !p.disabled;
    if (!jets.visible) return;
    const data=hull.userData, glow=data.engines[0];
    if (last!==glow) {
      if (last) geo.dispose();
      const coords=new Float32Array(data.nozzles.length*4);
      for (const [i,{p,s}] of data.nozzles.entries())
        coords.set([p.x,p.y,p.z-(data.hero?0:s*.82),s],i*4);
      geo.setAttribute('nozzle',new T.InstancedBufferAttribute(coords,4));
      geo.instanceCount=data.nozzles.length;
      uniforms.trim.value.copy(glow.material.color);
      jets.scale.setScalar(data.size);
      last=glow;
    }
    jets.position.copy(p.pos);
    jets.quaternion.copy(p.quat);
    uniforms.boost.value=p.boosting?1:space.cruise;
    uniforms.power.value=p.throttle*(1+.68*uniforms.boost.value);
    uniforms.clock.value=space.time;
  };
}
