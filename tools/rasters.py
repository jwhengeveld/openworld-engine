"""AHN + BGT -> terrein-, dek-, klasse- en hoogterasters (gedeeld door de andere stappen)."""
from common import *
from PIL import Image; import tifffile
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
def mosaic(l):
    A=np.full((4800,4800),np.nan,np.float32)
    for i in(-1,0):
        for j in(-1,0):
            a=tifffile.imread(f'{D}/ras/{l}_{i}_{j}.tif').astype(np.float32); a[(a>1e4)|(a<-50)]=np.nan
            A[-j*2400:-j*2400+2400,(i+1)*2400:(i+1)*2400+2400]=a[:2400,:2400]
    return A   # rij 0 = noord
T=from_origin(-HALF,HALF,.5,.5)
def ras(shapes,fill=0,dt='uint8',touched=False):
    shapes=list(shapes)
    return features.rasterize(shapes,out_shape=(4800,4800),transform=T,fill=fill,dtype=dt,all_touched=touched) if shapes else np.full((4800,4800),fill,dt)
def classify():
    P=[]  # (geom, klasse, niveau, laag)
    def add(name,fn):
        p,g=bgt(name)
        for a,b in zip(p,g):
            c=fn(a)
            if c: P.append((b,CLS[c],a.get('relatieve_hoogteligging') or 0,name))
    def weg(a):
        f,v,q=a['functie'],a['fysiek_voorkomen'],a.get('plus_fysiek_voorkomen') or ''
        op=v=='open verharding'
        if f.startswith('rijbaan') or f.startswith('OV') or f=='verkeersdrempel' : return 'brick' if op else 'asphalt'
        if f=='fietspad': return 'cyclebrick' if op else 'cycle'
        if f=='parkeervlak': return 'grasspave' if 'half' in v else 'parking'
        if f=='inrit': return 'driveway'
        if 'trap' in f: return 'stairs'
        if f=='voetgangersgebied': return 'plaza'
        if f.startswith('voetpad'): return 'tiles' if op else ('sand' if 'verhard' not in v or 'half' in v or 'on' in v[:2] else 'footasphalt')
        if f=='spoorbaan': return 'track'
        return 'brick' if op else 'asphalt'
    add('wegdeel',weg)
    def owd(a):
        v=a['fysiek_voorkomen']; return 'grass' if 'groen' in v else 'tiles' if v.startswith('open') else 'paved' if v.startswith('ges') else 'sand'
    add('ondersteunendwegdeel',owd)
    def beg(a):
        v,q=a['fysiek_voorkomen'],a.get('plus_fysiek_voorkomen') or ''
        if 'bos' in v or 'houtwal' in v: return 'forest'
        if q in('bosplantsoen',): return 'forest'
        if 'struik' in v or q in('heesters','planten','bodembedekkers','struikrozen'): return 'shrub'
        return 'grass'
    add('begroeidterreindeel',beg)
    def onb(a):
        v,q=a['fysiek_voorkomen'],a.get('plus_fysiek_voorkomen') or ''
        if v=='erf': return 'yard'
        if q=='kunststof': return 'sport'
        if v.startswith('open'): return 'plaza'
        if v.startswith('gesl'): return 'paved'
        if q=='grasklinkers': return 'grasspave'
        return 'sand'
    add('onbegroeidterreindeel',onb)
    add('ondersteunendwaterdeel',lambda a:'bank'); add('waterdeel',lambda a:'water' if 'greppel' not in a['type'] else 'bank')
    add('kunstwerkdeel_vlak',lambda a:'platform' if a['type'] in('perron','steiger') else None)
    return P
def fill(a,smooth=0):
    m=np.isnan(a); i=ndi.distance_transform_edt(m,return_distances=False,return_indices=True); b=a[tuple(i)]
    if smooth: b=np.where(m,ndi.gaussian_filter(b,smooth),b)
    return b
def sample(A,x,y,res=.5):
    c=(np.asarray(x)+HALF)/res-.5; r=(HALF-np.asarray(y))/res-.5
    return ndi.map_coordinates(A,[r,c],order=1,mode='nearest')
