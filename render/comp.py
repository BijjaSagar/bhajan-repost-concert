"""Composite one shot of the montage: plate light layers + live LED art + camera move + beams, smoke, sparks, fireworks."""
import cv2,numpy as np,json,sys,math,OpenEXR,pyoidn,os,subprocess
cv2.setNumThreads(1)
FPS=24; BEAT=60/BPM if (BPM:=170.0) else 0
D='/home/claude/bl/'
def rd(f):
    x=OpenEXR.File(f,separate_channels=True); return {k.replace('ViewLayer.',''):v.pixels for p in x.parts for k,v in p.channels.items()}
def den(a):
    f=a.astype('float32').copy(order='C')
    return pyoidn.denoise(f,hdr=True) if hasattr(pyoidn.denoise,'__call__') else f
GR=('ba','bb','fl','ho','wk','led','sp','fw')
class Shot:
    def __init__(s,n):
        c=json.load(open(f'{D}p/{n}c.json')); s.n=n; s.W,s.H=c['w'],c['h']; s.R=np.array(c['R']); s.t=np.array(c['t']); s.f=c['f']*s.W
        cache=f'{D}p/{n}.npz'
        if os.path.exists(cache): z=np.load(cache); s.L={g:z[g].astype('float32') for g in GR}
        else:
            ch=rd(f'{D}p/{n}.exr'); s.L={}
            for g in GR:
                a=np.dstack([np.asarray(ch[f'Combined_{g}.{k}'],'float32') for k in 'RGB']); a=np.minimum(a,60); s.L[g]=cv2.resize(den(a)[...,::-1],(s.W,s.H),interpolation=cv2.INTER_CUBIC).clip(0)
            np.savez(cache,**{g:v.astype('float16') for g,v in s.L.items()})
        m=rd(f'{D}p/{n}m.exr'); r,g,b=[np.asarray(m[f'Combined.{k}'],'float32').clip(0,1) for k in 'RGB']; rib=np.minimum(r,g); s.M=dict(led=r-rib,ul=g-rib,ur=b,rib=rib)
        z=np.asarray(m['Depth.Z'],'float32'); z=np.minimum(z,60); s.z=z; k=np.ones((5,5),'uint8'); s.iz=cv2.resize(cv2.GaussianBlur(cv2.resize(cv2.dilate(1/z,k),(s.W//4,s.H//4),interpolation=cv2.INTER_AREA),(0,0),7 if n in '18' else 3.5),(s.W,s.H))
        s.X,s.Y=np.meshgrid(np.arange(s.W,dtype='float32'),np.arange(s.H,dtype='float32'))
        def c4(cx,cy,cz,w,h,rz=0): return [(cx+u*w/2*math.cos(rz),cy+u*w/2*math.sin(rz),cz+v*h/2) for u,v in((-1,1),(1,1),(1,-1),(-1,-1))]
        s.Q=dict(led=c4(0,10.55,6.0,12.19,6.1),ul=c4(-8.35,10.1,6.0,3.05,6.1,.18),ur=c4(8.35,10.1,6.0,3.05,6.1,-.18),rib=c4(0,.085,.8,17.6,.88)); s.off=np.zeros(3)
    def pj(s,P,off=None):
        q=(np.atleast_2d(P)-s.t-(s.off if off is None else off))@s.R; z=-q[:,2]; z=np.where(z<.05,np.nan,z); return np.stack([s.W/2+q[:,0]/z*s.f,s.H/2-q[:,1]/z*s.f,z],1)
ART={k:cv2.imread(f'{D}a_{k}.png').astype('float32')/255 for k in('logo','main','pow','yash','sar','rib','py','ps','p1','plain')}
ART={k:v**2.2 for k,v in ART.items()}
def led_art(kind,t):
    # each slide wipes in with a bright edge, like a real LED playout
    k,pk,u=kind(t)
    a=ART[k]
    if u<1 and pk:
        w=a.shape[1]; e=int(w*(1-(1-u)**3)); o=ART[pk].copy(); o[:,:e]=a[:,:e]; o[:,max(0,e-14):e]=1.5; a=o
    return a
def quadwarp(s,img,key):
    p=s.pj(np.array(s.Q[key]),np.zeros(3)); h,w=img.shape[:2]
    if np.isnan(p).any(): return None
    k=max(1,w/max(8,np.linalg.norm(p[1,:2]-p[0,:2])))
    if k>1.3: img=cv2.resize(img,(max(2,int(w/k)),max(2,int(h/k))),interpolation=cv2.INTER_AREA); h,w=img.shape[:2]
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),p[:,:2].astype('float32')); return cv2.warpPerspective(img,M,(s.W,s.H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
rs=np.random.RandomState(5); NT=[cv2.GaussianBlur(sum(cv2.resize(rs.rand(4*2**k,8*2**k).astype('float32'),(1024,512),interpolation=cv2.INTER_CUBIC)*.55**k for k in range(7)),(0,0),1) for _ in range(3)]
NT=[(n-n.min())/(n.max()-n.min()) for n in NT]
def smoke(s,t,sc):
    h,w=s.H//4,s.W//4; X,Y=s.X[:h,:w]*4/s.W,s.Y[:h,:w]*4/s.W
    def n(i,sx,sy,vx,vy): return cv2.remap(NT[i],((X*sx+vx*t)%1*1023).astype('float32'),((Y*sy+vy*t)%1*511).astype('float32'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
    tri=lambda i,*a:n(i,*a)
    a=tri(0,.8,1.5,.012,.010)+.25*tri(1,1.9,3.3,-.02,.03); return np.clip((a-.55)*2.1,0,1)
def tone(x):
    x=x*1.0; g=x@np.array([.0722,.7152,.2126],'float32'); x=g[...,None]+(x-g[...,None])*1.12; x=np.maximum(x,0)
    a=x*(2.51*x*.62+.03)/(x*(2.43*x*.62+.59)+.14); return np.clip(a,0,1)
_l=np.arange(4097)/4096.; GL=(np.clip(1.055*_l**(1/2.4)-.055,0,1)*255).astype('uint8')
COL=dict(gold=(.35,.72,1.),cyan=(1.,.72,.12),vio=(1.,.22,.62),org=(.08,.36,1.),wht=(.85,.95,1.))
class Fire:
    """Aerial shells and stage fountains, simulated analytically and drawn as motion streaks."""
    def __init__(f,shells,founts,seed): f.sh=shells; f.fo=founts; f.seed=seed
    def draw(f,s,t,lay,lay2):
        lum=0; col=np.zeros(3)
        r=np.random.RandomState(f.seed)
        for (t0,x,y,h,R,c,n) in f.sh:
            seed=r.randint(1<<30); q=np.random.RandomState(seed); a=t-t0; rise=.62
            if -rise<a<0:
                u=1+a/rise; e=lambda u:h*(1-(1-u)**2)
                pts=np.array([[x+math.sin(k*.5+x)*.12,y,3+e(max(0,u-k*.035))-3*0] for k in range(9)]); p=s.pj(pts)
                for k in range(8): cv2.line(lay,tuple((p[k,:2]*16).astype(int)),tuple((p[k+1,:2]*16).astype(int)),tuple(float(v*(1-k/8)*.8) for v in(.5,.8,1.)),2,cv2.LINE_AA,4)
            if 0<=a<3.0:
                d=q.normal(size=(n,3)); d/=np.linalg.norm(d,axis=1)[:,None]; sp=R*(.82+.18*q.rand(n))[:,None]; D_=2.1; o=np.array([x,y,h])
                P=lambda a:o+d*sp*(1-np.exp(-D_*np.maximum(a,0)))*1.0-np.array([0,0,1])*(1.15*np.maximum(a,0)**2)[...,None]*1.0 if np.ndim(a) else o+d*sp*(1-math.exp(-D_*max(a,0)))-np.array([0,0,1.15*max(a,0)**2])
                fade=np.clip(1.15-a/(1.5+1.2*q.rand(n)),0,1)**1.4; tw=np.where(a>1.0,.45+.55*(np.sin(a*38+q.rand(n)*9)>0),1); I=fade*tw
                base=np.array(COL[c]); hot=max(0,1-a*3.2); cc=base*(1-hot)+np.array([.8,.95,1.])*hot
                prev=s.pj(P(a)); 
                for k in range(1,9):
                    cur=s.pj(P(a-.04*k)); m=I*(1-k/9)**1.6
                    for i in np.where(m>.03)[0]:
                        if np.isnan(prev[i]).any() or np.isnan(cur[i]).any(): continue
                        cv2.line(lay,(int(prev[i,0]*16),int(prev[i,1]*16)),(int(cur[i,0]*16),int(cur[i,1]*16)),tuple(float(v) for v in cc*m[i]*3.4),2 if (k<3 and a<.7) else 1,cv2.LINE_AA,4)
                    prev=cur
                w=math.exp(-a*2.4)*R/9; lum+=w; col+=base*w
                pc=s.pj([[x,y,h-1.1*a*a*.4]])[0]; rad=int(s.f/pc[2]*R*(.45+.35*min(a,1.5)));
                cv2.circle(lay2,(int(pc[0]/4),int(pc[1]/4)),max(1,rad//4),tuple(float(v) for v in base*(math.exp(-a*2.2)*.75+.11*max(0,1-a/3))),-1)
        fl=0
        for (t0,t1,x,h) in f.fo:
            seed=r.randint(1<<30)
            if t<t0 or t>t1+1.3: continue
            q=np.random.RandomState(seed); n=int(1500*(t1-t0+.01)/1.4); b=t0+q.rand(n)*(t1-t0); a=t-b; ok=(a>0); hh=h*min(1,(t-t0)/.18+.25)
            v=np.sqrt(2*9.8*hh)*(.55+.45*q.rand(n)); ax,ay=q.normal(size=n)*.055,q.normal(size=n)*.055; life=(.55+.75*q.rand(n))*v/9.8; ok&=(a<life)
            def P(a): a=np.maximum(a,0); return np.stack([x+v*ax*a*1.5,.75+v*ay*a,1.75+v*a-4.9*a*a],1)
            A=s.pj(P(a)); B_=s.pj(P(a-.05)); I=np.clip(1.25*(1-a/life),0,1)**.7
            for i in np.where(ok)[0]:
                if A[i,2]!=A[i,2] or B_[i,2]!=B_[i,2]: continue
                k=float(I[i]); cv2.line(lay,(int(A[i,0]*16),int(A[i,1]*16)),(int(B_[i,0]*16),int(B_[i,1]*16)),(.42*k*k*2.2,.80*k*2.0,1.0*k*2.4),1 if s.f/A[i,2]<150 else 2,cv2.LINE_AA,4)
            if t<t1: fl+=.25*(.85+.15*math.sin(t*51+x))
        return lum,col,fl
LAMP=[((-9.9+19.8*i/11,.6,9.25),('cyan','vio')[i%2],i) for i in range(12)]+[((-10+20*i/9,7.6,9.25),('vio','cyan')[i%2],i+3) for i in range(10)]
def beams(s,t,amt,pat,occ):
    h,w=s.H//2,s.W//2; L=np.zeros((h,w,3),'float32')
    for (p,c,i) in LAMP:
        if pat=='fan': tx=p[0]*(1.0+.9*math.sin(t*1.1))+0; ty=-2-6*math.sin(t*.7+i*.15); tz=0
        elif pat=='cross': tx=-p[0]*.6+7*math.sin(t*1.3+i*.5); ty=3-5*math.cos(t*.9+i*.4); tz=1.5
        else: tx=p[0]*.4+6*math.sin(t*1.6+i*.65); ty=-9+3*math.cos(t+i); tz=3+3*math.sin(t*.8+i)
        P0=np.array(p); d=np.array([tx,ty,tz])-P0; d/=np.linalg.norm(d); N=11; pts=P0+d*np.linspace(.15,12.5,N)[:,None]; q=s.pj(pts)
        if np.isnan(q).any(): 
            k=np.isnan(q).any(1); N=int(np.argmax(k)); 
            if N<3: continue
            q=q[:N]
        rad=(.06+np.linspace(.15,12.5,11)[:N]*.042)*s.f/q[:,2]/2; xy=q[:,:2]/2; e=xy[-1]-xy[0]; nrm=np.array([-e[1],e[0]])/(np.linalg.norm(e)+1e-3)
        for k in range(N-1):
            I=amt*(1-k/(N-1))**1.5*.30; 
            for rr,ii in((1,.45),(.55,.55)):
                poly=np.array([xy[k]+nrm*rad[k]*rr,xy[k+1]+nrm*rad[k+1]*rr,xy[k+1]-nrm*rad[k+1]*rr,xy[k]-nrm*rad[k]*rr]); x0,y0=np.floor(poly.min(0)).astype(int)-1; x1,y1=np.ceil(poly.max(0)).astype(int)+2; x0,y0=max(0,x0),max(0,y0); x1,y1=min(w,x1),min(h,y1)
                if x1<=x0 or y1<=y0: continue
                m=np.zeros((y1-y0,x1-x0),'uint8'); cv2.fillConvexPoly(m,((poly-[x0,y0])*16).astype('int32'),255,cv2.LINE_AA,4); L[y0:y1,x0:x1]+=(m.astype('float32')*(I*ii/255))[...,None]*np.array(COL[c],'float32')
        if d[1]<-.3: r=s.f/q[0,2]/2*.12; cv2.circle(L,(int(xy[0,0]*16),int(xy[0,1]*16)),max(16,int(r*16)),tuple(float(3.2*amt*(v*.6+.4)) for v in COL[c]),-1,cv2.LINE_AA,4)
    L=cv2.GaussianBlur(L,(0,0),w*.0022); n=smoke(s,t,1); L*=(.55+.75*cv2.resize(n,(w,h)))[...,None]; return cv2.resize(L,(s.W,s.H))
def render(n,dur,cfg,out=None,frames=None,mode='dm'):
    s=Shot(n); W,H=s.W,s.H; deck=s.pj([[0,.6,1.55]])[0][1]; N=round(dur*FPS); fire=Fire(cfg.get('shells',[]),cfg.get('founts',[]),int(n)*7+1)
    pipes=[]
    if out:
        for nm,(w,h) in(('d',(1280,720)),('m',(720,1080))):
            if nm not in mode: pipes.append(None); continue
            pipes.append(subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','12','-preset','veryfast','-pix_fmt','yuv420p',f'{out}_{nm}.mp4'],stdin=subprocess.PIPE))
    aper=np.maximum(0,1-np.abs((s.Y-deck)/(H*.11)))**1.2 if n not in('3',) else np.zeros((H,W),'float32')
    yy,xx=np.mgrid[-1:1:720j,-1:1:1280j]
    for f in (range(N) if frames is None else frames):
        t=f/FPS; u=t/dur; bt=(t/BEAT)%1; bi=int(t/BEAT); pulse=math.exp(-bt*3.2); half=math.exp(-((t/BEAT/2)%1)*3); c=cfg['cam'](u); s.off=(s.R@np.array(c[0]))
        lay=np.zeros((H,W,3),'float32'); lay2=np.zeros((H//4,W//4,3),'float32'); lum,fcol,fl=fire.draw(s,t,lay,lay2)
        g=cfg.get('w',{}); wt=dict(ba=.28+.75*(pulse if bi%2==0 else .15),bb=.28+.75*(pulse if bi%2 else .15),fl=.45+.65*half,ho=.55+.2*half,wk=.55+.2*half,led=.62,sp=1.7*fl,fw=.75*lum)
        img=np.zeros((H,W,3),'float32')
        for k in GR:
            q=wt[k]*g.get(k,1)
            if q>.004:
                if k=='fw' and lum>0: cv2.accumulate(s.L[k]*(fcol/max(1e-6,fcol.max())*q).astype('float32'),img)
                elif k=='led':
                    m=1-np.clip(s.M['led']+s.M['ul']+s.M['ur']+s.M['rib'],0,1); img+=s.L[k]*(m*q)[...,None]
                else: img=cv2.scaleAdd(s.L[k],q,img)
        # screens: haze in front is already in the light layers; the art sits behind it, clean and bright
        E=cfg.get('E',1.0)
        for key,a,e in(('led',led_art(cfg['led'],t),1.02),('ul',ART['plain'] if cfg.get('solo') else ART['yash'],.45 if cfg.get('solo') else .86),('ur',ART['plain'] if cfg.get('solo') else ART['sar'],.45 if cfg.get('solo') else .86),('rib',ART['rib'],.74)):
            M=s.M[key]
            if M.max()<.02: continue
            q=quadwarp(s,a,key)
            if q is not None: img=img*(1-M*.62)[...,None]+q*(M*e*E*(1+.05*half))[...,None]
        # camera: parallax from real depth
        ox,oy,oz=c[0]
        if abs(ox)+abs(oy)+abs(oz)>1e-4:
            iz=s.iz; mx,my=s.X,s.Y
            for _ in range(3):
                d=cv2.remap(iz,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); k=1-(-oz)*0*d; zf=1+oz*d
                mx=(W/2+(s.X-W/2)*zf+ox*s.f*d).astype('float32'); my=(H/2+(s.Y-H/2)*zf-oy*s.f*d).astype('float32')
            img=cv2.remap(img,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0)
        img+=beams(s,t+int(n)*3,cfg.get('beam',1)*(.72+.38*pulse),cfg.get('pat','fan'),None)
        # low smoke rolling over the deck, lit by the lights around it
        sm=smoke(s,t+int(n)*9,1); lit=cv2.GaussianBlur(cv2.resize(img,(W//8,H//8),interpolation=cv2.INTER_AREA),(0,0),W/8*.03); lit=cv2.resize(lit,(W,H)); al=cv2.resize(sm,(W,H))*(aper*cfg.get('smoke',.62)+cfg.get('haze',.10)); img=img*(1-al*.6)[...,None]+lit*(al*1.25)[...,None]
        fx=cv2.GaussianBlur(lay2,(0,0),W/4*.02)*cv2.resize(.35+1.3*sm,(W//4,H//4))[...,None]; img+=cv2.resize(fx,(W,H))*.42; img+=lay*1.25
        hi=cv2.resize(np.clip(img-.85,0,5),(W//4,H//4),interpolation=cv2.INTER_AREA); b=cv2.GaussianBlur(hi,(0,0),W/4*.006)*.38+cv2.GaussianBlur(hi,(0,0),W/4*.03)*.16; img+=cv2.resize(b,(W,H))
        o=GL[(tone(img*cfg.get('exp',1.0))*4096).astype('uint16')]
        for j,(w,h) in enumerate(((1280,720),(720,1080))):
            if 'dm'[j] not in mode: continue
            cx,cy,zz=c[1+j]; ch=H/zz; cw=ch*w/h
            if cw>W: cw=W; ch=cw*h/w
            x0=min(max(cx*W-cw/2,0),W-cw); y0=min(max(cy*H-ch/2,0),H-ch); A=np.float32([[cw/w,0,x0],[0,ch/h,y0]]); fr=cv2.warpAffine(o,A,(w,h),flags=cv2.INTER_AREA|cv2.WARP_INVERSE_MAP if 0 else cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
            if out: pipes[j].stdin.write(fr.tobytes())
            else: cv2.imwrite(f'{D}t_{n}_{f}_{"dm"[j]}.jpg',fr)
    for p in filter(None,pipes): p.stdin.close(); p.wait()
