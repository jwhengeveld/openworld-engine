"""Echte dienstregeling van tram en bus door de stad, uit de landelijke GTFS van OVapi (open data, gtfs.ovapi.nl).
Gebruik: python3 tools/ov.py <gtfs-nl.zip>   ->  game/steden/<id>/data/ov.json
Het spel rijdt hiermee elke echte rit; de live vertraging komt er tijdens het spelen bij via api/ov.mjs."""
import sys,zipfile,io,json,collections,numpy as np,shapely
from common import *
from stad import J as STAD_J
_PLAT, _PLON = STAD_J.get('plek', [52.03, 5.08])
_STAD_PREF = STAD_J.get('naam', 'Nieuwegein') + ', '
Z=zipfile.ZipFile(sys.argv[1]); RUIM=SPEEL.buffer(450)
def rijen(n):
    f=io.TextIOWrapper(Z.open(n),'utf8'); k={a:i for i,a in enumerate(f.readline().rstrip('\r\n').split(','))}; return k,f
def csvrij(l):   # eenvoudige csv met aanhalingstekens
    if '"' not in l: return l.rstrip('\r\n').split(',')
    import csv; return next(csv.reader([l]))
# 1. routevormen die door het gebied lopen
k,f=rijen('shapes.txt'); a,b,c,d,e=(k[q] for q in('shape_id','shape_pt_lat','shape_pt_lon','shape_dist_traveled','shape_pt_sequence')); V=collections.defaultdict(list)
for l in f:
    r=l.split(',')
    la=r[b]
    la=float(la); lo=float(r[c])
    if abs(la-_PLAT)<0.09 and abs(lo-_PLON)<0.14: V[r[a]].append((int(r[e]),la,lo,float(r[d])))
S={}
for q,v in V.items():
    v.sort(); v=np.array(v); x,y=WGS.transform(v[:,2],v[:,1]); p=np.stack([x-CX,y-CY],1); i=np.nonzero(binnen(p,0,RUIM))[0]
    if len(i) and binnen(p[i],0,SPEEL).any(): i0,i1=max(0,i[0]-1),min(len(p),i[-1]+2); S[q]=(p[i0:i1],v[i0:i1,3])
print('routevormen',len(S))
# 2. ritten, lijnen, haltes, dagen
k,f=rijen('trips.txt'); T={}
for l in f:
    r=csvrij(l)
    if r[k['shape_id']] in S: T[r[k['trip_id']]]=(r[k['route_id']],r[k['service_id']],r[k['realtime_trip_id']],r[k['trip_headsign']],r[k['shape_id']])
k,f=rijen('routes.txt'); L={}
for l in f:
    r=csvrij(l); L[r[0]]=(r[k['agency_id']],r[k['route_short_name']],r[k['route_long_name']],int(r[k['route_type']]),r[k['route_color']],r[k['route_text_color']])
k,f=rijen('agency.txt'); AG={r[0]:r[1] for r in map(csvrij,f)}
k,f=rijen('stops.txt'); H={}
for l in f:
    r=csvrij(l)
    if r[k['stop_lat']]: H[r[0]]=(r[k['stop_name']],float(r[k['stop_lat']]),float(r[k['stop_lon']]),r[k['platform_code']])
k,f=rijen('calendar_dates.txt'); diensten={t[1] for t in T.values()}; DG=collections.defaultdict(set)
for l in f:
    r=l.rstrip().split(',')
    if r[0] in diensten and r[2]=='1': DG[r[0]].add(r[1])
dagen=sorted(set().union(*DG.values())); di={d:i for i,d in enumerate(dagen)}; print('ritten',len(T),'dagen',dagen[0],dagen[-1],len(dagen))
# 3. tijden per rit
sec=lambda s:int(s[-8:-6])*3600+int(s[-5:-3])*60+int(s[-2:])
k,f=rijen('stop_times.txt'); a,b,c,d,e,g=(k[q] for q in('trip_id','stop_id','arrival_time','departure_time','shape_dist_traveled','stop_sequence')); R=collections.defaultdict(list)
for l in f:
    i=l.find(','); q=l[:i]
    if q in T: r=csvrij(l); R[q].append((int(r[g]),r[b],sec(r[c]),sec(r[d]),float(r[e] or 0)))
print('ritten met tijden',len(R))
# 4. samenvoegen: lijn > patroon (route + haltes) > tijdprofiel > rit
lijn,hal,pat,prof,rit={}, {}, {}, {}, {}
def nr(D,k): return D.setdefault(k,len(D))
for q,v in R.items():
    ro,sv,rt,hd,sh=T[q]; v.sort(); p,ds=S[sh]; ag,sn,ln,ty,kl,tk=L[ro]; d0,d1=ds[0],ds[-1]; i=[j for j,w in enumerate(v) if d0<=w[4]<=d1]
    i0,i1=(max(0,i[0]-1),min(len(v),i[-1]+2)) if i else (max(0,max([j for j,w in enumerate(v) if w[4]<d0],default=0)),min(len(v),min([j for j,w in enumerate(v) if w[4]>d1],default=len(v)-1)+1)); w=v[i0:i1]
    if len(w)<2 or not DG[sv]: continue
    st=[]
    for _,h,_,_,s in w:
        n,la,lo,pl=H[h]; x,y=WGS.transform(lo,la); x-=CX; y-=CY; st.append((nr(hal,(n.split(', ',1)[-1] if n.startswith(_STAD_PREF) else n,round(x,1),round(y,1),pl,h)) if RUIM.contains(shapely.Point(x,y)) else -1,round(s)))
    li=nr(lijn,(':'.join(rt.split(':')[:2]),sn,'tram' if ty in(0,900) else 'bus',AG.get(ag,ag),kl,tk)); g=np.round(np.c_[p,ds[:,None]]*[10,10,1]).astype(int); q0,q1=np.diff(g[:-1,:2],axis=0),np.diff(g[1:,:2],axis=0); g=g[np.r_[True,(np.abs(q0[:,0]*q1[:,1]-q0[:,1]*q1[:,0])>3)|(np.diff(g[:-1,2])>60),True]]
    pa=nr(pat,(li,hd,tuple(st),tuple(np.diff(g,axis=0,prepend=np.zeros((1,3),int)).ravel().tolist()))); t0=w[0][3]; pr=nr(prof,tuple(z for r in w for z in(r[2]-t0,r[3]-t0))); rit.setdefault((pa,pr,t0,int(rt.split(':')[-1])),set()).update(di[d] for d in DG[sv])
mask={}; RT=[[*k,nr(mask,sum(1<<d for d in v))] for k,v in sorted(rit.items(),key=lambda q:(q[0][0],q[0][2]))]
o=dict(bron='OVapi / Stichting OpenGeo',dagen=dagen,lijnen=[list(k) for k in lijn],haltes=[list(k) for k in hal],patronen=[[li,hd,[z for s in st for z in s],list(g)] for li,hd,st,g in pat],tijden=[list(k) for k in prof],diensten=['%x'%k for k in mask],ritten=[z for r in RT for z in r])
# de live-functie in api/ is er een voor de hele site en filtert op de standaardstad; van een andere stad komt de lijst bij de brongegevens
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','api','_lijnen.mjs') if STAD=='nieuwegein' else f'{D}/_lijnen.mjs','w').write('// Gemaakt door tools/ov.py: de lijnen en haltes (GTFS) waar de live-functie op filtert.\nexport const LIJNEN = '+json.dumps(sorted({k[0] for k in lijn}))+';\nexport const HALTES = '+json.dumps([k[4] for k in hal])+';\n')
s=json.dumps(o,separators=(',',':'),ensure_ascii=False); open(OUT+'/ov.json','w').write(s)
import gzip; print('lijnen',len(lijn),'haltes',len(hal),'patronen',len(pat),'profielen',len(prof),'ritten',len(RT),'diensten',len(mask),'KB',len(s)//1024,'gz',len(gzip.compress(s.encode()))//1024)
for k in lijn: print(k,end=' ')
