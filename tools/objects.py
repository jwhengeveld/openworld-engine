"""Stap 4: bomen, straatmeubilair, hekken, wegennet, tramlijn, namen, bezorgadressen en kaart."""
from rasters import *; import pickle,gzip,collections
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import pyarrow.parquet as pq, shapely.ops
from PIL import Image
Z=np.load(f'{D}/ras.npz'); land,ndsm,bld,cls,deck=Z['land'],Z['ndsm'],Z['bld'],Z['cls'],Z['deck']; rng=np.random.default_rng(7)
def px(x,y): return np.clip(((HALF-np.asarray(y))*2).astype(int),0,4799),np.clip(((np.asarray(x)+HALF)*2).astype(int),0,4799)
def gz(fn,b): open(f'{OUT}/{fn}','wb').write(gzip.compress(b,9)); print(fn,os.path.getsize(f'{OUT}/{fn}'))
def coords(g): c=shapely.centroid(g); return np.stack([shapely.get_x(c),shapely.get_y(c)],1)
O=np.zeros((4800,4800,3),np.uint8)
for i in range(-3,3):
    for j in range(-3,3): O[(2-j)*800:(2-j)*800+800,(i+3)*800:(i+3)*800+800]=np.asarray(Image.open(f'{D}/ortho/o_{i}_{j}.jpg').convert('RGB').resize((800,800),Image.LANCZOS))
Image.fromarray(O).resize((4096,4096),Image.LANCZOS).save(f'{OUT}/ortho.jpg',quality=72,progressive=True,optimize=True)
Image.fromarray(O).resize((1200,1200),Image.LANCZOS).save(f'{OUT}/map.jpg',quality=80)
# --- bomen
veg=np.where(ndi.binary_dilation(bld>0,iterations=2),0,ndsm); veg[~np.isnan(deck)]=0
_,g=bgt('vegetatieobject_punt'); T=coords(g); r,c=px(*T.T); mx=ndi.maximum_filter(veg,9); H=mx[r,c]; new=H<2.2; H=np.where(new,rng.uniform(4.5,7,len(H)),H); H=np.clip(H,3.5,31)
area=ndi.uniform_filter((veg>2.2).astype('f4'),25)*156; Rc=np.clip(np.sqrt(area[r,c]/np.pi),1.2,6.0); Rc=np.minimum(Rc,.42*H); Rc=np.maximum(Rc,.2*H)
sm=ndi.gaussian_filter(veg,1.6); pk=(sm==ndi.maximum_filter(sm,11))&(sm>3.2)&np.isin(cls,[10,11,12,13,14,16,23,5,15]); pr,pc=np.nonzero(pk); X=np.stack([(pc+.5)/2-HALF,HALF-(pr+.5)/2],1)
rough=ndi.generic_gradient_magnitude(veg,ndi.sobel)[pr,pc]; far=cKDTree(T).query(X)[0]>3.4; X=X[far&(np.hypot(*X.T)<R)]; r2,c2=px(*X.T); H2=np.clip(mx[r2,c2],3.2,31); R2=np.clip(np.minimum(np.sqrt(area[r2,c2]/np.pi),.4*H2),1.1,5.5)
A=np.concatenate([np.column_stack([T,H,Rc]),np.column_stack([X,H2,R2])]); r,c=px(A[:,0],A[:,1]); z=land[r,c]
col=np.stack([ndi.uniform_filter(O[:,:,q].astype('f4'),7)[r,c] for q in range(3)],1); dkm=np.isnan(deck[r,c]); 
kind=np.where(A[:,2]<5.5,2,np.where(rng.random(len(A))<.22,1,0))  # 0 breed loof, 1 slank loof (populier/berk), 2 klein
con=(col[:,2]>col[:,0]*1.02)&(A[:,3]<.24*A[:,2]); kind[con]=3
tr=np.zeros(len(A),dtype=[('p','<i2',3),('h','u1'),('r','u1'),('k','u1'),('c','u1',3),('_','u1')]); tr['p'][:,0]=A[:,0]*20;tr['p'][:,1]=A[:,1]*20;tr['p'][:,2]=z*100;tr['h']=np.clip(A[:,2]*8,0,255);tr['r']=np.clip(A[:,3]*30,0,255);tr['k']=kind;tr['c']=col; tr=tr[dkm&(cls[r,c]!=17)]; print('bomen BGT',len(T),'uit AHN',len(X),np.bincount(kind)); gz('trees.bin',tr.tobytes())
# --- struiken: lage begroeiing uit AHN
low=(ndsm>.45)&(ndsm<2.6)&(bld==0)&np.isin(cls,[10,11,12,23,13]); low&=ndi.uniform_filter(low.astype('f4'),5)>.55
yy,xx=np.nonzero(low&(np.add.outer(np.arange(4800)%4,np.arange(4800)%4*4)==5)); k=rng.random(len(yy))<np.where(cls[yy,xx]==13,.45,.8); yy,xx=yy[k],xx[k]
S_=np.column_stack([(xx+.5)/2-HALF+rng.uniform(-.7,.7,len(xx)),HALF-(yy+.5)/2+rng.uniform(-.7,.7,len(xx))]); i2=np.hypot(*S_.T)<1050; S_=S_[i2]; r,c=px(*S_.T); hh=np.clip(ndi.uniform_filter(ndsm,3)[r,c],.5,2.6); ok=bld[r,c]==0
sh=np.zeros(len(S_),dtype=[('p','<i2',3),('h','u1'),('k','u1')]); sh['p'][:,0]=S_[:,0]*20;sh['p'][:,1]=S_[:,1]*20;sh['p'][:,2]=land[r,c]*100;sh['h']=hh*80;sh['k']=rng.integers(0,255,len(S_)); sh=sh[ok]; print('struiken',len(sh)); gz('shrubs.bin',sh.tobytes())
# --- meubilair
road=np.isin(cls,[1,2,3,4,7]); dist,ind=ndi.distance_transform_edt(~road,return_indices=True); mainr=np.isin(cls,[1,2]); dm,im=ndi.distance_transform_edt(~mainr,return_indices=True)
def face(P,I=im):
    r,c=px(*P.T); tr_,tc=I[0][r,c],I[1][r,c]; return np.arctan2(HALF-(tr_+.5)/2-P[:,1],(tc+.5)/2-HALF-P[:,0])
def zz(P,lvl=None):
    r,c=px(*P.T); d=deck[r,c]; return np.where((np.asarray(lvl)>0)&~np.isnan(d),d,land[r,c]) if lvl is not None else land[r,c]
F={}
def put(name,coll,key,vals,I=im,snap=None):
    p,g=bgt(coll); k=[i for i,a in enumerate(p) if (vals is None or a.get(key) in vals)]
    if not k: return
    P=coords(g[k]); lv=[p[i].get('relatieve_hoogteligging') or 0 for i in k]; a=face(P,I); r,c=px(*P.T); ok=(bld[r,c]==0)&(cls[r,c]!=17); F[name]=np.round(np.column_stack([P,zz(P,lv),a])[ok],2).tolist(); print(name,len(F[name]),end=' ')
put('lamp','paal','plus_type',['lichtmast']); put('paaltje','paal','plus_type',['afsluitpaal']); put('vlag','paal','plus_type',['vlaggenmast']); put('verkeerslicht','paal','plus_type',['verkeersregelinstallatiepaal'])
put('bord','bord','plus_type',['verkeersbord']); put('fietsenrek','straatmeubilair','plus_type',['fietsenrek'],np.array(ind)); put('bank','straatmeubilair','plus_type',['bank'],np.array(ind)); put('abri','straatmeubilair','plus_type',['abri']); put('brievenbus','straatmeubilair','plus_type',['brievenbus']); put('speel','straatmeubilair','plus_type',['speelvoorziening']); put('kunst','straatmeubilair','plus_type',['kunstobject'])
put('kast','kast','plus_type',None); put('mast','mast','plus_type',None); put('prullenbak','straatmeubilair','plus_type',['afvalbak'])
I=pq.read_table(f'{D}/infrastructure.parquet').to_pylist()
def osm(name,cl):
    g=[to_local(shapely.from_wkb(x['geometry'])) for x in I if x['class'] in cl]; P=np.array([[q.centroid.x,q.centroid.y] for q in g]); P=P[np.hypot(*P.T)<R]; F[name]=np.round(np.column_stack([P,zz(P),face(P,np.array(ind))]),2).tolist(); print(name,len(P),end=' ')
osm('prullenbak',['waste_basket']); osm('container',['recycling'])
# straatnaamborden met echte namen
p,g=bgt('openbareruimtelabel'); nm=[a.get('openbare_ruimte_naam') or a.get('tekst') or a.get('openbareruimtenaam') for a in p]; print('\nlabelvelden',sorted(p[0].keys())[:40] if p else ''); 
S=pq.read_table(f'{D}/segment.parquet').to_pylist(); seg=[]
for s in S:
    l=to_local(shapely.from_wkb(s['geometry']))
    if l.distance(shapely.Point(0,0))<1040: seg.append((s,l))
named=[(s['names']['primary'],l) for s,l in seg if s['subtype']=='road' and (s.get('names') or {}).get('primary')]; ntr=shapely.STRtree([l for _,l in named])
p,g=bgt('bord'); k=[i for i,a in enumerate(p) if a.get('plus_type')=='straatnaambord']; P=coords(g[k]); a=face(P); zb=zz(P); F['naam']=[[round(float(q[0]),2),round(float(q[1]),2),round(float(z_),2),round(float(an),2),named[ntr.nearest(shapely.Point(*q))][0]] for q,z_,an in zip(P,zb,a)]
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
        if b.distance(shapely.Point(0,0))<R: line(b,0,1.4,3)
if os.path.exists(f'{D}/fences.npy'):
    for f in np.load(f'{D}/fences.npy'):
        za=float(sample(land,[f[0]],[f[1]])[0]); zb_=float(sample(land,[f[2]],[f[3]])[0]); W.append((f[0],f[1],za,f[2],f[3],zb_,1.8,4))
if os.path.exists(f'{D}/rail.f4'):
    for f in np.fromfile(f'{D}/rail.f4','<f4').reshape(-1,6): W.append((*f,1.05,5))
W=np.array(W,'<f4'); print('hekwerk',np.bincount(W[:,7].astype(int))); gz('fences.bin',W.tobytes())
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
cars=np.array(cars,'<f4'); print('geparkeerd',len(cars)); gz('parked.bin',cars.tobytes())
# --- wegennet
CLR={'primary':0,'secondary':1,'tertiary':2,'unclassified':3,'residential':4,'living_street':5,'service':6,'cycleway':7,'footway':8,'pedestrian':9,'path':10}
nodes={}; edges=[]; names=[]
def nid(q):
    k=(round(q[0]*2),round(q[1]*2)); return nodes.setdefault(k,len(nodes))
lm=cKDTree(np.argwhere(~np.isnan(deck))[::7])
for s,l in seg:
    if s['subtype']!='road' or s['class'] not in CLR: continue
    fl=set(sum([list(x['values'] or []) for x in (s.get('road_flags') or [])],[])); 
    if 'is_tunnel' in fl or 'is_indoor' in fl: continue
    br='is_bridge' in fl; one=0; den=False
    for r_ in s.get('access_restrictions') or []:
        w=r_.get('when') or {}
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
        if np.hypot(*c.T).min()>1040: continue
        r,cc=px(*c.T); d=deck[r,cc]; isb=[any(x[0]*L-1<=l.project(shapely.Point(*w_))<=x[1]*L+1 for x in br_rng) for w_ in c]; z_=np.where(np.array(isb)&~np.isnan(d),d,land[r,cc])
        if one==-1: c=c[::-1]; z_=z_[::-1]
        edges.append(dict(a=nid(c[0]),b=nid(c[-1]),k=CLR[s['class']],o=1 if one else 0,n=names.index(n),p=np.round(np.column_stack([c,z_]),2).ravel().tolist()))
print('wegen',len(edges),'knopen',len(nodes),'namen',len(names))
rail=[(s,l) for s,l in seg if s['subtype']=='rail']; tram=[]
m=shapely.line_merge(shapely.union_all([l for _,l in rail]))
for l in sorted(shapely.get_parts(m),key=lambda q:-q.length): c=shapely.get_coordinates(shapely.segmentize(l,5.0)); k=np.hypot(*c.T)<1190; c=c[k]; r,cc=px(*c.T); d=deck[r,cc]; tram.append(np.round(np.column_stack([c,np.where(np.isnan(d),land[r,cc],d)]),2).ravel().tolist()); print('spoor',round(l.length),c[0].round() if len(c) else '',c[-1].round() if len(c) else '')
# --- adressen
A=pq.read_table(f'{D}/address.parquet',columns=['street','number','geometry']).to_pylist(); ag=to_local(shapely.from_wkb([x['geometry'] for x in A])); P=np.stack([shapely.get_x(ag),shapely.get_y(ag)],1); k=np.nonzero(np.hypot(*P.T)<900)[0]; k=rng.permutation(k); mot=shapely.STRtree([l for s,l in seg if s['subtype']=='road' and s['class'] in('residential','living_street','tertiary','unclassified')]); ml=mot.geometries; ad=[];seen=collections.Counter()
for i in k:
    s=A[i]['street']
    if seen[s]>=3: continue
    q=shapely.Point(*P[i]); l=ml[mot.nearest(q)]
    if l.distance(q)>28: continue
    t=l.interpolate(l.project(q)); seen[s]+=1; ad.append([s,A[i]['number'],round(t.x,1),round(t.y,1)])
    if len(ad)>=260: break
json.dump(dict(items=F,names=names,edges=edges,nodes=len(nodes),tram=tram,addr=ad),open(f'{OUT}/world.json','w'),separators=(',',':'),ensure_ascii=False); print('adressen',len(ad),os.path.getsize(f'{OUT}/world.json'))
