"""Vult stad.json aan met speelplekken voor een nieuwe stad: circuits voor race en kart, vliegringen, sterren, ziekenhuis, verdachten.
Wat je zelf invult of verandert blijft staan. Wat dit script eerder invulde maakt het opnieuw als de stad veranderde; het onthoudt dat in spelplekken.json bij de brongegevens.
Gebruik: STAD=<id> python3 tools/spelplekken.py   (na tegels.py, want het leest net.bin en world.json). Met --toon alleen laten zien."""
import os,sys,json,gzip,struct,math,heapq,random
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
def route(a,b,dicht=()):
    """kortste weg van a naar b; wegen die al gebruikt zijn tellen zwaar, zodat een rondje niet op zichzelf terugkomt"""
    D={a:0};van={};Q=[(0,a)]
    while Q:
        d,q=heapq.heappop(Q)
        if q==b: break
        if d>D[q]: continue
        for m,L,p,k in buur[q]:
            e=d+L*(1+.12*k)*(6 if frozenset((q,m)) in dicht else 1)
            if e<D.get(m,1e18): D[m]=e; van[m]=(q,p); heapq.heappush(Q,(e,m))
    if b not in van and a!=b: return None
    uit=[]; q=b
    while q!=a: v,p=van[q]; uit.append((v,q,p)); q=v
    return uit[::-1]
def rondje(cx,cz,straal,hoeken=5,draai=0):
    K_=[bij(cx+math.cos(draai+i*2*math.pi/hoeken)*straal,cz+math.sin(draai+i*2*math.pi/hoeken)*straal) for i in range(hoeken)]
    if len(set(K_))<hoeken: return None
    gebruikt=set(); punten=[]; dubbel=0
    for a,b in zip(K_,K_[1:]+K_[:1]):
        R=route(a,b,gebruikt)
        if not R: return None
        for v,q,p in R: dubbel+=frozenset((v,q)) in gebruikt; gebruikt.add(frozenset((v,q))); punten+=list(map(tuple,p))
    p=np.array(punten); return dict(wp=[[round(float(v)) for v in plek[k]] for k in K_+K_[:1]],p=p,L=float(np.hypot(*np.diff(p,axis=0).T).sum()),dubbel=dubbel)
def beste(cx,cz,straal,hoeken=5):
    """het rondje met de minste stukken heen en weer"""
    L=[q for q in(rondje(cx,cz,straal*f,hoeken,t*.2) for t in range(6) for f in(.8,1,1.2)) if q]; return min(L,key=lambda q:(q['dubbel'],abs(q['L']-straal*8)),default=None)
def baan(p,stap=8):
    """hartlijn voor de kartbaan: om de 8 m een punt, bochten afgerond; decimeters"""
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; k=np.r_[True,np.diff(s)>1e-6]; s,p=s[k],p[k]; t=np.arange(0,s[-1]-stap/2,stap); q=np.c_[np.interp(t,s,p[:,0]),np.interp(t,s,p[:,1])]
    for _ in range(4): q=(np.roll(q,1,0)+2*q+np.roll(q,-1,0))/4
    return ' '.join(f'{round(x*10)},{round(z*10)},60' for x,z in q)
random.seed(STAD); naam=lambda x,z:min(W['addr'],key=lambda a:math.hypot(a[2]-x,-a[3]-z))[0] if W.get('addr') else J['naam']
rx,rz=max(V['w']/2-600,V['w']*.3),max(V['h']/2-600,V['h']*.3); klein=min(1,min(V['w'],V['h'])/2000); mx,mz=V['x']+V['w']/2,V['z']+V['h']/2; nieuw={}
if 'startWeg' not in J: nieuw['startWeg']=[round(float(v)) for v in plek[bij(sx,sz)]]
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
        q=beste(x,z,130,4)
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
