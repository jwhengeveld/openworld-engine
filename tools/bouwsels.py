"""Bouwsels uit de BGT die geen pand zijn: muren, kademuren, luifels, schuurtjes, trafohuisjes, tanks, bunkers, stuwen en sluisdelen.
De hoogte komt uit het oppervlaktemodel, de kleur van het dak uit de luchtfoto."""
from rasters import *
from scipy import ndimage as ndi
BET,BAK,MET,HOU,LEER=27,28,29,30,31   # materialen in de grondshader (game/engine/wereld/grond.js)
DAMW=(104,86,70)
STEEN=[(150,86,66),(134,74,58),(164,104,78),(178,140,104),(120,72,60)]
def muurvlakken(steil=True):
    """muren uit de BGT, plus de steile randen die terrain.py in de hoogtemeting vond"""
    p,g=bgt('scheiding_vlak'); o=[(shapely.make_valid(b),a['type']) for a,b in zip(p,g) if not a.get('relatieve_hoogteligging') and b.area>.12]
    return o+[(l if so=='vlak' else l.buffer(.13,cap_style='flat',join_style='mitre'),'steilrand') for l,v,so in np.load(f'{D}/steilrand.npy',allow_pickle=True) if so!='leuning'] if steil else o
def steilranden(P,dtm,cls,dicht,stap=.7):
    """keermuren die niet in de BGT staan: grenzen tussen twee grondvlakken waar het gemeten terrein in een keer naar beneden springt -> lijnen [(lijn, hoogteverschil)]"""
    bm=shapely.STRtree([g for g,t in muurvlakken(False)]); uit=[]; vl=[]; nr=[]
    def op(p): return dtm[np.clip(((Y1-p[:,1])*2).astype(int),0,NY-1),np.clip(((p[:,0]-X0)*2).astype(int),0,NX-1)]
    for ig,(g,cl,lvl,name) in enumerate(P):
        if lvl or cl in(17,18,20) or name in('tunnel','rest','scheiding_vlak') or g.area<1: continue   # perrons hebben hun eigen rand
        dun=2*g.area/max(g.length,.1); n0=len(uit)
        for q in shapely.get_parts(g):
            if q.geom_type!='Polygon': continue
            q=shapely.geometry.polygon.orient(q,1)
            for k in[q.exterior,*q.interiors]:
                c=shapely.get_coordinates(shapely.segmentize(k,1.5)); a,b=c[:-1],c[1:]; d=b-a; L=np.hypot(*d.T); i=L>.05; a,b,d,L=a[i],b[i],d[i],L[i]
                if len(a)<2: continue
                n=np.column_stack([d[:,1],-d[:,0]])/L[:,None]; m=(a+b)/2; h=lambda o:op(m+n*o); hi=np.median([h(-.6),h(-.85),h(-1.1)],0); lo=np.median([h(.6),h(.85),h(1.1)],0); v=hi-lo
                with np.errstate(invalid='ignore'):
                    if not (v>stap).any(): continue
                    mb=m+n*.8; r=np.clip(((Y1-mb[:,1])*2).astype(int),0,NY-1); kk=np.clip(((mb[:,0]-X0)*2).astype(int),0,NX-1); r0=np.clip(((Y1-m[:,1])*2).astype(int),0,NY-1); k0=np.clip(((m[:,0]-X0)*2).astype(int),0,NX-1)
                    vrij=~np.isin(cls[r,kk],(17,18,20))&~dicht[r0,k0]; vlak=(np.abs(h(-2.1)-hi)<.3*v)&(np.abs(h(2.1)-lo)<.3*v+.1); ok=(v>stap)&vlak&vrij; zwak=(v>.4*stap)&vrij
                if ok.sum()<2: continue
                N=len(ok); o=ok.copy()
                for g_ in(1,2):   # gaatjes van een of twee stukjes dichten
                    o|=zwak&np.roll(o,g_)&(np.roll(o,-1)|np.roll(o,-2)); 
                j=np.flatnonzero(~o); s0=(j[0]+1)%N if len(j) else 0; run=[]
                for t in range(N+1):
                    i=(s0+t)%N
                    if t<N and o[i] and (not run or np.hypot(*(a[i]-b[run[-1]]))<.02): run.append(i); continue
                    if run and L[run].sum()>=2.5: l=shapely.linestrings(np.vstack([a[run],b[run[-1:]]])); uit.append((l,float(np.nanmedian(v[run]))))
                    run=[i] if t<N and o[i] else []
        # een smal strookje tussen hoog en laag is de bovenkant van de muur zelf
        if dun<1. and sum(l.length for l,v in uit[n0:])>.32*g.length/2:
            vv=max(v for l,v in uit[n0:]); vl.append((shapely.make_valid(g),vv)); nr.append(ig); vl+=[(shapely.offset_curve(l,dun/2),v) for l,v in uit[n0:]]; del uit[n0:]
    # langs een muur die er al staat niet nog een keer, en van dubbele randen (een smal vlakje ertussen) alleen de hoogste
    uit.sort(key=lambda t:-t[1]*t[0].length); o=[]; T=shapely.STRtree([l for l,v in uit]); klaar={}; mg=[g for g,v in vl if 'Polygon' in g.geom_type]; bm=shapely.STRtree(list(bm.geometries)+mg)
    for i,(l,v) in enumerate(uit):
        w=[bm.geometries[j] for j in bm.query(l,predicate='dwithin',distance=.8)]+[q for j in T.query(l,predicate='dwithin',distance=.9) for q in klaar.get(j,[])]; r=l.difference(shapely.union_all(w).buffer(.85)) if w else l
        klaar[i]=[q for q in shapely.get_parts(r) if q.geom_type=='LineString' and q.length>=2.5]; o+=[(q,v,'lijn') for q in klaar[i]]
    return o+[(q,v,'vlak' if 'Polygon' in q.geom_type else 'leuning') for q,v in vl if not q.is_empty],nr
def bewaar_randen(o):
    a=np.empty((len(o),3),object)
    for i,t in enumerate(o): a[i]=t
    np.save(f'{D}/steilrand.npy',a,allow_pickle=True)
class Afstand:
    """grondpunten vlak bij een muur meten hun hoogte op 0,9 m van die muur, aan hun eigen kant: zo blijft een keermuur een rechte sprong"""
    def __init__(s,vlakken,r=.9):
        R=[]
        for g in vlakken:
            for q in shapely.get_parts(g):
                if q.geom_type!='Polygon': continue
                q=shapely.geometry.polygon.orient(q,1)
                for k in [q.exterior,*q.interiors]: c=shapely.get_coordinates(k); R.append(np.column_stack([c[:-1],c[1:]]))
        a=np.concatenate(R) if R else np.zeros((0,4)); d=a[:,2:]-a[:,:2]; L=np.hypot(*d.T); a,d,L=a[L>.02],d[L>.02],L[L>.02]; s.a=a; s.n=np.column_stack([d[:,1],-d[:,0]])/L[:,None]; s.r=r; s.T=shapely.STRtree(shapely.linestrings(a.reshape(-1,2,2)))
    def __call__(s,xy):
        xy=np.asarray(xy,float); 
        if not len(xy): return xy
        (i,j),d=s.T.query_nearest(shapely.points(xy),max_distance=s.r,return_distance=True,all_matches=True)
        if not len(i): return xy
        a,n=s.a[j],s.n[j]; e=a[:,2:]-a[:,:2]; t=np.clip(((xy[i]-a[:,:2])*e).sum(1)/np.maximum((e*e).sum(1),1e-9),0,1); q=a[:,:2]+e*t[:,None]; v=xy[i]-q; b=np.where((d>.02)[:,None],v/np.maximum(d,1e-6)[:,None],n); b=np.where(((b*n).sum(1)<-.2)[:,None],n,b)
        o=xy.copy(); so=np.zeros((len(xy),2)); m=np.zeros(len(xy)); np.add.at(so,i,b); np.add.at(m,i,1); k=m>0; so[k]/=np.maximum(np.hypot(*so[k].T),1e-3)[:,None]; w=np.full(len(xy),9.); np.minimum.at(w,i,d); o[k]+=so[k]*(s.r-w[k])[:,None]; return o
def bouwsels(pack,quad,tris,dens,medcol,LB,cls,deck):
    dsm,=laad('dsm'); o=[]; W=[]; rng=np.random.default_rng(11); tel={}
    def raster(g):
        x0,y0,x1,y1=g.bounds; s=slice(max(0,int((Y1-y1)*2)-1),min(NY,int((Y1-y0)*2)+2)),slice(max(0,int((x0-X0)*2)-1),min(NX,int((x1-X0)*2)+2)); T_=from_origin(X0+s[1].start*.5,Y1-s[0].start*.5,.5,.5); sh=(s[0].stop-s[0].start,s[1].stop-s[1].start)
        if min(sh)<1: return None,None
        m=features.rasterize([(g.buffer(-.4) if g.area>12 and not g.buffer(-.4).is_empty else g,1)],out_shape=sh,transform=T_,all_touched=g.area<=12).astype(bool); return s,m
    def op(A,xy): return sample(A,xy[:,0],xy[:,1])
    def vlak(g,z,n,col,k):
        T=tris(g); T=T if n>0 else T[:,::-1]; xy=T.reshape(-1,2)
        if len(xy): o.append(pack(np.column_stack([xy,z(xy) if callable(z) else np.full(len(xy),z)]),np.tile([0,0,float(n)],(len(xy),1)),0,col,k))
    def zijden(g,z0,z1,col,k,bots=True):
        A,B,n=dens(g); f=lambda z,p:z(p) if callable(z) else np.full(len(p),z); a0,a1,b0,b1=f(z0,A),f(z1,A),f(z0,B),f(z1,B); o.append(pack(quad(A,B,a0,a1,b0,b1),np.repeat(np.column_stack([n,np.zeros(len(n))]),6,0),0,col,k))
        if bots: W.append(np.column_stack([A,B,np.minimum(a0,b0),np.maximum(a1,b1)]))
    def doos(g,z,top,wand,k,dak,kd,rand=.12): 
        lo=lambda p:op(LB,p)-.5; zijden(g,lo,top,wand,k); vlak(g,top,1,dak,kd)
        if rand and g.area>3:   # daktrim
            b=g.buffer(.05,join_style='mitre'); zijden(b,top-rand,top+.02,(70,70,72),MET,False); r=b.difference(g.buffer(-.06,join_style='mitre')); [vlak(q,top+.02,1,(70,70,72),MET) for q in shapely.get_parts(r) if q.geom_type=='Polygon' and q.area>.01]
    def paal(p,z0,z1,r,col,k,n=8):
        a=np.arange(n)*2*math.pi/n+math.pi/n; c=np.asarray(p)+np.column_stack([np.cos(a),np.sin(a)])*r; A,B=c,np.roll(c,-1,0); m=(A+B)/2-p; m/=np.hypot(*m.T)[:,None]; o.append(pack(quad(A,B,np.full(n,z0),np.full(n,z1),np.full(n,z0),np.full(n,z1)),np.repeat(np.column_stack([m,np.zeros(n)]),6,0),0,col,k))
        if r>.1: W.append(np.column_stack([A,B,np.full(n,z0),np.full(n,z1)]))
    def tel_(k): tel[k]=tel.get(k,0)+1
    # --- muren
    MX=ndi.gaussian_filter(ndi.maximum_filter(LB,7),1.2); MN=ndi.minimum_filter(LB,7); WAT=ndi.binary_dilation(np.asarray(cls)==17,iterations=4); WEG=ndi.binary_dilation(np.isin(cls,[1,2]),iterations=7)
    p_,g_=bgt('waterdeel'); groot=shapely.union_all([b for b in g_ if b.area>9000]).buffer(1.5); OUD=shapely.box(*PIJP.get('metselkade',(0,0,0,0))); BAKS=shapely.box(*PIJP.get('baksteenmuur',(0,0,0,0))); shapely.prepare(groot); dek_=ndi.binary_dilation(~np.isnan(np.asarray(laad('deck')[0])),iterations=6)   # langs grote wateren staat damwand, in het vak 'metselkade' uit pijplijn.json metselwerk
    for g,t in muurvlakken():
        g=g.simplify(.02); s,m=raster(g)
        if s is None or not m.any(): continue
        c=g.representative_point(); hi,lo=MX[s][m],MN[s][m]; stap=float(np.percentile(hi-lo,75)); par=float(np.percentile(dsm[s][m]-hi,35)); par=.9 if par>2.7 else max(.07,par); wa=WAT[s][m].mean()>.35
        if t=='kademuur' or wa: par=min(par,.16) if par<.5 else min(par,1.1)
        beton=(WEG[s][m].mean()>.4 and stap>1.1) or stap>2.6 or t=='kademuur' and rng.random()<.35; st=STEEN[int(rng.integers(len(STEEN)))]; col=(158,156,150) if beton else st; k=BET if beton else BAK
        if t=='kademuur': beton,st,k=(True,(158,156,150),BET) if dek_[s][m].mean()>.2 else (False,DAMW,MET) if groot.intersects(g) and not OUD.contains(c) else (beton,st,k); col=(158,156,150) if beton else st
        if BAKS.contains(c) and not dek_[s][m].mean()>.2 and k!=BAK: st=STEEN[int(rng.integers(len(STEEN)))]; col,k=st,BAK   # een oude stad heeft geen betonnen muren
        zt=float(np.median(hi))+par+.45 if t=='kademuur' else 1e9   # een kade is vlak: het talud onder een brug telt niet mee
        top=lambda p,q=par,z=zt:np.minimum(op(MX,p)+q,z); bod=lambda p,d=1.8 if wa else .5:op(MN,p)-d
        if par<.1 and stap<.35: vlak(g,lambda p:op(MX,p)+.05,1,(150,148,143),BET); tel_('strook'); continue
        zijden(g,bod,top,col,k,par+stap>.5); tel_('muur '+('beton' if beton else 'steen'))
        d=g.buffer(.035,join_style='mitre') if not beton else g   # deksteen
        if not beton: zijden(d,lambda p:top(p)-.015,lambda p:top(p)+.05,(156,153,146),BET,False)
        for q in shapely.get_parts(d):
            if q.geom_type=='Polygon': vlak(q,(lambda p,q_=.05 if not beton else 0.:top(p)+q_),1,(156,153,146),BET)
    # --- luifels, schuren, tanks
    from knip import plaza,noord; GU=shapely.union_all([shapely.make_valid(shapely.Polygon(noord(p))) for p,h,f in plaza()['gangen'].values() if f is not None])
    p,g=bgt('overigbouwwerk')
    for a,b in zip(p,g):
        t,pt=a.get('type'),a.get('plus_type') or ''; b=shapely.make_valid(b); b=max(shapely.get_parts(b),key=lambda q:q.area if q.geom_type=='Polygon' else 0)
        if b.geom_type!='Polygon' or b.area<1.5 or t=='bassin' or b.intersection(GU).area>.3*b.area or not binnen(b.centroid): continue
        b=shapely.geometry.polygon.orient(b.simplify(.04),1); s,m=raster(b)
        if s is None or not m.any(): continue
        grond=float(np.median(LB[s][m])); v=dsm[s][m]; v=v[np.isfinite(v)]; dk=deck[s][m]; dk=dk[np.isfinite(dk)]; grond=float(np.median(dk)) if len(dk)>.6*m.sum() else grond; h=float(np.median(v))-grond if len(v) else 0
        if h<1.2: h=float(np.percentile(v,85))-grond if len(v) else 0
        kleur=np.array(medcol(b)); dak=tuple(int(x) for x in np.clip(kleur,38,205)); L=2*b.area/max(b.length,.1)
        if t in('overkapping','open loods'):
            if h<1.7 or h>16: continue
            groot=b.area>120; dik=.62 if groot else .34 if b.area>30 else .2; top=grond+h; u=b.buffer(-.02); rand=(228,228,226) if groot else (92,94,96)
            vlak(b,top,1,dak,LEER); zijden(b,top-dik,top+.05,rand,MET,False); vlak(b,top-dik,-1,(206,205,200) if groot else (150,128,100),MET if groot else HOU)
            r=.17 if groot else .11 if h>3 else .055; stapp=8.5 if groot else 5. if h>2.9 else 2.8; inn=b.buffer(-(.9 if groot else .25)); P=[]
            for q in shapely.get_parts(inn if not inn.is_empty else b):
                if q.geom_type!='Polygon': continue
                c=shapely.get_coordinates(q.exterior.simplify(.25))[:-1]
                for i in range(len(c)):
                    d_=c[(i+1)%len(c)]-c[i]; l=np.hypot(*d_); k=max(1,round(l/stapp)); P+=[c[i]+d_*j/k for j in range(k)]
                if b.area>420:
                    x0,y0,x1,y1=q.bounds; P+=[np.array([x,y]) for x in np.arange(x0+9,x1-5,11) for y in np.arange(y0+9,y1-5,11) if q.buffer(-6).contains(shapely.Point(x,y))]
            Q=[]
            for c in P:
                r_,c_=int((Y1-c[1])*2),int((c[0]-X0)*2)
                if any(np.hypot(*(c-q))<1.6 for q in Q) or not(0<=r_<NY and 0<=c_<NX) or (cls[r_,c_] in(1,2,3,4,17,19) and not len(dk)): continue
                Q.append(c); z0=float(LB[r_,c_]) if not np.isfinite(deck[r_,c_]) or not len(dk) else float(deck[r_,c_]); 
                if top-z0>1.5: paal(c,z0-.3,top-dik+.02,r,(86,90,94) if groot else (120,122,124) if h>2.9 else (112,84,58),MET if groot or h>2.9 else HOU)
            tel_(t)
        elif t=='opslagtank':
            if h<1: continue
            top=grond+min(h,16); zijden(b,lambda q:op(LB,q)-.5,top,(222,224,222),MET); vlak(b,top,1,(196,198,196),MET)
            for z in np.arange(grond+2.4,top-.5,2.4): zijden(b.buffer(.045),z,z+.09,(188,190,190),MET,False); vlak(b.buffer(.045).difference(b),z+.09,1,(188,190,190),MET)
            zijden(b.buffer(.06),top-.16,top+.06,(120,124,126),MET,False); tel_(t)
        else:
            if not 1.1<h<14: 
                if h<=1.1 and t!='lage trafo': continue
                h=1.75 if t=='lage trafo' else 6
            if pt=='schuur': w,k=((112,82,56),HOU) if rng.random()<.62 else ((74,78,70),HOU) if rng.random()<.5 else (STEEN[int(rng.integers(5))],BAK)
            elif t=='lage trafo': w,k=((92,104,84),MET) if rng.random()<.5 else ((168,150,122),BAK)
            elif pt=='bunker': w,k=(138,134,126),BET
            else: w,k=(150,146,138),BET
            doos(b,None,grond+h,w,k,dak,LEER if pt!='bunker' else BET); tel_(pt or t)
    # --- gemalen, stuwen en sluisdelen
    p,g=bgt('kunstwerkdeel_vlak')
    for a,b in zip(p,g):
        if a.get('relatieve_hoogteligging') or a['type'] not in('gemaal','stuw','sluis') or b.area<.4: continue
        b=shapely.make_valid(b); s,m=raster(b)
        if s is None or not m.any(): continue
        v=dsm[s][m]; hi=float(np.median(MX[s][m])); z=float(np.nanpercentile(v,50)); wa=WAT[s][m].mean()>.3
        if a['type']=='gemaal':
            if z-hi>1.3 and b.area>4: doos(b,None,min(z,hi+6),STEEN[1],BAK,(70,70,72),LEER); tel_('gemaal')
            continue
        z=min(z,hi+1.2) if z>float(np.median(MN[s][m]))-.5 else hi; [(zijden(q,lambda p_:op(MN,p_)-2.5,z,(150,148,142),BET,True),vlak(q,z,1,(156,154,148),BET)) for q in shapely.get_parts(b) if q.geom_type=='Polygon' and q.area>.2]; tel_(a['type'])
    W=np.concatenate(W) if W else np.zeros((0,6)); np.save(f'{D}/uit_bouwsel.npy',W.astype('<f4')); print('bouwsels',tel,'driehoeken',sum(map(len,o))//3,'botslijnen',len(W)); return o
