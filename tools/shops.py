"""Stap 6: winkels, horeca en diensten buiten een apart ingevuld winkelcentrum. Eerst de nagelopen lijst (winkels/<winkellijst> uit pijplijn.json, als die er is) op het echte adres, daarna wat er verder nog in winkelpanden zit (Overture Maps places). Elke zaak krijgt een stuk gevel en de ruimte erachter."""
from common import *
from stad import J as STAD_J
from rasters import laad
import pyarrow.parquet as pq,re,pickle,collections
WK=os.path.join(os.path.dirname(os.path.abspath(__file__)),'winkels'); MERK={l.split('|')[0]:l.rstrip('\n').split('|') for l in open(f'{WK}/merken.txt') if l[0]!='#'}
A={}
for x,p in zip(r:=pq.read_table(f'{D}/address.parquet',columns=['street','number','geometry']).to_pylist(),to_local(shapely.from_wkb([x['geometry'] for x in r]))): A.setdefault(((x['street'] or '').lower(),re.sub(r'\D.*','',str(x['number'] or ''))),p)
KIND={'fashion_and_apparel_store':'kleding','sporting_goods_store':'sport','personal_care_and_beauty_store':'drogist','pharmacy_and_drug_store':'zorg','food_and_beverage_store':'super','restaurant':'eten','casual_eatery':'eten','fast_food_restaurant':'snack','food_service':'eten','food_and_drink':'eten','coffee_shop':'cafe','cafe':'cafe','bar':'kroeg','alcoholic_beverage_venue':'kroeg','non_alcoholic_beverage_venue':'cafe','bakery':'bakker','flower_shop':'bloemen','florist':'bloemen','pet_store':'dieren','hair_salon':'kapper','barber_shop':'kapper','beauty_salon':'schoonheid','nail_salon':'nagels','spa':'schoonheid','gym':'gym','fitness_studio':'gym','sport_or_fitness_facility':'gym','electronics_store':'elektro','home_goods_store':'wonen','furniture_store':'wonen','book_store':'boeken','bank':'bank','supermarket':'super','grocery_store':'super','bicycle_store':'fietsen','bike_shop':'fietsen','eyewear_store':'optiek','optician':'optiek','jewelry_store':'juwelier','toy_store':'speelgoed','auto_dealer':'auto','automotive_dealer':'auto','personal_or_beauty_service':'kapper','wellness_service':'schoonheid','hardware_home_and_garden_store':'wonen','flowers_and_gifts_store':'bloemen','books_music_and_video_store':'boeken','toys_and_games_store':'speelgoed','specialty_store':'cadeau','department_store':'warenhuis','bank_or_credit_union':'bank','vision_or_eye_care_clinic':'optiek','animal_and_pet_store':'dieren','laundry_service':'naai','library':'bieb'}
OPN=[('albert heijn|^ah\\b','ah'),('jumbo','jumbo'),('lidl','lidl'),('aldi','aldi'),(r'\bplus\b','plus'),('kruidvat','kruidvat'),('bruna','bruna'),('primera','primera'),('boon.s','boons'),('new york pizza','newyorkpizza'),('mcdonald','mcdonalds'),('burger king','burgerking'),('kwalitaria','kwalitaria'),('brainwash','brainwash'),('eye ?wish','eyewish'),('basic.?fit','basicfit'),('sportcity','sportcity'),('fit for free','fitforfree'),('fietsplus','fietsplus'),('peugeot','peugeot'),('livera','livera'),('shoeby','shoeby'),('rituals','rituals'),('etos','etos'),('cigo','cigo'),('da drogist','da'),('pets place','petsplace'),('hema','hema'),('action','action'),('wibra','wibra'),('norah','norah'),('moen gar','-'),('naaz','-'),('rabobank','rabobank'),('van der grijn','vandergrijn')]
WEG=r'parking|q-park|hoofdkantoor|b\.v|\bbv\b|b v$|pinautomaat|geldmaat|laadpaal|stichting|consult|hematolog|aerospace|agencies|hypotheekrente|diet|diët|praktijk|osteo|poli |inburgering|\.nl$|direct|verhuur|advies|accountant|makelaar|belasting|financ|notaris|staffing|installatie|zonwering|afval|gemeente|catering|opleiding|duik|sportpark|sportzaal|sportkantine|bowling'   # kantoren, zorg en zzp'ers
if PIJP.get('winkellijst'): WEG+=r'|triangel|yoga|kunstenaars|alzheimer|pc-herstel|graveer|ateliers|galecop|modeagent|benelux|tower|lease|repair caf|topleistung|utrecht|nieuwegein$|movir|nvm|metaalunie|metea|nordic|geberit|hella|flohr|carsh|vending|biscuit|crossdock|noppes|sutter|epc|also$|^e$|encore|athletic|loods|jbn|picnic|kersten|mastermate|hillary|thuis|catamini|cast$|osw|dibario|jm mode|steps ahead|anwr|topshoe|bana|melik|kcn|holland post|moments|svr trace|unique car|savera|connect real|w\.s\.v|exclusive|sra$|svmnivo|tandenteam|fake vision|lots of energy|marcos|juwell|il sogno|mvb|just do it|pt$|slagerij edwin|curaevitel|dental|ortho|sbaap|james ap|point of view|wederkeer|landgoed|pom |swass|podox|myovitaal|bodyshape|probody|afvallen|infostrada|jobzz|gender|streeck|westfort|dry aged|beefboys|houdijker|cavetown|sanitairkamer|food jazz|biljart'   # nagelopen: deze zaken bestaan niet meer of zitten elders
else: WEG+=r'|sex|erotiek|erotic|coffeeshop|smartshop|headshop|growshop|cannabis|casino|escort|tandarts|huisarts|parenclub|vape|dampstarter|dampwinkel|e-sigaret|gokhal|speelhal'   # niet nagelopen: laat weg wat niet in een spel voor kinderen hoort
WENS=dict(super=12,warenhuis=11,elektro=9,discount=11,bouw=10,auto=11,garage=9,gym=8.5); stam=lambda s:re.sub(r'\W','',s.lower())[:7]
C=[]   # merk, naam, soort, punt, breedte, zeker
for l in open(f"{WK}/{PIJP['winkellijst']}") if PIJP.get('winkellijst') else ():
    if l[0]=='#' or not l.strip(): continue
    m,n,s,ad,w=l.rstrip('\n').split('|'); st,nr=ad.rsplit(' ',1); p=A.get((st,nr))
    if p is None: print('adres onbekend',l.strip()); continue
    if not binnen((p.x,p.y),-20,SPEEL): print('buiten het speelgebied',m,n,ad); continue
    q=MERK.get(m); C.append((m,n or q[1],s or q[2],p,float(w),True,ad))
zeker=[(stam(c[1]),c[3]) for c in C]; vast={c[0] for c in C}
P=[p for p in pq.read_table(f'{D}/place.parquet').to_pylist() if (p.get('confidence') or 0)>.6 and p.get('operating_status')!='permanently_closed']; g=to_local(shapely.from_wkb([p['geometry'] for p in P])); seen=[]
_WV=PIJP.get('winkelcentrumVak')
BI=shapely.box(*_WV) if _WV else None   # winkelcentrum uit pijplijn.json (wordt apart ingevuld)
_STAD_RX=re.escape(STAD_J.get('naam','Nieuwegein'))
for p,q in sorted(zip(P,g),key=lambda a:-(a[0]['confidence'])):
    if not binnen((q.x,q.y),-20,SPEEL) or (BI is not None and BI.contains(q)): continue
    n=re.sub(r'\s+',' ',re.sub('[\U0001F000-\U0001FFFF\u2600-\u27BF\uFE0F\u200D]','',p['names']['primary'])).strip(); low=n.lower(); k=KIND.get(p.get('basic_category'))
    if re.search(WEG,low): continue
    m=next((b for a,b in OPN if re.search(a,low)),'-'); k=MERK[m][2] if m!='-' else k
    if not k: continue
    n=re.sub(r'\s*[-|(,].*$','',n) if len(n)>16 else n; n=re.sub(rf'\s+({_STAD_RX}|city ?plaza|nederland|cityplaza)\b.*$','',n,flags=re.I).strip() or n
    if len(n)>26 or any(stam(n)==a and q.distance(b)<(160 if m=='-' else 350) for a,b in zeker) or (m!='-' and 'merkenVan' in PIJP and q.x>PIJP['merkenVan']): continue   # daar staan de merken in de nagelopen lijst
    if any(stam(n)==a and q.distance(b)<90 for a,b in seen): continue
    seen.append((stam(n),q)); C.append((m,n,k,q,WENS.get(k,6.4),p['confidence'],''))
print('kandidaten',len(C),'waarvan nagelopen',len(zeker))
# --- gevels: doorlopende stukken muur met hun buitenkant
sty,cls,ter,bld=laad('dak','full','terr','bld'); W=np.concatenate(list(pickle.load(open(f'{D}/uit_panden.pkl','rb'))['segs'].values())).astype(float); at=lambda M,p:M[np.clip(((Y1-p[:,1])*2).astype(int),0,NY-1),np.clip(((p[:,0]-X0)*2).astype(int),0,NX-1)]
a,e=W[:,:2],W[:,2:4]; L=np.hypot(*(e-a).T); W=W[(L>.4)&binnen((a+e)/2,10,SPEEL)]; a,e=W[:,:2],W[:,2:4]; L=np.hypot(*(e-a).T); d=(e-a)/L[:,None]; n=np.stack([d[:,1],-d[:,0]],1); m=(a+e)/2; b1,b2=at(bld,m+n*.8)>0,at(bld,m-n*.8)>0; n=np.where((b1&~b2)[:,None],-n,n); ok=b1!=b2; W,n,a,e=W[ok],n[ok],a[ok],e[ok]
g_=collections.defaultdict(list)
for i in range(len(W)): h=round(math.degrees(math.atan2(n[i][1],n[i][0]))/1.5)%240; g_[h,round(float(a[i]@n[i])/.25)].append(i)
GV=[]
for (h,_),ix in g_.items():
    N=n[ix].mean(0); N/=np.hypot(*N); u=np.array([N[1],-N[0]]); r_=sorted((min(a[i]@u,e[i]@u),max(a[i]@u,e[i]@u),W[i][4],W[i][5],float(a[i]@N)) for i in ix); c=list(r_[0])
    for q in r_[1:]:
        if q[0]-c[1]<.12 and abs(q[4]-c[4])<.12: c=[c[0],max(c[1],q[1]),max(c[2],q[2]),min(c[3],q[3]),c[4]]
        else: GV.append((*c,*N,*u)); c=list(q)
    GV.append((*c,*N,*u))
GV=np.array(GV).reshape(-1,9); GV=GV[GV[:,1]-GV[:,0]>2.8]; LN=[shapely.LineString([v[7:9]*v[0]+v[5:7]*v[4],v[7:9]*v[1]+v[5:7]*v[4]]) for v in GV]; TR=shapely.STRtree(LN); WT=shapely.STRtree(WL:=[shapely.LineString([w[:2],w[2:4]]) for w in W]); print('gevelvlakken',len(GV))
PD=shapely.STRtree(pp:=[p for p in pickle.load(open(f'{D}/vec.pkl','rb'))['pand']]); bezet=[]; vol=[]; R_=[]
def pui(p,w,zk):
    best=None
    for i in TR.query(p.buffer(62 if zk is True else 24),predicate='intersects'):
        s0,s1,lo,hi,of,nx,ny,ux,uy=GV[i]; N,u=np.array([nx,ny]),np.array([ux,uy]); s=float(np.array([p.x,p.y])@u); W_=min(w,s1-s0-.3)
        if W_<min(w,4.4)-.01 and W_<w*.7: continue
        for sc in sorted({np.clip(s+k,s0+.15+W_/2,s1-.15-W_/2) for k in np.arange(-24,24.1,1.5)},key=lambda q:abs(q-s)):
            c=u*sc+N*of; t=np.array([c+u*W_*o+N*q for o in(-.45,-.2,0,.2,.45) for q in(1.,2.4)]); k=at(cls,t); st=int(at(sty,(c-N*1.)[None])[0])-1; gz=float(np.median(at(ter,t))); vrij_=np.isin(k,[1,2,5,6,7,8,9,14,15,13,10,11]).mean()
            if vrij_<.99 or hi-gz<2.95 or lo-gz>.9: continue
            dd=shapely.distance(p,shapely.Point(c)); str_=dd+(0 if np.isin(k,[5,6,14,15]).mean()>.7 else 9)+(0 if st==7 else 2 if st in(6,8) else 7 if zk else 14)
            if best is not None and str_>=best[0]: continue
            voor=shapely.Polygon([c-u*W_/2+N*.12,c+u*W_/2+N*.12,c+u*W_/2+N*2.2,c-u*W_/2+N*2.2])
            if any(voor.intersects(b) for b in bezet) or len(WT.query(voor,predicate='intersects')): continue
            best=(str_,c,N,u,W_,gz,min(hi-gz,9),st,voor); break
    return best
for m,n_,k,p,w,zk,ad in C:
    b=pui(p,w,zk is True)
    if b is None or b[0]>(75 if zk is True else 26): 
        if zk is True: print('geen gevel voor',m,n_,ad)
        continue
    s_,c,N,u,W_,gz,hh,st,voor=b
    if re.search(r'nail|nagel',n_.lower()): k='nagels'
    elif re.search(r'tattoo|pierc',n_.lower()): k='schoonheid'
    elif re.search(r'pizz|grill|cafetaria|snack|fast ?food|shoarma|kebab|roti|patat|broodje',n_.lower()): k='snack'
    elif re.search(r'tandoor|thai|sushi|wok|sphinx|steak',n_.lower()): k='eten'
    if zk is not True and not(st==7 or (st in(0,4,5,6,8) and k in('eten','cafe','kroeg','bakker','super','bloemen','dieren','fietsen','kapper','snack') and zk>.8) or (st in(6,8) and k in('gym','elektro','wonen','auto') and zk>.8)): continue
    # ruimte erachter: zo diep als het pand toelaat
    U=shapely.union_all([pp[i] for i in PD.query(shapely.Point(c).buffer(25))]).buffer(.15); D_=0; Wi=min(W_,16)-.16
    for d in np.arange(15 if k in('super','warenhuis','elektro','discount','auto') else 10.5,3.3,-.5):
        r=shapely.Polygon([c-u*Wi/2-N*.05,c+u*Wi/2-N*.05,c+u*Wi/2-N*d,c-u*Wi/2-N*d])
        if r.difference(U).area<.02*r.area and not any(r.intersects(v) for v in vol): D_=float(d); vol.append(r); break
    bezet.append(voor); q0,q1=c-u*W_/2,c+u*W_/2; f=lambda v:round(float(v),2)
    R_.append([1000+len(R_),m,'wijk',f(q0[0]),f(-q0[1]),f(q1[0]),f(-q1[1]),round(float(N[0]),4),round(float(-N[1]),4),D_,f(Wi) if D_ else 0,0,0,n_ if m=='-' or n_!=MERK[m][1] else '',k if m=='-' else '',f(hh)])
json.dump(R_,open(f'{D}/uit_winkels_buiten.json','w'),ensure_ascii=False,separators=(',',':')); print('zaken',len(R_),'met ruimte',sum(r[9]>0 for r in R_),collections.Counter(r[14] or MERK[r[1]][2] for r in R_).most_common(60)); print([(r[1] if r[1]!='-' else r[13],round(r[3]),round(r[4])) for r in R_])
if not PIJP.get('winkelcentrum'):   # terrain.py draaide voor deze stap: leg de vloer van elke zaak alsnog vlak op de hoogte van de deur
    from knip import vak,vloer,plaza,buiten; from rasters import ras,bewaar; J=plaza(); LA,TE=(np.array(x) for x in laad('land','terr')); gv=ras([(vak(r,-.1,-.05),vloer(r,J,LA)) for r in buiten() if r[9]],fill=-99,dt='float32'); m=gv>-90
    for A_ in(LA,TE): A_[m]=gv[m]
    bewaar(land=LA,terr=TE); print('vloeren vlak gelegd',int(m.sum())//4,'m2')
