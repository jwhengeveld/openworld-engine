"""Waren voor markt en winkels: scans (YCB, Google Scanned Objects) en eigen modellen in hoge resolutie, teruggebracht tot licht model met gebakken kleur en schaduw.
Draait met de Python-module bpy:  python maak.py <scanmap> <uitmap> <deel> <delen> [naam ...]"""
import bpy,sys,os,math,time,numpy as np
from mathutils.kdtree import KDTree
SCAN,UIT,DEEL,DELEN=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); ALLEEN=sys.argv[5:]; os.makedirs(UIT,exist_ok=True)
G=np.random.default_rng(7)
# ---------- ruis
_p=np.random.default_rng(3).random((64,64,64)).astype('f4')
def vn(P):
    i=np.floor(P).astype(int); f=P-i; f=f*f*(3-2*f); a=i&63; b=(i+1)&63; x0,y0,z0=a.T; x1,y1,z1=b.T; fx,fy,fz=f.T
    c=lambda x,y,z:_p[x,y,z]
    return ((c(x0,y0,z0)*(1-fx)+c(x1,y0,z0)*fx)*(1-fy)+(c(x0,y1,z0)*(1-fx)+c(x1,y1,z0)*fx)*fy)*(1-fz)+((c(x0,y0,z1)*(1-fx)+c(x1,y0,z1)*fx)*(1-fy)+(c(x0,y1,z1)*(1-fx)+c(x1,y1,z1)*fx)*fy)*fz
def fbm(P,o=5,g=.5):
    s=np.zeros(len(P)); a=1.; t=0
    for k in range(o): s+=a*vn(P*2**k+k*17.3); t+=a; a*=g
    return s/t
h=lambda s:np.array([int(s[i:i+2],16)/255 for i in(0,2,4)])
def meng(a,b,t): t=np.clip(t,0,1)[:,None]; return a*(1-t)+b*t
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---------- bouwstenen (punten, driehoeken, kleur in sRGB)
def rooster(nu,nv,dicht_u=False):
    u,v=np.meshgrid(np.arange(nu+(0 if dicht_u else 1))/nu,np.arange(nv+1)/nv,indexing='ij'); m=u.shape[1]; n=u.shape[0]; T=[]
    I=np.arange(nu)[:,None]; J=np.arange(nv)[None]; a=(I*m+J); b=(((I+1)%n if dicht_u else I+1)*m+J); T=np.concatenate([np.stack([a,b,b+1],-1).reshape(-1,3),np.stack([a,b+1,a+1],-1).reshape(-1,3)]); return u.ravel(),v.ravel(),T
def bol(n=220): u,v,T=rooster(n,n//2,True); a=u*2*np.pi; t=v*np.pi; return np.stack([np.sin(t)*np.cos(a),np.sin(t)*np.sin(a),-np.cos(t)],1),T
def draai(prof,n=300,m=260):
    """omwentelingslichaam uit een profiel [(r,z)...] van onder naar boven"""
    pr=np.array(prof,float); L=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(pr,axis=0).T))]); u,v,T=rooster(n,m,True); s=v*L[-1]; r=np.interp(s,L,pr[:,0]); z=np.interp(s,L,pr[:,1]); a=u*2*np.pi; return np.stack([r*np.cos(a),r*np.sin(a),z],1),T,u,v
def buis(C,R,n=24,rand=0):
    """buis langs punten C met straal R (getal of rij)"""
    C=np.array(C,float); R=np.broadcast_to(np.array(R,float),(len(C),)); t=np.gradient(C,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); up=np.array([0,0,1.]) if abs(t[0,2])<.9 else np.array([1.,0,0]); P=[]
    for c,r,q in zip(C,R,t): b=np.cross(q,up); b/=np.linalg.norm(b)+1e-9; w=np.cross(b,q); a=np.arange(n)/n*2*np.pi; P.append(c+r*(np.cos(a)[:,None]*b+np.sin(a)[:,None]*w))
    P=np.concatenate(P); m=len(C); I=np.arange(m-1)[:,None]*n; J=np.arange(n)[None]; J1=(J+1)%n; T=np.concatenate([np.stack([I+J,I+n+J1,I+J1],-1).reshape(-1,3),np.stack([I+J,I+n+J,I+n+J1],-1).reshape(-1,3)]); o=len(P); P=np.concatenate([P,C[:1],C[-1:]]); k=np.arange(n); T=np.concatenate([T,np.stack([np.full(n,o),k,(k+1)%n],1),np.stack([np.full(n,o+1),(m-1)*n+(k+1)%n,(m-1)*n+k],1)]); return P,T
def samen(*L):
    P=[];T=[];C=[];o=0
    for p,t,c in L: P.append(p); T.append(t+o); C.append(np.broadcast_to(c,(len(p),3))); o+=len(p)
    return np.concatenate(P),np.concatenate(T),np.concatenate(C)
def rot(P,x=0,y=0,z=0):
    for a,(i,j) in((x,(1,2)),(y,(2,0)),(z,(0,1))):
        if a: c,s=math.cos(a),math.sin(a); P=P.copy(); p,q=P[:,i].copy(),P[:,j].copy(); P[:,i]=p*c-q*s; P[:,j]=p*s+q*c
    return P
def dek(sheet,dik):
    """vel met dikte: een gekromd blad met voor- en achterkant"""
    P,T=sheet; return np.concatenate([P,P-[0,0,0]]),np.concatenate([T,T[:,::-1]+len(P)])
def sten(im,xy,s): # beeld aflezen (0..1 rgba) op xy in m, breedte s
    H,W=im.shape[:2]; x=np.clip((xy[:,0]/s+.5)*W,0,W-1).astype(int); y=np.clip((.5-xy[:,1]/s)*H,0,H-1).astype(int); return im[y,x]
def etiket(regels,kl,ink,rand=None,W=512,rond=True):
    from PIL import Image,ImageDraw,ImageFont
    im=Image.new('RGBA',(W,W),(0,0,0,0)); d=ImageDraw.Draw(im); (d.ellipse if rond else d.rectangle)((8,8,W-8,W-8),fill=kl)
    if rand: (d.ellipse if rond else d.rectangle)((28,28,W-28,W-28),outline=rand,width=12)
    f=lambda z:ImageFont.load_default(z)
    for t,z,y in regels: d.text((W/2,y*W),t,fill=ink,font=f(z),anchor='mm')
    return np.asarray(im)/255.
# ---------- eigen modellen
def kaas(R=.18,H=.105):
    k=.05; pr=[(0,0),(R-.055,0)]+[(R-.055+.055*math.sin(a)**.9,H/2-H/2*math.cos(a)) for a in np.linspace(.12,math.pi-.12,40)]+[(R-.055,H),(0,H)]
    P,T,u,v=draai(pr,420,420); n=fbm(P*22); f=fbm(P*160,3); a=np.arctan2(P[:,1],P[:,0]); zij=ss(.4,.9,1-np.abs(P[:,2]/H-.5)*2)*ss(R-.07,R-.05,np.hypot(P[:,0],P[:,1]))
    C=meng(h('e9ae35'),h('f3c65a'),n*1.6-.3); C=meng(C,h('b9781f'),ss(.60,.74,fbm(P*9+5))*.55); C=meng(C,h('fbe3a0'),ss(.66,.72,f)*.22); kr=ss(.965,1,np.abs(np.sin(P[:,0]*90+n*9)))*ss(.55,.7,fbm(P*14+9)); C=meng(C,h('8d5a18'),kr*.35)
    e=etiket([('KAAS VAN KEES',44,.27),('GOUDS',104,.46),('48+  JONG BELEGEN',38,.63),('boerenkaas',44,.76)],(250,244,226,255),(150,20,24,255),(196,30,30,255)); m=P[:,2]>H-.0005; q=sten(e,P[m],.17); C[m]=meng(C[m],q[:,:3]*(.94+.08*n[m,None]),q[:,3]); P=P+((n-.5)*.0022)[:,None]*[1,1,0]; return P,T,C
def kaaspunt():
    R,H,w=.17,.10,.36; u,v,T=rooster(200,150); P=[];Ts=[];C=[];o=0; b0,b1=h('f6d98a'),h('eec25c')
    def vlak(p,kl): nonlocal o; P.append(p); Ts.append(T+o); C.append(kl); o+=len(p)
    for s in(-1,1):
        z=v*H; r=u*(R+.012*np.sin(v*np.pi)); p=np.stack([r*math.cos(w),s*r*math.sin(w),z],1); q=p*[1,1,1]; n=fbm(q*30+s*3); gat=np.zeros(len(p)); 
        for k in range(16): c=np.array([(.15+.75*G.random())*R,(.12+.76*G.random())*H]); d=np.hypot(r-c[0],z-c[1]); rr=.002+.0045*G.random()**2; gat=np.maximum(gat,ss(rr*1.15,rr*.7,d))
        rn=np.minimum(np.minimum(z,H-z),R-r); kl=meng(b0,b1,ss(.03,.0,rn)*.9+n*.35-.1); kl=meng(kl,h('d99a35'),ss(.0045,.001,rn)); kl=meng(kl,h('b98a3c'),gat*.75); nn=np.array([-math.sin(w),s*math.cos(w),0]); vlak(p-nn*(gat*.0035)[:,None],kl)
    for z0 in(0,H): r=u*R; a=(v*2-1)*w; p=np.stack([r*np.cos(a),r*np.sin(a),np.full(len(r),z0)],1); n=fbm(p*25); vlak(p,meng(h('e9ae35'),h('f0c050'),n))
    a=(u*2-1)*w; z=v*H; rr=R+.012*np.sin(v*np.pi); p=np.stack([rr*np.cos(a),rr*np.sin(a),z],1); vlak(p,meng(h('e4a42e'),h('f0c050'),fbm(p*25)))
    P=np.concatenate(P); P[:,0]-=.1; return P,np.concatenate(Ts),np.concatenate(C)
def kaaspunt_laag():
    R,H,w=.17,.10,.36; A=np.linspace(-w,w,7); Z=np.array([0,.15,.5,.85,1]); P=[]; T=[]
    q=lambda *p:(P.extend(p),T.extend([[len(P)-4,len(P)-3,len(P)-2],[len(P)-4,len(P)-2,len(P)-1]])); pt=lambda r,a,z:[r*math.cos(a),r*math.sin(a),z*H]; rr=lambda z:R+.012*math.sin(z*math.pi)
    for i in range(4):
        z0,z1=Z[i],Z[i+1]
        for k in range(6): q(pt(rr(z0),A[k],z0),pt(rr(z0),A[k+1],z0),pt(rr(z1),A[k+1],z1),pt(rr(z1),A[k],z1))
        q([0,0,z0*H],pt(rr(z0),-w,z0),pt(rr(z1),-w,z1),[0,0,z1*H]); q([0,0,z1*H],pt(rr(z1),w,z1),pt(rr(z0),w,z0),[0,0,z0*H])
    for k in range(6): P.extend([[0,0,H],pt(R,A[k],1),pt(R,A[k+1],1),[0,0,0],pt(R,A[k+1],0),pt(R,A[k],0)]); n=len(P); T.extend([[n-6,n-5,n-4],[n-3,n-2,n-1]])
    P=np.array(P); P[:,0]-=.1; return P,np.array(T)
def halvekaas():
    P,T,C=kaas(); m=P[T].mean(1)[:,1]>0; P[:,1]=np.maximum(P[:,1],0); T=T[m]; u,v,t=rooster(300,120); R,H=.18,.105; z=v*H; b=np.sqrt(np.maximum(0,1-(np.abs(z/H-.5)*2)**2.4)); x=(u*2-1)*(R-.055+.055*b); p=np.stack([x,np.zeros(len(x)),z],1); n=fbm(p*30); gat=np.zeros(len(p))
    for k in range(34): c=np.array([(G.random()*2-1)*.14,(.14+.72*G.random())*H]); d=np.hypot(x-c[0],z-c[1]); rr=.002+.005*G.random()**2; gat=np.maximum(gat,ss(rr*1.15,rr*.7,d))
    rn=np.minimum(np.minimum(z,H-z),(R-.055+.055*b)-np.abs(x)); kl=meng(h('f6d98a'),h('eec25c'),ss(.035,0,rn)*.9+n*.35-.1); kl=meng(kl,h('d99a35'),ss(.0045,.001,rn)); kl=meng(kl,h('b98a3c'),gat*.75); p[:,1]+=gat*.004; return samen((P,T,C),(p,t,kl))
def wafel(R=.052,H=.007,z0=0,dr=0,s=0):
    P,T,u,v=draai([(0,0),(R*.97,0),(R,H*.3),(R,H*.7),(R*.97,H),(0,H)],260,300); q=rot(P,z=dr); g=lambda a:np.abs(((a/.0085)%1)-.5)*2; rib=np.maximum(ss(.62,.9,g(q[:,0])),ss(.62,.9,g(q[:,1]))); r=np.hypot(P[:,0],P[:,1]); n=fbm(P*[60,60,60]+s*7); b=(P[:,2]>H-.0003)|(P[:,2]<.0003); 
    C=meng(h('c98a45'),h('e0ad68'),rib*.8+n*.5-.25); C=meng(C,h('8a4c1c'),ss(R*.72,R*1.02,r)*.45+ss(.6,.75,n)*.3); C[~b]=meng(h('a9672c'),h('5e2f10'),ss(.3,.5,np.abs(P[~b,2]/H-.5)*-1+.5)); P=P+((rib*.0011)*np.where(P[:,2]>H/2,1,-1)*b)[:,None]*[0,0,1]; r2=1+(fbm(np.stack([np.cos(u*6.28)*2,np.sin(u*6.28)*2,np.full(len(u),s)],1),2)-.5)*.05; P[:,:2]*=r2[:,None]; P[:,2]+=z0; return P,T,C
def wafelstapel():
    L=[]
    for k in range(9): p,t,c=wafel(z0=0,dr=G.random()*3,s=k); p=rot(p,x=(G.random()-.5)*.05,y=(G.random()-.5)*.05); p+= [ (G.random()-.5)*.006,(G.random()-.5)*.006,k*.0086]; L.append((p,t,c))
    return samen(*L)
def oliebol(s=0,suiker=False):
    P,T=bol(300); d=P.copy(); n1=fbm(d*1.6+s*9,3); n2=fbm(d*5+s*5,4); n3=fbm(d*22+s,3); r=.037*(1+(n1-.5)*.42+(n2-.5)*.20+(n3-.5)*.035); Q=d*r[:,None]*[1.06,1,.86]; kr=ss(.045,.0,np.abs(d@np.array([.3,.2,.93])-.25+(n2-.5)*.6)); C=meng(h('6a3210'),h('b56a25'),n2*1.9-.45); C=meng(C,h('d99a4b'),kr*.75+ss(.62,.8,n1)*.4); C=meng(C,h('3d1a08'),ss(.66,.74,fbm(d*9+s*3,2))*.7)
    if suiker: b=ss(.05,.75,d[:,2]+(n2-.5)*1.1+(n3-.5)*.9); C=meng(C,h('fdfbf7'),b*.96); Q+=d*(b*.0008)[:,None]
    return Q,T,C
def frietje(L,s): 
    n=26; x=(np.arange(n)/(n-1)-.5)*L; b=(G.random()-.5)*.012; c=np.stack([x,b*(1-(2*x/L)**2),(G.random()-.5)*.008*(1-(2*x/L)**2)],1); P,T=buis(c,.0052,24); a=P.copy(); o=np.repeat(c,24,axis=0); q=P[:len(o)]-o; m=np.maximum(np.abs(q[:,1]),np.abs(q[:,2])); P[:len(o)]=o+q*(.0046/np.maximum(m,1e-5))[:,None]*.93; nn=fbm(P*90+s*3,4); e=ss(.36,.5,np.abs(P[:,0])/L); C=meng(h('f0bf55'),h('fde79c'),nn*1.7-.35); C=meng(C,h('c98a34'),e*.55+ss(.64,.78,nn)*.30); return P,T,C
def punt(kl0,kl1,R=.052,H=.165):
    P,T,u,v=draai([(.004,0),(R,H),(R-.001,H),(.003,.004)],220,200); C=np.where((np.floor(u*14)%2)[:,None]>0,kl0,kl1).astype(float); C=C*(.95+.08*fbm(P*50)[:,None]); return P,T,C
def klodder(): P,T=bol(140); n=fbm(P*2.2); P=P*[.030,.027,.016]*(1+(n[:,None]-.5)*.7); P[:,2]-=P[:,2].min(); return P,T,meng(h('f6eccb'),h('fffaf0'),n)
def hoop(maak,n,bx,by,hz,s=0):
    """berg van losse stukken in een bak"""
    L=[]
    for k in range(n):
        p,t,c=maak(k); x=(G.random()*2-1); y=(G.random()*2-1); z=hz*(1-.55*(x*x+y*y)/1.2)*(.55+.45*G.random()); p=rot(p,x=(G.random()-.5)*1.2,y=(G.random()-.5)*.9,z=G.random()*6.28); L.append((p+[x*bx,y*by,z],t,c*(.9+.18*G.random())))
    return samen(*L)
def garnaal(k):
    a=np.linspace(-.3,3.5,40); r=.012; c=np.stack([np.cos(a)*r,np.zeros(40),np.sin(a)*r],1); R=np.interp(np.linspace(0,1,40),[0,.15,.6,.92,1],[.0025,.0052,.0045,.002,.004]); P,T=buis(c,R,16); s=np.repeat(np.linspace(0,1,40),16); s=np.concatenate([s,[0,1]]); C=meng(h('f3a58c'),h('fbe0d2'),.5+.5*np.sin(s*46)); C=meng(C,h('d9593c'),ss(.88,.97,s)); return P,T,C
def garnalen(): return hoop(garnaal,240,.10,.07,.04)
def vis(L=.30,B=.045,D=.030):
    u,v,T=rooster(260,360,True); x=v; prof=np.interp(x,[0,.02,.08,.18,.35,.55,.75,.88,.94,1],[.02,.22,.56,.86,1,.92,.55,.24,.20,.20]); a=u*2*np.pi; hoogte=B/2*prof*1.0; dikte=D/2*prof; y=np.sin(a)*dikte; z=np.cos(a)*hoogte; P=np.stack([(x-.5)*L,y,z],1); st=z/(B/2)
    n=fbm(P*[120,120,120],3); g=np.sin(P[:,0]*230+np.sin(P[:,2]*160+P[:,0]*60)*1.4); C=meng(h('dfe3e2'),h('f7f7f4'),ss(.0,-.6,st)); C=meng(C,h('7fa3a8'),ss(.05,.32,st)); C=meng(C,h('1f4a56'),ss(.30,.62,st)); C=meng(C,h('0c2027'),ss(.2,.7,g)*ss(.16,.34,st)*.9); C=meng(C,h('e9cfa0'),ss(.12,.02,np.abs(st-.02))*.28); C*= (.90+.2*n[:,None]); C=np.clip(C,0,1); kw=ss(.004,.0015,np.abs(np.abs(P[:,0]+L*.5-L*.20-.004*np.cos(st*2))-.0))*ss(1,.7,np.abs(st)); C=meng(C,h('5a5f60'),kw*.7)
    e=np.hypot(P[:,0]-(-.5+.085)*L,P[:,2]-.004); m=np.abs(P[:,1])>.002; C=np.where(((e<.0062)&m)[:,None],h('e8ead8'),C); C=np.where(((e<.0036)&m)[:,None],h('0a0a0c'),C)
    F=[]
    def vin(pts,kl,dk=.0009):
        q=np.array(pts,float); u2,v2,t=rooster(24,24); A=q[0]*((1-u2)*(1-v2))[:,None]+q[1]*(u2*(1-v2))[:,None]+q[2]*(u2*v2)[:,None]+q[3]*((1-u2)*v2)[:,None]; c=meng(kl*.7,kl*1.15,.5+.5*np.sin(u2*70)); F.append((A+[0,dk,0],t,np.clip(c,0,1))); F.append((A-[0,dk,0],t[:,::-1],np.clip(c,0,1)))
    g0=h('6d7c80'); vin([[.47*L,0,0],[.57*L,0,.042],[.60*L,0,.045],[.49*L,0,.0]],g0); vin([[.47*L,0,0],[.49*L,0,0],[.60*L,0,-.045],[.57*L,0,-.042]],g0); vin([[-.14*L,0,B*.48],[-.05*L,0,B*.45],[-.03*L,0,B*.72],[-.10*L,0,B*.80]],g0); vin([[.16*L,0,-B*.33],[.22*L,0,-B*.27],[.25*L,0,-B*.48],[.21*L,0,-B*.5]],g0)
    P,T,C=samen((P,T,C),*F); P=rot(P,x=math.pi/2); return P,T,C
def haring():
    L=[]
    for s in(-1,1):
        u,v,T=rooster(180,220,True); x=v; br=np.interp(x,[0,.05,.2,.5,.8,.95,1],[.10,.5,.9,1,.62,.25,.16])*.021; dk=np.interp(x,[0,.1,.4,.8,1],[.3,.8,1,.7,.35])*.0065; a=u*2*np.pi; P=np.stack([(x-.5)*.17,np.cos(a)*br,np.sin(a)*dk],1); n=fbm(P*90,4); nerf=np.abs(np.sin((P[:,0]+np.abs(P[:,1])*.9)*260)); C=meng(h('b98078'),h('e6c3b4'),n*1.5-.3+nerf*.25); C=meng(C,h('8f5a58'),ss(.004,.0,np.abs(P[:,1]))*.6); C=meng(C,h('cfd8da'),ss(.012,.020,np.abs(P[:,1]))*.7); on=P[:,2]<-.001; C[on]=meng(h('8fa3aa'),h('e4eaea'),n[on]*1.4-.2); P[:,1]+=s*.0185; P=rot(P,z=s*-.10); P[:,2]+=.007; L.append((P,T,C))
    P,T=buis([[.075,0,.007],[.10,0,.007]],[.006,.004],20); L.append((P,T,np.broadcast_to(h('6d7f86'),(len(P),3)))); u,v,t=rooster(30,20); q=np.stack([.098+v*.028,(u-.5)*(.012+v*.042),np.full(len(u),.007)-(np.abs(u-.5)<.12)*v*.0],1); c=meng(h('4d5f66'),h('8b9ba0'),.5+.5*np.sin(u*60)); L+= [(q,t,c),(q-[0,0,.0012],t[:,::-1],c)]; return samen(*L)
def zalm():
    u,v,T=rooster(300,240); x=(u-.5)*.20; y=(v-.5)*.085; e=np.minimum(np.minimum(u,1-u)/.06,np.minimum(v,1-v)/.12); z=.026*np.clip(e,0,1)**.5*(1-.45*np.abs(v-.5)*2); P=np.stack([x,y,z],1); n=fbm(P*40,4); l=np.sin((x+np.abs(y-.01)*1.1)*330+n*2.2); C=meng(h('e8602f'),h('f58a55'),n*1.5-.3); C=meng(C,h('ffd9bd'),ss(.72,.98,l)*.85); C=meng(C,h('b9b3ac'),ss(.10,.0,e)); q=P.copy(); q[:,2]=0; return samen((P+[0,0,.001],T,C),(q,T[:,::-1],np.broadcast_to(h('9aa3a6'),(len(q),3))))
def tulp():
    L=[]
    for k in range(6):
        u,v,T=rooster(40,60); a=k*math.pi/3+(k%2)*.12; laag=k%2; w=(np.sin(v*np.pi*.86+.28)**.8)*.60; r=.0175*np.interp(v,[0,.12,.35,.7,1],[.25,.75,1,.86,.42 if laag else .50])+laag*.0012; t=a+(u-.5)*2*w; P=np.stack([r*np.cos(t),r*np.sin(t),v*.050],1); n=fbm(P*[260,260,60],3); m=np.abs(u-.5)*2; C=meng(np.array([.97,.97,.97]),np.array([.78,.78,.78]),n*.8-.1); C=meng(C,np.array([.62,.66,.48]),ss(.22,.0,v)*.9); C=meng(C,np.array([1,1,1.]),ss(.75,1,m)*.6); C*=(.80+.2*ss(0,.5,v))[:,None]; L+=[(P,T,C),(P*[.97,.97,1],T[:,::-1],C*.8)]
    return samen(*L)
def tulpblad():
    z=np.linspace(0,.30,30); P,T=buis(np.stack([.004*np.sin(z*9),.003*np.cos(z*7),z],1),.0032,14); n=fbm(P*60); L=[(P,T,meng(h('7fa04e'),h('a5bf6c'),n))]
    for k in range(3):
        u,v,t=rooster(30,70); a=k*2.2; w=.017*np.sin(np.clip(v*.93+.07,0,1)*np.pi)**.6; b=.055*v**1.7; hh=.23-.03*k; x=(u-.5)*2; r=.004+b-np.abs(x)**2*w*.7; P=np.stack([r*np.cos(a)-x*w*np.sin(a),r*np.sin(a)+x*w*np.cos(a),v*hh*(1-.10*v)],1); n=fbm(P*[60,60,20]); C=meng(h('4f7a3c'),h('86a866'),n*1.2-.1+.25*np.abs(np.sin(u*26))); C=meng(C,h('b9c98f'),ss(.9,1,np.abs(x))*.5); L+=[(P,t,C),(P-[.0008*np.cos(a),.0008*np.sin(a),0],t[:,::-1],C*.92)]
    return samen(*L)
def roos():
    L=[]
    for k in range(15):
        u,v,T=rooster(30,30); f=k/14; a=k*2.4; r0=.004+.022*f; w=.62+.45*f; hh=.036-.010*f; open_=.10+f*.95; t=a+(u-.5)*2*w; r=r0*(.55+.45*v**.6)+open_*.012*v**3; z=.006+hh*np.sin(v*1.45)/1.0-open_*.006*v**4; P=np.stack([r*np.cos(t),r*np.sin(t),z],1); n=fbm(P*180,3); C=meng(np.array([.95,.95,.95]),np.array([.70,.70,.70]),n*.7+(1-v)*.55-.15); L+=[(P,T,C),(P*[.96,.96,1],T[:,::-1],C*.85)]
    return samen(*L)
def zonnebloem():
    L=[]; P,T=bol(160); P=P*[.034,.034,.010]; r=np.hypot(P[:,0],P[:,1]); n=fbm(P*400,2); C=meng(h('2a1608'),h('7a4a16'),ss(.018,.034,r)*.8+n*.5-.2); L.append((P+[0,0,.004],T,C))
    for k in range(42):
        u,v,t=rooster(12,30); a=k*math.pi*2/21+(k//21)*.15; w=.010*np.sin(np.clip(v*.96+.04,0,1)*np.pi)**.7; l=.044+(k*7%5)*.002; r=.027+v*l; x=(u-.5)*2; P=np.stack([r*np.cos(a)-x*w*np.sin(a),r*np.sin(a)+x*w*np.cos(a),.004+(k//21)*-.003+.012*np.sin(v*1.9)-.010*v*v-np.abs(x)*.002],1); C=meng(h('f2a010'),h('ffdf3a'),v*2.2-.05); C=meng(C,h('e09a14'),ss(.75,1,np.abs(np.sin(u*9)))*.25); L+=[(P,t,C),(P-[0,0,.0006],t[:,::-1],C*.8)]
    return samen(*L)
def sok(s=0):
    # omtrek van een gevouwen paar sokken, breien = v-tjes
    u,v,T=rooster(260,420); L=.24; x=(v-.5)*L; br=.050+.006*np.sin(v*3)-.010*ss(.88,1,v)**2; e=np.clip(np.minimum(np.minimum(u,1-u)*2/.22,np.minimum(v,1-v)/.05),0,1); y=(u-.5)*2*br+.030*ss(.62,1,v); z=.021*np.sqrt(1-(1-e)**2); st=v*96; rij=u*46; zig=np.abs((rij%1)-.5)*2; kn=.5+.5*np.sin((st+zig*.9)*2*np.pi); P=np.stack([x,y,z+kn*.0005*e],1); b=ss(.16,.15,v); rib=.5+.5*np.sin(rij*2*np.pi); C=meng(np.array([.70,.70,.70]),np.array([.98,.98,.98]),kn*.7*(1-b)+rib*b*.9+.1); ban=(np.abs(v-.05)<.012)|(np.abs(v-.10)<.012); C=np.where(ban[:,None],C*[.45,.45,.45],C); C*=(.8+.2*ss(0,.7,e))[:,None]; q=P.copy(); q[:,2]=0; A=(P,T,C); B=(P*[1,1,.95]+[.004,.006,.016],T,C); return samen(A,B,(q,T[:,::-1],C*.6))
def brood():
    P,T=bol(300); d=P.copy(); n=fbm(d*3,4); f=fbm(d*18,3); P=np.sign(d)*np.abs(d)**.86*[.15,.075,.062]; P*= (1+(n[:,None]-.5)*.12); P[:,2]=np.maximum(P[:,2],-.036); C=meng(h('8a4a18'),h('cf8f42'),n*1.6-.3); C=meng(C,h('e9c58a'),ss(-.1,-.6,d[:,2])*.6)
    for k in range(4): x0=-.09+k*.055; s=ss(.013,.003,np.abs(P[:,0]-x0-P[:,1]*.55))*ss(.25,.55,d[:,2]); P[:,2]-=s*.006; C=meng(C,h('f1d9a6'),s*.95)
    m=ss(.45,.62,f)*ss(.0,.5,d[:,2]); C=meng(C,h('fbf4e4'),m*.55); P[:,2]+=.036; return P,T,C
def stok():
    t=np.linspace(-1,1,150); R=.031*(1-np.abs(t)**6*.75); P,T=buis(np.stack([t*.29,.006*np.sin(t*3),np.zeros(150)],1),R,60); d=P/[1,.031,.031]; n=fbm(P*25,4); P[:,2]*=.82; C=meng(h('b9702c'),h('efbe74'),n*1.5-.25); C=meng(C,h('f6e2bb'),ss(-.1,-.7,P[:,2]/.026)*.5)
    for k in range(6): x0=-.22+k*.088; s=ss(.010,.002,np.abs(P[:,1]-(P[:,0]-x0)*.32))*ss(.052,.036,np.abs(P[:,0]-x0))*ss(.2,.6,P[:,2]/.026); P[:,2]-=s*.004; C=meng(C,h('fbeccb'),s*.95); C=meng(C,h('fbf3e2'),ss(.52,.66,fbm(P*60+9,3))*ss(.0,.7,P[:,2]/.026)*.55)
    P[:,2]+=.022; return P,T,C
def croissant():
    t=np.linspace(-1,1,260); a=t*1.75; R0=.030*(1-np.abs(t)**1.7*.80); g=1+.13*np.maximum(0,np.sin(np.abs(t)*17+.6))**.6; C0=np.stack([.050*np.sin(a),.050-.050*np.cos(a),np.zeros(260)],1); P,T=buis(C0,R0*g,64); n=fbm(P*70,4); s=np.concatenate([np.repeat(np.maximum(0,np.sin(np.abs(t)*17+.6)),64),[0,0]]); C=meng(h('ecb468'),h('b8692a'),s*.8+n*.6-.35); C=meng(C,h('f8dca4'),ss(.35,.05,s)*.6); P[:,2]=np.maximum(P[:,2]*.88,-.02)+.02; return P,T,C
def bolletje():
    P,T=bol(200); d=P.copy(); n=fbm(d*3,4); P=P*[.045,.045,.030]*(1+(n[:,None]-.5)*.08); P[:,2]=np.maximum(P[:,2],-.015)+.015; C=meng(h('a65c1e'),h('e0a458'),n*1.3-.1); C=meng(C,h('f0d29a'),ss(.0,-.5,d[:,2])*.8); m=fbm(d*34+3,2); C=meng(C,h('f6ead0'),ss(.66,.70,m)*ss(.2,.6,d[:,2])*.9); return P,T,C
def tomaat(N=240):
    P,T=bol(N); m,q_=(14,8) if N>99 else (4,3); d=P.copy(); a=np.arctan2(d[:,1],d[:,0]); k=.05*np.cos(a*5)*np.abs(d[:,2])**3; n=fbm(d*3); r=.036*(1-.10*np.exp(-((d[:,2]-1)/.14)**2)*2+k*.5); Q=d*r[:,None]*[1,1,.84]; C=meng(h('b8160f'),h('e2391d'),n*1.4-.2); C=meng(C,h('e88a3a'),ss(.80,.97,d[:,2])*.5); L=[(Q,T,C)]
    for j in range(5): b=j*1.2566+.2; z=np.linspace(0,1,m); c=np.stack([np.cos(b)*z*.022,np.sin(b)*z*.022,.0265+.0035*np.sin(z*3)-.003*z*z],1); p,t=buis(c,.0022*(1-z*.8),q_); L.append((p,t,np.broadcast_to(h('3f7a2c'),(len(p),3))))
    p,t=buis([[0,0,.024],[.001,0,.034],[.004,0,.040]],.0018,q_); L.append((p,t,np.broadcast_to(h('5d8a3a'),(len(p),3)))); return samen(*L)
def komkommer():
    t=np.linspace(-1,1,220); R=.022*(1-np.abs(t)**9*.7)*(1-.06*t); P,T=buis(np.stack([t*.155,.008*t*t,np.zeros(220)],1),R,72); a=np.arctan2(P[:,2],P[:,1]-.008*(P[:,0]/.155)**2); n=fbm(P*[20,90,90]); C=meng(h('1d4a1c'),h('3f7a2e'),n*1.4-.2+.25*np.sin(a*9)); C=meng(C,h('9fba5a'),ss(.6,1,P[:,0]/.155)*.5); m=ss(.72,.78,fbm(P*170,2)); P[:,1:]*=(1+m*.02)[:,None]; C=meng(C,h('a9c07a'),m*.5); return P,T,C
def aardappel(s=0):
    P,T=bol(220); d=P.copy(); n=fbm(d*1.3+s*4,3); f=fbm(d*16+s,4); Q=d*[.046,.034,.030]*(1+(n[:,None]-.5)*.45); o=np.zeros(len(P))
    for k in range(7): c=G.normal(size=3); c/=np.linalg.norm(c); o=np.maximum(o,ss(.99,.998,d@c))
    Q-=d*(o*.0022)[:,None]; C=meng(h('a9804c'),h('d9b981'),f*1.5-.25); C=meng(C,h('6d4a24'),o*.7+ss(.63,.72,f)*.3); return Q,T,C
def ui():
    P,T,u,v=draai([(0,0),(.012,.001),(.028,.012),(.034,.028),(.029,.044),(.014,.055),(.005,.062),(.003,.078),(0,.079)],280,240); a=u*2*np.pi; l=.5+.5*np.sin(a*34+np.sin(v*9)*1.5); n=fbm(P*50,4); C=meng(h('b5661c'),h('e3a24a'),l*.45+n*1.1-.25); C=meng(C,h('7a3d10'),ss(.62,.75,n)*.5); C=meng(C,h('e9d3a4'),ss(.06,.0,v)*.9); C=meng(C,h('c9a566'),ss(.80,.95,v)*.7); return P,T,C
def paprika(N=260):
    P,T=bol(N); d=P.copy(); a=np.arctan2(d[:,1],d[:,0]); q=np.abs(np.cos(a*2+.3))**.7; rr=np.hypot(d[:,0],d[:,1]); top=np.exp(-((d[:,2]-1)/.10)**2); P=d*[.040,.040,.050]*(.80+.22*q*rr)[:,None]; P[:,2]-=top*.020; P[:,2]*=(1-.08*np.sin(a*4)*np.abs(d[:,2])**2); n=fbm(d*3); C=meng(np.array([.80,.80,.80]),np.array([1,1,1.]),n*1.2-.1); C*=(.75+.25*q[:,None]); return P,T,C
def paprikasteel(): z=np.linspace(0,1,24); P,T=buis(np.stack([.004*z**2,0*z,.026+z*.030],1),np.interp(z,[0,.12,.3,1],[.013,.009,.005,.0055]),20); return P,T,meng(h('3f6d27'),h('86a552'),fbm(P*90)*1.2-.1)
def wortel():
    L=[]
    for k in range(7):
        t=np.linspace(0,1,80); P,T=buis(np.stack([t*.17,.004*np.sin(t*4+k),0*t],1),.013*(1-t)**.55*(1-.1*np.sin(t*40)**2)+.0006,22); n=fbm(P*[200,40,40]+k*3); C=meng(h('d9630f'),h('f58a2c'),n*1.4-.2); C=meng(C,h('a5470a'),ss(.7,.8,n)*.4); L.append((rot(P,z=(k-3)*.05)+[0,(k-3)*.018,.012+(k%2)*.012],T,C))
        for j in range(5): z=np.linspace(0,1,20); p,t2=buis(np.stack([-z*(.10+.03*G.random()),(G.random()-.5)*.03*z,z*.015*G.random()],1),.0016,6); L.append((rot(p,z=(k-3)*.05)+[0,(k-3)*.018,.014+(k%2)*.012],t2,np.broadcast_to(h('5a8a34'),(len(p),3))))
    return samen(*L)
def kool(kl0,kl1,R=.075,knob=9.,s=0,diep=.35):
    P,T=bol(360); d=P.copy(); c=np.random.default_rng(s).normal(size=(90,3)); c/=np.linalg.norm(c,axis=1,keepdims=True); D=np.full(len(P),9.)
    for q in c: D=np.minimum(D,np.arccos(np.clip(d@q,-1,1)))
    k=np.sqrt(np.clip(1-(D/.23)**2,0,1)); n=fbm(d*knob*4,3); r=R*(1-diep*.5+diep*.5*k+(n-.5)*.10); C=meng(kl0,kl1,k*.8+n*.9-.45); P=d*r[:,None]*[1,1,.82]; P[:,2]+=R*.7; return P,T,C
def bloemkool():
    B=kool(h('b9a878'),h('fbf5e2')); L=[B]
    for k in range(8):
        u,v,T=rooster(40,60); a=k*.785; w=.055*np.sin(np.clip(v*.9+.1,0,1)*np.pi)**.5; x=(u-.5)*2; r=.052+.040*np.sin(v*1.7); P=np.stack([r*np.cos(a)-x*w*np.sin(a),r*np.sin(a)+x*w*np.cos(a),v*.105],1); n=fbm(P*50); P+=((n-.5)*.012)[:,None]; C=meng(h('5f8a45'),h('a9c47c'),n*1.1); C=meng(C,h('e3e9c4'),ss(.10,.0,np.abs(x))*.9); L+=[(P,T,C),(P*[.985,.985,1],T[:,::-1],C)]
    return samen(*L)
def broccoli(): return kool(h('1e3f17'),h('5f8f3c'),.062,16.,4,.5)
def sla():
    L=[]
    for k in range(20):
        u,v,T=rooster(60,60); f=k/19; a=k*2.4; x=(u-.5)*2; R=.03+.075*f; w=(.9+.5*f)*np.sin(np.clip(v*.8+.2,0,1)*np.pi)**.4; t=a+x*w*.75; q=fbm(np.stack([u*7+k,v*7,np.full(len(u),k*3.)],1),3); r=R*(.35+.65*v**.7)+(q-.5)*.030*v+.010*np.sin(u*40+k)*v**3; z=.012+(.085-.03*f)*np.sin(v*1.55)-.02*f*v**2; P=np.stack([r*np.cos(t),r*np.sin(t),z],1); C=meng(h('c9dc86'),h('5f9a34'),v*1.1*(.35+.65*f)+q*.6-.35); C=meng(C,h('eef3cf'),ss(.07,.0,np.abs(x))*ss(1,.3,v)*.9); L+=[(P,T,C),(P*[.985,.985,1],T[:,::-1],C*.9)]
    return samen(*L)
def ei(): P,T=bol(160); P=P*[.022,.022,.028]; P[:,:2]*=(1-.10*P[:,2:]/.028); n=fbm(P*250,3); P[:,2]+=.028; return P,T,meng(h('c98f62'),h('e6b68c'),n*1.6-.3)
def worst():
    t=np.linspace(-1,1,140); a=t*2.55; R=.018*(1-np.abs(t)**14*.7); P,T=buis(np.stack([.070*np.sin(a),.070-.070*np.cos(a),0*t+.018],1),R,40); n=fbm(P*60,4); return P,T,meng(meng(h('8a2f17'),h('c55a30'),n*1.5-.25),h('5a1c10'),ss(.62,.72,n)*.4)
def kroket(L=.10,R=.0165): t=np.linspace(-1,1,120); r=R*np.sqrt(np.clip(1-np.abs(t)**7,0.02,1)); P,T=buis(np.stack([t*L/2,0*t,0*t+R],1),r,56); n=fbm(P*300,4); P+=((n-.5)*.0018)[:,None]*np.sign(P-[0,0,R]); return P,T,meng(h('8a4a14'),h('d99440'),n*1.9-.45)
def kist(): # houten fruitkist
    L=[]; W,D,H=.50,.32,.17
    def plank(cx,cy,cz,sx,sy,sz,k):
        ax=int(np.argmax([sx,sy,sz])); S=np.array([sx,sy,sz]); 
        for a in range(3):
            for s in(-1,1):
                i,j=[q for q in range(3) if q!=a]; u,v,T=rooster(60 if i==ax else 10,60 if j==ax else 10); P=np.zeros((len(u),3)); P[:,i]=(u-.5)*S[i]; P[:,j]=(v-.5)*S[j]; P[:,a]=s*S[a]/2; m=np.array([9,60,60.]); m=np.where(np.arange(3)==ax,6,120); n=fbm((P+[cx*3+k,cy*5,cz*7])*m,4); c=meng(h('a87d4c'),h('dcb884'),n*1.7-.35); c=meng(c,h('6b4724'),ss(.66,.74,n)*.6); e=np.minimum(S[i]/2-np.abs(P[:,i]),S[j]/2-np.abs(P[:,j])); c*= (.72+.28*ss(0,.004,e))[:,None]; Tn=T if (s>0)==((a!=1)) else T[:,::-1]; L.append((P+[cx,cy,cz],Tn,c))
    for k in range(3):
        z=.035+k*.055
        for s in(-1,1): plank(0,s*(D/2-.004),z,W,.008,.044,k+s); plank(s*(W/2-.006),0,z,.010,D-.016,.044,k*3+s)
    for sx in(-1,1):
        for sy in(-1,1): plank(sx*(W/2-.022),sy*(D/2-.018),H/2,.022,.022,H,sx*3+sy)
    for k in range(5): plank(0,-D/2+.035+k*(D-.07)/4,.006,W-.02,.050,.008,k+20)
    return samen(*L)
def kratje(): # kunststof veilingkrat, neutraal zodat elke kleur kan
    L=[]; W,D,H=.60,.40,.18
    def blok(cx,cy,cz,sx,sy,sz):
        S=np.array([sx,sy,sz])
        for a in range(3):
            for s in(-1,1):
                i,j=[q for q in range(3) if q!=a]; u,v,T=rooster(24,8); P=np.zeros((len(u),3)); P[:,i]=(u-.5)*S[i]; P[:,j]=(v-.5)*S[j]; P[:,a]=s*S[a]/2; P+= [cx,cy,cz]; n=fbm(P*70,3); c=np.clip(.80+.22*(n-.5)[:,None]*np.ones(3),0,1); L.append((P,T if (s>0)==(a!=1) else T[:,::-1],c))
    for s in(-1,1):
        for z,hh in((.012,.024),(.060,.018),(.105,.018),(.165,.030)): blok(0,s*(D/2-.006),z,W,.012 if hh<.03 else .022,hh); blok(s*(W/2-.006),0,z,.012 if hh<.03 else .022,D,hh)
        for k in range(9): blok(-W/2+.02+k*(W-.04)/8,s*(D/2-.006),H/2,.014,.010,H)
        for k in range(6): blok(s*(W/2-.006),-D/2+.02+k*(D-.04)/5,H/2,.010,.014,H)
    blok(0,0,.004,W-.01,D-.01,.008); return samen(*L)
def hoes(soort=0,grof=False):
    u,v,T=rooster(220,300)
    if grof: U_=np.array([0,.012,.045,.12,.35,.65,.88,.955,.988,1]); V_=np.array([0,.006,.022,.06,.2,.5,.8,.94,.978,.994,1]); u,v,T=rooster(9,10); u=U_[np.round(u*9).astype(int)]; v=V_[np.round(v*10).astype(int)]
    W,H,D=.074,.152,.010; x=(u-.5)*W; y=(v-.5)*H; r=.012; dx=np.maximum(np.abs(x)-W/2+r,0); dy=np.maximum(np.abs(y)-H/2+r,0); e=r-np.hypot(dx,dy); k=np.clip(e/.004,0,1); s_=np.where(np.hypot(dx,dy)>r,r/np.maximum(np.hypot(dx,dy),1e-6),1.); x=np.sign(x)*(np.minimum(np.abs(x),W/2-r)+dx*s_); y=np.sign(y)*(np.minimum(np.abs(y),H/2-r)+dy*s_); z=D*np.sqrt(np.clip(1-(1-k)**2,0,1)); n=fbm(np.stack([x*200,y*200,x*0],1),3)
    if soort==0: C=np.full((len(x),3),.93)*(.95+.08*n[:,None])
    elif soort==1: a=(np.floor(x/.0125)+np.floor(y/.0125))%2; C=np.where(a[:,None]>0,h('f3f0e8'),h('1c1f26'))
    elif soort==2: # delfts blauw
        q=np.stack([(x/.037)%1-.5,(y/.038)%1-.5],1); d=np.hypot(q[:,0],q[:,1]); a=np.arctan2(q[:,1],q[:,0]); b=ss(.03,.0,np.abs(d-.17-.06*np.cos(a*8)))+ss(.08,.05,d)+ss(.03,.0,np.abs(d-.40))*(np.cos(a*16)>0)+ss(.47,.49,np.abs(q).max(1)); C=meng(h('f6f5ee'),h('1b3f94'),b)
    else: q=np.stack([(x/.018+.5*(np.floor(y/.016)%2))%1-.5,(y/.016)%1-.5],1); d=np.hypot(q[:,0],q[:,1]); C=meng(h('f2b705') if soort==3 else h('e8467c'),h('ffffff'),ss(.32,.27,d))
    cam=(np.abs(x+W*.20)<W*.21)&(np.abs(y-H*.355)<H*.095); C=np.where(cam[:,None],h('17181b'),C)
    for cx,cy in((-.28,.40),(-.28,.315),(-.10,.357)): d=np.hypot(x-cx*W,y-cy*H); C=np.where((d<.0062)[:,None],h('3d4048'),C); C=np.where((d<.0042)[:,None],h('0b0d16'),C)
    z=np.where(cam,z+.0012,z); P=np.stack([x,y,z],1); q=P.copy(); q[:,2]=0; return samen((P,T,C),(q,T[:,::-1],np.full((len(q),3),.12)))
def ijs():
    u,v,T=rooster(420,300); P=np.stack([(u-.5)*.56,(v-.5)*.40,0*u],1); n=np.floor(fbm(P*70,2)*9)/9; m=fbm(P*160,3); e=np.clip(np.minimum(np.minimum(u,1-u)*.56,np.minimum(v,1-v)*.40)/.02,0,1); P[:,2]=(.030+n*.020+m*.008)*e; C=meng(h('b9d3dc'),h('fdfefe'),(n*.8+m*.9-.35)); return P,T,C
def zak(H=.24,W=.17,D=.10):
    u,v,T=rooster(320,240,True); a=u*2*np.pi; c,s_=np.cos(a),np.sin(a); k=1/np.maximum(np.maximum(np.abs(c),np.abs(s_)),1e-6); k=np.minimum(k,1.30); n=fbm(np.stack([c*3,s_*3,v*5],1),4); z=v*H; w=1-.10*v; P=np.stack([c*k*W/2*w,s_*k*D/2*w*(1-.45*v**3),z],1); P[:,:2]*=(1+(n-.5)*.16*np.minimum(1,v*3))[:,None]; f=fbm(P*120,3); C=meng(h('a9814f'),h('d3ab74'),n*1.2+f*.5-.35); C=meng(C,h('7c5a32'),ss(.05,.0,np.abs(np.abs(c)-np.abs(s_)))*.25); b=(np.abs(P[:,2]-H*.42)<H*.16)&(np.abs(c)*W<W*.30)&(np.abs(s_)>.5); C=np.where(b[:,None],C*.35+h('b3261e')*.65,C); return P,T,C
def plant():
    L=[]
    for k in range(26):
        u,v,T=rooster(14,40); a=k*2.4; f=k/25; w=.030*np.sin(np.clip(v*.94+.06,0,1)*np.pi)**.8; l=.10+.10*f; x=(u-.5)*2; hoek=1.45-.95*f; r=l*np.sin(v*1.2)/1.0*np.cos(hoek)+.01; z=l*v*np.sin(hoek)*(1-.30*v*(f+.2))+.0; P=np.stack([r*np.cos(a)-x*w*np.sin(a),r*np.sin(a)+x*w*np.cos(a),z+np.abs(x)*.006],1); n=fbm(P*50); C=meng(h('4a7c36'),h('8fbb5c'),n*1.1+v*.35-.25); C=meng(C,h('b7cf8c'),ss(.10,.0,np.abs(x))*.6); L+=[(P,T,C),(P-[0,0,.0008],T[:,::-1],C*.85)]
    return samen(*L)
GSO={'theed_blauw':'Cole_Hardware_Dishtowel_Blue','theed_wit':'Cole_Hardware_Dishtowel_BlueWhite','theed_bont':'Cole_Hardware_Dishtowel_Multicolors','theed_rood':'Cole_Hardware_Dishtowel_Red','theed_streep':'Cole_Hardware_Dishtowel_Stripe','theed_groen':'Tag_Dishtowel_18_x_26','theed_weef':'Tag_Dishtowel_Basket_Weave_Red_18_x_26','theed_dobby':'Tag_Dishtowel_Dobby_Stripe_Blue_18_x_26','theed_ruit':'Tag_Dishtowel_Green','theed_grijs':'Tag_Dishtowel_Waffle_Gray_Checks_18_x_26','hand_bloem':'Threshold_Hand_Towel_Blue_Medallion_16_x_27','hand_blauw':'Provence_Bath_Towel_Royal_Blue','hand_roze':'Threshold_Textured_Damask_Bath_Towel_Pink','was_linnen':'Home_Fashions_Washcloth_Linen','was_olijf':'Home_Fashions_Washcloth_Olive_Green',
'mand_wit':'Target_Basket_Medium','mand':'Threshold_Basket_Natural_Finish_Fabric_Liner_Small','mand_vak':'Smith_Hawken_Woven_BasketTray_Organizer_with_3_Compartments_95_x_9_x_13','bak_zwart':'Curver_Storage_Bin_Black_Small','mand_blauw':'RJ_Rabbit_Easter_Basket_Blue',
'pot_terra':'Cole_Hardware_Electric_Pot_Cabana_55','pot_paars':'Cole_Hardware_Electric_Pot_Assortment_55','pot_orchid':'Cole_Hardware_Orchid_Pot_85','pot_bruin':'Cole_Hardware_Flower_Pot_1025','pot_blauw':'Down_To_Earth_Ceramic_Orchid_Pot_Asst_Blue','pot_lime':'Down_To_Earth_Orchid_Pot_Ceramic_Lime','pot_rood':'Down_To_Earth_Orchid_Pot_Ceramic_Red','pot_turk':'Ecoforms_Garden_Pot_GP16ATurquois','pot_koraal':'Ecoforms_Plant_Container_GP16A_Coral','pot_geel':'Ecoforms_Plant_Container_QP_Harvest','pot_zand':'Ecoforms_Plant_Container_URN_NAT','pot_glad':'Sapota_Threshold_4_Ceramic_Round_Planter_Red','schotel_pot':'Cole_Hardware_Plant_Saucer_Brown_125',
'ramekin':'Utana_5_Porcelain_Ramekin_Large','kom_rood':'Bradshaw_International_11642_7_Qt_MP_Plastic_Bowl','botervloot':'Cole_Hardware_Butter_Dish_Square_Red','koekenpan':'Chefmate_8_Frypan','gietpan':'Calphalon_Kitchen_Essentials_12_Cast_Iron_Fry_Pan_Black','mok_groen':'Cole_Hardware_Mug_Classic_Blue','mok_geel':'Room_Essentials_Mug_White_Yellow','mok_wit':'Threshold_Porcelain_Coffee_Mug_All_Over_Bead_White','kom_geel':'Cole_Hardware_Bowl_Scirocco_YellowBlue','kom_bloem':'Now_Designs_Bowl_Akita_Black','kom_turk':'Room_Essentials_Bowl_Turquiose','kom_wit':'Threshold_Bead_Cereal_Bowl_White','kom_zand':'Footed_Bowl_Sand','tulband':'Nordic_Ware_Original_Bundt_Pan','bord_ring':'Threshold_Bistro_Ceramic_Dinner_Plate_Ruby_Ring','kan':'Threshold_Porcelain_Pitcher_White','theepot':'Threshold_Porcelain_Teapot_White','rooster':'Black_Decker_Stainless_Steel_Toaster_4_Slice','melkkan':'Aroma_Stainless_Steel_Milk_Frother_2_Cup','messen':'JA_Henckels_International_Premio_Cutlery_Block_Set_14Piece',
'sch_brogue':'Great_Jones_Wingtip','sch_boot':'Mens_Billfish_3Eye_Boat_Shoe_in_Dark_Tan_wyns9HRcEuH','sch_net':'Timberland_Mens_Earthkeepers_Stormbuck_Plain_Toe_Oxford','sch_luipaard':'Womens_Hikerfish_Boot_in_Black_Leopard_bVSNY1Le1sm','sch_pump':'Chelsea_BlkHeelPMP_DwxLtZNxLZZ','sch_loafer':'Mens_Tremont_Kiltie_Tassel_Loafer_in_Black_Amaretto','sch_bont':'UGG_Classic_Tall_Womens_Boots_Chestnut_7','sch_canvas':'Womens_Canvas_Bahama_in_Black','sch_wit':'Mens_Bahama_in_White_vSwvGMCo32f','sch_rood':'Timberland_Mens_Earthkeepers_Newmarket_6Inch_Cupsole_Boot','sch_rij':'Tory_Burch_Kiernan_Riding_Boot','sch_laars':'W_Lou_z0dkC78niiZ','sch_slip':'Mens_Santa_Cruz_Thong_in_Tan_r59C69daRPh','sch_roze':'Womens_Betty_Chukka_Boot_in_Salt_Washed_Red_AL2YrOt9CRy','sch_hak':'MARTIN_WEDGE_LACE_BOOT','sch_chukka':'Colton_Wntr_Chukka_y4jO0I8JQFW',
'hoed_bruin':'DPC_Handmade_Hat_Brown','hoed_stro':'DPC_tropical_Trends_Hat','kn_olifant':'Elephant','kn_beer':'Lovable_Huggable_Cuddly_Boutique_Teddy_Bear_Beige','kn_wasbeer':'Racoon','kn_eekhoorn':'Squirrel','kn_hond':'Dog','kn_orka':'Sootheze_Toasty_Orca','sp_ringen':'STACKING_RING','sp_xylofoon':'OVAL_XYLOPHONE','sp_cactus':'BALANCING_CACTUS','sp_heli':'HELICOPTER','sp_graver':'MINI_EXCAVATOR','sp_brandweer':'FIRE_TRUCK','sp_thee':'TEA_SET','sp_dino':'Dino_5','sp_trex':'Dino_3','sp_leeuw':'Schleich_Lion_Action_Figure','sp_paard':'Breyer_Horse_Of_The_Year_2015','sp_haai':'Weisshai_Great_White_Shark',
'klok':'Crosley_Alarm_Clock_Vintage_Metal','etui_paard':'Horse_Dreams_Pencil_Case','etui_paars':'Wishbone_Pencil_Case','rugzak':'Jansport_School_Backpack_Blue_Streak','prullenbak':'Hefty_Waste_Basket_Decorative_Bronze_85_liter','zeepbak':'Threshold_Bamboo_Ceramic_Soap_Dish','fohn':'Remington_TStudio_Hair_Dryer','doos_rood':'Closetmaid_Premium_Fabric_Cube_Red','doos_paars':'Room_Essentials_Fabric_Cube_Lavender','muis':'Razer_Taipan_White_Ambidextrous_Gaming_Mouse','lamp_zak':'HeavyDuty_Flashlight'}
YCB={'banaan':'011_banana','aardbei':'012_strawberry','appel':'013_apple','citroen':'014_lemon','perzik':'015_peach','peer':'016_pear','sinaas':'017_orange','pruim':'018_plum','mok_rood':'025_mug','bord_rood':'029_plate'}
# naam: (driehoeken, beeldmaat, ruwheid, metaal)
S={}
for n in GSO: S[n]=(160,256,.95,0) if n.startswith(('theed','hand','was')) else (900,320,.8,0) if n.startswith('mand') or n=='bak_zwart' else (300,192,.55,0) if n.startswith('pot') else (620,256,.55,0) if n.startswith('sch_') else (700,256,.95,0) if n.startswith('kn_') else (600,224,.5,0) if n.startswith('sp_') else (420,192,.18,0) if n.startswith(('mok','kom','bord','ram','kan','thee','boter')) else (450,224,.5,0)
for n in YCB: S[n]=(170,192,.38,0)
S.update(banaan=(170,192,.5,0),aardbei=(110,128,.35,0),mok_rood=(320,160,.2,0),bord_rood=(260,192,.2,0),koekenpan=(420,192,.4,.4),gietpan=(420,192,.5,.4),tulband=(500,192,.35,.5),rooster=(500,256,.25,.7),melkkan=(400,192,.25,.6),hoed_bruin=(420,224,.9,0),hoed_stro=(420,256,.95,0),schotel_pot=(180,128,.8,0))
EIGEN=dict(kaas=(kaas,520,512,.34),kaaspunt=(kaaspunt,130,256,.45),halvekaas=(halvekaas,420,384,.42),wafel=(wafel,150,224,.55),wafelstapel=(wafelstapel,700,256,.55),oliebol=(oliebol,200,160,.5),oliebol2=(lambda:oliebol(2),200,160,.5),oliebolsuiker=(lambda:oliebol(1,True),200,160,.75),friet1=(lambda:frietje(.075,1),30,64,.6),friet2=(lambda:frietje(.062,5),30,64,.6),friet3=(lambda:frietje(.088,9),30,64,.6),punt=(lambda:punt(h('d8262c'),h('f7f3ea')),110,128,.7),klodder=(klodder,120,96,.25),garnalen=(garnalen,900,320,.35),makreel=(vis,420,320,.22),haring=(haring,420,256,.25),zalm=(zalm,180,224,.28),tulp=(tulp,130,128,.5),tulpblad=(tulpblad,130,160,.55),roos=(roos,260,160,.6),zonnebloem=(zonnebloem,260,192,.65),sok=(sok,260,256,.95),brood=(brood,260,256,.7),stok=(stok,220,224,.7),croissant=(croissant,320,192,.45),bolletje=(bolletje,140,128,.6),tomaat=(tomaat,240,160,.22),komkommer=(komkommer,200,192,.35),aardappel=(aardappel,140,128,.85),ui=(ui,170,144,.4),paprika=(paprika,220,144,.2),paprikasteel=(paprikasteel,60,64,.6),wortel=(wortel,520,224,.6),bloemkool=(bloemkool,700,256,.75),broccoli=(broccoli,420,192,.85),sla=(sla,900,256,.5),ei=(ei,90,96,.55),worst=(worst,260,160,.3),kroket=(kroket,170,128,.75),kist=(kist,700,320,.85),kratje=(kratje,900,192,.45),hoes=(hoes,110,128,.35),hoes_ruit=(lambda:hoes(1),110,160,.35),hoes_delft=(lambda:hoes(2),110,192,.3),hoes_stip=(lambda:hoes(3),110,160,.35),hoes_roze=(lambda:hoes(4),110,160,.35),ijs=(ijs,520,320,.18),zak=(zak,220,224,.85),plant=(plant,560,224,.55))
for n,(f,t,z,r) in EIGEN.items(): S[n]=(t,z,r,0)
LAAG=dict(tomaat=lambda:tomaat(16),paprika=lambda:paprika(20),kaaspunt=kaaspunt_laag) # rechtstreeks grof gemaakt in plaats van teruggebracht
OPEN=('sla','tulp','tulpblad','roos','zonnebloem','bloemkool','plant')
sc=None
def leeg():
    global sc; bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.render.threads_mode='FIXED'; sc.render.threads=1; w=bpy.data.worlds.new('w'); sc.world=w; sc.view_settings.view_transform='Standard'
def net(naam,P,T,C=None):
    me=bpy.data.meshes.new(naam); me.from_pydata(P.tolist(),[],T.tolist()); me.validate(); o=bpy.data.objects.new(naam,me); sc.collection.objects.link(o)
    if C is not None: a=me.color_attributes.new('k','FLOAT_COLOR','POINT'); q=np.ones((len(me.vertices),4),'f4'); q[:,:3]=C[:len(q)]; a.data.foreach_set('color',q.ravel())
    return o
def kies(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active=obs[-1]
def doe(n):
    t0=time.time(); leeg(); tri,px,ru,me_=S[n]
    if n in EIGEN:
        P,T,C=EIGEN[n][0](); hi=net('hi',P,T,np.clip(C,0,1))
        if n not in OPEN: kies(hi); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT') # anders bakt de schaduw aan de binnenkant
        m=bpy.data.materials.new('h'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; k=nt.nodes.new('ShaderNodeVertexColor'); k.layer_name='k'; g=nt.nodes.new('ShaderNodeGamma'); g.inputs[1].default_value=2.2; nt.links.new(k.outputs[0],g.inputs[0]); nt.links.new(g.outputs[0],b.inputs['Base Color'])
    else:
        d=f'{SCAN}/gso/repo/models/{GSO[n]}' if n in GSO else f'{SCAN}/ycb/{YCB[n]}_google_16k/{YCB[n]}/google_16k'
        if n in YCB and not os.path.isdir(d): d=f'{SCAN}/ycb/{YCB[n]}/{YCB[n]}/google_16k'
        ob,tx=(f'{d}/model.obj',f'{d}/texture.png') if n in GSO else (f'{d}/textured.obj',f'{d}/texture_map.png'); bpy.ops.wm.obj_import(filepath=ob,forward_axis='Y',up_axis='Z'); hi=bpy.context.selected_objects[0]; m=bpy.data.materials.new('h'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; k=nt.nodes.new('ShaderNodeTexImage'); k.image=bpy.data.images.load(tx); nt.links.new(k.outputs[0],b.inputs['Base Color'])
    hi.data.materials.clear(); hi.data.materials.append(m); kies(hi); bpy.ops.object.shade_smooth(); V=np.empty(len(hi.data.vertices)*3,'f4'); hi.data.vertices.foreach_get('co',V); V=V.reshape(-1,3); lo_,hi_=V.min(0),V.max(0); mx=float((hi_-lo_).max())
    lo=hi.copy(); lo.data=hi.data.copy(); lo.name='lo'; sc.collection.objects.link(lo); kies(lo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=mx*2e-4); bpy.ops.object.mode_set(mode='OBJECT')
    g_=(lambda:hoes(0,True)) if n.startswith('hoes') else LAAG.get(n)
    if g_: P_,T_=g_()[:2]; bpy.data.objects.remove(lo); lo=net('lo',P_,T_); kies(lo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=mx*1e-4); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth(); tri=9999
    f=tri/max(1,sum(len(p.vertices)-2 for p in lo.data.polygons))
    if f<1: q=lo.modifiers.new('d','DECIMATE'); q.ratio=f; q.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    lo.data.materials.clear(); bm=bpy.data.materials.new('l'); bm.use_nodes=True; lo.data.materials.append(bm); 
    for a in list(lo.data.uv_layers): lo.data.uv_layers.remove(a)
    lo.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False) if n not in OPEN else None; bpy.ops.uv.smart_project(angle_limit=math.radians(68),island_margin=6/(px*2),area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT')
    W=px*2; beeld=lambda nm:bpy.data.images.new(nm,W,W,float_buffer=True); nd=bm.node_tree.nodes.new('ShaderNodeTexImage'); bm.node_tree.nodes.active=nd; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=mx*.03; bk.max_ray_distance=mx*.075; bk.margin=10; bk.use_clear=True; out={}
    for soort,smp in(('DIFFUSE',6),('AO',24)):
        im=beeld(soort); im.colorspace_settings.name='Non-Color' if soort=='AO' else 'Linear Rec.709'; nd.image=im; sc.cycles.samples=smp; kies(hi,lo)
        if soort=='DIFFUSE': bpy.ops.object.bake(type='DIFFUSE',pass_filter={'COLOR'})
        else: sc.world.light_settings.distance=mx*.6; bpy.ops.object.bake(type='AO')
        a=np.empty(W*W*4,'f4'); im.pixels.foreach_get(a); out[soort]=a.reshape(W,W,4)[::-1]
    k=np.clip(out['DIFFUSE'][...,:3],0,1); ao=np.clip(out['AO'][...,:1],0,1); al=out['DIFFUSE'][...,3:]; k=k*(.30+.70*ao**.8); k=k.reshape(px,2,px,2,3).mean((1,3)); k=np.where(k<=.0031308,k*12.92,1.055*np.maximum(k,1e-6)**(1/2.4)-.055)
    from PIL import Image; Image.fromarray(np.round(np.clip(k,0,1)*255).astype('u1')).save(f'{UIT}/{n}.png')
    # punten per hoek, normaal van het fijne model
    me=lo.data; me.calc_loop_triangles(); nt_=len(me.loop_triangles); tl=np.empty(nt_*3,'i4'); me.loop_triangles.foreach_get('loops',tl); vi=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); uv=np.empty(len(me.loops)*2,'f4'); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    hard=n in('kist','kratje','kaaspunt','halvekaas','doos_rood','doos_paars'); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32 if hard else 58)); cn=np.empty(len(me.loops)*3,'f4'); me.corner_normals.foreach_get('vector',cn); cn=cn.reshape(-1,3)
    P=co[vi[tl]]; P=P-[(lo_[0]+hi_[0])/2,(lo_[1]+hi_[1])/2,lo_[2]] if n not in('paprikasteel',) else P; np.savez(f'{UIT}/{n}.npz',P=P[:,[0,2,1]]*[1,1,-1],N=cn[tl][:,[0,2,1]]*[1,1,-1],UV=uv[tl]*[1,-1]+[0,1],px=px,ru=ru,me=me_); print(n,nt_,px,[round(float(v),3) for v in hi_-lo_],round(time.time()-t0,1),flush=True)
L=[n for n in S if (not ALLEEN or n in ALLEEN)]; L.sort(key=lambda n:-(len(n)%7)); 
for n in L[DEEL::DELEN]:
    try: doe(n)
    except Exception as e: print('FOUT',n,repr(e),flush=True)
print('KLAAR')
