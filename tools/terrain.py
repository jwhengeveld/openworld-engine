"""Stap 1: rasters."""
from rasters import *; import pickle
dtm=mosaic('dtm_05m'); dsm=mosaic('dsm_05m')
import time; t0=time.time(); say=lambda *a:print(round(time.time()-t0),*a,flush=True); say('dtm nan',np.isnan(dtm).mean().round(3),'bereik',np.nanmin(dtm),np.nanmax(dtm))
P,TU=tunnels(classify()); RL=rails(); P=trambaan(P,RL); print('tunnels',len(TU)); from nieuw import zoek,wijk,effen; NB=zoek(); P,WZ=wijk(P)   # wat na de hoogtemeting is gebouwd
pp,pg=bgt('pand'); pg=pg[[(a.get('relatieve_hoogteligging') or 0)>=0 for a in pp]]; print('vlakken',len(P),'panden',len(pg))   # kelders en garages onder de grond tellen niet mee
bld=ras([(g,1) for g in pg]+[(v[0],1) for v in NB['nieuw'].values()])
base=[p for p in P if p[2]<=0 and p[2]>-1]; top=[p for p in P if p[2]>=1]; low=[p for p in P if p[2]<0]
cls=ras((g,c) for g,c,l,n in base)
wat=(cls==17)
from dekken import wegdek,tunnelvloer,dekhoogte,onderdoor,aansluiten
from bouwsels import muurvlakken,steilranden,bewaar_randen
dm=ras((g,1) for g,c,l,n in top)>0; tun=ras((g,1) for g in TU); n0=np.isnan(dtm).sum(); dtm=blokken(wegdek,dtm,dsm,cls,dm,dt='f4'); say('opritten uit het oppervlaktemodel',int(n0-np.isnan(dtm).sum())//4,'m2')
sr,nr=steilranden(P,dtm,cls,ndi.binary_dilation(dm|(tun>0),iterations=4)); bewaar_randen(sr); say('steile randen zonder muur in de BGT',sum(q[2]=='lijn' for q in sr),round(sum(q[0].length for q in sr if q[2]=='lijn')),'m; muurtjes als strook',len(nr))
for i in nr: P[i]=(*P[i][:3],'scheiding_vlak')   # de strook is de muur zelf en geen bestrating
ruw=dtm.copy(); ruw[wat|(bld>0)]=np.nan
land=blokken(lambda a:ndi.gaussian_filter(ndi.median_filter(fill(a,6),5),1.0).astype('f4'),ruw); say('land')
# langs muren, bruggen en tunnels blijft de sprong scherp: alleen de mediaan, niet uitgesmeerd
mw=ndi.binary_dilation(ras(((g,1) for g,t in muurvlakken()),touched=True)>0,iterations=6)|ndi.binary_dilation(dm|(tun>0),iterations=9)
def scherp(a,l,m):
    c=ndi.median_filter(fill(a),5); s_=ndi.binary_dilation((ndi.maximum_filter(c,7)-ndi.minimum_filter(c,7)>.7)&m,iterations=2)&m; return np.where(s_,c,l).astype('f4')
land=blokken(scherp,ruw,land,mw,dt='f4'); del ruw; land=effen(land,WZ,ras,wat|(bld>0)|(mw>0)); say('muren')
# overdekte gangen van Cityplaza en de ruimtes van winkels: een vlakke vloer op de hoogte van de deur
from knip import plaza,noord,vak,vloer,buiten
J=plaza(); GG=[(shapely.make_valid(shapely.Polygon(noord(p))),f) for p,h,f in J['gangen'].values() if f is not None]; WR=[(vak(r,-.1,-.05),vloer(r,J,land)) for r in J['puien']+buiten() if r[9] and r[2] not in('boven','onder')]
gv=ras(WR,fill=-99,dt='float32'); land=np.where(gv>-90,gv,land); gv=ras(GG,fill=-99,dt='float32'); m=gv>-90; land=np.where(m,gv,land).astype('f4'); bld=np.where(m,0,bld); cls=np.where(m,14,cls).astype('u1'); dtm[m]=J['vloer']; dsm[m]=np.minimum(dsm[m],J['vloer']+7)
TRAP=[(-182.8,194.6),(-176.1,191.4),(-174.6,194.4),(-180.5,197.7)]; m=ras([(shapely.Polygon(TRAP).buffer(.3),1)])>0; r_,c_=np.nonzero(m); q=np.array([-.431,.902]); d_=np.clip((np.column_stack([(c_+.5)/2+X0,Y1-(r_+.5)/2])-np.array(TRAP[0]))@q/3.3,0,1); land[r_,c_]=J['vloer']*(1-d_)+1.18*d_; say('gangen',round(sum(g.area for g,_ in GG)),'m2, zaken',len(WR)); del gv
for g in TU:
    x0,y0,x1,y1=g.bounds; s=slice(max(0,int((Y1-y1)*2)-20),min(NY,int((Y1-y0)*2)+20)),slice(max(0,int((x0-X0)*2)-20),min(NX,int((x1-X0)*2)+20)); m=features.rasterize([(g,1)],out_shape=tun[s].shape,transform=from_origin(X0+s[1].start*.5,Y1-s[0].start*.5,.5,.5)).astype(bool)
    q=tunnelvloer(land,dtm,dsm,cls,bld,m,s) if m.any() else None
    if q is None: continue
    a,m,f,bo,n=q; land[s]=np.where(m,f,a); print('  tunnel (%d,%d) boven %.1f vloer %.1f..%.1f uit %d meetpunten'%(g.centroid.x,-g.centroid.y,bo,f[m].min(),f[m].max(),n))
# waterpeil per watervlak: 10e percentiel van de oever, 25 cm lager
W=[]
for k,(g,c,l,n) in enumerate(base):
    if c!=17: continue
    x0,y0,x1,y1=g.buffer(3).bounds; c0=max(0,int((x0-X0)*2));c1=min(NX,int((x1-X0)*2)+1); r0=max(0,int((Y1-y1)*2)); r1=min(NY,int((Y1-y0)*2)+1)
    m=features.rasterize([(g.buffer(2.5),1)],out_shape=(r1-r0,c1-c0),transform=from_origin(X0+c0*.5,Y1-r0*.5,.5,.5)).astype(bool)
    v=dsm[r0:r1,c0:c1][m]; v=v[~np.isnan(v)]; v2=land[r0:r1,c0:c1][m]
    W.append((g,(np.percentile(v,4) if len(v)>20 else np.percentile(v2,5)-.3)))
# aangrenzend water gelijktrekken
tr=shapely.STRtree([w[0] for w in W]); lv=np.array([w[1] for w in W]); ar=np.array([w[0].area for w in W])
for it in range(12):
    a,b=tr.query([w[0].buffer(.3) for w in W],predicate='intersects'); nl=lv.copy()
    for i in range(len(W)):
        q=b[a==i]; nl[i]=np.average(lv[q],weights=ar[q])
    lv=nl
# in de kolken van de Beatrixsluis meet het hoogtebestand schepen: zij krijgen het peil van de kant waar de deur openstaat
for x,y,q in((1646,-1616.5,.84),(1668.6,-1539.8,.84),(1640.4,-1635.7,.84),(1706.5,-1411.4,.84),(1672.9,-1624.4,-.33),(1695.5,-1547.7,-.33),(1667.3,-1643.6,-.33),(1733.4,-1419.3,-.33),(1755.5,-1611,.84)):
    i=[k for k in range(len(W)) if W[k][0].contains(shapely.Point(x,y))]; print('  kolk',x,y,[(round(float(lv[k]),2),q) for k in i]); lv[i]=q
print('peilen',np.percentile(lv,[0,10,50,90,100]).round(2))
wl=ras(((w[0],float(l)) for w,l in zip(W,lv)),fill=-99,dt='float32')
# brugdekken: DSM zonder auto's
def dek(ds,m):
    if not m.any(): return np.full(ds.shape,np.nan,'f4')
    f=fill(np.where(m,ds,np.nan)); f=ndi.percentile_filter(f[::2,::2],25,size=7).repeat(2,0).repeat(2,1)[:f.shape[0],:f.shape[1]]; f=ndi.gaussian_filter(fill(np.where(m,f,np.nan)),3); return np.where(m,f,np.nan).astype('f4')
deck=blokken(dek,dsm,dm,pad=200); say('dek')
# kleine bruggetjes liggen vaak onder boomkronen: daar volgt het dek de aangrenzende oevers
lab,nl=ndi.label(dm)
for i,s in enumerate(ndi.find_objects(lab),1):
    s=tuple(slice(max(0,q.start-6),q.stop+6) for q in s); m=lab[s]==i
    # een echte brug steekt vlak boven de weg of het water uit (boomkronen zijn grillig): dan klopt de gemeten hoogte
    if m.sum()/4<150 and not tun[s][m].any():
        k=ndi.binary_erosion(m); k=k if k.sum()>8 else m; u=k&np.isin(cls[s],[1,2,3,4,7,19]); k=u if u.sum()>40 else k; v=np.array(dsm[s])[k]-land[s][k]; v=v[np.isfinite(v)]
        if len(v)>8 and m.sum()/4>12:
            p10,p25,p50,p75=np.percentile(v,[10,25,50,75])
            if p50>1.5 and p10>1. and p75-p25<1.75: deck[s][m]=np.minimum(deck[s][m],land[s][m]+p50+1.6); print('  brug (%d,%d) %d m2, %.1f m boven de grond'%((s[1].start+s[1].stop)/4+X0,Y1-(s[0].start+s[0].stop)/4,m.sum()/4,p50)); continue
        ring=ndi.binary_dilation(m,iterations=4)&~m&(cls[s]!=17)
        if ring.any():
            src=np.where(ring,land[s],np.nan); f=ndi.gaussian_filter(fill(src),2); deck[s][m]=f[m]+.12
topc=ras((g,c) for g,c,l,n in top)
dekhoogte(deck,dsm,land,dm,tun,say); laag=onderdoor(land,dtm,cls,dm,tun,say); aansluiten(land,deck,cls,dm,tun,bld,laag,say); del dtm,lab,dm,laag,mw
# trambaan: het hoogteverloop langs het spoor glad maken en de perrons op instaphoogte leggen
from scipy.spatial import cKDTree
Q=[]
for l in shapely.get_parts(shapely.line_merge(shapely.union_all(RL))):
    c=shapely.get_coordinates(shapely.segmentize(l,1.0)); c=c[(c[:,0]>X0+1)&(c[:,0]<X1-1)&(c[:,1]>Y0+1)&(c[:,1]<Y1-1)]
    if len(c)<3: continue
    r_,c_=((Y1-c[:,1])*2).astype(int),((c[:,0]-X0)*2).astype(int); o=(np.isin(topc[r_,c_],[19,20])|((tun[r_,c_]>0)&(cls[r_,c_]!=19)))&~np.isnan(deck[r_,c_]); z=np.where(o,deck[r_,c_],land[r_,c_]); w=min(41,len(z)); z=ndi.median_filter(z,9,mode='nearest'); z=ndi.grey_opening(ndi.grey_closing(z,w,mode='nearest'),w,mode='nearest'); Q.append(np.column_stack([c,ndi.gaussian_filter1d(z,14,mode='nearest')]))
Q=np.concatenate(Q); t_=cKDTree(Q[:,:2]); Q[:,2]=[Q[i,2].mean() for i in t_.query_ball_point(Q[:,:2],1.6)]; np.save(f'{D}/spoor.npy',Q)
for A,K in((land,cls),(deck,topc)):
    for k_,d_,h_ in((19,3.4,0),(20,9.,PERRON)):
        r_,c_=np.nonzero(K==k_); e,i=t_.query(np.column_stack([(c_+.5)/2+X0,Y1-(r_+.5)/2]),distance_upper_bound=d_); g=np.isfinite(e); A[r_[g],c_[g]]=Q[i[g],2]+h_; print('spoorbed',k_,int(g.sum())//4,'m2')
terr=np.where(wat,wl,land).astype('f4'); del wl; dsmf=blokken(lambda a:fill(a).astype('f4'),dsm); del dsm; ndsm=np.nan_to_num(dsmf-land); full=np.where(bld>0,18,cls).astype('u1')
bewaar(tun=tun,land=land.astype('f4'),terr=terr,deck=deck,ndsm=ndsm.astype('f4'),cls=cls,topc=topc.astype('u1'),bld=bld,dsm=dsmf,full=full)
bewaar(deckf=blokken(lambda a:fill(a).astype('f4'),deck)); say('rasters bewaard')
# BGT-bogen zijn per centimeter uitgeschreven: vereenvoudigen met behoud van gedeelde randen
for lv_ in(-1,0,1):
    ix=[i for i,p in enumerate(P) if (p[2]>0)-(p[2]<0)==lv_ and p[0].geom_type=='Polygon']; s=shapely.coverage_simplify(np.array([P[i][0] for i in ix],dtype=object),.12)
    for i,g in zip(ix,s):
        if not g.is_empty: P[i]=(g,*P[i][1:])
GU=shapely.union_all([g for g,_ in GG]); shapely.prepare(GU); P=[(q,*p[1:]) for p in P for q in (shapely.get_parts(shapely.make_valid(p[0]).difference(GU)) if p[2]<=0 and GU.intersects(p[0]) else [p[0]]) if q.geom_type=='Polygon' and q.area>.02]   # de vloer van de gangen maakt het spel zelf
pickle.dump(dict(P=P,W=[(w[0].simplify(.12),float(l)) for w,l in zip(W,lv)],pand=pg,tun=TU),open(f'{D}/vec.pkl','wb'))
say('klaar'); print({k:v for k,v in enumerate((np.bincount(full.ravel())*.25/1e4).round(1)) if v})
