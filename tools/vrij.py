"""Vrije doorgang: bomen, palen en hekken die op een rijstrook, fietspad of looproute staan worden opzij gezet of onderbroken.
De hartlijnen (Overture) en de ingemeten punten (BGT) komen uit verschillende bronnen en liggen soms een meter uit elkaar."""
import numpy as np,shapely
def stroken(edges,groep):
    """rijlijnen zoals het verkeer in het spel ze volgt (zie carOff in game/engine/leven/aanvoer.js): lijnstukken met hoogte"""
    A=[];B=[]
    for e in edges:
        k=e['k'];g='auto' if k<=6 else 'fiets' if k==7 else 'voet'
        if g!=groep: continue
        c=np.array(e['p'],float).reshape(-1,3)
        if len(c)<2: continue
        t=np.zeros_like(c[:,:2]); t[1:-1]=c[2:,:2]-c[:-2,:2]; t[0]=c[1,:2]-c[0,:2]; t[-1]=c[-1,:2]-c[-2,:2]; t/=np.maximum(np.hypot(*t.T),1e-6)[:,None]; n=np.column_stack([t[:,1],-t[:,0]])
        o=(0. if k<=2 else .1) if e['o'] else 1.75 if k<=2 else .9 if k==6 else 1.4
        rm=np.asarray(e.get('w',[9.]*len(c)),float)   # in een nauwe doorgang komt de rijlijn naar het midden
        for w in ([o] if e['o'] else [o,-o]) if g=='auto' else [.75,-.75] if g=='fiets' else [.5,-.5]:
            q=c.copy(); q[:,:2]+=n*(np.sign(w)*np.minimum(abs(w),rm))[:,None]; A.append(q[:-1]); B.append(q[1:])
    A,B=np.concatenate(A),np.concatenate(B); return A,B,shapely.STRtree(shapely.linestrings(np.stack([A[:,:2],B[:,:2]],1)))
class Net:
    def __init__(s,edges): s.g={k:stroken(edges,k) for k in('auto','fiets','voet')}
    def dichtst(s,g,P,z,r):
        """dichtstbijzijnde punt op een strook van soort g op dezelfde hoogte: (index, afstand, voetpunt)"""
        A,B,T=s.g[g]; i,j=T.query(shapely.points(P),predicate='dwithin',distance=r); a,b=A[j],B[j]; d=b[:,:2]-a[:,:2]; t=np.clip(((P[i]-a[:,:2])*d).sum(1)/np.maximum((d*d).sum(1),1e-9),0,1); q=a[:,:2]+d*t[:,None]; h=a[:,2]+(b[:,2]-a[:,2])*t; ok=np.abs(h-z[i])<1.7
        i,q=i[ok],q[ok]; D=np.hypot(*(P[i]-q).T); o=np.lexsort((D,i)); i,q,D=i[o],q[o],D[o]; u,e=np.unique(i,return_index=True); return u,D[e],q[e]
    def opzij(s,P,z,ruim,vast=None,stap=1.6):
        """schuift punten uit de stroken; ruim = vrije maat per soort. Geeft nieuwe plekken en wie er dan nog in een rijstrook staat"""
        P=np.array(P,float); P0=P.copy(); z=np.asarray(z,float)
        for _ in range(5):
            for g in('voet','fiets','auto'):
                i,D,q=s.dichtst(g,P,z,ruim[g])
                if not len(i): continue
                r=P[i]-q; l=np.maximum(D,1e-6)[:,None]; r=np.where(l>.02,r/l,P[i]*0+[.7071,.7071]); P[i]=q+r*(ruim[g]+.03)
        m=np.hypot(*(P-P0).T); ver=m>stap; P[ver]=P0[ver]
        if vast is not None: f=vast(P)&~vast(P0); P[f]=P0[f]
        i,D,q=s.dichtst('auto',P,z,ruim['auto']*.8); weg=np.zeros(len(P),bool); weg[i]=True; return P,weg,(np.hypot(*(P-P0).T)>.02)
    def hekken(s,W,open_):
        """onderbreekt hekken waar een strook erdoorheen gaat en schuift hekken die er net langs lopen een stukje opzij"""
        W=np.asarray(W,float); L=shapely.linestrings(np.stack([W[:,:2],W[:,3:5]],1)); gat=[[] for _ in W]; zc=(W[:,2]+W[:,5])/2
        for g in('auto','fiets','voet'):
            A,B,T=s.g[g]; i,j=T.query(L,predicate='intersects'); h=(A[j,2]+B[j,2])/2; ok=(np.abs(h-zc[i])<1.7)
            for a,b in zip(i[ok],j[ok]): gat[a].append(T.geometries[b].buffer(open_[g],cap_style='flat'))
        uit=[]; n=0; kr=np.array([bool(q) for q in gat])
        for k in np.nonzero(kr)[0]:
            w=W[k]; n+=1; l=shapely.line_interpolate_point; r=shapely.difference(L[k],shapely.union_all(gat[k]))
            for q in shapely.get_parts(r):
                if q.length<.35: continue
                c=shapely.get_coordinates(q); f=[np.hypot(*(p-w[:2]))/max(L[k].length,1e-6) for p in(c[0],c[-1])]; uit.append((*c[0],w[2]+(w[5]-w[2])*f[0],*c[-1],w[2]+(w[5]-w[2])*f[1],w[6],w[7]))
        R=W[~kr].copy(); m=R[:,7]!=5   # brugleuningen horen bij de dekrand en blijven staan
        ruim=dict(auto=open_['auto']-.15,fiets=open_['fiets']-.2,voet=open_['voet']-.25); sch=0
        for a in((0,1,2),(3,4,5)): P,_,v=s.opzij(R[m][:,a[:2]],R[m][:,a[2]],ruim,stap=.9); sch+=int(v.sum()); q=R[m]; q[:,a[0]],q[:,a[1]]=P[:,0],P[:,1]; R[m]=q
        print('hekken: doorgang gemaakt in',n,'stukken; punten opzij',sch); return np.concatenate([R,np.array(uit).reshape(-1,8)]).astype('<f4')
def van_de_gevel(edges,muren,vast,rondes=3):
    """trekt hartlijnen die te dicht langs een gevel lopen naar het midden van de vrije ruimte; knooppunten schuiven voor alle wegen gelijk mee"""
    W=np.asarray(muren,float); L=shapely.linestrings(np.stack([W[:,:2],W[:,2:4]],1)); T=shapely.STRtree(L); C=[np.array(e['p'],float).reshape(-1,3) for e in edges]
    ruim=np.array([(0 if e['o'] and e['k']<=2 else .1 if e['o'] else 1.75 if e['k']<=2 else .9 if e['k']==6 else 1.4)+1.12 if e['k']<=6 else 1.25 if e['k']==7 else .95 for e in edges]); C0=[c.copy() for c in C]; n0=0
    lang=np.concatenate([[i]*len(c) for i,c in enumerate(C)]); knoop=np.full(len(lang),-1); s=0
    for e,c in zip(edges,C): knoop[s]=e['a']; knoop[s+len(c)-1]=e['b']; s+=len(c)
    staat=vast(np.concatenate(C)[:,:2])
    for r in range(rondes):
        P=np.concatenate(C); N=[]
        for c in C:
            t=np.zeros_like(c[:,:2]); t[1:-1]=c[2:,:2]-c[:-2,:2]; t[0]=c[1,:2]-c[0,:2]; t[-1]=c[-1,:2]-c[-2,:2]; t/=np.maximum(np.hypot(*t.T),1e-6)[:,None]; N.append(np.column_stack([t[:,1],-t[:,0]]))
        N=np.concatenate(N); i,j=T.query(shapely.points(P[:,:2]),predicate='dwithin',distance=4.2); a=W[j]; ok=(P[i,2]+.3<a[:,5])&(P[i,2]+1.7>a[:,4]); i,a=i[ok],a[ok]
        d=a[:,2:4]-a[:,:2]; t=np.clip(((P[i,:2]-a[:,:2])*d).sum(1)/np.maximum((d*d).sum(1),1e-9),0,1); v=a[:,:2]+d*t[:,None]-P[i,:2]; w=(v*N[i]).sum(1); D=np.hypot(*v.T); dw=np.abs(w)>.6*D   # alleen muren opzij, niet in het verlengde
        R=np.full(len(P),9.); l=np.full(len(P),9.); np.minimum.at(R,i[dw&(w>0)],D[dw&(w>0)]); np.minimum.at(l,i[dw&(w<=0)],D[dw&(w<=0)]); q=ruim[lang]; sch=np.where((R<q)&(l>=R),-np.minimum(q-R,np.maximum(0,(l-R)/2)),np.where((l<q)&(R>l),np.minimum(q-l,np.maximum(0,(R-l)/2)),0.)); V=N*sch[:,None]
        sch[staat]=0; k=knoop>=0; som=np.zeros((knoop.max()+1,2)); tel=np.zeros(knoop.max()+1); m=k&(np.abs(sch)>.01); np.add.at(som,knoop[m],V[m]); np.add.at(tel,knoop[m],1); V[k]=som[knoop[k]]/np.maximum(tel[knoop[k]],1)[:,None]; V[staat]=0; n0=max(n0,int((np.abs(sch)>.05).sum())); s=0
        for c in C: c[:,:2]+=V[s:s+len(c)]; s+=len(c)
    for e,c,o in zip(edges,C,C0):
        v=c[:,:2]-o[:,:2]; m=np.hypot(*v.T); f=np.minimum(1,2.2/np.maximum(m,1e-6))[:,None]; c[:,:2]=o[:,:2]+v*f; e['p']=np.round(c,2).ravel().tolist()
    print('wegpunten van de gevel getrokken',n0)
def strookmaat(e):
    """(afstand van de hartlijn tot de rijlijn, halve breedte van wie er rijdt of loopt)"""
    k=e['k']; return (((0. if k<=2 else .1) if e['o'] else 1.75 if k<=2 else .9 if k==6 else 1.4),.86) if k<=6 else (.75,.42) if k==7 else (.5,.36)
def omleiden(edges,muren,land,zacht,cel=.25):
    """waar een baan na van_de_gevel nog een muur raakt: de kortste vrije weg eromheen, gezocht op een fijn rooster. Geeft elk punt ook mee hoe ver de rijlijn
    daar uit het midden mag (vierde getal), zodat het verkeer in een nauwe doorgang naar het midden komt. Doodlopende stukken achter een muur vervallen."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    W=np.asarray(muren,float); W=W[np.hypot(W[:,2]-W[:,0],W[:,3]-W[:,1])>.02]; T=shapely.STRtree(shapely.linestrings(np.stack([W[:,:2],W[:,2:4]],1)))
    def paren(P,z,r):
        i,j=T.query(shapely.points(P),predicate='dwithin',distance=r); a=W[j]; ok=(z[i]+.3<a[:,5])&(z[i]+1.7>a[:,4]); i,a=i[ok],a[ok]; d=a[:,2:4]-a[:,:2]; t=np.clip(((P[i]-a[:,:2])*d).sum(1)/np.maximum((d*d).sum(1),1e-9),0,1); v=a[:,:2]+d*t[:,None]-P[i]; return i,v
    def vrij(P,z,r=3.2):
        i,v=paren(P,z,r); D=np.full(len(P),r); np.minimum.at(D,i,np.hypot(*v.T)); return D
    def dicht(c,s=.5):
        """hartlijn met een punt per s meter"""
        d=np.r_[0,np.cumsum(np.hypot(*np.diff(c[:,:2],axis=0).T))]; n=max(2,int(np.ceil(d[-1]/s))+1); t=np.linspace(0,d[-1],n); return np.column_stack([np.interp(t,d,c[:,k]) for k in range(3)])
    C=[np.array(e['p'],float).reshape(-1,3) for e in edges]; kn={}
    for i,(e,c) in enumerate(zip(edges,C)):
        if len(c)>1: kn.setdefault(e['a'],[]).append((i,0)); kn.setdefault(e['b'],[]).append((i,-1))
    # --- knooppunten die in of tegen een muur staan gaan naar de dichtstbijzijnde vrije plek
    ks=list(kn); P=np.array([C[kn[k][0][0]][kn[k][0][1]] for k in ks]); nodig=np.array([min(sum(strookmaat(edges[i])) for i,_ in kn[k]) for k in ks]); D=vrij(P[:,:2],P[:,2]); los=set(); g=np.arange(-4,4.01,.25); gx,gy=[q.ravel() for q in np.meshgrid(g,g)]; R=np.hypot(gx,gy); n_=0
    for m in np.nonzero(D<np.minimum(nodig*.8,1.1))[0]:
        Q=P[m,:2]+np.column_stack([gx,gy]); d=vrij(Q,np.full(len(Q),P[m,2])); c=R+3*np.maximum(0,nodig[m]-d)+np.where(d<.3,99,0)+1.2*zacht(Q); b=int(np.argmin(c))
        if c[b]>9: los.add(ks[m]); continue
        n_+=1; h=P[m,2] if abs(land(Q[b:b+1])[0]-P[m,2])>.7 else land(Q[b:b+1])[0]
        for i,s in kn[ks[m]]: C[i][s]=[*Q[b],h]
    # --- per baan de stukken die een muur raken
    weg=[]; nr=0; vast=0; ing=0
    for i,(e,c) in enumerate(zip(edges,C)):
        if len(c)<2: continue
        o,r=strookmaat(e); q=dicht(c); fout=False
        for poging in range(2):
            i_,v=paren(q[:,:2],q[:,2],3.2); Dv=np.hypot(*v.T); d=np.full(len(q),3.2); np.minimum.at(d,i_,Dv)
            t=np.gradient(q[:,:2],axis=0); t/=np.maximum(np.hypot(*t.T),1e-6)[:,None]; w=v[:,0]*t[i_,1]-v[:,1]*t[i_,0]; zij=np.abs(w)>.5*Dv; re=np.full(len(q),3.2); li=re.copy(); np.minimum.at(re,i_[zij&(w>0)],Dv[zij&(w>0)]); np.minimum.at(li,i_[zij&(w<=0)],Dv[zij&(w<=0)])
            midden=(np.abs(re-li)<.22)&(np.minimum(re,li)<=d+.05)&(d>.42); bad=(d<o+r-.03)&~midden
            if not bad.any(): break
            idx=np.nonzero(bad)[0]; runs=np.split(idx,np.nonzero(np.diff(idx)>12)[0]+1); nieuw=[]; van=0; fout=False
            for run in runs:
                a,b=max(run[0]-9,0),min(run[-1]+9,len(q)-1); a=max(a,van); S,E_=q[a],q[b]; s=q[a:b+1]; pad=max(6.,.35*np.hypot(*(E_-S)[:2])); lo=s[:,:2].min(0)-pad; nn=np.minimum(np.ceil((s[:,:2].max(0)+pad-lo)/cel).astype(int)+1,460)
                X,Y=np.meshgrid(np.arange(nn[0]),np.arange(nn[1]),indexing='ij'); G=lo+np.column_stack([X.ravel(),Y.ravel()])*cel; dl=np.full(len(G),1e9); zg=np.zeros(len(G))
                for k0 in range(0,len(s),max(1,len(s)//60)):
                    dd=np.hypot(G[:,0]-s[k0,0],G[:,1]-s[k0,1]); m=dd<dl; dl[m]=dd[m]; zg[m]=s[k0,2]
                kand=T.query(shapely.box(*lo,*(lo+nn*cel))); df=np.full(len(G),o+r+.5)
                for a_ in W[kand]:
                    if a_[5]<s[:,2].min()+.3 or a_[4]>s[:,2].max()+1.7: continue
                    e_=a_[2:4]-a_[:2]; tt=np.clip(((G-a_[:2])@e_)/(e_@e_),0,1); dd=np.hypot(G[:,0]-a_[0]-e_[0]*tt,G[:,1]-a_[1]-e_[1]*tt); ok=(zg+.3<a_[5])&(zg+1.7>a_[4]); df=np.where(ok,np.minimum(df,dd),df)
                kost=1+9*np.maximum(0,(o+r+.06-df)/(o+r))**2+(df<r+.05)*4+1.3*zacht(G)+.05*np.minimum(dl,8)**1.5; kost[df<.27]=1e5; K=kost.reshape(nn); I=np.arange(K.size).reshape(nn); rij=[];kol=[];gew=[]
                for dx,dy,l in((1,0,1.),(0,1,1.),(1,1,1.4142),(1,-1,1.4142),(2,1,2.236),(1,2,2.236),(2,-1,2.236),(1,-2,2.236)):
                    u=I[:nn[0]-dx,max(0,-dy):nn[1]-max(0,dy)].ravel(); v_=I[dx:,max(0,dy):nn[1]+min(0,dy)].ravel(); rij.append(u); kol.append(v_); gew.append((K.flat[u]+K.flat[v_])/2*l*cel)
                M=coo_matrix((np.concatenate(gew),(np.concatenate(rij),np.concatenate(kol))),shape=(K.size,)*2).tocsr(); cl=lambda p:int(I[tuple(np.clip(np.round((p[:2]-lo)/cel).astype(int),0,nn-1))]); ds,vo=dijkstra(M,directed=False,indices=cl(S),return_predecessors=True)
                eind=cl(E_)
                if ds[eind]>2e4: fout=True; break
                pad_=[eind]
                while vo[pad_[-1]]>=0: pad_.append(vo[pad_[-1]])
                p=G[pad_[::-1]]; p[0],p[-1]=S[:2],E_[:2]
                for _ in range(6): p[1:-1]=p[1:-1]*.5+(p[:-2]+p[2:])*.25
                pr=np.array([np.argmin(np.hypot(s[:,0]-x,s[:,1]-y)) for x,y in p]); z=s[np.maximum.accumulate(pr),2]; la=land(p); z=np.where(np.abs(la-z)<.7,la,z); nieuw+=[q[van:a],np.column_stack([p,z])]; van=b+1; nr+=1
            if fout: break
            q=dicht(np.concatenate([*nieuw,q[van:]]))
        if fout:   # helemaal dicht: een doodlopend stuk inkorten tot voor de muur, anders vervalt de baan
            d=vrij(q[:,:2],q[:,2]); ok=d>.3; ea,eb=len(kn[e['a']])==1,len(kn[e['b']])==1; nk=int(np.argmax(~ok)) if ea<eb or not ea and not eb else 0; f=np.nonzero(~ok)[0]
            if eb and len(f) and f[0]*.5>5: q=q[:f[0]-1]; ing+=1
            elif ea and len(f) and (len(q)-1-f[-1])*.5>5: q=q[f[-1]+2:]; ing+=1
            else: weg.append(i); continue
        l=shapely.LineString(q[:,:2]).simplify(.05); k=shapely.get_coordinates(shapely.segmentize(l,6.)); ii=np.r_[0,np.array([np.argmin(np.hypot(q[:,0]-x,q[:,1]-y)) for x,y in k[1:-1]],int),len(q)-1]; C[i]=np.column_stack([k,q[ii,2]])
    # --- ruimte naast de hartlijn
    for i,(e,c) in enumerate(zip(edges,C)):
        o,r=strookmaat(e); d=vrij(c[:,:2],c[:,2]) if len(c)>1 else np.full(len(c),3.2)
        if len(c)>1:   # tussen twee punten kan het nauwer zijn
            q=dicht(c); dq=vrij(q[:,:2],q[:,2]); s=np.r_[0,np.cumsum(np.hypot(*np.diff(c[:,:2],axis=0).T))]; sq=np.linspace(0,s[-1],len(q)); j=np.clip(np.searchsorted(s,sq,side='right')-1,0,len(c)-2)
            np.minimum.at(d,j,dq); np.minimum.at(d,j+1,dq)
        e['w']=np.clip(d-r-.02,0,2.5).round(2).tolist(); e['p']=np.round(c,2).ravel().tolist(); vast+=int((np.array(e['w'])<o).sum())
    print('omleidingen',nr,'knopen verzet',n_,'ingekort',ing,'vervallen',len(weg),collections_teller(edges,weg),'punten met minder ruimte',vast); w_=set(weg); return [e for i,e in enumerate(edges) if i not in w_]
def collections_teller(edges,weg):
    import collections; return dict(collections.Counter(edges[i]['k'] for i in weg))

def geparkeerd(C,H,punten,L=4.55,B=1.95):
    """geparkeerde auto's staan nergens door een hek, muur, boom of paal: eerst een stukje opschuiven, anders weg. C = (x,y,z,richting), H = lijnstukken (x,y,x2,y2,laag,hoog)"""
    C=np.asarray(C,float).copy(); H=np.asarray(H,float); P=np.asarray(punten,float); T=shapely.STRtree(shapely.linestrings(np.stack([H[:,:2],H[:,2:4]],1))); TP=shapely.STRtree(shapely.points(P[:,:2]))
    def vak(c): u=np.column_stack([np.cos(c[:,3]),np.sin(c[:,3])]); n=np.column_stack([-u[:,1],u[:,0]]); return shapely.polygons(np.stack([c[:,:2]+u*a*L/2+n*b*B/2 for a,b in((1,1),(-1,1),(-1,-1),(1,-1))],1))
    def raakt(c):
        v=vak(c); r=np.zeros(len(c),bool); i,j=T.query(v,predicate='intersects'); r[i[(H[j,4]<c[i,2]+1.4)&(H[j,5]>c[i,2]+.25)]]=True; i,j=TP.query(v,predicate='dwithin',distance=.12); r[i[np.abs(P[j,2]-c[i,2])<1.5]]=True; return r
    fout=raakt(C); n0=int(fout.sum()); idx=np.nonzero(fout)[0]
    for a,b in((.3,0),(-.3,0),(.6,0),(-.6,0),(0,.3),(0,-.3),(.9,0),(-.9,0),(.4,.3),(-.4,.3),(.4,-.3),(-.4,-.3),(0,.55),(0,-.55)):
        if not len(idx): break
        q=C[idx].copy(); u=np.column_stack([np.cos(q[:,3]),np.sin(q[:,3])]); q[:,0]+=u[:,0]*a-u[:,1]*b; q[:,1]+=u[:,1]*a+u[:,0]*b; r=raakt(q); C[idx[~r]]=q[~r]; idx=idx[r]
    weg=np.zeros(len(C),bool); weg[idx]=True; print("geparkeerd: opgeschoven",n0-len(idx),'weg',len(idx),'van',len(C)); return C[~weg].astype('<f4')
