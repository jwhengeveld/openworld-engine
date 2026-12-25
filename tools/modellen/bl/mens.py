# Rocketbox-mensen en bewegingen uit FBX halen (Blender als module). Assen: x vooruit, y omhoog, z rechts.
import bpy,sys,os,glob,json,numpy as np,time
R='ROCKETBOX/Assets/'; O='WERKMAP/mv/'
S=['L ','R ']; BN=['Pelvis','Spine','Spine1','Spine2','Neck','Head']+[s+n for s in S for n in('Clavicle','UpperArm','Forearm','Hand','Finger0','Finger1','Finger11')]+[s+n for s in S for n in('Thigh','Calf','Foot','Toe0')]
BN=['Bip01 '+b for b in BN]; PA=[-1,0,1,2,3,4, 3,6,7,8,9,9,11, 3,13,14,15,16,16,18, 0,20,21,22, 0,24,25,26]
M=np.array([[0,-1,0],[0,0,1],[-1,0,0]],float)
def q_(m): # rotatiematrix -> quaternion x,y,z,w
    m=np.asarray(m); t=np.trace(m,axis1=-2,axis2=-1); q=np.zeros(m.shape[:-2]+(4,)); 
    c=np.stack([1+m[...,0,0]-m[...,1,1]-m[...,2,2],1-m[...,0,0]+m[...,1,1]-m[...,2,2],1-m[...,0,0]-m[...,1,1]+m[...,2,2],1+t],-1); k=c.argmax(-1); a,b,d=m[...,2,1]-m[...,1,2],m[...,0,2]-m[...,2,0],m[...,1,0]-m[...,0,1]; xy,xz,yz=m[...,0,1]+m[...,1,0],m[...,0,2]+m[...,2,0],m[...,1,2]+m[...,2,1]
    T=np.stack([np.stack([c[...,0],xy,xz,a],-1),np.stack([xy,c[...,1],yz,b],-1),np.stack([xz,yz,c[...,2],d],-1),np.stack([a,b,d,c[...,3]],-1)],-2); q=np.take_along_axis(T,k[...,None,None],-2)[...,0,:]; return q/np.linalg.norm(q,axis=-1,keepdims=True)
def rn(m): m=np.array(m)[:3,:3]; return m/np.linalg.norm(m,axis=0)
def load(p):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='io_scene_fbx'); bpy.ops.import_scene.fbx(filepath=p); return [o for o in bpy.data.objects if o.type=='ARMATURE'][0]
def clip(n):
    a=load(glob.glob(R+f'Animations/*/{n}.max.fbx')[0]); sc=bpy.context.scene; ac=[x for x in bpy.data.actions if x.name.startswith('Bip01|')][0]; f0,f1=ac.frame_range; Q=[];P=[];X=[]; h=bpy.data.objects.get('MotionExtractionHelper')
    for f in range(int(round(f0)),int(round(f1))+1):
        sc.frame_set(f); W=np.array(a.matrix_world); Q.append([M@rn(W[:3,:3]@np.array(a.pose.bones[b].matrix)[:3,:3]) for b in BN]); P.append([M@(W@np.array(a.pose.bones[b].matrix))[:3,3] for b in BN]); X.append(M@np.array(h.matrix_world)[:3,3] if h else [0,0,0])
    np.savez_compressed(O+'c_'+n+'.npz',q=q_(np.array(Q)).astype('f4'),p=np.array(P).astype('f4'),x=np.array(X).astype('f4'),fps=sc.render.fps)
    P=np.array(P); d=q_(np.array(Q)); e=1-np.abs((d[0]*d[-1]).sum(-1)); print('%-32s %4d beelden, bekken %.2f..%.2f, weg %s, lusfout %.4f'%(n,len(P),P[:,0,1].min(),P[:,0,1].max(),np.round(P[-1,0]-P[0,0],2).tolist(),e.max()),flush=True)
def avatar(n):
    p=glob.glob(R+f'Avatars/*/{n}/Export/{n}.fbx')[0]; a=load(p); X=a.name.split()[0][:5]; 
    for b in a.data.bones: b.name=b.name.replace(X,'Bip01') if X!='Bip01' else b.name
    W=np.array(a.matrix_world); me=sorted([o for o in bpy.data.objects if o.type=='MESH'],key=lambda o:-len(o.data.vertices)); o=me[0]; m=o.data; mw=np.array(o.matrix_world)
    H=np.array([M@(W@np.array(a.data.bones[b].matrix_local))[:3,3] for b in BN]); B=q_(np.array([M@rn(W[:3,:3]@np.array(a.data.bones[b].matrix_local)[:3,:3]) for b in BN]))
    EY=np.array([M@(W@np.array(a.data.bones[b].matrix_local))[:3,3] for b in('Bip01 LEye','Bip01 REye')])
    nv=len(m.vertices); co=np.zeros(nv*3,'f4'); m.vertices.foreach_get('co',co); co=co.reshape(-1,3); P=(np.c_[co,np.ones(nv)]@mw.T)[:,:3]@M.T
    m.calc_loop_triangles(); nl=len(m.loops); T=np.zeros(len(m.loop_triangles)*3,'i4'); m.loop_triangles.foreach_get('loops',T); T=T.reshape(-1,3); mi=np.zeros(len(T),'i4'); m.loop_triangles.foreach_get('material_index',mi); vi=np.zeros(nl,'i4'); m.loops.foreach_get('vertex_index',vi); N=np.zeros(nl*3,'f4'); m.corner_normals.foreach_get('vector',N); N=N.reshape(-1,3)@(M@rn(mw)).T; uv=np.zeros(nl*2,'f4'); m.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    # gewichten terugbrengen naar de eigen botten
    par={b.name:b.parent.name if b.parent else None for b in a.data.bones}; ix={b:i for i,b in enumerate(BN)}
    def up(b):
        while b and b not in ix:
            for k in '234':
                if 'Finger'+k in b: b=b.replace('Finger'+k,'Finger1'); 
            if b in ix: break
            if b.endswith('Finger12'): b=b[:-1]+'1'; continue
            b=par[b]
        return ix[b] if b else 0
    G=[g.name.replace(X,'Bip01') for g in o.vertex_groups]; rem=[up(g) if g in par else 0 for g in G]; w=np.zeros((nv,len(BN)),'f4'); kaak=np.zeros(nv,'f4'); knip=np.zeros(nv,'f4'); oog=np.zeros(nv,'f4')
    for v in m.vertices:
        for g in v.groups:
            w[v.index,rem[g.group]]+=g.weight; gn=G[g.group]
            if any(k in gn for k in('MJaw','MBottomLip','MTongue','MouthBottom')): kaak[v.index]+=g.weight
            if 'EyeBlinkTop' in gn: knip[v.index]+=g.weight
            if gn in('Bip01 LEye','Bip01 REye'): oog[v.index]+=g.weight
    w/=np.maximum(w.sum(1,keepdims=True),1e-6); ms=[s.name for s in m.materials]
    np.savez_compressed(O+'a_'+n+'.npz',P=P.astype('f4'),N=N,UV=uv,V=vi,T=T,mi=mi,W=w,kaak=kaak,knip=knip,oog=oog,H=H,B=B,EY=EY,ms=np.array(ms),par=np.array(PA)); print(n,nv,len(T),ms,'hoogte %.2f'%P[:,1].max(),'heup %.3f'%H[20][1],[x.name for x in me[1:]],flush=True)
if __name__=='__main__':
    for n in sys.argv[1:]:
        try: (clip if n[:2] in('m_','f_') else avatar)(n)
        except Exception as e: print('FOUT',n,repr(e)[:300],flush=True)
