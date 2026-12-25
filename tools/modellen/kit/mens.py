# Rocketbox-figuren en bewegingen omzetten naar spelbestanden: python kit/mens.py fig <naam=kort> ... | bew
import sys,os,glob,json,gzip,struct,numpy as np,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import kit
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import uniform_filter
R='ROCKETBOX/Assets/'; MV='WERKMAP/mv/'; GAME='../../game'
def lab(c): # sRGB 0..1 -> Lab
    c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); x=c@np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]]).T/np.array([.9505,1,1.089]); f=np.where(x>.008856,np.cbrt(np.maximum(x,1e-9)),7.787*x+16/116); return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def tga(n,k,sz):
    f=glob.glob(R+f'Avatars/*/{n}/Textures/*_{k}.tga') or glob.glob(R+f'Avatars/*/{n}/Textures/*_{k}_*.tga'); return Image.open(f[0]).resize(sz,Image.LANCZOS if k!='x' else 0) if f else None
def groen(nm): # is het groene kanaal omgekeerd? (rotatievrijheid van het normaalveld)
    a=np.asarray(nm.convert('RGB').resize((1024,1024),Image.BOX)).astype('f4')/127.5-1; x,y=a[...,0],a[...,1]; dy=lambda f:f[2:,1:-1]-f[:-2,1:-1]; dx=lambda f:f[1:-1,2:]-f[1:-1,:-2]; # v wijst omhoog: d/dv = -d/drij
    A,B=dy(x),dx(y); m=(np.abs(A)+np.abs(B))<.5; return np.abs(-A-B)[m].mean(),np.abs(-A+B)[m].mean()
def fig(n,kort,W=768):
    t0=time.time(); D=np.load(MV+f'a_{n}.npz',allow_pickle=True); P,N,UV,V,T,mi,Wg=D['P'],D['N'],D['UV'],D['V'],D['T'],D['mi'],D['W']; ms=[str(m) for m in D['ms']]; H=D['H'].copy(); 
    kl=np.array([1 if 'head' in m else 2 if 'opacity' in m else 0 for m in ms]); tk=kl[mi]; P=P.copy(); 
    # vloer op 0
    y0=np.percentile(P[:,1],.05); P[:,1]-=y0; H[:,1]-=y0; EY=D['EY'].copy(); EY[:,1]-=y0
    h2=W//2; S=lambda k,sz:tga(n,k,sz); C=Image.new('RGB',(W,W+h2)); Nn=Image.new('RGB',(W,W+h2),(128,128,150)); Mk=Image.new('L',(W,W+h2),0)
    bc=S('body_color',(W,W)).convert('RGB'); hc=S('head_color',(h2,h2)).convert('RGB'); C.paste(bc,(0,0)); C.paste(hc,(0,W)); oc=S('opacity_color',(h2,h2))
    if oc is not None:
        o=np.asarray(oc.convert('RGBA')).astype('f4'); a=o[...,3]/255; c=o[...,:3]/255; w=np.clip(a*1.6-.3,0,1); cc=c*w[...,None]; ww=w.copy()
        for r in(2,4,8,16,40): # kleur naar buiten laten uitlopen
            k=lambda z:uniform_filter(z,2*r+1,mode='constant'); bw=k(ww); bcx=np.stack([k(cc[...,i]) for i in range(3)],-1); q=ww<.02; cc=np.where(q[...,None],bcx,cc); ww=np.where(q,bw,ww)
        C.paste(Image.fromarray((np.clip(cc/np.maximum(ww,1e-5)[...,None],0,1)*255).astype('u1')),(h2,W)); Mk.paste(Image.fromarray(np.clip(a*255,0,255).astype('u1')),(h2,W))
    info=[]
    for k,pos,sz in(('body',(0,0),W),('head',(0,W),h2)):
        nm=tga(n,k+'_normal',(2048,2048)); g1,g2=groen(nm); inv=g2<g1; sp=S(k+'_specular',(sz,sz)); a=np.asarray(nm.convert('RGB').resize((sz,sz),Image.BOX)).astype('f4'); info.append(round(float(g1/g2),2))
        if inv: a[...,1]=255-a[...,1]
        s=np.asarray(sp.convert('L')).astype('f4')/255 if sp is not None else np.zeros((sz,sz)); a[...,2]=np.clip((.94 if k=='body' else .80)-s**.75*(.75 if k=='body' else .55),.22,.96)*255; Nn.paste(Image.fromarray(a.astype('u1')),pos)
    # kledingzones: 0 geen, 110 boven, 220 onder
    hu=UV[T[tk==1]]; bl=np.asarray(tga(n,'body_color',(512,512)).convert('RGB')).astype('f4')/255; hl=np.asarray(tga(n,'head_color',(512,512)).convert('RGB')).astype('f4')/255
    vz=Wg.argmax(1)[V]; z=np.where((vz>=20)&(vz%4!=2)&(vz%4!=3),2,np.where((vz<=4)|np.isin(vz,[6,7,8,13,14,15]),1,0)); z=np.where(vz==0,3,z); z=np.where(np.isin(vz,[20,21,24,25]),2,z); z=np.where(np.isin(vz,[22,23,26,27]),0,z); lz=Image.new('L',(512,512),0); dr=ImageDraw.Draw(lz)
    for t in T[tk==0]:
        q=np.sort(z[t])[1]; u=UV[t]; dr.polygon([(float(a%1.00001)*512,float(1-b)*512) for a,b in u],fill=int(q),outline=int(q))
    lz=np.asarray(lz).copy(); eye=(EY[0]+EY[1])/2; fv=np.where((np.abs(P[:,0]-eye[0])<.12)&(np.abs(P[:,1]-eye[1]+.055)<.03)&(np.abs(P[:,2])<.05))[0]; hv=np.isin(V,fv); hl_=np.zeros(len(V),bool); hl_[T[tk==1].ravel()]=True; q=np.where(hv&hl_)[0]; uu=UV[q]; huid=np.median(lab(hl[np.clip((1-uu[:,1])*512,0,511).astype(int),np.clip(uu[:,0]*512,0,511).astype(int)]),0) if len(q) else np.array([65,15,20.])
    L=lab(bl); sk=(np.hypot(L[...,1]-huid[1],L[...,2]-huid[2])<11)&(np.abs(L[...,0]-huid[0])<26); # huid alleen waar hij aaneengesloten is
    sk=np.asarray(Image.fromarray((sk*255).astype('u1')).filter(ImageFilter.BoxBlur(4)))>140; z2=np.where(sk,0,lz); med=lambda k:np.median(L[z2==k],0) if (z2==k).sum()>400 else None; b,o_=med(1),med(2)
    if b is None: b=np.array([50,0,0.])
    if o_ is None: o_=np.array([-99,99,99.])
    q=z2==3; d1=np.linalg.norm(L-b,axis=-1); d2=np.linalg.norm(L-o_,axis=-1); z2=np.where(q,np.where(d1<d2,1,2),z2); jurk=np.linalg.norm(b-o_)<9
    if jurk: z2=np.where(z2==2,1,z2)
    lum=[];zo=[]
    for k in(1,2):
        q=z2==k; a=(lin(bl[q])@[.2126,.7152,.0722]).mean() if q.sum()>400 else 0; sp_=L[q][:,1:].std() if q.sum()>400 else 99; lum.append(round(float(a),4)); zo.append(round(float(sp_),1))
    zm=np.where(z2==1,110,np.where(z2==2,220,0)).astype('u1'); zm=Image.fromarray(zm).filter(ImageFilter.ModeFilter(5)).resize((W,W),0); Mk.paste(zm,(0,0))
    # hoekpunten
    u=UV%1.00001; v=1-UV[:,1]; tcl=np.zeros(len(V),int); 
    for k in(0,1,2): tcl[T[tk==k].ravel()]=k
    U=np.where((tcl==0)[:,None],np.c_[u[:,0],v*2/3],np.where((tcl==1)[:,None],np.c_[u[:,0]*.5,2/3+v/3],np.c_[.5+u[:,0]*.5,2/3+v/3])); U=np.clip(U,0,1); oog=D['oog'][V]>.5; tcl[oog]=3
    A=np.c_[N,U,tcl,D['kaak'][V],D['knip'][V],Wg[V]]; PV=P[V]; T2,ok,(P4,N4,A4)=kit.weld(T,PV,N,A[:,3:],tol=[20000,60,np.array([8192,8192,1,20,20]+[40]*28)]); T2=T2[ok]; N4/=np.maximum(np.linalg.norm(N4,axis=1,keepdims=True),1e-9)
    so=T2[(A4[T2[:,0],2]!=2)]; aov=kit.ao(P4,N4,P4,so,96,mx=.5,ground=None,fall=.16); aov=np.where(A4[:,2]==2,np.maximum(aov,.55),aov)
    wt=A4[:,5:]; ix=np.argsort(-wt,1)[:,:4]; ww=np.take_along_axis(wt,ix,1); ww/=ww.sum(1,keepdims=True); wi=np.round(ww*255).astype(int); wi[:,0]+=255-wi.sum(1); ix=np.where(wi>0,ix,0)
    at=np.c_[N4,A4[:,:2]*3,A4[:,2]*1.,aov,wt[:,:22]]; w=[.02]*3+[.05]*2+[.05,.02]+[.015]*22; at=at[:,:29]; w=w[:29]
    base=T2; h_=A4[base[:,0],2]==2; l1,s1=kit.lods(P4,at,w,base,[3300],[.0022],[['Abs','Prune']]); l2,s2=kit.lods(P4,at,w,l1[0],[1150],[.006],[['Abs','Prune']]) # haar mee
    G=kit.NGM(naam=kort,H=np.round(H,4).tolist(),B=np.round(D['B'],5).tolist(),oog=np.round(EY.mean(0),4).tolist(),hoog=round(float(P4[:,1].max()),3),lum=lum,zo=zo,tex=[W,W+h2],vrouw=int('Female' in n),kind=int('Child' in n))
    for nm,F in(('0',T2),('1',l1[0]),('2',l2[0])):
        F2,od=kit.order(F,len(P4)); a=A4[od]; G.mesh(nm,P4[od],F2,dict(n=(np.round(N4[od]*127),8),u=(np.clip(np.round(a[:,:2]*65535),0,65535),16),k=(np.c_[a[:,2],np.round(a[:,3]*255),np.round(a[:,4]*255),np.round(aov[od]*255)],8),aB=(ix[od],8),aW=(wi[od],8)))
    raw,gz=G.save(f'{GAME}/data/m_{kort}.bin'); C.save(f'{GAME}/tex/m_{kort}_c.webp',quality=83,method=6); Nn.resize((W//2,(W+h2)//2),Image.BOX).save(f'{GAME}/tex/m_{kort}_n.webp',quality=86,method=6); Mk.save(f'{GAME}/tex/m_{kort}_m.webp',quality=70,method=6); ts=[os.path.getsize(f'{GAME}/tex/m_{kort}_{k}.webp')//1024 for k in 'cnm']
    print(kort,n,'dr',len(T2),len(l1[0]),len(l2[0]),'|',s1,'|',s2,'| norm',info,'lum',lum,zo,'jurk' if jurk else '','| %d KB'%(gz//1024),ts,'%.0fs'%(time.time()-t0),flush=True)
# ---------------- bewegingen
def slerpfix(q): # tekens gelijk houden in de tijd
    for i in range(1,len(q)): s=(q[i]*q[i-1]).sum(-1)<0; q[i][s]*=-1
    return q
def norm(q): return q/np.linalg.norm(q,axis=-1,keepdims=True)
def lus(q,p,fps,lo,hi): # beste herhaling zoeken
    n=len(q); a,b=int(lo*fps),int(hi*fps); st=max(1,int(fps/15)); best=(9,0,n-1); w=np.ones(28); w[[10,11,12,17,18,19]]=.2; F=(q*w[:,None]).reshape(n,-1); V=np.gradient(F,axis=0)*4
    G=np.c_[F,V,p[:,:]*2]
    for L in range(a,min(b,n-1),st):
        d=np.linalg.norm(G[L:]-G[:-L],axis=1); i=int(d.argmin())
        if d[i]*(1+.0*L)<best[0]: best=(d[i],i,i+L)
    return best
LIJST={}
def bew():
    G=kit.NGM(); B=[]; off=0; Q=[];Y=[]; meta={}
    for f in sorted(glob.glob(MV+'c_*.npz')):
        n=os.path.basename(f)[2:-4]; D=np.load(f); q,p,fps=D['q'].astype('f8'),D['p'][:,0].astype('f8'),float(D['fps']); q=slerpfix(q); dur=(len(q)-1)/fps; loop=1; go=n.split('_')[1] in('walk','run'); been=.0
        enkel=any(k in n for k in('wave','cheer','shrug','drinking','thoughtful','take_picture','laugh_loud','newspaper_hand')) and not 'dancing' in n
        if go: d=p[-1]-p[0]; st=float(np.hypot(d[0],d[2])); t=np.linspace(0,1,len(p))[:,None]; p=p-t*d; p[:,0]-=p[:,0].mean(); p[:,2]-=p[:,2].mean(); doel=30.
        else:
            st=0.; doel=15. if 'danc' in n or 'cheer' in n else 12.; p=p.copy(); p[:,[0,2]]-=p[:1,[0,2]] if enkel else p.mean(0)[[0,2]]
            if enkel and dur>6: # einde: terug naar beginhouding
                v=np.linalg.norm((q-q[0]).reshape(len(q),-1),axis=1); k=[i for i in range(int(1.5*fps),len(q)) if v[i]<v.max()*.16]; e=k[0] if k else int(6*fps); e=min(e,int(7*fps)); q,p=q[:e+1],p[:e+1]
            elif dur>9.5:
                e,i,j=lus(q,p,fps,4.5,8.5); k=int(.5*fps); a=np.linspace(0,1,k+1)[1:]; a=a*a*(3-2*a); q2=q[i:j+1].copy(); p2=p[i:j+1].copy()
                for s in range(k): # laatste halve seconde overvloeien naar het begin
                    m=len(q2)-k+s; r=max(0,i-k+s+1); c=q[r]; c=np.where((c*q2[m]).sum(-1,keepdims=True)<0,-c,c); q2[m]=norm(q2[m]*(1-a[s])+c*a[s]); p2[m]=p2[m]*(1-a[s])+p[r]*a[s]
                q2[-1]=q2[0]*np.sign((q2[0]*q2[-1]).sum(-1,keepdims=True)); p2[-1]=p2[0]; q,p=q2,p2; been=float(e)
        m=max(2,int(round((len(q)-1)/fps*doel))+1); t=np.linspace(0,len(q)-1,m); i=np.minimum(t.astype(int),len(q)-2); a=(t-i)[:,None,None]; q=norm(q[i]*(1-a)+q[i+1]*a); p=p[i]*(1-a[:,0])+p[i+1]*a[:,0]; q=slerpfix(q)
        meta[n]=[off,len(q),round((len(q)-1)/doel,3),round(st,3),0 if enkel else 1]; off+=len(q); Q.append(q); Y.append(p); print('%-30s %3d beelden %.1fs pas %.2f %s %.2f'%(n,len(q),meta[n][2],st,'eenmalig' if enkel else 'lus',been))
    # bekkenhoogte in heupeenheden (heup van het bronskelet)
    Q=np.concatenate(Q); Y=np.concatenate(Y); q=np.round(Q*4095).astype(int).reshape(len(Q),-1); y=np.round(Y*10000).astype(int)
    j=json.dumps(dict(c=meta,n=len(Q),heup=.895),separators=(',',':')).encode(); d=struct.pack('<I',len(j))+j+kit.enc(q,16)+kit.enc(y,16); z=gzip.compress(d,9,mtime=0); open(f'{GAME}/data/beweeg.bin','wb').write(z); print(len(Q),'beelden','%d KB'%(len(z)//1024))
if __name__=='__main__':
    if sys.argv[1]=='bew': bew()
    else:
        for a in sys.argv[2:]:
            n,k=a.split('=')[:2]; W=int(a.split('=')[2]) if a.count('=')>1 else 768
            try: fig(n,k,W)
            except Exception as e: import traceback; traceback.print_exc(); print('FOUT',n,flush=True)
