# LED content: centre logo wall, sponsor uprights, sponsor ribbon
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, subprocess, math
B='/home/claude/bhajan-repost-3d-concert/public/brand/'
def svg(p,w,out):
    h=int(w*1120/2068)
    open('/tmp/x.html','w').write(f'<body style="margin:0;background:transparent;overflow:hidden"><img src="file://{p}" style="width:{w}px;display:block">')
    subprocess.run(['google-chrome','--headless','--no-sandbox','--disable-gpu','--allow-file-access-from-files','--default-background-color=00000000',f'--window-size={w},{h}',f'--screenshot={out}','file:///tmp/x.html'],stderr=-3)
    return Image.open(out).convert('RGBA')
logo=svg(B+'logo.svg',1500,'/tmp/logo.png')
def pat(d,x,y,s,i):
    k=i%4
    if k==0: d.rectangle([x,y,x+s,y+s],fill='#ff863f'); d.polygon([(x,y),(x+s,y+.4*s),(x+.28*s,y+s)],fill='#0a1147')
    elif k==1:
        for a in(0,.5):
            for b in(0,.5): d.ellipse([x+a*s,y+b*s,x+(a+.5)*s,y+(b+.5)*s],fill='#23c8e4')
    elif k==2: d.rectangle([x,y,x+s,y+s],fill='#8c51ad'); d.ellipse([x+.14*s,y+.14*s,x+.86*s,y+.86*s],fill='#2b0f45'); d.ellipse([x+.37*s,y+.37*s,x+.63*s,y+.63*s],fill='#fef8ec')
    else:
        for a in(0,.5): d.pieslice([x+a*s,y,x+(a+1)*s,y+s],90,270,fill='#ffce39')
W,H=2400,1200
yy,xx=np.mgrid[0:H,0:W]; r=np.hypot((xx-W/2)/W,(yy-H/2)/H*.8)
a=np.array([64,20,120.]);b=np.array([10,8,52.]); t=np.clip(r*1.75,0,1)[...,None]
im=Image.fromarray((a*(1-t)+b*t).astype('uint8')).convert('RGBA')
o=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(o)
for k in range(12):
    A=k*math.pi/6
    for w in range(1,9):
        for s in(-1,1):
            P=[]
            for i in range(41):
                u=i/40; rad=150+u*560; off=s*w*24*math.sin(u*math.pi)
                P.append((W/2+math.cos(A)*rad-math.sin(A)*off,H/2+math.sin(A)*rad+math.cos(A)*off))
            d.line(P,fill=(150,110,255,95),width=3)
im=Image.alpha_composite(im,o)
g=Image.new('RGBA',(W,H)); g.paste(logo,(450,200),logo); im=Image.alpha_composite(im,g)
d=ImageDraw.Draw(im)
for i in range(W//100): pat(d,i*100,H-100,100,i); pat(d,i*100,0,100,i+2)
im.convert('RGB').save('led.png')
def up(f,w,label):
    c=Image.new('RGB',(900,1800),'#1a0a3c'); d=ImageDraw.Draw(c)
    for r in range(12):
        for i in range(6): 
            if r<3 or r>8: pat(d,i*150,r*150,150,i+r*1)
    d.rectangle([0,450,900,1350],fill='#f7f3ec')
    l=Image.open(B+f).convert('RGB'); l=l.resize((w,int(w*l.height/l.width)),3).filter(ImageFilter.UnsharpMask(3,120,2))
    k=np.clip(1-(1-np.asarray(l)/255)*1.9,0,1); l=Image.fromarray((k*255).astype('uint8')); p=Image.new('RGB',l.size,'#f7f3ec'); p=Image.fromarray((np.asarray(l)/255*np.asarray(p)).astype('uint8')); c.paste(p,((900-w)//2,900-l.height//2)); c.save(label)
up('yash.webp',800,'up_l.png'); up('sarovar.webp',800,'up_r.png')
R=Image.new('RGB',(4400,220),'#f7f3ec'); d=ImageDraw.Draw(R); x=0
L=[Image.open(B+f+'.webp').convert('RGB') for f in('uddyam','udyogvardhini','prabhav','swavalambi','shiksha','savishkar')]
for i in range(4): pat(d,i*110,0,110,i);pat(d,i*110,110,110,i+2);pat(d,4400-440+i*110,0,110,i);pat(d,4400-440+i*110,110,110,i+2)
for i,l in enumerate(L):
    h=170; l=l.resize((int(l.width*h/l.height),h),3); l=Image.fromarray((np.asarray(l)/255*np.array([247,243,236.])).astype('uint8')); R.paste(l,(int(440+3520*(i+.5)/6-l.width/2),25))
R.save('ribbon.png'); logo.save('logo.png')
