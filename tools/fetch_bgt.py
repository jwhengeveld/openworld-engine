"""Stap 0b: BGT-vlakken en -punten ophalen, meteen compact opgeslagen (alleen gebruikte velden, geometrie in meters)."""
from common import *
import pickle,sys,time,concurrent.futures as cf
from bronnen.ophalen import haal,bewaar,stop,Bronfout
cols="pand begroeidterreindeel bord gebouwinstallatie kast kunstwerkdeel_lijn kunstwerkdeel_vlak mast onbegroeidterreindeel ondersteunendwaterdeel ondersteunendwegdeel openbareruimtelabel overbruggingsdeel overigbouwwerk paal scheiding_lijn scheiding_vlak spoor straatmeubilair tunneldeel vegetatieobject_lijn vegetatieobject_punt waterdeel wegdeel weginrichtingselement_lijn weginrichtingselement_punt".split()
KEEP=('functie','fysiek_voorkomen','plus_fysiek_voorkomen','plus_functie','relatieve_hoogteligging','type','plus_type','type_overbruggingsdeel','openbare_ruimte_naam','tekst','openbareruimtenaam','identificatie_bagpnd','hoort_bij_type_overbrugging')
def cell(a):
    c,b=a; out={}; u=f"https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/{c}/items"; p=dict(f='json',limit=1000,bbox=','.join(f'{v:.6f}' for v in b))
    while u:
        j=haal(u,f'De BGT-laag {c} (Kadaster, via PDOK)',params=p,keer=7).json()
        for x in j['features']:
            q=x['properties']
            if q.get('eind_registratie') is None and q.get('status') in(None,'bestaand'): out[x['id']]=({k:q[k] for k in KEEP if q.get(k) not in(None,'')},json.dumps(x['geometry']))
        u=next((l['href'] for l in j['links'] if l['rel']=='next'),None); p=None
    ks=list(out); g=to_local(shapely.from_geojson([out[k][1] for k in ks])) if ks else np.array([],dtype=object); return {k:(out[k][0],w) for k,w in zip(ks,shapely.to_wkb(g))}
INV=Transformer.from_crs(28992,4326,always_xy=True); X_,Y_=np.meshgrid([X0-10,X1+10],[Y0-10,Y1+10]); lo,la=INV.transform((X_+CX).ravel(),(Y_+CY).ravel()); W_,E_,S_,N_=min(lo),max(lo),min(la),max(la)
if __name__=='__main__':
    os.makedirs(f'{D}/bgt',exist_ok=True); want=sys.argv[1:] or cols; t0=time.time(); km=max(1.,(X1-X0)*(Y1-Y0)/46.5e6)**.5   # aantal vakken per zijde groeit mee met het gebied (46,5 km2 was de maat)
    for c in want:
        if os.path.exists(f'{D}/bgt/{c}.pkl'): continue
        n=round((10 if c in('wegdeel','pand','begroeidterreindeel','onbegroeidterreindeel') else 5 if c in('vegetatieobject_punt','paal','straatmeubilair','ondersteunendwegdeel','bord') else 3)*km); n=min(n,max(1,int(min(X1-X0,Y1-Y0)//250)))
        X=np.linspace(W_,E_,n+1); Y=np.linspace(S_,N_,n+1); R_={}
        try:
            with cf.ThreadPoolExecutor(8) as ex:
                for f in ex.map(cell,[(c,(X[i],Y[j],X[i+1],Y[j+1])) for i in range(n) for j in range(n)]): R_.update(f)
        except Bronfout as e: stop(e)
        bewaar(f'{D}/bgt/{c}.pkl',pickle.dumps((list(v[0] for v in R_.values()),[v[1] for v in R_.values()]),4)); print(c,len(R_),round(time.time()-t0),flush=True)
