"""Bomen en struiken: CARLA-modellen (CC BY 4.0) -> game/data/treegeo.bin (dichtbij) en game/tex/imp*.webp (ver, 8 richtingen).
Draait met Blender als python-module: python bomen.py <map met uamesh.py en de uasset-bestanden> <game-map> [geo|imp]"""
import sys,os,json,struct,gzip,math,warnings; warnings.filterwarnings('ignore')
KIT,GAME=os.path.abspath(sys.argv[1]),os.path.abspath(sys.argv[2]); WAT=sys.argv[3] if len(sys.argv)>3 else 'alles'; os.chdir(KIT); sys.path.insert(0,KIT)
import numpy as np, bpy, uamesh as U
from PIL import Image,ImageFilter
V='ext/ue4/Static/Vegetation/'
# naam, model, bladfoto, schors, doelaantal driehoeken schors, extra bladkaarten (deel), maximale hoogte van het model in m, helderheid blad
S=[('eik','Trees/SM_Oak_L_v1','T_Oak_Leaf_d','T_Oak_Bark_d',2600,.55,.105),('linde','Trees/SM_Sassafras_01','T_Sassafras_Leaves_d','T_Sassafras_Trunk_d',1200,1.3,.100),('populier','Trees/SM_Acer_01','AcerSaccharum_Main_Leaf3_Summer_BaseColor','Acacia_Main_Trunk_BaseColor',2400,3.2,.120),('es','Trees/SM_Oak_L_v4','T_Oak_Leaf_d','T_Oak_Bark_d',2400,1.9,.125),
   ('den','Trees/SM_Pine_L_v1','T_Pine_Leaf_01_d','T_Pine_Bark_d',1800,.3,.060),('struik','Bushes/SM_Willow_Bush','PlatanusAcerifolia_Main_Leaf1_Summer_BaseColor','T_Willow_Trunk_d',500,.7,.085),('walnoot','Trees/SM_Wallnut_01','T_Walnut_Leaf_01_d','T_Beech_Trunk_d',300,2.6,.10),('cipres','Trees/SM_Cypress','T_Cypress_leaves_01_d','T_Cypress_Bark_d',200,.8,.055)]
rng=np.random.default_rng(7)
def delen(T,n):
    """samenhangende stukken: nummer per driehoek"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    g=coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),shape=(n,n)); return connected_components(g,directed=False)[1][T[:,0]]
def laad(f):
    m=U.static(V+f+'.uasset'); P=m['pos'].astype(float)/100*[1,-1,1]; T=m['iv'][m['tri']][:,::-1]; uv=m['uv'][0].astype(float); UV=(uv[m['tri']] if len(uv)>m['tri'].max() else uv.reshape(-1,3,2))[:,::-1].copy(); UV[...,1]=1-UV[...,1]
    nm=[a.split('/')[-1].split('.')[0] for a,_ in m['mats']]; blad=np.array([any(k in x for k in('Lea','lea')) for x in nm])[m['mat']]; return P,T,UV,blad
def bouw(sp):
    n,f,lt,bt,doel,extra,_=sp; P,T,UV,bl=laad(f); B=T[~bl]; z0=P[B].reshape(-1,3)[:,2].min(); H0=P[:,2].max()-z0; v=P[np.unique(B)]; voet=v[v[:,2]<z0+.03*H0].mean(0); P=P-[voet[0],voet[1],z0]
    if n=='walnoot': t=np.clip(P[:,2]/(.42*H0),0,1); u=np.unique(B); P[u,:2]*=(.38+.62*t*t*(3-2*t))[u,None]   # stam loopt in het model onderaan veel te breed uit
    # schors: kleine twijgjes weg, daarna vereenvoudigen
    k=delen(B,len(P)); Pb=P[B]; g=np.zeros(k.max()+1); lo=np.full((k.max()+1,3),1e9); hi=-lo
    for j in range(3): np.minimum.at(lo,k,Pb[:,j]); np.maximum.at(hi,k,Pb[:,j])
    g=np.linalg.norm(hi-lo,axis=1); ord_=np.argsort(-g); cnt=np.bincount(k,minlength=len(g)); keep=np.zeros(len(g),bool); s=0
    for c in ord_:
        if s>doel*4 and s>0: break
        keep[c]=True; s+=cnt[c]
    B2=B[keep[k]]; UB=UV[~bl][keep[k]]; me=bpy.data.meshes.new('s'); u,inv=np.unique(B2,return_inverse=True); me.from_pydata(P[u].tolist(),[],inv.reshape(-1,3).tolist()); l=me.uv_layers.new(); l.data.foreach_set('uv',UB.reshape(-1).astype(np.float32)); o=bpy.data.objects.new('s',me); bpy.context.scene.collection.objects.link(o)
    if len(B2)>doel:
        d=o.modifiers.new('d','DECIMATE'); d.ratio=doel/len(B2); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    for p in me.polygons: p.use_smooth=True
    me.calc_loop_triangles(); nt=len(me.loop_triangles); li=np.zeros(nt*3,int); me.loop_triangles.foreach_get('loops',li); vi=np.zeros(nt*3,int); me.loop_triangles.foreach_get('vertices',vi); co=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',co); no=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('normal',no); uvl=np.zeros(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',uvl); bpy.data.objects.remove(o)
    bark=dict(p=co.reshape(-1,3)[vi],n=no.reshape(-1,3)[vi],u=uvl.reshape(-1,2)[li])
    # blad: kaarten, plus gedraaide kopieen voor een vollere kroon
    L=T[bl]; ul=UV[bl]; k=delen(L,len(P)); nk=k.max()+1; q=P[L]; mid=np.zeros((nk,3)); c=np.bincount(k,minlength=nk); np.add.at(mid,k,q.mean(1)); mid/=np.maximum(c,1)[:,None]
    Q=[q]; W=[ul]; K=[k]; M=[mid]; e=extra; r=0
    while e>0:
        r+=1; kies=np.where(rng.random(nk)<min(1,e))[0]; e-=1; mk=np.isin(k,kies); a=rng.uniform(.9,2.2,nk)*rng.choice([-1,1],nk); b=rng.uniform(-.5,.5,nk); ca,sa=np.cos(a),np.sin(a); d=q[mk]-mid[k[mk]][:,None]; kk=k[mk]; x=d[...,0]*ca[kk,None]-d[...,1]*sa[kk,None]; y=d[...,0]*sa[kk,None]+d[...,1]*ca[kk,None]; z=d[...,2]*np.cos(b[kk,None])+x*np.sin(b[kk,None]); x=x*np.cos(b[kk,None])-d[...,2]*np.sin(b[kk,None]); verz=rng.normal(0,.05,(nk,3))*H0*[.35,.35,.25]; mm=mid*[1,1,1]+verz; Q.append(np.stack([x,y,z],-1)+mm[kk][:,None]); W.append(ul[mk]); K.append(kk+nk*r); M.append(mm)
    q=np.concatenate(Q); w=np.concatenate(W); k=np.concatenate(K); mid=np.concatenate(M); 
    # licht in de kroon: hoeveel blad zit er tussen deze kaart en de hemel
    lo=q.reshape(-1,3).min(0); hi=q.reshape(-1,3).max(0); N=22; cel=(hi-lo)/N; ar=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2; ij=np.clip(((q.mean(1)-lo)/cel).astype(int),0,N-1); D=np.zeros((N,)*3); np.add.at(D,tuple(ij.T),ar); D/=cel.prod(); from scipy.ndimage import gaussian_filter,map_coordinates; D=gaussian_filter(D,.8)
    dirs=[(0,0,1)]+[(math.cos(a)*c,math.sin(a)*c,s) for s,c,m in((.75,.66,6),(.3,.95,8),(-.15,.98,6)) for a in np.arange(m)/m*6.283]; vt=q.reshape(-1,3); A=np.zeros(len(vt)); G=np.zeros(1); st=cel.mean()*.8
    for d in dirs:
        d=np.array(d); wgt=.45+.55*max(0,d[2]); s=0
        for t in range(1,16): pos=(vt+d*st*t-lo)/cel-.5; s=s+map_coordinates(D,pos.T,order=1,mode='constant')*st
        A+=wgt*np.exp(-.55*s); G+=wgt
    A/=G; A=np.clip((A-np.percentile(A,3))/(np.percentile(A,97)-np.percentile(A,3)),0,1)**.8
    C=np.array([np.median(vt[:,0]),np.median(vt[:,1]),lo[2]+(hi[2]-lo[2])*.45]); ell=(hi-lo)/2; rad=(vt-C)/ell; rad/=np.linalg.norm(rad,axis=1)[:,None]+1e-6; fn=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-9; fn=np.repeat(fn,3,0); fn*=np.sign((fn*rad).sum(1))[:,None]+1e-9; nn=rad*.8+fn*.45+[0,0,.35]; nn/=np.linalg.norm(nn,axis=1)[:,None]
    blad=dict(p=vt,n=nn,u=w.reshape(-1,2),a=A,k=np.repeat(k,3)); H=np.percentile(vt[:,2],99.7); R=np.percentile(np.hypot(vt[:,0],vt[:,1]),98.5)
    # schors krijgt licht naar plek in de kroon
    pos=(bark['p']-lo)/cel-.5; s=0
    for t in range(1,14): s=s+map_coordinates(D,(pos+[0,0,t*.8]).T,order=1,mode='constant')*cel[2]*.8
    bark['a']=.35+.65*np.exp(-.5*s); print(n,'schors',len(bark['p'])//3,'blad',len(vt)//3,'kaarten',len(mid),'hoogte %.1f straal %.1f'%(H,R)); return bark,blad,H,R
def foto(n,licht=None,mx=512,rand=True):
    im=Image.open(f'boom/tex/{n}.png').convert('RGBA'); im.thumbnail((mx,mx),Image.LANCZOS) if licht else None
    a=np.asarray(im).astype(float)/255; al=a[...,3]; 
    if licht:
        lin=a[...,:3]**2.2; m=al>.5; g=lin[m]; l=(g@[.3,.6,.1]).mean(); lin=lin*licht/l; tint=np.array([.72,1.0,.34]) if 'Walnut' in n else np.array([.62,1.0,.26]); L=(lin@[.3,.6,.1])[...,None]; k=.75 if 'Walnut' in n else .45; lin=lin*(1-k)+L*tint/(tint@[.3,.6,.1])*k; a[...,:3]=np.clip(lin,0,1)**(1/2.2)
        gem=(a[...,:3][m]).mean(0); rgb=Image.fromarray((np.where(al[...,None]>.35,a[...,:3],gem)*255).astype(np.uint8)); bl=rgb.filter(ImageFilter.GaussianBlur(5)); a[...,:3]=np.where(al[...,None]>.35,a[...,:3],np.asarray(bl)/255.)
    return Image.fromarray((a*255).astype(np.uint8),'RGBA')
def geo(D):
    H=[];B=bytearray()
    for sp,(ba,bl,h,r) in zip(S,D):
        t=dict(name=sp[0],H=round(float(h),2),rad=round(float(r),2),m=[])
        for q in (ba,bl):
            p=q['p']/[r,r,h]; P=np.stack([p[:,0],p[:,2],-p[:,1]],1); N=np.stack([q['n'][:,0],q['n'][:,2],-q['n'][:,1]],1); us=float(np.abs(q['u']).max())+1e-6
            rec=np.zeros(len(P),dtype=[('p','<i2',3),('u','<i2',2),('n','i1',3),('a','u1')]); rec['p']=np.clip(np.round(P*20000),-32767,32767); rec['u']=np.round(q['u']/us*32767); rec['n']=np.round(N*127); rec['a']=np.round(np.clip(q['a'],0,1)*255); uq,ix=np.unique(rec,return_inverse=True); ord_=np.argsort(np.unique(ix,return_index=True)[1]); rk=np.empty(len(ord_),int); rk[ord_]=np.arange(len(ord_)); uq=uq[ord_]; ix=rk[ix.ravel()]
            while len(B)%4: B+=b'\0'
            o=len(B); B+=uq.tobytes(); 
            while len(B)%4: B+=b'\0'
            i=len(B); B+=ix.astype('<u4' if len(uq)>65535 else '<u2').tobytes(); t['m'].append(dict(nv=len(uq),ni=len(ix),v=o,i=i,us=us))
        H.append(t)
    h=json.dumps(H,separators=(',',':')).encode(); h+=b' '*(-(4+len(h))%4); d=struct.pack('<I',len(h))+h+bytes(B); open(GAME+'/data/treegeo.bin','wb').write(gzip.compress(d,9)); print('treegeo',len(d)//1000,'kB')
    tw=np.asarray(Image.open('boom/tex/T_Pine_Leaf_02_r.png').convert('RGBA').resize((512,512),Image.LANCZOS)).copy(); tw[...,:3]=(tw[...,:3].astype(float)/255*[104,88,72]).astype(np.uint8); g=Image.fromarray(tw,'RGBA'); a=np.asarray(g.getchannel('A').filter(ImageFilter.MaxFilter(3))).astype(int); tw[...,3]=np.clip(a,0,255); tw[tw[...,3]<9]=[96,80,66,0]; tw=Image.fromarray(tw,'RGBA'); os.makedirs('boom/png',exist_ok=True); tw.save('boom/png/twijg.png')
    # bladeren op een vel van 4x2 (laatste vak: kale twijgen), schors als stapel lagen; volgorde = LAAG in nature.js
    L=[sp for sp in S if sp[0]!='es']; vel=Image.new('RGBA',(2048,1024)); st=Image.new('RGB',(256,512*len(L)))
    for i,sp in enumerate(L): vel.paste(foto(sp[2],sp[6]).resize((512,512),Image.LANCZOS),(i%4*512,i//4*512)); st.paste(Image.open(f'boom/tex/{sp[3]}.png').convert('RGB').resize((256,512),Image.LANCZOS),(0,i*512))
    vel.paste(tw,(1536,512)); vel.save(f'{GAME}/tex/blad.webp',quality=88,method=6,exact=True); st.save(f'{GAME}/tex/bast.webp',quality=84,method=6)
def imp(D,px=256):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=False; sc.cycles.max_bounces=0; sc.cycles.transparent_max_bounces=48; sc.cycles.pixel_filter_type='BLACKMAN_HARRIS'; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=px; sc.render.image_settings.color_mode='RGBA'; sc.render.image_settings.file_format='PNG'
    cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=2; cam=bpy.data.objects.new('c',cd); sc.collection.objects.link(cam); sc.camera=cam; A=[Image.new('RGBA',(px*8,px*len(S))) for _ in range(3)]; ALLEEN=sys.argv[4:]; oud=['imp','imp_n','imp_kaal']
    if ALLEEN: A=[Image.open(f'{GAME}/tex/{n}.webp').convert('RGBA') for n in oud]
    def mat(img,attr,alpha):
        m=bpy.data.materials.new('m'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); out=t.nodes.new('ShaderNodeOutputMaterial'); em=t.nodes.new('ShaderNodeEmission'); at=t.nodes.new('ShaderNodeAttribute'); at.attribute_name=attr; mx=t.nodes.new('ShaderNodeMixShader'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(em.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],out.inputs[0]); mx.inputs[0].default_value=1
        if img: 
            i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(img,check_existing=True)
            if attr=='ao': mu=t.nodes.new('ShaderNodeMix'); mu.data_type='RGBA'; mu.blend_type='MULTIPLY'; mu.inputs[0].default_value=1; t.links.new(i.outputs[0],mu.inputs[6]); t.links.new(at.outputs[0],mu.inputs[7]); t.links.new(mu.outputs[2],em.inputs[0])
            else: t.links.new(at.outputs[0],em.inputs[0])
            if alpha: g=t.nodes.new('ShaderNodeMath'); g.operation='GREATER_THAN'; g.inputs[1].default_value=.42; t.links.new(i.outputs[1],g.inputs[0]); t.links.new(g.outputs[0],mx.inputs[0])
        return m
    os.makedirs('boom/png',exist_ok=True); foto_=lambda n,l,u: (foto(n,l).save(u) if not os.path.exists(u) else None,os.path.abspath(u))[1]; 0
    for si,(sp,(ba,bl,h,r)) in enumerate(zip(S,D)):
        if ALLEEN and sp[0] not in ALLEEN: continue
        p=np.concatenate([ba['p'],bl['p']])/[r,r,h/2]-[0,0,1]; nb=len(ba['p'])//3; nt=len(p)//3; me=bpy.data.meshes.new('b'); me.from_pydata(p.tolist(),[],np.arange(len(p)).reshape(-1,3).tolist()); l=me.uv_layers.new(); l.data.foreach_set('uv',np.concatenate([ba['u'],bl['u']]).astype(np.float32).ravel()); ao=np.concatenate([ba['a'],.22+.95*bl['a']]); a=me.attributes.new('ao','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[ao,ao,ao,np.ones(len(ao))].astype(np.float32).ravel()); nv=me.attributes.new('nv','FLOAT_COLOR','POINT'); n=np.concatenate([ba['n'],bl['n']])
        bi=os.path.abspath(f'boom/tex/{sp[3]}.png'); li=foto_(sp[2],sp[6],f'boom/png/{sp[0]}.png'); ms=[mat(bi,'ao',0),mat(li,'ao',1),mat(bi,'nv',0),mat(li,'nv',1),mat(os.path.abspath('boom/png/twijg.png'),'ao',1)]
        for m in ms: me.materials.append(m)
        ob=bpy.data.objects.new('b',me); sc.collection.objects.link(ob); mi=np.r_[np.zeros(nb),np.ones(nt-nb)].astype(int)
        for k in range(8):
            g=k/8*2*math.pi; cam.location=(math.sin(g)*6,-math.cos(g)*6,0); cam.rotation_euler=(math.pi/2,0,g); re=np.array([math.cos(g),math.sin(g),0]); na=np.array([math.sin(g),-math.cos(g),0]); c=np.c_[n@re,n[:,2],n@na]*.5+.5; nv.data.foreach_set('color',np.c_[c,np.ones(len(c))].astype(np.float32).ravel())
            for j,(off,vt) in enumerate(((0,'Standard'),(2,'Raw'),(None,'Standard'))):
                me.polygons.foreach_set('material_index',np.where(mi>0,4,0) if off is None else mi+off); me.update(); sc.view_settings.view_transform=vt; f=os.path.abspath('boom/png/_r.png'); sc.render.filepath=f; bpy.ops.render.render(write_still=True); A[j].paste(Image.open(f).convert('RGBA'),(k*px,si*px))
        bpy.data.objects.remove(ob); print('impostor',sp[0],flush=True)
    for j,nm in enumerate(('imp','imp_n','imp_kaal')):
        a=np.asarray(A[j]).astype(float); al=a[...,3:]/255
        if j==1: a=a[...,:3]*(al>0)+(1-(al>0))*[128,160,230]; Image.fromarray(a.astype(np.uint8)).save(f'{GAME}/tex/{nm}.webp',quality=86,method=6); continue
        # kleur doorlopen tot buiten de rand, anders krijgen verre bomen een donkere zoom
        rgb=Image.fromarray((a[...,:3]*(al>.05)).astype(np.uint8)); w=Image.fromarray(((al[...,0]>.05)*255).astype(np.uint8)); x=np.asarray(rgb.filter(ImageFilter.GaussianBlur(6))).astype(float); y=np.asarray(w.filter(ImageFilter.GaussianBlur(6))).astype(float)[...,None]/255; vul=np.where(y>.01,x/np.maximum(y,.01),[60,75,40]); a[...,:3]=np.where(al>.05,a[...,:3],np.clip(vul,0,255)); Image.fromarray(a.astype(np.uint8),'RGBA').save(f'{GAME}/tex/{nm}.webp',quality=88,method=6)
bpy.ops.wm.read_factory_settings(use_empty=True); D=[bouw(s) for s in S]
if WAT in('geo','alles'): geo(D)
if WAT in('imp','alles'): imp(D)
