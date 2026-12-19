import * as THREE from 'three';
import { Q } from './quality.js';
import { SIZE, SEGMENTS } from './surface.js';
import { surfaceTile } from './strata.js';
import { zoneState } from './ecology.js';

// Follow the exact terrain triangulation. Only allocate cells around a field.
// Each patch references a single activity value updated by the gameplay clock.
function makeFields(env) {
  const vertices = [], local = [], indices = [], groups = [];
  const step = SIZE / SEGMENTS;
  for (const zone of env.zones) {
    const start = vertices.length / 3;
    const n = Math.ceil(zone.r / step) * 2 + 2;
    const x0 = Math.floor(zone.x / step) * step - n / 2 * step;
    const z0 = Math.floor(zone.z / step) * step - n / 2 * step;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = x0 + i * step, z = z0 + j * step, h = env.height(x, z);
      vertices.push(x, h + 0.08, z);
      local.push((x - zone.x) / zone.r, (z - zone.z) / zone.r);
      if (i < n && j < n) {
        const a = start + j * (n + 1) + i;
        indices.push(a, a + n + 1, a + 1, a + n + 1, a + n + 2, a + 1);
      }
    }
    groups.push({ zone, start, end: vertices.length / 3 });
  }
  const geo = new THREE.BufferGeometry();
  const intensity = new THREE.BufferAttribute(new Float32Array(vertices.length / 3), 1);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(local, 2));
  geo.setAttribute('intensity', intensity);
  geo.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    uniforms: { tint: { value: new THREE.Color(env.profile.color) }, time: { value: 0 } },
    vertexShader: `
      attribute float intensity;
      varying vec2 p;
      varying float power;
      void main(){
        p=uv; power=intensity;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float power;
      uniform float time;
      uniform vec3 tint;
      void main(){
        float d=length(p);
        if(d>1.) discard;
        float edge=smoothstep(.94,.985,d);
        float ripples=.5+.5*sin(d*28.-time*4.+sin(p.x*12.)*sin(p.y*15.));
        float a=mix(.08,.20+.21*ripples,power)+edge*.65;
        gl_FragColor=vec4(tint*(.55+power+.5*edge),a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 2;
  mesh.name = 'Hazard boundaries';
  return { mesh, update(t) {
    material.uniforms.time.value = t;
    for (const { zone, start, end } of groups) {
      const state = zoneState(env.profile, zone, t);
      const strength = state.active ? 1 : state.remaining < 1.5 ? 0.55 + 0.2 * Math.sin(t * 6) : 0;
      intensity.array.fill(strength, start, end);
    }
    intensity.needsUpdate = true;
  } };
}

// A gradient sky with moving atmospheric bands. Barren and crystal worlds
// retain their stars. The dome follows the player even at the survey edges.
function makeSky(env, clock) {
  const night = ['barren', 'crystal'].includes(env.biome.id);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(env.profile.sky) },
      horizon: { value: new THREE.Color(env.biome.fog) },
      lightColor: { value: new THREE.Color(env.biome.sky) },
      cloudMap:{value:surfaceTile()}, time: clock, clouds: { value: night ? 0 : 1 },
    },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 topColor,horizon,lightColor;
      uniform float time,clouds;
      uniform sampler2D cloudMap;
      void main(){
        vec3 d=normalize(ray);
        float up=max(0., d.y);
        vec3 c=mix(horizon,lightColor,smoothstep(-.06,.24,up));
        c=mix(c,topColor,smoothstep(.05,.86,up));
        float sun=max(0., dot(d,normalize(vec3(2.,3.,1.2))));
        vec2 q=d.xz/(up+.18);
        vec2 span=q*vec2(.125,.22)+vec2(time*.0018,0.);
        float vapor=texture2D(cloudMap,span).r*.66+texture2D(cloudMap,span*2.35).r*.34;
        float mist=smoothstep(.48,.67,vapor)*smoothstep(0.,.19,up);
        c=mix(c,lightColor*1.22,clouds*.51*mist);
        c+=vec3(.06,.13,.23)*(1.-clouds)*mist*.66;
        c+=vec3(1.,.84,.62)*(.28*pow(sun,15.)+1.2*smoothstep(.998,.9995,sun));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.name = 'Atmosphere';
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  return sky;
}

function makeWeather(env, r, clock) {
  const geo = new THREE.BufferGeometry(), pos = [];
  const count = env.biome.id === 'barren' ? 160 : env.biome.id === 'ice' ? 940 : 490;
  for (let i = 0; i < count; i++) pos.push(r.range(-24, 24), r.range(-10, 13), r.range(-24, 24));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: clock, drift: { value: new THREE.Vector3(...env.profile.wind) },
      tint: { value: new THREE.Color(env.profile.fleck) },
      origin: { value: new THREE.Vector3() },
      low: { value: ['desert', 'ocean', 'barren'].includes(env.biome.id) ? 1 : 0 },
    },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float time,low;
      uniform vec3 drift,origin;
      varying float fade;
      void main(){
        vec3 bounds=vec3(48.,23.,48.);
        vec3 p=position+drift*time*(.8+.2*sin(position.x));
        p.x+=.55*sin(time+position.z);
        p=mod(p-origin+.5*bounds,bounds)-.5*bounds;
        float dist=length(p);
        fade=smoothstep(1.5,5.,dist)*(1.-smoothstep(15.,23.,dist));
        fade*=1.-smoothstep(8.,11.5,abs(p.y));
        fade*=mix(1.,1.-smoothstep(1.,4.,abs(p.y)),low);
        vec4 mv=viewMatrix*vec4(p+origin,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((31.+12.*sin(position.y))/max(1.,-mv.z),1.,7.);
      }`,
    fragmentShader: `
      varying float fade;
      uniform vec3 tint;
      void main(){
        float a=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(tint*1.4,.82*fade*a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.name = env.profile.weather;
  points.frustumCulled = false;
  points.renderOrder = 3;
  return { points, update(pos) {
    geo.setDrawRange(0, Math.round(count * Q.fx));
    material.uniforms.origin.value.copy(pos);
  } };
}


// One draw for all plumes. Points rise from the same heightfield as the
// boundaries. The CPU supplies activity from the same phase used for damage.
function makePlumes(env, rng, clock) {
  const pos = [], offsets = [];
  const count = Math.round(Q.fx * 52);
  for (const z of env.zones) for (let i = 0; i < count; i++) {
    const a = rng.range(0, 6.28), d = Math.sqrt(rng.next()) * z.r * 0.9;
    const x = z.x + Math.cos(a) * d, w = z.z + Math.sin(a) * d;
    const h = env.height(x, w);
    pos.push(x, env.biome.water ? Math.max(env.waterY, h) : h, w);
    offsets.push(rng.next());
  }
  const geo = new THREE.BufferGeometry();
  const active = new THREE.BufferAttribute(new Float32Array(offsets.length), 1);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('offsetTime', new THREE.Float32BufferAttribute(offsets, 1));
  geo.setAttribute('pulse', active);
  const sparks = ['crystal', 'volcanic', 'barren'].includes(env.biome.id);
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, transparent: true,
    uniforms: {
      time: clock, tint: { value: new THREE.Color(env.profile.color) },
      width: { value: sparks ? 300 : 1550 },
      lift: { value: env.biome.id === 'volcanic' ? 8 : env.biome.id === 'ice' ? 1.7 : 3.5 },
    },
    vertexShader: `
      attribute float offsetTime,pulse;
      varying float opacity;
      uniform float time,width,lift;
      void main(){
        float t=fract(offsetTime+time*(.16+.06*lift));
        vec3 p=position+vec3(sin(t*4.+offsetTime*9.),t*lift,cos(time+offsetTime));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(width/max(-mv.z,1.),2.,74.);
        opacity=pulse*sin(t*3.14159)*(1.-smoothstep(80.,155.,-mv.z));
      }`,
    fragmentShader: `
      uniform float width;
      uniform vec3 tint;
      varying float opacity;
      void main(){
        float v=1.-smoothstep(0.,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(tint*1.4,opacity*v*(width < 500. ? .93 : .37));
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.renderOrder = 3;
  return { points, update(t) {
    env.zones.forEach((z, i) => {
      const state = zoneState(env.profile, z, t);
      active.array.fill(state.active ? 1 : state.remaining < 1.5 ? 0.35 : 0, i * count, (i + 1) * count);
    });
    active.needsUpdate = true;
  } };
}

export function addAtmosphere(scene, env, rng) {
  const clock = { value: 0 };
  const fields = makeFields(env);
  const weather = makeWeather(env, rng, clock);
  const plumes = makePlumes(env, rng, clock);
  scene.add(makeSky(env, clock), fields.mesh, weather.points, plumes.points);
  fields.update(0);
  return mode => {
    clock.value = mode.time;
    fields.update(mode.time);
    plumes.update(mode.time);
    weather.points.visible = !env.sheltered?.(mode.me.pos);
    weather.update(mode.me.pos);
  };
}
