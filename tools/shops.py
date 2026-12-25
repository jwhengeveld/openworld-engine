"""Stap 6: echte winkels, horeca en diensten (Overture Maps places) aan de dichtstbijzijnde buitengevel hangen."""
from common import *
from rasters import laad
import pyarrow.parquet as pq,json,re,pickle
KIND={'fashion_and_apparel_store':'kleding','sporting_goods_store':'sport','personal_care_and_beauty_store':'drogist','pharmacy_and_drug_store':'drogist','food_and_beverage_store':'super','restaurant':'eten','casual_eatery':'eten','fast_food_restaurant':'eten','food_service':'eten','food_and_drink':'eten','coffee_shop':'cafe','cafe':'cafe','bar':'cafe','alcoholic_beverage_venue':'cafe','non_alcoholic_beverage_venue':'cafe','personal_or_beauty_service':'kapper','wellness_service':'kapper','hardware_home_and_garden_store':'wonen','flowers_and_gifts_store':'bloemen','electronics_store':'elektro','books_music_and_video_store':'boeken','toys_and_games_store':'speelgoed','shopping':'winkel','specialty_store':'winkel','department_store':'warenhuis','bank_or_credit_union':'balie','financial_service':'balie','travel_service':'balie','real_estate_service':'balie','vision_or_eye_care_clinic':'optiek','gym':'gym','fitness_studio':'gym','sport_or_fitness_facility':'gym','animal_and_pet_store':'dieren','laundry_service':'winkel','arcade':'winkel','casino':'winkel','library':'boeken','dental_clinic':'balie','art_gallery':'winkel','auto_dealer':'winkel','printing_service':'winkel','supermarket':'super'}
FIX=[(r'albert heijn|jumbo|lidl|aldi|plus\b|dirk','super'),(r'hema|action|blokker|wibra|zeeman|big bazar|xenos|sostrene','warenhuis'),(r'kruidvat|etos|trekpleister|rituals|ici paris|douglas|holland','drogist'),(r'pearle|hans anders|specsavers|eyewish|optic','optiek'),(r'bakker|bagels|banket','bakker'),(r'intertoys|top1toys','speelgoed'),(r'bruna|primera','boeken'),(r'vodafone|kpn|t-mobile|odido|mediamarkt|phone','elektro'),(r'schoen|van haren|juwel|h&m|c&a|zara|jeans|mode','kleding'),(r'pets place','dieren'),(r'starbucks|barista|espresso|café|cafe','cafe'),(r'jamin','bakker'),(r'domino|subway|mcdonald|kfc|burger|pizza|sushi|bram ladage|febo','eten')]
COL={'albert heijn':('00a0e2','ffffff'),'hema':('e2001a','ffffff'),'h&m':('ffffff','d8001a'),'c&a':('ffffff','004a99'),'action':('ffffff','0060af'),'etos':('ffffff','003f87'),'kruidvat':('e4002b','ffffff'),'starbucks':('0b1f18','ffffff'),'subway':('00543d','ffc20e'),"domino's":('0b648f','ffffff'),'bruna':('d5001c','ffffff'),'pearle':('004f9e','ffffff'),'intertoys':('ffd400','d5001c'),'jumbo':('ffc700','111111'),'lidl':('0050aa','fff000'),'aldi':('00205b','ffffff'),'vodafone':('ffffff','e60000'),'rituals':('f4f0e8','222222'),'hunkem':('ffffff','111111'),'van haren':('e30613','ffffff'),'douglas':('0e2b27','ffffff'),'holland & barrett':('00462a','ffffff'),'pets place':('f08a00','ffffff'),'bakker bart':('c8102e','ffffff'),'jamin':('d4006a','ffffff'),'blokker':('ff6a00','ffffff'),'primera':('e2001a','ffffff'),'ici paris':('111111','ffffff'),'newyorker':('111111','ffffff')}
P=[p for p in pq.read_table(f'{D}/place.parquet').to_pylist() if (p.get('confidence') or 0)>.55 and p.get('operating_status')!='permanently_closed']; g=to_local(shapely.from_wkb([p['geometry'] for p in P]))
C=[]; seen=[]
for p,q in sorted(zip(P,g),key=lambda a:-(a[0]['confidence'])):
    if q.distance(shapely.Point(0,0))>PLAY: continue
    n=re.sub(r'\s+',' ',re.sub('[\U0001F000-\U0001FFFF\u2600-\u27BF\uFE0F\u200D]','',p['names']['primary'])).strip(); low=n.lower(); k=KIND.get(p.get('basic_category'))
    if re.search(r'parking|q-park|hoofdkantoor|b\.v\.|pinautomaat|geldmaat|laadpaal|stichting|consult',low): continue
    for r,kk in FIX:
        if re.search(r,low): k=kk; break
    if not k: continue
    n=re.sub(r'\s*[-|(,].*$','',n) if len(n)>16 else n; n=re.sub(r'\s+(nieuwegein|city ?plaza|nederland|cityplaza)\b.*$','',n,flags=re.I).strip() or n
    n={'hema':'HEMA','c&a':'C&A','h&m':'H&M','etos':'Etos'}.get(n.lower(),n)
    if len(n)>26: continue
    key=re.sub(r'\W','',n.lower())
    if any(key[:7]==a[:7] and q.distance(b)<90 for a,b in seen): continue
    seen.append((key,q)); C.append((n,k,q,p['confidence']))
print('kandidaten',len(C))
# --- gevels
sty,cls,ter=laad('dak','full','terr'); W=np.concatenate(list(pickle.load(open(f'{D}/uit_panden.pkl','rb'))['segs'].values())).astype(float)
px=lambda x,y:(np.clip(((HALF-y)*2).astype(int),0,NP-1),np.clip(((x+HALF)*2).astype(int),0,NP-1))
a,e=W[:,:2],W[:,2:4]; L=np.hypot(*(e-a).T); W=W[(L>3.4)&(np.hypot(*((a+e)/2).T)<PLAY+10)]; a,e=W[:,:2],W[:,2:4]; L=np.hypot(*(e-a).T); d=(e-a)/L[:,None]; n=np.stack([d[:,1],-d[:,0]],1); m=(a+e)/2
i1=sty[px(*(m+n*.9).T)]; i2=sty[px(*(m-n*.9).T)]; n=np.where((i1>0)[:,None],-n,n); ok=(i1>0)!=(i2>0); st=np.maximum(i1,i2)-1; out=cls[px(*(m+n*1.6).T)]; far=cls[px(*(m+n*3.5).T)]
gz_=ter[px(*(m+n*1.5).T)]
ok&=np.isin(out,[1,2,5,6,7,9,14,15,8,13,10,11])&(far!=18)&(W[:,5]-gz_>3.2)&(W[:,4]-gz_<.9)&~np.isin(st,[1,2,3,9,12]); 
SL=[]
for i in np.nonzero(ok)[0]:
    k=max(1,int(L[i]//6.2)); w=min(L[i]/k-.25,7.5)
    for j in range(k): c=a[i]+d[i]*L[i]*(j+.5)/k; SL.append((*c,*n[i],w,gz_[i],st[i],out[i] in(5,6,9,14,15)))
SL=np.array(SL); used=np.zeros(len(SL),bool); print('plekken',len(SL)); R=[]
for nme,k,q,cf in C:
    dd=np.hypot(SL[:,0]-q.x,SL[:,1]-q.y)+used*1e4+(SL[:,7]==0)*25+(SL[:,6]==0)*(0 if cf>.9 else 1e4)+((SL[:,6]==4)|(SL[:,6]==6))*6; j=int(np.argmin(dd))
    if dd[j]>42: continue
    used|=np.hypot(SL[:,0]-SL[j,0],SL[:,1]-SL[j,1])<1; c=next((v for kk,v in COL.items() if kk in nme.lower()),None); R.append([nme,k,*[round(float(z),2) for z in SL[j,:6]],*(c or ())])
# met de hand nagemeten puien: verschoven of versmald omdat er een muur voor stak
for k,(x_,y_,w_) in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'winkels_bij.json'))).items():
    i,n=k.split('|',1)
    if int(i)<len(R) and R[int(i)][0]==n: R[int(i)][2],R[int(i)][3],R[int(i)][6]=x_,y_,w_
json.dump(R,open(f'{D}/uit_winkels.json','w'),ensure_ascii=False,separators=(',',':')); import collections; print(len(R),collections.Counter(r[1] for r in R)); q=np.array([r[2:4] for r in R]); print('afstand',np.histogram(np.hypot(*q.T),[0,500,1000,1500,2000,2500])[0]); print([r[0] for r in R][:260])
