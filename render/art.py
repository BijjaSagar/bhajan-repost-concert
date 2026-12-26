from PIL import Image,ImageDraw,ImageFilter,ImageFont
import numpy as np,math
exec(open('tex.py').read().split("W,H=2400,1200")[0])
L=lambda n:Image.open(f'L_{n}.png').convert('RGB')
def fit(n,w,h): i=L(n); k=min(w/i.width,h/i.height); return i.resize((round(i.width*k),round(i.height*k)),Image.LANCZOS)
def put(c,n,cx,cy,w,h): i=fit(n,w,h); c.paste(i,(round(cx-i.width/2),round(cy-i.height/2)))
P7=['uddyam','udyogvardhini','prabhav','swavalambi','shiksha','savishkar','bakle']
import urllib.request,glob
F=lambda s,b=700: ImageFont.truetype(f'/tmp/pop{b}.ttf',s)
base=Image.open('led.png')
W,H=2400,1200
def panel():
    im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im)
    for i in range(24): pat(d,i*100,0,100,i); pat(d,i*100,H-100,100,i+2)
    return im,d
def head(d,t,x=W/2): d.text((x,205),t,font=F(92),fill='#2b0f45',anchor='mm')
m,d=panel(); head(d,'Main Sponsors',1390); put(m,'yash',890,650,860,440); put(m,'sarovar',1860,650,860,460); d.line([(1375,380),(1375,940)],fill='#e2a535',width=6); m.save('a_main.png')
q,d=panel(); head(d,'Powered by',1390)
for i,n in enumerate(P7):
    r=0 if i<4 else 1; c=i if i<4 else i-4; cnt=4 if r==0 else 3; put(q,n,450+1880*(c+.5)/4 if cnt==4 else 1390+(c-1)*560,455 if r==0 else 850,400,335)
q.save('a_pow.png'); base.save('a_logo.png')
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
for i,n in enumerate(P7): put(r,n,352+(7040-704)*(i+.5)/7,176,800,316)
r.save('a_rib.png')

def solo(names,t,o):
    im,d=panel(); head(d,t)
    if len(names)==1: put(im,names[0],1200,660,1330,640)
    else:
        for i,n in enumerate(names):
            r=i//2; k=len(names)-r*2; put(im,n,1200 if k==1 else 1200+(-1 if i%2==0 else 1)*345,470 if r==0 else 860,520,330)
    im.save(o)
solo(['yash'],'Main Sponsor','a_py.png'); solo(['sarovar'],'Main Sponsor','a_ps.png'); solo(P7[:4],'Powered by','a_p1.png'); solo(P7[4:],'Powered by','a_p2.png')
