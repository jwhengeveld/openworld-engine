"""Stap 0a: luchtfoto (25 cm, tegels van 400 m) en hoogte (AHN, 50 cm, tegels van 1 km) ophalen. Wat er al staat wordt overgeslagen."""
import concurrent.futures as cf,os
from stad import CX,CY,X0,X1,Y0,Y1,DATA as D
from bronnen.ophalen import haal,bewaar,stop,Bronfout
def een(a):
    url,pad,bron=a; r=haal(url,bron,soort='image'); bewaar(pad,r.content); return len(r.content)
jobs=[]
for i in range(X0//400,-(-X1//400)):
    for j in range(Y0//400,-(-Y1//400)):
        b=(CX+i*400,CY+j*400,CX+i*400+400,CY+j*400+400)
        jobs.append((f"https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&version=1.3.0&request=GetMap&layers=Actueel_orthoHR&styles=&crs=EPSG:28992&bbox={b[0]},{b[1]},{b[2]},{b[3]}&width=2000&height=2000&format=image/jpeg",f"{D}/ortho/o_{i}_{j}.jpg",'De luchtfoto (Beeldmateriaal Nederland, via PDOK)'))
for l in('dsm_05m','dtm_05m'):
  for i in range(X0//1000,-(-X1//1000)):
    for j in range(Y0//1000,-(-Y1//1000)):
        jobs.append((f"https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&coverageId={l}&format=image/tiff&subset=x({CX+i*1000},{CX+i*1000+1000})&subset=y({CY+j*1000},{CY+j*1000+1000})",f"{D}/ras/{l}_{i}_{j}.tif",'Het hoogtebestand (AHN, via PDOK)'))
if __name__=='__main__':
    nodig=[a for a in jobs if not os.path.exists(a[1])]
    try:
        with cf.ThreadPoolExecutor(8) as ex: n=sum(ex.map(een,nodig))
    except Bronfout as e: stop(e)
    print('luchtfoto- en hoogtetegels',len(jobs),'waarvan nieuw',len(nodig),f'({n/1e6:.0f} MB)')
