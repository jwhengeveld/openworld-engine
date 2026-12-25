"""Lichte versie van elke waar voor op afstand: python ver.py <map met npz>  (Blender-module bpy)"""
import bpy,sys,os,glob,numpy as np
M=sys.argv[1]
for f in sorted(glob.glob(M+'/*.npz')):
    d=dict(np.load(f)); P,N,U=d['P'],d['N'],d['UV']; nt=len(P)//3
    if 'P2' in d and d.get('van')==nt and '--alles' not in sys.argv: continue
    bpy.ops.wm.read_factory_settings(use_empty=True); mx=float(np.ptp(P,0).max()); q=np.round(P/(mx*1e-4)).astype('i8'); u,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.ravel(); V=np.zeros((len(u),3)); V[inv]=P; T=inv.reshape(-1,3); ok=(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2]); T=T[ok]; Uc=U.reshape(-1,3,2)[ok].reshape(-1,2)
    me=bpy.data.meshes.new('m'); me.from_pydata(V.tolist(),[],T.tolist()); uv=me.uv_layers.new(name='u'); uv.data.foreach_set('uv',Uc.astype('f4').ravel()); o=bpy.data.objects.new('o',me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.shade_smooth()
    nm=os.path.basename(f)[:-4]; fijn=nm.startswith(('sch_','kn_','sp_','rugzak','hoed_')); doel=max(20,min(nt*(.42 if fijn else .22),280 if fijn else 150)); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,doel/max(1,len(T))); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); me=o.data; bpy.ops.object.shade_smooth_by_angle(angle=1.0); me.calc_loop_triangles(); n=len(me.loop_triangles); tl=np.empty(n*3,'i4'); me.loop_triangles.foreach_get('loops',tl); vi=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); uu=np.empty(len(me.loops)*2,'f4'); me.uv_layers[0].data.foreach_get('uv',uu); uu=uu.reshape(-1,2); cn=np.empty(len(me.loops)*3,'f4'); me.corner_normals.foreach_get('vector',cn); cn=cn.reshape(-1,3)
    d.update(P2=co[vi[tl]],N2=cn[tl],UV2=np.clip(uu[tl],0,1),van=nt); np.savez(f,**d); print(os.path.basename(f)[:-4],nt,'->',n,flush=True)
print('KLAAR')
