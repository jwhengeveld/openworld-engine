"""Hemellicht: per 2 m hoeveel van de hemel te zien is (gebouwen en bomen uit 3D Basisvoorziening en AHN), plus de hoogte van alles voor schaduw in de verte.
hemel.webp  rood = zicht op de grond, groen = wat bomen doorlaten, blauw = zicht op 10 m hoogte
hoog.webp   rood = hoogste punt (stappen van 0,3 m; bomen lager, want die laten licht door), groen = grond of brugdek (0,1 m), allebei vanaf -4 m NAP"""
import pickle,numpy as np
from multiprocessing import Pool
from PIL import Image
from rasterio import features
from rasterio.transform import from_origin
import scipy.ndimage as ndi
from common import *
from buildings import DT
M,N=NY//4,NX//4; DOORLAAT=.30   # rijen en kolommen van 2 m
def blok(a,f):
    a=np.asarray(a); return f(a.reshape(M,4,N,4),axis=(1,3))
def daken():
    """hoogte van de daken uit de 3D-modellen, op 1 m"""
    p=pickle.load(open(f'{D}/uit_panden_open.pkl','rb')); sh=[]
    for (i,j),(v,ix,nv,nt) in p['near'].items():
        a=np.frombuffer(v,DT); ix=np.frombuffer(ix,'<u2' if len(ix)==nt*2 else '<u4'); t=a[ix.reshape(-1,3)]; t=t[(t['n'][:,0,3]>0)]
        xy=t['p'][:,:,:2]/100.+[(i+.5)*CH,(j+.5)*CH]; z=t['p'][:,:,2].mean(1)/100.; e1=xy[:,1]-xy[:,0]; e2=xy[:,2]-xy[:,0]; ok=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])>.3
        sh+=[({'type':'Polygon','coordinates':[[*map(tuple,q),tuple(q[0])]]},float(h)) for q,h in zip(xy[ok],z[ok])]
    sh.sort(key=lambda q:q[1]); print('dakvlakken',len(sh),flush=True)
    return features.rasterize(sh,out_shape=(2*M,2*N),transform=from_origin(X0,Y1,1,1),fill=-99,dtype='float32',all_touched=True)
def glas(s): return features.rasterize(s,out_shape=(M,N),transform=from_origin(X0,Y1,2,2),fill=0,dtype='uint8') if s else np.zeros((M,N),'u1')
STAP=[2,4,6,8,10,13,17,22,29,38,50,66,88,115]
def richting(a):
    k,h0=a; hoek=2*np.pi*(k+.5)/24; B=np.load(f'{D}/h_b.npy',mmap_mode='r'); B2=np.load(f'{D}/h_o.npy',mmap_mode='r'); T0=np.load(f'{D}/h_t.npy')+h0; tb=np.zeros((M,N),'f4'); to=np.zeros((M,N),'f4')
    for r in STAP:
        dx,dy=int(round(r/2*np.cos(hoek))),int(round(r/2*np.sin(hoek))); d=2*max(.8,np.hypot(dx,dy)); ys=slice(max(0,-dy),M-max(0,dy)); xs=slice(max(0,-dx),N-max(0,dx)); yb=slice(max(0,dy),M-max(0,-dy)); xb=slice(max(0,dx),N-max(0,-dx))
        for t,H in((tb,B),(to,B2)): np.maximum(t[ys,xs],(H[yb,xb]-T0[ys,xs])/d,out=t[ys,xs])
    vb=1/(1+tb*tb); return vb.astype('f4'),(1/(1+np.maximum(tb,to)**2)).astype('f4')
def zicht(h0):
    with Pool(4) as p:
        a=np.zeros((M,N),'f4'); b=np.zeros((M,N),'f4')
        for x,y in p.imap_unordered(richting,[(k,h0) for k in range(24)]): a+=x; b+=y
    return a/24,b/24
if __name__=='__main__':
    terr=np.load(f'{D}/r_terr.npy',mmap_mode='r'); deck=np.load(f'{D}/r_deck.npy',mmap_mode='r'); nd=np.load(f'{D}/r_ndsm.npy',mmap_mode='r'); bld=np.load(f'{D}/r_bld.npy',mmap_mode='r')
    t=blok(terr,np.mean); dk=blok(np.nan_to_num(np.asarray(deck),nan=-99.),np.max); heeft=dk>t+.5; grond=np.where(heeft&(dk<30),dk,t); dak=daken().reshape(M,2,N,2).max((1,3)); pb=blok(bld,np.mean)>.4; ndm=blok(nd,np.max)
    from knip import plaza,noord,KOEPEL; import shapely; GLAS=glas([(shapely.make_valid(shapely.Polygon(noord(p))),1) for p,h_,f in plaza()['gangen'].values() if h_>20]+([(shapely.Point(KOEPEL[:2]).buffer(KOEPEL[2]+1),1)] if KOEPEL else []))>0; dak[GLAS]=-99; pb&=~GLAS   # onder glas zie je de hemel gewoon
    huis=(dak>-90)|pb; top=np.where(dak>-90,dak,np.where(pb,t+np.clip(ndm,2.5,70),-99)); laag=huis&(top-t<1.8); top[laag]=-99; huis&=~laag
    rand=ndi.binary_dilation(huis,iterations=1); boom=np.where(~rand&~heeft,np.clip(blok(nd,np.mean),0,32),0); boom=np.where(boom>2.2,boom,0); boom=np.where(ndi.uniform_filter(boom,3)>1.2,boom,0)
    np.save(f'{D}/h_t.npy',grond.astype('f4')); np.save(f'{D}/h_b.npy',np.where(huis,top,-99).astype('f4')); np.save(f'{D}/h_o.npy',np.where(boom>0,t+boom*.92,-99).astype('f4')); print('huis',huis.mean().round(3),'boom',(boom>0).mean().round(3),flush=True)
    v0,w0=zicht(0.); v1,_=zicht(10.); bf=(v0*DOORLAAT+w0*(1-DOORLAAT))/np.maximum(v0,.02); boven=np.clip((boom-2.5)/4,0,1); bf=bf*(1-boven*.55)
    # onder een pand geldt het zicht van de straat eromheen
    for a in(v0,v1,bf):
        g=(~huis).astype('f4'); q=a*g; vul=a.copy(); klaar=~huis
        for s in(1.2,2.5,5,10,25):
            w=ndi.gaussian_filter(g,s); m=~klaar&(w>.02); vul[m]=(ndi.gaussian_filter(q,s)/np.maximum(w,1e-6))[m]; klaar|=m
        a[:]=vul
    v1=np.maximum(v1,v0); im=np.stack([v0,bf,v1],-1); im=ndi.gaussian_filter(im,(.6,.6,0)); print('zicht',[np.percentile(im[...,k],[2,25,50,98]).round(2) for k in range(3)])
    if not os.path.exists(GRENS_PAD):   # de stad loopt tot de rand van de kaart; het spel trekt de buitenste strook door tot de horizon, dus die krijgt vrij zicht (anders lopen er schaduwstrepen het weiland in)
        r_,c_=np.ogrid[:M,:N]; f_=np.clip(np.minimum(np.minimum(r_,M-1-r_),np.minimum(c_,N-1-c_))/24.,0,1)
        im=1-(1-im)*(f_*f_*(3-2*f_))[...,None]; k_=np.ones((M,N),bool); k_[4:-4,4:-4]=False; grond=np.where(k_,np.median(grond[k_]),grond); huis=huis&~k_; boom=np.where(k_,0,boom)
    Image.fromarray(np.round(np.clip(im,0,1)*255).astype('u1')).save(f'{OUT}/hemel.webp',quality=82,method=6)
    hoog=np.maximum(np.where(huis,top,-99),np.maximum(np.where(boom>0,t+boom*.6,-99),grond)); b8=lambda a,s:np.round(np.clip((a+4)/s,0,255)).astype('u1')
    Image.fromarray(np.stack([b8(hoog,.3),b8(grond,.1),b8(grond,.1)],-1)).save(f'{OUT}/hoog.webp',lossless=True,quality=100,method=6)
    import os; print('KLAAR',os.path.getsize(f'{OUT}/hemel.webp'),os.path.getsize(f'{OUT}/hoog.webp'))
