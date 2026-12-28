"""Nieuwbouw van na de hoogtemeting. De BAG kent het pand al, maar het 3D-model is nog een plat vlak op de bouwput.
Elk pand krijgt hier een aannemelijke vorm uit zijn plattegrond, het aantal adressen en de buren; het bouwterrein eromheen krijgt straten, stoepen, tuinen en gras."""
from common import *
import pickle,collections
import pyarrow.parquet as pq; from scipy import ndimage as ndi, sparse; from scipy.sparse import csgraph
from multiprocessing import Pool
T3=Transformer.from_crs(4978,7415,always_xy=True)
def _lees(l):
    o=json.loads(l); a=np.array(o.pop('v')).reshape(-1,3); x,y,z=T3.transform(a[:,0],a[:,1],a[:,2]); t=np.stack([x-CX,y-CY,z],1).reshape(-1,3,3)
    return None if not binnen(t.mean((0,1))[:2],25) else (o['identificatie'][-16:],o,t)
def load():
    B={}
    with Pool(4) as p:
        for r in p.imap(_lees,open(f'{D}/bld.ndjson'),chunksize=200):
            if r is None: continue
            k,o,t=r
            if k in B and o['prim'] in B[k]: continue
            B.setdefault(k,dict(m=o))[o['prim']]=t
    return B
def geoide(B): return np.median([b[1][:,:,2].min()-b['m']['rf_h_ground'] for b in B.values() if 1 in b and b['m']['rf_h_ground']<50])
def plat(t):
    """plattegrond van een pand uit zijn driehoeken"""
    p=shapely.polygons(t[:,:,:2]); p=p[shapely.area(p)>1e-4]
    return shapely.make_valid(shapely.union_all(shapely.buffer(p,.01))).simplify(.06) if len(p) else shapely.Point(0,0).buffer(.01)
def zoek(B=None):
    """{pand: (plattegrond, aantal adressen, bouwjaar)} van wat er staat maar nog niet gemeten is, en de panden die onder de grond liggen"""
    f=f'{D}/uit_nieuw.pkl'
    if os.path.exists(f): return pickle.load(open(f,'rb'))
    B=B or load(); off=geoide(B); K=[]; F=[]; st=collections.Counter()
    for k,b in B.items():
        m=b['m']; y=int(m.get('oorspronkelijkBouwjaar') or 0)
        if 1 not in b or not 2018<=y<2100 or m['rf_h_ground']>50: continue
        t=b[1]; h=np.percentile(t[:,:,2],90)-off-m['rf_h_ground']
        if h>2.4: continue
        a=plat(b.get(0,t))
        if h>(2.4 if a.area>900 else 1.95 if a.area>30 else 1.5) or a.area<3: continue
        st[m.get('status')]+=1
        if 'verleend' in (m.get('status') or '') and y>2025: continue
        K.append((k,y)); F.append(a)
    F=np.array(F,object) if F else np.empty(0,object); T=shapely.STRtree(F); ad=to_local(shapely.from_wkb([x['geometry'] for x in pq.read_table(f'{D}/address.parquet',columns=['geometry']).to_pylist()]))
    # overlappen er twee (toren op een onderbouw), dan houdt de grootste alleen wat er overblijft
    a,b=T.query(F,predicate='intersects'); A=shapely.area(F); O=F.copy()
    for i,j in zip(a,b):
        if i!=j and A[i]>A[j] and F[i].intersection(F[j]).area>15: O[i]=O[i].difference(F[j].buffer(.05))
    O=np.array([max(shapely.get_parts(o),key=lambda q:q.area) if A[i]<200 else shapely.make_valid(o) for i,o in enumerate(O)],object); i,j=shapely.STRtree(O).query(ad,predicate='within'); n=np.bincount(j,minlength=len(O))
    p,g=bgt('pand'); lv=np.array([a.get('relatieve_hoogteligging') or 0 for a in p]); T=shapely.STRtree(g); KK=list(B)
    if not KK: from bronnen.ophalen import stop; stop('In dit venster staat geen enkel gebouw. Kies met --plek een punt in de bebouwde kom.')
    c=shapely.points([B[k].get(0,B[k].get(1))[:,:,:2].mean((0,1)) for k in KK]); i,j=T.query(c,predicate='within'); laag=collections.defaultdict(list)
    for a,b in zip(i,j): laag[KK[a]].append(lv[b])
    N=dict(nieuw={k:(o,int(q),y) for (k,y),o,q in zip(K,O,n)},onder=[k for k,v in laag.items() if max(v)<0]); print('nieuwbouw',len(K),dict(st),'onder de grond',N['onder'],flush=True); pickle.dump(N,open(f,'wb')); return N
# ---------- vormen
def driehoeken(a,zf):
    T=shapely.get_coordinates(shapely.get_parts(shapely.constrained_delaunay_triangles(a))).reshape(-1,4,2)[:,:3]; u,v=T[:,1]-T[:,0],T[:,2]-T[:,0]; f=u[:,0]*v[:,1]-u[:,1]*v[:,0]<0; T[f]=T[f][:,::-1]
    return np.concatenate([T,zf(T.reshape(-1,2)).reshape(-1,3,1)],2)
def bouw(a,gz,zf,over=None):
    """een plattegrond recht omhoog getrokken tot het (schuine) dak zf; over = lijn waar geen muur hoort"""
    W=[]
    for a in shapely.get_parts(a):
        if a.geom_type!='Polygon' or a.area<.2: continue
        a=shapely.geometry.polygon.orient(a,1); W.append(driehoeken(a,zf))
        for r in [a.exterior,*a.interiors]:
            e=np.array(r.coords)[:,:2]; p0,p1=e[:-1],e[1:]; k=np.hypot(*(p1-p0).T)>.02
            if over is not None: k&=shapely.distance(shapely.points((p0+p1)/2),over)>.03
            p0,p1=p0[k],p1[k]; g=np.full(len(p0),gz); c=lambda p,z:np.column_stack([p,z])
            if len(p0): W.append(np.stack([c(p0,g),c(p1,g),c(p1,zf(p1)),c(p0,g),c(p1,zf(p1)),c(p0,zf(p0))],1).reshape(-1,3,3))
    return np.concatenate(W) if W else np.zeros((0,3,3))
hoog=lambda z:lambda p:np.full(len(p),float(z))
def romp(a):
    """grootste rechthoek in de plattegrond: de woning zonder garage, berging of erker. Geeft (u, n, l0, l1, s0, s1)"""
    e=np.array(a.exterior.coords); d=np.diff(e,axis=0); L=np.hypot(*d.T); u=d[L.argmax()]/L.max(); n=np.array([-u[1],u[0]]); q=np.column_stack([e@u,e@n]); P=shapely.Polygon(q).buffer(.12)
    def lijst(v):
        v=np.sort(v); o=[v[0]]
        for x in v: o+=[x]*int(x-o[-1]>.35)
        return np.array(o)
    X,Y=lijst(q[:,0]),lijst(q[:,1]); i,j=np.triu_indices(len(X),1); k,l=np.triu_indices(len(Y),1); b=[(X[a_],X[b_],Y[c],Y[d_]) for a_,b_ in zip(i,j) for c,d_ in zip(k,l) if X[b_]-X[a_]>3.2 and Y[d_]-Y[c]>3.2]
    if not b: return (u,n,X[0],X[-1],Y[0],Y[-1])
    b=np.array(b); ok=shapely.contains(P,shapely.box(b[:,0],b[:,2],b[:,1],b[:,3])); o=(b[:,1]-b[:,0])*(b[:,3]-b[:,2])*ok; return (u,n,*b[o.argmax()]) if ok.any() else (u,n,X[0],X[-1],Y[0],Y[-1])
def huis(a,gz,as_,goot,helling):
    """romp met zadeldak (nok langs as_), het overige deel als plat aanbouwtje"""
    u,n,l0,l1,s0,s1=romp(a)
    if abs(as_@u)<abs(as_@n): u,n,l0,l1,s0,s1=n,-u,s0,s1,-l1,-l0   # nok langs de andere kant
    w=lambda l,s:u*l+n*s; m=(s0+s1)/2; hd=(s1-s0)/2; top=min(goot+hd*helling,goot+5.4); f=lambda p:goot+(top-goot)*(1-np.clip(abs(p@n-m)/hd,0,1)); nok=shapely.LineString([w(l0-1,m),w(l1+1,m)])
    R_=shapely.Polygon([w(l0,s0),w(l1,s0),w(l1,s1),w(l0,s1)]); H=[shapely.Polygon([w(l0,x),w(l1,x),w(l1,y),w(l0,y)]) for x,y in((s0,m),(m,s1))]; T_=[bouw(h,gz,lambda p,f=f:f(p)+gz,nok) for h in H]
    r=[q for q in shapely.get_parts(a.difference(R_.buffer(.06,join_style='mitre'))) if q.geom_type=='Polygon' and q.area>1.3 and q.buffer(-.45).area>0]
    return np.concatenate(T_+[bouw(q,gz,hoog(gz+3.05),R_.exterior.buffer(.1).exterior) for q in r])
KLEUR=[(58,59,62),(66,66,69),(74,73,74),(52,54,58),(98,62,50),(112,70,54),(84,76,70)]
def vorm(land):
    """{pand: (driehoeken in NAP, dakkleur, grondhoogte)}; land(x,y) geeft de hoogte van het maaiveld"""
    N=zoek()['nieuw']; K=list(N)
    if not K: print('geen nieuwbouw zonder hoogtemeting'); return {}
    F=np.array([N[k][0] for k in K],object); n=np.array([N[k][1] for k in K]); A=shapely.area(F); woon=((n>=1)&(n<4)&(A<270)&(A>=26)); uit={}
    b=shapely.buffer(F,.18); i,j=shapely.STRtree(b).query(b,predicate='intersects'); m=woon[i]&woon[j]; g=csgraph.connected_components(sparse.coo_matrix((np.ones(m.sum()),(i[m],j[m])),shape=(len(F),)*2))[1]; tel=np.bincount(g); st=collections.Counter()
    for q in range(len(tel)):
        I=np.nonzero(g==q)[0]; rg=np.random.default_rng(int(K[I[0]][-7:])); c=shapely.get_coordinates(shapely.centroid(F[I])); r=rg.random(4)
        if len(I)>1:
            v=c[-1]-c[0] if len(I)==2 else (lambda e:max((e[1]-e[0],e[2]-e[1]),key=lambda z:np.hypot(*z)))(np.array(shapely.union_all(b[I]).minimum_rotated_rectangle.exterior.coords)); as_=v/max(np.hypot(*v),1e-6)
        else: as_=None
        klein=np.median(A[I]); rij=len(I)>=3; plat_=woon[I[0]] and rij and r[0]<.34; goot=5.5+.35*r[1] if klein>38 else 5.9; hel=.95+.25*r[2]; kl=KLEUR[int(r[3]*len(KLEUR))]
        for i in I:
            a=F[i]; x,y=shapely.get_coordinates(a.representative_point())[0]; p=shapely.get_coordinates(a); gz=float(np.median(land(np.r_[p[:,0],x],np.r_[p[:,1],y]))) if len(I)<3 else float(np.median(land(c[:,0],c[:,1])))
            if woon[i]:
                a=max(shapely.get_parts(a),key=lambda z:z.area)
                if plat_: t=bouw(a,gz,hoog(gz+9.3)); kl_=(112,112,110); st['rij met plat dak']+=1
                else:
                    e=as_
                    if e is None: u,_,l0,l1,s0,s1=romp(a); e=u if (l1-l0>=s1-s0)==(r[0]<.75) else np.array([-u[1],u[0]])
                    t=huis(a,gz,e,goot,hel); kl_=kl; st['rijwoning' if rij else 'twee onder een kap' if len(I)==2 else 'vrijstaand']+=1
            elif n[i]>=4:
                v=int(np.clip(round(n[i]*82/(A[i]*.8)),3,13)); h=v*3.05+.5; kl_=(118,118,116); st['appartementen']+=1; bi=a.buffer(-2.1,join_style='mitre')
                t=np.concatenate([bouw(a,gz,hoog(gz+h-3.05)),bouw(bi,gz+h-3.05,hoog(gz+h))]) if v>=5 and bi.area>A[i]*.45 else bouw(a,gz,hoog(gz+h)); print('  appartementen %d adressen, %d m2, %d lagen op (%d,%d)'%(n[i],A[i],v,x,-y))
            elif A[i]>=260: h=9.4 if A[i]>1500 else 7.6; t=bouw(a,gz,hoog(gz+h)); kl_=(150,150,148); st['hal of school']+=1
            else: t=bouw(a,gz,hoog(gz+(2.75 if A[i]<30 else 3.2))); kl_=(96,94,92); st['berging']+=1
            if len(t): uit[K[i]]=(t,kl_,gz)
    print('vormen voor nieuwbouw',len(uit),dict(st),flush=True); return uit
# ---------- het bouwterrein is intussen een wijk
def wijk(P):
    """zandvlakken met nieuwbouw krijgen straten (uit de wegenkaart), stoepen, tuinen en gras. Geeft de nieuwe vlakken en het gebied"""
    N=zoek()['nieuw']; F=np.array([v[0] for v in N.values() if v[0].area>30],object)
    if not len(F): return P,[]
    T=shapely.STRtree(F); O=[]; zone=[]; m2=0
    s=pq.read_table(f'{D}/segment.parquet',columns=['subtype','class','geometry']).to_pylist(); g=to_local(shapely.from_wkb([x['geometry'] for x in s])); br={'residential':2.6,'living_street':2.6,'unclassified':2.8,'tertiary':3.1,'secondary':3.3,'unknown':2.5,'service':2.1}; W=[(q.buffer(br[x['class']],cap_style='flat'),q) for x,q in zip(s,g) if x['subtype']=='road' and x['class'] in br]; V=[q.buffer(1.0) for x,q in zip(s,g) if x['subtype']=='road' and x['class'] in('footway','path','pedestrian','cycleway','steps')]; TW,TV=shapely.STRtree([w[0] for w in W]),shapely.STRtree(V)
    for p in P:
        a,c,l,n=p; k=T.query(a,predicate='intersects') if c==CLS['sand'] and l==0 and a.area>60 else []
        if len(k)<1: O.append(p); continue
        a=shapely.make_valid(a); H=shapely.union_all(F[k]); dicht=a.intersection(H.buffer(42)); rest=a.difference(dicht); w=TW.query(dicht,predicate='intersects'); weg=shapely.union_all([W[i][0] for i in w]).difference(H.buffer(.6)); v=TV.query(dicht,predicate='intersects'); pad=shapely.union_all([V[i] for i in v]).difference(H.buffer(.1)); lijn=shapely.union_all([W[i][1] for i in w])
        weg=weg.intersection(dicht); stoep=shapely.union_all([lijn.buffer(4.5,cap_style='flat').difference(H),pad]).intersection(dicht).difference(weg); tuin=H.buffer(9.5,join_style='mitre').intersection(dicht).difference(weg).difference(stoep); gras=dicht.difference(weg).difference(stoep).difference(tuin)
        for b,q in((weg,'brick'),(stoep,'tiles'),(tuin,'yard'),(gras,'grass'),(rest,'sand')): O+=[(z,CLS[q],0,n) for z in shapely.get_parts(shapely.set_precision(b,.02)) if z.geom_type=='Polygon' and z.area>.3]
        zone.append(dicht); m2+=dicht.area
    print('bouwterrein werd wijk',len(zone),'vlakken',round(m2),'m2',flush=True); return O,zone
def effen(land,zone,ras,vast):
    """zandhopen en bouwputten weg: het maaiveld in de nieuwe wijk loopt vloeiend, en sluit aan de rand aan"""
    if not zone: return land
    m=ras((z,1) for z in zone)>0
    for s in ndi.find_objects(ndi.label(ndi.binary_dilation(m,iterations=24))[0]):
        a=land[s].astype('f4'); q=m[s]; ok=~vast[s]; ok&=~np.isnan(a); w=ndi.gaussian_filter(ok.astype('f4'),16)+1e-6; med=np.nanmedian(a[q&ok]) if (q&ok).any() else 0; b=np.where(ok,np.clip(a,med-.7,med+.6),0); g=ndi.gaussian_filter(b,16)/w; f=np.clip(ndi.distance_transform_edt(q)/8,0,1); land[s]=np.where(q,a*(1-f)+g*f,a)
    return land
if __name__=='__main__': zoek()
