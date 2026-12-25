"""Vrije doorgang: bomen, palen en hekken die op een rijstrook, fietspad of looproute staan worden opzij gezet of onderbroken.
De hartlijnen (Overture) en de ingemeten punten (BGT) komen uit verschillende bronnen en liggen soms een meter uit elkaar."""
import numpy as np,shapely
def stroken(edges,groep):
    """rijlijnen zoals het verkeer in het spel ze volgt (zie carOff in game/js/actors.js): lijnstukken met hoogte"""
    A=[];B=[]
    for e in edges:
        k=e['k'];g='auto' if k<=6 else 'fiets' if k==7 else 'voet'
        if g!=groep: continue
        c=np.array(e['p'],float).reshape(-1,3)
        if len(c)<2: continue
        t=np.zeros_like(c[:,:2]); t[1:-1]=c[2:,:2]-c[:-2,:2]; t[0]=c[1,:2]-c[0,:2]; t[-1]=c[-1,:2]-c[-2,:2]; t/=np.maximum(np.hypot(*t.T),1e-6)[:,None]; n=np.column_stack([t[:,1],-t[:,0]])
        o=(0. if k<=2 else .1) if e['o'] else 1.75 if k<=2 else .9 if k==6 else 1.4
        for w in ([o] if e['o'] else [o,-o]) if g=='auto' else [.75,-.75] if g=='fiets' else [.5,-.5]:
            q=c.copy(); q[:,:2]+=n*w; A.append(q[:-1]); B.append(q[1:])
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
