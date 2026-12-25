# magenta backdrop -> see-through tree line, seamless when mirrored
import cv2,numpy as np,os
p=cv2.imread('ref/plates/trees.png').astype(np.float32); c=p.shape[0]//40; p=p[:-c,c:-c]; h,w=p.shape[:2]
b,g,r=p[...,0],p[...,1],p[...,2]; mag=np.clip((np.minimum(r,b)-g)/255.,0,1); a=1-np.clip((mag-.10)/.35,0,1)
sp=np.clip(np.minimum(r,b)-g,0,None); b-=sp; r-=sp # take the magenta spill out of the leaf edges
rgb=np.dstack([b,g,r]); k=(a>.6).astype(np.float32); f=rgb*k[...,None]; # bleed leaf colour outwards so edges have no halo
bl=cv2.GaussianBlur(f,(0,0),6)/np.maximum(cv2.GaussianBlur(k,(0,0),6),1e-3)[...,None]; rgb=np.where(k[...,None]>0,rgb,bl)
top=max(0,int(np.where(a.max(1)>.5)[0][0])-3); out=np.dstack([rgb,a*255])[top:]; out=cv2.resize(out,(1024,int(1024*out.shape[0]/w)),interpolation=cv2.INTER_CUBIC)
out=cv2.resize(out,(1024,512),interpolation=cv2.INTER_AREA); cv2.imwrite('src/gen/trees.webp',np.clip(out,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82]); print('aspect',round(w/(h-top),2),os.path.getsize('src/gen/trees.webp')//1024,'KB')
