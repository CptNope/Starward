import * as T from 'three';

// Only local procedural foliage moves. Keep each stem rooted and let the
// same world-space gust travel across neighbouring instances.
export function windField(profile) {
  const wind=new T.Vector2(profile.wind[0],profile.wind[2]).normalize();
  const windTime={value:0},strength={value:0},depths=[];
  function bend(mesh,height,reach) {
    const material=mesh.material.clone();
    material.userData.shared=false;
    mesh.material=material;
    function patch(m) {
      m.customProgramCacheKey=()=>'foliage-wind';
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{
          windTime,strength,wind:{value:wind},bend:{value:new T.Vector2(height,reach)}
        });
        shader.vertexShader='uniform vec2 wind,bend; uniform float windTime,strength;\n'+shader.vertexShader
          .replace('#include <begin_vertex>',`#include <begin_vertex>
            vec2 rootXZ=instanceMatrix[3].xz;
            float tip=smoothstep(0.,bend.x,position.y);
            float phase=dot(rootXZ,wind)*.35-windTime*2.6;
            float flutter=sin(phase*2.4+position.x*1.7+rootXZ.y);
            float lean=(.48+.39*sin(phase)+.13*flutter)*strength*bend.y*tip;
            vec2 move=wind*lean+vec2(-wind.y,wind.x)*(.19*lean*flutter);
            transformed+=vec3(move.x,-.18*abs(lean),move.y)*mat3(instanceMatrix)
              /max(.04,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
          `);
      };
    }
    patch(material);
    if (!mesh.userData.groundCover) {
      const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
      patch(depth);
      mesh.customDepthMaterial=depth;
      depths.push(depth);
    }
  }
  return {
    bend,windTime,strength,wind,
    update(t,gust) {windTime.value=t;strength.value=.27+.92*gust;},
    dispose(){for (const m of depths) m.dispose();}
  };
}
