"""Straatmeubilair aanvullen waar de BGT leeg is. Gemeenten hoeven lantaarns, banken en bordjes niet in de BGT te zetten; veel doen dat niet.
Wat OpenStreetMap kent (via Overture) komt op zijn echte plek. Lantaarns en straatnaamborden zetten we volgens vaste regels langs de weg: geloofwaardig, niet ingemeten.
Met "aanvullen": false in pijplijn.json gebeurt dit niet (Nieuwegein: de BGT is daar volledig)."""
from common import *
import collections
from scipy.spatial import cKDTree
import pyarrow.parquet as pq
RIJ=[CLS[k] for k in('asphalt','brick','cycle','cyclebrick','parking','grasspave')]; KAN=[CLS[k] for k in('tiles','footasphalt','grass','shrub','paved','plaza','sand','bank','brick','forest')]
OSM=dict(bank=['bench'],paaltje=['bollard'],brievenbus=['post_box'],fietsenrek=['bicycle_parking'],kunst=['artwork'])
def aanvullen(F,edges,names,px,land,bld,cls,deck,rng,face,ind):
    if PIJP.get('aanvullen',True) is False: return
    klas=lambda x,y:cls[px(np.array([x]),np.array([y]))][0]; huis=lambda x,y:bld[px(np.array([x]),np.array([y]))][0]>0
    def berm(x,y,nx,ny,breed=10.):
        """eerste plek naast de rijbaan vanaf (x,y) in de richting (nx,ny); in een straat van gevel tot gevel vlak voor de gevel"""
        w=1.25; vorig=None
        while w<breed:
            a,b=x+nx*w,y+ny*w
            if not(X0+2<a<X1-2 and Y0+2<b<Y1-2): return None
            if huis(a,b): return vorig if w>2.4 else None
            c=klas(a,b)
            if c not in RIJ: q=(x+nx*(w+.45),y+ny*(w+.45)); return q if c in KAN and not huis(*q) and not huis(q[0]+nx*.4,q[1]+ny*.4) else vorig if w>2.4 else None
            vorig=(x+nx*(w-.35),y+ny*(w-.35)); w+=.25
        return None
    def zet(naam,L):
        if not len(L): return
        P=np.array([q[:2] for q in L],float); k=binnen(P)&np.isnan(deck[px(*P.T)])&(cls[px(*P.T)]!=CLS['water'])&(bld[px(*P.T)]==0); P=P[k]; L=[q for q,g in zip(L,k) if g]
        if not len(P): return
        a=[q[2] if q[2] is not None else f for q,f in zip(L,face(P,ind) if naam in('bank','fietsenrek') else face(P))]; z=land[px(*P.T)]
        F[naam]=F.get(naam,[])+[[round(float(p[0]),2),round(float(p[1]),2),round(float(h),2),round(float(r),2),*q[3:]] for p,h,r,q in zip(P,z,a,L)]; print('aangevuld',naam,len(P))
    E=[(e,np.array(e['p']).reshape(-1,3)[:,:2]) for e in edges if e['k'] in(0,1,2,3,4,5,9)]; km=sum(np.hypot(*np.diff(c,axis=0).T).sum() for _,c in E)/1000
    if len(F.get('lamp',[]))<8*km:
        vak=collections.defaultdict(list); [vak[int(q[0]//30),int(q[1]//30)].append(q[:2]) for q in F.get('lamp',[])]; L=[]
        for e,c in sorted(E,key=lambda q:(q[0]['k'],-len(q[1]))):
            s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]
            for t in np.arange(min(3,s[-1]/2),s[-1],4.):
                i=min(np.searchsorted(s,t,'right')-1,len(c)-2); d=c[i+1]-c[i]; l=np.hypot(*d)
                if l<.01: continue
                d=d/l; x,y=c[i]+d*(t-s[i]); u,v=int(x//30),int(y//30); af=29 if e['k']<5 else 23
                if any(math.hypot(q[0]-x,q[1]-y)<af for a in(-1,0,1) for b in(-1,0,1) for q in vak[u+a,v+b]): continue
                kant=1 if (len(L)&1) or e['k']>3 else -1
                for g in(kant,-kant):
                    if (q:=berm(x,y,d[1]*g,-d[0]*g)): break
                if q: L.append((*q,math.atan2(d[0]*g,-d[1]*g))); vak[int(q[0]//30),int(q[1]//30)].append(q)
        zet('lamp',L)
    if len(F.get('naam',[]))<3*km:
        K=collections.defaultdict(list); vol=collections.defaultdict(list); L=[]
        for e,c in E: K[e['a']].append((e,c)); K[e['b']].append((e,c[::-1]))
        for q in sorted(K,key=lambda k:-len(K[k])):
            if len(K[q])<3: continue
            for e,c in K[q]:
                n=names[e['n']]; p=c[0]
                if not n or any(math.hypot(a[0]-p[0],a[1]-p[1])<110 for a in vol[n]): continue
                l=shapely.LineString(c); t=min(7.,l.length*.6); m=l.interpolate(t); m2=l.interpolate(min(t+.5,l.length)); d=np.array([m2.x-m.x,m2.y-m.y]); d/=max(np.hypot(*d),1e-6)
                for g in(1,-1):
                    if (w:=berm(m.x,m.y,d[1]*g,-d[0]*g)): break
                if w: L.append((*w,math.atan2(d[0]*g,-d[1]*g),n)); vol[n].append(p)
        zet('naam',L)
    I=pq.read_table(f'{D}/infrastructure.parquet',columns=['class','geometry']).to_pylist(); G=[(x['class'],to_local(shapely.from_wkb(x['geometry'])).centroid) for x in I]
    for naam,kl in OSM.items():
        al=F.get(naam,[]); T=cKDTree([q[:2] for q in al]) if al else None; zet(naam,[(p.x,p.y,None) for c,p in G if c in kl and (T is None or T.query([p.x,p.y])[0]>5)])
    if len(F.get('verkeerslicht',[]))<4 and E:
        l=[shapely.LineString(c) for _,c in E]; T=shapely.STRtree(l); L=[]
        for c,p in G:
            if c!='traffic_signals' or l[(i:=T.nearest(p))].distance(p)>8: continue
            s=l[i].project(p); a,b=l[i].interpolate(max(0,s-.5)),l[i].interpolate(min(l[i].length,s+.5)); d=np.array([b.x-a.x,b.y-a.y]); d/=max(np.hypot(*d),1e-6); q=berm(p.x,p.y,d[1],-d[0]) or berm(p.x,p.y,-d[1],d[0])
            if q: L.append((*q,None))
        zet('verkeerslicht',L)
    if len(F.get('speel',[]))<3:   # speeltuinen uit de kaart: een paar toestellen per plek, op afstand van elkaar
        L=[]
        for x in pq.read_table(f'{D}/land_use.parquet',columns=['class','geometry']).to_pylist():
            if x['class']!='playground': continue
            g=to_local(shapely.from_wkb(x['geometry']))
            if 'Polygon' not in g.geom_type or not binnen(g): continue
            g=g.buffer(-1.5)
            if g.is_empty: continue
            a,b,c,d=g.bounds; n=int(np.clip(g.area/70,2,7)); O=[]
            for _ in range(200):
                if len(O)>=n: break
                p=(rng.uniform(a,c),rng.uniform(b,d))
                if g.contains(shapely.Point(p)) and all(math.hypot(p[0]-q[0],p[1]-q[1])>5 for q in O): O.append(p)
            L+=[(*p,None) for p in O]
        zet('speel',L)
