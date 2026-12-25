"""Bruggen en viaducten: dekhoogte uit het oppervlaktemodel, het wegdek eronder en de aansluiting op de oprit."""
import numpy as np
from scipy import ndimage as ndi
from rasters import fill
WEG=[1,2,3,4,5,6,7,8,9,14,15]
def stukken(dm,pad):
    lab,n=ndi.label(dm,np.ones((3,3)))
    for i,s in enumerate(ndi.find_objects(lab),1):
        s=tuple(slice(max(0,q.start-pad),min(dm.shape[0],q.stop+pad)) for q in s); yield s,lab[s]==i
def glad(a,m,sig):
    """gaussisch gladstrijken binnen een masker"""
    w=ndi.gaussian_filter(m.astype('f4'),sig); return ndi.gaussian_filter(np.where(m,a,0).astype('f4'),sig)/np.maximum(w,1e-4)
def wegdek(dt,ds,kl,dm):
    """opritten van bruggen staan niet in het terreinmodel: waar het oppervlaktemodel vlak doorloopt vanaf gemeten wegdek is dat de weg"""
    gat=~np.isfinite(dt); weg=np.isin(kl,WEG); d=np.where(np.isfinite(ds),ds,-50); vl=(ndi.maximum_filter(d,3)-ndi.minimum_filter(d,3)<.3)&weg&~dm; zaad=vl&~gat&(np.abs(d-np.where(gat,99,dt))<.12)
    lab,n=ndi.label(vl&(gat|zaad)); ok=np.zeros(n+1,bool); ok[np.unique(lab[zaad])]=True; ok[0]=False; k=ndi.binary_opening(ok[lab],np.ones((4,4)))&gat; return np.where(k,d,dt).astype('f4')
def tunnelvloer(land,dtm,dsm,cls,bld,m,s,R=16):
    """de vloer loopt vlak tussen de twee ingangen; alleen het gemeten wegdek in de ingangen telt"""
    a=np.array(land[s]); r=np.asarray(dtm[s]); c=np.asarray(cls[s]); b=fill(np.asarray(dsm[s])); vrij=m&(bld[s]==0)
    if not vrij.any(): return None   # onderdoorgang in een gebouw: maaiveld blijft
    bo=float(np.median(b[vrij])); eigen=np.unique(c[m]); buiten=ndi.binary_dilation(m,iterations=R)&~m; kl=[19] if 19 in eigen and (buiten&(c==19)&np.isfinite(r)&(np.where(np.isfinite(r),r,99)<bo-1.6)).any() else WEG
    v=np.where(np.isfinite(r),r,99); p=(buiten&np.isin(c,kl)|m)&(v<bo-1.6)
    if p.sum()<6: return a,m,np.full(a.shape,bo-2.8,'f4'),bo,0
    laag=np.percentile(v[p],20); p&=v<laag+1.6; g=fill(np.where(p,v,np.nan)); z=p|m
    for sg in(14,9,5): g=np.where(p,v,glad(np.where(z,g,0),z,sg))
    return a,m,np.minimum(glad(g,z,1.5),bo-2.25),bo,int(p.sum())
def modus(ds,m,r=4,bak=.3):
    """meest voorkomende hoogte in de buurt: laat zich niet omlaag trekken door de grond naast een smalle brug en niet omhoog door boomkronen"""
    v=ds[m]; v=v[np.isfinite(v)]; lo=np.floor(v.min()/bak)*bak; k=np.where(m&np.isfinite(ds),((ds-lo)/bak),-9); n=int(min(70,k.max()+2)); best=np.zeros(ds.shape,'f4'); uit=np.full(ds.shape,np.nan,'f4')
    for i in range(n):
        q=(np.abs(k-i-.5)<.85); 
        if not q.any(): continue
        t=ndi.uniform_filter(q.astype('f4'),2*r+1); h=ndi.uniform_filter(np.where(q,ds,0).astype('f4'),2*r+1)/np.maximum(t,1e-6); b=(t>best+1e-5); best[b]=t[b]; uit[b]=h[b]
    return np.where(m,uit,np.nan)
def onder(cls,m):
    """wegvlakken die onder het dek door lopen, met hun vervolg buiten het dek"""
    w=np.isin(cls,WEG); z=w&ndi.binary_erosion(m,iterations=2); return ndi.binary_propagation(z,mask=w) if z.any() else z
def dekhoogte(deck,dsm,land,dm,tun,zeg=print):
    """smalle bruggen die vrij boven weg of water liggen: hoogte van het echte brugdek, glad langs de lengte"""
    n=0
    for s,m in stukken(dm,8):
        opp=m.sum()/4
        if opp<12 or tun[s][m].any(): continue
        breed=2*ndi.distance_transform_edt(np.pad(m,1)).max()/2
        if breed>9: continue
        ds=np.asarray(dsm[s]); q=modus(ds,m); k=m&np.isfinite(q)&(q>land[s]+.9)
        if k.sum()<.4*m.sum() or not np.median((q-land[s])[k])>1.4: continue
        # vlakke stukjes zijn het echte brugdek; kronen, leuningen en randen zijn grillig en tellen nauwelijks mee
        vlak=k&(ndi.maximum_filter(ds,3)-ndi.minimum_filter(ds,3)<.35)&(np.abs(ds-q)<.4); v=np.where(vlak,ds,np.where(k,q,0)); w0=k*(1.+5.*vlak); w=w0
        av=np.median(np.abs(ds-q)[m]); echt=vlak.sum()>=.12*m.sum() or opp>=40 and av<.3 and np.std(q[k])<1.6 and vlak.sum()>=.05*m.sum() or opp>150 and av<.9 and np.std(q[k])<1.1
        if not echt or np.median((q-land[s])[vlak if vlak.sum()>20 else k])<1.4: continue   # boven een laag bruggetje hangt alleen een boomkroon
        G=ndi.gaussian_filter
        for sg in(9,9,8,7,7): f=G((v*w).astype('f4'),sg)/np.maximum(G(w.astype('f4'),sg),1e-6); w=w0*(np.exp(-((v-f)/.42)**2)+.002)
        q=glad(f,m,2); d=q-deck[s]; deck[s][m]=q[m]; n+=1
        if np.nanpercentile(np.abs(d[m]),90)>.5: zeg('  dek (%d,%d) %d m2: %.1f..%.1f m bijgesteld'%((s[1].start+s[1].stop)/4-dm.shape[0]/4,(s[0].start+s[0].stop)/4-dm.shape[0]/4,opp,np.nanpercentile(d[m],5),np.nanpercentile(d[m],95)))
    zeg('smalle dekken',n)
def onderdoor(land,dtm,cls,dm,tun,zeg=print):
    """een weg onder een brug loopt vlak door: de gaten in de hoogtemeting worden alleen vanaf het wegdek zelf gevuld, niet vanaf de taluds"""
    n=0; laag=np.zeros(dm.shape,bool)
    for s,m in stukken(dm,60):
        if m.sum()<40: continue
        c=np.asarray(cls[s]); a=np.array(land[s]); r=np.asarray(dtm[s]); w=onder(c,m)&(tun[s]==0)
        if not w.any(): continue
        ver=ndi.distance_transform_edt(~m); ok=w&np.isfinite(r)&(ver<56)
        if ok.sum()<40: continue
        # een oprit op dekhoogte hangt soms aan hetzelfde vlak vast en telt niet mee
        hoog=ok&(r>np.percentile(r[ok&(ver<30)] if (ok&(ver<30)).sum()>20 else r[ok],15)+2.2); i=ndi.distance_transform_edt(~ok,return_distances=False,return_indices=True); w&=~hoog[tuple(i)]; ok&=~hoog
        if ok.sum()<20 or not (w&m).any(): continue
        laag[s]|=w; doel=w&(ver<16); f=fill(np.where(ok,r,np.nan)); g=np.where(ok,r,f)
        gat=w&~ok
        for sg in(12,7,4): g=np.where(ok,r,glad(np.where(w,g,0),w,sg)) if gat.any() else g
        g=glad(ndi.median_filter(np.where(w,g,f),5),w,1.6); k=np.clip((16-ver)/8,0,1); d=(a-g)[doel]
        if not np.percentile(np.abs(d),95)>.12: continue
        land[s]=np.where(doel,a+(g-a)*k,a); n+=1; zeg('  onderdoorgang (%d,%d): bult %.1f, kuil %.1f m weg'%((s[1].start+s[1].stop)/4-dm.shape[0]/4,(s[0].start+s[0].stop)/4-dm.shape[0]/4,max(0,np.percentile(d,99)),max(0,-np.percentile(d,1))))
    zeg('onderdoorgangen vlak gemaakt',n); return laag
def aansluiten(land,deck,cls,dm,tun,bld,laag,zeg=print):
    """oprit en talud lopen vloeiend door in het dek"""
    n=0; mx=[]
    for s,m in stukken(dm,18):
        if m.sum()<30: continue
        h=np.where(m,deck[s],np.nan); 
        if not np.nanpercentile((h-land[s])[m],80)>.9: continue
        a=np.array(land[s]); c=np.asarray(cls[s]); d,i=ndi.distance_transform_edt(~m,return_indices=True); hd=ndi.gaussian_filter(fill(h)[tuple(i)],2); v=hd-a; w=laag[s]; t=np.clip((2.6-np.abs(v))/.9,0,1); k=np.clip(1-(d-1)/15,0,1); k=k*k*(3-2*k)*t*(~w)*(c!=17)*(tun[s]==0)*(bld[s]==0)*(~m)
        k=ndi.gaussian_filter(np.where(m,1,k),1)*(~m)*(~w)*(c!=17)*(bld[s]==0)*(tun[s]==0); b=v*k; land[s]=a+b; e=(d<3)&~m&np.isin(c,WEG)&~w
        if e.any(): n+=1; mx.append(np.percentile(np.abs(b[e]),90))
        q=ndi.binary_erosion(m,iterations=2); b=land[s]; b[q]=np.minimum(b[q],deck[s][q]-.3); land[s]=b   # landhoofd net onder het dek
    zeg('opritten aangesloten',n,'verschil p50/p90/max',np.percentile(mx,[50,90,100]).round(2) if mx else '')
