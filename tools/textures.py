"""Stap 5: naadloze PBR-texturen, volledig procedureel (FFT-ruis is vanzelf periodiek).
Albedo = neutraal rond 0,5 zodat de echte kleur (luchtfoto / bouwstijl) erop vermenigvuldigd kan worden.
_n: R,G = normaal, B = ruwheid; albedo-alpha gaat niet mee in JPG, hoogte zit in de normaal."""
import numpy as np,os
from PIL import Image
from scipy import ndimage as ndi
N=1024; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','game','tex'); rng=np.random.default_rng(3)
fx=np.fft.fftfreq(N)[:,None]*N; fy=np.fft.fftfreq(N)[None]*N; F=np.hypot(fx,fy); F[0,0]=1
def noise(beta=1.5,lo=1,hi=512,sx=1,sy=1):
    f=np.hypot(fx*sx,fy*sy); f[0,0]=1; a=np.fft.fft2(rng.standard_normal((N,N)))*f**(-beta/1)*(F>=lo)*(F<=hi); a[0,0]=0; r=np.fft.ifft2(a).real; return (r-r.mean())/r.std()
def aniso(deg,lo=14,hi=420,ex=4.5,beta=.8):
    a=np.radians(deg); u=fx*np.cos(a)+fy*np.sin(a); v=-fx*np.sin(a)+fy*np.cos(a); f=np.hypot(u*ex,v); f[0,0]=1; q=np.fft.fft2(rng.standard_normal((N,N)))*f**(-beta)*(F>=lo)*(F<=hi); r=np.fft.ifft2(q).real; return (r-r.mean())/r.std()
def norm(h,s): 
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; n=np.stack([-gx,gy,np.ones_like(h)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)
def save(name,alb,h,s,rough):
    alb=np.clip(alb if alb.ndim==3 else np.repeat(alb[...,None],3,2),0,1); n=norm(h,s)
    Image.fromarray((alb*255).astype('u1')).save(f'{OUT}/{name}.jpg',quality=88); Image.fromarray(np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,np.clip(rough,0,1)]).clip(0,1).__mul__(255).astype('u1')).save(f'{OUT}/{name}_n.jpg',quality=88,subsampling=0)
def blur(a,s): return ndi.gaussian_filter(a,s,mode='wrap')
Y,X=np.mgrid[0:N,0:N]/N
def voronoi(k,j=.9):
    g=int(k); p=(np.stack(np.meshgrid(np.arange(g),np.arange(g),indexing='ij'),-1)+.5+(rng.random((g,g,2))-.5)*j)/g; pts=p.reshape(-1,2); ids=np.arange(len(pts)); P=np.concatenate([pts+[a,b] for a in(-1,0,1) for b in(-1,0,1)]); I=np.tile(ids,9)
    from scipy.spatial import cKDTree; d,i=cKDTree(P).query(np.stack([Y,X],-1).reshape(-1,2),k=2); return d[:,0].reshape(N,N)*g,(d[:,1]-d[:,0]).reshape(N,N)*g,I[i[:,0]].reshape(N,N),len(pts)
def bricks(nx,ny,joint,offs=.5,wob=.0):
    """halfsteensverband -> (voegmasker 0..1, steen-id, u,v binnen steen)"""
    wx=noise(2.2,1,40)*wob; wy=noise(2.2,1,40)*wob; x=(X+wx)*nx; y=(Y+wy)*ny; r=np.floor(y).astype(int); x=x+(r%2)*offs; c=np.floor(x).astype(int)%nx; u=x-np.floor(x); v=y-np.floor(y); dx=np.minimum(u,1-u)/nx*N; dy=np.minimum(v,1-v)/ny*N; d=np.minimum(dx,dy); return d,(r%ny)*nx+c,u,v
def herring(n):
    """keperverband met stenen 2:1; n = aantal steenbreedtes per tegel (veelvoud van 4)"""
    x=X*n;y=Y*n; i=np.floor(x).astype(int); j=np.floor(y).astype(int); k=(i-j)%4; hor=k<2
    # liggend: cel (i,j) k=0 links, k=1 rechts; staand: k=3 onder , k=2 boven
    x0=np.where(k==0,i,np.where(k==1,i-1,i)); y0=np.where(hor,j,np.where(k==3,j,j-1)); w=np.where(hor,2,1); h=np.where(hor,1,2); u=x-x0; v=y-y0; d=np.minimum(np.minimum(u,w-u),np.minimum(v,h-v))/n*N; return d,((x0%n)*n+(y0%n)),hor
def per(idx,n,lo,hi): return rng.uniform(lo,hi,n)[idx]
fine=noise(.6,60,512); mid=noise(1.2,8,200); big=noise(1.8,1,12)
# asfalt: steenslag in bitumen (2 m)
d1,e1,i1,n1=voronoi(150,1); st=per(i1,n1,.25,.85); chip=np.clip(e1*2.2,0,1); alb=.40+.17*(st-.5)*chip+.03*mid+.015*big+.02*fine; crack=np.exp(-(np.abs(noise(1.9,2,60))/.012)**2)*np.clip(noise(2,1,6)-.9,0,1); save('asphalt',alb-crack*.12,blur(chip*.7+st*.3,.7)-crack,1.6,.86-.1*chip*st)
# klinkers keperverband (1,6 m = 16 steenbreedtes van 10 cm)
d,i,hz=herring(16); s=np.clip((d-1.5)/3.2,0,1); t=per(i,256,-1,1); t2=per(i,256,-1,1); alb=(.50+.10*t+.03*mid+.03*fine)*s+(1-s)*(.27+.04*fine); a3=np.dstack([alb*(1+.028*t2),alb,alb*(1-.028*t2)]); save('klinker',a3+.012*big[...,None],blur(s*1.0+s*.25*t+.06*fine,.8),3.2,.80-.08*s)
# betontegels 30x30 (1,8 m = 6x6, halfsteens)
d,i,u,v=bricks(6,6,3,.5); s=np.clip((d-1.6)/2.4,0,1); t=per(i,36,-1,1); alb=(.52+.055*t+.035*mid+.035*fine+.01*big)*s+(1-s)*(.27+.05*fine); moss=np.clip(noise(1.6,3,90)-1.1,0,1)*(1-np.clip(d/16,0,1)); save('tegel',np.dstack([alb-.05*moss,alb,alb-.08*moss]),blur(s+s*.12*t+.05*fine+.10*s*(u-.5)*t,.9),2.6,.84-.04*s)
# natuursteen plein (2,4 m, stroken)
d,i,u,v=bricks(6,12,2,.5); s=np.clip((d-1.0)/1.8,0,1); t=per(i,72,-1,1); alb=(.52+.10*t+.045*fine+.03*mid)*s+(1-s)*.30; save('plein',alb,blur(s+.1*t*s+.04*fine,.8),2.0,.72-.06*t*s)
# grond / bosbodem
d1,e1,i1,n1=voronoi(46,1); lf=per(i1,n1,0,1); m=(lf>.55)*np.clip(e1*3,0,1); base=.34+.09*mid+.06*fine; a3=np.dstack([base*1.12,base*.95,base*.72])*(1-m[...,None])+np.dstack([.30+.2*lf,.24+.14*lf,.16+.06*lf])*m[...,None]; save('bodem',a3,blur(.6*mid+m*1.4+.3*fine,1.0),1.4,.95+0*mid)
# grind / zand
d1,e1,i1,n1=voronoi(70,1); st=per(i1,n1,-1,1); s=np.clip(e1*1.8,0,1); alb=(.55+.13*st)*s+.33*(1-s)+.03*mid; save('grind',alb,blur(s*(1-d1*.8),.8),4.5,.9+0*s)
# ballast (1,5 m)
d1,e1,i1,n1=voronoi(30,1); st=per(i1,n1,-1,1); s=np.clip(e1*2.4,0,1); alb=(.44+.12*st+.05*fine)*s+.15*(1-s); save('ballast',np.dstack([alb*1.06,alb,alb*.92]),blur(s*(1.1-d1)+.08*fine,1),9,.92+0*s)
# gras (2,5 m): korte sprieten in lagen
h=np.zeros((N,N)); col=np.zeros((N,N))
for L in range(6): h=np.maximum(h,aniso(L*31+5)*(.6+.09*L))
h=(h-h.mean())/h.std(); alb=.47+.12*h+.02*big; dry=np.clip(noise(1.2,6,160)-1.,0,1)*.22; save('gras',np.dstack([alb*(.93+dry*.6),alb*1.06,alb*(.66+dry*.2)]),blur(h,.8),2.2,.95+0*h)
# beton / stucwerk (2 m)
pits=np.clip(noise(1.0,40,300)-2.1,0,1); save('beton',.53+.03*mid+.02*fine+.012*big-.2*pits,-pits*2+.12*mid+.1*fine,1.0,.82+.03*mid)
# baksteen gevel: waalformaat 210x50 + voeg; 8 x 16 stenen = 1,76 x 0,96 m (halfsteens)
d,i,u,v=bricks(8,16,4,.5,.0006); s=np.clip((d-2.6)/2.2,0,1); t=per(i,128,-1,1); t2=per(i,128,-1,1); dark=per(i,128,0,1)<.12; alb=(.50+.085*t-.10*dark+.05*mid+.05*fine)*s+(1-s)*(.60+.05*fine); a3=np.dstack([alb*(1+.03*t2*s),alb,alb*(1-.035*t2*s)]); save('baksteen',a3,blur(s*1.0+.16*t*s+.16*fine*s+.05*mid,.8),3.2,.88-.05*s)
# damwand / metaal (1 m, 5 golven)
w=np.abs(((X*5)%1)-.5)*2; pr=np.clip((w-.3)*4,0,1); save('damwand',.53+.02*mid+.02*big-.04*(1-pr),blur(np.tile(pr[:1],(N,1)),2)*14,2.4,.46+.05*mid)
# houten delen (1,2 m, 8 planken, staand)
pi=np.floor(X*8).astype(int); u=X*8-pi; dd=np.minimum(u,1-u)/8*N; s=np.clip((dd-1.5)/2.5,0,1); t=per(pi,8,-1,1); gr=noise(1.1,6,512,sx=1.,sy=.05) ; alb=(.50+.09*t+.075*gr+.03*fine)*s+.12*(1-s); save('hout',np.dstack([alb*1.05,alb,alb*.92]),blur(s*2+.25*gr*s,.8),2.6,.80-.05*gr)
# dakpannen (1,2 m breed = 4 pannen, 1,36 m hoog = 4 rijen)
c=np.floor(X*4).astype(int); u=X*4-c; r=np.floor(Y*4).astype(int); v=Y*4-r; t=per(r*4+c,16,-1,1); prof=np.where(u<.72,np.sin(np.clip(u/.72,0,1)*np.pi)*-.55,np.sin((u-.72)/.28*np.pi)*.9); lift=v*.9; hh=prof*13+lift*10; edge=np.clip((1-v)*4*8,0,1)*np.clip(v*60,0,1); alb=(.50+.07*t+.04*mid+.04*fine+.07*prof)*(.55+.45*np.clip(v*14,0,1)); alb-=np.clip(noise(1.3,6,160)-1.2,0,1)*.12; save('dakpan',alb,blur(hh+.4*fine,1.2),.9,.72-.05*t)
# bitumen / grindlaag plat dak (2 m)
save('bitumen',.47+.05*fine+.04*mid+.012*big,blur(.7*fine+.4*mid,.7),1.0,.93+0*mid)
from PIL import ImageDraw
print({f:os.path.getsize(f'{OUT}/{f}')//1024 for f in sorted(os.listdir(OUT))})
names=['asphalt','klinker','tegel','plein','bodem','grind','ballast','gras','beton','baksteen','damwand','hout','dakpan','bitumen']; C=Image.new('RGB',(7*260,2*260))
for q,n in enumerate(names): C.paste(Image.open(f'{OUT}/{n}.jpg').crop((0,0,512,512)).resize((256,256),Image.LANCZOS),(q%7*260,q//7*260))
C.save(os.environ.get('NG_DATA','.')+'/tex.png')
