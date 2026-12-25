"""Stap 0a: BGT-vlakken en -punten ophalen, meteen compact opgeslagen (alleen gebruikte velden, geometrie in meters)."""
from common import *
import requests,pickle,sys,time,concurrent.futures as cf
cols="pand begroeidterreindeel bord gebouwinstallatie kast kunstwerkdeel_lijn kunstwerkdeel_vlak mast onbegroeidterreindeel ondersteunendwaterdeel ondersteunendwegdeel openbareruimtelabel overbruggingsdeel overigbouwwerk paal scheiding_lijn scheiding_vlak spoor straatmeubilair tunneldeel vegetatieobject_lijn vegetatieobject_punt waterdeel wegdeel weginrichtingselement_lijn weginrichtingselement_punt".split()
KEEP=('functie','fysiek_voorkomen','plus_fysiek_voorkomen','plus_functie','relatieve_hoogteligging','type','plus_type','type_overbruggingsdeel','openbare_ruimte_naam','tekst','openbareruimtenaam','identificatie_bagpnd','hoort_bij_type_overbrugging')
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_connections=16,pool_maxsize=16))
def cell(a):
    c,b=a; out={}; u=f"https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/{c}/items"; p=dict(f='json',limit=1000,bbox=','.join(f'{v:.6f}' for v in b))
    while u:
        for k in range(7):
            try:
                r=S.get(u,params=p,timeout=60)
                if r.ok: break
            except requests.RequestException: r=None
            time.sleep(1.6**k)
        r.raise_for_status(); j=r.json()
        for x in j['features']:
            q=x['properties']
            if q.get('eind_registratie') is None and q.get('status') in(None,'bestaand'): out[x['id']]=({k:q[k] for k in KEEP if q.get(k) not in(None,'')},json.dumps(x['geometry']))
        u=next((l['href'] for l in j['links'] if l['rel']=='next'),None); p=None
    ks=list(out); g=to_local(shapely.from_geojson([out[k][1] for k in ks])) if ks else np.array([],dtype=object); return {k:(out[k][0],w) for k,w in zip(ks,shapely.to_wkb(g))}
INV=Transformer.from_crs(28992,4326,always_xy=True); e=np.array([-HALF-10,HALF+10]); X_,Y_=np.meshgrid(e,e); lo,la=INV.transform((X_+CX).ravel(),(Y_+CY).ravel()); W_,E_,S_,N_=min(lo),max(lo),min(la),max(la)
if __name__=='__main__':
    os.makedirs(f'{D}/bgt',exist_ok=True); want=sys.argv[1:] or cols; t0=time.time()
    for c in want:
        if os.path.exists(f'{D}/bgt/{c}.pkl'): continue
        n=10 if c in('wegdeel','pand','begroeidterreindeel','onbegroeidterreindeel') else 5 if c in('vegetatieobject_punt','paal','straatmeubilair','ondersteunendwegdeel','bord') else 3
        X=np.linspace(W_,E_,n+1); Y=np.linspace(S_,N_,n+1); R_={}
        with cf.ThreadPoolExecutor(8) as ex:
            for f in ex.map(cell,[(c,(X[i],Y[j],X[i+1],Y[j+1])) for i in range(n) for j in range(n)]): R_.update(f)
        pickle.dump((list(v[0] for v in R_.values()),[v[1] for v in R_.values()]),open(f'{D}/bgt/{c}.pkl','wb'),4); print(c,len(R_),round(time.time()-t0),flush=True)
