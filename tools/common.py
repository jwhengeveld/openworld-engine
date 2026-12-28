"""Gedeelde helpers. Lokaal assenstelsel: x=oost, y=noord (m) t.o.v. het stadhuis, z=NAP."""
import os,json,math,numpy as np,shapely
from pyproj import Transformer
D=os.environ.get('NG_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','data')
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','game','data')
CX,CY=134253.0,448872.0
X0,X1,Y0,Y1=-2500,3500,-3750,4000   # venster van de rasters: oost en noord in meters, op hele tegels
CH=250        # tegelmaat; elke tegel is een los bestand dat het spel onderweg bijlaadt
NX,NY=(X1-X0)*2,(Y1-Y0)*2   # pixels van een halve meter
GRENS=shapely.Polygon(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'grens.json'))))   # gemeente Nieuwegein (Kadaster, bestuurlijke gebieden)
SPEEL=shapely.union_all([GRENS.buffer(100),shapely.Point(0,0).buffer(2400)]).simplify(3)   # speelgebied: de hele gemeente met een rand, plus het oude rondje van 2,4 km (oostkant van IJsselstein)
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
    if name=='overbruggingsdeel':   # het blok en de middenpijler van de Plofsluis staan in game/steden/nieuwegein/bakens.js, alleen de weg ernaast blijft
        q=shapely.Point(*PLOF[:2]); k=np.array([i for i in k if not (g[i].distance(q)<3 and (g[i].area>2500 or f[i].get('type')=='sloof'))])
    if name in('kunstwerkdeel_vlak','waterdeel'):   # de hefdeuren van de Beatrixsluis bouwt het spel zelf: eronder is het water
        a,h=(f,g) if name=='kunstwerkdeel_vlak' else pickle.load(open(f'{D}/bgt/kunstwerkdeel_vlak.pkl','rb')); h=h if name=='kunstwerkdeel_vlak' else shapely.from_wkb(h)
        j=[i for i in range(len(h)) if h[i] is not None and a[i].get('type')=='sluis' and any(math.hypot(h[i].centroid.x-x,h[i].centroid.y-y)<2 for x,y in HEFDEUR)]
        if name=='kunstwerkdeel_vlak': k=np.setdiff1d(k,j)
        else: return [f[i] for i in k]+[dict(f[0],type='waterloop',plus_type=None,relatieve_hoogteligging=0) for _ in j],np.concatenate([g[k],[h[i].buffer(1.2,join_style='mitre') for i in j]])
    return [f[i] for i in k],g[k]
HEFDEUR=[(1667.3,-1643.6),(1640.4,-1635.7),(1733.4,-1419.3),(1706.5,-1411.4)]
WINDMOLEN=[(2184,-1885),(2323,-1590),(2543,-1155),(2719,-851),(2893,-548),(3324,-374)]
HOOGMAST=[(-1674,3127),(-1410,3051),(-1146,2975),(-829,2885),(-511,2794),(-193,2703),(100,2619),(419,2529),(736,2438),(1053,2348),(1287,2371),(1553,2399),(1824,2426),(2136,2457),(2479,2487)]
HOOG=[(x,y,9) for x,y in WINDMOLEN]+[(x,y,15) for x,y in HOOGMAST]+[(x,y,13) for x,y in((778.7,3692.2),(957,3664.5),(801.4,3651.2),(980.3,3623.3))]+[(1719.7+u*.9593,-1415.3-u*.2823,8) for u in range(-36,37,6)]+[(1654+u*.9593,-1639.5-u*.2823,8) for u in range(-36,37,6)]
PLOF=(2066.65,760.95,39.6)     # Plofsluis: midden en hoek
EIGENPAND=[(2060.9,767.9),(-222.8,-709.7)]
CLS=dict(none=0,asphalt=1,brick=2,cycle=3,cyclebrick=4,tiles=5,footasphalt=6,parking=7,grasspave=8,driveway=9,grass=10,shrub=11,forest=12,yard=13,plaza=14,paved=15,sand=16,water=17,building=18,track=19,platform=20,stairs=21,sport=22,bank=23)
ROAD={1,2,3,4,7,8,9}
OFFS=np.zeros(32); 
for c,o in {1:-.10,2:-.10,3:-.07,4:-.07,7:-.08,8:-.08,9:-.03,19:-.05,10:.02,11:.03,12:.03}.items(): OFFS[c]=o
PERRON=.35     # instaphoogte van de tram boven het spoorbed
