import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Q } from './quality.js';

const assets = new Map();
function loadPart(id) {
  if (!assets.has(id)) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const task = loader.loadAsync('models/kit-' + id + '.glb').then(({ scene }) => {
      scene.updateMatrixWorld(true);
      const mesh = scene.getObjectByProperty('isMesh', true);
      const bounds = new THREE.Box3().setFromObject(mesh);
      const size = bounds.getSize(new THREE.Vector3()), c = bounds.getCenter(new THREE.Vector3());
      // Preserve meshopt's decoding transform, align the feet to zero and front to +Z.
      const fit = new THREE.Matrix4().makeRotationY(Math.PI)
        .scale(new THREE.Vector3(1 / size.x, 1 / size.y, 1 / size.z))
        .multiply(new THREE.Matrix4().makeTranslation(-c.x, -bounds.min.y, -c.z))
        .multiply(mesh.matrixWorld);
      mesh.geometry.userData.shared = mesh.material.userData.shared = true;
      mesh.material.metalness = id === 'seam' ? 0.12 : 0.28;
      mesh.material.roughness = 0.66;
      // The TRELLIS shell has a teal visor mask in the albedo. A restrained
      // view-dependent highlight keeps it readable even in unlit cabins.
      if (id==='helmet') mesh.material.onBeforeCompile=shader=>{
        shader.uniforms.visorFit={value:fit};
        shader.vertexShader='uniform mat4 visorFit; varying vec3 domeNormal;\n'+
          shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vec3 shell=(visorFit*vec4(position,1.)).xyz;
            vec3 dome=(shell-vec3(0.,.54,.04))*vec3(1.36,1.95,1.);
            domeNormal=normalMatrix*mat3(instanceMatrix)*dome;
          `);
        shader.fragmentShader='varying vec3 domeNormal;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          float glass=smoothstep(0.001,0.005,diffuseColor.g-diffuseColor.r*1.42);
          vec3 dome=normalize(domeNormal);
          vec3 ray=reflect(-normalize(vViewPosition),dome);
          float rim=pow(1.0-clamp(dot(dome,normalize(vViewPosition)),0.0,1.0),2.0);
          float sky=smoothstep(-.02,.84,dome.y);
          float strip=1.0-smoothstep(.014,.044,abs(dome.y+.10*dome.x*dome.x-.41));
          vec3 blue=vec3(.006,.021,.054)+vec3(.041,.117,.26)*(sky+rim+.22*max(0.,ray.x));
          totalEmissiveRadiance+=glass*(blue+vec3(.13,.26,.34)*strip);
          roughnessFactor=mix(roughnessFactor,.25,glass);
        `);
      };
      return { mesh, fit };
    }).catch(() => { assets.delete(id); return null; });
    assets.set(id, task);
  }
  return assets.get(id);
}

export function placement(x, y, z, w, h, d, yaw = 0) {
  return new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
}

// Keep the fallback visible until decoding finishes. Never attach late models
// to a disposed deck, a depleted vein or a Low quality scene.
export function fitKit(parent, id, placements, fallback) {
  if (Q.lambert || typeof window === 'undefined' || !placements.length) return;
  loadPart(id).then(asset => {
    if (!asset || Q.lambert || !parent.parent || parent.userData.retired) return;
    const detailed = new THREE.InstancedMesh(asset.mesh.geometry, asset.mesh.material, placements.length);
    detailed.name = 'kit-' + id;
    placements.forEach((m, i) => detailed.setMatrixAt(i, m.clone().multiply(asset.fit)));
    fallback.visible = false;
    parent.add(detailed);
  });
}
