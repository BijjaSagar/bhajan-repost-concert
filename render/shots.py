import bpy,math,random,sys
from mathutils import Vector as V
random.seed(4)
S=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def srgb(h): return tuple((int(h[i:i+2],16)/255)**2.2 for i in(1,3,5))+(1,)
def mat(n,col='#888888',rough=.5,metal=0,em=None,es=0,coat=0,img=None,sheen=0,bump=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; N=m.node_tree; p=N.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value=srgb(col); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    p.inputs['Coat Weight'].default_value=coat; p.inputs['Coat Roughness'].default_value=.05; p.inputs['Sheen Weight'].default_value=sheen
    if em: p.inputs['Emission Color'].default_value=srgb(em); p.inputs['Emission Strength'].default_value=es
    if img:
        t=N.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); N.links.new(t.outputs[0],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=es; p.inputs['Base Color'].default_value=(0,0,0,1)
    if bump:
        a=N.nodes.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=bump[0]; a.inputs['Detail'].default_value=8; c=N.nodes.new('ShaderNodeTexCoord'); N.links.new(c.outputs['Object'],a.inputs['Vector'])
        b=N.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump[1]; b.inputs['Distance'].default_value=bump[2]; N.links.new(a.outputs[0],b.inputs['Height']); N.links.new(b.outputs[0],p.inputs['Normal'])
        r=N.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value=max(.03,rough-.12); r.inputs[4].default_value=min(1,rough+.18); N.links.new(a.outputs[0],r.inputs[0]); N.links.new(r.outputs[0],p.inputs['Roughness'])
    return m
M=dict(deck=mat('deck','#0b0a10',.16,0,coat=.6,bump=(9,.12,.01)),black=mat('black','#08080b',.45),cloth=mat('cloth','#07060d',.95,sheen=.3),alu=mat('alu','#c3c7d0',.28,1),chrome=mat('chrome','#e8e8ec',.07,1),
 brass=mat('brass','#e0a63a',.16,1,bump=(60,.1,.002)),wood=mat('wood','#5a2410',.28,coat=.7,bump=(14,.12,.003)),dwood=mat('dwood','#2b0f07',.3,coat=.6),skin=mat('skin','#e4d3b4',.6),ink=mat('ink','#0a0808',.7),rope=mat('rope','#cfa56a',.8),
 purple=mat('purple','#4d1470',.12,.35,coat=1),orange=mat('orange','#ff6a1c',.2,coat=1),drum=mat('drum','#f3f0ea',.45),sofa=mat('sofa','#ece4d6',.42,coat=.12,bump=(22,.12,.006)),gold=mat('gold','#f2b01e',.42,.15,sheen=.5),chair=mat('chair','#eeeaf0',.75,sheen=.5,bump=(18,.2,.008)),navy=mat('navy','#101f78',.4,sheen=.5),
 grass=mat('grass','#1d3312',.95,bump=(7,.9,.05)),blade=mat('blade','#35591f',.7),carpet=mat('carpet','#3a1056',.95,sheen=.4,bump=(120,.4,.004)),tree=mat('tree','#1c2b16',.9),key=mat('key','#f6f4ee',.25),red=mat('red','#6b1fa0',.25,coat=1),
 led=mat('led',img='/home/claude/bl/led.png',es=3.6),ul=mat('ul',img='/home/claude/bl/up_l.png',es=1.25),ur=mat('ur',img='/home/claude/bl/up_r.png',es=1.25),rib=mat('rib',img='/home/claude/bl/ribbon.png',es=.6),kick=mat('kick',img='/home/claude/bl/kick.png',es=.25))
def mesh(n,vs,fs,m,smooth=False):
    d=bpy.data.meshes.new(n); d.from_pydata(vs,[],fs); d.update(); o=bpy.data.objects.new(n,d); S.collection.objects.link(o); d.materials.append(m if not isinstance(m,str) else M[m])
    if smooth: d.polygons.foreach_set('use_smooth',[True]*len(d.polygons))
    return o
def box(x,y,z,w,d,h,m,bev=.015,rot=(0,0,0),seg=3):
    a,b,c=w/2,d/2,h/2
    o=mesh('b',[(sx*a,sy*b,sz*c) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m)
    o.location=(x,y,z); o.rotation_euler=rot
    if bev:
        q=o.modifiers.new('b','BEVEL'); q.width=min(bev,min(w,d,h)*.48); q.segments=seg; o.data.polygons.foreach_set('use_smooth',[True]*6); 
        w_=o.modifiers.new('n','WEIGHTED_NORMAL')
    return o
def rod(a,b,r,m,seg=10,r2=None):
    a,b=V(a),V(b); ax=(b-a).normalized(); u=ax.orthogonal().normalized(); v=ax.cross(u); r2=r if r2 is None else r2; vs=[]
    for p,R in((a,r),(b,r2)):
        for i in range(seg): t=2*math.pi*i/seg; vs.append(p+(u*math.cos(t)+v*math.sin(t))*R)
    return mesh('r',vs,[(i,(i+1)%seg,seg+(i+1)%seg,seg+i) for i in range(seg)]+[tuple(range(seg))[::-1],tuple(range(seg,2*seg))],m,True)
def lathe(pts,m,loc=(0,0,0),rot=(0,0,0),seg=48,sc=(1,1,1)):
    vs=[(r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),z) for r,z in pts for i in range(seg)]; n=len(pts)
    o=mesh('l',vs,[(j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i) for j in range(n-1) for i in range(seg)],m,True); o.location=loc; o.rotation_euler=rot; o.scale=sc
    e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=.9; return o
def quad(cx,cy,cz,w,h,m,rz=0):
    o=mesh('q',[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)],m); u=o.data.uv_layers.new(); 
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): u.data[i].uv=c
    o.location=(cx,cy,cz); o.rotation_euler=(0,0,rz); return o
Z=1.5 # deck
# ---- ground, lawn
g=mesh('lawn',[(-70,-50,0),(70,-50,0),(70,60,0),(-70,60,0)],[(0,1,2,3)],'grass')
tv,tf=[],[]
for i in range(46000):
    y=-21+random.random()**.7*18; x=random.uniform(-13,13)
    if abs(x)<1.75: continue
    h=random.uniform(.03,.085);t=random.random()*6.28;w=.006;c,s=math.cos(t)*w,math.sin(t)*w;l=random.uniform(-.03,.03);k=len(tv);tv+= [(x-c,y-s,0),(x+c,y+s,0),(x+l,y+l,h)];tf.append((k,k+1,k+2))
mesh('blades',tv,tf,'blade')
box(0,-11,.012,3.2,21,.024,'carpet',.005)
# ---- stage
box(0,5.6,Z-.06,23,11,.12,'deck',.01); box(0,5.7,Z/2-.07,22.8,10.8,Z-.14,'cloth',0)
quad(0,.085,.8,17.6,.88,'rib'); box(0,.14,.8,17.8,.1,1.0,'black')
for s in(-1,1):
    for i in range(6): box(s*10.2,-.12-.3*(5-i),.125+.25*i-.02,2.2,.3,.04,'deck',.008); box(s*10.2,.0-.3*(5-i),.12+.25*i-.12,2.2,.02,.2,'black',0)
    rod((s*9.1,-1.8,.9),(s*9.1,.05,2.45),.022,'alu');rod((s*11.3,-1.8,.9),(s*11.3,.05,2.45),.022,'alu')
    for q in(9.1,11.3): rod((s*q,-1.75,0),(s*q,-1.75,.94),.022,'alu'); rod((s*q,.05,Z),(s*q,.05,2.45),.022,'alu')
box(0,6.8,Z+.35,7.4,2.6,.7,'deck',.01)          # band riser
for s in(-1,1): box(s*7.1,7.4,Z+.15,3.6,2.6,.3,'deck',.01)
box(0,11.2,6,23.5,.1,9.6,'cloth',0)
# LED 40x20 ft and two uprights
quad(0,10.55,Z+4.5,12.19,6.1,'led'); box(0,10.75,Z+4.5,12.35,.3,6.26,'black',.01)
for s,m in((-1,'ul'),(1,'ur')):
    x=s*8.35; quad(x,10.1,Z+4.5,3.05,6.1,m,-s*-.2 if 0 else s*-.18); box(x+s*.03,10.3,Z+4.5,3.2,.25,6.26,'black',.01,(0,0,s*-.18))
# ---- truss
def truss(a,b,s=.2,m='alu'):
    a,b=V(a),V(b); d=(b-a); L=d.length; d.normalize(); u=d.orthogonal().normalized(); 
    if abs(d.z)<.9: u=V((0,0,1))
    else: u=V((1,0,0))
    v=d.cross(u); K=[(u+v)*s,(u-v)*s,(-u-v)*s,(-u+v)*s]
    for k in K: rod(a+k,b+k,.026,m,8)
    n=max(1,round(L/.5))
    for i in range(n):
        for j in range(4):
            p=a+d*(i/n*L)+K[(j+i%2)%4]; q=a+d*((i+1)/n*L)+K[(j+1-i%2)%4]; rod(p,q,.011,m,5)
T=10
for s in(-1,1):
    for y in(.6,10.9): truss((s*11.9,y,0),(s*11.9,y,T),.24); box(s*11.9,y,.06,1.1,1.1,.12,'black')
    truss((s*11.9,.6,T),(s*11.9,10.9,T))
for y in(.6,4.2,7.6): truss((-11.9,y,T),(11.9,y,T))
truss((-13,-4.5,8.45),(13,-4.5,8.45),.2)     # audience truss: the lights that hang into the top of the page
# ---- PA
for s in(-1,1):
    for i in range(9): box(s*13.5,-.1+.05*i*i*.12,8.4-i*.37,1.15,.62,.35,'black',.03,(.045*i,0,0)); box(s*13.5,-.43+.05*i*i*.12,8.4-i*.37,1.05,.01,.28,'cloth',0,(.045*i,0,0))
    rod((s*13.5,.1,8.6),(s*13.5,.1,10),.02,'alu'); truss((s*13.5,.9,0),(s*13.5,.9,10),.2)
    for i in range(2): box(s*(12.3+1.25*i),-.75,.31+0*i,1.15,.8,.6,'black',.03); 
# ---- lights
LG={}
def light(p,tgt,col,W,ang,grp,blend=.25,r=.06,fix=True,vis=True):
    d=bpy.data.lights.new('s','SPOT'); d.energy=W; d.color=srgb(col)[:3]; d.spot_size=math.radians(ang); d.spot_blend=blend; d.shadow_soft_size=r
    o=bpy.data.objects.new('s',d); o.location=p; q=(V(tgt)-V(p)).normalized(); o.rotation_euler=q.to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o); LG.setdefault(grp,[]).append(o)
    if fix:
        P=V(p); em='L'+col
        if em not in M: M[em]=mat(em,'#000000',.4,em=col,es=60)
        rod(P-q*.4,P-q*.02,.13,'black',20,.16); a=rod(P-q*.015,P+q*.0,.125,em,20); a.visible_diffuse=False; a.visible_glossy=True
        rod(P-q*.2+V((0,0,.05)),P+V((0,0,.42)),.05,'black',10); box(P.x,P.y,P.z+.42,.3,.26,.16,'black',.02)
        for t in('visible_shadow',): a.visible_shadow=False
    return o
VIO,CY,ORG,AMB='#9a2bff','#0fb4f0','#ff5a10','#ffc04a'
for i in range(12):
    x=-9.9+19.8*i/11; light((x,.6,T-.75),(x*.35,5.5,Z),[CY,VIO][i%2],190000,7,'beam')
for i in range(10):
    x=-10+20*i/9; light((x,7.6,T-.75),(x*1.5+(-1)**i*2,-6,0),[VIO,CY][i%2],170000,5.5,'beam2')
for i in range(8):
    x=-8.2+16.4*i/7; light((x,-4.5,7.75),(x*.55,4.5,Z+.3),[AMB,VIO,ORG,CY][i%4],52000,9,'house')
for i in range(8):
    x=(-1)**i*(3.2+1.9*(i//2)); light((x,9.9 if abs(x)<6 else 9.3,Z+.55),(x*2.2,3,14),[ORG,AMB][(i//2)%2],130000,5,'floor')
for i in range(7): x=-9+3*i; light((x,4.2,T-.6),(x*.8,6.5,Z),VIO,17000,62,'wash',.8,.3,False)
for x in(-5,0,5): light((x,-7.5,9),(x*.8,6,Z+.8),'#ffd9a8',42000,30,'key',.7,.3,False)
light((0,-19,9),(0,-9,0),'#ffe3c4',9000,100,'house',.9,1.5,False)
# ---- instruments
def stand_mic(x,y,z,h=1.5,boom=0):
    # one straight vertical pole, a small clip, and a straight microphone tilted towards the performer
    lathe([(.0,0),(.14,0),(.14,.015),(.02,.03),(0,.03)],'black',(x,y,z)); rod((x,y,z),(x,y,z+h),.0125,'black',14); rod((x,y,z+h*.52),(x,y,z+h*.52+.07),.02,'black',14)
    A=V((x,y-.075,z+h-.035)); B=V((x,y+.085,z+h+.055)); d=(B-A).normalized(); rod((x,y,z+h-.02),(x,y,z+h+.02),.02,'black',14)
    rod(A,B,.013,'black',16,.021); g=B+d*.03; n=9; 
    lathe([(0,-.036)]+[(.031*math.cos(t),.034*math.sin(t)) for t in [(-math.pi/2)*(1-2*i/n) for i in range(1,n)]]+[(0,.036)],'chrome',tuple(g),tuple(d.to_track_quat('Z','Y').to_euler()),seg=24); rod(g-d*.004,g+d*.004,.0325,'black',24)
def shell(r,d,loc,rot,m,head='drum'):
    lathe([(r,-d/2),(r,d/2)],m,loc,rot); 
    for s in(-1,1): lathe([(0,s*d/2),(r*.98,s*d/2)],head,loc,rot); lathe([(r-.004,s*d/2-.018),(r+.014,s*d/2-.018),(r+.014,s*d/2+.014),(r-.004,s*d/2+.014)],'chrome',loc,rot)
    R=__import__('mathutils').Euler(rot).to_matrix()
    for i in range(8): t=i*math.pi/4; p=V((math.cos(t)*(r+.012),math.sin(t)*(r+.012),0)); rod(V(loc)+R@(p+V((0,0,-d/2))),V(loc)+R@(p+V((0,0,d/2))),.006,'chrome',6)
def cym(x,y,z,r,b,tilt=.18):
    lathe([(0,.035),(r*.12,.03),(r*.2,.008),(r*.6,.0),(r,-.012),(r,-.015),(0,-.003)],'brass',(x,y,z),(tilt,tilt*.5,0),64); rod((x,y,b),(x,y,z+.04),.012,'chrome')
    for k in range(3): t=k*2.1; rod((x,y,b+.32),(x+math.cos(t)*.28,y+math.sin(t)*.28,b),.009,'chrome')
def drums(x,y,z):
    R=math.pi/2; shell(.3,.44,(x,y,z+.33),(R,0,0),'purple'); 
    quad(x,y-.232,z+.33,.01,.01,'black'); lathe([(0,0),(.285,0)],'kick',(x,y-.226,z+.33),(R,0,0)).name='kickhead'
    shell(.15,.22,(x-.2,y-.02,z+.83),(.35,0,0),'purple'); shell(.165,.24,(x+.2,y-.02,z+.83),(.35,0,0),'purple'); shell(.21,.36,(x+.62,y+.28,z+.46),(.05,0,0),'purple'); shell(.18,.15,(x-.55,y+.35,z+.62),(.06,0,0),'chrome')
    for q in(-.55,.62): rod((x+q,y+.33,z),(x+q,y+.33,z+.5),.014,'chrome')
    cym(x-.75,y-.05,z+1.28,.24,z); cym(x+.78,y-.1,z+1.32,.27,z); cym(x-.95,y+.35,z+.92,.18,z,.02); cym(x-.95,y+.35,z+.955,.18,z,-.02); cym(x+1.02,y+.4,z+1.02,.26,z,.1)
    lathe([(0,.0),(.17,0),(.18,.04),(.15,.08),(0,.085)],'black',(x,y+.75,z+.5)); rod((x,y+.75,z),(x,y+.75,z+.5),.02,'chrome')
def tabla(x,y,z):
    for dx,r,h,m,pf in((-.19,.135,.27,'chrome',[(.06,0),(.13,.04),(.168,.12),(.16,.2),(.135,.262)]),(.17,.085,.28,'dwood',[(.09,0),(.105,.05),(.103,.15),(.086,.275)])):
        lathe([(0,0)]+pf,m,(x+dx,y,z+.07)); lathe([(0,h+.0),(r*.4,h+.001),(r*.96,h),(r+.012,h-.012),(r+.016,h-.03)],'skin',(x+dx,y,z+.07)); lathe([(0,.003),(r*.36,.001)],'ink',(x+dx+(.02 if dx<0 else 0),y,z+.07+h))
        lathe([(r+.004,h-.04),(r+.02,h-.032),(r+.022,h-.018),(r+.008,h-.008)],'rope',(x+dx,y,z+.07))
        for i in range(16):
            t=i*math.pi/8; q=lambda R,H:(x+dx+math.cos(t)*R,y+math.sin(t)*R,z+.07+H); rod(q(r+.02,h-.03),q((.172 if dx<0 else .11),h*.45),.0035,'rope',5); rod(q((.172 if dx<0 else .11),h*.45),q(.1 if dx<0 else .1,.03),.0035,'rope',5)
        lathe([(.07,0),(.13,0),(.145,.035),(.13,.07),(.09,.08),(.07,.05)],'red' if dx<0 else 'orange',(x+dx,y,z))
def harmonium(x,y,z,rz=0):
    def B(a,b,c,w,d,h,m,bv=.008,r=(0,0,0)): p=V((a,b)); c_,s_=math.cos(rz),math.sin(rz); return box(x+a*c_-b*s_,y+a*s_+b*c_,z+c,w,d,h,m,bv,(r[0],r[1],r[2]+rz))
    B(0,0,.12,.62,.36,.22,'wood',.012); B(0,-.02,.245,.6,.26,.025,'dwood'); B(0,.15,.32,.6,.03,.2,'wood',.008,(-.2,0,0))
    for i in range(24): B(-.27+i*.0235,-.075,.268,.0215,.13,.016,'key',.003)
    for i in range(23):
        if i%7 not in(2,6): B(-.258+i*.0235,-.04,.283,.012,.08,.018,'ink',.003)
    for i in range(7): B(-.24+.08*i,-.187,.13,.02,.025,.02,'brass',.006)
    B(0,-.181,.06,.5,.004,.05,'brass',0)
def pakhawaj(x,y,z,rz=.2):
    R=(0,math.pi/2,rz); lathe([(.1,-.33),(.15,-.1),(.158,.02),(.12,.33)],'wood',(x,y,z+.24),R)
    for s,r in((-1,.105),(1,.125)): lathe([(0,s*.335),(r,s*.333),(r+.012,s*.315),(r+.006,s*.295)],'skin',(x,y,z+.24),R); lathe([(0,s*.338),(r*.45,s*.336)],'ink',(x,y,z+.24),R)
    c,s_=math.cos(rz),math.sin(rz)
    for i in range(14):
        t=i*2*math.pi/14; P=lambda u,r:(x+u*c-math.cos(t)*r*s_,y+u*s_+math.cos(t)*r*c,z+.24+math.sin(t)*r); rod(P(-.31,.115),P(.02,.163),.004,'rope',5); rod(P(.02,.163),P(.31,.132),.004,'rope',5)
    for q in(-.2,.2): lathe([(.05,0),(.1,0),(.1,.09),(.05,.1)],'orange',(x+q*c,y+q*s_,z))
def guitar(x,y,z,m,rz=0,el=False):
    import mathutils; g=mathutils.Matrix.Translation((x,y,z+.08))@mathutils.Matrix.Rotation(rz,4,'Z')@mathutils.Matrix.Rotation(-.18,4,'X'); d=.045 if el else .1
    pts=[]
    for i in range(64):
        t=2*math.pi*i/64; v=math.cos(t); r=.0; yy=.24-.24*v; w=(.185*math.sin(math.pi*min(1,yy/.31))**.6 if yy<.27 else 0); w=max(w,.14*math.sin(math.pi*min(1,max(0,(.5-yy)/.27)))**.6 if yy>.2 else 0); pts.append((math.copysign(w,math.sin(t)) if abs(math.sin(t))>1e-6 else 0,yy))
    n=64; vs=[(a,-d/2,b) for a,b in pts]+[(a,d/2,b) for a,b in pts]; o=mesh('gt',vs,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],m); o.matrix_world=g; q=o.modifiers.new('b','BEVEL'); q.width=.008; q.segments=3; q.limit_method='ANGLE'
    def L(ob): ob.matrix_world=g@ob.matrix_world
    for ob in(box(0,-d/2-.006,.68,.05,.022,.52,'dwood',.006),box(0,-d/2+.004,.99,.075,.018,.16,'dwood',.008),box(0,-d/2-.006,.14,.13,.012,.025,'dwood',.004)): bpy.context.view_layer.update(); L(ob)
    if not el: ob=lathe([(0,0),(.048,0)],'ink',(0,-d/2-.001,.31),(math.pi/2,0,0)); bpy.context.view_layer.update(); L(ob)
    for i in range(6): ob=rod((-.018+.0072*i,-d/2-.02,.14),(-.016+.0064*i,-d/2-.02,.93),.0009,'chrome',4); L(ob)
    for s in(-1,1): rod((x+s*.14,y-.12,z),(x,y+.12,z+.5),.009,'black',8)
def keys(x,y,z):
    box(x,y,z+.92,1.25,.34,.09,'black',.02)
    for i in range(36): box(x-.56+i*.032,y-.075,z+.975,.03,.15,.012,'key',.003)
    for i in range(35):
        if i%7 not in(2,6): box(x-.544+i*.032,y-.04,z+.988,.016,.09,.016,'ink',.003)
    box(x,y+.09,z+.968,.24,.07,.004,'Lscr',0) if 'Lscr' in M else None
    for s in(-1,1): rod((x+s*.45,y+.1,z),(x-s*.45,y-.05,z+.87),.016,'black')
def wedge(x,y,z,rz=0): o=box(x,y,z+.2,.6,.42,.34,'black',.03,(.55,0,rz)); return o
def amp(x,y,z): box(x,y,z+.36,.72,.34,.7,'black',.03); box(x,y-.172,z+.31,.64,.008,.5,'cloth',.003); box(x,y-.175,z+.64,.64,.008,.09,'gold',.003)
M['Lscr']=mat('Lscr','#000000',.2,em='#23c8e4',es=4)
drums(0,6.6,Z+.7); amp(-2.6,6.9,Z+.7); amp(2.6,6.9,Z+.7)
box(0,3.2,Z+.14,5.6,1.7,.28,'deck',.015); box(0,3.2,Z+.29,5.2,1.5,.02,'carpet',.004)
tabla(-1.75,3.0,Z+.3); harmonium(-.6,2.9,Z+.3,.08); harmonium(.75,2.9,Z+.3,-.08); pakhawaj(2.0,3.0,Z+.3,.12)
for x in(-1.2,.08,1.42,2.52): stand_mic(x,2.62,Z+.28,.62)
keys(-5,3.6,Z); stand_mic(-5,3.05,Z,1.42); guitar(4.6,3.3,Z,'orange',-.25); guitar(5.5,3.6,Z,'purple',.1,True); guitar(-6.5,3.9,Z,'wood',.35); amp(6.9,4.6,Z); amp(-7.6,4.6,Z)
stand_mic(0,1.7,Z,1.55); stand_mic(-3.3,2.5,Z,1.55); stand_mic(3.3,2.5,Z,1.55)
for x in(-4.6,-1.6,1.6,4.6): wedge(x,1.05,Z,0)
for y,z,r in((2.95,Z+.32,.0),):
    for s in(-1,1): lathe([(0,.022),(.018,.02),(.03,.006),(.055,0),(.056,-.003),(0,.012)],'brass',(-2.25+s*.07,2.75,z),(0,0,0))
# ---- 10 sofas, 20 chairs
def sofa(x,y):
    r=(0,0,0); box(x,y,.2,1.55,.8,.24,'sofa',.05)
    for s in(-1,1): box(x+s*.34,y+.05,.4,.66,.66,.2,'sofa',.075,(0,0,0),5); box(x+s*.34,y-.27,.66,.66,.2,.5,'sofa',.08,(.14,0,0),5); box(x+s*.8,y,.36,.19,.86,.52,'sofa',.075,(0,0,0),5)
    box(x,y-.33,.55,1.55,.16,.72,'sofa',.06,(.1,0,0),5); box(x,y-.4,.62,.42,.055,.62,'gold',.02,(.1,0,0)); box(x,y-.34,.935,.42,.24,.03,'gold',.012,(.1,0,0))
    for a in(-1,1):
        for b in(-1,1): rod((x+a*.68,y+b*.32,0),(x+a*.68,y+b*.32,.1),.025,'dwood')
    for s in(-1,1): o=box(x+s*.5,y-.1,.66,.36,.13,.36,'gold',.06,(.35,0,s*.2),5)
def chair(x,y):
    box(x,y,.46,.45,.45,.07,'chair',.03,(0,0,0),4); box(x,y,.23,.44,.44,.44,'chair',.02); box(x,y-.21,.74,.44,.065,.56,'chair',.032,(.1,0,0),4); box(x,y-.212,.68,.455,.085,.12,'navy',.02,(.1,0,0)); 
    for s in(-1,1): box(x+s*.045,y-.262,.62,.09,.03,.2,'navy',.012,(.1,s*.35,0))
for s in(-1,1):
    for i in range(5): sofa(s*(2.75+1.95*i),-6.2)
    for r in range(2):
        for i in range(5): chair(s*(2.35+.95*i),-9.0-1.3*r)
# ---- trees
random.seed(11); lv,lf=[],[]
for k in range(26):
    a=math.pi*(k/25); px,py,s=math.cos(a)*random.uniform(27,34),8+math.sin(a)*random.uniform(14,20),random.uniform(1.1,1.8)
    rod((px,py,0),(px,py,3.2*s),.2*s,'dwood')
    for c in range(900):
        th=random.random()*6.28;ph=random.uniform(-1,1);r=random.uniform(.55,1)**.5*2.5*s; q=V((px+math.cos(th)*math.sqrt(1-ph*ph)*r,py+math.sin(th)*math.sqrt(1-ph*ph)*r,4.7*s+ph*r*.75)); u=V((random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1,1))).normalized()*.17*s; w=u.orthogonal().normalized()*.09*s; n=len(lv); lv+=[q-u,q+w,q+u,q-w]; lf.append((n,n+1,n+2,n+3))
mesh('leaves',lv,lf,'tree')
# ---- cold-spark fountains
SPX=[-10.7,-6.45,6.45,10.7]
for x in SPX: box(x,.75,Z+.1,.26,.26,.2,'black',.02)
for x in SPX:
    d=bpy.data.lights.new('sp','POINT'); d.energy=420; d.color=(1,.62,.28); d.shadow_soft_size=.4; o=bpy.data.objects.new('sp',d); o.location=(x,.6,Z+1.4); S.collection.objects.link(o); LG.setdefault('sp',[]).append(o)
# ---- haze and world
hz=box(0,-2,7,60,50,14.2,'black',0); hm=bpy.data.materials.new('haze'); hm.use_nodes=True; N=hm.node_tree; N.nodes.clear(); vs=N.nodes.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value=.0075; vs.inputs['Anisotropy'].default_value=.35; ou=N.nodes.new('ShaderNodeOutputMaterial'); N.links.new(vs.outputs[0],ou.inputs['Volume']); hz.data.materials[0]=hm
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.010,.007,.045,1); w.node_tree.nodes['Background'].inputs[1].default_value=.28

def arg(k,d): return next((a.split('=')[1] for a in sys.argv if a.startswith(k+'=')),d)
shot=arg('shot','1'); MASK='mask' in sys.argv
SH={'1':((0,-16.2,3.0),(0,2,4.5),23,1760,1100),'2':((-3.9,-1.0,2.5),(.7,4,2.35),27,1760,1100),'3':((-3.2,-3.2,2.3),(1.2,5,8.2),21,1760,1100),
 '4':((-2.2,-2.0,2.7),(-7.5,10,5.35),35,1760,1100),'5':((2.2,-2.0,2.7),(7.5,10,5.35),35,1760,1100),'6':((0,-9.6,1.75),(0,0,1.75),18.5,3000,1000),'7':((0,-5.2,2.9),(0,10,5.15),29,1760,1100),'8':((-4.5,-22.5,4.6),(.3,4,9.3),20,1760,1100)}
P,T_,L,W_,H_=SH[shot]
c=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',c); S.collection.objects.link(cam); S.camera=cam; c.lens=L; c.sensor_fit='HORIZONTAL'; cam.location=P; cam.rotation_euler=(V(T_)-V(P)).to_track_quat('-Z','Y').to_euler()
R=S.render; R.engine='CYCLES'; C=S.cycles; C.device='CPU'; R.threads=2; R.use_compositing=False
k=float(arg('k','1')); R.resolution_x=int(W_*k); R.resolution_y=int(H_*k); C.samples=int(arg('s','30')); C.use_denoising=False; C.use_adaptive_sampling=False
C.max_bounces=5; C.diffuse_bounces=2; C.glossy_bounces=3; C.volume_bounces=0; C.sample_clamp_indirect=3; C.caustics_reflective=False; C.use_light_tree=True
if shot=='6':
    for o in list(bpy.data.objects):
        if o.type=='MESH' and o.location.y<-4 and o.location.z<1.2 and o.name.startswith('b') and o.name!='blades' and abs(o.location.x)>1: o.hide_render=True
        if o.type=='MESH' and o.name.startswith('r') and len(o.data.vertices)<30 and max(v.co.y for v in o.data.vertices)<-4 and max(v.co.z for v in o.data.vertices)<.3: o.hide_render=True
VL=S.view_layers[0]; VL.use_pass_z=True
fw=bpy.data.lights.new('fw','AREA'); fw.energy=26000; fw.size=26; fo=bpy.data.objects.new('fw',fw); fo.location=(0,16,27); fo.rotation_euler=(V((0,-6,0))-fo.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(fo); LG['fw']=[fo]
G=dict(beam='',beam2='',floor='fl',house='ho',wash='wk',key='wk',sp='sp',fw='fw')
for g in('ba','bb','fl','ho','wk','led','sp','fw'): VL.lightgroups.add(name=g)
violet=lambda o:o.data.color[1]<.2
for g,l in LG.items():
    for o in l: o.lightgroup=G[g] or ('bb' if violet(o) else 'ba')
w.lightgroup='wk'
for o in bpy.data.objects:
    if o.type!='MESH' or not o.data.materials: continue
    n=o.data.materials[0].name
    if n in('led','ul','ur','rib','Lscr'): o.lightgroup='led'
    elif n[0]=='L' and n[1:2]=='#': o.lightgroup={'#9a2bff':'bb','#0fb4f0':'ba'}.get(n[1:],'fl')
if MASK:
    hz.hide_render=True; ids=dict(led=(1,0,0),ul=(0,1,0),ur=(0,0,1),rib=(1,1,0)); w.node_tree.nodes['Background'].inputs[1].default_value=0
    for l in LG.values():
        for o in l: o.hide_render=True
    for m in bpy.data.materials:
        if not m.node_tree: continue
        p=m.node_tree.nodes.get('Principled BSDF')
        if not p: continue
        p.inputs['Emission Strength'].default_value=0; m.cycles.emission_sampling='NONE'
        if m.name in ids:
            for q in list(p.inputs['Emission Color'].links): m.node_tree.links.remove(q)
            p.inputs['Emission Color'].default_value=ids[m.name]+(1,); p.inputs['Emission Strength'].default_value=1; p.inputs['Specular IOR Level'].default_value=0
    C.max_bounces=0; C.samples=24
import json
from bpy_extras.object_utils import world_to_camera_view as wc
bpy.context.view_layer.update(); mw=cam.matrix_world
json.dump(dict(R=[list(r) for r in mw.to_3x3()],t=list(mw.translation),f=L/36,w=R.resolution_x,h=R.resolution_y),open(f'/home/claude/bl/p/{shot}.json','w'))
R.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(R.image_settings,'media_type') else 'IMAGE'
R.image_settings.file_format='OPEN_EXR_MULTILAYER'; R.image_settings.color_depth='16' if not MASK else '32'; R.image_settings.exr_codec='ZIP'
R.filepath=f"/home/claude/bl/p/{shot}{'m' if MASK else ''}.exr"
bpy.ops.render.render(write_still=True)
