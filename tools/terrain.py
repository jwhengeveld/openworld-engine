"""Stap 1: rasters."""
from rasters import *; import pickle
dtm=mosaic('dtm_05m'); dsm=mosaic('dsm_05m')
print('dtm nan',np.isnan(dtm).mean().round(3),'range',np.nanmin(dtm),np.nanmax(dtm))
P=classify(); pp,pg=bgt('pand'); print('vlakken',len(P),'panden',len(pg))
bld=ras((g,1) for g in pg); 
base=[p for p in P if p[2]<=0 and p[2]>-1]; top=[p for p in P if p[2]>=1]; low=[p for p in P if p[2]<0]
cls=ras((g,c) for g,c,l,n in base); lowm=ras((g,1) for g,c,l,n in low)
wat=(cls==17)
land=dtm.copy(); land[wat]=np.nan; land[bld>0]=np.nan
land=fill(land,6); land=ndi.gaussian_filter(ndi.median_filter(land,5),1.0)
# waterpeil per watervlak: 10e percentiel van de oever, 25 cm lager
W=[]
ringA=dtm.copy()
for k,(g,c,l,n) in enumerate(base):
    if c!=17: continue
    x0,y0,x1,y1=g.buffer(3).bounds; c0=max(0,int((x0+HALF)*2));c1=min(4800,int((x1+HALF)*2)+1); r0=max(0,int((HALF-y1)*2)); r1=min(4800,int((HALF-y0)*2)+1)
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
dk=np.where(dm,dsm,np.nan); dkf=fill(dk); dkf=ndi.percentile_filter(dkf[::2,::2],25,size=7).repeat(2,0).repeat(2,1); dkf=np.where(dm,dkf,np.nan); dkf=ndi.gaussian_filter(fill(dkf),3)
deck=np.where(dm,dkf,np.nan)
# kleine bruggetjes liggen vaak onder boomkronen: daar volgt het dek de aangrenzende oevers
lab,nl=ndi.label(dm)
for i,s in enumerate(ndi.find_objects(lab),1):
    s=tuple(slice(max(0,q.start-6),q.stop+6) for q in s); m=lab[s]==i
    if m.sum()/4<150:
        ring=ndi.binary_dilation(m,iterations=4)&~m&(cls[s]!=17)
        if ring.any():
            src=np.where(ring,land[s],np.nan); f=ndi.gaussian_filter(fill(src),2); deck[s][m]=f[m]+.12
lab,nl=ndi.label(dm); clear=[ (round(float(np.nanmedian((deck-land)[lab==i])),1),int((lab==i).sum()/4)) for i in range(1,nl+1)]; print('dekken',[c for c in clear if c[1]>100])
topc=ras((g,c) for g,c,l,n in top)
terr=np.where(wat,wl,land); ndsm=np.nan_to_num(fill(dsm)-land)
np.savez(f'{D}/ras.npz',land=land.astype('f4'),terr=terr.astype('f4'),deck=deck.astype('f4'),ndsm=ndsm.astype('f4'),cls=cls,topc=topc,bld=bld,lowm=lowm,dsm=fill(dsm).astype('f4'))
# BGT-bogen zijn per centimeter uitgeschreven: vereenvoudigen met behoud van gedeelde randen
for lv_ in(-1,0,1):
    ix=[i for i,p in enumerate(P) if (p[2]>0)-(p[2]<0)==lv_ and p[0].geom_type=='Polygon']; s=shapely.coverage_simplify(np.array([P[i][0] for i in ix],dtype=object),.12)
    for i,g in zip(ix,s):
        if not g.is_empty: P[i]=(g,*P[i][1:])
pickle.dump(dict(P=P,W=[(w[0].simplify(.12),float(l)) for w,l in zip(W,lv)],pand=pg),open(f'{D}/vec.pkl','wb'))
# spelrasters: terrein 2 m, dek 1 m, klassen 0,5 m
t1=np.round(terr.reshape(1200,4,1200,4).mean((1,3))*100).astype('<i2'); d=np.where(np.isnan(deck),np.nan,deck); d1=np.nanmean(d.reshape(2400,2,2400,2),axis=(1,3)); d1=np.where(np.isnan(d1),-32768,np.round(d1*100)).astype('<i2')
import gzip
full=np.where(bld>0,18,cls).astype('u1')
def gz(fn,b): open(f'{OUT}/{fn}','wb').write(gzip.compress(b,9)); print(fn,os.path.getsize(f'{OUT}/{fn}'))
gz('terrain.bin',t1.tobytes()); gz('deck.bin',d1.tobytes()); gz('classes.bin',full.tobytes()+topc.astype('u1').tobytes())
print(np.bincount(full.ravel())*.25/1e4)
