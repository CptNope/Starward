import { Matrix4, Quaternion, Euler, Vector3 } from 'three';

// Render and collision must consume exactly the same tilt, yaw and scale.
// Keep the matrix math available even in the headless terrain audit.
export function propTransform() {
  const m=new Matrix4(),q=new Quaternion(),e=new Euler(),p=new Vector3(),s=new Vector3();
  return (x,y,z,pitch,yaw,width,height)=>
    m.compose(p.set(x,y,z),q.setFromEuler(e.set(pitch,yaw,0)),s.set(width,height,width));
}

// Project the solid rock onto a small height field once at placement time.
// Sampling the actual triangles preserves broken ridges and sloped tops.
// Outcrops have no walkable overhangs. The arch uses two separate piers.
const N=40;
export function rockCover(geometry,matrix) {
  const v=geometry.attributes.position.clone().applyMatrix4(matrix).array;
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity,top=-Infinity;
  for(let i=0;i<v.length;i+=3) {
    minX=Math.min(minX,v[i]); maxX=Math.max(maxX,v[i]);
    minZ=Math.min(minZ,v[i+2]); maxZ=Math.max(maxZ,v[i+2]);
    top=Math.max(top,v[i+1]);
  }
  const sx=N/(maxX-minX),sz=N/(maxZ-minZ);
  const heights=new Float32Array(N*N).fill(-Infinity);
  for(let i=0;i<v.length;i+=3) {
    v[i]=(v[i]-minX)*sx-.5;
    v[i+2]=(v[i+2]-minZ)*sz-.5;
  }
  // outcrop() emits independent triangles without an index buffer.
  for(let i=0;i<v.length;i+=9) {
    const ax=v[i],az=v[i+2],bx=v[i+3],bz=v[i+5],cx=v[i+6],cz=v[i+8];
    const dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az,det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-7) continue;
    const x0=Math.ceil(Math.min(ax,bx,cx)),x1=Math.floor(Math.max(ax,bx,cx));
    const z0=Math.ceil(Math.min(az,bz,cz)),z1=Math.floor(Math.max(az,bz,cz));
    for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++) {
      const u=((x-ax)*ez-(z-az)*ex)/det,w=((z-az)*dx-(x-ax)*dz)/det;
      if(u<0 || w<0 || u+w>1) continue;
      const j=z*N+x;
      heights[j]=Math.max(heights[j],(1-u-w)*v[i+1]+u*v[i+4]+w*v[i+7]);
    }
  }
  return {minX,maxX,minZ,maxZ,top,contains(p) {
    if (p.x<minX || p.z<minZ || p.x>=maxX || p.z>=maxZ) return false;
    return p.y<=heights[Math.floor((p.z-minZ)*sz)*N+Math.floor((p.x-minX)*sx)];
  }};
}

export function columnCover(x,z,r,top) {
  return {minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,top,
    contains:p=>(p.x-x)**2+(p.z-z)**2<=r*r};
}

// Trunks and the central prism are solid. Moving leaves, caps and loose
// foliage must never turn into invisible walls.
export function stemCover(kind,biome,matrix) {
  const prism=kind==='crystal'||kind==='spike';
  const palm=kind==='tree' && biome==='ocean';
  const h=prism?5.8:kind==='tree'?(palm?5.3:6):kind==='shroom'?2.8:3.5;
  const radius=prism ? .65:kind==='tree'?(palm ? .35:.51):.32;
  const inv=matrix.clone().invert(),local=new Vector3();
  const start=new Vector3().applyMatrix4(matrix),end=new Vector3(0,h,0).applyMatrix4(matrix);
  return {minX:Math.min(start.x,end.x)-2,maxX:Math.max(start.x,end.x)+2,
    minZ:Math.min(start.z,end.z)-2,maxZ:Math.max(start.z,end.z)+2,top:end.y,
    contains(p) {
      local.copy(p).applyMatrix4(inv);
      const t=Math.max(0,local.y/h);
      const r=prism?radius*Math.min(1,(1-t)/.25):radius;
      return t<1 && (local.x-(palm ? .53*t*t:0))**2+local.z**2<=r*r;
    }};
}

export function coverGrid() {
  const grid=new Map();
  const cell=x=>Math.floor(x/20);
  return {
    add(shape) {
      for(let i=cell(shape.minX);i<=cell(shape.maxX);i++)
        for(let j=cell(shape.minZ);j<=cell(shape.maxZ);j++) {
          const k=i+','+j;
          if (!grid.has(k)) grid.set(k,[]);
          grid.get(k).push(shape);
        }
    },
    blocks(p) {
      const list=grid.get(cell(p.x)+','+cell(p.z));
      if (list) for(const shape of list) if(p.y<=shape.top && shape.contains(p)) return true;
      return false;
    }
  };
}
