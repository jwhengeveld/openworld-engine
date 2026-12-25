"""Kleine lezer voor Unreal .uasset (UE4.2x editorpakketten): kop, namen, exports, properties."""
import struct,io,uuid
import numpy as np
class R:
    def __init__(s,b,o=0): s.b=b; s.o=o
    def u(s,f):
        n=struct.calcsize('<'+f); v=struct.unpack_from('<'+f,s.b,s.o); s.o+=n; return v[0] if len(v)==1 else v
    def i32(s): return s.u('i')
    def u32(s): return s.u('I')
    def i64(s): return s.u('q')
    def f32(s): return s.u('f')
    def u8(s): return s.u('B')
    def raw(s,n): v=s.b[s.o:s.o+n]; s.o+=n; return v
    def arr(s,dt,n): a=np.frombuffer(s.b,dt,n,s.o); s.o+=a.nbytes; return a
    def fstr(s):
        n=s.i32()
        if n==0: return ''
        if n<0: return s.raw(-n*2)[:-2].decode('utf-16le','replace')
        if n>100000: raise ValueError('fstr %d @%x'%(n,s.o))
        return s.raw(n)[:-1].decode('latin1')
    def guid(s): return s.raw(16).hex()
class Pkg:
    def __init__(s,path):
        s.path=path; b=open(path,'rb').read(); r=R(b); s.b=b
        assert r.u32()==0x9E2A83C1,'geen uasset'
        s.legacy=r.i32(); 
        if s.legacy!=-4: r.i32()
        s.ver=r.i32(); s.ver5=r.i32() if s.legacy<=-8 else 0; r.i32()
        s.cv={}
        for _ in range(r.i32()): g=r.guid(); s.cv[g]=r.i32()
        s.hdr=r.i32(); r.fstr(); s.flags=r.u32(); nc,no=r.i32(),r.i32()
        ed=not (s.flags&0x80000000)
        if s.ver5>=1008: r.i32(); r.i32()
        if ed and s.ver>=516: r.fstr()
        if s.ver>=459: r.i32(); r.i32()
        ec,eo,ic,io_,do=r.i32(),r.i32(),r.i32(),r.i32(),r.i32()
        if s.ver>=384: r.i32(); r.i32()
        if s.ver>=510: r.i32()
        r.i32(); r.guid()
        if ed and s.ver>=518:
            r.guid()
            if s.ver<520: r.guid()
        for _ in range(r.i32()): r.i32(); r.i32()
        if s.ver>=336: s.eng=r.u('HHHI'); r.fstr()
        r.o=no; s.names=[]
        for _ in range(nc):
            s.names.append(r.fstr())
            if s.ver>=504: r.u32()
        r.o=io_; s.imp=[]
        for _ in range(ic):
            cp,cn,ou,on=s.nm(r),s.nm(r),r.i32(),s.nm(r)
            if s.ver>=520 and ed: s.nm(r)
            if s.ver5>=1003: r.i32()
            s.imp.append((cn,on,ou))
        r.o=eo; s.exp=[]
        for _ in range(ec):
            e={}; e['cls']=r.i32(); e['sup']=r.i32()
            if s.ver>=508: r.i32()
            e['outer']=r.i32(); e['name']=s.nm(r); r.u32(); e['size']=r.i64() if s.ver>=511 else r.i32(); e['off']=r.i64() if s.ver>=511 else r.i32()
            r.o+=12
            if s.ver5<1005: r.guid()
            if s.ver5>=1006: r.i32()
            r.u32()
            if s.ver>=365: r.i32()
            if s.ver>=485: r.i32()
            if s.ver5>=1003: r.i32()
            if s.ver>=507: r.o+=20
            s.exp.append(e)
        for e in s.exp: e['type']=s.obj(e['cls'])
    def nm(s,r):
        i,n=r.i32(),r.i32(); 
        if not 0<=i<len(s.names): raise ValueError('naam %d @%x'%(i,r.o))
        return s.names[i]+('_%d'%(n-1) if n else '')
    def obj(s,i): return None if i==0 else s.exp[i-1]['name'] if i>0 else s.imp[-i-1][1]
    def path_of(s,i):
        """volledig pad van een import"""
        p=[]; 
        while i: 
            if i<0: c=s.imp[-i-1]; p.append(c[1]); i=c[2]
            else: p.append(s.exp[i-1]['name']); i=s.exp[i-1]['outer']
        return '/'.join(reversed(p))
    ST={'Vector':'3f','Vector2D':'2f','Rotator':'3f','Quat':'4f','LinearColor':'4f','Color':'4B','IntPoint':'2i','Box2D':'4fB','Vector4':'4f','IntVector':'3i'}
    def props(s,r,depth=0):
        o={}
        while True:
            n=s.nm(r)
            if n=='None': return o
            t=s.nm(r); sz=r.i32(); ix=r.i32(); st=it=kt=vt=None; bv=None
            if t=='StructProperty': st=s.nm(r); r.guid()
            elif t=='BoolProperty': bv=r.u8()
            elif t in('ByteProperty','EnumProperty'): it=s.nm(r)
            elif t in('ArrayProperty','SetProperty'): it=s.nm(r)
            elif t=='MapProperty': kt,vt=s.nm(r),s.nm(r)
            if s.ver>=503 and r.u8(): r.guid()
            e=r.o+sz
            try: v=bv if t=='BoolProperty' else s.val(r,t,sz,st,it,depth)
            except Exception as x: v='?%s %s'%(t,x)
            r.o=e; k=n if ix==0 else '%s[%d]'%(n,ix); o[k]=v
    def val(s,r,t,sz,st=None,it=None,depth=0):
        if t=='IntProperty': return r.i32()
        if t=='UInt32Property': return r.u32()
        if t in('FloatProperty',): return r.f32()
        if t=='DoubleProperty': return r.u('d')
        if t in('ObjectProperty','ObjectPtrProperty'): i=r.i32(); return {'ref':i,'path':s.path_of(i)}
        if t=='NameProperty': return s.nm(r)
        if t=='StrProperty': return r.fstr()
        if t=='ByteProperty': return r.u8() if sz==1 else s.nm(r)
        if t=='EnumProperty': return s.nm(r)
        if t=='SoftObjectProperty': return s.nm(r)
        if t=='StructProperty':
            if st in s.ST: return r.u(s.ST[st])
            if st=='Guid': return r.guid()
            if st=='Box': return r.u('6fB')
            return s.props(r,depth+1)
        if t=='ArrayProperty':
            n=r.i32()
            if it=='StructProperty':
                s.nm(r); s.nm(r); isz=r.i32(); r.i32(); st2=s.nm(r); r.guid(); r.u8(); return [s.val(r,'StructProperty',0,st2,None,depth+1) for _ in range(n)]
            return [s.val(r,it,1 if it=='ByteProperty' else 0) for _ in range(n)]
        return '<%s %d>'%(t,sz)
if __name__=='__main__':
    import sys
    for f in sys.argv[1:]:
        p=Pkg(f); print(f.split('/')[-1],'legacy',p.legacy,'ver',p.ver,p.ver5,'eng',getattr(p,'eng',0))
        for e in p.exp[:12]: print('  ',e['type'],e['name'],e['size'])
