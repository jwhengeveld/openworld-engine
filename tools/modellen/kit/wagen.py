"""Voertuig bouwen: vt/<naam>.npz -> game/data/w_<naam>.bin + game/tex/w_<naam>_{c,n,m}.webp"""
import sys,os,json,numpy as np,re,time
S='WERKMAP'; sys.path[:0]=[S,S+'/kit']; os.chdir(S)
import uamesh,kit
from PIL import Image
GAME=os.environ.get('UIT','../../game')
# klassen: 0 effen, 1 textuur, 2 lak, 3 lak+textuur(masker), 4 glas, 5 lampglas, 6 lamp, 7 kenteken, 8 lamptextuur, 9 zwaailicht, 10 band
def wit(c): # gele vlakken op de brandweerauto worden wit
    f=c.astype('f4')/255; y=np.clip((f[...,1]-f[...,2]*1.3-.12)*4,0,1)*np.clip((f[...,0]-.35)*4,0,1)*np.clip((f[...,1]/np.maximum(f[...,0],.01)-.42)*6,0,1); w=np.stack([np.clip(f[...,0]*.95+.03,0,1)]*3,-1); return np.round((f+(w-f)*y[...,None])*255).astype(np.uint8)
OV=dict( # per voertuig: naam-regex -> aanpassing; fn = (voor, achter) lampsoort
 isetta=[(r'^White$',dict(cls='flat',col=(.80,.79,.74),rough=.28))], t2=[(r'^White$',dict(cls='flat',col=(.80,.79,.74),rough=.28))],
 mini=[(r'^White$',dict(cls='flat',col=(.80,.79,.76),rough=.28))], oma=[(r'^White$',dict(cls='flat',col=(.022,.022,.024),rough=.3))],
 patrol=[(r'Ligth',dict(cls='light')),(r'Vh_Car_Lights_Mat',dict(tex={'d':'/Game/Carla/Static/Car/4Wheeled/Nissan_Patrol/Texturas/Vh_Car_Lights/Vh_Car_Lights','n':'/Game/Carla/Static/Car/4Wheeled/Nissan_Patrol/Texturas/Vh_Car_NissanPatrolST_LightFrontMat_Normal/Vh_Car_NissanPatrolST_LightFrontMat_Normal'}))],
 race=[(r'Wheel',dict(gat=1)),(r'NewMat',dict(cls='paint',inv=1))], cross=[(r'Wheel',dict(gat=1)),(r'CrossbikeBody',dict(cls='paint',tex={}))], vespa=[(r'VespaBOdy',dict(cls='paint',tex={}))],
 brand=[(r'BodyWokr',dict(fix=wit))],
 gran=[(r'BmwGrandTourier_Mat',dict(cls='lamp',fn=(4,1),tex={})),(r'GrillMat',dict(col=(.03,.03,.032),rough=.35))], prius=[(r'OrangeMetal',dict(cls='lamp',fn=(3,1))),(r'^Skyblue$',dict(cls='flat',col=(.02,.12,.45),rough=.25))],
 tesla=[(r'MI_CarLightGlass',dict(cls='glass')),(r'MI_CarGlass',dict(cls='lglass'))])
SIZE=dict(c3=512,leon=512,a2=512,gran=512,mini=512,patrol=512,prius=512,isetta=256,t2=512,tt=512,ambu=2048,brand=2048,fuso=2048,sprinter=1024,hgv=1024,cola=1024,vespa=512,oma=256,race=512,cross=512,harley=512)
TRI=dict(bus=36000,sprinter=30000,ambu=32000,brand=36000,hgv=30000,fuso=36000,merc=30000,mini21=30000,t221=26000)
KT=dict(gran=((2.26,.34),(-2.2,.86))) # kentekens die in het bronmodel ontbreken
SCALE=dict(fuso=.66)
def tim(q=[time.time()]): t=time.time()-q[0]; q[0]=time.time(); return '%.1fs'%t
def imgs(m):
    """bronbeelden van een materiaal als gelijke formaten: c (rgb), n (nx,ny,ruw), m (metaal, lakmasker, ao)"""
    t=m['tex']; Q={k:uamesh.tex(uamesh.loc(v)) for k,v in t.items() if v and uamesh.loc(v)}; nm=lambda k:k in Q and 'Normalmap' in str(Q[k][1].get('CompressionSettings')); L={k:v[0] for k,v in Q.items()}
    if nm('d') and not nm('n'): a,b=L.get('d'),L.get('n'); L.pop('d',0); L.pop('n',0); L['n']=a; L.update({'d':b} if b else {})
    elif 'n' in Q and not nm('n') and 'd' not in Q: L['d']=L.pop('n')
    W=max(i.width for i in L.values()); H=max(i.height for i in L.values()); W,H=min(W,2048),min(H,2048); z=lambda i,md:np.asarray(i.convert(md).resize((W,H),Image.LANCZOS) if i.size!=(W,H) else i.convert(md))
    d=z(L['d'],'RGBA') if 'd' in L else None; c=d[...,:3] if d is not None else np.tile(np.round(255*np.array([12.92*v if v<.0031308 else 1.055*v**(1/2.4)-.055 for v in m['col']])).astype(np.uint8),(H,W,1)); n=z(L['n'],'RGB') if 'n' in L else np.full((H,W,3),128,np.uint8); o=z(L['o'],'RGB') if 'o' in L else np.stack([np.full((H,W),255),np.full((H,W),int(m['rough']*255)),np.full((H,W),int(m['metal']*255))],2).astype(np.uint8)
    mask=d[...,3] if (d is not None and m['cls']=='paint') else np.full((H,W),255 if m['cls']=='paint' else 0,np.uint8)
    if m.get('gat'): mask=d[...,3]
    if m.get('inv'): mask=255-mask
    if 'fix' in m: c=m['fix'](c.copy())
    if m['cls'] in('light',): o=np.stack([o[...,0],np.full((H,W),40,np.uint8),np.zeros((H,W),np.uint8)],2)
    return dict(c=c,n=np.stack([n[...,0],n[...,1],o[...,1]],2),m=np.stack([o[...,2],mask,o[...,0]],2))
def plate(P,T,q,front,rays):
    """echt Nederlands kenteken van 52 x 11 cm op de plek van het oude"""
    p=P[T[q]].reshape(-1,3) if not isinstance(q,tuple) else np.array([[q[0],q[1]-.05,-.26],[q[0],q[1]+.05,.26]]); c=(p.min(0)+p.max(0))/2; w,h=.52,.11; s=1 if front else -1; g=np.stack(np.meshgrid(np.linspace(-w/2,w/2,9),np.linspace(-h/2,h/2,5)),-1).reshape(-1,2); o=np.stack([np.full(len(g),c[0]+s*1.),c[1]+g[:,1],c[2]+g[:,0]],1); d=rays.dist(o,np.tile([-s,0.,0.],(len(o),1)),1.4); X=np.where(d<1.39,o[:,0]-s*d,np.nan)
    a=np.nanmax(X*s) if np.isfinite(X).any() else c[0]*s; a=min(a,(p[:,0]*s).max()+.03); x=s*(a+.006); y0,y1=c[1]-h/2,c[1]+h/2
    V=np.array([[x,y1,c[2]+s*w/2],[x,y0,c[2]+s*w/2],[x,y0,c[2]-s*w/2],[x,y1,c[2]-s*w/2]]); U=np.array([[0,0],[0,1],[1,1],[1,0.]]); F=np.array([[0,1,2],[0,2,3]])
    e=np.cross(V[1]-V[0],V[2]-V[0]); 
    if e[0]*s<0: F=F[:,::-1]
    return V,np.tile([s,0,0.],(4,1)),U,F
MID=dict(bus=6000,hgv=9500,brand=9500,cola=9500,oma=5000,cross=4500,race=4000,vespa=5000,harley=6000,ninja=5000,yamaha=5000); VER=dict(oma=900,cross=800,race=800,vespa=1000)
def build(v,prev=False):
    tim(); A=np.load(f'vt/{v}.npz'); J=json.load(open(f'vt/{v}.json')); P,N,UV,T,TM,B=[A[k].astype('f8') if k in('P','N','UV') else A[k] for k in('P','N','UV','T','TM','B')]; M=J['mats']; BN=J['bones']
    for r,o in OV.get(v,[]):
        for m in M:
            if re.search(r,m['name']): m.update(o); m['tex']=m['tex'] if o.get('cls')!='flat' else {}
    # normalen die tegen de draairichting in wijzen omkeren
    fn_=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); bad=(fn_*N[T].mean(1)).sum(1)<-.05*np.linalg.norm(fn_,axis=1)
    if bad.any(): t=T[bad]; T=T.copy(); T[bad]=np.arange(t.size).reshape(-1,3)+len(P); P=np.r_[P,P[t].reshape(-1,3)]; UV=np.r_[UV,UV[t].reshape(-1,2)]; B=np.r_[B,B[t].ravel()]; N=np.r_[N,-N[t].reshape(-1,3)]
    # schaal en wielen
    wi=[i for i,(n,_) in enumerate(BN) if re.match(r'Wheel_(Front|Rear|Middle)|FrontWheelGeo|RearWheelGeo',n)]; k=SCALE.get(v,1); P=P*k; used=np.unique(T); mu=np.zeros(len(P),bool); mu[used]=True
    W=[]; part=np.zeros(len(P),int)
    if any((B==i).any() for i in wi):
        base=min(P[(B==i)&mu][:,1].min() for i in wi if ((B==i)&mu).any()); P[:,1]-=base
    for i in wi:
        q=(B==i)&mu
        if not q.any(): continue
        lo,hi=P[q].min(0),P[q].max(0); r=(hi[1]-lo[1])/2; n=BN[i][0]; W.append(dict(c=[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2],r=r,w=hi[2]-lo[2],f=int('Front' in n))); part[q]=len(W)
    mid=(P[mu].min(0)+P[mu].max(0))/2
    extra={}
    # extra botten bij fietsen: stuur en trappers
    for i,(n,_) in enumerate(BN):
        if n in('HandlerGeo',): part[B==i]=20; extra['stuur']=[round(float(x)*k,4) for x in BN[i][1]]
        if 'Pedal' in n: part[B==i]=21
        if n=='PedalsGeo' and (B==i).any(): q=P[(B==i)&mu]; extra['trap']=[round(float(x),4) for x in (q.min(0)+q.max(0))/2]
    # kenteken vervangen
    cl=np.array([m['cls'] for m in M]); tc=cl[TM]; R=kit.Rays(P,T[(tc!='plate')]); add=[]
    for f in(1,0):
        q=(tc=='plate')&((P[T].mean(1)[:,0]>mid[0])==bool(f))
        if v=='bus': continue
        if q.any() and v not in('isetta',) or (q.any() and f): add.append(plate(P,T,q,f,R))
        elif v in KT: add.append(plate(P,T,KT[v][1-f],f,R))
    keep=(tc!='plate')|(v=='bus'); T,TM=T[keep],TM[keep]; tc=tc[keep]; pm=next((i for i,m in enumerate(M) if m['cls']=='plate'),None)
    if pm is None and add: pm=len(M); M.append(dict(name='kenteken',tex={},col=(.8,.5,.02),rough=.3,metal=0,cls='plate')); cl=np.array([m['cls'] for m in M])
    for V,n,u,F in add: T=np.r_[T,F+len(P)]; TM=np.r_[TM,np.full(len(F),pm)]; P=np.r_[P,V]; N=np.r_[N,n]; UV=np.r_[UV,u]; part=np.r_[part,np.zeros(4,int)]
    tc=cl[TM]
    ok=kit.area(P,T)>1e-9; T,TM,tc=T[ok],TM[ok],tc[ok]
    # wat is te zien: met dicht glas (buitenkant) en door het glas heen (interieur)
    gl=np.isin(tc,['glass','lglass']); st=.011 if P[:,0].max()-P[:,0].min()<5.5 else .016
    a=kit.seen(P,T,200,st); Tq=T[~gl]; b=np.zeros(len(T),bool); b[np.where(~gl)[0]]=kit.seen(P,Tq,200,st,lo=.02,seed=5); ext=a; vis=a|b; n0=len(T)
    T,TM,tc,ext,gl=T[vis],TM[vis],tc[vis],ext[vis],gl[vis]; print(v,n0,'zichtbaar',len(T),'buiten',ext.sum(),tim())
    # textuuratlas
    tex=[i for i,m in enumerate(M) if (m['tex'].get('d') or m['tex'].get('o') or (m['tex'].get('n') and m['cls']=='paint')) and m['cls'] in('tex','paint','light','flat') and (TM==i).any()]
    for i in tex:
        if M[i]['cls']=='flat': M[i]['cls']='tex'
    cl=np.array([m['cls'] for m in M]); tc=cl[TM]; size=SIZE.get(v,1024); C=np.zeros((len(T),3,2)); at=None
    if tex: C,at,inf=kit.atlas(P,T,UV,TM,tex,size,lambda i:imgs(M[i]),pad=2 if size<512 else 3); print('   atlas',size,inf,tim())
    q=np.isin(tc,['plate','beeld','led']); C[q]=UV[T[q]]
    # omgevingsschaduw: vast deel met alles, wielen alleen met zichzelf
    P3,N3=P[T].reshape(-1,3),N[T].reshape(-1,3); bp=part[T].reshape(-1); key,ix=np.unique(np.round(np.c_[P3*2000,N3*40]).astype(int),axis=0,return_index=True)[:2]; _,iv=np.unique(np.round(np.c_[P3*2000,N3*40]).astype(int),axis=0,return_inverse=True); iv=iv.ravel(); solid=~np.isin(tc,['glass','lglass','lamp'])
    ao=kit.ao(P3[ix],N3[ix],P,T[solid],64)[iv]
    wh=(bp>=1)&(bp<=8)
    if wh.any():
        for w in range(1,len(W)+1):
            z=bp==w
            if not z.any(): continue
            c=W[w-1]; rr=np.hypot(P3[z][:,0]-c['c'][0],P3[z][:,1]-c['c'][1]); s=np.sign(P3[z][:,2]-c['c'][2]); kb=(np.clip(rr/c['r']*7,0,7).astype(int)*2+(s>0)); m_=np.bincount(kb,ao[z],16)/np.maximum(np.bincount(kb,minlength=16),1); ao[z]=m_[kb]*.55+ao[z]*.45*1.0
    print('   ao',tim())
    # hoekpuntgegevens
    K={'flat':0,'tex':1,'paint':2,'glass':4,'lglass':5,'lamp':6,'plate':7,'light':8,'siren':9,'beeld':11,'led':12}; col=np.array([m['col'] for m in M]); ro=np.array([m['rough'] for m in M]); me=np.array([m['metal'] for m in M]); kc=np.array([K[m['cls']] if not(m['cls']=='paint' and i in tex) else 3 for i,m in enumerate(M)]); kc=np.array([9 if re.search(r'siren',m['name'],re.I) else 10 if m.get('gat') else k_ for m,k_ in zip(M,kc)])
    tt=np.repeat(TM,3); cc=np.sqrt(np.clip(col[tt],0,1)); kk=kc[tt].copy()
    # lampen: soort uit de plek in de lamptextuur (CARLA-indeling) en voor/achter
    lam=kk==6; lu=UV[T].reshape(-1,3,2).mean(1); lx=P[T].mean(1)[:,0]>mid[0]; u,vv=lu[:,0]%1,lu[:,1]%1; bl=(u>.5)&(u<.77)&(vv>.14)&(vv<.47); fn=np.where(bl,3,np.where(lx,np.where((u>.5)&(vv>.5),4,5),np.where(vv<.2,2,np.where(vv>.6,1,np.where((u>.33)&(vv<.36),3,1))))); fn=np.repeat(fn,3); 
    for i,m in enumerate(M):
        if 'fn' in m: z=tt==i; fn[z]=np.where(np.repeat(lx,3)[z],m['fn'][0],m['fn'][1])
    LC=np.array([[.6,.6,.6],[.35,.01,.008],[.40,.012,.01],[.55,.20,.02],[.85,.87,.9],[.85,.87,.9]])**.5; cc[lam]=LC[fn[lam]]
    ex=np.zeros(len(tt),int); ex[lam]=fn[lam]; ln=lambda c:np.where(np.repeat(lx,3),4,2); g8=np.isin(kk,[5,8]); ex[g8]=np.where(np.repeat(lx,3)[g8],4,1); ex[kk==7]=np.where(np.repeat(lx,3)[kk==7],1,0)
    A_=np.c_[C.reshape(-1,2),cc,ro[tt],me[tt],kk,ex,ao,np.where(bp==0,0,bp),np.repeat(ext,3)] # 0-1 uv,2-4 kleur,5 ruw,6 metaal,7 klasse,8 functie,9 ao,10 deel,11 buiten
    TT=np.arange(len(tt)).reshape(-1,3); TT,ok,(P4,N4,A4)=kit.weld(TT,P3,N3,A_,tol=[3000,60,np.array([4096,4096,60,60,60,40,40,1,1,30,1,1])]); TT=TT[ok]; ext=ext[ok]; gl=gl[ok]
    N4=N4/np.maximum(np.linalg.norm(N4,axis=1,keepdims=True),1e-9)
    # detailniveaus
    at_=np.c_[N4,A4[:,0:2]*3,A4[:,2:5],A4[:,7]*.5]; w=[.35]*3+[1.]*2+[.4]*3+[1.]; L0=TRI.get(v,24000); o=[]; opa=TT[~gl]; eo=ext[~gl]; ng=len(TT)-len(opa)
    l0,s0=kit.lods(P4,at_,w,opa,[L0],[.02],[['Prune']]); lg,_=kit.lods(P4,at_,w,TT[gl],[2500],[.01]) if gl.any() else ([np.zeros((0,3),int)],'')
    base=np.r_[opa[eo],TT[gl]]; cp=(A4[:,7]*16+A4[:,8])*32+A4[:,10]; pk=np.unique(np.round(P4*2000).astype(int),axis=0,return_inverse=True)[1].ravel(); mn=np.full(pk.max()+1,1e9); mxx=np.full(pk.max()+1,-1.); np.minimum.at(mn,pk,cp); np.maximum.at(mxx,pk,cp); prot=np.where(mxx[pk]>mn[pk],2,0)
    wl=(A4[base[:,0],10]>=1)&(A4[base[:,0],10]<=8); nw=max(1,len(W)); aw=[.10]*3+[.25]*2+[.12]*3+[.3]; wm=[]; 
    lb,s1=kit.lods(P4,at_,aw,base[~wl],[MID.get(v,8000),VER.get(v,2000)],[.010,.035],[['Abs','Prune','Permissive'],['Abs','Prune','Permissive']],lock=prot)
    lw,s2=kit.lods(P4,at_,aw,base[wl],[380*nw,110*nw],[.006,.02],[['Abs','Prune','Permissive']]*2,lock=prot) if wl.any() else ([base[:0]]*2,'')
    lo=[np.r_[lb[0],lw[0]],np.r_[lb[1],lw[1]]]; print('   lod',s0,'|',s1,'|',s2,'glas',len(lg[0]),tim())
    G=kit.NGM(naam=v,**extra,wiel=[dict(c=[round(x,4) for x in w['c']],r=round(w['r'],4),w=round(w['w'],3),f=w['f']) for w in W],lo=P4.min(0).round(3).tolist(),hi=P4.max(0).round(3).tolist(),tex=size if tex else 0)
    for nm,F in(('0',l0[0]),('g',lg[0]),('1',lo[0]),('2',lo[1])):
        if not len(F): continue
        F2,od=kit.order(F,len(P4)); a=A4[od]
        G.mesh(nm,P4[od],F2,dict(n=(np.round(N4[od]*127),8),u=(np.clip(np.round(a[:,:2]*65535),0,65535),16),c=(np.round(np.c_[a[:,2:5],a[:,5]]*255),8),k=(np.c_[a[:,7]*16+a[:,8],a[:,10],np.round(a[:,6]*255),np.round(a[:,9]*255)],8)))
    raw,gz=G.save(f'{GAME}/data/w_{v}.bin'); ts=0
    if at:
        Image.fromarray(at['c']).save(f'{GAME}/tex/w_{v}_c.webp',quality=86,method=6); Image.fromarray(at['n']).save(f'{GAME}/tex/w_{v}_n.webp',quality=90,method=6); Image.fromarray(at['m']).resize((size//2,size//2),Image.BOX).save(f'{GAME}/tex/w_{v}_m.webp',quality=88,method=6); ts=sum(os.path.getsize(f'{GAME}/tex/w_{v}_{k}.webp') for k in 'cnm')
    print('   ',{m['n']:(m['i']//3,m['v']) for m in G.h['m']},'%.0f KB bin, %.0f KB beeld'%(gz/1024,ts/1024),tim())
if __name__=='__main__':
    for v in sys.argv[1:]: build(v)
