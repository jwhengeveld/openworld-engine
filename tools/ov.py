"""Echte dienstregeling van tram, bus en trein door de stad, uit de landelijke GTFS van OVapi (vrij te gebruiken, gtfs.ovapi.nl).
Gebruik: python3 tools/ov.py [gtfs-nl.zip]   ->  game/steden/<id>/data/ov.json
Zonder bestand telt wat tools/bronnen/ov_ophalen.py ophaalde; bij een stad die maak_stad.py bouwt gaat dat vanzelf.
Het spel rijdt hiermee elke echte rit; de live vertraging komt er tijdens het spelen bij via api/ov.mjs.
Buslijnen komen op de wegen van het spel te liggen (bronnen/ov_wegen.py) en treinen op hun spoor (bronnen/ov_spoor.py)."""
import sys,json,collections,pickle,numpy as np,shapely
from common import *
from stad import J as STAD_J
from bronnen.ov_ophalen import uittreksel,gtfs
_STAD_PREF = STAD_J.get('naam', 'Nieuwegein') + ', '
if len(sys.argv)<2 and not os.path.exists(f'{D}/ov_gtfs.pkl'): sys.exit('GESTOPT: er is geen dienstregeling (stap ov)')
RUIM=SPEEL.buffer(450); G_=uittreksel(sys.argv[1]) if len(sys.argv)>1 else gtfs()
S,T,L,AG,H,DG,R=(G_[k] for k in('S','T','L','AG','H','DG','R'))
EIGEN=STAD=='nieuwegein'   # Nieuwegein houdt de getekende routes: daar is alles op nagelopen
def soort(ty): return 'tram' if ty in(0,900) else 'trein' if ty==2 or 100<=ty<200 else 'metro' if ty==1 or 400<=ty<500 else 'bus' if ty in(3,800) or 200<=ty<300 or 700<=ty<800 or EIGEN else None
W=pickle.load(open(f'{D}/uit_objecten.pkl','rb'))['W'] if not EIGEN and os.path.exists(f'{D}/uit_objecten.pkl') else None
lengte=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
def ver(m,oud,dn): return float(dn[0]+m-oud[0] if m<oud[0] else dn[-1]+m-oud[-1] if m>oud[-1] else np.interp(m,oud,dn))   # een halte voorbij de rand houdt zijn echte afstand, anders klopt het tempo niet
# --- bussen: elke routevorm over de rijbaan van het spel. NIEUW: vorm -> (punten, meters, oude meters bij elk punt)
NIEUW,DEKKING={},{}
def busvorm(sh):
    if sh not in NIEUW:
        p,ds=S[sh]; s=lengte(p); q,m,_=NETW.leg(p); m=np.interp(m,s,ds); b=shapely.contains_xy(OPNET,q[:,0],q[:,1]); d=shapely.distance(shapely.points(q[b]),NETW.L_alle) if b.any() else np.zeros(0)
        NIEUW[sh]=(q,lengte(q),m); DEKKING[sh]=(float((d<.6).mean()) if len(d) else 1.,int(b.sum()))
    return NIEUW[sh]
if W:
    from bronnen.ov_wegen import Net
    NETW=Net(W['edges']); NETW.L_alle=shapely.union_all(NETW.L[::2]) if NETW.L else shapely.Point(1e7,1e7); OPNET=shapely.box(X0+20,Y0+20,X1-20,Y1-20); shapely.prepare(NETW.L_alle); shapely.prepare(OPNET)
# --- treinen: het spoor kiezen dat bij richting, perron en vorm past; binnen de kaart volgt de rit dat spoor
SPOREN=[dict(t,q=np.array(t['r']).reshape(-1,3)[:,:2]) for t in (W or {}).get('treinen',[])]
for t in SPOREN: t['s']=lengte(t['q']); t['l']=shapely.LineString(t['q'])
def treinvorm(sh,so,halten):
    """(punten, meters, oude meters, spoor, waar het spoor begint) of None als er geen spoor bij past"""
    k=(sh,tuple(h[0] for h in halten))
    if k in NIEUW: return NIEUW[k]
    p,ds=S[sh]; l=shapely.LineString(p); best=None
    for i,t in enumerate(SPOREN):
        if t['soort']!=so: continue
        a,b=(l.project(shapely.Point(t['q'][j])) for j in(0,-1))
        if b-a<.5*t['s'][-1]: continue   # andere kant op
        d=float(np.minimum(shapely.distance(l,shapely.points(t['q'][::8])),200).mean()); hp=[h for h in halten if h[3]]; mis=sum(min((abs(t['l'].distance(shapely.Point(h[1:3]))) for _ in[0]),default=0)>12 for h in hp)
        sp=sum(bool(t['spoor']) and h[4] not in t['spoor'] for h in hp if h[4]); ov=sum(not any(x[0]==h[0] for x in t['p']) for h in hp)
        w=d+30*mis+25*sp+15*ov
        if d<150 and (best is None or w<best[0]): best=(w,i,a,b)
    if best is None: NIEUW[k]=None; return None
    _,i,a,b=best; t=SPOREN[i]; s=lengte(p); v,n=p[s<a-1],p[s>b+1]; sv,sn=s[s<a-1],s[s>b+1]; q=np.concatenate([v,t['q'],n]); m=np.concatenate([sv,a+(b-a)*t['s']/t['s'][-1],sn]); z=lengte(q)
    NIEUW[k]=(q,z,np.interp(m,s,ds),i,float(z[len(v)])); return NIEUW[k]
# --- samenvoegen: lijn > patroon (route + haltes) > tijdprofiel > rit
lijn,hal,pat,prof,rit={}, {}, {}, {}, {}
def nr(D,k): return D.setdefault(k,len(D))
over=collections.Counter()
for q,v in R.items():
    ro,sv,rt,hd,sh=T[q]; v.sort(); p,ds=S[sh]; ag,sn,ln,ty,kl,tk=L[ro]; so=soort(ty); d0,d1=ds[0],ds[-1]; i=[j for j,w in enumerate(v) if d0<=w[4]<=d1]
    if so is None or not v: over['veer of anders']+=1; continue
    i0,i1=(max(0,i[0]-1),min(len(v),i[-1]+2)) if i else (max(0,max([j for j,w in enumerate(v) if w[4]<d0],default=0)),min(len(v),min([j for j,w in enumerate(v) if w[4]>d1],default=len(v)-1)+1)); w=v[i0:i1]
    if so in('trein','metro'):   # alleen het stuk rond de kaart: van de laatste halte ervoor tot de eerste erna
        j=[a for a,x in enumerate(w) if x[1] in H and SPEEL.contains(shapely.Point(*np.subtract(WGS.transform(H[x[1]][2],H[x[1]][1]),(CX,CY))))]
        if not j:
            l=shapely.LineString(p); e=l.intersection(SPEEL)
            if e.is_empty: continue
            o_=np.interp(l.project(e.centroid),lengte(p),ds); j=[max([a for a,x in enumerate(w) if x[4]<=o_],default=0)]; w=w[j[0]:j[0]+2]
        else: w=w[max(0,j[0]-1):j[-1]+2]
    if len(w)<2 or not DG.get(sv): continue
    st=[]; hp=[]
    for _,h,_,_,s in w:
        n,la,lo,pl=H[h][:4]; x,y=WGS.transform(lo,la); x-=CX; y-=CY; op=RUIM.contains(shapely.Point(x,y)); n=n.split(', ',1)[-1] if n.startswith(_STAD_PREF) else n; hp.append((n,x,y,op and SPEEL.contains(shapely.Point(x,y)),pl)); st.append([nr(hal,(n,round(x,1),round(y,1),pl,h)) if op else -1,s])
    extra=()
    if W and so in('trein','metro'):
        z=treinvorm(sh,so,hp)
        if z is None: over['trein zonder spoor']+=1; continue
        p,dn,oud,i_,s0=z; t=SPOREN[i_]; extra=(i_,round(s0))
        for a,(n,x,y,op,pl) in zip(st,hp):   # midden op het perron
            pp=min(((abs((c[1]+c[2])/2-t['l'].project(shapely.Point(x,y))),(c[1]+c[2])/2) for c in t['p'] if c[0]==n),default=None) if op else None
            a[1]=s0+pp[1] if pp else s0+t['l'].project(shapely.Point(x,y)) if op and t['l'].distance(shapely.Point(x,y))<60 else ver(a[1],oud,dn)
            if op and not pp and t['l'].distance(shapely.Point(x,y))>=60: a[0]=-1
        ds=dn
    elif W and so=='bus':
        p,dn,oud=busvorm(sh)
        for a,(n,x,y,op,pl) in zip(st,hp):
            b=ver(a[1],oud,dn)
            if op:   # de halte zelf telt, niet de afgeronde meters uit de dienstregeling
                j=np.nonzero(np.abs(dn-b)<60)[0]; g=shapely.LineString(p[max(0,j[0]-1):j[-1]+2]) if len(j) and j[-1]+2-max(0,j[0]-1)>1 else None
                if g is not None and g.distance(shapely.Point(x,y))<25: b=float(dn[max(0,j[0]-1)]+g.project(shapely.Point(x,y)))
            a[1]=b
        ds=dn
    st=[(a,round(b)) for a,b in st]
    if W: st=[(a,max(b,st[0][1]+i)) for i,(a,b) in enumerate(st)]; st=[(a,int(m)) for (a,_),m in zip(st,np.maximum.accumulate([b for _,b in st]))]
    li=nr(lijn,(':'.join(rt.split(':')[:2]),sn if so!='trein' or EIGEN else 'S' if sn.startswith('S') and len(sn)<4 or sn=='Sprinter' else 'IC',so,AG.get(ag,ag),kl,tk)); g=np.round(np.c_[p,ds[:,None]]*[10,10,1]).astype(int); q0,q1=np.diff(g[:-1,:2],axis=0),np.diff(g[1:,:2],axis=0); g=g[np.r_[True,(np.abs(q0[:,0]*q1[:,1]-q0[:,1]*q1[:,0])>3)|(np.diff(g[:-1,2])>60),True]]
    pa=nr(pat,(li,hd,tuple(st),tuple(np.diff(g,axis=0,prepend=np.zeros((1,3),int)).ravel().tolist()),extra)); t0=w[0][3]; pr=nr(prof,tuple(z for r in w for z in(r[2]-t0,r[3]-t0))); rit.setdefault((pa,pr,t0,int(rt.split(':')[-1])),set()).update(DG[sv])
dagen=sorted(set().union(*rit.values())) if rit else []; di={d:i for i,d in enumerate(dagen)}
if EIGEN: dagen=sorted(set().union(*(DG.get(t[1],()) for t in T.values()))); di={d:i for i,d in enumerate(dagen)}
print('ritten',len(T),'dagen',*(dagen[:1]+dagen[-1:]),len(dagen))
mask={}; RT=[[*k,nr(mask,sum(1<<di[d] for d in v))] for k,v in sorted(rit.items(),key=lambda q:(q[0][0],q[0][2]))]
o=dict(bron='OVapi / Stichting OpenGeo',dagen=dagen,lijnen=[list(k) for k in lijn],haltes=[list(k) for k in hal],patronen=[[li,hd,[z for s in st for z in s],list(g),*([list(x)] if x else [])] for li,hd,st,g,x in pat],tijden=[list(k) for k in prof],diensten=['%x'%k for k in mask],ritten=[z for r in RT for z in r])
if not rit:
    if os.path.exists(OUT+'/ov.json'): os.remove(OUT+'/ov.json')
    print('geen lijnen in dit gebied'); sys.exit()
# de live-functie in api/ is er een voor de hele site en filtert op de standaardstad; van een andere stad komt de lijst bij de brongegevens
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','api','_lijnen.mjs') if STAD=='nieuwegein' else f'{D}/_lijnen.mjs','w').write('// Gemaakt door tools/ov.py: de lijnen en haltes (GTFS) waar de live-functie op filtert.\nexport const LIJNEN = '+json.dumps(sorted({k[0] for k in lijn}))+';\nexport const HALTES = '+json.dumps([k[4] for k in hal])+';\n')
s=json.dumps(o,separators=(',',':'),ensure_ascii=False); open(OUT+'/ov.json','w').write(s)
import gzip; print('lijnen',len(lijn),'haltes',len(hal),'patronen',len(pat),'profielen',len(prof),'ritten',len(RT),'diensten',len(mask),'KB',len(s)//1024,'gz',len(gzip.compress(s.encode()))//1024,dict(over) or '')
if W:   # verslag: hoeveel van elke lijn ligt op de rijbaan of het spoor, en hoe ver liggen de haltes van de route
    n=collections.Counter(k[2] for k in lijn); print('per soort',dict(n))
    B=collections.defaultdict(list)
    for (li,hd,st,g,x) in pat:
        so,num=list(lijn)[li][2],list(lijn)[li][1]; c=np.cumsum(np.array(g).reshape(-1,3),0)/[10,10,1]; l=shapely.LineString(c[:,:2]); f=[]
        for h,m in st:
            if h>=0:
                q=list(hal)[h]; a=np.array([np.interp(m,c[:,2],c[:,0]),np.interp(m,c[:,2],c[:,1])]); b=np.array([np.interp(m+4,c[:,2],c[:,0]),np.interp(m+4,c[:,2],c[:,1])]); u=b-a; w_=np.array(q[1:3])-a
                if X0<q[1]<X1 and Y0<q[2]<Y1: f.append((float(np.hypot(*w_)),float(u[1]*w_[0]-u[0]*w_[1])>0))
        B[(so,num)]+=f
    for k,f in sorted(B.items()): print('  ',*k,'haltes op de kaart',len(f),'mediaan',round(float(np.median([a for a,_ in f])),1) if f else '-','m van de route, verder dan 12 m',sum(a>12 for a,_ in f),', rechts',sum(b for _,b in f))
    if DEKKING: a=np.array(list(DEKKING.values())); print('busroutes',len(a),'op de rijbaan',round(100*float((a[:,0]*a[:,1]).sum()/max(1,a[:,1].sum())),1),'%, minder dan 95%:',int((a[:,0]<.95).sum()))
