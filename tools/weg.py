"""Matrixborden en meetpunten langs de snelwegen, uit de open data van NDW (opendata.ndw.nu, CC0).
Gebruik: python3 tools/weg.py <ndw_msi_shapefiles_latest.zip> <snelheden_en_intensiteiten_configuratie_meetlocaties.xml.gz>
->  game/steden/<id>/data/weg.json (plekken voor het spel) en api/_weg.mjs (waar de live-functie op filtert)"""
import sys,re,gzip,json,struct,zipfile,collections,numpy as np
from common import *; from stad import WSEN
VAK=PIJP.get('wegvak') or (WSEN[0]-.01,WSEN[1]-.01,WSEN[2]+.01,WSEN[3]+.01)   # west, zuid, oost, noord in graden: waar de snelwegen liggen die bij de stad horen
Z=zipfile.ZipFile(sys.argv[1]); shp,dbf=Z.read('MSI/shapes.shp'),Z.read('MSI/shapes.dbf'); n,kop,rl=struct.unpack('<IHH',dbf[4:12]); V=[]; o=32
while dbf[o]!=13: V.append((dbf[o:o+11].split(b'\0')[0].decode(),dbf[o+16])); o+=32
P=[]; o=100
while o<len(shp): P.append(struct.unpack('<2d',shp[o+12:o+28])); o+=8+struct.unpack('>i',shp[o+4:o+8])[0]*2
x,y=WGS.transform(*np.array(P).T); L=np.stack([x-CX,y-CY],1); I=np.nonzero(binnen(L,250,SPEEL))[0]; G=collections.defaultdict(list)
for i in I:
    r=dbf[kop+i*rl+1:kop+(i+1)*rl]; d={}; q=0
    for a,l in V: d[a]=r[q:q+l].decode('latin1').strip(); q+=l
    G[(d['road'],d['carriagew0'],float(d['km']))].append((int(d['lane']),d['uuid'],float(d['bearing']),*L[i]))
uuid=[]; por=[]
for (w,b,km),v in sorted(G.items()):
    v.sort(); por.append([w+b,km,round(np.mean([q[3] for q in v]),1),round(np.mean([q[4] for q in v]),1),round(v[0][2],1),len(uuid),[q[0] for q in v]]); uuid+=[q[1] for q in v]
t=gzip.open(sys.argv[2]).read().decode('utf8','replace'); M={}
for m in re.finditer(r'<roa:measurementSite id="([^"]+)"[\s\S]*?</roa:measurementSite>',t):
    q=m[0]; la,lo=(re.search(r'<loc:%s>([\d.]+)'%k,q) for k in('latitude','longitude'))
    if not la: continue
    la,lo=float(la[1]),float(lo[1])
    if not(VAK[1]<la<VAK[3] and VAK[0]<lo<VAK[2]): continue
    x,y=WGS.transform(lo,la); x-=CX; y-=CY
    if not binnen(np.array([[x,y]]),400,SPEEL)[0]: continue
    f,s=[],[]
    for c in re.finditer(r'<roa:measurementSpecificCharacteristics index="(\d+)">([\s\S]*?)</roa:measurementSpecificCharacteristics></roa:measurementSpecificCharacteristics>',q):
        if 'lengthCharacteristic' in c[2]: continue   # alleen alle voertuigen samen, niet per lengte
        (f if 'trafficFlow<' in c[2] else s if 'trafficSpeed<' in c[2] else []).append(int(c[1]))
    if f and s: M[m[1]]=[round(x,1),round(y,1),len(f),f,s]
j=dict(bron='NDW, open data (CC0)',portalen=por,punten=[v[:3] for v in M.values()]); open(OUT+'/weg.json','w').write(json.dumps(j,separators=(',',':')))
# zie ov.py: api/ hoort bij de standaardstad
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','api','_weg.mjs') if STAD=='nieuwegein' else f'{D}/_weg.mjs','w').write('// Gemaakt door tools/weg.py: matrixborden en meetpunten van NDW waar de live-functie op filtert.\nexport const BORDEN = '+json.dumps(uuid)+';\n/** [meetpunt, volgnummers van de drukte, volgnummers van de snelheid] */\nexport const PUNTEN = '+json.dumps([[k,v[3],v[4]] for k,v in M.items()],separators=(',',':'))+';\n')
print('portalen',len(por),'borden',len(uuid),'meetpunten',len(M))
