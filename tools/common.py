"""Gedeelde helpers. Lokaal assenstelsel: x=oost, y=noord (m) t.o.v. het stadhuis, z=NAP."""
import os,json,math,multiprocessing,numpy as np,shapely
multiprocessing.set_start_method('fork',force=True)   # de stappen delen grote rasters met hun hulpprocessen; op macOS is dat niet de standaard
from pyproj import Transformer
from stad import DATA as D,STAD,CX,CY,X0,X1,Y0,Y1,CH,OUT,GEDEELD,MAP   # oorsprong, venster en tegelmaat staan in stad.json; elke tegel is een los bestand dat het spel onderweg bijlaadt
NX,NY=(X1-X0)*2,(Y1-Y0)*2   # pixels van een halve meter
GRENS_PAD=os.path.join(MAP,'grens.json')
PIJP_PAD=os.path.join(MAP,'pijplijn.json')
PIJP=json.load(open(PIJP_PAD)) if os.path.exists(PIJP_PAD) else {}
SPOOR=PIJP.get('spoor',['light_rail','tram','standard_gauge'])   # soorten spoor die rails en een spoorbed krijgen
GRENS=shapely.Polygon(json.load(open(GRENS_PAD))) if os.path.exists(GRENS_PAD) else shapely.box(X0,Y0,X1,Y1)   # de gemeente (Kadaster, bestuurlijke gebieden)
_SC=PIJP.get('speelCirkel',0)
SPEEL=(shapely.union_all([GRENS.buffer(100),shapely.Point(0,0).buffer(_SC)]).simplify(3) if _SC else GRENS.buffer(100).simplify(3))   # speelgebied: de hele gemeente met een rand
DETAIL=shapely.intersection(SPEEL.buffer(70),shapely.box(X0+3,Y0+3,X1-3,Y1-3))   # alles hierbinnen wordt in detail gebouwd
_G={}
def binnen(p,rand=0,gebied=None):
    """liggen deze punten (n x 2) of vlakken binnen het gebied, met 'rand' meter erbij (of eraf)?"""
    k=(id(gebied),rand)
    if k not in _G: _G[k]=(gebied or DETAIL).buffer(rand) if rand else (gebied or DETAIL); shapely.prepare(_G[k])
    p=np.asarray(p)
    return shapely.intersects(_G[k],p) if p.dtype==object else shapely.contains_xy(_G[k],p[...,0],p[...,1])
WGS=Transformer.from_crs(4326,28992,always_xy=True)
def to_local(g):
    return shapely.transform(g,lambda c:np.stack(WGS.transform(c[:,0],c[:,1]),1)-[CX,CY])
def bgt(name):
    import pickle
    f,w=pickle.load(open(f'{D}/bgt/{name}.pkl','rb'))
    if not f: return [],np.array([],dtype=object)
    g=shapely.from_wkb(w); k=np.nonzero(~shapely.is_missing(g)&binnen(g))[0]
    if name=='overbruggingsdeel' and PLOF is not None:   # uitzonderingen uit pijplijn.json (bijv. Plofsluis)
        q=shapely.Point(*PLOF[:2]); k=np.array([i for i in k if not (g[i].distance(q)<3 and (g[i].area>2500 or f[i].get('type')=='sloof'))])
    if name in('kunstwerkdeel_vlak','waterdeel') and HEFDEUR:   # hefdeuren uit pijplijn.json bouwt het spel zelf: eronder is het water
        a,h=(f,g) if name=='kunstwerkdeel_vlak' else pickle.load(open(f'{D}/bgt/kunstwerkdeel_vlak.pkl','rb')); h=h if name=='kunstwerkdeel_vlak' else shapely.from_wkb(h)
        j=[i for i in range(len(h)) if h[i] is not None and a[i].get('type')=='sluis' and any(math.hypot(h[i].centroid.x-x,h[i].centroid.y-y)<2 for x,y in HEFDEUR)]
        if name=='kunstwerkdeel_vlak': k=np.setdiff1d(k,j)
        else: return [f[i] for i in k]+[dict(f[0],type='waterloop',plus_type=None,relatieve_hoogteligging=0) for _ in j],np.concatenate([g[k],[h[i].buffer(1.2,join_style='mitre') for i in j]])
    return [f[i] for i in k],g[k]
HEFDEUR=[tuple(x) for x in PIJP.get('hefdeur',[])]
WINDMOLEN=[tuple(x) for x in PIJP.get('windmolen',[])]
HOOGMAST=[tuple(x) for x in PIJP.get('hoogmast',[])]
HOOG=([(x,y,9) for x,y in WINDMOLEN]+[(x,y,15) for x,y in HOOGMAST]
      +[tuple(x) for x in PIJP.get('hoogExtra',[])]
      +[(bx+u*ux,by+u*uy,r) for bx,by,ux,uy,r in PIJP.get('hefdeurBalken',[]) for u in range(-36,37,6)])
PLOF=tuple(PIJP['plof']) if 'plof' in PIJP else None
EIGENPAND=[tuple(x) for x in PIJP.get('eigenpand',[])]
CLS=dict(none=0,asphalt=1,brick=2,cycle=3,cyclebrick=4,tiles=5,footasphalt=6,parking=7,grasspave=8,driveway=9,grass=10,shrub=11,forest=12,yard=13,plaza=14,paved=15,sand=16,water=17,building=18,track=19,platform=20,stairs=21,sport=22,bank=23)
ROAD={1,2,3,4,7,8,9}
OFFS=np.zeros(32); 
for c,o in {1:-.10,2:-.10,3:-.07,4:-.07,7:-.08,8:-.08,9:-.03,19:-.05,10:.02,11:.03,12:.03}.items(): OFFS[c]=o
PERRON=.35     # instaphoogte van de tram boven het spoorbed
