"""Skeletal- en staticmesh, texturen en materialen uit UE4-editorpakketten (eigen lezer)."""
import struct,zlib,os,io,re
import numpy as np
from ua import Pkg,R
def G(*a): return b''.join(struct.pack('<I',x) for x in a).hex()
GU=dict(Editor=G(0xE4B068ED,0xF49442E9,0xA231DA0B,0x2E46BB41),Skel=G(0xD78A4A00,0xE8584697,0xBAA819B5,0x487D46B4),Core=G(0x375EC13C,0x06E448FB,0xB50084F0,0x262A717E),Rend=G(0x12F88B9F,0x88754AFC,0xA67CD90C,0x383ABD29),Anim=G(0xAF43A65D,0x7FD34947,0x98733E8E,0xD9C1BB05),Rel=G(0x9C54D522,0xA8264FBE,0x94210746,0x61B482D0),Ent=G(0x9DFFBCD6,0x494F0158,0xE2211282,0x3C92A888),Recomp=G(0x5579F886,0x933A4C1F,0x83BA087B,0x6361B92F),Overl=G(0x612FBE52,0xDA53400B,0x910D4F91,0x9FB1857C))
DBG=0; PAD=2
def cv(p,k): return p.cv.get(GU[k],-1)
def exp(p,t): return [e for e in p.exp if e['type']==t]
def bulk(p,r):
    """FByteBulkData; geeft bytes"""
    fl=r.u32()
    if fl&0x2000: n,sz=r.i64(),r.i64()
    else: n,sz=r.i32(),r.i32()
    off=r.i64()
    if fl&0x8000: r.o+=2
    if fl&0x20: return b''
    if fl&0x40: d=r.raw(sz)      # inline
    else:
        if not fl&0x10000: off+=BDO(p)
        d=p.b[off:off+sz]
    if fl&2: d=unz(d)
    return d
def BDO(p):
    # BulkDataStartOffset: einde van de exports
    return max(e['off']+e['size'] for e in p.exp)
def unz(d):
    r=R(d); assert r.u32()==0x9E2A83C1; r.i32(); bs=r.i64(); cs,us=r.i64(),r.i64(); n=(us+bs-1)//bs; ch=[(r.i64(),r.i64()) for _ in range(n)]; return b''.join(zlib.decompress(r.raw(c)) for c,_ in ch)
def skel(path,verbose=0):
    p=Pkg(path); e=exp(p,'SkeletalMesh')[0]; r=R(p.b,e['off']); pr=p.props(r); 
    if r.i32(): r.guid()
    r.raw(2); r.u('7f')
    M=[]
    for _ in range(r.i32()):
        m=r.i32(); sl=''
        if cv(p,'Editor')>=8:
            sl=p.nm(r); b=1
            if cv(p,'Core')>=3: b=r.i32()
            if b: p.nm(r)
        else:
            r.i32()
            if cv(p,'Recomp')>=1: r.i32()
        if cv(p,'Rend')>=10: r.raw(24)
        M.append((p.path_of(m),sl))
    B=[]
    for _ in range(r.i32()): n=p.nm(r); pa=r.i32(); r.fstr(); B.append([n,pa])
    for i in range(r.i32()): B[i].append(r.u('10f'))
    for _ in range(r.i32()): p.nm(r); r.i32()
    sv=cv(p,'Skel'); av=cv(p,'Anim')
    st=r.raw(2); nl=r.i32()
    if verbose: print('props',{k:v for k,v in pr.items() if k in('LODInfo',)},'skelver',sv,'anim',av,'lods',nl,'botten',[(b[0],b[1]) for b in B])
    r.raw(2); S=[]
    ni=8 if av<5 else 12; ixs=1 if av<4 else 2
    vs=12*3+16+32+4+ni*(ixs+(1 if av<5 or True else 2))
    for _ in range(r.i32()):
        s={}; sf=r.raw(2); s['mat']=r.u('h')
        if sv<1: r.raw(2)
        s['base']=r.i32(); s['tris']=r.i32()
        if sv<13: r.u8()
        if sv<15: r.i32()
        if sv<14: r.raw(2)
        if sv<18: r.u8()
        rv=cv(p,'Recomp')
        if rv>=1: r.i32()
        if rv>=2: r.u8()
        if cv(p,'Editor')>=8: r.i32()
        if sv>=1:
            s['vb']=r.i32()
            if sv<2: raise ValueError('rigid')
            n=r.i32(); a=np.frombuffer(p.b,np.uint8,n*vs,r.o).reshape(n,vs); r.o+=n*vs
            f=a[:,:84].copy().view('<f4').reshape(n,21); s['pos']=f[:,0:3]; s['nor']=f[:,9:12]; s['uv']=f[:,13:21].reshape(n,4,2); s['col']=a[:,84:88]
            s['bi']=a[:,88:88+ni*ixs].copy().view('<u%d'%ixs).reshape(n,ni).astype(int); s['bw']=a[:,88+ni*ixs:88+ni*ixs+ni].astype(int)
            r.o+=4 if av>=4 else 0; bm=r.arr('<u2',r.i32()); s['bm']=bm
            if sv>=4: r.i32()
            if DBG: print('na bm',bm[:12],p.b[r.o-8:r.o+48].hex(' ',4),'w',s['bw'].sum(1)[:8],'nor',np.linalg.norm(s['nor'],axis=1)[:4],s['pos'][:2],n,vs)
            r.i32(); nc=r.i32(); assert nc==0,'cloth %d'%nc
            r.raw(2); r.raw(20) if sv>=8 else r.raw(2)
            if cv(p,'Overl')>=1:
                for _ in range(r.i32()): r.i32(); r.raw(4*r.i32())
            if cv(p,'Rel')>=12: r.i32()
            if sv>=16: r.i32()
            if sv>=16 and struct.unpack_from('<ii',p.b,r.o)[1]==-1 and 0<=struct.unpack_from('<i',p.b,r.o)[0]<64: r.o+=8   # OriginalDataSectionIndex, ChunkedParentSectionIndex
        if DBG: print('sectie',{k:v for k,v in s.items() if k in('mat','base','tris','vb')},len(s['pos']),'daarna',p.b[r.o:r.o+44].hex(' ',4))
        S.append(s)
    # tussen secties en indexbuffer zit nog een tabel: zoek de telling 3*som(tris)
    nT=3*sum(s['tris'] for s in S); nV=sum(len(s['pos']) for s in S); pat=struct.pack('<i',nT); o=r.o; I=None
    while True:
        o=p.b.find(pat,o)
        if o<0: break
        q=np.frombuffer(p.b,'<u4',nT,o+4) if o+4+4*nT<=len(p.b) else None
        if q is not None and q.max()<nV: I=q; break
        o+=1
    if I is None: raise ValueError('geen indexbuffer')
    return dict(pkg=p,mats=M,bones=B,secs=S,idx=I)
if __name__=='__main__':
    import sys
    for f in sys.argv[1:]:
        m=skel(f,1); print('mats',m['mats']); 
        for s in m['secs']: print(s['mat'],s['base'],s['tris'],len(s['pos']),s['pos'].min(0).round(1),s['pos'].max(0).round(1),'n',np.linalg.norm(s['nor'],axis=1).mean().round(3),'w',set(s['bw'].sum(1).tolist()),'bones',s['bm'].tolist())
        print(len(m['idx']),m['idx'].max(),sum(len(s['pos']) for s in m['secs']))

def tex(path):
    from PIL import Image
    p=Pkg(path); e=exp(p,'Texture2D')[0]; r=R(p.b,e['off']); pr=p.props(r); s=pr.get('Source',{})
    if r.i32(): r.guid()
    r.raw(2); d=bulk(p,r); w,h=s.get('SizeX',0),s.get('SizeY',0); f=str(s.get('Format','TSF_BGRA8')).split('::')[-1]
    if s.get('bPNGCompressed') and d[:4]==b'\x89PNG': im=Image.open(io.BytesIO(d)); im.load()
    else:
        if f=='TSF_BGRA8': im=Image.frombytes('RGBA',(w,h),d[:w*h*4],'raw','BGRA')
        elif f=='TSF_G8': im=Image.frombytes('L',(w,h),d[:w*h])
        elif f=='TSF_RGBA16': a=np.frombuffer(d,'<u2',w*h*4).reshape(h,w,4); im=Image.fromarray((a>>8).astype(np.uint8),'RGBA')
        elif f=='TSF_G16': a=np.frombuffer(d,'<u2',w*h).reshape(h,w); im=Image.fromarray((a>>8).astype(np.uint8),'L')
        else: raise ValueError(f)
    if s.get('bPNGCompressed') and f=='TSF_BGRA8' and im.mode in('RGBA','RGB'): c=im.split(); im=Image.merge(im.mode,(c[2],c[1],c[0])+tuple(c[3:])) # UE bewaart BGRA als RGBA in de png
    return im,pr
ROOT='ext/ue4/'
def loc(gp):
    """/Game/Carla/x/y/Naam/Naam -> bestand"""
    q=gp.replace('/Game/Carla/','').split('/'); f=ROOT+'/'.join(q[:-1])+'.uasset'; return f if os.path.exists(f) else None
def mat(gp,d=0):
    f=loc(gp); 
    if not f: return dict(name=gp.split('/')[-1],missing=gp)
    p=Pkg(f); e=next((e for e in p.exp if e['type'] in('MaterialInstanceConstant','Material')),None)
    if not e: 
        x=next((e for e in p.exp if e['type']=='ObjectRedirector'),None)
        if x: r=R(p.b,x['off']); p.props(r); r.i32(); t=p.path_of(r.i32()); return mat(t,d+1) if d<5 else {}
        return dict(name=gp.split('/')[-1],type=[e['type'] for e in p.exp][:4])
    pr=p.props(R(p.b,e['off'])); o=dict(name=e['name'],type=e['type'],tex={},vec={},sca={})
    if e['type']=='MaterialInstanceConstant':
        for k,D in(('TextureParameterValues','tex'),('VectorParameterValues','vec'),('ScalarParameterValues','sca')):
            for v in pr.get(k,[]) or []:
                n=(v.get('ParameterInfo') or {}).get('Name') or v.get('ParameterName'); x=v.get('ParameterValue'); o[D][n]=x['path'] if isinstance(x,dict) else x
        par=pr.get('Parent')
        if par and d<6:
            q=mat(par['path'],d+1); o['parent']=q.get('name'); 
            for D in('tex','vec','sca'): o[D]={**q.get(D,{}),**o[D]}
    else:
        T=[]
        for i,x in enumerate(p.exp):
            if x['type'] and x['type'].startswith('MaterialExpression'):
                try: q=p.props(R(p.b,x['off']))
                except Exception: continue
                n=q.get('ParameterName','')
                if 'Texture' in q and isinstance(q['Texture'],dict) and q['Texture']['path']: o['tex'][n or 'T%d'%i]=q['Texture']['path']
                if x['type']=='MaterialExpressionVectorParameter' or x['type']=='MaterialExpressionConstant3Vector' or x['type']=='MaterialExpressionConstant4Vector': o['vec'][n or 'V%d'%i]=q.get('DefaultValue') or q.get('Constant')
                if x['type'] in('MaterialExpressionScalarParameter','MaterialExpressionConstant'): o['sca'][n or 'S%d'%i]=q.get('DefaultValue',q.get('R'))
    return o

def meshdesc(d):
    r=R(d)
    def hd():
        n=r.i32(); r.o+=4*((n+31)//32); return n
    nv=hd(); ni=hd(); iv=r.arr('<i4',ni); ne=hd(); r.o+=8*ne; np_=hd(); pg=np.zeros(np_,int)
    for q in range(np_): c=r.i32(); r.o+=4*c; pg[q]=r.i32()
    ng=hd(); A={}
    for S in 'VIEPG':
        num=r.i32(); c=r.i32()
        for _ in range(c):
            nm=r.fstr().strip(); t=r.u32(); n=r.i32(); ch=r.i32(); D=[]
            for _ in range(ch):
                if t==6: k=r.i32(); D.append([r.fstr() for _ in range(k)])
                else:
                    es=r.i32(); k=r.i32(); dt,w={0:('<f4',4),1:('<f4',3),2:('<f4',2),3:('<f4',1),4:('<i4',1),5:('u1',1)}[t]; a=r.arr(dt,k*w); D.append(a.reshape(k,w) if w>1 else a)
            if t==6: r.fstr()
            else: r.o+={0:16,1:12,2:8,3:4,4:4,5:4}[t]
            r.u32(); A[S+nm]=D
    nt=hd(); T=r.arr('<i4',nt*4).reshape(nt,4)
    return dict(pos=A['VPosition'][0],iv=iv,nor=A['INormal'][0],uv=A['ITextureCoordinate'],col=A.get('IColor'),tri=T[:,:3],mat=pg[T[:,3]],slots=A.get('GImportedMaterialSlotName',[[]])[0])
def static(path):
    p=Pkg(path); e=exp(p,'StaticMesh')[0]; r=R(p.b,e['off']); pr=p.props(r)
    if r.i32(): r.guid()
    r.raw(2); r.i32(); r.i32()
    if p.ver>=216: r.i32()
    r.fstr(); r.u32(); r.guid(); ns=r.i32(); r.o+=4*ns
    if cv(p,'Editor')<28:
        d=bulk(p,r); m=rawmesh(d)
    else:
        if not r.i32(): return None
        m=meshdesc(bulk(p,r))
    M=pr.get('StaticMaterials') or []
    m['mats']=[((x.get('MaterialInterface') or {}).get('path',''),x.get('ImportedMaterialSlotName') or x.get('MaterialSlotName')) for x in M] or [(x['path'],'') for x in pr.get('Materials',[])]
    m['pkg']=p; m['props']=pr
    # materiaalgroep -> materiaalvak
    nm=[s for _,s in m['mats']]; m['mat']=np.array([nm.index(m['slots'][g]) if g<len(m['slots']) and m['slots'][g] in nm else min(g,max(0,len(nm)-1)) for g in range(int(m['mat'].max())+1)])[m['mat']] if len(m['mat']) else m['mat']
    return m
def rawmesh(d):
    r=R(d); r.i32(); r.i32(); fm=r.arr('<i4',r.i32()); r.arr('<u4',r.i32()); vp=r.arr('<f4',r.i32()*3).reshape(-1,3); wi=r.arr('<u4',r.i32()).astype(int); r.arr('<f4',r.i32()*3); r.arr('<f4',r.i32()*3); wn=r.arr('<f4',r.i32()*3).reshape(-1,3); uv=[]
    for _ in range(8): uv.append(r.arr('<f4',r.i32()*2).reshape(-1,2))
    return dict(pos=vp,iv=wi,nor=wn,uv=[u for u in uv if len(u)],col=None,tri=np.arange(len(wi)).reshape(-1,3),mat=fm,slots=[])
