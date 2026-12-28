"""Stap 0d: gebouwmodellen met dakvorm (3D Basisvoorziening) die het venster raken. Wat er al staat wordt overgeslagen."""
import math,json,os,concurrent.futures as cf
from urllib.parse import urljoin
from stad import WSEN,DATA
from bronnen.ophalen import haal,bewaar,stop,Bronfout
D=DATA+'/t3d'; W,S,E,N=[math.radians(v) for v in WSEN]; BRON='De 3D Basisvoorziening (Kadaster, via PDOK)'
def walk(t,base,m,out):
    r=t['boundingVolume']['region']
    if r[0]>E or r[2]<W or r[1]>N or r[3]<S: return
    m=m+[t['transform']] if 'transform' in t else m
    u=t.get('content',{}).get('uri') or t.get('content',{}).get('url')
    if u:
        u=urljoin(base,u)
        if u.split('?')[0].endswith('.json'): walk(haal(u,BRON).json()['root'],u,m,out)
        elif not t.get('children'): out.append((u,m,r))
    for c in t.get('children',[]): walk(c,base,m,out)
def dl(a):
    i,(u,m,r)=a; f=f'{D}/{i}.glb'
    if os.path.exists(f): return 0
    q=haal(u,BRON); bewaar(f,q.content); return len(q.content)
if __name__=='__main__':
    base='https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/gebouwen/3dtiles'
    if os.path.exists(D+'/index.json'): print('gebouwmodellen staan er al'); raise SystemExit
    try:
        out=[]; walk(haal(base,BRON,params=dict(f='json')).json()['root'],base+'/',[],out)
        if not out: stop('De 3D Basisvoorziening heeft hier geen gebouwen. Ligt het venster wel in Nederland?')
        with cf.ThreadPoolExecutor(10) as ex: n=sum(ex.map(dl,enumerate(out)))
    except Bronfout as e: stop(e)
    bewaar(D+'/index.json',json.dumps([dict(u=u,m=m,r=r) for u,m,r in out]).encode()); print('gebouwtegels',len(out),f'{n/1e6:.0f} MB')
