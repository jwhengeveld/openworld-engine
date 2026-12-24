"""Stap 3: LoD2.2-panden -> gevelvlakken met meters-UV, gevelstijl en dakfoto-atlas."""
from rasters import *; import pickle,gzip,struct,collections
from multiprocessing import Pool
from PIL import Image
import pyarrow.parquet as pq; from scipy.spatial import cKDTree
Z=np.load(f'{D}/ras.npz'); CLSR=np.where(Z['bld']>0,18,Z['cls']); LAND=Z['land']
TO=Transformer.from_crs(4978,28992,always_xy=True); T3=Transformer.from_crs(4978,7415,always_xy=True)
A_PX=.2; AT=4096
def at(M,x,y): return M[np.clip(((HALF-np.asarray(y))*2).astype(int),0,4799),np.clip(((np.asarray(x)+HALF)*2).astype(int),0,4799)]
def load():
    B={}
    for l in open(f'{D}/bld.ndjson'):
        o=json.loads(l); k=o['identificatie'][-16:]
        if k in B and o['prim'] in B[k]: continue
        a=np.array(o.pop('v')).reshape(-1,3); x,y,z=T3.transform(a[:,0],a[:,1],a[:,2]); t=np.stack([x-CX,y-CY,z],1).reshape(-1,3,3)
        if np.hypot(*t.mean((0,1))[:2])>R+25: continue
        B.setdefault(k,dict(m=o))[o['prim']]=t
    return B
STY=['oud','rij70','rij90','modern','flat70','flatnieuw','kantoor','winkel','industrie','schuur','stadhuis','ziekenhuis','kerk','baksteenblind','theater']
S={n:i for i,n in enumerate(STY)}
def facets(t):
    """groepeer driehoeken per vlak en via gedeelde hoekpunten"""
    n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); a=np.linalg.norm(n,axis=1); k=a>1e-5; t,n=t[k],n[k]/a[k][:,None]
    if not len(t): return []
    v={}; par=list(range(len(t)))
    def f(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    P=t.reshape(-1,3); cen=t.mean(1); lab=np.arange(len(P)); pr=cKDTree(P).query_pairs(.035,output_type='ndarray')
    if len(pr):
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        lab=connected_components(coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(P),)*2))[1]
    for i in range(len(P)): v.setdefault(lab[i],set()).add(i//3)
    e=np.sqrt(a[k])
    for l in v.values():
        l=list(l)
        for a_ in range(len(l)):
            for b_ in range(a_):
                i,j=l[a_],l[b_]
                if f(i)==f(j): continue
                big=i if e[i]>e[j] else j; o=j if big==i else i
                if n[i]@n[j]>.996 and abs((t[o]-cen[big])@n[big]).max()<.06: par[f(i)]=f(j)
    g=collections.defaultdict(list)
    for i in range(len(t)): g[f(i)].append(i)
    ar=a[k]/2
    return [(t[i],(n[i]*ar[i][:,None]).sum(0)/np.linalg.norm((n[i]*ar[i][:,None]).sum(0)),ar[i].sum()) for i in g.values()]
def style(m,area,h,ov,cen,fl):
    y=m['oorspronkelijkBouwjaar']; y=y if 1200<y<2100 else 1980; c=(ov or {}).get('class') or ''; s=(ov or {}).get('subtype') or ''
    r=np.hypot(*cen)
    if h<3.6 and area<60 or c in('shed','garage','garages','carport'): return S['schuur'],y
    if c in('church','chapel') : return S['kerk'],y
    if c=='hospital' or s=='medical' and area>1500: return S['ziekenhuis'],y
    if c in('industrial','warehouse','hangar','manufacture') or (s=='industrial'): return S['industrie'],y
    if c in('office','government','civic','public','school','college','university','kindergarten') or s in('education','civic'): return S['kantoor'],y
    if c in('retail','supermarket','commercial','parking') or s=='commercial': return S['winkel'],y
    if h>11.5 or c in('apartments',) and h>8: return (S['flat70'] if y<1998 else S['flatnieuw']),y
    if area>700 and h<9: return (S['industrie'] if cen[0]>560 else S['winkel']),y
    if area>420: return S['kantoor'],y
    return (S['oud'] if y<1946 else S['rij70'] if y<1990 else S['rij90'] if y<2008 else S['modern']),y
if __name__=='__main__':
    B=load(); print('panden',len(B))
    off=np.median([b[1][:,:,2].min()-b['m']['rf_h_ground'] for b in B.values() if 1 in b and b['m']['rf_h_ground']<50]); print('geoide',off)
    K=[k for k in B if 1 in B[k]]; foot=[]
    for k in K:
        t=B[k].get(0,B[k][1]); p=shapely.polygons(t[:,:,:2]); p=p[shapely.area(p)>1e-4]; foot.append(shapely.make_valid(shapely.union_all(shapely.buffer(p,.01))).simplify(.06) if len(p) else shapely.Point(0,0).buffer(.01))
    foot=np.array(foot,dtype=object); tree=shapely.STRtree(foot)
    zmax=np.array([np.percentile(B[k][1][:,:,2],90)-off for k in K])
    ovt=pq.read_table(f'{D}/building.parquet',columns=['class','subtype','num_floors','names','geometry']).to_pylist(); og=to_local(shapely.from_wkb([o['geometry'] for o in ovt])); pt=shapely.point_on_surface(og); a,b=tree.query(pt,predicate='within'); ov={}
    for i,j in zip(a,b):
        if j not in ov or og[i].area>ov[j][1]: ov[j]=(ovt[i],og[i].area)
    addr=pq.read_table(f'{D}/address.parquet',columns=['street','number','geometry']).to_pylist(); ag=to_local(shapely.from_wkb([x['geometry'] for x in addr])); a,b=tree.query(ag,predicate='within'); nad=np.bincount(b,minlength=len(K))
    pl=pq.read_table(f'{D}/place.parquet').to_pylist(); pg=to_local(shapely.from_wkb([x['geometry'] for x in pl])); a,b=tree.query(pg,predicate='within'); shopn=np.bincount(b,minlength=len(K))
    # luchtfoto op 0,2 m
    P=np.zeros((12000,12000,3),np.uint8)
    for i in range(-3,3):
        for j in range(-3,3): P[(2-j)*2000:(2-j)*2000+2000,(i+3)*2000:(i+3)*2000+2000]=np.asarray(Image.open(f'{D}/ortho/o_{i}_{j}.jpg').convert('RGB'))
    from scipy.ndimage import map_coordinates
    rects=[]; recs=[]; segs=[]; st=collections.Counter(); fences=[]
    info=[]; walls_total=0; dropped=0
    named=collections.defaultdict(list)
    for i,k in enumerate(K):
        b=B[k]; m=b['m']; t=b[1].copy(); t[:,:,2]-=off; g=foot[i]; c=np.array([g.centroid.x,g.centroid.y]); z0=float(min(m['rf_h_ground'] if m['rf_h_ground']<50 else t[:,:,2].min(),t[:,:,2].min()+.3)); h=float(zmax[i]-z0)
        if h<1.6: continue
        sid,yr=style(m,g.area,h,ov.get(i,(None,))[0],c,nad[i]); sid=0 if 0<yr<1925 and sid in(4,5,6,11) else sid; nm=((ov.get(i,({},))[0] or {}).get('names') or {}).get('primary')
        if g.contains(shapely.Point(0,0)) or g.distance(shapely.Point(-4,4))<4 and g.area>800: sid=S['stadhuis']
        if nm and g.area>150: named[nm].append((round(c[0]),round(c[1]),round(g.area),round(h),STY[sid]))
        if sid in(S['rij70'],S['rij90'],S['modern'],S['oud'],S['kantoor']) and shopn[i]>=3 and np.hypot(*c)<420: sid=S['winkel']
        st[STY[sid]]+=1
        mr=g.minimum_rotated_rectangle; rc=np.array(mr.exterior.coords)[:4] if mr.geom_type=='Polygon' else np.array([[0,0],[1,0],[1,1],[0,1.]])
        e1,e2=rc[1]-rc[0],rc[3]-rc[0]; w1,w2=np.hypot(*e1),np.hypot(*e2)
        if w1<w2: rc=np.roll(rc,-1,0); e1,e2=rc[1]-rc[0],rc[3]-rc[0]; w1,w2=w2,w1
        ri=len(rects); rects.append((rc[0],e1/max(w1,.01),e2/max(w2,.01),w1,w2)); seed=(int(k[-6:])*7919)%251
        # rijen delen kleur: hash op grove rijpositie via bouwjaar
        blk=(int(yr)*31+int(c[0]//90)*17+int(c[1]//90)*7)%251
        info.append((c,z0,h,sid,yr))
        for ft,n,ar in facets(t):
            if abs(n[2])<.35:   # muur
                walls_total+=1; hn=np.array([n[0],n[1]]); hn/=np.hypot(*hn); u=np.array([-hn[1],hn[0]]); p=ft.reshape(-1,3); s=p[:,:2]@u; u0,u1=s.min(),s.max(); W=u1-u0
                if W<.04 or ar<.03: continue
                mid=p[:,:2].mean(0); mid=u*(u0+u1)/2+hn*(p[:,:2]@hn).mean(); lo,hi=p[:,2].min(),p[:,2].max()
                # gedeelde muur? kijk 0,35 m buiten de gevel naar buurpanden
                q=mid+hn*.35; nb=[j for j in tree.query(shapely.Point(*q)) if j!=i and foot[j].contains(shapely.Point(*q))]; party=False
                if nb:
                    zn=max(zmax[j] for j in nb)
                    if hi<zn-.6 and W<30: dropped+=1; continue
                    party=True
                d=np.arange(1,22,.5); sm=[at(CLSR,mid[0]+hn[0]*d+u[0]*o,mid[1]+hn[1]*d+u[1]*o) for o in(-W*.25,W*.25)]
                pub=min([next((d[x] for x in range(len(d)) if r_[x] in(1,2,3,4,5,6,7,14)),99) for r_ in sm]); 
                # hoogte van de gevel aan beide uiteinden = goothoogte
                eL=p[s<u0+.25][:,2].max(); eR=p[s>u1-.25][:,2].max(); H=min(eL,eR); base=lo<z0+.8
                if party: fl=0
                else: fl=1 if pub<8.5 else 2
                if not base: fl|=8      # opbouw / dakkapel / terugliggend
                if abs(eL-eR)<.3 and hi>max(eL,eR)+.8 and W<14: fl|=16  # kopgevel
                v=p[:,2]-z0; zz=p[:,2].copy(); 
                if base: zz=np.where(zz<lo+.05,zz-.6,zz); v=zz-z0
                recs.append((0,p[:,:2],zz,n,np.stack([(s-u0)*100,v*100,np.full(len(s),W*100),np.full(len(s),max(H-z0,.5)*100)],1),sid,fl,seed,blk,yr,ri))
                if base and W>.3: segs.append((*(u*u0+hn*(p[:,:2]@hn).mean()),*(u*u1+hn*(p[:,:2]@hn).mean()),z0,hi))
                if base and fl==2 and sid in(S['rij70'],S['rij90'],S['modern'],S['oud']) and 4<W<9.5:
                    for uu in(u0,u1):
                        o=u*uu+hn*(p[:,:2]@hn).mean(); r_=at(CLSR,o[0]+hn[0]*d,o[1]+hn[1]*d); e=next((x for x in range(len(d)) if r_[x]!=13),len(d)-1)
                        if e>3: fences.append((*o,*(o+hn*(d[e]-.4)),z0,1.8))
            else:
                if n[2]<0 or ar<.02 or (n[2]>.9 and ft[:,:,2].max()<z0+.6): continue   # vloer
                p=ft.reshape(-1,3); hn=np.array([n[0],n[1]]); sl=np.hypot(*hn); hn=hn/sl if sl>.05 else np.array([1.,0]); u=np.array([-hn[1],hn[0]]); 
                recs.append((1 if n[2]>.985 else 2,p[:,:2],p[:,2],n,np.stack([p[:,:2]@u,p[:,:2]@hn/max(n[2],.2)],1),sid,min(255,int(np.degrees(np.arccos(min(1,n[2])))*3)),seed,blk,yr,ri))
    print('muren',walls_total,'verborgen',dropped,'stijlen',dict(st),'hekken',len(fences))
    # atlas: planken-inpakken
    dim=[(max(3,int(round(r[3]/A_PX))+2),max(3,int(round(r[4]/A_PX))+2)) for r in rects]; order=sorted(range(len(dim)),key=lambda i:-dim[i][1]); pos={}; pg_=0;x=y=rowh=0
    for i in order:
        w,h_=dim[i]
        if w>AT: w=AT
        if x+w>AT: x=0;y+=rowh;rowh=0
        if y+h_>AT: pg_+=1;x=y=rowh=0
        pos[i]=(pg_,x,y); x+=w; rowh=max(rowh,h_)
    print('atlas-paginas',pg_+1,'laatste y',y); AA=[np.zeros((AT,AT,3),np.uint8) for _ in range(pg_+1)]
    for i in order:
        q,x,y=pos[i]; w,h_=min(dim[i][0],AT),dim[i][1]; o,e1,e2,_,_=rects[i]; X,Y=np.meshgrid((np.arange(w)-.5)*A_PX,(np.arange(h_)-.5)*A_PX); wx=o[0]+e1[0]*X+e2[0]*Y; wy=o[1]+e1[1]*X+e2[1]*Y
        c=(wx+HALF)/.2-.5; r=(HALF-wy)/.2-.5; r0,c0=int(max(0,r.min()-2)),int(max(0,c.min()-2)); r1,c1=int(r.max()+3),int(c.max()+3); sub=P[r0:r1,c0:c1]
        for ch in range(3): AA[q][y:y+h_,x:x+w,ch]=map_coordinates(sub[:,:,ch],[r-r0,c-c0],order=1,mode='nearest')
    for q,a in enumerate(AA): Image.fromarray(a).save(f'{OUT}/roofs{q}.jpg',quality=80,optimize=True,progressive=True)
    # wegschrijven per tegel
    dt=np.dtype([('p','<i2',4),('n','i1',4),('u','<u2',4),('s','u1',4),('t','<i2',2)]); out=collections.defaultdict(list)
    for kind,xy,z,n,uv,sid,fl,seed,blk,yr,ri in recs:
        o,e1,e2,w1,w2=rects[ri]; cc=o+e1*w1/2+e2*w2/2; ky=(math.floor(cc[0]/CH),math.floor(cc[1]/CH)); ox,oy=(ky[0]+.5)*CH,(ky[1]+.5)*CH
        a=np.zeros(len(xy),dt); a['p'][:,0]=np.clip(np.round((xy[:,0]-ox)*100),-32767,32767); a['p'][:,1]=np.clip(np.round((xy[:,1]-oy)*100),-32767,32767); a['p'][:,2]=np.round(z*100); a['p'][:,3]=yr
        a['n'][:,:3]=np.round(n*127); a['n'][:,3]=kind; a['s'][:,0]=sid;a['s'][:,1]=fl;a['s'][:,2]=seed;a['s'][:,3]=blk
        if kind==0: a['u']=np.clip(np.round(uv+[0,100,0,0]),0,65535)   # v heeft +1 m offset
        else:
            q,x,y=pos[ri]; rel=xy-o; U=(rel@e1)/A_PX+.5+x+.5; Vv=(rel@e2)/A_PX+.5+y+.5; a['u'][:,0]=np.clip(U/AT*65535,0,65535);a['u'][:,1]=np.clip(Vv/AT*65535,0,65535);a['u'][:,2]=q; a['t']=np.round((uv%256-128)*100)
        out[ky].append(a)
    blobs=[];idx=[];offb=0
    for ky,l in out.items():
        a=np.concatenate(l); u,first,inv=np.unique(a.view(f'V{dt.itemsize}'),return_index=True,return_inverse=True); od=np.argsort(first); rk=np.empty_like(od); rk[od]=np.arange(len(od)); vb=u[od].tobytes(); ib=rk[inv].astype('<u4').tobytes(); idx.append(dict(ox=(ky[0]+.5)*CH,oy=(ky[1]+.5)*CH,nv=len(u),ni=len(inv),off=offb,zmax=float(a['p'][:,2].max()/100))); blobs+=[vb,ib]; offb+=len(vb)+len(ib)
    h=json.dumps(dict(stride=dt.itemsize,atlas=pg_+1,styles=STY,chunks=idx)).encode(); h+=b' '*(-len(h)%4); raw=struct.pack('<I',len(h))+h+b''.join(blobs); zz=gzip.compress(raw,7); open(f'{OUT}/buildings.bin','wb').write(zz); print('buildings.bin',len(zz),len(raw),'verts',sum(x['nv'] for x in idx),'tris',sum(x['ni'] for x in idx)//3)
    open(f'{OUT}/walls.bin','wb').write(gzip.compress(np.array(segs,'<f4').tobytes(),9)); print('walls',len(segs)); np.save(f'{D}/fences.npy',np.array(fences,'f4'))
    pickle.dump(dict(foot=foot,named=dict(named),info=info),open(f'{D}/bld.pkl','wb'))
    for n,v in sorted(named.items(),key=lambda x:-x[1][0][2])[:70]: print(n,v[:2])
