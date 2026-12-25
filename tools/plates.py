# photo -> web plate: paints out what stays live (the flame), measures the colour step from 3D to photo, writes webp + grade
import cv2, numpy as np, json, os
C=json.load(open('ref/guide/cams.json')); order=['home','E','N','S','W','lounge','vE','vN','vS','vW','seat']; W,H=1536,1024; os.makedirs('src/gen/plates',exist_ok=True)
def proj(n,P):
    c=C[n]; p=np.array(c['p']); f=np.array(c['t'])-p; f/=np.linalg.norm(f); r=np.cross(f,[0,1,0]); r/=np.linalg.norm(r); u=np.cross(r,f); d=np.array(P)-p; z=d@f; T=np.tan(np.radians(c['f']/2)); return ((d@r)/(z*T*1.5)*.5+.5)*W, (.5-(d@u)/(z*T)*.5)*H
feat=lambda c:np.stack([np.ones(len(c)),c[:,0],c[:,1],c[:,2],c[:,0]**2,c[:,1]**2,c[:,2]**2,c[:,0]*c[:,1],c[:,1]*c[:,2],c[:,0]*c[:,2]],1)
def run(sfx,gdir,gout):
  out={}; size=0
  for n in order:
    src=f'ref/plates/{n}{sfx}-reg.png'
    if not os.path.exists(src): print(n,sfx,'missing'); out[n]=np.vstack([[0]*3,np.eye(3),np.zeros((6,3))]).tolist(); continue
    p=cv2.imread(src)
    if n=='W': p[617:641]=np.vstack([p[641:653],p[641:653][::-1]]) # the photo's own boards stuck out under the live ones: track surface instead
    g=cv2.imread(f'{gdir}/{n}.jpg')
    if n in('E','home'):
        x,y=proj(n,(76,20.6,0)); x2,y2=proj(n,(76,27.5,0)); h=y-y2; m=np.zeros((H,W),np.uint8); m[int(y-h*1.25):int(y+(2 if n=='E' else 0)),int(x-h*.62):int(x+h*.62)]=255
        yy,xx=np.where(m>0); y0,y1,x0,x1=yy.min(),yy.max()+1,xx.min(),xx.max()+1; t=np.linspace(0,1,x1-x0)[None,:,None]
        L=cv2.blur(p,(1,5))[y0:y1,x0-8:x0].mean(1,keepdims=True); R=cv2.blur(p,(1,5))[y0:y1,x1:x1+8].mean(1,keepdims=True); fill=L*(1-t)+R*t; p[y0:y1,x0:x1]=np.clip(fill+np.random.default_rng(3).normal(0,1.2,fill.shape[:2]+(1,)),0,255) if n=='E' else p[y0:y1,x0:x1]
    if n=='lounge': pass
    a=cv2.GaussianBlur(g,(0,0),5)[::6,::6,::-1].reshape(-1,3)/255.; b=cv2.GaussianBlur(p,(0,0),5)[::6,::6,::-1].reshape(-1,3)/255.
    w=np.ones(len(a)); q=np.round(a*7).astype(int); key=q@[64,8,1]; cnt=np.bincount(key,minlength=600); w=1/np.sqrt(cnt[key])  # rare colours count too
    yy=np.repeat(np.linspace(0,1,g[::6].shape[0]),g[:,::6].shape[1]); gr=(yy>.44)&(yy<.84)&(n[0]=='v'); w[gr]*=8 if n[0]=='v' else 1  # seat views show live grass and track right next to the photo: those must match best
    anc=np.array([[1,1,1],[.88,.89,.93],[.7,.71,.75],[0,0,0],[1,.5,.05],[.8,.35,.02],[.28,.30,.36],[.45,.47,.54],[.15,.16,.20]]); tgt=np.array([[1,1,1],[.93,.93,.94],[.74,.74,.76],[.01,.01,.01],[1,.5,.05],[.82,.36,.03],[.33,.34,.38],[.52,.53,.58],[.17,.18,.21]])
    sw=np.sqrt(w); k1=np.sqrt(w.sum()*.012); k2=np.sqrt(w.sum()*.0006); A=np.vstack([feat(a)*sw[:,None],feat(anc)*k1,np.eye(10)*k2]); I=np.zeros((10,3)); I[1:4]=np.eye(3); B=np.vstack([b*sw[:,None],tgt*k1,I*k2])
    for _ in range(6):
        X=np.linalg.lstsq(A,B,rcond=None)[0]; r=np.linalg.norm(feat(a)@X-b,axis=1); rw=sw*np.minimum(1,.08/np.maximum(r,1e-4)); A[:len(a)]=feat(a)*rw[:,None]; B[:len(a)]=b*rw[:,None]
    e0=np.abs(a-b).mean(); e1=np.abs(np.clip(feat(a)@X,0,1)-b).mean(); out[n]=np.round(X,4).tolist()
    # a touch of local contrast, no halos
    s=cv2.addWeighted(p,1.25,cv2.GaussianBlur(p,(0,0),1.1),-.25,0); f=f'src/gen/plates/{n}{sfx}.webp'; cv2.imwrite(f,s,[cv2.IMWRITE_WEBP_QUALITY,84]); size+=os.path.getsize(f)
    gb=(np.clip(feat(a)@X,0,1)-b)[gr].mean(0).round(3) if gr.any() else ''; print(f'{n:7s} ground off by {gb} colour gap 3D to photo {e0:.3f} -> {e1:.3f}  {os.path.getsize(f)//1024} KB'); cv2.imwrite(f'shots/grade-{n}{sfx}.jpg',np.hstack([cv2.resize(v,(620,413)) for v in (g,(np.clip(feat(g[...,::-1].reshape(-1,3)/255.)@X,0,1)*255).reshape(H,W,3)[...,::-1].astype(np.uint8),s)]))
  json.dump(out,open(gout,'w')); print('total',size//1024,'KB')
run('','ref/guide-d','src/gen/grade.json')
if os.path.exists('ref/guide-n/home.jpg'): run('-n','ref/guide-n','src/gen/grade-n.json')
# the sky: made seamless left to right, and its colours by height taken from the stadium photos
sk=next((f for f in ('ref/plates/sky.png',) if os.path.exists(f)),None)
if sk:
    s=cv2.resize(cv2.imread(sk),(1536,1024),interpolation=cv2.INTER_LANCZOS4).astype(np.float32); s=s[6:-6,6:-6]; h,w=s.shape[:2]; o=260; t=np.linspace(0,1,o)[None,:,None]; t=t*t*(3-2*t)
    s=np.concatenate([s[:,w-o:]*(1-t)+s[:,:o]*t,s[:,o:w-o]],1); w=s.shape[1]
    # target colour by elevation from clear-sky pixels of the four stand photos
    el=[];co=[]
    for n in 'ENSW':
        c=C[n]; p=cv2.imread(f'ref/plates/{n}-reg.png').astype(np.float32); pitch=np.arctan2(c['t'][1]-c['p'][1],np.hypot(c['t'][0]-c['p'][0],c['t'][2]-c['p'][2])); T=np.tan(np.radians(c['f']/2))
        for y in range(16,360,8):
            e=np.degrees(pitch+np.arctan((.5-y/H)*2*T)); row=p[y-4:y+4,60:-60].reshape(-1,3); b,g,r=row.T; k=(b>r+12)&(b>150)
            if e>2.5 and k.mean()>.3: q=row[k]; sat=q[:,0]-q[:,2]; el.append(e); co.append(q[sat>=np.percentile(sat,50)].mean(0))
    el=np.array(el); co=np.array(co); fit=[np.polyfit(el,co[:,i],2) for i in range(3)]; print('sky heights',el.min().round(1),el.max().round(1)); e_=np.degrees(np.power(1-(np.arange(h)+.5)/h,1/.8)*1.0821)
    top=float(el.max()); base=np.percentile(s,35,axis=1); base=cv2.GaussianBlur(base[:,None,:].astype(np.float32),(1,0*2+1),0)[:,0]; base=np.stack([np.convolve(np.pad(base[:,i],40,'edge'),np.ones(81)/81,'valid') for i in range(3)],1)
    tg=np.stack([np.polyval(fit[i],np.clip(e_,3,top)) for i in range(3)],1); hi=np.clip((e_-top)/45,0,1)[:,None]; tg=tg*(1-hi)+np.array([150,92,38.])*hi*1.0+0*tg
    cl=np.clip((s-base[:,None])/np.maximum(255-base[:,None],30),0,1).max(2,keepdims=True); det=s-base[:,None]
    out=tg[:,None]*(1+np.clip(det.mean(2,keepdims=True),-30,0)/255)+(np.array([250,248,246.])-tg[:,None])*np.clip(np.maximum(det[...,2:3],0)/np.maximum(238-base[:,None,2:3],60),0,1)*.95
    cv2.imwrite('src/gen/sky.webp',np.clip(cv2.resize(out,(1536,768),interpolation=cv2.INTER_AREA),0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84]); print('sky',os.path.getsize('src/gen/sky.webp')//1024,'KB')
