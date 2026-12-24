import requests,json,concurrent.futures as cf,sys,time,os
D=(os.environ.get('NG_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','data'))+'/bgt/'
cols="pand begroeidterreindeel bord gebouwinstallatie kast kunstwerkdeel_lijn kunstwerkdeel_vlak mast onbegroeidterreindeel ondersteunendwaterdeel ondersteunendwegdeel openbareruimtelabel overbruggingsdeel overigbouwwerk overigescheiding paal put scheiding_lijn scheiding_vlak spoor straatmeubilair tunneldeel vegetatieobject_lijn vegetatieobject_punt vegetatieobject_vlak waterdeel wegdeel weginrichtingselement_lijn weginrichtingselement_vlak weginrichtingselement_punt".split()
def cell(a):
    c,b=a; out=[]; u=f"https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/{c}/items"; p=dict(f='json',limit=1000,bbox=','.join(map(str,b)))
    while u:
        for k in range(5):
            r=requests.get(u,params=p,timeout=40)
            if r.ok: break
            time.sleep(1.5**k)
        r.raise_for_status(); j=r.json(); out+=j['features']; u=next((l['href'] for l in j['links'] if l['rel']=='next'),None); p=None
    return out
X=[5.0675+i*(5.1023-5.0675)/3 for i in range(4)]; Y=[52.0173+i*(52.0383-52.0173)/3 for i in range(4)]
jobs=[(c,(X[i],Y[j],X[i+1],Y[j+1])) for c in cols for i in range(3) for j in range(3)]
R={c:{} for c in cols}
with cf.ThreadPoolExecutor(12) as ex:
    for (c,b),f in zip(jobs,ex.map(cell,jobs)):
        for x in f:
            if x['properties'].get('eind_registratie') is None and x['properties'].get('status') in(None,'bestaand'): R[c][x['id']]=x
for c in cols: json.dump(list(R[c].values()),open(D+c+'.json','w')); print(c,len(R[c]),end=' | ')
