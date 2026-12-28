"""Stap 2: grondvlakken als geometrie: BGT-vlakken, opgeknipt in 12 m-cellen, met stoepranden, brugdekken en markeringen."""
from rasters import *; import pickle
from ground_uniek import uniek
from multiprocessing import Pool
V=pickle.load(open(f'{D}/vec.pkl','rb')); G=dict(zip(('land','deck','cls','ndsm','topc','deckf','full','tun'),laad('land','deck','cls','ndsm','topc','deckf','full','tun')))
O=luchtfoto()
# rond tunnels bestaan twee hoogtes naast elkaar: het maaiveld (LB) en de tunnelvloer (VL)
LB=np.array(G['land']); VL=LB.copy()
def venster(g,pad): x0,y0,x1,y1=g.bounds; return slice(max(0,int((Y1-y1)*2)-pad),min(NY,int((Y1-y0)*2)+pad+1)),slice(max(0,int((x0-X0)*2)-pad),min(NX,int((x1-X0)*2)+pad+1))
for g in V['tun']: s=venster(g,8); m=G['tun'][s]>0; a=np.array(G['land'][s]); LB[s]=np.where(m,fill(np.where(m,np.nan,a)),LB[s]); VL[s]=np.where(m,a,fill(np.where(m,a,np.nan))) if m.any() else VL[s]
def medcol(g):
    x0,y0,x1,y1=g.bounds; c0=max(0,int((x0-X0)*2));c1=min(NX,int((x1-X0)*2)+2); r0=max(0,int((Y1-y1)*2)); r1=min(NY,int((Y1-y0)*2)+2)
    if c1<=c0 or r1<=r0: return (128,128,128)
    m=features.rasterize([(g,1)],out_shape=(r1-r0,c1-c0),transform=from_origin(X0+c0*.5,Y1-r0*.5,.5,.5),all_touched=True).astype(bool)
    q=O[r0:r1,c0:c1][m].astype(float)
    if len(q)<3: return (128,128,128)
    l=q.sum(1); lo,hi=np.percentile(l,[45,88]); s=q[(l>=lo)&(l<=hi)]   # zonder schaduw en witte auto's
    return tuple(np.clip(np.median(s if len(s) else q,0),0,255).astype(int))
def angle(g):
    r=np.array(g.minimum_rotated_rectangle.exterior.coords) if g.minimum_rotated_rectangle.geom_type=='Polygon' else np.zeros((4,2)); e=r[1:3]-r[:2]; k=e[np.argmax(np.hypot(*e.T))] if len(e) else (1,0)
    return int((math.atan2(k[1],k[0])%math.pi)/math.pi*255)
C=12.0
def tris(g):
    """trianguleer per cel -> (n,3,2)"""
    x0,y0,x1,y1=g.bounds; out=[]
    xs=np.arange(math.floor(x0/C),math.floor(x1/C)+1)*C; ys=np.arange(math.floor(y0/C),math.floor(y1/C)+1)*C
    if len(xs)*len(ys)==1: P=[g]
    else:
        X,Y=np.meshgrid(xs,ys); B=shapely.box(X.ravel(),Y.ravel(),X.ravel()+C,Y.ravel()+C); shapely.prepare(g); B=B[shapely.intersects(g,B)]; ins=shapely.contains(g,B)
        P=list(B[ins])+list(shapely.intersection(g,B[~ins]))
    P=shapely.get_parts(np.array(P,dtype=object)); P=P[shapely.get_type_id(P)==3]; P=P[shapely.area(P)>1e-4]
    if not len(P): return np.zeros((0,3,2))
    T=shapely.get_parts(shapely.constrained_delaunay_triangles(P)); T=T[shapely.area(T)>1e-6]
    c=shapely.get_coordinates(T).reshape(-1,4,2)[:,:3]
    u,v=c[:,1]-c[:,0],c[:,2]-c[:,0]; a=u[:,0]*v[:,1]-u[:,1]*v[:,0]; f=a<0; c[f]=c[f][:,::-1]; return c
# keermuren: aan elke kant geldt de hoogte van die kant
from bouwsels import muurvlakken,Afstand,bouwsels
def _stap():
    q=[g for g,t in muurvlakken()]; o=[]
    for g in q:
        c=shapely.get_coordinates(shapely.segmentize(g.boundary,1.5)); s=venster(g,4); a=LB[s]
        if not a.size: continue   # muur net buiten het venster
        e=ndi.maximum_filter(a,7)-ndi.minimum_filter(a,7); r=np.clip(((Y1-c[:,1])*2).astype(int)-s[0].start,0,a.shape[0]-1); k=np.clip(((c[:,0]-X0)*2).astype(int)-s[1].start,0,a.shape[1]-1)
        if np.percentile(e[r,k],70)>.55: o.append(g)
    print('keermuren',len(o),'van',len(q)); return Afstand(o)
AF=_stap()
def hz(xy,lvl):   # niveau -1 = tunnelvloer
    if lvl==0: xy=AF(xy)
    return sample(G['deckf'] if lvl>0 else VL if lvl<0 else LB,xy[:,0],xy[:,1])
def hoogte(g,cl,lvl):
    """hoogte van een vlak; perrons houden hun hoogte tot aan de rand"""
    if cl!=20: return lambda p:hz(p,lvl)
    s=venster(g,6); K=(G['topc'] if lvl>0 else G['cls'])[s]==20
    if not K.any(): return lambda p:hz(p,lvl)
    A=fill(np.where(K,(G['deckf'] if lvl>0 else LB)[s],np.nan).astype('f4')); return lambda p:ndi.map_coordinates(A,[(Y1-p[:,1])*2-.5-s[0].start,(p[:,0]-X0)*2-.5-s[1].start],order=1,mode='nearest')
def nrm(xy,lvl):
    A=G['deckf'] if lvl>0 else VL if lvl<0 else LB; e=1.5
    dx=(sample(A,xy[:,0]+e,xy[:,1])-sample(A,xy[:,0]-e,xy[:,1]))/(2*e); dy=(sample(A,xy[:,0],xy[:,1]+e)-sample(A,xy[:,0],xy[:,1]-e))/(2*e)
    n=np.stack([-dx,-dy,np.ones(len(dx))],1)
    if lvl==0 and len(xy):   # vlak naast een keermuur telt de helling over de muur heen niet mee
        i=AF.T.query(shapely.points(xy),predicate='dwithin',distance=2.1)[0]; n[i]=(0,0,1)
    return n/np.linalg.norm(n,axis=1)[:,None]
def pack(xyz,n,ang,col,cls):
    k=len(xyz); a=np.zeros(k,dtype=[('p','<f4',3),('n','i1',4),('c','u1',4)]); a['p']=xyz; a['n'][:,:3]=np.round(n*127); a['n'][:,3]=ang//2 if np.isscalar(ang) else ang//2; a['c'][:,:3]=col; a['c'][:,3]=cls; return a
RD=np.isin(G['cls'],[1,2,3,4,7,8,9,19]); RT=np.asarray(G['topc'])==19; WT=G['cls']==17; DK99=np.nan_to_num(np.asarray(G['deck']),nan=-99)
def at(M,p):
    c=np.clip(((p[:,0]-X0)*2).astype(int),0,NX-1); r=np.clip(((Y1-p[:,1])*2).astype(int),0,NY-1); return M[r,c]
def dens(g):
    """randsegmenten (a,b,buiten-normaal), max 4 m"""
    A=[];B=[]
    for p in shapely.get_parts(g):
        p=shapely.geometry.polygon.orient(p,1)
        for r in [p.exterior,*p.interiors]:
            c=shapely.get_coordinates(shapely.segmentize(r,4.0)); A.append(c[:-1]);B.append(c[1:])
    A=np.concatenate(A);B=np.concatenate(B); d=B-A; L=np.hypot(*d.T); k=L>1e-3; A,B,d,L=A[k],B[k],d[k],L[k]; n=np.stack([d[:,1],-d[:,0]],1)/L[:,None]; return A,B,n
def quad(A,B,za0,za1,zb0,zb1):  # za0 = onder bij A, za1 = boven bij A
    f=lambda P,z:np.column_stack([P,z]); a,b,c,d=f(A,za0),f(B,zb0),f(B,zb1),f(A,za1); return np.stack([a,b,c,a,c,d],1).reshape(-1,3)
def one(i):
    g,cl,lvl,name=V['P'][i]
    if cl==17 or name=='scheiding_vlak': return None
    g=shapely.make_valid(g)
    if name=='tunnel': lvl=-1
    zak=.05 if name=='rest' else 0.
    col=medcol(g); ang=angle(g); T=tris(g); H=hoogte(g,cl,lvl); D_=.55 if cl==20 else .2
    if not len(T): return None
    xy=T.reshape(-1,2); z=H(xy)+OFFS[cl]-zak; out=[pack(np.column_stack([xy,z]),nrm(xy,lvl) if cl!=20 else np.tile([0,0,1.],(len(xy),1)),ang,col,cl)]
    if name=='rest': return np.concatenate(out),i
    if lvl==0 or cl==20:
        if cl not in(1,2,3,4,7,8,9,19):
            A,B,n=dens(g); M=(A+B)/2+n*.45; r=at(RT if lvl>0 else RD,M); w=at(WT,M)&(lvl<=0)
            if r.any():   # stoeprand: voorkant + bovenkant van 12 cm
                a,b,m=A[r],B[r],n[r]; za=H(a)+OFFS[cl]+.012; zb=H(b)+OFFS[cl]+.012; za[:]+=max(0,-OFFS[cl])
                q=quad(a,b,za-D_,za,zb-D_,zb); out.append(pack(q,np.repeat(np.column_stack([m,np.zeros(len(m))]),6,0),0,(150,148,143),24))
                ia,ib=a-m*.13,b-m*.13; f=lambda P,z_:np.column_stack([P,z_]); t=np.stack([f(a,za),f(b,zb),f(ib,zb),f(a,za),f(ib,zb),f(ia,za)],1).reshape(-1,3)
                out.append(pack(t,np.tile([0,0,1.],(len(t),1)),0,(150,148,143),24))
            # opsluitband: smalle betonrand tussen groen en bestrating
            if lvl==0 and cl in(10,11,12,13,16):
                u=np.isin(at(G['cls'],M),(5,6,14,15))&~r
                if u.any():
                    a,b,m=A[u],B[u],n[u]; d=max(OFFS[cl],OFFS[5])+.014; za,zb=H(a)+d,H(b)+d; ia,ib=a-m*.085,b-m*.085; f=lambda P,z_:np.column_stack([P,z_]); t=np.stack([f(a,za),f(b,zb),f(ib,zb),f(a,za),f(ib,zb),f(ia,za)],1).reshape(-1,3); out.append(pack(t,np.tile([0,0,1.],(len(t),1)),0,(146,144,138),24))
        else: 
            A,B,n=dens(g); w=at(WT,(A+B)/2+n*.45)
        if w.any():
            a,b,m=A[w],B[w],n[w]; za=hz(a,0)+OFFS[cl]; zb=hz(b,0)+OFFS[cl]; q=quad(a,b,za-2.2,za,zb-2.2,zb); out.append(pack(q,np.repeat(np.column_stack([m,np.zeros(len(m))]),6,0),0,(92,84,72),25))
    return np.concatenate(out),i
def lines_to_quads(L,w,z=.012,cl=26,col=(232,232,228),lvl=0):
    o=[]
    for l in L:
        c=shapely.get_coordinates(shapely.segmentize(l,3.0))
        if len(c)<2: continue
        d=c[1:]-c[:-1]; n=np.stack([-d[:,1],d[:,0]],1)/np.maximum(np.hypot(*d.T),1e-6)[:,None]*w/2; a,b=c[:-1],c[1:]
        q=np.stack([a-n,b-n,b+n,a-n,b+n,a+n],1).reshape(-1,2); 
        dk=at(DK99,q)
        zz=np.where((dk>-90)&(lvl>0),hz(q,1),hz(q,0))-.10+z; o.append(pack(np.column_stack([q,zz]),np.tile([0,0,1.],(len(q),1)),0,col,cl))
    return o
class Tiled:
    """grote polygoon in tegels van 60 m, zodat knippen per lijn snel is"""
    def __init__(s,g):
        X,Y=np.meshgrid(np.arange(X0-20,X1+20,60.),np.arange(Y0-20,Y1+20,60.)); b=shapely.box(X.ravel(),Y.ravel(),X.ravel()+60,Y.ravel()+60); g=shapely.make_valid(g); s.q=[]
        parts=shapely.get_parts(g); t=shapely.STRtree(parts); i,j=t.query(b,predicate='intersects'); c=shapely.intersection(b[i],parts[j]); s.q=c[~shapely.is_empty(c)]; s.t=shapely.STRtree(s.q)
    def cut(s,l):
        k=s.t.query(l,predicate='intersects')
        if not len(k): return shapely.LineString()
        r=shapely.union_all(shapely.intersection(s.q[k],l)); 
        return shapely.line_merge(r) if r.geom_type=='MultiLineString' else r
def markings():
    import pyarrow.parquet as pq; o=[]
    for lvl in(0,1):
        hoog=lambda p:p[2]>0 and p[3][-1]!='!'; reg=[p for p in V['P'] if p[1]==1 and p[3].startswith('wegdeel') and hoog(p)==(lvl>0)]
        A=shapely.union_all([p[0].buffer(.02) for p in reg])
        cyc=shapely.union_all([p[0].buffer(.02) for p in V['P'] if p[1]==3 and hoog(p)==(lvl>0)])
        S=pq.read_table(f'{D}/segment.parquet').to_pylist(); wide=A.buffer(-2.6).buffer(2.4); cycin=Tiled(cyc.buffer(-.8)); wide=Tiled(wide)
        big=[]
        for s in S:
            if s['subtype']!='road': continue
            g=to_local(shapely.from_wkb(s['geometry']))
            if not binnen(g): continue
            f=[x for x in (s.get('road_flags') or [])]; fl=set(sum([list(x['values'] or []) for x in f],[])); isb='is_bridge' in fl
            one_=any((a.get('access_type')=='denied' and (a.get('when') or {}).get('heading')) for a in (s.get('access_restrictions') or []))
            if (lvl>0)!=isb: 
                if lvl>0: continue
            if s['class'] in('primary','secondary','tertiary','unclassified','residential'):
                c=wide.cut(g)
                if s['class'] in('primary','secondary'): big.append(g)
                if not one_:
                    for p in shapely.get_parts(c):
                        if p.geom_type=='LineString' and p.length>8:
                            q=[shapely.ops.substring(p,t,min(t+3,p.length)) if False else shapely.line_interpolate_point(p,[t,min(t+1.5,p.length),min(t+3,p.length)]) for t in np.arange(3,p.length-3,9 if s['class']!='residential' else 6)]
                            o+=lines_to_quads([shapely.LineString(x) for x in q],.10 if s['class'][0]!='s' else .15,lvl=lvl)
            if s['class'] in('cycleway',):
                for p in shapely.get_parts(cycin.cut(g)):
                    if p.geom_type=='LineString' and p.length>6:
                        q=[shapely.line_interpolate_point(p,[t,min(t+.75,p.length)]) for t in np.arange(1,p.length-1,3.2)]; o+=lines_to_quads([shapely.LineString(x) for x in q],.08,z=.045,lvl=lvl)
        if big:   # doorgetrokken kantlijnen op de hoofdwegen
            near=shapely.union_all(big).buffer(9); e=shapely.intersection(A.buffer(-.28).boundary,near)
            o+=lines_to_quads([l for l in shapely.get_parts(shapely.line_merge(e) if e.geom_type!='LineString' else e) if l.length>4],.13,lvl=lvl)
    I=pq.read_table(f'{D}/infrastructure.parquet').to_pylist(); road=Tiled(shapely.union_all([p[0].buffer(.02) for p in V['P'] if p[1] in(1,2) and p[2]==0 and p[3]=='wegdeel']))
    rl=[to_local(shapely.from_wkb(s['geometry'])) for s in S if s['subtype']=='road' and s['class'] in('primary','secondary','tertiary','unclassified','residential','living_street')]; tr=shapely.STRtree(rl); nz=0
    for x in I:
        if x['class']!='crossing': continue
        t=dict(x.get('source_tags') or []); 
        if not('zebra' in str(t) or t.get('crossing') in('marked','uncontrolled')): continue
        p=to_local(shapely.from_wkb(x['geometry'])); 
        if not binnen(p): continue
        l=rl[tr.nearest(p)]; s=shapely.line_locate_point(l,p); a,b=shapely.get_coordinates(shapely.line_interpolate_point(l,[max(0,s-1),min(l.length,s+1)])); d=b-a
        if np.hypot(*d)<.1: continue
        d/=np.hypot(*d); n=np.array([-d[1],d[0]]); c=np.array([p.x,p.y]); nz+=1
        for k in np.arange(-7,7.01,1.0):
            st=shapely.LineString([c+n*k-d*1.9,c+n*k+d*1.9]); q=road.cut(st)
            if q.length>2.5 and q.geom_type=='LineString': o+=lines_to_quads([q],.5)
    print('zebra',nz,'markeringen',len(o)); return o
def decks():
    """zijkanten, onderkant en leuningen van dekken; pijlers"""
    o=[]; U=shapely.union_all([p[0].buffer(.03) for p in V['P'] if p[2]>0]); rail=[]
    for g in shapely.get_parts(U):
        if g.area<6: continue
        T=tris(g); xy=T[:,::-1].reshape(-1,2); z=hz(xy,1)-.95; o.append(pack(np.column_stack([xy,z]),np.tile([0,0,-1.],(len(xy),1)),0,(150,148,144),27))
        A,B,n=dens(g); zA,zB=hz(A,1),hz(B,1); lo=hz((A+B)/2+n*.8,0); vlak=(np.abs(hz((A+B)/2,1)-lo)<.6)&~at(WT,(A+B)/2+n*.8); up=np.where(vlak,-.25,.06); o.append(pack(quad(A,B,zA-1,zA+up,zB-1,zB+up),np.repeat(np.column_stack([n,np.zeros(len(n))]),6,0),0,(158,156,150),27))
        out=(A+B)/2+n*.8; drop=hz((A+B)/2,1)-hz(out,0); k=((drop>1.2)|(at(WT,out)))&(at(DK99,out)<-90)
        for a,b,za,zb,m in zip(A[k],B[k],zA[k],zB[k],n[k]): rail.append((*(a-m*.15),za,*(b-m*.15),zb))
    p,g=bgt('overbruggingsdeel'); np_=0
    for a,b in zip(p,g):
        if a.get('type_overbruggingsdeel') in('pijler','landhoofd','pyloon','sloof'):
            c=b.centroid; zt=float(hz(np.array([[c.x,c.y]]),1)[0])-.9
            A,B,n=dens(b); za,zb=sample(G['land'],A[:,0],A[:,1])-1.5,sample(G['land'],B[:,0],B[:,1])-1.5
            if zt-za.min()>1.5 and zt-za.min()<12: o.append(pack(quad(A,B,za,np.full(len(A),zt),zb,np.full(len(A),zt)),np.repeat(np.column_stack([n,np.zeros(len(n))]),6,0),0,(150,148,144),27)); np_+=1
    W=[]   # tunnelwanden, ook als botsingslijn
    for g in V['tun']:
        s=venster(g,2); m=G['tun'][s]>0
        if not m.any() or (G['topc'][s][m]>0).mean()<.3: continue
        g=g.simplify(.05); A,B,n=dens(g); M=(A+B)/2; vl=hz(M-n*.3,-1); k=hz(M+n*.8,0)-vl>.7; A,B,n,M=A[k],B[k],n[k],M[k]
        if not len(A): continue
        dk=at(DK99,M-n*.5); bo=np.where(dk>-90,dk-.5,hz(M+n*.8,0)); fa,fb=hz(A-n*.3,-1)-.4,hz(B-n*.3,-1)-.4; o.append(pack(quad(B,A,fb,bo,fa,bo),np.repeat(np.column_stack([-n,np.zeros(len(n))]),6,0),0,(158,156,150),27)); W.append(np.column_stack([A,B,np.minimum(fa,fb),bo-.2]))
    W=np.concatenate(W) if W else np.zeros((0,6)); np.save(f'{D}/uit_tunnelwand.npy',W.astype('<f4')); print('pijlers',np_,'leuning',len(rail),'tunnelwand',len(W)); return o,np.array(rail,'<f4')
def gaten():
    """panden die (nog) geen 3D-model hebben, zoals recente nieuwbouw: daar komt bestrating"""
    a=np.load(f'{D}/r_dak.npy',mmap_mode='r'); m=ndi.binary_dilation(ndi.binary_opening((G['full']==18)&(a==0),iterations=2),iterations=2)
    r=[shapely.geometry.shape(g).simplify(.5).buffer(.3) for g,v in features.shapes(m.astype('u1'),mask=m,transform=from_origin(X0,Y1,.5,.5))]; from knip import plaza,noord,KOEPEL; GU=shapely.union_all([shapely.make_valid(shapely.Polygon(noord(p))) for p,h,f in plaza()['gangen'].values() if f is not None]+([shapely.Point(KOEPEL[:2]).buffer(KOEPEL[2]+4.4)] if KOEPEL else [])); r=[q for g in r for q in shapely.get_parts(g.difference(GU)) if q.geom_type=='Polygon' and binnen(q)]; print('gaten',len(r),round(sum(g.area for g in r)),'m2'); return [(g,5,0,'gat') for g in r if g.area>4]
V['P']+=gaten()
def rest():
    """kiertjes die geen enkel BGT-vlak hebben krijgen de grond van de buren"""
    f=np.asarray(G['full']); m=f==0; m&=features.rasterize([(DETAIL.buffer(18),1)],out_shape=(NY,NX),transform=from_origin(X0,Y1,.5,.5),dtype='uint8')>0; i=ndi.distance_transform_edt(np.isin(f,[0,17,18]),return_distances=False,return_indices=True); k=np.where(m,f[tuple(i)],0).astype('u1')
    r=[(shapely.geometry.shape(g).simplify(.3).buffer(.35,join_style='mitre'),int(v)) for g,v in features.shapes(k,mask=m,transform=from_origin(X0,Y1,.5,.5))]; print('kieren',len(r),round(sum(g.area for g,_ in r)),'m2'); return [(g,v if v!=20 else 5,0,'rest') for g,v in r if g.area>.3]
V['P']+=rest()
def _tegel(a):
    (i,j),s=a; ox,oy=(i+.5)*CH,(j+.5)*CH; q=np.zeros(len(s),dtype=[('p','<i2',4),('n','i1',4),('c','u1',4)]); q['p'][:,0]=np.round((s['p'][:,0]-ox)*100); q['p'][:,1]=np.round((s['p'][:,1]-oy)*100); q['p'][:,2]=np.round(s['p'][:,2]*100); q['n']=s['n']; q['c']=s['c']; return (i,j),uniek(q,16)
def tegels(parts):
    """driehoeken verdelen over de tegels van CH meter"""
    a=np.concatenate(parts); t=a.reshape(-1,3); c=t['p'].mean(1); ix=np.floor(c[:,0]/CH).astype(int); iy=np.floor(c[:,1]/CH).astype(int); key=(ix+500)*1000+iy+500; o=np.argsort(key,kind='stable'); k,st=np.unique(key[o],return_index=True); st=[*st,len(o)]
    with Pool(4) as p: return dict(p.imap_unordered(_tegel,[((int(q//1000)-500,int(q%1000)-500),t[o[st[n]:st[n+1]]].reshape(-1)) for n,q in enumerate(k)],chunksize=4))
if __name__=='__main__':
    import time; t0=time.time(); n=len(V['P'])
    with Pool(4) as p: R_=[r for r in p.imap(one,range(n),chunksize=80) if r]
    parts=[r[0] for r in R_]; print('driehoeken grond',sum(map(len,parts))//3,round(time.time()-t0),flush=True); d,rail=decks(); print('dek',round(time.time()-t0),flush=True); parts+=d+markings()+bouwsels(pack,quad,tris,dens,medcol,LB,G['cls'],G['deck']); print('markeringen',round(time.time()-t0),flush=True)
    g=tegels(parts); print('grondtegels',len(g),'punten',sum(x[2] for x in g.values()),'driehoeken',sum(x[3] for x in g.values())//3,round(time.time()-t0),flush=True); rail.tofile(f'{D}/rail.f4')
    # water: punten in centimeters t.o.v. de tegel, met het peil als hoogte
    w=[]
    for q,l in V['W']:
        T=tris(shapely.make_valid(q).buffer(.35)); xy=T.reshape(-1,2)
        if len(xy): w.append(np.column_stack([xy,np.full(len(xy),l)]))
    w=(np.concatenate(w) if w else np.zeros((0,3))).reshape(-1,3,3); c=w[:,:,:2].mean(1); ix=np.floor(c/CH).astype(int); W_={}
    for i,j in np.unique(ix,axis=0):
        t=w[(ix[:,0]==i)&(ix[:,1]==j)].reshape(-1,3); q=np.zeros((len(t),4),'<i2'); q[:,0]=np.round((t[:,0]-(i+.5)*CH)*100); q[:,1]=np.round((t[:,1]-(j+.5)*CH)*100); q[:,2]=np.round(t[:,2]*100); W_[int(i),int(j)]=uniek(q,8)
    pickle.dump(dict(grond=g,water=W_),open(f'{D}/uit_grond.pkl','wb'),4); print('water',len(W_),'tegels',sum(x[3] for x in W_.values())//3,'driehoeken',round(time.time()-t0))
