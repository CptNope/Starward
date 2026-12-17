"""render_views.py: quick textured turnaround of a GLB with no GPU or Blender (numpy z-buffer).
    pip install trimesh pillow numpy
    python render_views.py model.glb views.jpg
Shows front, 3/4, side, back and other side, base colour with simple shading."""
import trimesh, numpy as np, sys
from PIL import Image, ImageDraw
s=trimesh.load(sys.argv[1])
g=s.to_geometry() if hasattr(s,'to_geometry') else s.dump(concatenate=True)
V=g.vertices.copy(); F=g.faces; UV=g.visual.uv
tex=np.asarray(g.visual.material.baseColorTexture.convert('RGB')).astype(np.float32)/255
TH,TW=tex.shape[:2]
fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12
c=(V.max(0)+V.min(0))/2; V-=c; sc=1/np.abs(V).max()
def view(az, W=520):
    a=np.radians(az); R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
    P=V@R.T*sc; N=fn@R.T
    x=(P[:,0]*0.9+1)*W/2; y=(1-P[:,1]*0.9)*W/2; z=P[:,2]
    img=np.ones((W,W,3),np.float32); zb=np.full((W,W),-1e9)
    L=np.array([0.3,0.5,0.8]); L/=np.linalg.norm(L)
    shade=0.55+0.45*np.clip(np.abs(N@L),0,1)
    for fi in range(len(F)):
        i=F[fi]; xs=x[i]; ys=y[i]
        x0,x1=int(max(0,np.floor(xs.min()))),int(min(W-1,np.ceil(xs.max()))); y0,y1=int(max(0,np.floor(ys.min()))),int(min(W-1,np.ceil(ys.max())))
        if x1<x0 or y1<y0: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        d=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2])
        if abs(d)<1e-9: continue
        w0=((ys[1]-ys[2])*(gx-xs[2])+(xs[2]-xs[1])*(gy-ys[2]))/d
        w1=((ys[2]-ys[0])*(gx-xs[2])+(xs[0]-xs[2])*(gy-ys[2]))/d
        w2=1-w0-w1; m=(w0>=-1e-4)&(w1>=-1e-4)&(w2>=-1e-4)
        if not m.any(): continue
        zz=w0*z[i[0]]+w1*z[i[1]]+w2*z[i[2]]
        sub=zb[y0:y1+1,x0:x1+1]; m&=zz>sub
        if not m.any(): continue
        u=w0*UV[i[0],0]+w1*UV[i[1],0]+w2*UV[i[2],0]; v=w0*UV[i[0],1]+w1*UV[i[1],1]+w2*UV[i[2],1]
        tx=np.clip((u%1)*TW,0,TW-1).astype(int); ty=np.clip((1-v%1)*TH,0,TH-1).astype(int)
        col=tex[ty,tx]*shade[fi]
        sub[m]=zz[m]; img[y0:y1+1,x0:x1+1][m]=col[m]
    return Image.fromarray((img*255).astype(np.uint8))
labs=[(0,'front'),(45,'3/4'),(90,'side'),(180,'back'),(270,'other side')]
ims=[view(a) for a,_ in labs]
out=Image.new('RGB',(520*len(ims),560),'white'); d=ImageDraw.Draw(out)
for k,(im,(a,l)) in enumerate(zip(ims,labs)): out.paste(im,(520*k,40)); d.text((520*k+10,12),l,fill='black')
out.save(sys.argv[2],quality=88)
