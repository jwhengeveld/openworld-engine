"""Stap 4: bomen, struiken, straatmeubilair, hekken, wegennet, tramlijnen, vaarroutes, namen en bezorgadressen."""
from rasters import *; import pickle,gzip,collections
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import pyarrow.parquet as pq, shapely.ops
from PIL import Image
import time; t0=time.time(); say=lambda *a:print(round(time.time()-t0),*a,flush=True)
land,ndsm,bld,cls,deck,topc,tun=laad('land','ndsm','bld','cls','deck','topc','tun'); deck=np.array(deck); rng=np.random.default_rng(7)
def px(x,y): return np.clip(((Y1-np.asarray(y))*2).astype(int),0,NY-1),np.clip(((np.asarray(x)-X0)*2).astype(int),0,NX-1)
def gz(fn,b): open(f'{OUT}/{fn}','wb').write(gzip.compress(b,9)); print(fn,os.path.getsize(f'{OUT}/{fn}'))
def coords(g): c=shapely.centroid(g); return np.stack([shapely.get_x(c),shapely.get_y(c)],1)
O=luchtfoto(); os.makedirs(OUT,exist_ok=True)
Image.fromarray(np.array(O)).resize((4096,round(4096*NY/NX)),Image.LANCZOS).save(f'{OUT}/ortho.jpg',quality=74,progressive=True,optimize=True); say('luchtfoto',os.path.getsize(f'{OUT}/ortho.jpg'))
# --- bomen
veg=np.where(ndi.binary_dilation(bld>0,iterations=2),0,ndsm).astype('f4'); veg[~np.isnan(deck)]=0; veg[ndi.binary_dilation(ras((g,1) for g in bgt('overigbouwwerk')[1])>0,iterations=2)&(cls!=17)]=0; veg[ras((shapely.Point(x,y).buffer(r),1) for x,y,r in HOOG)>0]=0   # luifels, tanks, masten en windmolens zijn geen bomen
_,g=bgt('vegetatieobject_punt'); T=coords(g); r,c=px(*T.T); mx=blokken(lambda a:ndi.maximum_filter(a,9),veg,pad=20); say('boomhoogte'); H=mx[r,c]; new=H<2.2; H=np.where(new,rng.uniform(4.5,7,len(H)),H); H=np.clip(H,3.5,31)
_o=np.arange(-6,7); _y,_x=[q.ravel() for q in np.meshgrid(_o,_o)]; _k=_y**2+_x**2<=36; _r=np.clip(r[:,None]+_y[_k],0,NY-1); _c=np.clip(c[:,None]+_x[_k],0,NX-1)   # een balkon of galerij naast de boom is geen kruin: een echte kruin vult het rondje van 3 m eromheen
smal=(H>8)&((np.asarray(veg)[_r,_c]>H[:,None]*.5).mean(1)<.5)&(np.asarray(bld)[_r,_c]>0).any(1); H[smal]=rng.uniform(5.5,8,int(smal.sum())); print('bomen met de hoogte van de flat ernaast',int(smal.sum()),'van',len(H))
area=blokken(lambda a:(ndi.uniform_filter((a>2.2).astype('f4'),25)*156).astype('f4'),veg,pad=30); Rc=np.clip(np.sqrt(area[r,c]/np.pi),1.2,6.0); Rc=np.minimum(Rc,.42*H); Rc=np.maximum(Rc,.2*H)
sm=blokken(lambda a:ndi.gaussian_filter(a,1.6),veg,pad=20); pk=(sm==blokken(lambda a:ndi.maximum_filter(a,11),sm,pad=20))&(sm>3.2); say('toppen'); pk&=np.isin(cls,[10,11,12,13,14,16,23,5,15]); pr,pc=np.nonzero(pk); del sm,pk; X=np.stack([(pc+.5)/2+X0,Y1-(pr+.5)/2],1)
vul=blokken(lambda a:ndi.uniform_filter((a>2.2).astype('f4'),7),veg,pad=20); dun=vul[pr,pc]<.48; del vul; print('geen boom maar een kabel of mast',int(dun.sum())); X=X[~dun]   # een kroon vult de omgeving, een hoogspanningskabel niet
far=cKDTree(T).query(X)[0]>3.4; X=X[far&binnen(X)]; r2,c2=px(*X.T); H2=np.clip(mx[r2,c2],3.2,31); R2=np.clip(np.minimum(np.sqrt(area[r2,c2]/np.pi),.4*H2),1.1,5.5)
A=np.concatenate([np.column_stack([T,H,Rc]),np.column_stack([X,H2,R2])]); r,c=px(A[:,0],A[:,1]); z=land[r,c]
kl=lambda dr,dc:O[np.clip(r+dr,0,NY-1),np.clip(c+dc,0,NX-1)].astype('f4'); col=np.mean([kl(i,j) for i in range(-3,4) for j in range(-3,4)],0); dkm=np.isnan(deck[r,c]); 
kind=np.where(A[:,2]<5.5,2,np.where(rng.random(len(A))<.22,1,0))  # 0 breed loof, 1 slank loof (populier/berk), 2 klein
con=(col[:,2]>col[:,0]*1.02)&(A[:,3]<.24*A[:,2]); kind[con]=3
tr=np.zeros(len(A),dtype=[('p','<i4',3),('h','u1'),('r','u1'),('k','u1'),('c','u1',3),('_','u1')]); tr['p'][:,0]=A[:,0]*20;tr['p'][:,1]=A[:,1]*20;tr['p'][:,2]=z*100;tr['h']=np.clip(A[:,2]*8,0,255);tr['r']=np.clip(A[:,3]*30,0,255);tr['k']=kind;tr['c']=col; tr=tr[dkm&(cls[r,c]!=17)]; print('bomen BGT',len(T),'uit AHN',len(X),np.bincount(kind)); UIT=dict(bomen=tr)
# --- struiken: lage begroeiing uit AHN
low=(ndsm>.45)&(ndsm<2.6)&(bld==0)&(cls!=15)&np.isin(cls,[10,11,12,23,13]); low&=blokken(lambda a:ndi.uniform_filter(a.astype('f4'),5)>.55,low,pad=10,dt=bool)
yy,xx=np.nonzero(low&(np.add.outer(np.arange(NY)%4,np.arange(NX)%4*4)==5)); k=rng.random(len(yy))<np.where(cls[yy,xx]==13,.45,.8); yy,xx=yy[k],xx[k]
S_=np.column_stack([(xx+.5)/2+X0+rng.uniform(-.7,.7,len(xx)),Y1-(yy+.5)/2+rng.uniform(-.7,.7,len(xx))]); i2=binnen(S_); S_=S_[i2]; r,c=px(*S_.T); hh=np.clip(np.mean([ndsm[np.clip(r+i,0,NY-1),np.clip(c+j,0,NX-1)] for i in(-1,0,1) for j in(-1,0,1)],0),.5,2.6); ok=bld[r,c]==0
sh=np.zeros(len(S_),dtype=[('p','<i4',3),('h','u1'),('k','u1')]); sh['p'][:,0]=S_[:,0]*20;sh['p'][:,1]=S_[:,1]*20;sh['p'][:,2]=land[r,c]*100;sh['h']=hh*80;sh['k']=rng.integers(0,255,len(S_)); sh=sh[ok]; print('struiken',len(sh)); 
if PIJP.get('fruitrijen'):   # boomgaarden: lage fruitbomen in rijen, langs de lange kant van het perceel
    dr,db=PIJP['fruitrijen']; L=[]
    for p,g in zip(*bgt('begroeidterreindeel')):
        if p.get('fysiek_voorkomen')!='fruitteelt': continue
        q=shapely.get_coordinates(shapely.oriented_envelope(g)); d=np.diff(q[:3],axis=0); d=d[np.hypot(*d.T).argmax()]; d/=max(np.hypot(*d),1e-6); n=np.array([-d[1],d[0]]); m=np.array(g.centroid.coords[0]); r=np.hypot(g.bounds[2]-g.bounds[0],g.bounds[3]-g.bounds[1])/2
        u,v=np.meshgrid(np.arange(-r,r,db),np.arange(-r,r,dr)); X=m+u.reshape(-1,1)*d+v.reshape(-1,1)*n+rng.uniform(-.25,.25,(u.size,2)); L.append(X[shapely.contains_xy(g.buffer(-1.5),X)])
    X=np.concatenate(L+[np.zeros((0,2))]); X=X[binnen(X)]; r,c=px(*X.T); k=(bld[r,c]==0)&np.isin(cls[r,c],[10,11,12,23,16]); X,r,c=X[k],r[k],c[k]
    fr=np.zeros(len(X),dtype=sh.dtype); fr['p'][:,0]=X[:,0]*20;fr['p'][:,1]=X[:,1]*20;fr['p'][:,2]=land[r,c]*100;fr['h']=rng.uniform(1.7,2.5,len(X))*80;fr['k']=rng.integers(0,255,len(X)); sh=np.concatenate([sh,fr]); print('fruitbomen',len(fr))
UIT['struiken']=sh; say('struiken')
# --- meubilair
def boom(k):   # zoekboom van rasterpunten (1 m) van de gegeven klassen
    q=np.argwhere(np.isin(cls[::2,::2],k)); return cKDTree(np.column_stack([q[:,1]+.25+X0,Y1-q[:,0]-.25]))
im=boom([1,2]); ind=boom([1,2,3,4,7])
def face(P,I=im):
    q=I.data[I.query(P)[1]]; return np.arctan2(q[:,1]-P[:,1],q[:,0]-P[:,0])
def zz(P,lvl=None):
    r,c=px(*P.T); d=deck[r,c]; return np.where((np.asarray(lvl)>0)&~np.isnan(d),d,land[r,c]) if lvl is not None else land[r,c]
F={}
def put(name,coll,key,vals,I=im,snap=None):
    p,g=bgt(coll); k=[i for i,a in enumerate(p) if (vals is None or a.get(key) in vals)]
    if not k: return
    P=coords(g[k]); lv=[p[i].get('relatieve_hoogteligging') or 0 for i in k]; a=face(P,I); r,c=px(*P.T); ok=(bld[r,c]==0)&(cls[r,c]!=17); F[name]=np.round(np.column_stack([P,zz(P,lv),a])[ok],2).tolist(); print(name,len(F[name]),end=' ')
put('lamp','paal','plus_type',['lichtmast']); put('paaltje','paal','plus_type',['afsluitpaal']); put('vlag','paal','plus_type',['vlaggenmast']); put('verkeerslicht','paal','plus_type',['verkeersregelinstallatiepaal'])
put('bord','bord','plus_type',['verkeersbord']); put('fietsenrek','straatmeubilair','plus_type',['fietsenrek'],ind); put('bank','straatmeubilair','plus_type',['bank'],ind); put('abri','straatmeubilair','plus_type',['abri']); put('brievenbus','straatmeubilair','plus_type',['brievenbus']); put('speel','straatmeubilair','plus_type',['speelvoorziening']); put('kunst','straatmeubilair','plus_type',['kunstobject'])
put('kast','kast','plus_type',None); put('mast','mast','plus_type',None); put('prullenbak','straatmeubilair','plus_type',['afvalbak'])
I=pq.read_table(f'{D}/infrastructure.parquet').to_pylist()
def osm(name,cl):
    g=[to_local(shapely.from_wkb(x['geometry'])) for x in I if x['class'] in cl]; P=np.array([[q.centroid.x,q.centroid.y] for q in g]).reshape(-1,2); P=P[binnen(P)]
    if not len(P): return
    F[name]=np.round(np.column_stack([P,zz(P),face(P,ind)]),2).tolist(); print(name,len(P),end=' ')
osm('prullenbak',['waste_basket']); osm('container',['recycling'])
# straatnaamborden met echte namen
p,g=bgt('openbareruimtelabel'); nm=[a.get('openbare_ruimte_naam') or a.get('tekst') or a.get('openbareruimtenaam') for a in p]; print('\nlabelvelden',sorted(p[0].keys())[:40] if p else ''); 
S=pq.read_table(f'{D}/segment.parquet').to_pylist(); seg=[]
for s in S:
    l=to_local(shapely.from_wkb(s['geometry']))
    if binnen(l): seg.append((s,l))
named=[(s['names']['primary'],l) for s,l in seg if s['subtype']=='road' and (s.get('names') or {}).get('primary')]; ntr=shapely.STRtree([l for _,l in named])
p,g=bgt('bord'); k=[i for i,a in enumerate(p) if a.get('plus_type')=='straatnaambord']; P=coords(g[k]).reshape(-1,2); a=face(P); zb=zz(P); F['naam']=[] if not named else [[round(float(q[0]),2),round(float(q[1]),2),round(float(z_),2),round(float(an),2),named[ntr.nearest(shapely.Point(*q))][0]] for q,z_,an in zip(P,zb,a)]
# --- hekken, muren, hagen
W=[]
def line(g,z,h,k):
    for l in shapely.get_parts(shapely.boundary(g) if 'Polygon' in g.geom_type else g):
        c=shapely.get_coordinates(shapely.segmentize(l.simplify(.08),6.0)); zc=sample(land,c[:,0],c[:,1])
        for a,b,za,zb_ in zip(c[:-1],c[1:],zc[:-1],zc[1:]): W.append((*a,za,*b,zb_,h,k))
p,g=bgt('scheiding_lijn')
for a,b in zip(p,g):
    t=a.get('plus_type') or ''; q=a.get('type')
    if a.get('relatieve_hoogteligging'): continue
    line(b,0,*({'hek':(1.1,0),'muur':(1.5,1),'geluidsscherm':(2.6,2)}.get(q) or ((1.2,0) if t=='draadraster' else (None,None)))) if q in('hek','muur','geluidsscherm') or t=='draadraster' else None
p,g=bgt('vegetatieobject_lijn')
for b in g: line(b,0,1.3,3)
for x in I:
    if x['class']=='hedge':
        b=to_local(shapely.from_wkb(x['geometry']))
        if binnen(b): line(b,0,1.4,3)
if os.path.exists(f'{D}/fences.npy'):
    for f in np.load(f'{D}/fences.npy'):
        za=float(sample(land,[f[0]],[f[1]])[0]); zb_=float(sample(land,[f[2]],[f[3]])[0]); W.append((f[0],f[1],za,f[2],f[3],zb_,1.8,4))
# hekken op een brug: het dek heeft al een leuning, dus de losse lijn op maaiveldhoogte vervalt; wat half op het dek staat krijgt dekhoogte
dkh=np.asarray(laad('deck')[0]); DKR=ndi.binary_dilation(np.nan_to_num(dkh-land,nan=0)>.8,iterations=2)
def opdek(x,y): r,c=px(np.array([x]),np.array([y])); return bool(DKR[r[0],c[0]])
def dekz(x,y,z):
    r,c=px(np.array([x]),np.array([y])); v=dkh[max(0,r[0]-3):r[0]+4,max(0,c[0]-3):c[0]+4]; v=v[np.isfinite(v)]; return float(np.median(v)) if len(v) else z
n0=len(W); W2=[]
for f in W:
    a,b,mi=opdek(f[0],f[1]),opdek(f[3],f[4]),opdek((f[0]+f[3])/2,(f[1]+f[4])/2)
    if (a and b) or (mi and (a or b)): continue
    if a: f=(f[0],f[1],dekz(f[0],f[1],f[2]),*f[3:])
    if b: f=(*f[:5],dekz(f[3],f[4],f[5]),*f[6:])
    W2.append(f)
W=W2; print('hekken op bruggen weg',n0-len(W))
if os.path.exists(f'{D}/rail.f4'):
    for f in np.fromfile(f'{D}/rail.f4','<f4').reshape(-1,6): W.append((*f,1.05,5))
# leuning langs een steile rand waar je er anders af loopt, tenzij er al een hek staat
SR=np.load(f'{D}/steilrand.npy',allow_pickle=True); H0=shapely.STRtree([shapely.linestrings([(f[0],f[1]),(f[3],f[4])]) for f in W]); n0=len(W); VERH=ndi.binary_dilation(np.isin(np.asarray(laad('cls')[0]),(1,2,3,4,5,6,7,8,9,14,15)),iterations=1)
for l,v,so in SR:
    if v<1.05 or so=='vlak' or l.geom_type!='LineString': continue
    c=shapely.get_coordinates(shapely.segmentize(l.simplify(.05),6.0)); d=c[1:]-c[:-1]; n=np.column_stack([-d[:,1],d[:,0]])/np.maximum(np.hypot(*d.T),1e-6)[:,None]; m=(c[1:]+c[:-1])/2+n*1.0
    for a,b,k,q in zip(c[:-1],c[1:],n,m):
        r,o=px(q[:1],q[1:2])
        if not VERH[r[0],o[0]] or len(H0.query(shapely.linestrings([a,b]),predicate='dwithin',distance=1.3)): continue
        z=[float(sample(land,[u[0]+k[0]*1.1],[u[1]+k[1]*1.1])[0])+.08 for u in(a,b)]; W.append((*(a+k*.02),z[0],*(b+k*.02),z[1],1.05,5))
print('leuningen langs steile randen',len(W)-n0)
W=np.array(W,'<f4').reshape(-1,8); print('hekwerk',np.bincount(W[:,7].astype(int))); UIT['hekken']=W; say('hekken')
# --- parkeervakken -> geparkeerde auto's
p,g=bgt('wegdeel'); cars=[]
for a,b in zip(p,g):
    if a['functie']!='parkeervlak' or (a.get('relatieve_hoogteligging') or 0): continue
    m=b.minimum_rotated_rectangle
    if m.geom_type!='Polygon': continue
    c=np.array(m.exterior.coords)[:4]; e1,e2=c[1]-c[0],c[3]-c[0]; L,B=np.hypot(*e1),np.hypot(*e2); o=c[0]
    if L<B: o=c[1]; e1,e2=c[2]-c[1],c[0]-c[1]; L,B=B,L
    e1/=max(L,.01);e2/=max(B,.01)
    if B<1.6 or L<4.2 or b.area/(L*B)<.35: continue
    al=B<3.4; step=5.8 if al else 2.5; rows=1 if B<9 else int(B//5.2)
    for row in range(min(rows,12)):
        off=B/2 if rows==1 else (row+.5)*B/rows
        for t in np.arange(step/2,L-step/2+.3,step):
            q=o+e1*t+e2*off
            if rng.random()<.62 and b.contains(shapely.Point(*q)):
                h=np.arctan2(*(e1 if al else e2)[::-1])+(np.pi if rng.random()<.35 else 0)+rng.normal(0,.02); cars.append((*(q+rng.normal(0,.12,2)),float(sample(land,[q[0]],[q[1]])[0])-.08,h))
cars=np.array(cars,'<f4').reshape(-1,4); print('geparkeerd',len(cars)); UIT['geparkeerd']=cars
# --- wegennet
CLR={'primary':0,'secondary':1,'tertiary':2,'unclassified':3,'residential':4,'living_street':5,'service':6,'cycleway':7,'footway':8,'pedestrian':9,'path':10}
nodes={}; edges=[]; names=[]
def nid(q):
    k=(round(q[0]*2),round(q[1]*2)); return nodes.setdefault(k,len(nodes))
lm=cKDTree(np.argwhere(~np.isnan(deck))[::7])
for s,l in seg:
    if s['subtype']!='road' or s['class'] not in CLR: continue
    fl=set(sum([list(x['values'] or []) for x in (s.get('road_flags') or [])],[])); 
    if 'is_indoor' in fl: continue
    tn_rng=[(x.get('between') or [0,1]) for x in (s.get('road_flags') or []) if 'is_tunnel' in (x['values'] or [])]
    if tn_rng and not tun[px(*shapely.get_coordinates(shapely.segmentize(l,2.0)).T)].any(): continue   # garages en onderdoorgangen in gebouwen
    br='is_bridge' in fl; one=0; den=False
    for r_ in s.get('access_restrictions') or []:
        w=r_.get('when') or {}
        if w.get('vehicle') and PIJP.get('hoogteVrij'): continue   # 'niet hoger dan 4,8 m' (onder de bovenleiding van een tram) sluit de weg niet voor auto's
        if r_['access_type']=='denied' and not w.get('mode') and not w.get('using') and not w.get('recognized'):
            if w.get('heading')=='backward': one=1
            elif w.get('heading')=='forward': one=-1
            elif not w.get('during') : den=True
    if den and CLR[s['class']]<=6: continue
    br_rng=[(x.get('between') or [0,1]) for x in (s.get('road_flags') or []) if 'is_bridge' in (x['values'] or [])]
    at_=sorted({round(c['at'],5) for c in s['connectors']}|{0,1}); n=(s.get('names') or {}).get('primary') or ''
    if n not in names: names.append(n)
    for a,b in zip(at_[:-1],at_[1:]):
        L=l.length
        if (b-a)*L<.3: continue
        q=shapely.ops.substring(l,a*L,b*L); q=q.simplify(.15); c=shapely.get_coordinates(shapely.segmentize(q,6.0)); 
        if not binnen(c,-15).any(): continue
        if not os.path.exists(GRENS_PAD):   # de stad loopt tot de rand van de kaart: wegen houden daar op, anders rijdt het verkeer het niets in
            k=binnen(c,-4); w=max(np.split(np.arange(len(c)),np.nonzero(np.diff(k.astype(int)))[0]+1),key=lambda i:len(i)*k[i[0]]); c=c[w]
            if not k[w[0]] or len(c)<2: continue
        r,cc=px(*c.T); d=deck[r,cc]; isb=[any(x[0]*L-1<=l.project(shapely.Point(*w_))<=x[1]*L+1 for x in br_rng) for w_ in c]; ist=[any(x[0]*L-1<=l.project(shapely.Point(*w_))<=x[1]*L+1 for x in tn_rng) for w_ in c]; z_=np.where((np.array(isb)|(tun[r,cc]>0))&~np.array(ist)&~np.isnan(d),d,land[r,cc])
        if one==-1: c=c[::-1]; z_=z_[::-1]
        edges.append(dict(a=nid(c[0]),b=nid(c[-1]),k=CLR[s['class']],o=1 if one else 0,n=names.index(n),p=np.round(np.column_stack([c,z_]),2).ravel().tolist()))
print('wegen',len(edges),'knopen',len(nodes),'namen',len(names))
from aanvullen import aanvullen; aanvullen(F,edges,names,px,land,bld,cls,deck,np.random.default_rng(11),face,ind)
RL=[l for l in (to_local(shapely.from_wkb(s['geometry'])) for s in S if s['subtype']=='rail' and s['class'] in SPOOR)]
def stuk(a,b,tol=12):
    """het spoor van a naar b (coordinaten van de uiteinden), zo nodig omgedraaid"""
    for l in RL:
        c=shapely.get_coordinates(l)
        for q in(c,c[::-1]):
            if np.hypot(*(q[0]-a))<tol and np.hypot(*(q[-1]-b))<tol: return q
    raise SystemExit(f'spoor {a}->{b} niet gevonden')
SP=np.load(f'{D}/spoor.npy'); st_=cKDTree(SP[:,:2])
def spoorz(c,vlak=False):
    """hoogte van het spoorbed; met vlak=True liggen de rails op overwegen gelijk met het wegdek"""
    if not len(SP): return land[px(*c.T)]
    z=SP[st_.query(c)[1],2]
    if vlak:
        r,cc=px(*c.T); d=deck[r,cc]; b=(topc[r,cc]>0)&~np.isnan(d)&~((tun[r,cc]>0)&(cls[r,cc]==19)); k=np.where(b,topc[r,cc],cls[r,cc]); h=np.where(b,d,land[r,cc])+OFFS[k]; w=np.isin(k,[1,2,3,4,5,6,9,14,15])&(np.abs(h-z)<.45); z=np.where(w,h-.055,z)
    return z
DEEL=[shapely.get_coordinates(q) for q in shapely.get_parts(shapely.line_merge(shapely.union_all(RL)))]   # spoor tussen de wissels
def stuk2(a,b,tol=6):
    for c in DEEL:
        for q in(c,c[::-1]):
            if np.hypot(*(q[0]-a))<tol and np.hypot(*(q[-1]-b))<tol: return q
    raise SystemExit(f'wisseldeel {a}->{b} niet gevonden')
def route(*st,start=None):
    """aaneengesloten rijlijn binnen het gebied, elke 5 m een punt met hoogte"""
    c=np.concatenate([x if isinstance(x,np.ndarray) else stuk(*x) for x in st]); c=c[np.r_[True,np.hypot(*np.diff(c,axis=0).T)>.05]]; c=shapely.get_coordinates(shapely.segmentize(shapely.LineString(c),5.0)); k=np.nonzero(binnen(c,-12))[0]; c=c[k[0]:k[-1]+1]
    return np.round(np.column_stack([c,spoorz(c)]),2)
# de lijnen 20 en 21 zijn met de hand uit de losse stukken spoor gelegd (punten uit pijplijn.json); een stad zonder 'tram' krijgt wel de rails, maar er rijdt niets op
lijnen=[]
if TR:=PIJP.get('tram'):
  N0,NS,CZ,CN,MW,ZE,IJ,IJ2,W1,W2,O1,UT=(tuple(TR[k]) for k in('NOORD','NS','CZ','CN','MW','ZE','IJ','IJ2','W1','W2','O1','UIT'))
  # de tram keert op het westelijke spoor van Nieuwegein-Zuid en wisselt daarna naar het oostelijke
  _e=stuk2(O1,CN); _k=int(np.argmin(np.hypot(_e[:,0]-MW[0],_e[:,1]-MW[1]))); KEER=[stuk2(ZE,W2),stuk2(W2,W1),stuk2(W1,O1),_e[:_k+1]]
  lijnen=[dict(n='20',r=[route((N0,CZ),(CZ,ZE)),route(*KEER,(MW,CN),(CN,NS),(NS,UT))]),dict(n='21',r=[route((N0,CZ),(CZ,IJ)),route((IJ2,CN),(CN,NS),(NS,UT))])]
for l in lijnen: print('lijn',l['n'],[(len(q),q[0,:2].round(),q[-1,:2].round()) for q in l['r']])
HL=[tuple(h) for h in PIJP.get('tramHaltes',[])]
# perrons langs elke rijrichting: [naam, begin, eind, kant (1 rechts, -1 links), binnenrand, buitenrand] in meters
def perrons(q):
    c=q[:,:2]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; S=np.arange(0,s[-1],1.); P=np.column_stack([np.interp(S,s,c[:,0]),np.interp(S,s,c[:,1])]); t=np.gradient(P,axis=0); t/=np.hypot(*t.T)[:,None]; o=[]
    def kl(w): r,cc=px(P[:,0]+t[:,1]*w,P[:,1]-t[:,0]*w); a=topc[r,cc]; return np.where(a>0,a,cls[r,cc])==20
    for kant in(1,-1):
        ws=np.arange(0.,10.,.25); M=np.array([kl(w*kant) for w in ws]); j=M[:14].any(0); j=ndi.binary_opening(ndi.binary_closing(j,iterations=6),iterations=10); lab,n=ndi.label(j)
        for a in ndi.find_objects(lab):
            m=M[:,a[0]]; r_=[(ws[(i:=int(np.argmax(v)))],ws[i+(int(np.argmin(v[i:])) if not v[i:].all() else len(v)-i-1)]) for v in m.T if v[:14].any()]; w0,w1=map(float,np.median(np.array(r_),0)); mid=P[(a[0].start+a[0].stop)//2]; h=min(HL,key=lambda h:np.hypot(h[1]-mid[0],h[2]-mid[1])) if HL else ('Halte',mid[0],mid[1]); o.append([h[0],int(a[0].start),int(a[0].stop),kant,w0,w1,round(float(np.hypot(h[1]-mid[0],h[2]-mid[1])))])
    return sorted(o,key=lambda x:x[1])
# het spoor langs elk perron precies op instapafstand leggen (de hartlijnen in de bron liggen er tot een meter naast)
INSTAP=1.52; oud=[np.zeros((0,2))]; ver=[np.zeros((0,2))]
for l in lijnen:
    for q in l['r']:
        c0=q[:,:2].copy()
        for keer_ in(0,1):
            c=q[:,:2].copy(); s_=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; d=np.zeros(len(c)); t=np.gradient(c,axis=0); t/=np.hypot(*t.T)[:,None]
            for n,a,b,kant,w0,w1,_ in perrons(q): u=np.clip(1-np.maximum(a-6-s_,s_-b-6)/50,0,1); d+=kant*(w0-INSTAP)*u*u*(3-2*u)
            q[:,:2]=c+np.column_stack([t[:,1],-t[:,0]])*d[:,None]
        oud.append(c0); ver.append(q[:,:2]-c0); q[:,:2]=np.round(q[:,:2],2)
ot=cKDTree(np.concatenate(oud)); ov=np.concatenate(ver)
for l in lijnen:
    l['p']=[perrons(q) for q in l['r']]
    for i,p in enumerate(l['p']): print('perrons',l['n'],i); [print('   ',x) for x in p]
rails=[]; m=shapely.line_merge(shapely.union_all([l for l in RL]))
for l in sorted(shapely.get_parts(m),key=lambda q:-q.length):
    c=shapely.get_coordinates(shapely.segmentize(l,5.0)); k=binnen(c); w=np.split(np.arange(len(c)),np.nonzero(np.diff(k.astype(int)))[0]+1)
    for i in w:
        if k[i[0]] and len(i)>2: q=c[i]; dd,ii=ot.query(q); z_=spoorz(q,True); q=q+np.where(dd<1.5,1,0)[:,None]*ov[ii] if len(ov) else q; rails.append(np.round(np.column_stack([q,z_]),2).ravel().tolist())
print('spoor',len(rails),[len(x)//3 for x in rails][:20])
# --- vaarroutes: middellijnen van de grote wateren
WL=pq.read_table(f'{D}/water.parquet').to_pylist(); wr=collections.defaultdict(list); ed=ndi.distance_transform_edt(cls[::2,::2]==17); vaar=[]; VW=PIJP.get('vaarwegen')   # zonder lijst telt elk benoemd kanaal en elke rivier
for x in WL:
    n=(x.get('names') or {}).get('primary'); q=to_local(shapely.from_wkb(x['geometry']))
    if q.geom_type=='LineString' and x['class'] in('canal','river') and binnen(q): wr[n if VW is None or n in VW else None].append(q)
for n,q in wr.items():
    if n is None: continue
    for l in shapely.get_parts(shapely.line_merge(shapely.union_all(q))):
        c=shapely.get_coordinates(shapely.segmentize(l,12.0)); d=ed[np.clip((Y1-c[:,1]).astype(int),0,NY//2-1),np.clip((c[:,0]-X0).astype(int),0,NX//2-1)]; k=(d>4.5)&binnen(c,-20)
        for i in np.split(np.arange(len(c)),np.nonzero(np.diff(k.astype(int)))[0]+1):
            if k[i[0]] and len(i)>14: g_=c[i]; r_,c_=px(*g_.T); y_=ndi.gaussian_filter1d(ndi.median_filter(land[r_,c_],15,mode='nearest'),6,mode='nearest'); vaar.append(dict(n=n,p=np.round(np.column_stack([g_[:,0],-g_[:,1],y_]),2).ravel().tolist(),b=round(float(np.percentile(d[i],10)),1)))
print('vaarroutes',[(v['n'],len(v['p'])//3*12,v['b']) for v in vaar])
# --- adressen
A=pq.read_table(f'{D}/address.parquet',columns=['street','number','geometry']).to_pylist(); ag=to_local(shapely.from_wkb([x['geometry'] for x in A])); P=np.stack([shapely.get_x(ag),shapely.get_y(ag)],1); k=np.nonzero(binnen(P,-60,SPEEL))[0]; k=rng.permutation(k); mot=shapely.STRtree([l for s,l in seg if s['subtype']=='road' and s['class'] in('residential','living_street','tertiary','unclassified')]); ml=mot.geometries; ad=[]; k=k if len(ml) else [];seen=collections.Counter()
for i in k:
    s=A[i]['street']
    if seen[s]>=3: continue
    q=shapely.Point(*P[i]); l=ml[mot.nearest(q)]
    if l.distance(q)>28: continue
    t=l.interpolate(l.project(q)); seen[s]+=1; ad.append([s,A[i]['number'],round(t.x,1),round(t.y,1)])
    if len(ad)>=900: break
# --- vrije doorgang voor verkeer, fietsers en voetgangers
from vrij import Net,van_de_gevel,omleiden
van_de_gevel(edges,np.concatenate([np.asarray(v).reshape(-1,6) for v in pickle.load(open(f'{D}/uit_panden_open.pkl','rb'))['segs'].values()]+[np.load(f'{D}/uit_bouwsel.npy').reshape(-1,6)]),lambda P:ndi.binary_dilation(~np.isnan(deck),iterations=3)[px(*P.T)])
inpand=lambda P:bld[px(*P.T)]>0
from knip import plaza,noord,strook,buiten
JP=plaza(); OVERD=shapely.union_all([shapely.make_valid(shapely.Polygon(noord(p))) for p,h,f in JP['gangen'].values()]+[strook(r,1.7,.3) for r in JP['puien']+buiten() if r[2] not in('boven','onder')]); shapely.prepare(OVERD); binnen=lambda P:shapely.intersects_xy(OVERD,P[:,0],P[:,1])   # overdekt, of vlak voor een pui
_VD=PIJP.get('vrijeDeur')
deur=(lambda P:(P[:,0]>_VD[0])&(P[:,0]<_VD[1])&(P[:,1]>_VD[2])&(P[:,1]<_VD[3])) if _VD else (lambda P:np.zeros(len(P),dtype=bool))   # vrije doorgang uit pijplijn.json
UIT['bomen']=UIT['bomen'][~(binnen(UIT['bomen']['p'][:,:2]/20.)|deur(UIT['bomen']['p'][:,:2]/20.))]; UIT['struiken']=UIT['struiken'][~binnen(UIT['struiken']['p'][:,:2]/20.)]; h_=UIT['hekken']; UIT['hekken']=h_[~(binnen(h_[:,:2])|binnen(h_[:,3:5]))]
for n,l in F.items():
    if l: k_=binnen(np.array([q[:2] for q in l],float)); F[n]=[q for q,w in zip(l,k_) if not w]; k_.any() and print('  onder dak of voor een pui weg:',n,int(k_.sum()))
for e in edges:   # wegen dwars door een pand: daar rijdt en loopt niemand
    c=np.array(e['p']).reshape(-1,3); q=shapely.get_coordinates(shapely.segmentize(shapely.LineString(c[:,:2]),1.)); r,cc=px(*q.T); e['pand']=int(((bld[r,cc]>0)&(tun[r,cc]==0)).sum())
print('wegen door panden',collections.Counter(e['k'] for e in edges if e['pand']>=5))
edges=[e for e in edges if e.pop('pand')<5]
# eerst gaan de hekken open waar een baan erdoor moet, dan zoekt elke baan de vrije weg langs wat overblijft; daarna wijken bomen, palen en hekken voor de nieuwe lijnen
UIT['hekken']=Net(edges).hekken(UIT['hekken'],dict(auto=1.25,fiets=.8,voet=.7)); _h=UIT['hekken']; _zacht=~np.isin(cls,[1,2,3,4,5,6,7,8,9,14,15,21])
edges=omleiden(edges,np.concatenate([np.asarray(v).reshape(-1,6) for v in pickle.load(open(f'{D}/uit_panden_open.pkl','rb'))['segs'].values()]+[np.load(f'{D}/uit_bouwsel.npy').reshape(-1,6),np.load(f'{D}/uit_tunnelwand.npy').reshape(-1,6),np.column_stack([_h[:,0],_h[:,1],_h[:,3],_h[:,4],np.minimum(_h[:,2],_h[:,5])-.3,np.maximum(_h[:,2],_h[:,5])+_h[:,6]])]),lambda P:land[px(*P.T)],lambda P:_zacht[px(*P.T)].astype(float)); say('omleidingen'); vrij=Net(edges)
t=UIT['bomen']; P=t['p'][:,:2]/20.; P2,weg,v=vrij.opzij(P,t['p'][:,2]/100.,dict(auto=1.30,fiets=.75,voet=.60),inpand); P2,weg=np.where(weg[:,None],P,P2),weg; t=t.copy(); t['p'][:,0]=np.round(P2[:,0]*20); t['p'][:,1]=np.round(P2[:,1]*20); t['p'][:,2]=land[px(*P2.T)]*100; UIT['bomen']=t[~weg]; print('bomen: opzij',int((v&~weg).sum()),'weg',int(weg.sum()))
for n,l in F.items():
    if not l: continue
    P=np.array([q[:2] for q in l],float); z=np.array([q[2] for q in l],float); P2,weg,v=vrij.opzij(P,z,dict(auto=1.15,fiets=.62 if n!='paaltje' else .5,voet=.45),inpand,1.4)
    if v.any() or weg.any(): print('  ',n,'opzij',int((v&~weg).sum()),'weg',int(weg.sum()),'van',len(l))
    F[n]=[[round(float(p[0]),2),round(float(p[1]),2),*q[2:]] for q,p,w in zip(l,P2,weg) if not w]
UIT['hekken']=vrij.hekken(UIT['hekken'],dict(auto=1.25,fiets=.8,voet=.7)); say('vrije doorgang')
from vrij import geparkeerd
_h=UIT['hekken']; UIT['geparkeerd']=geparkeerd(UIT['geparkeerd'],np.concatenate([np.asarray(v).reshape(-1,6) for v in pickle.load(open(f'{D}/uit_panden_open.pkl','rb'))['segs'].values()]+[np.load(f'{D}/uit_bouwsel.npy').reshape(-1,6),np.column_stack([_h[:,0],_h[:,1],_h[:,3],_h[:,4],np.minimum(_h[:,2],_h[:,5]),np.maximum(_h[:,2],_h[:,5])+_h[:,6]])]),
    [[*q[:3]] for n,l in F.items() if n not in('put','kolk') for q in l]+[[a/20.,b/20.,c/100.] for a,b,c in UIT['bomen']['p'].tolist()])
W_=dict(items=F,names=names,edges=edges,nodes=len(nodes),rails=rails,lijnen=[dict(n=l['n'],r=[q.ravel().tolist() for q in l['r']],p=l['p']) for l in lijnen],haltes=HL,addr=ad,vaar=vaar)
pickle.dump(dict(UIT=UIT,W=W_),open(f'{D}/uit_objecten.pkl','wb'),4); say('adressen',len(ad),{k:len(v) for k,v in F.items()})
