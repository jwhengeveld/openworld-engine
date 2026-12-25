"""Stap 1: rasters."""
from rasters import *; import pickle
dtm=mosaic('dtm_05m'); dsm=mosaic('dsm_05m')
import time; t0=time.time(); say=lambda *a:print(round(time.time()-t0),*a,flush=True); say('dtm nan',np.isnan(dtm).mean().round(3),'bereik',np.nanmin(dtm),np.nanmax(dtm))
P,TU=tunnels(classify()); RL=rails(); P=trambaan(P,RL); print('tunnels',len(TU)); pp,pg=bgt('pand'); print('vlakken',len(P),'panden',len(pg))
bld=ras((g,1) for g in pg); 
base=[p for p in P if p[2]<=0 and p[2]>-1]; top=[p for p in P if p[2]>=1]; low=[p for p in P if p[2]<0]
cls=ras((g,c) for g,c,l,n in base); lowm=ras((g,1) for g,c,l,n in low)
wat=(cls==17)
land=dtm.copy(); land[wat]=np.nan; land[bld>0]=np.nan
land=blokken(lambda a:ndi.gaussian_filter(ndi.median_filter(fill(a,6),5),1.0).astype('f4'),land); say('land')
# tunnelvloeren: hoogte van de ingangen en van het maaiveld dat in de opening zichtbaar is, daartussen vloeiend
tun=ras((g,1) for g in TU)
for g in TU:
    x0,y0,x1,y1=g.bounds; s=slice(max(0,int((HALF-y1)*2)-14),min(NP,int((HALF-y0)*2)+14)),slice(max(0,int((x0+HALF)*2)-14),min(NP,int((x1+HALF)*2)+14)); m=features.rasterize([(g,1)],out_shape=tun[s].shape,transform=from_origin(-HALF+s[1].start*.5,HALF-s[0].start*.5,.5,.5)).astype(bool)
    if not m.any(): continue
    a=np.array(land[s]); b=fill(dsm[s]); open_=ndi.binary_dilation(m,iterations=5)&~m; eigen=np.unique(cls[s][m]); mi=ndi.minimum_filter(a,9); bo=np.median(b[m&(bld[s]==0)]) if (m&(bld[s]==0)).any() else np.nan
    if np.isnan(bo): continue   # onderdoorgang in een gebouw: maaiveld blijft
    q=np.full(a.shape,np.nan,'f4'); p=open_&(mi<bo-1.1)&np.isin(cls[s],[19] if 19 in eigen else [1,2,3,4,5,6,9,14,15,19]); q[p]=mi[p]; h=m&(b-a>1.3)&(not(19 in eigen and p.any())); q[h]=mi[h]
    f=ndi.gaussian_filter(fill(q),5) if np.isfinite(q).any() else np.full(a.shape,bo-2.8,'f4'); f=np.minimum(f,bo-2.5); land[s]=np.where(m,f,a); print('  tunnel (%d,%d) boven %.1f vloer %.1f..%.1f ingang %d open %d'%(g.centroid.x,g.centroid.y,bo,f[m].min(),f[m].max(),p.sum(),h.sum()))
# waterpeil per watervlak: 10e percentiel van de oever, 25 cm lager
W=[]
ringA=dtm.copy()
for k,(g,c,l,n) in enumerate(base):
    if c!=17: continue
    x0,y0,x1,y1=g.buffer(3).bounds; c0=max(0,int((x0+HALF)*2));c1=min(NP,int((x1+HALF)*2)+1); r0=max(0,int((HALF-y1)*2)); r1=min(NP,int((HALF-y0)*2)+1)
    m=features.rasterize([(g.buffer(2.5),1)],out_shape=(r1-r0,c1-c0),transform=from_origin(-HALF+c0*.5,HALF-r0*.5,.5,.5)).astype(bool)
    v=dsm[r0:r1,c0:c1][m]; v=v[~np.isnan(v)]; v2=land[r0:r1,c0:c1][m]
    W.append((g,(np.percentile(v,4) if len(v)>20 else np.percentile(v2,5)-.3)))
# aangrenzend water gelijktrekken
tr=shapely.STRtree([w[0] for w in W]); lv=np.array([w[1] for w in W]); ar=np.array([w[0].area for w in W])
for it in range(12):
    a,b=tr.query([w[0].buffer(.3) for w in W],predicate='intersects'); nl=lv.copy()
    for i in range(len(W)):
        q=b[a==i]; nl[i]=np.average(lv[q],weights=ar[q])
    lv=nl
print('peilen',np.percentile(lv,[0,10,50,90,100]).round(2))
wl=ras(((w[0],float(l)) for w,l in zip(W,lv)),fill=-99,dt='float32')
# brugdekken: DSM zonder auto's
dm=ras((g,1) for g,c,l,n in top)>0
def dek(ds,m):
    if not m.any(): return np.full(ds.shape,np.nan,'f4')
    f=fill(np.where(m,ds,np.nan)); f=ndi.percentile_filter(f[::2,::2],25,size=7).repeat(2,0).repeat(2,1)[:f.shape[0],:f.shape[1]]; f=ndi.gaussian_filter(fill(np.where(m,f,np.nan)),3); return np.where(m,f,np.nan).astype('f4')
deck=blokken(dek,dsm,dm,pad=200); say('dek')
# kleine bruggetjes liggen vaak onder boomkronen: daar volgt het dek de aangrenzende oevers
lab,nl=ndi.label(dm)
for i,s in enumerate(ndi.find_objects(lab),1):
    s=tuple(slice(max(0,q.start-6),q.stop+6) for q in s); m=lab[s]==i
    if m.sum()/4<150 and not tun[s][m].any():
        ring=ndi.binary_dilation(m,iterations=4)&~m&(cls[s]!=17)
        if ring.any():
            src=np.where(ring,land[s],np.nan); f=ndi.gaussian_filter(fill(src),2); deck[s][m]=f[m]+.12
topc=ras((g,c) for g,c,l,n in top)
# trambaan: het hoogteverloop langs het spoor glad maken en de perrons op instaphoogte leggen
from scipy.spatial import cKDTree
Q=[]
for l in shapely.get_parts(shapely.line_merge(shapely.union_all(RL))):
    c=shapely.get_coordinates(shapely.segmentize(l,1.0)); c=c[np.abs(c).max(1)<HALF-1]
    if len(c)<3: continue
    r_,c_=((HALF-c[:,1])*2).astype(int),((c[:,0]+HALF)*2).astype(int); o=(np.isin(topc[r_,c_],[19,20])|((tun[r_,c_]>0)&(cls[r_,c_]!=19)))&~np.isnan(deck[r_,c_]); z=np.where(o,deck[r_,c_],land[r_,c_]); w=min(41,len(z)); z=ndi.median_filter(z,9,mode='nearest'); z=ndi.grey_opening(ndi.grey_closing(z,w,mode='nearest'),w,mode='nearest'); Q.append(np.column_stack([c,ndi.gaussian_filter1d(z,14,mode='nearest')]))
Q=np.concatenate(Q); t_=cKDTree(Q[:,:2]); Q[:,2]=[Q[i,2].mean() for i in t_.query_ball_point(Q[:,:2],1.6)]; np.save(f'{D}/spoor.npy',Q)
for A,K in((land,cls),(deck,topc)):
    for k_,d_,h_ in((19,3.4,0),(20,9.,PERRON)):
        r_,c_=np.nonzero(K==k_); e,i=t_.query(np.column_stack([(c_+.5)/2-HALF,HALF-(r_+.5)/2]),distance_upper_bound=d_); g=np.isfinite(e); A[r_[g],c_[g]]=Q[i[g],2]+h_; print('spoorbed',k_,int(g.sum())//4,'m2')
terr=np.where(wat,wl,land).astype('f4'); dsmf=blokken(lambda a:fill(a).astype('f4'),dsm); ndsm=np.nan_to_num(dsmf-land); full=np.where(bld>0,18,cls).astype('u1')
bewaar(tun=tun,land=land.astype('f4'),terr=terr,deck=deck,ndsm=ndsm.astype('f4'),cls=cls,topc=topc.astype('u1'),bld=bld,dsm=dsmf,full=full)
bewaar(deckf=blokken(lambda a:fill(a).astype('f4'),deck)); say('rasters bewaard')
# BGT-bogen zijn per centimeter uitgeschreven: vereenvoudigen met behoud van gedeelde randen
for lv_ in(-1,0,1):
    ix=[i for i,p in enumerate(P) if (p[2]>0)-(p[2]<0)==lv_ and p[0].geom_type=='Polygon']; s=shapely.coverage_simplify(np.array([P[i][0] for i in ix],dtype=object),.12)
    for i,g in zip(ix,s):
        if not g.is_empty: P[i]=(g,*P[i][1:])
pickle.dump(dict(P=P,W=[(w[0].simplify(.12),float(l)) for w,l in zip(W,lv)],pand=pg,tun=TU),open(f'{D}/vec.pkl','wb'))
say('klaar'); print({k:v for k,v in enumerate((np.bincount(full.ravel())*.25/1e4).round(1)) if v})
