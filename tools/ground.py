"""Stap 2: grondvlakken als geometrie: BGT-vlakken, opgeknipt in 12 m-cellen, met stoepranden, brugdekken en markeringen."""
from rasters import *; import pickle,gzip,struct
from multiprocessing import Pool
Z=np.load(f'{D}/ras.npz'); V=pickle.load(open(f'{D}/vec.pkl','rb')); G={}
for k in('land','deck','cls','ndsm','topc'): G[k]=Z[k]
G['deckf']=fill(G['deck'].copy())
from PIL import Image
def ortho():
    A=np.zeros((4800,4800,3),np.uint8)
    for i in range(-3,3):
        for j in range(-3,3): A[(2-j)*800:(2-j)*800+800,(i+3)*800:(i+3)*800+800]=np.asarray(Image.open(f'{D}/ortho/o_{i}_{j}.jpg').convert('RGB').resize((800,800),Image.LANCZOS))
    return A
O=ortho()
def medcol(g):
    x0,y0,x1,y1=g.bounds; c0=max(0,int((x0+HALF)*2));c1=min(4800,int((x1+HALF)*2)+2); r0=max(0,int((HALF-y1)*2)); r1=min(4800,int((HALF-y0)*2)+2)
    if c1<=c0 or r1<=r0: return (128,128,128)
    m=features.rasterize([(g,1)],out_shape=(r1-r0,c1-c0),transform=from_origin(-HALF+c0*.5,HALF-r0*.5,.5,.5),all_touched=True).astype(bool)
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
def hz(xy,lvl): return sample(G['deckf'] if lvl>0 else G['land'],xy[:,0],xy[:,1])
def nrm(xy,lvl):
    A=G['deckf'] if lvl>0 else G['land']; e=1.5
    dx=(sample(A,xy[:,0]+e,xy[:,1])-sample(A,xy[:,0]-e,xy[:,1]))/(2*e); dy=(sample(A,xy[:,0],xy[:,1]+e)-sample(A,xy[:,0],xy[:,1]-e))/(2*e)
    n=np.stack([-dx,-dy,np.ones(len(dx))],1); return n/np.linalg.norm(n,axis=1)[:,None]
def pack(xyz,n,ang,col,cls):
    k=len(xyz); a=np.zeros(k,dtype=[('p','<f4',3),('n','i1',4),('c','u1',4)]); a['p']=xyz; a['n'][:,:3]=np.round(n*127); a['n'][:,3]=ang//2 if np.isscalar(ang) else ang//2; a['c'][:,:3]=col; a['c'][:,3]=cls; return a
RD=np.isin(G['cls'],[1,2,3,4,7,8,9,19]); WT=G['cls']==17; DK99=np.nan_to_num(G['deck'],nan=-99)
def at(M,p):
    c=np.clip(((p[:,0]+HALF)*2).astype(int),0,4799); r=np.clip(((HALF-p[:,1])*2).astype(int),0,4799); return M[r,c]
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
    if cl==17: return None
    g=shapely.make_valid(g)
    col=medcol(g); ang=angle(g); T=tris(g); 
    if not len(T): return None
    xy=T.reshape(-1,2); z=hz(xy,lvl)+OFFS[cl]; out=[pack(np.column_stack([xy,z]),nrm(xy,lvl),ang,col,cl)]
    if lvl<=0:
        if cl not in(1,2,3,4,7,8,9,19):
            A,B,n=dens(g); M=(A+B)/2+n*.45; r=at(RD,M); w=at(WT,M)
            if r.any():   # stoeprand: voorkant + bovenkant van 12 cm
                a,b,m=A[r],B[r],n[r]; za=hz(a,0)+OFFS[cl]+.012; zb=hz(b,0)+OFFS[cl]+.012; za[:]+=max(0,-OFFS[cl])
                q=quad(a,b,za-.2,za,zb-.2,zb); out.append(pack(q,np.repeat(np.column_stack([m,np.zeros(len(m))]),6,0),0,(150,148,143),24))
                ia,ib=a-m*.13,b-m*.13; f=lambda P,z_:np.column_stack([P,z_]); t=np.stack([f(a,za),f(b,zb),f(ib,zb),f(a,za),f(ib,zb),f(ia,za)],1).reshape(-1,3)
                out.append(pack(t,np.tile([0,0,1.],(len(t),1)),0,(150,148,143),24))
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
        zz=np.where((dk>-90)&(lvl>0),hz(q,1),hz(q,0)-.10)+z; o.append(pack(np.column_stack([q,zz]),np.tile([0,0,1.],(len(q),1)),0,col,cl))
    return o
class Tiled:
    """grote polygoon in tegels van 60 m, zodat knippen per lijn snel is"""
    def __init__(s,g):
        a=np.arange(-1200,1200,60.); X,Y=np.meshgrid(a,a); b=shapely.box(X.ravel(),Y.ravel(),X.ravel()+60,Y.ravel()+60); g=shapely.make_valid(g); s.q=[]
        parts=shapely.get_parts(g); t=shapely.STRtree(parts); i,j=t.query(b,predicate='intersects'); c=shapely.intersection(b[i],parts[j]); s.q=c[~shapely.is_empty(c)]; s.t=shapely.STRtree(s.q)
    def cut(s,l):
        k=s.t.query(l,predicate='intersects')
        if not len(k): return shapely.LineString()
        r=shapely.union_all(shapely.intersection(s.q[k],l)); 
        return shapely.line_merge(r) if r.geom_type=='MultiLineString' else r
def markings():
    import pyarrow.parquet as pq; o=[]
    for lvl in(0,1):
        reg=[p for p in V['P'] if p[1]==1 and p[3]=='wegdeel' and (p[2]>0)==(lvl>0)]
        A=shapely.union_all([p[0].buffer(.02) for p in reg])
        cyc=shapely.union_all([p[0].buffer(.02) for p in V['P'] if p[1]==3 and (p[2]>0)==(lvl>0)])
        S=pq.read_table(f'{D}/segment.parquet').to_pylist(); wide=A.buffer(-2.6).buffer(2.4); cycin=Tiled(cyc.buffer(-.8)); wide=Tiled(wide)
        big=[]
        for s in S:
            if s['subtype']!='road': continue
            g=to_local(shapely.from_wkb(s['geometry']))
            if g.distance(shapely.Point(0,0))>R: continue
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
        if p.distance(shapely.Point(0,0))>R: continue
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
        A,B,n=dens(g); zA,zB=hz(A,1),hz(B,1); o.append(pack(quad(A,B,zA-1,zA+.06,zB-1,zB+.06),np.repeat(np.column_stack([n,np.zeros(len(n))]),6,0),0,(158,156,150),27))
        out=(A+B)/2+n*.8; drop=hz((A+B)/2,1)-sample(G['land'],out[:,0],out[:,1]); k=((drop>1.2)|(at(WT,out)))&(at(DK99,out)<-90)
        for a,b,za,zb,m in zip(A[k],B[k],zA[k],zB[k],n[k]): rail.append((*(a-m*.15),za,*(b-m*.15),zb))
    p,g=bgt('overbruggingsdeel'); np_=0
    for a,b in zip(p,g):
        if a.get('type_overbruggingsdeel') in('pijler','landhoofd','pyloon','sloof'):
            c=b.centroid; zt=float(hz(np.array([[c.x,c.y]]),1)[0])-.9
            A,B,n=dens(b); za,zb=sample(G['land'],A[:,0],A[:,1])-1.5,sample(G['land'],B[:,0],B[:,1])-1.5
            if zt-za.min()>1.5 and zt-za.min()<12: o.append(pack(quad(A,B,za,np.full(len(A),zt),zb,np.full(len(A),zt)),np.repeat(np.column_stack([n,np.zeros(len(n))]),6,0),0,(150,148,144),27)); np_+=1
    print('pijlers',np_,'leuning',len(rail)); return o,np.array(rail,'<f4')
def gaten():
    """panden die (nog) geen 3D-model hebben, zoals recente nieuwbouw: daar komt bestrating"""
    b=gzip.open(f'{OUT}/buildings.bin').read(); n=struct.unpack('<I',b[:4])[0]; H=json.loads(b[4:4+n]); o=4+n; S=H['stride']; tr=[]
    for k in H['chunks']:
        v=np.frombuffer(b,np.uint8,k['nv']*S,o).reshape(-1,S); o+=k['nv']*S; ix=np.frombuffer(b,'<u4',k['ni'],o).reshape(-1,3); o+=k['ni']*4
        p=v[:,:4].copy().view('<i2').reshape(-1,2)/100.+[k['ox'],k['oy']]; tr.append(p[ix[v[:,11][ix[:,0]]>0]])
    a=features.rasterize([({'type':'Polygon','coordinates':[[*map(tuple,t),tuple(t[0])]]},1) for t in np.concatenate(tr)],out_shape=(4800,4800),transform=from_origin(-HALF,HALF,.5,.5),all_touched=True)
    full=np.frombuffer(gzip.open(f'{OUT}/classes.bin').read(),np.uint8)[:4800*4800].reshape(4800,4800); m=ndi.binary_dilation(ndi.binary_opening((full==18)&(a==0),iterations=2),iterations=2)
    r=[shapely.geometry.shape(g).simplify(.5).buffer(.3) for g,v in features.shapes(m.astype('u1'),mask=m,transform=from_origin(-HALF,HALF,.5,.5))]; print('gaten',len(r),round(sum(g.area for g in r)),'m2'); return [(g,5,0,'gat') for g in r if g.area>4]
V['P']+=gaten()
def write(parts):
    a=np.concatenate(parts); t=a.reshape(-1,3); c=t['p'].mean(1); ix=np.floor(c[:,0]/CH).astype(int); iy=np.floor(c[:,1]/CH).astype(int); key=ix*100+iy; blobs=[]; idx=[]; off=0
    for k in np.unique(key):
        s=t[key==k].reshape(-1); i,j=int(ix[key==k][0]),int(iy[key==k][0]); ox,oy=(i+.5)*CH,(j+.5)*CH
        q=np.zeros(len(s),dtype=[('p','<i2',4),('n','i1',4),('c','u1',4)]); q['p'][:,0]=np.round((s['p'][:,0]-ox)*100); q['p'][:,1]=np.round((s['p'][:,1]-oy)*100); q['p'][:,2]=np.round(s['p'][:,2]*100); q['n']=s['n'];q['c']=s['c']
        u,inv=np.unique(q.view('V16'),return_inverse=True); 
        # behoud volgorde van eerste gebruik (cachevriendelijk)
        first=np.full(len(u),len(inv)); np.minimum.at(first,inv,np.arange(len(inv))); od=np.argsort(first); rk=np.empty_like(od); rk[od]=np.arange(len(od)); vb=u[od].tobytes(); ib=rk[inv].astype('<u4').tobytes()
        idx.append(dict(ox=ox,oy=oy,nv=len(u),ni=len(inv),off=off)); blobs+=[vb,ib]; off+=len(vb)+len(ib)
    h=json.dumps(idx).encode(); h+=b' '*(-len(h)%4); raw=struct.pack('<I',len(h))+h+b''.join(blobs); z=gzip.compress(raw,7); return z,len(raw),sum(x['nv'] for x in idx),sum(x['ni'] for x in idx)//3
if __name__=='__main__':
    n=len(V['P'])
    with Pool(4) as p: R_=[r for r in p.imap(one,range(n),chunksize=80) if r]
    parts=[r[0] for r in R_]; import time; t0=time.time(); print('driehoeken grond',sum(map(len,parts))//3); d,rail=decks(); print('dek',time.time()-t0,flush=True); parts+=d+markings(); print('mark',time.time()-t0,flush=True)
    b,r,nv,nt=write(parts); open(f'{OUT}/ground.bin','wb').write(b); print('ground.bin',len(b),r,nv,nt); rail.tofile(f'{D}/rail.f4')
    # water
    w=[]
    for g,l in V['W']:
        T=tris(shapely.make_valid(g).buffer(.35)); xy=T.reshape(-1,2)
        if len(xy): w.append(np.column_stack([xy,np.full(len(xy),l)]))
    w=np.concatenate(w).astype('<f4'); u,i=np.unique(np.round(w,2),axis=0,return_inverse=True); open(f'{OUT}/water.bin','wb').write(gzip.compress(struct.pack('<II',len(u),len(i))+u.astype('<f4').tobytes()+i.astype('<u4').tobytes(),9)); print('water',len(u),len(i)//3)
