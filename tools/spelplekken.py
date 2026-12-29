"""Vult stad.json aan met speelplekken voor een nieuwe stad: circuits voor race en kart, vliegringen, sterren, ziekenhuis, verdachten.
Wat je zelf invult of verandert blijft staan. Wat dit script eerder invulde maakt het opnieuw als de stad veranderde; het onthoudt dat in spelplekken.json bij de brongegevens.
Gebruik: STAD=<id> python3 tools/spelplekken.py   (na tegels.py, want het leest net.bin en world.json). Met --toon alleen laten zien.
Met --vrij: schuif ingevulde plekken die in een gebouw, water of struik staan naar de dichtstbijzijnde vrije plek (en verder niets)."""
import os,sys,json,gzip,struct,math,heapq,random,pickle
import numpy as np
from stad import J,MAP,V,STAD,DATA as BRON
EIGEN=os.path.join(BRON,'spelplekken.json'); eerder=json.load(open(EIGEN)) if os.path.exists(EIGEN) else {}
J={k:v for k,v in J.items() if k not in eerder or eerder[k]!=v}   # zelf ingevuld en sindsdien niet aangeraakt: mag opnieuw
DATA=os.path.join(MAP,'..','..',J['data']) if J.get('data') else os.path.join(MAP,'data')
r=gzip.decompress(open(os.path.join(DATA,'net.bin'),'rb').read()); n=struct.unpack_from('<I',r)[0]; H=json.loads(r[4:4+n])['s']; B=4+n
W=json.load(open(os.path.join(DATA,'world.json')))
def vlak(o,n,kol,maat):
    """kolommen na elkaar, elk eerst alle lage bytes en dan de hogere, als verschil met de vorige waarde (zie tegel.js)"""
    uit=np.zeros((n,kol),np.int64)
    for c in range(kol):
        z=np.zeros(n,np.int64)
        for b in range(maat): z|=np.frombuffer(r,np.uint8,n,o).astype(np.int64)<<8*b; o+=n
        uit[:,c]=np.cumsum(z if maat==1 else (z>>1)^-(z&1))
        if maat<3: uit[:,c]&=(1<<8*maat)-1
    return uit,o
o,_,N=H['weg']; A,o=vlak(B+o,N,4,2); K,_=vlak(o,N,2,1); o,_,M=H['punt']; P,_=vlak(B+o,M,2,3); P=P*.01*[1,-1]
rand=lambda x,z:min(x-V['x'],V['x']+V['w']-x,z-V['z'],V['z']+V['h']-z)
buur,plek,i0,voet={},{},0,[]   # knoop -> [(knoop, lengte, punten)] voor autowegen
for i in range(N):
    a,b,naam,k=map(int,A[i]); p=P[i0:i0+k]; i0+=k
    if K[i,0] in(5,8,9): voet+=[[*q] for q in p]
    if K[i,0]>4 or k<2: continue
    L=float(np.hypot(*np.diff(p,axis=0).T).sum()); plek[a],plek[b]=p[0],p[-1]
    buur.setdefault(a,[]).append((b,L,p,K[i,0])); buur.setdefault(b,[]).append((a,L,p[::-1],K[i,0]))
groep,best=set(),set()   # het grootste stuk wegennet dat aan elkaar zit
for s in buur:
    if s in groep: continue
    deel,st={s},[s]
    while st:
        for q in buur[st.pop()]:
            if q[0] not in deel: deel.add(q[0]); st.append(q[0])
    groep|=deel; best=max(best,deel,key=len)
if len(best)<8: sys.exit('GESTOPT: er liggen te weinig autowegen in dit gebied om speelplekken te kiezen. Neem een groter gebied (--km) of een ander midden.')
kn=next(l for m in(250,150,80,0,-1e9) if len(l:=[k for k in best if rand(*plek[k])>m])>=min(30,len(best)))   # niet tegen de rand, tenzij de stad daar te klein voor is
XY=np.array([plek[k] for k in kn]); sx,sz=J.get('startWeg') or J.get('start') or (0,0)   # het midden dat bij het maken gekozen is
def bij(x,z): return kn[int(np.argmin(np.hypot(XY[:,0]-x,XY[:,1]-z)))]
def route(a,b,dicht=(),soort=1):
    """kortste weg van a naar b; wegen die al gebruikt zijn tellen zwaar, zodat een rondje niet op zichzelf terugkomt. Een race (soort 0) mijdt woonstraten"""
    D={a:0};van={};Q=[(0,a)]
    while Q:
        d,q=heapq.heappop(Q)
        if q==b: break
        if d>D[q]: continue
        for m,L,p,k in buur[q]:
            e=d+L*(1+.12*k+(2 if k>3 and not soort else 0)+nauw(q,m,p))*(6 if frozenset((q,m)) in dicht else 1)
            if e<D.get(m,1e18): D[m]=e; van[m]=(q,p); heapq.heappush(Q,(e,m))
    if b not in van and a!=b: return None
    uit=[]; q=b
    while q!=a: v,p=van[q]; uit.append((v,q,p,next(k for m,_,o,k in buur[v] if m==q and o is p))); q=v
    return uit[::-1]
def ruimte():
    """meters tot het eerste obstakel per halve meter: voor de race de rand van het wegdek, voor de kart een gevel, hek, boom, paal of water (die baan ligt over stoep en gras heen)"""
    from scipy import ndimage as ndi
    R=lambda n:np.load(os.path.join(BRON,n)); c=R('r_cls.npy'); dicht=(R('r_bld.npy')>0)|(c==17)|(c==18); ny,nx=c.shape
    O=pickle.load(open(os.path.join(BRON,'uit_objecten.pkl'),'rb')); p=[O['UIT']['bomen']['p'][:,:2]/20.]+[np.array([q[:2] for q in l],float) for n,l in O['W']['items'].items() if l and n not in('put','kolk')]
    B_=os.path.join(DATA,'borden.json'); p+=[np.array([[b[0],-b[1]] for b in json.load(open(B_))['borden']],float).reshape(-1,2)] if os.path.exists(B_) else []
    for a in R('fences.npy'): t=np.linspace(0,1,max(2,int(math.hypot(a[2]-a[0],a[3]-a[1])/.4)))[:,None]; p.append(a[:2]+(a[2:4]-a[:2])*t)
    p=np.concatenate(p); i,j=((p[:,0]-V['x'])*2).astype(int),((-V['z']-p[:,1])*2).astype(int); k=(i>=0)&(i<nx)&(j>=0)&(j<ny); los=np.zeros(c.shape,bool); los[j[k],i[k]]=True
    return [ndi.distance_transform_edt(~q)/2 for q in(dicht|~np.isin(c,[1,2,7,15,19]),dicht|los)]
try: RUIM=ruimte()
except FileNotFoundError: RUIM=None   # zonder tussenbestanden van de pijplijn: niet meten, zoals voorheen
def midden(p,soort,stap=3,ver=2.5):
    """de lijn door het midden van de vrije ruimte: om de paar meter een punt, hooguit `ver` opzij geschoven, met de halve breedte die er past"""
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; k=np.r_[True,np.diff(s)>1e-6]; s,p=s[k],p[k]; t=np.arange(0,s[-1]-stap/2,stap); q=np.c_[np.interp(t,s,p[:,0]),np.interp(t,s,p[:,1])]
    if RUIM is None: return q,np.full(len(q),6.)
    E=RUIM[soort]; d=np.roll(q,-1,0)-np.roll(q,1,0); d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]; n=np.c_[-d[:,1],d[:,0]]; o=np.arange(-ver,ver+.1,.5)
    meet=lambda a:E[np.clip(((a[...,1]-V['z'])*2).astype(int),0,E.shape[0]-1),np.clip(((a[...,0]-V['x'])*2).astype(int),0,E.shape[1]-1)]
    b=meet(q[:,None]+n[:,None]*o[None,:,None])-.08*np.abs(o); u=o[b.argmax(1)]
    for _ in range(6): u=(np.roll(u,1)+2*u+np.roll(u,-1))/4
    q=q+n*u[:,None]; return q,meet(q)
def vrijzetten(J,toon):
    """--vrij: schuift spelplekken die in een gebouw, water of struik staan naar de dichtstbijzijnde vrije plek van de goede soort. Vraagt de tussenbestanden van de pijplijn."""
    if RUIM is None: sys.exit('GESTOPT: r_cls.npy en uit_objecten.pkl ontbreken bij de brongegevens (NG_DATA). Draai eerst maak_stad.py.')
    c=np.load(os.path.join(BRON,'r_cls.npy')); b=np.load(os.path.join(BRON,'r_bld.npy')); E=RUIM[1]; STOEP,WEG,OPEN=(5,14,15),(1,2,7,14,15),(1,2,3,5,7,10,14,15,16)
    def zet(naam,q,i,soort,ruim):
        x,z=q[i],q[i+1]; r,k=int((z-V['z'])*2),int((x-V['x'])*2); R=160; r0,k0=max(0,r-R),max(0,k-R); C=c[r0:r+R,k0:k+R]
        if not C.size: return print(naam,x,z,'ligt buiten het venster')
        if C[r-r0,k-k0] in soort and not b[r,k] and E[r,k]>=min(ruim,.6): return
        m=np.isin(C,soort)&(b[r0:r+R,k0:k+R]==0)&(E[r0:r+R,k0:k+R]>=ruim); Y,X=np.nonzero(m)
        if not len(Y): return print(naam,x,z,'geen vrije plek binnen 80 m: kies zelf')
        d=np.hypot(Y-(r-r0),X-(k-k0)); n=d.argmin(); q[i],q[i+1]=round(float((X[n]+k0)/2+V['x']),1),round(float((Y[n]+r0)/2+V['z']),1); print(naam,(x,z),'->',(q[i],q[i+1]),f'{d[n]/2:.0f} m')
    for k,so,ru in(('brandkranen',STOEP,.8),('sterren',OPEN,1.5),('vaten',OPEN,1.5),('derbyvaten',OPEN,1.5),('stallingen',STOEP,2.5)):
        for q in J.get(k) or []: zet(k,q,0,so,ru)
    for q in J.get('depots') or []: zet('depot '+q[0],q,1,WEG,2)
    for m in J.get('missies') or []:
        for k in('pickup','deliver'):
            if isinstance(m.get(k),list): zet(m['id']+' '+k,m[k],0,WEG,2)
    if not toon: from maak_stad import schrijf_stad; f=os.path.join(MAP,'stad.json'); schrijf_stad(f,J)
    sys.exit()
def rondje(cx,cz,straal,hoeken=5,draai=0,soort=1):
    K_=[bij(cx+math.cos(draai+i*2*math.pi/hoeken)*straal,cz+math.sin(draai+i*2*math.pi/hoeken)*straal) for i in range(hoeken)]
    if len(set(K_))<hoeken: return None
    gebruikt=set(); punten=[]; dubbel=woon=0
    for a,b in zip(K_,K_[1:]+K_[:1]):
        R=route(a,b,gebruikt,soort)
        if not R: return None
        for v,q,p,k in R: woon+=k>3 and float(np.hypot(*np.diff(p,axis=0).T).sum()); dubbel+=frozenset((v,q)) in gebruikt; gebruikt.add(frozenset((v,q))); punten+=list(map(tuple,p))
    p=np.array(punten); return dict(wp=[[round(float(v)) for v in plek[k]] for k in K_+K_[:1]],p=p,L=float(np.hypot(*np.diff(p,axis=0).T).sum()),dubbel=dubbel,woon=woon)
KRAP=(2.1,3.1); SMAL={}   # halve breedte die een race en een kart minstens nodig hebben
def nauw(a,b,p):
    """toeslag voor een weg waar een race niet door past"""
    k=frozenset((a,b))
    if k not in SMAL: SMAL[k]=0 if RUIM is None or len(p)<2 or math.dist(p[0],p[-1])<4 else 3*float((midden(np.asarray(p,float),0)[1]<KRAP[0]).mean())
    return SMAL[k]
def krap(q,soort):
    """aantal meters dat te smal is, en hoe breed het gemiddeld is"""
    _,b=midden(q['p'],soort); q['krap'],q['breed']=int((b<KRAP[soort]).sum()*3),float(np.minimum(b,6).mean()); return q
def beste(cx,cz,straal,hoeken=5,soort=0):
    """het rondje met de minste stukken heen en weer, waar je ook echt door past"""
    L=[q for q in(rondje(cx+a*straal*.35,cz+b*straal*.35,straal*f,hoeken,t*.2,soort) for t in range(6) for f in(.8,1,1.2) for a,b in((0,0),(1,0),(-1,0),(0,1),(0,-1))) if q]
    return min((krap(q,soort) for q in L),key=lambda q:(q['dubbel']>2,q['krap']+25*q['dubbel']+abs(q['L']-straal*8)*.05-20*q['breed']+(0 if soort else .5*q['woon'])),default=None)
def ruim(q,straal=9):
    """rondt de bochten af waar een computerkart bijna stilvalt (krapper dan `straal` meter)"""
    for _ in range(80):
        a,c=np.roll(q,2,0),np.roll(q,-2,0); A,B,C=(np.hypot(*(u-v).T) for u,v in((a,q),(q,c),(c,a))); r=A*B*C/(2*np.abs((q-a)[:,0]*(c-a)[:,1]-(c-a)[:,0]*(q-a)[:,1])+1e-6)
        k=r<straal
        if not k.any(): break
        k=k|np.roll(k,1)|np.roll(k,-1)|np.roll(k,2)|np.roll(k,-2); q=np.where(k[:,None],(np.roll(q,1,0)+2*q+np.roll(q,-1,0))/4,q)
    return q
def baan(p,stap=8):
    """hartlijn voor de kartbaan: om de 8 m een punt met de halve breedte die er past, bochten afgerond; decimeters"""
    q,_=midden(p,1,2); q=q[::stap//2]
    for _ in range(3): q=(np.roll(q,1,0)+2*q+np.roll(q,-1,0))/4
    q=ruim(q); g=np.r_[q,q[:1]]; _,b=midden(g,1,2,0); m=[round(i*len(b)/len(q)) for i in range(len(q))]; w=np.array([b[max(0,i-5):i+6].min() for i in m]); w=np.clip(w-.5,3,6); w=np.minimum(w,(np.roll(w,1)+w+np.roll(w,-1))/3+.3)
    return ' '.join(f'{round(x*10)},{round(z*10)},{round(v*10)}' for (x,z),v in zip(q,w))
if '--vrij' in sys.argv: vrijzetten(json.load(open(os.path.join(MAP,'stad.json'))),'--toon' in sys.argv)
random.seed(STAD); naam=lambda x,z:min(W['addr'],key=lambda a:math.hypot(a[2]-x,-a[3]-z))[0] if W.get('addr') else J['naam']
rx,rz=max(V['w']/2-600,V['w']*.3),max(V['h']/2-600,V['h']*.3); klein=min(1,min(V['w'],V['h'])/2000); mx,mz=V['x']+V['w']/2,V['z']+V['h']/2; nieuw={}
if 'startWeg' not in J:   # met de auto begin je op een doorgaande weg als die er is: in een steeg loopt een ambulance of brandweerwagen meteen vast
    ruim_=[k for k in kn if any(q[3]<=3 for q in buur[k]) and math.hypot(plek[k][0]-sx,plek[k][1]-sz)<500]; b_=min(ruim_,key=lambda k:math.hypot(plek[k][0]-sx,plek[k][1]-sz)) if ruim_ else bij(sx,sz); nieuw['startWeg']=[round(float(v)) for v in plek[b_]]
if 'start' not in J and voet: q=np.array(voet); q=q[np.argmin(np.hypot(*(q-[sx,sz]).T))]; nieuw['start']=[round(float(v),1) for v in q]   # te voet begin je op een stoep of plein, niet midden op de rijbaan
D=[('centrum','Rondje '+J['naam'],0,0,300,2)]+[(f'ronde{i}','',math.cos(i*2.1)*rx*.45,math.sin(i*2.1)*rz*.45,420,1) for i in(1,2,3)]
if not J.get('races'):
    nieuw['races']=[]
    kop=set()
    for id_,nm,x,z,s,rn in D:
        q=beste(sx+x if not x else mx+x,sz+z if not z else mz+z,s*max(.6,klein))
        if q: n_=nm or next((n for p in q['wp'] if (n:='Ronde '+naam(*p)) not in kop),'Ronde '+id_[-1]); kop.add(n_); nieuw['races'].append(dict(id=id_,naam=n_,rondes=rn,prijs=[60,35,20,10],wp=q['wp']))
if not J.get('kartbanen'):
    nieuw['kartbanen']=[]
    for i,(x,z) in enumerate([(sx,sz),(mx+rx*.4,mz+rz*.3),(mx-rx*.3,mz-rz*.4)]):
        q=beste(x,z,130,4,1)
        if q: nieuw['kartbanen'].append(dict(id=f'baan{i}',naam='Baan '+naam(*q['wp'][0]),tekst=f"Over gewone straten, {round(q['L']/10)*10} meter per ronde",ronden=3,uur=[13.5,19.5,10][i],weer='helder',sz='zomer',p=baan(q['p'])))
if not J.get('ringen'): nieuw['ringen']=[[round(mx+math.cos(a)*rx*.6),62+i%3*6,round(mz+math.sin(a)*rz*.6)] for i,a in enumerate(np.arange(12)*math.tau/12)]
if not J.get('vliegstart') and 'ringen' in nieuw: x,y,z=nieuw['ringen'][0]; nieuw['vliegstart']=[x,84,min(z+400,round(V['z']+V['h']*.85))]
if not J.get('sterren'):
    L=[]
    for k in random.sample(kn,len(kn)):   # verspreid, en dichtbij beginnen
        x,z=plek[k]
        if all(math.hypot(x-a,z-b)>220*klein for a,b in L) and math.hypot(x-sx,z-sz)<300+len(L)*220: L.append([round(float(x)),round(float(z))])
        if len(L)==10: break
    nieuw['sterren']=L
if not J.get('ziekenhuis'): x,z=plek[bij(sx+450*klein,sz+300*klein)]; nieuw['ziekenhuis']=dict(x=round(float(x)),z=round(float(z)),naam='het ziekenhuis',adres=naam(x,z))
if not J.get('boeven'): nieuw['boeven']=[dict(title=t,suspect=s,car=c,col=k) for t,s,c,k in [('Overval op een juwelier','Rico V.','mustang',[.78,.04,.03]),('Autodiefstal','Karel B.','tt',[.92,.56,.02]),('Doorgereden na een aanrijding','Dirk de W.','merc',[.05,.12,.4])]]
if not J.get('depots'): x,z=plek[bij(sx,sz)]; nieuw['depots']=[['Centrum',round(float(x)),round(float(z))]]
dp=os.path.join(DATA,'drukte.png')
if 'dichtheid' not in J and os.path.exists(dp):   # hoe druk het op straat is: inwoners per vierkante kilometer (CBS)
    from PIL import Image
    nieuw['dichtheid']=int(round(np.asarray(Image.open(dp).convert('L')).astype(float).sum()*2/(V['w']*V['h']/1e6),-1))
for k,v in nieuw.items(): print(k,len(v) if isinstance(v,(list,dict)) else v,[q.get('naam') for q in v] if v and isinstance(v,list) and isinstance(v[0],dict) else '')
if '--toon' not in sys.argv and nieuw:
    vol=json.load(open(os.path.join(MAP,'stad.json'))); vol.update({k:v for k,v in nieuw.items() if v}); [vol.pop(k) for k in eerder if k in vol and k not in J and not nieuw.get(k)]
    with open(os.path.join(MAP,'stad.json'),'w') as f: f.write('{\n'+',\n'.join(f'  {json.dumps(k)}: {json.dumps(v,ensure_ascii=False)}' for k,v in vol.items())+'\n}\n')
    json.dump({k:v for k,v in nieuw.items() if v},open(EIGEN,'w'),ensure_ascii=False); print('aangevuld: stad.json')
