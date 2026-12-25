"""AHN + BGT -> terrein-, dek-, klasse- en hoogterasters (gedeeld door de andere stappen)."""
from common import *
from PIL import Image; import logging,tifffile; logging.getLogger('tifffile').setLevel(logging.CRITICAL)
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
def mosaic(l):
    n=math.ceil(HALF/1000); A=np.full((n*4000,n*4000),np.nan,np.float32)
    for i in range(-n,n):
        for j in range(-n,n):
            a=tifffile.imread(f'{D}/ras/{l}_{i}_{j}.tif').astype(np.float32); a[(a>1e4)|(a<-50)]=np.nan
            A[(n-1-j)*2000:(n-1-j)*2000+2000,(i+n)*2000:(i+n)*2000+2000]=a[:2000,:2000]
    k=n*2000-NP//2; return A[k:k+NP,k:k+NP].copy()   # rij 0 = noord
_A={}
def _blok(a):
    f,r,c,m,pad,out=a; r0,c0=max(0,r-pad),max(0,c-pad); q=[x[r0:r+m+pad,c0:c+m+pad] for x in _A['in']]; z=_A['f'][f](*q); return r,c,z[r-r0:r-r0+m,c-c0:c-c0+m]
def blokken(f,*arr,pad=400,m=2500,dt=None):
    """past f toe op overlappende blokken, verdeeld over de processorkernen"""
    from multiprocessing import Pool
    _A['in']=arr; _A['f']={0:f}; o=np.empty(arr[0].shape,dt or arr[0].dtype)
    with Pool(4) as p:
        for r,c,z in p.imap_unordered(_blok,[(0,r,c,m,pad,None) for r in range(0,NP,m) for c in range(0,NP,m)]): o[r:r+z.shape[0],c:c+z.shape[1]]=z
    _A.clear(); return o
T=from_origin(-HALF,HALF,.5,.5)
def ras(shapes,fill=0,dt='uint8',touched=False):
    shapes=list(shapes)
    return features.rasterize(shapes,out_shape=(NP,NP),transform=T,fill=fill,dtype=dt,all_touched=touched) if shapes else np.full((NP,NP),fill,dt)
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
    # muren, sluizen, tanks: de grond eronder; het bouwsel zelf komt uit bouwsels.py
    for n in('scheiding_vlak','kunstwerkdeel_vlak','overigbouwwerk'):
        for a,b in zip(*bgt(n)):
            if not a.get('relatieve_hoogteligging') and a['type'] not in('perron','steiger','overkapping') and b.area>.02: P.append((b,CLS['water' if a['type']=='bassin' and b.area>60 else 'paved'],0,n))
    return P
def rails():
    """hartlijnen van alle tramsporen (Overture)"""
    import pyarrow.parquet as pq
    return [to_local(shapely.from_wkb(x['geometry'])) for x in pq.read_table(f'{D}/segment.parquet',columns=['subtype','class','geometry']).to_pylist() if x['subtype']=='rail' and x['class']=='light_rail']
def trambaan(P,RL):
    """waar het spoor volgens de BGT door groen loopt komt toch een spoorbed"""
    B=shapely.union_all([l.buffer(1.75,cap_style='flat') for l in RL]); shapely.prepare(B); o=[]; n=0
    for p in P:
        if p[2]==0 and p[1] in(10,11,12,13,16) and p[3]!='tunnel' and B.intersects(p[0]) and p[0].intersection(B).area>3:
            for q,c in((p[0].difference(B),p[1]),(p[0].intersection(B),19)): o+=[(g,c,0,p[3]) for g in shapely.get_parts(q) if g.geom_type=='Polygon' and g.area>.05]
            n+=1
        else: o.append(p)
    print('spoorbed door groen',n); return o
def tunnels(P):
    """Onder viaducten en dijken ligt het pad in de BGT op niveau -1 en wat eroverheen gaat op 0. Hier wordt het pad de ondergrond ('tunnel') en de weg, tram of berm erboven een dek."""
    U=shapely.get_parts(shapely.union_all([p[0].buffer(.02) for p in P if p[2]<0 and p[1]!=17])); tr=shapely.STRtree(U); o=[]; vl=lambda g:[q for q in shapely.get_parts(g) if q.geom_type=='Polygon' and q.area>.05]
    for p in P:
        if p[2]<0 and p[1]!=17: o.append((p[0],p[1],0,'tunnel')); continue
        k=tr.query(p[0],predicate='intersects') if p[2]==0 else []
        if not len(k): o.append(p); continue
        u=shapely.union_all(U[k]); a=p[0].intersection(u)
        if a.area<.5: o.append(p); continue
        o+=[(q,p[1],0,p[3]) for q in vl(p[0].difference(u))]+[(q,p[1],1,p[3]+'!') for q in vl(a)]
    return o,U
def fill(a,smooth=0):
    m=np.isnan(a)
    if m.all(): return np.zeros_like(a)
    if not m.any(): return a.copy()
    i=ndi.distance_transform_edt(m,return_distances=False,return_indices=True); b=a[tuple(i)]
    if smooth: b=np.where(m,ndi.gaussian_filter(b,smooth),b)
    return b
def laad(*n): return [np.load(f'{D}/r_{k}.npy',mmap_mode='r') for k in n]
def bewaar(**k):
    for n,a in k.items(): np.save(f'{D}/r_{n}.npy',a)
def sample(A,x,y,res=.5):
    c=(np.asarray(x)+HALF)/res-.5; r=(HALF-np.asarray(y))/res-.5
    return ndi.map_coordinates(A,[r,c],order=1,mode='nearest')
def ortho(px=.5):
    """luchtfoto als één raster, rij 0 = noord"""
    m=int(400/px); n=math.ceil(HALF/400); A=np.zeros((2*n*m,2*n*m,3),np.uint8)
    for i in range(-n,n):
        for j in range(-n,n):
            q=Image.open(f'{D}/ortho/o_{i}_{j}.jpg').convert('RGB'); A[(n-1-j)*m:(n-j)*m,(i+n)*m:(i+n+1)*m]=np.asarray(q if q.size[0]==m else q.resize((m,m),Image.LANCZOS))
    k=n*m-round(HALF/px); w=round(2*HALF/px); return A[k:k+w,k:k+w]
def luchtfoto():
    f=f'{D}/r_ortho.npy'
    if not os.path.exists(f): np.save(f,ortho())
    return np.load(f,mmap_mode='r')
