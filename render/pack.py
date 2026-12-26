import numpy as np,json,cv2,zlib,os
W='/home/claude/bl/w/'; O='/home/claude/bhajan-repost-3d-concert/public/brand/stage/'; os.makedirs(O,exist_ok=True)
z=np.load(W+'bake.npz'); mj=json.load(open(W+'mats.json')); lj=json.load(open(W+'lights.json'))
enc=lambda x,s:(np.sqrt(np.clip(x/s,0,1))*255+.5).astype('uint8')
sc={}; cols=[]
for k in 'abc':
    v=z['v'+k]; lum=v.max(1); s=float(np.percentile(lum[lum>0],99.7)); s=max(s,.05); sc['v'+k]=s; cols.append(enc(v,s)); print(k,s,np.percentile(lum,[50,90,99]))
pos=z['pos']; lo,hi=pos.min(0),pos.max(0); 
# trees reach far out: 16 bit over the full box is about 1.5 mm here
q=np.round((pos-lo)/(hi-lo)*65535).astype('uint16'); n=np.round(z['nrm']*127).astype('int8')
mat=np.zeros(len(pos),'uint8'); mat[z['tri'].ravel()]=np.repeat(z['mat'],3)
rec=np.zeros(len(pos),dtype=[('p','u2',4),('n','i1',4),('a','u1',4),('b','u1',4),('c','u1',4)])
rec['p'][:,:3]=q; rec['n'][:,:3]=n//4*4; rec['n'][:,3]=mat
for k,c in zip('abc',cols): rec[k][:,:3]=c&0xFC
raw=rec.view('u1').reshape(len(pos),-1); key=raw.view(f'V{raw.shape[1]}').ravel(); _,idx,inv=np.unique(key,return_index=True,return_inverse=True)
tri=inv.ravel()[z['tri']]; 
# order by first use so it compresses and draws well
order=np.full(len(idx),-1,'int64'); f=tri.ravel(); u,first=np.unique(f,return_index=True); o=u[np.argsort(first)]; order[o]=np.arange(len(o)); tri=order[tri].astype('uint32'); v=rec[idx][o]
for k,c in zip('abc',cols): v[k][:,:3]=c[idx][o]
nv,nt=len(v),len(tri); print('verts',nv,'tris',nt)
parts=[v['p'][:,i].astype('<u2') for i in range(3)]
def d16(a): a=a.astype('int32'); return (np.diff(a,prepend=0)&0xFFFF).astype('<u2')
def sp(a): b=a.view('u1').reshape(-1,2); return b[:,0].tobytes()+b[:,1].tobytes()
def d8(a): a=a.view('u1').astype('int16'); return (np.diff(a,prepend=0)&255).astype('u1').tobytes()
buf=b''.join(sp(d16(p)) for p in parts)+b''.join(d8(v['n'][:,i].copy()) for i in range(4))+b''.join(d8(v[k][:,i].copy()) for k in 'abc' for i in range(3))
t=tri.ravel().astype('int64'); d=(np.diff(t,prepend=0)); zz=((d<<1)^(d>>63)).astype('<u4').view('u1').reshape(-1,4); buf+=b''.join(zz[:,i].tobytes() for i in range(3))
c=zlib.compress(buf,9); open(O+'stage.bin','wb').write(c); print('bin',len(buf),len(c))
for n_ in('deck','lawn'):
    for k in 'abc':
        a=z[n_+k][::-1]; a=cv2.bilateralFilter(cv2.medianBlur(a.astype('float32'),5),9,float(a.mean()),4) if a.max()>0 else a; a=cv2.GaussianBlur(a,(0,0),1.2)
        s=float(max(np.percentile(a,99.8),1e-3)); sc[n_+k]=s; cv2.imwrite(O+f'{n_}-{k}.webp',enc(a,s)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,84])
P=mj['props']; f=lambda x:[round(float(q),4) for q in x]
json.dump(dict(nv=nv,nt=nt,lo=f(lo),size=f(hi-lo),scale={k:round(v,5) for k,v in sc.items()},mats=[f(P[m][0])+f(P[m][1:]) for m in mj['mats']],
  lights=[dict(p=f(l['p']),t=f(l['t']),c=l['c'],g=l['g']) for l in lj['lights'] if l['fix']],screens={s['n']:[f(p) for p in s['q']] for s in lj['screens']}),open(O+'stage.json','w'),separators=(',',':'))
B='/home/claude/bl/'
for s,w in(('logo',2048),('main',2048),('pow',2048),('p1',1600),('py',1600),('ps',1600),('yash',720),('sar',720),('plain',512),('rib',4096)):
    a=cv2.imread(B+f'a_{s}.png'); a=cv2.resize(a,(w,round(a.shape[0]*w/a.shape[1])),interpolation=cv2.INTER_AREA); cv2.imwrite(O+f'led-{s}.webp',a,[cv2.IMWRITE_WEBP_QUALITY,90])
os.system(f'du -ch {O}* | sort -h | tail -24')
