"""Stap 7: alles samenvoegen tot spelbestanden. Per 250 m een los tegelbestand (grond, panden, muren, hekken, struiken, hoogte en ondergrond)
en daarnaast de basis die altijd in het geheugen staat (grove kaart, water, verre panden, bomen, wegennet).

Getallen worden per kolom als verschil met het vorige punt bewaard en in losse bytevlakken gezet; dat pakt met gzip ruim twee keer zo klein in.
Het uitpakken staat in game/engine/wereld/tegel.js en de map tegel."""
from rasters import *; import pickle,gzip,json,sys
from multiprocessing import Pool
def vlak16(a):
    """i16-kolommen -> verschil, laag en hoog bytevlak"""
    a=np.asarray(a)
    if not a.size: return b''
    a=a.reshape(len(a),-1).astype('<i2').view('<u2'); d=np.diff(a,axis=0,prepend=np.zeros((1,a.shape[1]),'<u2')).astype('<u2'); z=((d<<1)^np.where(d&0x8000,0xffff,0).astype('<u2')).astype('<u2'); return b''.join((z[:,i]&255).astype('u1').tobytes()+(z[:,i]>>8).astype('u1').tobytes() for i in range(a.shape[1]))
def vlak24(a):
    """grotere getallen (cm over het hele gebied) -> verschil in drie bytevlakken"""
    a=np.asarray(a,np.int64)
    if not a.size: return b''
    a=a.reshape(len(a),-1); d=np.diff(a,axis=0,prepend=np.zeros((1,a.shape[1]),np.int64)); z=(d<<1)^(d>>63); return b''.join(((z[:,i]>>s)&255).astype('u1').tobytes() for i in range(a.shape[1]) for s in(0,8,16))
def vlak8(a):
    a=np.asarray(a)
    if not a.size: return b''
    a=a.reshape(len(a),-1).astype('u1'); d=np.diff(a,axis=0,prepend=np.zeros((1,a.shape[1]),'u1')).astype('u1'); return b''.join(d[:,i].tobytes() for i in range(a.shape[1]))
def rij(ix):
    """indexen als afstand tot het hoogste tot dan toe gebruikte punt"""
    ix=ix.astype(np.int64); h=np.maximum.accumulate(np.r_[-1,ix[:-1]])+1; c=h-ix; assert c.min()>=0; return b''.join(((c>>s)&255).astype('u1').tobytes() for s in(0,8,16))
class Pak:
    def __init__(s,**h): s.h=dict(h,s={}); s.b=[]; s.n=0
    def add(s,naam,b,*meta): s.h['s'][naam]=[s.n,len(b),*meta]; s.b.append(b); s.n+=len(b)
    def bytes(s): j=json.dumps(s.h,separators=(',',':')).encode(); return np.uint32(len(j)).tobytes()+j+b''.join(s.b)
def gzw(fn,b): c=gzip.compress(b,9,mtime=0); open(f'{OUT}/{fn}','wb').write(c); return len(c)
def mesh(p,naam,m,dt,i16,u8):
    v=np.frombuffer(m[0],dt); ix=np.frombuffer(m[1],'<u4'); a=v.view('u1').reshape(len(v),-1); b=b''
    for o,k in i16: b+=vlak16(a[:,o:o+2*k].copy().view('<i2').reshape(-1,k))
    for o,k in u8: b+=vlak8(a[:,o:o+k])
    p.add(naam,b+rij(ix),len(v),len(ix))
GR=np.dtype([('p','<i2',4),('n','i1',4),('c','u1',4)]); PA=np.dtype([('p','<i2',4),('n','i1',4),('u','<u2',4),('s','u1',4)])
def raster(A,ix,iy,res,rand,nod=None):
    """stuk raster van een tegel, rij 0 = noord, met een rand van buurpixels"""
    k=round(CH/res); c0=round((ix*CH-X0)/res)-rand; r0=round((Y1-(iy+1)*CH)/res)-rand; m=k+2*rand; r=np.clip(np.arange(r0,r0+m),0,A.shape[0]-1); c=np.clip(np.arange(c0,c0+m),0,A.shape[1]-1); return A[np.ix_(r,c)]
def tegel(a):
    ix,iy=a; ox,oy=(ix+.5)*CH,(iy+.5)*CH; p=Pak(ix=ix,iy=iy); k=(ix,iy); t={}
    if k in GD['grond']: mesh(p,'grond',GD['grond'][k],GR,[(0,3)],[(8,8)])
    if k in PD['near']: mesh(p,'pand',PD['near'][k],PA,[(0,4),(12,4)],[(8,4),(20,4)])
    if k in PD['segs']: s=PD['segs'][k].astype('f8'); s=np.round((s-[ox,oy,ox,oy,0,0])*100); p.add('muur',vlak16(np.clip(s,-32767,32767)),len(s))
    h=HK.get(k)
    if h is not None: p.add('hek',vlak16(np.clip(np.round(np.column_stack([(h[:,[0,1,2,3,4,5,6]]-[ox,oy,0,ox,oy,0,0])*100,h[:,7]])),-32767,32767)),len(h))
    s=ST.get(k)
    if s is not None: q=np.column_stack([np.round((s['p'][:,0]/20.-ox)*50),np.round((s['p'][:,1]/20.-oy)*50),s['p'][:,2]]); p.add('struik',vlak16(q)+vlak8(np.column_stack([s['h'],s['k']])),len(s))
    p.add('klas',raster(CL_,ix,iy,.5,0).tobytes()); q=raster(TOP_,ix,iy,.5,0)
    if q.any(): p.add('top',q.tobytes())
    p.add('hoogte',vlak16(raster(T2,ix,iy,2.,1).reshape(-1,1))); q=raster(D1,ix,iy,1.,1)
    if (q>-32768).any(): p.add('dek',vlak16(q.reshape(-1,1)))
    return k,gzw(f't/{ix}_{iy}.bin',p.bytes()),{n:v[1] for n,v in p.h['s'].items()}
def per_tegel(x,y): return np.floor(np.asarray(x)/CH).astype(int),np.floor(np.asarray(y)/CH).astype(int)
def groep(a,x,y):
    i,j=per_tegel(x,y); k=(i+500)*1000+j+500; o=np.argsort(k,kind='stable'); u,s=np.unique(k[o],return_index=True); s=[*s,len(o)]; return {(int(q//1000)-500,int(q%1000)-500):a[o[s[n]:s[n+1]]] for n,q in enumerate(u)}
def snoei(t,W):
    """kronen inkorten waar ze door een gevel zouden groeien"""
    S=shapely.linestrings(np.stack([W[:,:2],W[:,2:4]],1)); T=shapely.STRtree(S); d=np.full(len(t),99.); i,dd=T.query_nearest(shapely.points(t['p'][:,:2]/20.),max_distance=9,return_distance=True,all_matches=False); d[i[0]]=dd; mx=np.maximum(d*1.05,.9); n=t['r']/30.>mx; t=t.copy(); t['r'][n]=np.clip(mx[n]*30,1,255); print('bomen',len(t),'ingekort',int(n.sum()),'weg',int((d<=.45).sum())); return t[d>.45]
if __name__=='__main__':
    import time,glob; t0=time.time(); os.makedirs(f'{OUT}/t',exist_ok=True); GD=pickle.load(open(f'{D}/uit_grond.pkl','rb')); PD=pickle.load(open(f'{D}/uit_panden_open.pkl','rb')); O_=pickle.load(open(f'{D}/uit_objecten.pkl','rb')); U_,W=O_['UIT'],O_['W']
    CL_,TOP_,terr,deck=laad('full','topc','terr','deck'); te4=np.asarray(terr).reshape(NY//4,4,NX//4,4); we4=np.isin(np.asarray(CL_),[1,2,3,4,7,19]).reshape(NY//4,4,NX//4,4); nw=we4.sum((1,3)); T2=np.round(np.where(nw>3,(te4*we4).sum((1,3))/np.maximum(nw,1),te4.mean((1,3)))*100).astype('<i2');   # op de rand telt de hoogte van de weg
    q=np.asarray(deck).reshape(NY//2,2,NX//2,2)
    import warnings; warnings.simplefilter('ignore'); D1=np.nanmean(q,axis=(1,3)); D1=np.where(np.isnan(D1),-32768,np.round(D1*100)).astype('<i2')
    gevel=np.concatenate(list(PD['segs'].values())).astype(float); w=np.concatenate([np.load(f'{D}/uit_tunnelwand.npy'),np.load(f'{D}/uit_bouwsel.npy')]); w=w[np.hypot(w[:,2]-w[:,0],w[:,3]-w[:,1])>.02]
    for k,v in groep(w,(w[:,0]+w[:,2])/2,(w[:,1]+w[:,3])/2).items(): PD['segs'][k]=np.concatenate([np.asarray(PD['segs'][k]),v]) if k in PD['segs'] else v
    h=U_['hekken']; HK=groep(h,(h[:,0]+h[:,3])/2,(h[:,1]+h[:,4])/2); s=U_['struiken']; ST=groep(s,s['p'][:,0]/20.,s['p'][:,1]/20.)
    ks=sorted(k for k in set(GD['grond'])|set(PD['near']) if X0//CH<=k[0]<X1//CH and Y0//CH<=k[1]<Y1//CH); print('ingelezen',round(time.time()-t0),'tegels',len(ks),flush=True)
    for f in glob.glob(f'{OUT}/t/*.bin'): os.remove(f)
    with Pool(4) as p: R_=list(p.imap_unordered(tegel,ks))
    tot=sum(r[1] for r in R_); print('tegels samen',round(tot/1e6,1),'MB, grootste',max(r[1] for r in R_),{n:round(sum(r[2].get(n,0) for r in R_)/1e6,1) for n in('grond','pand','muur','hek','struik','klas','top','hoogte','dek')},round(time.time()-t0),flush=True)
    # --- basis: grove kaart (2 m) en hoogte (10 m), water, bomen
    f=np.asarray(CL_); tp=np.asarray(TOP_); m=np.where(tp>0,tp,f); k=m.reshape(NY//4,4,NX//4,4); pri=np.zeros(32,'u1'); pri[[1,2,3,4,17,18,19]]=[9,8,7,7,6,5,9]; b=k[:,1,:,1].copy()
    for i in range(4):
        for j in range(4): c=k[:,i,:,j]; w=pri[c]>pri[b]; b[w]=c[w]
    if not os.path.exists(GRENS_PAD):   # de stad loopt tot de rand van de kaart: daarbuiten herhaalt het spel de buitenste strook, dus die moet gras zijn (anders lopen wegen en water als strepen tot de horizon)
        for s in(np.s_[0,:],np.s_[-1,:],np.s_[:,0],np.s_[:,-1]): b[s]=CLS['grass']
    te=np.asarray(terr).reshape(NY//20,20,NX//20,20); wa=(f==17).reshape(NY//20,20,NX//20,20); g=np.where(wa.mean((1,3))>.02,te.min((1,3))-1.6,te.mean((1,3)))
    if not os.path.exists(GRENS_PAD):   # zelfde reden: buiten de kaart loopt het land vlak door, zonder geulen en dijken tot de horizon
        r_=np.r_[g[0],g[-1],g[:,0],g[:,-1]]; w_=wa.mean((1,3)); d_=np.r_[w_[0],w_[-1],w_[:,0],w_[:,-1]]<=.02; m_=float(np.median(r_[d_] if d_.any() else r_))
        for s in(np.s_[0,:],np.s_[-1,:],np.s_[:,0],np.s_[:,-1]): g[s]=m_
    lus=lambda g:[[round(x),round(-y)] for x,y in shapely.get_coordinates(max(shapely.get_parts(g),key=lambda q:q.area).exterior)[:-1]]
    p=Pak(venster=[X0,-Y1,X1-X0,Y1-Y0],tegel=CH,tegels=[list(k) for k in ks],grens=lus(GRENS),speel=lus(SPEEL)); p.add('kaart',b.tobytes(),NX//4); p.add('hoogte',vlak16(np.round(g*100).reshape(-1,1)),NX//20)
    x_,y_=np.meshgrid(np.arange(X0+12.5,X1,25),np.arange(Y1-12.5,Y0,-25)); q=shapely.points(x_,y_); d_=shapely.distance(SPEEL.boundary,q)*np.where(shapely.contains(SPEEL,q),1,-1); p.add('rand',vlak16(np.round(d_).reshape(-1,1)),d_.shape[1])   # meters tot de rand van het speelgebied, binnen is plus
    t=snoei(U_['bomen'],gevel); G_=groep(t,t['p'][:,0]/20.,t['p'][:,1]/20.); L=[]; n=0; o=[]
    for k in sorted(G_): L.append([*k,n,len(G_[k])]); n+=len(G_[k]); o.append(G_[k])
    t=np.concatenate(o or [t]); mx=float(np.abs(t['p'][:,:2]).max(initial=0)); bs=8 if mx*.4<32000 else (2 if mx*.1<32000 else 1); assert mx*(bs/20.)<32767; p.add('boom',vlak16(np.column_stack([np.round(t['p'][:,:2]*(bs/20.)),t['p'][:,2]]))+vlak8(np.column_stack([t['h'],t['r'],t['k'],t['c']])),len(t)); p.h['bomen']=L   # schaal 8 (tot 4 km), 2 (tot 16 km) of 1 (tot 32 km)
    if bs!=8: p.h['boomSchaal']=bs
    print('basis',gzw('basis.bin',p.bytes()))
    p=Pak(b=[]); vs=[]; xs=[]
    for k,m in sorted(GD['water'].items()): v=np.frombuffer(m[0],'<i2').reshape(-1,4)[:,:3]; ix=np.frombuffer(m[1],'<u4'); p.h['b'].append([*k,len(v),len(ix)]); vs.append(vlak16(v)); xs.append(rij(ix))
    p.add('water',b''.join(a+b for a,b in zip(vs,xs))); print('water',gzw('water.bin',p.bytes()))
    # --- verre panden in blokken van 1250 m
    V={}
    for k,m in PD['far'].items(): V.setdefault((k[0]//5,k[1]//5),[]).append((k,m))
    tot=0
    for f in glob.glob(f'{OUT}/ver_*.bin'): os.remove(f)
    for q,l in sorted(V.items()):
        p=Pak(b=[]); 
        for k,m in sorted(l,key=lambda x:x[0]): p.h['b'].append(list(k)); mesh(p,f'{k[0]}_{k[1]}',m,PA,[(0,4),(12,4)],[(8,4),(20,4)])
        tot+=gzw(f'ver_{q[0]}_{q[1]}.bin',p.bytes())
    W['ver']=[list(q) for q in sorted(V)]; print('verre panden',len(V),'blokken',tot)
    a=U_['geparkeerd'].astype(float); a=a[np.lexsort((np.floor(a[:,1]/60),np.floor(a[:,0]/60)))]; p=Pak(); p.add('auto',vlak24(np.round(a[:,:2]*100))+vlak16(np.column_stack([np.round(a[:,2]*100),np.round(((a[:,3]+math.pi)%(2*math.pi)-math.pi)/math.pi*32767)])),len(a)); gzw('parked.bin',p.bytes()); print('geparkeerd',len(U_['geparkeerd'])); 
    # --- wegennet en straatmeubilair
    E=W.pop('edges'); q=[np.array(e['p']).reshape(-1,3) for e in E]; P=np.concatenate(q); assert max(max(e['a'],e['b'],e['n']) for e in E)<65536; p=Pak(); p.add('weg',vlak16(np.array([[e['a'],e['b'],e['n'],len(x)] for e,x in zip(E,q)]).astype('<u2').view('<i2'))+vlak8(np.array([[e['k'],e['o']] for e in E])),len(E)); R_=np.concatenate([np.asarray(e.get('w',[2.5]*len(x)),float) for e,x in zip(E,q)]); p.add('punt',vlak24(np.round(P[:,:2]*100))+vlak16(np.round(P[:,2:]*100))+vlak8(np.clip(np.round(R_*50),0,255).astype('u1')[:,None]),len(P))
    F={n:l for n,l in W.pop('items').items() if l}; W['bordnamen']=nm=sorted({x[4] for x in F.get('naam',[])}); W['soorten']=list(F)
    for n,l in F.items():
        a=np.array([x[:4] for x in l],float); o=np.lexsort((np.floor(a[:,1]/60),np.floor(a[:,0]/60))); a=a[o]; b=vlak24(np.round(a[:,:2]*100))+vlak16(np.column_stack([np.round(a[:,2]*100),np.round(((a[:,3]+math.pi)%(2*math.pi)-math.pi)/math.pi*32767)]))
        if n=='naam': b+=vlak16(np.array([nm.index(l[i][4]) for i in o]))
        p.add('i_'+n,b,len(a))
    print('net en meubilair',gzw('net.bin',p.bytes())); json.dump(W,open(f'{OUT}/world.json','w'),separators=(',',':'),ensure_ascii=False); print('world.json',os.path.getsize(f'{OUT}/world.json'))
    print('klaar',round(time.time()-t0))
