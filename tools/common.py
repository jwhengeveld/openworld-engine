"""Gedeelde helpers. Lokaal assenstelsel: x=oost, y=noord (m) t.o.v. het stadhuis, z=NAP."""
import os,json,math,numpy as np,shapely
from pyproj import Transformer
D=os.environ.get('NG_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','data')
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','game','data')
CX,CY=134253.0,448872.0
R=1150.0      # straal waarbinnen alles in detail wordt gebouwd (speelgebied = 1000 m)
HALF=1200     # rasters lopen van -1200..1200
CH=300        # tegelmaat
WGS=Transformer.from_crs(4326,28992,always_xy=True)
def to_local(g):
    return shapely.transform(g,lambda c:np.stack(WGS.transform(c[:,0],c[:,1]),1)-[CX,CY])
def bgt(name):
    fs=json.load(open(f'{D}/bgt/{name}.json'))
    g=to_local(shapely.from_geojson([json.dumps(f['geometry']) for f in fs])) if fs else np.array([],dtype=object)
    k=[i for i in range(len(fs)) if g[i] is not None and shapely.distance(g[i],shapely.Point(0,0))<R]
    return [fs[i]['properties'] for i in k],g[k]
CLS=dict(none=0,asphalt=1,brick=2,cycle=3,cyclebrick=4,tiles=5,footasphalt=6,parking=7,grasspave=8,driveway=9,grass=10,shrub=11,forest=12,yard=13,plaza=14,paved=15,sand=16,water=17,building=18,track=19,platform=20,stairs=21,sport=22,bank=23)
ROAD={1,2,3,4,7,8,9}
OFFS=np.zeros(32); 
for c,o in {1:-.10,2:-.10,3:-.07,4:-.07,7:-.08,8:-.08,9:-.03,19:-.05,10:.02,11:.03,12:.03}.items(): OFFS[c]=o
