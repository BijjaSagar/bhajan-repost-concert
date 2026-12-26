# Real geometry for the live 3D stage: same model as shots.py, light baked by Cycles into vertices and two floor maps.
import re,json,math,numpy as np
src=open('/home/claude/bl/shots.py').read().split("def arg(k,d)")[0]
src=src.replace("range(46000)","range(16000)").replace("w=.006;","w=.011;").replace("range(900)","range(260)").replace("*.17*s; w=","*.3*s; w=").replace("*.09*s; n=","*.17*s; n=")
src=src.replace("    if bev:\n","    if min(w,d,h)<.035: seg=1\n    elif seg==3: seg=2\n    if bev and max(w,d,h)>.03:\n")
src=src.replace("    if fix:\n        P=V(p)","    LJ.append(dict(p=list(p),t=list(tgt),c=col,g=grp,fix=fix))\n    if False:\n        P=V(p)")
LJ=[]
exec(src)
bpy.data.objects.remove(hz)
C=S.cycles; S.render.engine='CYCLES'; C.device='CPU'; S.render.threads=2; C.max_bounces=3; C.diffuse_bounces=2; C.glossy_bounces=1; C.sample_clamp_indirect=3; C.use_light_tree=True; C.use_denoising=False; C.use_adaptive_sampling=False
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
SCR={'led','ul','ur','rib'}; screens=[]; V_,F_,M_,SM=[],[],[],[]; nv=0; info={}
names=[]
import bmesh
for o in list(bpy.data.objects):
    if o.type!='MESH': continue
    mn=o.data.materials[0].name
    if mn in SCR:
        screens.append(dict(n=mn,q=[list(o.matrix_world@v.co) for v in o.data.vertices])); continue
    if o.name.startswith('lawn'): bpy.data.objects.remove(o); continue
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
    dim=max(o.dimensions)
    if mn in('deck','cloth','carpet','black') and dim>1.1 and o.name[0]=='b' and not o.name.startswith('blades'):
        top=abs(o.location.z-(Z+.29))<.01 or abs(o.location.z-(Z+.14))<.01
        st=.05 if top else .12 if mn=='carpet' else .3 if dim>9 else .16
        bm=bmesh.new(); bm.from_mesh(me)
        for ax in range(3):
            lo=min(v.co[ax] for v in bm.verts); hi=max(v.co[ax] for v in bm.verts); n=int((hi-lo)/st)
            for i in range(1,n): 
                p=V((0,0,0)); p[ax]=lo+(hi-lo)*i/n; q=V((0,0,0)); q[ax]=1
                bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=p,plane_no=q)
        bm.to_mesh(me); bm.free()
    names.append((mn,me,o.name))
    bpy.data.objects.remove(o)
# floor planes
deck=mesh('deckmap',[(-11.5,.1,Z+.002),(11.5,.1,Z+.002),(11.5,11.1,Z+.002),(-11.5,11.1,Z+.002)],[(0,1,2,3)],'deck'); lawn=mesh('lawnmap',[(-18,-24,0),(18,-24,0),(18,2,0),(-18,2,0)],[(0,1,2,3)],'grass')
for o in(deck,lawn):
    u=o.data.uv_layers.new()
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): u.data[i].uv=c
props={}
for n,m in M.items():
    p=m.node_tree.nodes['Principled BSDF']; props[n]=[list(p.inputs['Base Color'].default_value)[:3],p.inputs['Roughness'].default_value,p.inputs['Metallic'].default_value]
    p.inputs['Metallic'].default_value=0
    for q in('Normal','Roughness'):
        for l in list(p.inputs[q].links): m.node_tree.links.remove(l)
mats=list(M); 
objs=[]
for mn,me,on in names:
    ob=bpy.data.objects.new('x',me); S.collection.objects.link(ob); objs.append(ob); me.materials.clear(); me.materials.append(M[mn])
    for a in list(me.uv_layers): me.uv_layers.remove(a)
for ob in bpy.data.objects: ob.select_set(False)
for ob in objs: ob.select_set(True)
bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); A=bpy.context.view_layer.objects.active; me=A.data; me.name='all'
print('verts',len(me.vertices),'corners',len(me.loops),'polys',len(me.polygons),flush=True)
scr=[]
for s in screens:
    q=mesh('scr',[tuple(p) for p in s['q']],[(0,1,2,3)],s['n']); u=q.data.uv_layers.new(); [setattr(u.data[i],'uv',c) for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)])]
json.dump(dict(lights=LJ,screens=screens),open('w/lights.json','w'))
W8=dict(beam=.62,beam2=.62,floor=.75,house=.65,wash=.65,key=.65,sp=1)
base={}
for g,ls in LG.items():
    for l in ls: base[l.name]=(g,l.data.energy*W8[g])
SETS=dict(a=('house','wash','key'),b=('beam','beam2','floor'),c=('sp',))
bk=w.node_tree.nodes['Background'].inputs[1]
S.render.bake.use_pass_direct=True; S.render.bake.use_pass_indirect=True; S.render.bake.use_pass_color=True; S.render.bake.margin=2
col=me.color_attributes.new('bk','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=col
N=len(me.loops); out={}
imgs={}
for n,(o,W,H) in dict(deck=(deck,1536,768),lawn=(lawn,1024,740)).items():
    im=bpy.data.images.new(n,W,H,float_buffer=True); nt=o.data.materials[0].node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; nt.nodes.active=t; imgs[n]=(o,im,W,H)
import time,sys
for k,gs in SETS.items():
    for l in bpy.data.objects:
        if l.type=='LIGHT': l.data.energy=base[l.name][1] if base[l.name][0] in gs else 0; l.hide_render=base[l.name][0] not in gs
    bk.default_value=.28 if k=='a' else 0
    for s in SCR: M[s].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=dict(led=2.2,ul=.8,ur=.8,rib=.4)[s] if k=='a' else 0
    for n in('kick','Lscr'): M[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
    t0=time.time()
    for ob in bpy.data.objects: ob.select_set(False)
    deck.hide_render=lawn.hide_render=False
    # the join's own deck top sits just below the map plane, so hide the maps while baking the set
    deck.hide_render=True
    A.select_set(True); bpy.context.view_layer.objects.active=A; C.samples=96
    bpy.ops.object.bake(type='DIFFUSE',target='VERTEX_COLORS')
    a=np.empty(N*4,'float32'); me.color_attributes['bk'].data.foreach_get('color',a); out['v'+k]=a.reshape(-1,4)[:,:3].copy(); print(k,'verts',time.time()-t0,flush=True)
    A.select_set(False); deck.hide_render=False
    for n,(o,im,W,H) in []:
        o.select_set(True); bpy.context.view_layer.objects.active=o; C.samples=64; bpy.ops.object.bake(type='DIFFUSE',target='IMAGE_TEXTURES'); o.select_set(False)
        p=np.empty(W*H*4,'float32'); im.pixels.foreach_get(p); out[n+k]=p.reshape(H,W,4)[...,:3].copy(); print(k,n,time.time()-t0,flush=True)
lv=np.empty(N,'int32'); me.loops.foreach_get('vertex_index',lv); co=np.empty(len(me.vertices)*3,'float32'); me.vertices.foreach_get('co',co); nr=np.empty(N*3,'float32'); me.corner_normals.foreach_get('vector',nr)
me.calc_loop_triangles(); tr=np.empty(len(me.loop_triangles)*3,'int32'); me.loop_triangles.foreach_get('loops',tr); tm=np.empty(len(me.loop_triangles),'int32'); me.loop_triangles.foreach_get('material_index',tm)
old=np.load('w/floors.npz'); out.update({k:old[k] for k in old.files})
np.savez('w/bake.npz',pos=co.reshape(-1,3)[lv],nrm=nr.reshape(-1,3),tri=tr.reshape(-1,3),mat=tm,**out)
json.dump(dict(mats=[m.name for m in me.materials],props=props),open('w/mats.json','w'))
print('done',flush=True)
