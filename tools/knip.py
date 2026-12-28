"""Stap 2b: gebouwen openknippen waar je echt naar binnen loopt: de gangen van Cityplaza, onderdoorgangen en elke winkel met een eigen ruimte."""
from rasters import *; import pickle
from ground_uniek import uniek
WK=os.path.join(os.path.dirname(os.path.abspath(__file__)),'winkels'); DT=np.dtype([('p','<i2',4),('n','i1',4),('u','<u2',4),('s','u1',4)])
KOEPEL=PIJP.get('koepel')          # middelpunt (x, noord) en straal van een glazen koepelhal
def plaza():
    """een nagelopen winkelcentrum (tools/winkels/<winkelcentrum> uit pijplijn.json); de meeste steden hebben er geen"""
    return json.load(open(f"{WK}/{PIJP['winkelcentrum']}")) if PIJP.get('winkelcentrum') else dict(vloer=None,puien=[],gangen={})
def buiten():
    f=f'{D}/uit_winkels_buiten.json'; return json.load(open(f)) if os.path.exists(f) else []
noord=lambda p:[(a,-b) for a,b in p]
def vak(r,voor=0.,rand=0.):
    """grondvlak van een zaak: rechthoek achter de pui (x, noord)"""
    ax,az,bx,bz,nx,nz=r[3:9]; d,W,o=r[9:12]; w=math.hypot(bx-ax,bz-az); ux,uz=(bx-ax)/w,(bz-az)/w; mx,mz=(ax+bx)/2+ux*o,(az+bz)/2+uz*o; W=W/2-rand; q=lambda a,b:(mx+ux*a-nx*b,-(mz+uz*a-nz*b)); return shapely.Polygon([q(-W,-voor),q(W,-voor),q(W,d-rand),q(-W,d-rand)])
def strook(r,uit=.6,in_=1.6):
    ax,az,bx,bz,nx,nz=r[3:9]; q=lambda x,z,d:(x+nx*d,-(z+nz*d)); return shapely.Polygon([q(ax,az,uit),q(bx,bz,uit),q(bx,bz,-in_),q(ax,az,-in_)])
OVERDEKT={'gang','noord','eten','ah','boven','onder'}
TOP=dict(gang=4.25,eten=4.25,ah=3.9,noord=4.25,boven=4.2,onder=0,markt=6.0,straat=6.0,west=4.0,raad=4.1,zuid=4.0,plein=4.1)
def vloer(r,J,land):
    """hoogte van de stoep voor de pui (of de vloer van het overdekte deel)"""
    if r[2] in OVERDEKT: return J['vloer']+(4.4 if r[2]=='boven' else -4.3 if r[2]=='onder' else 0)
    ax,az,bx,bz,nx,nz=r[3:9]; t=np.linspace(.15,.85,5); x=ax+(bx-ax)*t+nx*1.1; z=az+(bz-az)*t+nz*1.1; return float(np.median(sample(land,x,-z)))
def volumes(land):
    """(veelhoek, onderkant, bovenkant, ook daken?)"""
    J=plaza(); F=J['vloer']; V=[]; G={k:shapely.make_valid(shapely.Polygon(noord(p))) for k,(p,h,f) in J['gangen'].items()}
    for k,(p,h,f) in J['gangen'].items():
        g=G[k]; f=f if f is not None else float(np.median(sample(land,*np.array([[q.x,q.y] for q in [g.centroid]]).T)))
        if k=='noord': V+=[(g.intersection(shapely.box(-400,0,100,158)),F-1.2,F+30,True),(g.intersection(shapely.box(-400,158,100,400)),F-1.2,F+4.3,False)]
        else: V.append((g,f-1.2,f+h,h>20))
    if KOEPEL: kx,ky,kr=KOEPEL; V.append((shapely.Point(kx,ky).buffer(kr+4.4,quad_segs=48).intersection(shapely.box(-400,108.35,100,400)),F-1.2,F+30,True))
    if PIJP.get('voorhal'): V.append((shapely.Polygon(noord(PIJP['voorhal'])).buffer(.5),F-1.2,F+8.4,False))
    for r in J['puien']+buiten():
        y=vloer(r,J,land)
        if r[2]=='onder': continue
        V.append((strook(r),y-1.2,y+TOP.get(r[2],3.9),False))
        if r[9]: V.append((vak(r,rand=-.05),y-1.2 if r[2]!='boven' else y-.3,y+(3.95 if r[2] not in('markt','straat') else 4.6),False))
    return V
def groepen(t,n,s):
    """driehoeken op hetzelfde vlak met dezelfde stijl"""
    m=t.mean(1); d=np.round((m*n[:,:3]/127.).sum(1)/.04).astype(int); g={}
    for i in range(len(t)): g.setdefault((*n[i],d[i],*s[i]),[]).append(i)
    return g.values()
def knip_tegel(a,V,T,ox,oy):
    """a = losse hoekpunten (3 per driehoek) in centimeters rond (ox,oy)"""
    P=a['p'].reshape(-1,3,4); t=P[:,:,:3]/100.; t[:,:,0]+=ox; t[:,:,1]+=oy; N=a['n'][::3]; k0=shapely.box(t[:,:,0].min(1)-.02,t[:,:,1].min(1)-.02,t[:,:,0].max(1)+.02,t[:,:,1].max(1)+.02); i,j=T.query(k0,predicate='intersects'); z0,z1=t[:,:,2].min(1),t[:,:,2].max(1); ok=[(p,q) for p,q in zip(i,j) if z1[p]>V[q][1] and z0[p]<V[q][2] and (V[q][3] or N[p][3]==0)]
    if not ok: return a,0
    raak=sorted({p for p,_ in ok}); bij={}
    for p,q in ok: bij.setdefault(p,set()).add(q)
    A=a.reshape(-1,3); nieuw=[]; weg=np.zeros(len(t),bool); sub=np.array(raak); jk=np.column_stack([a['s'][::3],P[:,0,3]])[sub]
    for g in groepen(t[sub],N[sub],jk):
        g=sub[np.array(g)]; n=N[g[0]][:3]/127.; qs=set().union(*(bij[p] for p in g)); muur=N[g[0]][3]==0
        if muur: hn=n[:2]/max(np.hypot(*n[:2]),1e-6); u=np.array([-hn[1],hn[0]]); f=lambda p:np.stack([p[...,0]*u[0]+p[...,1]*u[1],p[...,2]],-1); off=float((t[g][:,:,:2]@hn).mean())
        else: f=lambda p:p[...,:2]
        uv=f(t[g]); pol=shapely.polygons(uv); pol=pol[shapely.area(pol)>1e-5]
        if not len(pol): continue
        alt=shapely.unary_union(shapely.buffer(pol,.004,join_style='mitre')); sn=[]
        for q in qs:
            v,lo,hi,_=V[q]
            if muur:
                s0,s1=uv[:,:,0].min()-1,uv[:,:,0].max()+1; l=shapely.LineString([u*s0+hn*off,u*s1+hn*off]).intersection(v)
                for w in shapely.get_parts(l):
                    if w.geom_type!='LineString' or w.length<.02: continue
                    c=np.sort(shapely.get_coordinates(w)@u); sn.append(shapely.box(c[0],lo,c[-1],hi))
            elif t[g][:,:,2].min()<hi and t[g][:,:,2].max()>lo: sn.append(v)
        if not sn: continue
        sn=shapely.unary_union(sn)
        if not alt.intersects(sn): continue
        r=alt.difference(sn); weg[g]=True; T_=[q for q in shapely.get_parts(r) if q.geom_type=='Polygon' and q.area>2e-3]
        if not T_: continue
        d=shapely.get_parts(shapely.constrained_delaunay_triangles(np.array(T_,dtype=object))); d=d[shapely.area(d)>2e-5]
        if not len(d): continue
        c=shapely.get_coordinates(d).reshape(-1,4,2)[:,:3]; X=uv.reshape(-1,2); O=A[g].reshape(-1); Q=np.column_stack([X,np.ones(len(X))]); W=lambda y:np.linalg.lstsq(Q,y.astype(float),rcond=None)[0]; C=np.column_stack([c.reshape(-1,2),np.ones(c.size//2)]); b=np.zeros(len(C),DT)
        if muur: xy=c.reshape(-1,2)[:,:1]*u+hn*off; z=c.reshape(-1,2)[:,1]
        else: xy=c.reshape(-1,2); z=C@W(t[g].reshape(-1,3)[:,2])
        b['p'][:,0]=np.round((xy[:,0]-ox)*100); b['p'][:,1]=np.round((xy[:,1]-oy)*100); b['p'][:,2]=np.round(z*100); b['p'][:,3]=O['p'][0,3]; b['n']=O['n'][0]; b['s']=O['s'][0]; b['u']=np.clip(np.round(C@W(O['u'])),0,65535)
        # zelfde draairichting als het origineel
        k=b.reshape(-1,3); p=k['p'][:,:,:3].astype(float); m=(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])@n)<0; k[m]=k[m][:,::-1]; nieuw.append(k.reshape(-1))
    return np.concatenate([A[~weg].reshape(-1),*nieuw]),int(weg.sum())
def knip_lijnen(L,V,T):
    """botsingslijnen: open op loophoogte; wat eronder zit (kelder, weg onder de gang) blijft een muur"""
    o=[]; n=0
    for s in L:
        l=shapely.LineString([s[:2],s[2:4]]); q=[j for j in T.query(l,predicate='intersects') if s[4]<V[j][1]+2.9 and s[5]>V[j][1]+1.5]
        if not q: o.append(s); continue
        u=shapely.unary_union([V[j][0] for j in q]); lo=min(V[j][1] for j in q); n+=1
        for g,top in((l.difference(u),s[5]),(l.intersection(u),lo)):
            for w in shapely.get_parts(g):
                if w.geom_type=='LineString' and w.length>.12 and top>s[4]+1.: c=shapely.get_coordinates(w); o.append((*c[0],*c[-1],s[4],top))
    return np.array(o,'f4').reshape(-1,6),n
if __name__=='__main__':
    land,=laad('land'); V=volumes(land); T=shapely.STRtree([v[0] for v in V]); VV=[v for v in V if v[3]]; TV=shapely.STRtree([v[0] for v in VV]); S=pickle.load(open(f'{D}/uit_panden.pkl','rb')); tot=[0,0,0]
    for soort in('near','far'):
        for ky,(vb,ib,nv,ni) in list(S[soort].items()):
            ox,oy=(ky[0]+.5)*CH,(ky[1]+.5)*CH
            if not len(T.query(shapely.box(ox-CH/2-150,oy-CH/2-150,ox+CH/2+150,oy+CH/2+150))): continue
            a=np.frombuffer(vb,DT)[np.frombuffer(ib,'<u4')].copy(); b,n=knip_tegel(a,*((V,T) if soort=='near' else (VV,TV)),ox,oy)   # in de verte blijven de gevels dicht
            if n: S[soort][ky]=uniek(b,DT.itemsize); tot[soort=='far']+=n; print(soort,ky,'geknipt',n,'driehoeken',len(a)//3,'->',len(b)//3)
    for ky,L in S['segs'].items(): S['segs'][ky],n=knip_lijnen(L,V,T); tot[2]+=n
    J=plaza(); MK={l.split('|')[0]:l.rstrip('\n').split('|')[1:] for l in open(f'{WK}/merken.txt') if l[0]!='#'}; rij=lambda r:[*r,*([0] if len(r)<13 else []),*(['','',4.] if len(r)<16 else []),round(vloer(r,J,land),2)]
    from huisstijl import eigen   # zaken zonder merk: kleuren van pui en inrichting (logos.py doet dit over voor de standaardstad, met een letterplaat erbij)
    EIG={'e:'+r[13]:eigen(r[13],r[14] or 'leeg')[2] for r in buiten() if r[1]=='-' and r[13]}; EIG['e:Te huur']=eigen('Te huur','leeg')[2]
    json.dump(dict(merken=MK,puien=[rij(r) for r in J['puien']+buiten()],gangen=J['gangen'],vloer=J['vloer'] or 0,eigen=EIG,leeg={}),open(f'{OUT}/winkels.json','w'),ensure_ascii=False,separators=(',',':')); print('winkels.json',os.path.getsize(f'{OUT}/winkels.json'))
    pickle.dump(S,open(f'{D}/uit_panden_open.pkl','wb'),4); print('volumes',len(V),'geknipt dichtbij/ver/muurlijnen',tot)
