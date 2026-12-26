from PIL import Image,ImageDraw,ImageFilter,ImageFont
import numpy as np,math
exec(open('tex.py').read().split("W,H=2400,1200")[0])
L=lambda n:Image.open(f'L_{n}.png').convert('RGB')
def L(n):
    i=Image.open(f'L_{n}.png').convert('RGB'); m=(np.asarray(i).min(2)<235); y=np.where(m.any(1))[0]; x=np.where(m.any(0))[0]; return i.crop((x[0],y[0],x[-1]+1,y[-1]+1))   # exact ink edges, so centred means centred
def fit(n,w,h): i=L(n); k=min(w/i.width,h/i.height); return i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
def put(c,n,cx,cy,w,h): i=fit(n,w,h); c.paste(i,(round(cx-i.width/2),round(cy-i.height/2)))
P7=['uddyam','udyogvardhini','prabhav','swavalambi','shiksha','savishkar']
import urllib.request,glob
F=lambda s,b=700: ImageFont.truetype(f'/tmp/pop{b}.ttf',s)
base=Image.open('led.png')
W,H=2400,1200
def panel():
    im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im)
    for i in range(24): pat(d,i*100,0,100,i); pat(d,i*100,H-100,100,i+2)
    return im,d
def head(d,t,x=W/2): d.text((x,205),t,font=F(92),fill='#2b0f45',anchor='mm')
CX=W/2
m,d=panel(); head(d,'Main Sponsors'); put(m,'yash',CX-530,670,900,480); put(m,'sarovar',CX+530,670,900,480); d.line([(CX,400),(CX,900)],fill='#e2a535',width=6); m.save('a_main.png')
def six(dx,w,h,o):
    q,d=panel(); head(d,'Powered by')
    for i,n in enumerate(P7): put(q,n,CX+(i%3-1)*dx,465 if i<3 else 865,w,h)
    q.save(o)
six(630,480,335,'a_pow.png'); six(450,390,320,'a_p1.png')
base.save('a_logo.png')
def up(n,o):
    c=Image.new('RGB',(900,1800),'white'); d=ImageDraw.Draw(c)
    for r in range(2):
        for i in range(6): pat(d,i*150,r*150,150,i+r); pat(d,i*150,1500+r*150,150,i+r+2)
    d.text((450,430),'Main Sponsor',font=F(74),fill='#2b0f45',anchor='mm'); put(c,n,450,900,820,640); c.save(o)
up('yash','a_yash.png'); up('sarovar','a_sar.png')
r=Image.new('RGB',(7040,352),'white'); d=ImageDraw.Draw(r)
for k in(0,1): 
    for a in range(2):
        for b in range(2): pat(d,(0 if k==0 else 7040-352)+a*176,b*176,176,a+b*2)
for i,n in enumerate(P7): put(r,n,352+(7040-704)*(i+.5)/len(P7),176,800,316)
r.save('a_rib.png')

def solo(names,t,o):
    im,d=panel(); head(d,t)
    if len(names)==1: put(im,names[0],1200,660,1330,640)
    else:
        for i,n in enumerate(names):
            r=i//2; k=len(names)-r*2; put(im,n,1200 if k==1 else 1200+(-1 if i%2==0 else 1)*345,470 if r==0 else 860,520,330)
    im.save(o)
solo(['yash'],'Main Sponsor','a_py.png'); solo(['sarovar'],'Main Sponsor','a_ps.png')
c=Image.new('RGB',(900,1800),'#160a38'); d=ImageDraw.Draw(c)
for r_ in range(12):
    for i in range(6): pat(d,i*150,r_*150,150,i+r_*3)
c.save('a_plain.png')
