import requests,math,json,os,concurrent.futures as cf
from urllib.parse import urljoin
D=(os.environ.get('NG_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','data'))+'/t3d/'
W,S,E,N=[math.radians(v) for v in(5.0473,51.9935,5.1370,52.0644)]   # venster van common.py
s=requests.Session(); out=[]
def walk(t,base,m):
    r=t['boundingVolume']['region']
    if r[0]>E or r[2]<W or r[1]>N or r[3]<S: return
    m=m+[t['transform']] if 'transform' in t else m
    u=t.get('content',{}).get('uri') or t.get('content',{}).get('url')
    if u:
        u=urljoin(base,u)
        if u.split('?')[0].endswith('.json'): 
            j=s.get(u,timeout=40).json(); walk(j['root'],u,m)
        elif not t.get('children'): out.append((u,m,r))
    for c in t.get('children',[]): walk(c,base,m)
b='https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/gebouwen/3dtiles?f=json'
j=s.get(b,timeout=40).json()
base='https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/gebouwen/3dtiles/'
walk(j['root'],base,[])
def dl(a):
    i,(u,m,r)=a; q=requests.get(u,timeout=40); open(f'{D}{i}.glb','wb').write(q.content); return q.status_code,len(q.content)
with cf.ThreadPoolExecutor(10) as ex: R=list(ex.map(dl,enumerate(out)))
json.dump([dict(u=u,m=m,r=r) for u,m,r in out],open(D+'index.json','w')); print(len(out),R[:12],sum(x[1] for x in R)); print(out[0])
