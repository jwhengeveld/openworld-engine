"""Stap 5: logo's. Van elk merk een scherpe plaat in een gezamenlijke atlas plus de omtrek ervan, waar het spel dikke 3D-letters van maakt.
Kleine plaatjes worden vergroot en per kleur opnieuw scherp getrokken. Zaken zonder logobestand krijgen letters uit een vrij lettertype.
NG_LOGOS = map met logo_ruw/, logo_c/ en npm/fonts (de bronbestanden zelf staan niet in de repository)."""
import os,sys,io,json,glob,gzip,math,re,zlib
from stad import OUT as STADSMAP
import numpy as np, scipy.ndimage as ndi, shapely, contourpy
from PIL import Image,ImageDraw,ImageFont
from multiprocessing import Pool
H=os.path.dirname(os.path.abspath(__file__)); WK=f'{H}/winkels'; B=os.environ.get('NG_LOGOS',f'{H}/../work/logos'); OUT=f'{H}/../game'; ZIJDE=4096
rgb=lambda h:np.array([int(h[i:i+2],16) for i in(0,2,4)],float)/255
MERK={l.split('|')[0]:l.rstrip('\n').split('|') for l in open(f'{WK}/merken.txt') if l[0]!='#'}; LET={l.split('|')[0]:l.rstrip('\n').split('|')[1:] for l in open(f'{WK}/letters.txt') if l[0]!='#'}
LKL=dict(kwikfit='ffffff',eyewish='7a9a1c',ok='e2001a')
VLAK=dict(alu='c9ccce',eik='c79a63',antr='34383c')
def font(naam,dik,px):
    from fontTools.ttLib import TTFont
    it='italic' if dik.endswith('i') else 'normal'; d=int(dik.rstrip('i')); f=[q for q in glob.glob(f'{B}/npm/fonts/{naam}/files/*latin-*.woff2') if 'ext' not in q]; f=[q for q in f if it in q] or f; f=min(f,key=lambda q:abs(int(re.search(r'latin-(\d+)',q)[1])-d)); t=TTFont(f); t.flavor=None; b=io.BytesIO(); t.save(b); b.seek(0); return ImageFont.truetype(b,px)
def tekst(s,naam,dik,kleur,px=420):
    f=font(naam,dik,px); x0,y0,x1,y1=f.getbbox(s); im=Image.new('L',(x1-x0+40,y1-y0+40)); ImageDraw.Draw(im).text((20-x0,20-y0),s,font=f,fill=255); a=np.asarray(im)/255.; return np.dstack([np.broadcast_to(kleur,(*a.shape,3)),a])
BIJ=dict(kolapasi='Kolapasi',hudson='Hudson',feelings='Feelings',pannenkoe='Pannekoe',goya='logo-goya')   # grotere versies
SI=('lidl','mcdonalds','shell','peugeot')
def bron(m):
    q=m[3]
    if m[0] in BIJ:
        l=sorted(f for f in os.listdir(f'{B}/logo_x') if f.startswith(BIJ[m[0]]))
        if l: return f'{B}/logo_x/{l[0]}'
    if m[0] in SI: return f'{B}/npm/si/package/icons/{m[0]}.svg'
    if q[0]!='-' and q[:2]!='c:': l=sorted((f for f in os.listdir(f'{B}/logo_ruw') if f.startswith(q)),key=lambda f:(f.rsplit('.',1)[0]!=q,f)); return f'{B}/logo_ruw/{l[0]}' if l else None
    if q[:2]=='c:': l=sorted(f for f in os.listdir(f'{B}/logo_c') if f.lower().startswith(q[2:].lower())); return f'{B}/logo_c/{l[0]}' if l else None
def beeld(f):
    if f.endswith('.svg'):
        import resvg_py; return np.asarray(Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_path=f,width=1600)))).convert('RGBA'))/255.
    return np.asarray(Image.open(f).convert('RGBA'))/255.
def snij(A,lim=.12,rand=2):
    m=A[...,3]>lim; r=np.nonzero(m.any(1))[0]; c=np.nonzero(m.any(0))[0]
    if not len(r): return A
    return np.pad(A[r[0]:r[-1]+1,c[0]:c[-1]+1],((rand,rand),(rand,rand),(0,0)))
def rand_(A): return np.concatenate([A[0],A[-1],A[:,0],A[:,-1]])
def zonder(A,bg):
    """effen achtergrond wegrekenen"""
    d=np.abs(A[...,:3]-bg).max(-1); loc=ndi.maximum_filter(d,5); a=np.clip((d-.02)/np.maximum(loc-.02,.2),0,1); a[d<.03]=0; c=np.where(a[...,None]>.02,(A[...,:3]-(1-a[...,None])*bg)/np.maximum(a[...,None],.02),bg); return np.dstack([np.clip(c,0,1),a*A[...,3]])
def buitenom(A,bg,d0=.10):
    """alleen de achtergrond die aan de rand vastzit"""
    d=np.abs(A[...,:3]-bg).max(-1)*(A[...,3]>.05); lab,n=ndi.label(d<d0); r=np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])); m=np.isin(lab,r[r>0]); rand=ndi.binary_dilation(m,iterations=2)&~m; Z=zonder(A,bg); q=A.copy(); q[m]=0; q[rand]=Z[rand]; return q
HOUD={'bagels','multivlaai','kippie','normal','burcht'}; WITBINNEN={'subway'}; ENKEL={'wills','jackjean'}
def losmaken(A,recolor,vlak,naam=''):
    """achtergrond weg. Een gekleurde plaat blijft staan, tenzij de letters een andere kleur krijgen of de plaat dezelfde kleur heeft als de lichtbak"""
    for _ in range(3):
        A=snij(A); M=ndi.binary_fill_holes(A[...,3]>.6); k=max(2,int(min(A.shape[:2])*.02)); r=ndi.binary_erosion(M,iterations=k); r&=~ndi.binary_erosion(r,iterations=k); q=A[r&(A[...,3]>.9)][:,:3]; dek=M.mean()
        if len(q)<12 or dek<.70 or naam in HOUD: return A
        bg=np.median(q,0); e=(np.abs(q-bg).max(1)<.12).mean(); wit=bg.min()>.86
        if e<.5 or not(wit or recolor or np.abs(bg-vlak).max()<.16): return A
        if naam in ENKEL: return snij(zonder(A,bg))
        Q=snij(buitenom(A,bg)); m=ndi.binary_fill_holes(Q[...,3]>.5)
        if naam in WITBINNEN: return Q
        if wit and m.mean()>.70: A=Q; continue   # op wit staat een gekleurde plaat
        m=ndi.binary_erosion(M,iterations=1); A=zonder(A,bg); A[...,3]*=m; return snij(A)
    return A
def kleuren(A,mx=14):
    """hoofdkleuren uit de vlakke stukken"""
    P=A[...,:3]; v=np.zeros(P.shape[:2])
    for s in((0,1),(1,0),(0,-1),(-1,0)): v=np.maximum(v,np.abs(np.roll(P,s,(0,1))-P).max(-1)+np.abs(np.roll(A[...,3],s,(0,1))-A[...,3]))
    m=(A[...,3]>.9)&(v<.07)
    if m.sum()<60: m=(A[...,3]>.9)&(v<.2)
    if m.sum()<30: m=A[...,3]>.7
    q=P[m]; k=np.round(q*12).astype(int); u,ix,n=np.unique(k,axis=0,return_inverse=True,return_counts=True); ix=ix.ravel(); c=np.array([np.median(q[ix==i],0) if n[i]>4 else q[ix==i].mean(0) for i in range(len(u))]) if len(u)<4000 else u/12; o=np.argsort(-n); K=[]; N=[]
    for i in o:
        d=[np.abs(c[i]-z).max() for z in K]
        if d and min(d)<.13: N[int(np.argmin(d))]+=n[i]; continue
        K.append(c[i]); N.append(int(n[i]))
    N=np.array(N); K=np.array(K); g=N>max(.006*N.sum(),6); K=K[g][:mx]
    # dunne letters hebben geen vlak stuk: kleuren die niet als mengsel van twee andere te verklaren zijn erbij
    q=P[A[...,3]>.85]
    for _ in range(4):
        if len(q)<20 or len(K)>=mx: break
        d=np.min([np.abs(q-z).max(1) for z in K],0)
        for a in range(len(K)):
            for b in range(a+1,len(K)): v_=K[b]-K[a]; t=np.clip((q-K[a])@v_/max(v_@v_,1e-6),0,1)[:,None]; d=np.minimum(d,np.abs(q-K[a]-t*v_).max(1))
        n=d>.22
        if n.sum()<max(12,.004*len(q)): break
        h=d>=np.percentile(d[n],80); K=np.vstack([K,np.median(q[h],0)])
    return K,len(u),1.
def scherp(A,w,h,vloeiend=False):
    """naar (w,h) pixels, met scherpe randen als het plaatje vergroot moet worden"""
    f=w/A.shape[1]; Pm=A.copy(); Pm[...,:3]*=A[...,3:]; res=lambda M,s:np.dstack([np.asarray(Image.fromarray(M[...,i].astype('f4')).resize(s,Image.LANCZOS)) for i in range(M.shape[2])])
    if f<.8 or vloeiend: q=np.clip(res(Pm,(w,h)),0,1)
    else:
        K,_,_=kleuren(A); ss=3; W,H_=w*ss,h*ss; U=res(Pm,(W,H_)); Z=np.vstack([np.zeros(4),np.column_stack([K,np.ones(len(K))])]); D=np.stack([((U-z)**2*[1,1,1,1.6]).sum(-1) for z in Z]); L=D.argmin(0); r=f*ss
        k=max(1,int(round(r*.55))); st=ndi.generate_binary_structure(2,1); goed=np.zeros(L.shape,bool)
        for i in range(len(Z)): goed|=ndi.binary_opening(L==i,st,iterations=k)&(L==i)
        big=[i for i in range(len(Z))]; j=ndi.distance_transform_edt(~goed,return_distances=False,return_indices=True); dun=~goed
        # dunne streepjes die echt bij het logo horen houden hun kleur; randkleuren niet
        L2=L[tuple(j)]; lin=np.zeros_like(dun)
        for i in range(len(Z)):
            q=dun&(L==i); buur=ndi.uniform_filter((D[i]).astype('f4'),max(3,k)); lin|=q&(buur<.02)
        L=np.where(dun&~lin,L2,L); sg=max(.6,r*.33); G=np.stack([ndi.gaussian_filter((L==i).astype('f4'),sg) for i in range(len(Z))]); L=G.argmax(0); q=Z[L]; q=q.copy(); q[...,:3]*=q[...,3:]; q=q.reshape(h,ss,w,ss,4).mean((1,3))
    a=q[...,3:]; return np.dstack([np.where(a>.004,q[...,:3]/np.maximum(a,.004),0),a[...,0]])
def omtrek(a):
    p=np.pad(a,1); g=contourpy.contour_generator(z=p,fill_type='OuterOffset').filled(.5,9); o=[]
    for pts,of in zip(*g):
        r=[pts[of[i]:of[i+1]]-1 for i in range(len(of)-1)]; q=shapely.make_valid(shapely.Polygon(r[0],r[1:])).simplify(.42)
        for s in shapely.get_parts(q):
            if s.geom_type=='Polygon' and s.area>3: o.append([np.round(shapely.get_coordinates(s.exterior)[:-1]*8).astype(int).ravel().tolist()]+[np.round(shapely.get_coordinates(i)[:-1]*8).astype(int).ravel().tolist() for i in s.interiors if shapely.Polygon(i).area>1.5])
    return o
def uitlopen(q):
    """kleur ook onder de doorzichtige rand laten doorlopen"""
    m=q[...,3]>.6
    if not m.any(): return q
    j=ndi.distance_transform_edt(~m,return_distances=False,return_indices=True); q=q.copy(); q[...,:3]=np.where(m[...,None],q[...,:3],q[...,:3][tuple(j)]); return q
AFK=dict(koster=(0,0,1,.60),solow=(0,0,1,.66),dekom=(0,.3,.245,.7),thepoint=(0,0,1,.70),norah=(0,0,1,.80),scapino=(.02,.405,.98,.625),athletesfoot=(0,0,.965,1),tui=(.02,.15,.98,.85),vodafone=(0,0,1,.78),jonesjones=(0,.2,1,.60),kolapasi=(0,0,1,.79))   # deel van het plaatje dat het logo is (zonder adresregels)
GLAD={'odido','bliss','karadag','bagels','vandal','hypotheker','pannenkoe'}
def si(k,q):
    """eenkleurige omtrek (simple-icons, CC0) weer in de merkkleuren"""
    a=q[...,3]; h,w=a.shape; o=np.zeros((h,w,4)); C=lambda c:np.append(rgb(c),1.)
    if k=='mcdonalds': o[...,:3]=rgb('ffbc0d'); o[...,3]=a; return o
    if k=='peugeot': o[...,:3]=1; o[...,3]=a; return o
    yy,xx=np.mgrid[:h,:w]; r=np.hypot(xx-w/2+.5,yy-h/2+.5)/w
    if k=='lidl': o[:]=C('0050aa'); o[r<.458]=C('e60a14'); o[r<.43]=C('fff000'); t=(a>.5)&(r<.42); lab,n=ndi.label(t); o[t]=C('0050aa'); \
        [o.__setitem__(lab==i,C('e60a14')) for i in range(1,n+1) if .3<np.nonzero(lab==i)[1].mean()/w<.48]; return o
    m=a>.5; lab,n=ndi.label(~m); r=np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])); o[~np.isin(lab,r)]=C('fbce07'); o[m]=C('dd1d21'); return o
def maak(a):
    naam,soort,arg,px=a
    try:
        if soort=='t': A=snij(tekst(*arg)); vl=False
        else:
            m=arg; f=bron(m); A=beeld(f)
            if naam in AFK: x0,y0,x1,y1=AFK[naam]; h,w=A.shape[:2]; A=A[int(y0*h):int(y1*h),int(x0*w):int(x1*w)]
            if naam=='benjamin': h,w=A.shape[:2]; yy,xx=np.mgrid[:h,:w]; g=(yy>h*.625)&(A[...,3]>.9)&(np.hypot((xx-w/2)/(w*.47),(yy-h*.527)/(h*.27))<1); A=A.copy(); A[g,:3]=np.median(A[g][:,:3],0)
            rec=m[5]!='logo'; vk=VLAK.get(m[4],m[4]); A=si(naam,A) if naam in SI else losmaken(A,rec,rgb(vk),naam); vl=naam in GLAD; rec&=naam not in SI
            if rec: A=A.copy(); A[...,:3]=1. if m[5]=='wit' else rgb(m[5])
            A=snij(A,.3,1)
        r=A.shape[1]/A.shape[0]; w=math.sqrt(px*r); h=w/r; s=min(1,1000/w,440/h); w,h=max(8,int(w*s)),max(8,int(h*s)); q=scherp(A,w,h,vl); return naam,uitlopen(np.clip(q,0,1)),omtrek(q[...,3])
    except Exception as e: return naam,None,repr(e)
STIJL=dict(kapper=['raleway|600','playfair-display|600','great-vibes|400'],schoonheid=['cormorant-garamond|600','great-vibes|400','raleway|500'],nagels=['dancing-script|700','great-vibes|400'],eten=['playfair-display|700','merriweather|700','abril-fatface|400','lobster|400'],snack=['fredoka|600','lobster|400','bebas-neue|400'],super=['montserrat|800','fredoka|600','archivo-black|400'],gym=['montserrat|900i','bebas-neue|400','oswald|700'],kroeg=['abril-fatface|400','lobster|400'],cafe=['pacifico|400','quicksand|700'],bakker=['lobster|400','merriweather|700'],bloemen=['kaushan-script|400','dancing-script|700'],slager=['merriweather|700','oswald|600'],kleding=['jost|500','cormorant-garamond|600'],leeg=['permanent-marker|400'],zorg=['open-sans|600','nunito|700'])
PAL=[('16181b','f3efe6','8a7a62'),('f5f3ee','23272b','6b7a80'),('23404a','f2ede1','c98d3c'),('5a1f24','f4e9d6','b98a4a'),('1f4a34','f3ecd9','c9a24a'),('f1ead9','7a2a1c','b0522c'),('2b2f52','f1eee6','d9a441'),('d8c7a8','2a2420','7a5a3a'),('0f5e6b','f5f7f6','e0a33c'),('e9e4da','1f5a4c','4f8a74')]
def eigen(naam,soort):
    """huisstijl voor een zaak zonder merkgegevens: vast per naam"""
    h=zlib.crc32(naam.encode()); f=STIJL.get(soort,['montserrat|700','jost|600','oswald|600']); l=f[h%len(f)].split('|'); p=PAL[(h>>5)%len(PAL)]; wand,vl,pl,mb={'eten':('cdb99c','hd','z','h'),'kroeg':('6a4a32','hd','z','h'),'snack':('ece6da','tg','w','h'),'gym':('3a3a3d','td','z','z'),'cafe':('dccbb4','hd','w','h'),'garage':('d8d8d6','bt','w','m'),'bouw':('d8d8d6','bt','z','m'),'leeg':('d9d5cc','bt','w','h')}.get(soort,('ece8e0',('hl','tl','tg')[(h>>9)%3],'w',('w','h')[(h>>11)%2])); return l,p,[naam,soort,'-',p[0],p[1],p[2],wand,vl,pl,mb]
if __name__=='__main__':
    J=json.load(open(f'{STADSMAP}/winkels.json')); nodig=sorted({r[1] for r in J['puien'] if r[1]!='-'}|{'ns','uov'}&set(MERK)); T=[]; eig={}
    for k in nodig:
        m=MERK[k]
        if bron(m) and '!'+k not in LET: T.append((k,'b',m,58000))
        elif k in LET or '!'+k in LET: t,f,d=LET.get(k) or LET['!'+k]; T.append((k,'t',(t,f,d,rgb(LKL[k]) if k in LKL else rgb(m[5]) if m[5] not in('logo','wit') else np.ones(3) if m[5]=='wit' else rgb(m[6])),40000))
        else: print('geen logo voor',k)
    for k,q in LET.items():   # losse teksten: posters, luifels, neon
        if k[:2]=='t:': T.append((k,'t',(*q[:3],rgb(q[3])),14000))
    leeg={int(l.split('|')[0]):l.rstrip('\n').split('|')[1] for l in open(f'{WK}/leeg.txt') if l[0]!='#'}
    for r in J['puien']:
        if r[1]=='-':
            n=r[13] or leeg.get(r[0],'Te huur'); s=r[14] or 'leeg'; k='e:'+n
            if k not in eig: l,p,rec=eigen(n,s); eig[k]=rec; T.append((k,'t',(n,*l,rgb(p[1])),20000))
    with Pool(4) as p: R=[r for r in p.imap_unordered(maak,T,chunksize=2)]
    for n,q,e in R:
        if q is None: print('FOUT',n,e)
    R=sorted((r for r in R if r[1] is not None),key=lambda r:-r[1].shape[0]); AT=np.zeros((ZIJDE,ZIJDE,4),'u1'); x=y=rij=4; o={}
    for n,q,c in R:   # planken vullen, hoogste eerst
        h,w=q.shape[:2]
        if x+w+6>ZIJDE: x=4; y+=rij+6; rij=0
        if y+h+4>ZIJDE: print('ATLAS VOL bij',n); break
        AT[y:y+h,x:x+w]=np.round(q*255).astype('u1'); g=q[...,3]>.5; k=np.median(q[g][:,:3],0) if g.any() else np.ones(3); o[n]=dict(r=[x,y,w,h],k=''.join('%02x'%int(v*255) for v in k),p=c); x+=w+6; rij=max(rij,h)
    Image.fromarray(AT[:min(ZIJDE,(y+rij+8+255)//256*256)]).save(f'{OUT}/tex/logos.webp',quality=88,method=6,alpha_quality=95); im=Image.open(f'{OUT}/tex/logos.webp')
    J['eigen']=eig; J['leeg']=leeg; json.dump(J,open(f'{STADSMAP}/winkels.json','w'),ensure_ascii=False,separators=(',',':'))
    b=gzip.compress(json.dumps(dict(maat=list(im.size),logos=o),separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0); open(f'{OUT}/data/logos.bin','wb').write(b); print('logos',len(o),'atlas',im.size,'gevuld tot',y+rij,os.path.getsize(f'{OUT}/tex/logos.webp'),'omtrekken',len(b),'punten',sum(len(r)//2 for v in o.values() for q in v['p'] for r in q))
    if len(sys.argv)>1:   # overzicht: elk logo op zijn eigen lichtbak
        V=Image.fromarray(AT); names=[k for k in [*nodig,*eig] if k in o]; kol=9; W,H_=218,96; nr=math.ceil(len(names)/kol); C=Image.new('RGB',(kol*W,nr*H_),(90,90,92)); d=ImageDraw.Draw(C)
        for i,k in enumerate(names):
            x,y=(i%kol)*W,(i//kol)*H_; m=MERK.get(k); f=(m[4] if m else eig[k][3]); f=VLAK.get(f,f); d.rectangle([x+3,y+3,x+W-4,y+H_-18],fill=tuple(int(v*255) for v in rgb(f))); r=o[k]['r']; q=V.crop((r[0],r[1],r[0]+r[2],r[1]+r[3])); q.thumbnail((W-26,H_-30),Image.LANCZOS); C.paste(q,(x+(W-q.size[0])//2,y+(H_-14-q.size[1])//2),q); d.text((x+5,y+H_-16),k[:34],fill=(255,240,120))
        C.save(sys.argv[1]); print(C.size)
