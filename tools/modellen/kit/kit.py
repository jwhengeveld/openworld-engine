"""Gereedschap voor modellen: onzichtbare driehoeken weg, omgevingsschaduw, texturen inpakken, LOD's en het compacte NGM-formaat."""
import numpy as np, json, struct, gzip, subprocess, os, tempfile
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
HERE=os.path.dirname(os.path.abspath(__file__))
class Rays:
    def __init__(s,P,T): s.n=len(T); s.sc=rtcs.EmbreeScene(); s.m=TriangleMesh(s.sc,np.ascontiguousarray(P[T],dtype=np.float32)) if len(T) else None
    def first(s,o,d,mx=None): return s.sc.run(np.ascontiguousarray(o,np.float32),np.ascontiguousarray(d,np.float32),dists=None if mx is None else np.full(len(o),mx,np.float32)) if s.n else np.full(len(o),-1)
    def dist(s,o,d,mx=1e6):
        if not s.n: return np.full(len(o),mx)
        r=s.sc.run(np.ascontiguousarray(o,np.float32),np.ascontiguousarray(d,np.float32),dists=np.full(len(o),mx,np.float32),query='DISTANCE'); return r
def dirs(n,lo=-1,hi=1):
    i=np.arange(n)+.5; y=lo+(hi-lo)*i/n; a=i*2.399963; r=np.sqrt(np.maximum(0,1-y*y)); return np.stack([np.cos(a)*r,y,np.sin(a)*r],1)
def seen(P,T,n=220,step=.012,lo=-.10,seed=1):
    """welke driehoeken zijn van buitenaf te zien"""
    fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); g=np.random.default_rng(seed); vis=np.zeros(len(T),bool); c=(P[T].reshape(-1,3).min(0)+P[T].reshape(-1,3).max(0))/2; Q=P[np.unique(T)]-c; L=np.linalg.norm(Q,axis=1).max()+1
    for d in dirs(n,lo,1):
        u=np.cross(d,[0,1,0] if abs(d[1])<.95 else [1,0,0]); u/=np.linalg.norm(u); v=np.cross(d,u); a,b=Q@u,Q@v
        X,Y=np.meshgrid(np.arange(a.min(),a.max()+step,step),np.arange(b.min(),b.max()+step,step)); m=X.size; X=X.ravel()+g.random(m)*step; Y=Y.ravel()+g.random(m)*step
        o=c+X[:,None]*u+Y[:,None]*v+d*L; ix=np.where(fn@d>0)[0]
        if not len(ix): continue
        h=Rays(P,T[ix]).first(o,np.broadcast_to(-d,o.shape)); h=h[h>=0]; vis[ix[h]]=True # achterkanten tekent de videokaart ook niet
    return vis
def ao(P,N,occP,occT,n=72,mx=1.4,ground=0.,fall=.55,eps=.004,gk=.55,seed=2):
    """omgevingsschaduw per punt (0..1)"""
    R=Rays(occP,occT); g=np.random.default_rng(seed); i=(np.arange(n)+.5)/n; ph=np.arange(n)*2.399963; r=np.sqrt(i); D=np.stack([r*np.cos(ph),np.sqrt(1-i),r*np.sin(ph)],1); out=np.zeros(len(P)); B=20000
    for s in range(0,len(P),B):
        p,nn=P[s:s+B],N[s:s+B]; k=len(p); t=np.cross(nn,np.where(np.abs(nn[:,1:2])<.9,[[0,1,0]],[[1,0,0]])); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9; b=np.cross(nn,t); a=g.random(k)*6.283; ca,sa=np.cos(a)[:,None],np.sin(a)[:,None]
        dx=D[:,0][None]*ca-D[:,2][None]*sa; dz=D[:,0][None]*sa+D[:,2][None]*ca; d=(dx[...,None]*t[:,None]+D[:,1][None,:,None]*nn[:,None]+dz[...,None]*b[:,None]).reshape(-1,3); o=np.repeat(p+nn*eps,n,0); q=R.dist(o,d,mx); hit=q<mx*.999; oc=np.where(hit,np.exp(-q/fall)*.9+.1,0.)
        if ground is not None: tg=np.where(d[:,1]<-1e-3,(ground-o[:,1])/np.minimum(d[:,1],-1e-3),1e9); m=(tg<q)&(tg<3); oc=np.where(m,gk*np.exp(-tg/1.2),oc)
        out[s:s+B]=1-oc.reshape(k,n).mean(1)
    return np.clip(out,0,1)
def weld(T,*A,tol=None):
    """gelijke hoekpunten samenvoegen; A = lijst arrays per hoekpunt (n,k)"""
    q=[np.round(np.asarray(a,'f8').reshape(len(a),-1)*(1e4 if tol is None else tol[i])).astype(np.int64) for i,a in enumerate(A)]; K=np.ascontiguousarray(np.concatenate(q,1)); v=K.view(np.dtype((np.void,K.dtype.itemsize*K.shape[1]))).ravel(); _,f,w=np.unique(v,return_index=True,return_inverse=True); T=w.ravel()[T]; ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]); return T,ok,[np.asarray(a)[f] for a in A]
def parts(P,T,tol=2000):
    """samenhangende stukken op plaats; geeft label per driehoek"""
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components
    _,w=np.unique(np.round(P*tol).astype(int),axis=0,return_inverse=True); w=w.ravel(); t=w[T]; n=w.max()+1; g=sp.coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(n,n)); _,l=connected_components(g,False); return l[t[:,0]]
def area(P,T): return np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1)/2
def lods(P,A,w,T,targets,err=None,flags=None,lock=None):
    """vereenvoudig met behoud van eigenschappen; A (n,k), w gewichten; geeft lijst indexlijsten (op dezelfde hoekpunten)"""
    with tempfile.TemporaryDirectory() as d:
        P.astype('<f4').tofile(d+'/p'); A.astype('<f4').tofile(d+'/a'); T.astype('<u4').ravel().tofile(d+'/t'); (lock if lock is not None else np.zeros(len(P))).astype('u1').tofile(d+'/l')
        json.dump(dict(k=A.shape[1],w=list(w),targets=targets,err=err or [.02]*len(targets),flags=flags or [[]]*len(targets)),open(d+'/j','w')); r=subprocess.run(['node',HERE+'/lod.mjs',d],capture_output=True,text=True)
        if r.returncode: raise RuntimeError(r.stderr[-900:])
        return [np.fromfile(f'{d}/o{i}','<u4').reshape(-1,3).astype(int) for i in range(len(targets))],r.stdout.strip()
# ------------ texturen inpakken
def pack(sz,W,H,pad=0):
    """rechthoeken (w,h) in W x H leggen (skyline); None als het niet past"""
    o=sorted(range(len(sz)),key=lambda i:(-sz[i][1],-sz[i][0])); sky=[(0,0,W)]; R=[None]*len(sz)
    for i in o:
        w,h=sz[i]; best=None
        for a in range(len(sky)):
            x=sky[a][0]
            if x+w>W: break
            y=0; rem=w; b=a
            while rem>0: y=max(y,sky[b][1]); rem-=sky[b][2]; b+=1
            if y+h<=H and (best is None or y<best[1]): best=(x,y,a)
        if best is None: return None
        x,y,a=best; R[i]=(x,y); ns=[]; 
        for (sx,sy,sw) in sky:
            if sx+sw<=x or sx>=x+w: ns.append((sx,sy,sw)); continue
            if sx<x: ns.append((sx,sy,x-sx))
            if sx+sw>x+w: ns.append((x+w,sy,sx+sw-x-w))
        ns.append((x,y+h,w)); ns.sort(); sky=[ns[0]]
        for s in ns[1:]:
            if s[1]==sky[-1][1]: sky[-1]=(sky[-1][0],s[1],sky[-1][2]+s[2])
            else: sky.append(s)
    return R
def atlas(P,T,UV,TM,texmats,size,src,dens=None,pad=3,minpx=3):
    """texmats: lijst materiaalnummers met textuur; src(mat) -> dict naam->(H,W,C uint8 array). Geeft nieuwe uv per driehoekshoek (nT,3,2) en dict met atlasbeelden."""
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components
    nuv=np.zeros((len(T),3,2)); I=[]; S={m:src(m) for m in texmats}
    for m in texmats:
        q=np.where(TM==m)[0]
        if not len(q): continue
        t=T[q]; u=UV[t]; u=u-np.floor(u.min(1)+1e-4)[:,None]; u=np.clip(u,0,1.0); 
        k=np.round(u.reshape(-1,2)*8192).astype(int); _,w=np.unique(k,axis=0,return_inverse=True); w=w.reshape(-1,3); n=w.max()+1; g=sp.coo_matrix((np.ones(len(w)*2),(np.r_[w[:,0],w[:,1]],np.r_[w[:,1],w[:,2]])),shape=(n,n)); _,l=connected_components(g,False); l=l[w[:,0]]; _,l=np.unique(l,return_inverse=True); l=l.ravel(); nb=l.max()+1
        lo=np.full((nb,2),9.); hi=np.full((nb,2),-9.); 
        for c in range(3): np.minimum.at(lo,l,u[:,c]); np.maximum.at(hi,l,u[:,c])
        ar=area(P,t); wa=np.bincount(l,ar,nb); e1,e2=u[:,1]-u[:,0],u[:,2]-u[:,0]; ua=np.bincount(l,np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2,nb)
        # overlappende eilanden samenvoegen
        B=[[lo[i],hi[i],wa[i],ua[i],[i]] for i in range(nb)]; B.sort(key=lambda b:-np.prod(b[1]-b[0]+1e-4)); D=[]
        for b in B:
            for d in D:
                iw=np.minimum(d[1],b[1])-np.maximum(d[0],b[0]); 
                if (iw>0).all() and np.prod(iw)>.5*np.prod(b[1]-b[0]+1e-9): d[0]=np.minimum(d[0],b[0]); d[1]=np.maximum(d[1],b[1]); d[2]=max(d[2],b[2]); d[3]=max(d[3],b[3]); d[4]+=b[4]; break
            else: D.append(b)
        H,Wd=next(iter(S[m].values())).shape[:2]
        for d in D: I.append(dict(m=m,lo=d[0],hi=d[1],wa=d[2],ua=max(d[3],1e-9),l=set(d[4]),src=(Wd,H),q=q,lab=l,u=u))
    # schaal zoeken: texels per meter, nooit scherper dan de bron
    def sizes(k):
        o=[]
        for i in I:
            W,H=i['src']; f=np.sqrt(i['wa']/i['ua'])*k*(dens(i['m']) if dens else 1); w=(i['hi'][0]-i['lo'][0]); h=(i['hi'][1]-i['lo'][1]); fx=min(f,W); fy=min(f,H); i['px']=(max(minpx,int(np.ceil(w*fx))),max(minpx,int(np.ceil(h*fy)))); o.append((i['px'][0]+2*pad,i['px'][1]+2*pad))
        return o
    a,b=2.,4000.; best=None
    for _ in range(18):
        k=(a*b)**.5; s=sizes(k); r=pack(s,size,size) if max(max(x) for x in s)<=size and sum(x*y for x,y in s)<size*size else None
        if r: a=k; best=(k,r)
        else: b=k
    k,r=best; sizes(k); names=list(next(iter(S.values())).keys()); out={}
    from PIL import Image
    for nm in names:
        C=next(s[nm] for s in S.values()).shape[2]; A=np.zeros((size,size,C),np.uint8); A[...]=np.array([128,128,160,0][:C] if nm=='n' else [90]*C,np.uint8)
        for i,(x,y) in zip(I,r):
            s=S[i['m']][nm]; H,W=s.shape[:2]; pw,ph=i['px']; ux=(i['hi'][0]-i['lo'][0])/pw; uy=(i['hi'][1]-i['lo'][1])/ph
            bx=((i['lo'][0]-pad*ux)*W,(i['lo'][1]-pad*uy)*H,(i['hi'][0]+pad*ux)*W,(i['hi'][1]+pad*uy)*H); mx=int(np.ceil(max(0,-bx[0],-bx[1],bx[2]-W,bx[3]-H)))+2
            x0,y0,x1,y1=int(np.floor(bx[0]))-1,int(np.floor(bx[1]))-1,int(np.ceil(bx[2]))+1,int(np.ceil(bx[3]))+1; ix=np.clip(np.arange(x0,x1),0,W-1); iy=np.clip(np.arange(y0,y1),0,H-1); c=s[iy][:,ix]; box=(bx[0]-x0,bx[1]-y0,bx[2]-x0,bx[3]-y0); tw,th=pw+2*pad,ph+2*pad
            red=(box[2]-box[0])/tw; f=Image.LANCZOS if red>1.2 else Image.BICUBIC
            for ch in range(0,C): A[y:y+th,x:x+tw,ch]=np.asarray(Image.fromarray(c[...,ch]).resize((tw,th),f,box=box))
        out[nm]=A
    for i,(x,y) in zip(I,r):
        z=np.isin(i['lab'],list(i['l'])); u=i['u'][z]; pw,ph=i['px']; e=np.maximum(i['hi']-i['lo'],1e-9); nuv[i['q'][z]]=((u-i['lo'])/e*[pw,ph]+[x+pad,y+pad])/size
    return nuv,out,dict(texels_per_m=round(k,1),eilanden=len(I))
# ------------ NGM: compact modelbestand
def _planes(a):
    """verschilcodering + zigzag + byte-vlakken; a (n,k) int"""
    d=np.diff(a.astype(np.int64),axis=0,prepend=0); z=(d<<1)^(d>>63); return z
def enc(a,bits):
    z=_planes(a); m=(1<<bits)-1; 
    s=a.astype(np.int64); d=np.diff(s,axis=0,prepend=0); h=1<<(bits-1); d=((d+h)&m)-h; z=((d<<1)^(d>>63))&m; o=[]
    for c in range(a.shape[1]):
        for b in range(0,bits,8): o.append(((z[:,c]>>b)&255).astype(np.uint8).tobytes())
    return b''.join(o)
def enc_idx(T):
    """afstand tot het hoogste al gebruikte nummer"""
    t=T.ravel(); hi=np.maximum.accumulate(np.concatenate([[-1],t]))[:-1]+1; c=hi-t; assert c.min()>=0,'volgorde'; assert c.max()<65536*256; b=2 if c.max()<65536 else 3; return b''.join(((c>>(8*k))&255).astype(np.uint8).tobytes() for k in range(b)),b
def order(T,n):
    """hoekpunten in volgorde van eerste gebruik"""
    t=T.ravel(); u,f=np.unique(t,return_index=True); o=u[np.argsort(f)]; m=np.full(n,-1); m[o]=np.arange(len(o)); return m[T],o
class NGM:
    def __init__(s,**meta): s.h=dict(meta); s.h['m']=[]; s.b=[]; s.o=0
    def blob(s,b): o=s.o; s.b.append(b); s.o+=len(b); return o
    def mesh(s,name,P,T,attrs,**x):
        """attrs: naam -> (array (n,k), bits, soort) ; soort 'n8' genormaliseerd e.d. wordt in de kop bewaard"""
        P=np.asarray(P,'f8'); lo=P.min(0); sp=float(max((P.max(0)-lo).max(),1e-6)); q=np.round((P-lo)/sp*65535).astype(int); m=dict(n=name,v=len(P),i=int(T.size),lo=[round(float(v),5) for v in lo],s=round(sp,6),a={}); m['p']=s.blob(enc(q,16)); b,k=enc_idx(T); m['ix']=[s.blob(b),k]
        for nm,(a,bits) in attrs.items(): a=np.asarray(a); a=a.reshape(len(a),-1); m['a'][nm]=[s.blob(enc(a.astype(np.int64),bits)),a.shape[1],bits]
        m.update(x); s.h['m'].append(m)
    def save(s,path):
        j=json.dumps(s.h,separators=(',',':')).encode(); d=b'NGM1'+struct.pack('<I',len(j))+j+b''.join(s.b); z=gzip.compress(d,9,mtime=0); open(path,'wb').write(z); return len(d),len(z)
