"""Modelleergereedschap bovenop bmesh: afgeronde vormen, buizen, lofts, uitsnijden; resultaat als arrays in spelassen (x voor, y omhoog, z rechts)."""
import bpy,bmesh,numpy as np,math
from mathutils import Matrix,Vector,Quaternion
SW=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1))) # spel -> blender (x,-z,y)
WS=SW.inverted()
def V(*a): return Vector(a[0] if len(a)==1 else a)
class Bouw:
    """verzamelt vormen; alle maten in spelassen"""
    def __init__(s): s.P=[];s.N=[];s.UV=[];s.T=[];s.TM=[];s.B=[];s.n=0;s.mats=[];s.ix={};s.part=0;s.M=[Matrix.Identity(4)]
    def mat(s,name,col=(.5,.5,.5),rough=.5,metal=0,cls='flat',tex=None,**k):
        if name in s.ix: return s.ix[name]
        s.ix[name]=len(s.mats); s.mats.append(dict(name=name,tex=tex or {},col=list(col),rough=rough,metal=metal,cls=cls,**k)); return s.ix[name]
    def push(s,M): s.M.append(s.M[-1]@M)
    def pop(s): s.M.pop()
    def bm(s,bm,mat,ang=38,uv=None,free=True,part=None,M=None,mi=None):
        """bmesh (al in spelassen) toevoegen; mat = naam of lijst per material_index; uv: None=meters, functie(p,n)->uv, 'laag'=uit de bmesh"""
        me=bpy.data.meshes.new('t'); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.to_mesh(me); lay=bm.loops.layers.uv.active; bm.free() if free else None
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(ang)); nt=len(me.polygons)
        if not nt: bpy.data.meshes.remove(me); return
        co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); li=np.empty(nt*3,'i4'); me.loops.foreach_get('vertex_index',li); cn=np.empty(nt*9,'f4'); me.corner_normals.foreach_get('vector',cn); cn=cn.reshape(-1,3); mt=np.empty(nt,'i4'); me.polygons.foreach_get('material_index',mt); p=co[li]
        if uv=='laag': u=np.empty(nt*6,'f4'); me.uv_layers.active.data.foreach_get('uv',u); u=u.reshape(-1,2)
        else:
            fn=np.repeat(np.cross(p[1::3]-p[0::3],p[2::3]-p[0::3]),3,0)
            if callable(uv): u=uv(p,fn)
            else: # projectie langs de hoofdas, in meters
                a=np.abs(fn).argmax(1); u=np.where((a==0)[:,None],np.stack([p[:,2],-p[:,1]],1),np.where((a==1)[:,None],p[:,[0,2]],np.stack([p[:,0],-p[:,1]],1)))
        m=s.M[-1]@M if M else s.M[-1]; R=np.array(m.to_3x3()); p=p@R.T+np.array(m.translation); nn=cn@np.linalg.inv(R); nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9); flip=np.linalg.det(R)<0
        t=np.arange(nt*3).reshape(-1,3); t=t[:,::-1] if flip else t; names=[mat] if isinstance(mat,str) else mat; id_=np.array([s.ix[x] for x in names]); s.P.append(p);s.N.append(nn);s.UV.append(u);s.T.append(t+s.n);s.TM.append(id_[np.minimum(mt,len(id_)-1)]);s.B.append(np.full(nt*3,s.part if part is None else part)); s.n+=nt*3; bpy.data.meshes.remove(me)
    # ---- basisvormen
    def doos(s,c,d,mat,r=.01,seg=2,rot=None,**k):
        """afgeronde doos: midden c, maten d, straal r"""
        b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=V(d),verts=b.verts)
        if r>0: bmesh.ops.bevel(b,geom=b.edges[:],offset=min(r,min(d)*.49),segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
        if rot: bmesh.ops.rotate(b,cent=V(0,0,0),matrix=rot.to_3x3(),verts=b.verts)
        bmesh.ops.translate(b,vec=V(c),verts=b.verts); s.bm(b,mat,**k)
    def cil(s,a,b_,r,mat,seg=16,r2=None,bev=0,bs=2,caps=True,**k):
        """cilinder/kegel van a naar b"""
        a,b_=V(a),V(b_); d=b_-a; b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=caps,cap_tris=False,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=d.length)
        if bev and caps: bmesh.ops.bevel(b,geom=[e for e in b.edges if all(abs(v.co.z)>d.length/2-1e-5 for v in e.verts) and e.verts[0].co.z*e.verts[1].co.z>0],offset=bev,segments=bs,profile=.5,affect='EDGES',clamp_overlap=True)
        q=V(0,0,1).rotation_difference(d.normalized()); bmesh.ops.rotate(b,cent=V(0,0,0),matrix=q.to_matrix(),verts=b.verts); bmesh.ops.translate(b,vec=(a+b_)/2,verts=b.verts); s.bm(b,mat,**k)
    def draai(s,prof,mat,seg=24,c=(0,0,0),as_=(0,1,0),ang=38,**k):
        """draailichaam: profiel [(r,h),...] rond as door c"""
        b=bmesh.new(); vs=[b.verts.new((r,0,h)) for r,h in prof]; ed=[b.edges.new((vs[i],vs[i+1])) for i in range(len(vs)-1)]; bmesh.ops.spin(b,geom=vs+ed,cent=(0,0,0),axis=(0,0,1),dvec=(0,0,0),angle=2*math.pi,steps=seg,use_merge=True,use_duplicate=False); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); bmesh.ops.recalc_face_normals(b,faces=b.faces); q=V(0,0,1).rotation_difference(V(as_).normalized()); bmesh.ops.rotate(b,cent=V(0,0,0),matrix=q.to_matrix(),verts=b.verts); bmesh.ops.translate(b,vec=V(c),verts=b.verts); s.bm(b,mat,ang=ang,**k)
    def buis(s,pts,r,mat,seg=8,dicht=False,rond=0,caps=True,**k):
        """buis langs punten; rond = hoeken afronden met deze straal"""
        pts=[V(p) for p in pts]
        if rond:
            o=[pts[0]]
            for i in range(1,len(pts)-1):
                a,p,c=pts[i-1],pts[i],pts[i+1]; u,w=(a-p),(c-p); q=min(rond,u.length*.45,w.length*.45); A,C=p+u.normalized()*q,p+w.normalized()*q
                for j in range(6): t=j/5; o.append(A.lerp(p,t).lerp(p.lerp(C,t),t))
            o.append(pts[-1]); pts=o
        b=bmesh.new(); n=len(pts); T=[((pts[(i+1)%n]-pts[i-1]) if dicht else (pts[min(i+1,n-1)]-pts[max(i-1,0)])).normalized() for i in range(n)]; up=V(0,1,0) if abs(T[0].y)<.9 else V(1,0,0); X=T[0].cross(up).normalized(); R=[]
        rr=r if hasattr(r,'__len__') else [r]*n
        for i in range(n):
            if i: q=T[i-1].rotation_difference(T[i]); X=q@X
            Y=T[i].cross(X).normalized(); R.append([b.verts.new(pts[i]+X*math.cos(a)*rr[i]+Y*math.sin(a)*rr[i]) for a in [2*math.pi*j/seg for j in range(seg)]])
        for i in range(n if dicht else n-1):
            A,B=R[i],R[(i+1)%n]
            for j in range(seg): b.faces.new((A[j],A[(j+1)%seg],B[(j+1)%seg],B[j]))
        if caps and not dicht: b.faces.new(R[0][::-1]); b.faces.new(R[-1])
        bmesh.ops.recalc_face_normals(b,faces=b.faces); s.bm(b,mat,ang=50,**k)
    def extr(s,poly,d,mat,as_='z',c=(0,0,0),r=0,seg=2,**k):
        """veelhoek (2D) uitrekken over d langs as; r = randafronding"""
        b=bmesh.new(); f=b.faces.new([b.verts.new((x,y,-d/2)) for x,y in poly]); e=bmesh.ops.extrude_face_region(b,geom=[f]); bmesh.ops.translate(b,vec=(0,0,d),verts=[v for v in e['geom'] if isinstance(v,bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(b,faces=b.faces)
        if r: bmesh.ops.bevel(b,geom=[e for e in b.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<1e-6],offset=r,segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
        if as_=='x': bmesh.ops.transform(b,matrix=Matrix(((0,0,1,0),(0,1,0,0),(-1,0,0,0),(0,0,0,1))),verts=b.verts)
        if as_=='y': bmesh.ops.transform(b,matrix=Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1))),verts=b.verts)
        bmesh.ops.translate(b,vec=V(c),verts=b.verts); s.bm(b,mat,**k)
    def vlak(s,pts,mat,uv=None,**k):
        """veelhoek met hoekpunten pts en eventueel uv per hoek"""
        b=bmesh.new(); f=b.faces.new([b.verts.new(V(p)) for p in pts])
        if uv:
            l=b.loops.layers.uv.new(); 
            for lo,u in zip(f.loops,uv): lo[l].uv=u
        s.bm(b,mat,uv='laag' if uv else None,**k)
    def uit(s):
        return dict(P=np.concatenate(s.P).astype('f4'),N=np.concatenate(s.N).astype('f4'),UV=np.concatenate(s.UV).astype('f4'),T=np.concatenate(s.T).astype('i4'),TM=np.concatenate(s.TM).astype('i4'),B=np.concatenate(s.B).astype('i4')),s.mats
def rondje(w,h,r,n=5):
    """afgeronde rechthoek als 2D-veelhoek"""
    o=[]; 
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): a=math.radians(a0+90*i/n); o.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return o
def snij(b,axis,vals):
    """bmesh doorsnijden met vlakken loodrecht op een as"""
    n=[0,0,0]; n[axis]=1
    for v in vals: bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],dist=1e-5,plane_co=V([v if i==axis else 0 for i in range(3)]),plane_no=V(n))
def bool_(b,c,op='DIFFERENCE'):
    """booleaanse bewerking op bmeshes; geeft nieuwe bmesh (materiaalnummers blijven)"""
    ob=[]
    for x in(b,c): me=bpy.data.meshes.new('b'); x.to_mesh(me); x.free(); [me.materials.append(None) for _ in range(12)]; o=bpy.data.objects.new('b',me); bpy.context.collection.objects.link(o); ob.append(o)
    m=ob[0].modifiers.new('m','BOOLEAN'); m.object=ob[1]; m.operation=op; m.solver='EXACT'; dg=bpy.context.evaluated_depsgraph_get(); r=bmesh.new(); r.from_object(ob[0],dg)
    for o in ob: me=o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return r
def schrijf(naam,A,mats,bones,map='vt'):
    import json; np.savez_compressed(f'{map}/{naam}.npz',**A); json.dump(dict(mats=mats,bones=bones),open(f'{map}/{naam}.json','w')); print('##',naam,len(A['T']),'driehoeken',A['P'].min(0).round(2).tolist(),A['P'].max(0).round(2).tolist())
