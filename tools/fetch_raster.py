import requests,sys,os,concurrent.futures as cf,time
D=(os.environ.get('NG_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','data'))+'/'
CX,CY=134253,448872
def get(u,fn):
    for k in range(6):
        try: r=requests.get(u,timeout=60)
        except requests.RequestException: time.sleep(1.5**k); continue
        if r.ok and r.headers.get('content-type','').startswith('image'): open(fn,'wb').write(r.content); return len(r.content)
        time.sleep(1.5**k)
    return (fn,r.status_code,r.text[:300])
jobs=[]
for i in range(-7,7):
    for j in range(-7,7):
        b=(CX+i*400,CY+j*400,CX+i*400+400,CY+j*400+400)
        if os.path.exists(f'{D}ortho/o_{i}_{j}.jpg'): continue
        jobs.append((f"https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&version=1.3.0&request=GetMap&layers=Actueel_orthoHR&styles=&crs=EPSG:28992&bbox={b[0]},{b[1]},{b[2]},{b[3]}&width=2000&height=2000&format=image/jpeg",f"{D}ortho/o_{i}_{j}.jpg"))
for l in('dsm_05m','dtm_05m'):
  for i in range(-3,3):
    for j in range(-3,3):
        if os.path.exists(f'{D}ras/{l}_{i}_{j}.tif'): continue
        jobs.append((f"https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&coverageId={l}&format=image/tiff&subset=x({CX+i*1000},{CX+i*1000+1000})&subset=y({CY+j*1000},{CY+j*1000+1000})",f"{D}ras/{l}_{i}_{j}.tif"))
with cf.ThreadPoolExecutor(8) as ex: r=list(ex.map(lambda a:get(*a),jobs))
print(sum(x for x in r if isinstance(x,int)),[x for x in r if not isinstance(x,int)])
