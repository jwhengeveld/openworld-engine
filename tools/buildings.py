"""Stap 2: LoD2.2-panden -> gevel- en dakvlakken met maten in centimeters, gevelstijl en dakkleur uit de luchtfoto."""
from rasters import *; import pickle,gzip,struct,collections
from multiprocessing import Pool
import pyarrow.parquet as pq; from scipy.spatial import cKDTree
CLSR,LAND=laad('full','land'); LF=luchtfoto()
from nieuw import load,plat,vorm,zoek
def at(M,x,y): return M[np.clip(((Y1-np.asarray(y))*2).astype(int),0,NY-1),np.clip(((np.asarray(x)-X0)*2).astype(int),0,NX-1)]
STY=['oud','rij70','rij90','modern','flat70','flatnieuw','kantoor','winkel','industrie','schuur','stadhuis','ziekenhuis','kerk','baksteenblind','theater']
S={n:i for i,n in enumerate(STY)}
STADH=PIJP.get('stadhuis'); WINKELSTRAAL=PIJP.get('winkelstraal',1e9)   # zonder straal telt elk pand met drie of meer zaken als winkelpand
def facets(t):
    """groepeer driehoeken per vlak en via gedeelde hoekpunten"""
    n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); a=np.linalg.norm(n,axis=1); k=a>1e-5; t,n=t[k],n[k]/a[k][:,None]
    if not len(t): return []
    v={}; par=list(range(len(t)))
    def f(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    P=t.reshape(-1,3); cen=t.mean(1); lab=np.arange(len(P)); pr=cKDTree(P).query_pairs(.035,output_type='ndarray')
    if len(pr):
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        lab=connected_components(coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(P),)*2))[1]
    for i in range(len(P)): v.setdefault(lab[i],set()).add(i//3)
    e=np.sqrt(a[k])
    for l in v.values():
        l=list(l)
        for a_ in range(len(l)):
            for b_ in range(a_):
                i,j=l[a_],l[b_]
                if f(i)==f(j): continue
                big=i if e[i]>e[j] else j; o=j if big==i else i
                if n[i]@n[j]>.996 and abs((t[o]-cen[big])@n[big]).max()<.06: par[f(i)]=f(j)
    g=collections.defaultdict(list)
    for i in range(len(t)): g[f(i)].append(i)
    ar=a[k]/2
    return [(t[i],(n[i]*ar[i][:,None]).sum(0)/np.linalg.norm((n[i]*ar[i][:,None]).sum(0)),ar[i].sum()) for i in g.values()]
def style(m,area,h,ov,cen,fl,bedr=False):
    y=m['oorspronkelijkBouwjaar']; y=y if 1200<y<2100 else 1980; c=(ov or {}).get('class') or ''; s=(ov or {}).get('subtype') or ''
    r=np.hypot(*cen)
    if h<3.6 and area<60 or c in('shed','garage','garages','carport'): return S['schuur'],y
    if c in('church','chapel') : return S['kerk'],y
    if c=='hospital' or s=='medical' and area>1500: return S['ziekenhuis'],y
    if c in('industrial','warehouse','hangar','manufacture') or (s=='industrial'): return S['industrie'],y
    if c in('office','government','civic','public','school','college','university','kindergarten') or s in('education','civic'): return S['kantoor'],y
    if c in('retail','supermarket','commercial','parking') or s=='commercial': return S['winkel'],y
    if h>11.5 or c in('apartments',) and h>8: return (S['flat70'] if y<1998 else S['flatnieuw']),y
    if area>700 and h<9: return (S['industrie'] if bedr else S['winkel']),y
    if bedr and area>160: return (S['industrie'] if h<9 and int(m['identificatie'][-7:])%3 else S['kantoor']),y
    if area>420: return S['kantoor'],y
    return (S['oud'] if y<1946 else S['rij70'] if y<1990 else S['rij90'] if y<2008 else S['modern']),y
def ontbrekend(B):
    """BGT-panden zonder 3D-model (nieuwbouw) als blok, met de hoogte uit het AHN"""
    p,g=bgt('pand'); ft=[]
    for k in B:
        t=B[k].get(0,B[k].get(1)); ft.append(shapely.box(*t[:,:,:2].min((0,1)),*t[:,:,:2].max((0,1))))
    c=shapely.point_on_surface(g); q=shapely.STRtree(ft).query(c,predicate='within')[0]; m=np.array([(a.get('relatieve_hoogteligging') or 0)>=0 for a in p]); m[q]=False; n=0; ds,=laad('dsm')
    for i in np.nonzero(m&(shapely.area(g)>12))[0]:
        for a in shapely.get_parts(g[i].simplify(.15)):
            if a.geom_type!='Polygon' or a.area<12: continue
            a=shapely.geometry.polygon.orient(a,1); x0,y0,x1,y1=a.bounds; X,Y=np.meshgrid(np.arange(x0,x1,1.),np.arange(y0,y1,1.)); k=shapely.contains_xy(a,X,Y); z=at(LAND,X[k],Y[k]) if k.any() else np.array([1.]); gz=float(np.median(z)); h=float(np.percentile(at(ds,X[k],Y[k]),75)) if k.any() else gz; h=h if h>gz+2.4 else gz+(3 if a.area<60 else 9)
            T=shapely.get_coordinates(shapely.get_parts(shapely.constrained_delaunay_triangles(a))).reshape(-1,4,2)[:,:3]; u,v=T[:,1]-T[:,0],T[:,2]-T[:,0]; f=u[:,0]*v[:,1]-u[:,1]*v[:,0]<0; T[f]=T[f][:,::-1]; W=[np.concatenate([T,np.full((*T.shape[:2],1),h)],2)]
            for r in [a.exterior,*a.interiors]:
                e=np.array(r.coords); p0,p1=e[:-1],e[1:]; z=lambda p_,q_:np.column_stack([p_,np.full(len(p_),q_)]); W.append(np.stack([z(p0,gz),z(p1,gz),z(p1,h),z(p0,gz),z(p1,h),z(p0,h)],1).reshape(-1,3,3))
            t=np.concatenate(W); t[:,:,2]+=off; B[f'9{i:08d}{n%1000:03d}0000']={1:t,'m':dict(identificatie=f'0000{i:07d}',oorspronkelijkBouwjaar=2021,rf_h_ground=gz)}; n+=1
    print('blokken voor nieuwbouw zonder model',n,flush=True)
def voorbereiden():
    global B,off,K,foot,tree,zmax,ov,shopn,bed,nad
    B=load(); print('panden',len(B),flush=True)
    off=np.median([b[1][:,:,2].min()-b['m']['rf_h_ground'] for b in B.values() if 1 in b and b['m']['rf_h_ground']<50]); print('geoide',off)
    ontbrekend(B)
    for k in zoek()['onder']: B.pop(k,None)   # ligt onder de grond
    for k,(t,kl,gz) in vorm(lambda x,y:at(LAND,x,y)).items(): t=t.copy(); t[:,:,2]+=off; B[k]={1:t,'m':{**B[k]['m'],'rf_h_ground':gz,'dak':kl}}
    K=[k for k in B if 1 in B[k]]; foot=[]
    for k in K:
        t=B[k].get(0,B[k][1]); foot.append(plat(t))
    foot=np.array(foot,dtype=object); tree=shapely.STRtree(foot)
    zmax=np.array([np.percentile(B[k][1][:,:,2],90)-off for k in K])
    ovt=pq.read_table(f'{D}/building.parquet',columns=['class','subtype','num_floors','names','geometry']).to_pylist(); og=to_local(shapely.from_wkb([o['geometry'] for o in ovt])); pt=shapely.point_on_surface(og); a,b=tree.query(pt,predicate='within'); ov={}
    for i,j in zip(a,b):
        if j not in ov or og[i].area>ov[j][1]: ov[j]=(ovt[i],og[i].area)
    addr=pq.read_table(f'{D}/address.parquet',columns=['street','number','geometry']).to_pylist(); ag=to_local(shapely.from_wkb([x['geometry'] for x in addr])); a,b=tree.query(ag,predicate='within'); nad=np.bincount(b,minlength=len(K))
    pl=pq.read_table(f'{D}/place.parquet').to_pylist(); pg=to_local(shapely.from_wkb([x['geometry'] for x in pl])); a,b=tree.query(pg,predicate='within'); shopn=np.bincount(b,minlength=len(K))
    lu=pq.read_table(f'{D}/land_use.parquet',columns=['class','subtype','geometry']).to_pylist(); lg=[to_local(shapely.from_wkb(x['geometry'])) for x in lu if x['class'] in('industrial','commercial')]; bed=np.zeros(len(K),bool)
    if lg: q=shapely.STRtree(lg).query(shapely.centroid(foot),predicate='intersects'); bed[q[0]]=True
    print('op bedrijventerrein',int(bed.sum()),flush=True)
def h11(p):
    """dezelfde hash als in mat.js: het spel kiest er de dakbedekking mee"""
    p=(p*.1031)%1; p*=p+33.33; p*=p+p; return p%1
DAKFOTO=PIJP.get('dakNaarFoto')   # platte daken alleen begroeid waar de luchtfoto groen is; zonder deze regel krijgt een op de veertien bouwblokken sedum
NEP=[next(q for d in range(251) for q in((b+d)%251,) if h11(q*1.37+.3)<.92) for b in range(251)]
DEEL=PIJP.get('eigendeel') or []   # [x, y, straal, hoogte]: vlakken daarbinnen die hoger reiken vervallen (een kerktoren die de stad zelf bouwt)
SOORT=PIJP.get('soort') or []   # [x, y, 'kerk']: stijl van een pand dat de bron niet of verkeerd kent
rgb565=lambda c:(int(c[0])>>3)<<11|(int(c[1])>>2)<<5|int(c[2])>>3
def dakkleur(t):
    """kleur van een dakvlak: mediaan van de luchtfoto over het vlak, zonder de donkerste (schaduw) en lichtste punten"""
    u=t[:,1]-t[:,0]; v=t[:,2]-t[:,0]; ar=np.abs(u[:,0]*v[:,1]-u[:,1]*v[:,0])+1e-6; k=np.repeat(np.arange(len(t)),np.maximum(1,np.round(ar/ar.sum()*60)).astype(int)); r=np.random.default_rng(1).random((len(k),2)); f=r.sum(1)>1; r[f]=1-r[f]
    p=t[k,0,:2]+(t[k,1,:2]-t[k,0,:2])*r[:,:1]+(t[k,2,:2]-t[k,0,:2])*r[:,1:]; q=at(LF,p[:,0],p[:,1]).astype(float); l=q.sum(1); lo,hi=np.percentile(l,[35,90]); c=np.median(q[(l>=lo)&(l<=hi)],0)
    if DAKFOTO and c[1]<max(c[0],c[2])*1.07+2: c[1]=min(c[1],min(c[0],c[2]) if abs(c[0]-c[2])<10 else max(c[0],c[2]))   # grijs blijft grijs: afronden naar 565 maakte het groen
    return rgb565(c)
def pand(i):
    """één pand -> gevelvlakken, dakvlakken, muurlijnen en schuttingen"""
    recs=[]; segs=[]; fences=[]; k=K[i]; b=B[k]; m=b['m']; t=b[1].copy(); t[:,:,2]-=off; g=foot[i]; c=np.array([g.centroid.x,g.centroid.y]); z0=float(min(m['rf_h_ground'] if m['rf_h_ground']<50 else t[:,:,2].min(),t[:,:,2].min()+.3)); h=float(zmax[i]-z0)
    if h<1.6 or zmax[i]-float(at(LAND,*shapely.get_coordinates(g.representative_point())[0]))<1.1: return None   # geen dak op straathoogte
    if g.area<40 and h>20 or any(g.contains(shapely.Point(p)) for p in EIGENPAND): return None   # windmolens, masten, de Plofsluis en de molen in Park Oudegein bouwt het spel zelf
    sid,yr=style(m,g.area,h,ov.get(i,(None,))[0],c,nad[i],bed[i]); sid=0 if 0<yr<1925 and sid in(4,5,6,11) else sid; nm=((ov.get(i,({},))[0] or {}).get('names') or {}).get('primary')
    if STADH and (g.contains(shapely.Point(STADH)) or g.distance(shapely.Point(STADH[0]-4,STADH[1]+4))<4 and g.area>800): sid=S['stadhuis']
    if sid in(S['rij70'],S['rij90'],S['modern'],S['oud'],S['kantoor']) and shopn[i]>=3 and np.hypot(*c)<WINKELSTRAAL: sid=S['winkel']
    seed=(int(k[-6:])*7919)%251; blk=(int(yr)*31+int(c[0]//90)*17+int(c[1]//90)*7)%251   # rijen delen kleur: hash op grove rijpositie via bouwjaar
    if DAKFOTO: blk=NEP[blk]
    for x_,y_,s_ in SOORT:
        if g.contains(shapely.Point(x_,y_)): sid=S[s_]
    mr=np.array(g.minimum_rotated_rectangle.exterior.coords) if g.area>1 else np.array([[0,0],[1,0],[1,1.]]); as_=max((mr[1]-mr[0],mr[2]-mr[1]),key=lambda q:np.hypot(*q)); as_=as_/max(np.hypot(*as_),1e-6)
    for ft,n,ar in facets(t):
        if DEEL and any(np.hypot(*(ft[:,:,:2].mean((0,1))-q[:2]))<q[2] and ft[:,:,2].max()-z0>q[3] for q in DEEL): continue
        if abs(n[2])<.35:   # muur
            hn=np.array([n[0],n[1]]); hn/=np.hypot(*hn); u=np.array([-hn[1],hn[0]]); p=ft.reshape(-1,3); s=p[:,:2]@u; u0,u1=s.min(),s.max(); W=u1-u0
            if W<.04 or ar<.03: continue
            mid=u*(u0+u1)/2+hn*(p[:,:2]@hn).mean(); lo,hi=p[:,2].min(),p[:,2].max()
            # gedeelde muur? kijk 0,35 m buiten de gevel naar buurpanden
            q=mid+hn*.35; nb=[j for j in tree.query(shapely.Point(*q)) if j!=i and foot[j].contains(shapely.Point(*q))]; party=False
            if nb:
                if hi<max(zmax[j] for j in nb)-.6 and W<30: continue
                party=True; zn=max(zmax[j] for j in nb)
            d=np.arange(1,22,.5); sm=[at(CLSR,mid[0]+hn[0]*d+u[0]*o,mid[1]+hn[1]*d+u[1]*o) for o in(-W*.25,W*.25)]
            pub=min([next((d[x] for x in range(len(d)) if r_[x] in(1,2,3,4,5,6,7,14)),99) for r_ in sm])
            eL=p[s<u0+.25][:,2].max(); eR=p[s>u1-.25][:,2].max(); H=min(eL,eR); base=lo<z0+.8   # hoogte aan beide uiteinden = goothoogte
            fl=0 if party else 1 if pub<8.5 else 2
            if not base: fl|=8      # opbouw / dakkapel / terugliggend
            if abs(eL-eR)<.3 and hi>max(eL,eR)+.8 and W<14: fl|=16  # kopgevel
            zz=p[:,2].copy()
            if base: zz=np.where(zz<lo+.05,zz-.6,zz)
            recs.append((0,p[:,:2],zz,n,np.stack([(s-u0)*100,(zz-z0)*100,np.full(len(s),W*100),np.full(len(s),max(H-z0,.5)*100)],1),fl,W,0 if party and hi<zn+.4 else hi-lo,yr))
            pl=hn*(p[:,:2]@hn).mean()
            if base and W>.3: segs.append((*(u*u0+pl),*(u*u1+pl),z0,hi))
            if base and fl==2 and sid in(S['rij70'],S['rij90'],S['modern'],S['oud']) and 4<W<9.5:
                for uu in(u0,u1):
                    o=u*uu+pl; r_=at(CLSR,o[0]+hn[0]*d,o[1]+hn[1]*d); e=next((x for x in range(len(d)) if r_[x]!=13),len(d)-1)
                    if e>3: fences.append((*o,*(o+hn*(d[e]-.4)),z0,1.8))
        else:
            if n[2]<0 or ar<.02 or (n[2]>.9 and ft[:,:,2].max()<z0+.6): continue   # vloer
            p=ft.reshape(-1,3); flat=n[2]>.985; hn=as_ if flat else np.array([n[0],n[1]])/np.hypot(n[0],n[1]); u=np.array([-hn[1],hn[0]]); a_=p[:,:2]@u; b_=-(p[:,:2]@hn)/max(n[2],.2); a_=a_-a_.min(); b_=b_-b_.min()   # v loopt van goot naar nok
            recs.append((1 if flat else 2,p[:,:2],p[:,2],n,np.stack([a_,b_,np.full(len(p),a_.max()),np.full(len(p),b_.max())],1)*100,min(255,int(np.degrees(np.arccos(min(1,n[2])))*3)),ar,0,rgb565(m['dak']) if 'dak' in m else dakkleur(ft)))
    if not recs: return None
    # wegschrijven: tegel volgt uit het midden van het pand, zodat een pand nooit wordt doorgeknipt
    ky=(math.floor(c[0]/CH),math.floor(c[1]/CH)); ox,oy=(ky[0]+.5)*CH,(ky[1]+.5)*CH; A=[]; ver=[]
    for kind,xy,z,n,uv,fl,w1,w2,jk in recs:
        a=np.zeros(len(xy),DT); a['p'][:,0]=np.clip(np.round((xy[:,0]-ox)*100),-32767,32767); a['p'][:,1]=np.clip(np.round((xy[:,1]-oy)*100),-32767,32767); a['p'][:,2]=np.round(z*100); a['p'][:,3]=np.uint16(jk).astype('i2')   # gevel: bouwjaar, dak: kleur (rgb565)
        a['n'][:,:3]=np.round(n*127); a['n'][:,3]=kind; a['s']=(sid,fl,seed,blk)
        a['u']=np.clip(np.round(uv+([0,100,0,0] if kind==0 else 0)),0,65535)   # gevel: v heeft +1 m offset
        A.append(a); ver.append(sid!=S['schuur'] and h>3.4 and (w1>1.9 and w2>1.9 if kind==0 else w1>9))
    f=np.concatenate([a for a,q in zip(A,ver) if q]) if any(ver) else None
    return ky,np.concatenate(A),f,np.array(segs,'f4').reshape(-1,6),np.array(fences,'f4').reshape(-1,6),(c,z0,h,sid,yr,nm,g.area)
DT=np.dtype([('p','<i2',4),('n','i1',4),('u','<u2',4),('s','u1',4)])
def _uniek(a):
    k,q=a; from ground_uniek import uniek; return k,uniek(q,DT.itemsize)
if __name__=='__main__':
    import time; t0=time.time(); voorbereiden(); print('voorbereid',round(time.time()-t0),flush=True)
    with Pool(4) as p: R_=[r for r in p.imap_unordered(pand,range(len(K)),chunksize=60) if r]
    print('panden klaar',len(R_),round(time.time()-t0),flush=True); D1=collections.defaultdict(list); D2=collections.defaultdict(list); G1=collections.defaultdict(list); named=collections.defaultdict(list); st=collections.Counter()
    for ky,a,f,sg,fe,(c,z0,h,sid,yr,nm,ar) in R_:
        D1[ky].append(a); G1[ky].append(sg); st[STY[sid]]+=1
        if f is not None: D2[ky].append(f)
        if nm and ar>150: named[nm].append((round(c[0]),round(c[1]),round(ar),round(h),STY[sid]))
    with Pool(4) as p: near=dict(p.imap_unordered(_uniek,[(k,np.concatenate(v)) for k,v in D1.items()])); far=dict(p.imap_unordered(_uniek,[(k,np.concatenate(v)) for k,v in D2.items()]))
    pickle.dump(dict(near=near,far=far,segs={k:np.concatenate(v) for k,v in G1.items()},stride=DT.itemsize),open(f'{D}/uit_panden.pkl','wb'),4); np.save(f'{D}/fences.npy',np.concatenate([r[4] for r in R_])); pickle.dump(dict(foot=foot,named=dict(named),info=[r[5][:5] for r in R_]),open(f'{D}/bld.pkl','wb'))
    # waar ligt een dak, en in welke stijl (voor nieuwbouw zonder model en voor de winkelstap)
    sh=[]
    for (i,j),a in D1.items():
        for a in a:
            k=a['n'][:,3]>0; q=a[k]; p=q['p'][:,:2].reshape(-1,3,2)/100.+[(i+.5)*CH,(j+.5)*CH]; sh+=[({'type':'Polygon','coordinates':[[*map(tuple,t),tuple(t[0])]]},int(x)+1) for t,x in zip(p,q['s'][::3,0])]
    np.save(f'{D}/r_dak.npy',features.rasterize(sh,out_shape=(NY,NX),transform=T,all_touched=True,dtype='uint8'))
    f=lambda d:(sum(x[2] for x in d.values()),sum(x[3] for x in d.values())//3); print('dichtbij',f(near),'ver',f(far),'stijlen',dict(st),round(time.time()-t0))
    for n,v in sorted(named.items(),key=lambda x:-x[1][0][2])[:60]: print(n,v[:1],end=' ')
