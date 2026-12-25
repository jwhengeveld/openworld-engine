"""Alle gebakken waren in een textuurvel (tex/waren.webp) en een geometriebestand (data/waren.bin):  python pak.py <map met npz/png>"""
import sys,os,glob,json,struct,numpy as np
from PIL import Image
M=sys.argv[1]; UIT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../game'); L=[]
for f in sorted(glob.glob(M+'/*.npz')): d=np.load(f); L.append((os.path.basename(f)[:-4],{k:d[k] for k in d.files},Image.open(f[:-4]+'.png').convert('RGB')))
W,H=4096,2048; L0=sorted(L,key=lambda q:(-q[2].width,q[0]))
def pas(L):
    plek={}; vrij=[(0,0,W,H)]
    for n,d,im in L: # maxrects: kleinste restmaat eerst
        s=im.width+4; k=min((v for v in vrij if v[2]>=s and v[3]>=s),key=lambda v:(min(v[2]-s,v[3]-s),max(v[2]-s,v[3]-s)),default=None)
        if not k: return None
        X,Y=k[0],k[1]; plek[n]=(X+2,Y+2); N=[]
        for x,y,w,h in vrij:
            if X>=x+w or X+s<=x or Y>=y+h or Y+s<=y: N.append((x,y,w,h)); continue
            if X>x: N.append((x,y,X-x,h))
            if X+s<x+w: N.append((X+s,y,x+w-X-s,h))
            if Y>y: N.append((x,y,w,Y-y))
            if Y+s<y+h: N.append((x,Y+s,w,y+h-Y-s))
        N=[q for q in set(N) if q[2]>60 and q[3]>60]; vrij=[a for a in N if not any(a!=b and b[0]<=a[0] and b[1]<=a[1] and b[0]+b[2]>=a[0]+a[2] and b[1]+b[3]>=a[1]+a[3] for b in N)]
    return plek
f=1.
while True:
    L=[(n,d,im if f==1 else im.resize((int(im.width*f)//4*4,)*2,Image.LANCZOS)) for n,d,im in L0]; plek=pas(L)
    if plek: break
    f-=.01
print('schaal',round(f,2))
vel=Image.new('RGB',(W,H),(128,120,110)); hd={}; PS=[];NS=[];US=[];IS=[]; v0=i0=0
for n,d,im in L:
    s=im.width; x,y=plek[n]; vel.paste(im.resize((s+4,s+4)),(x-2,y-2)); vel.paste(im,(x,y)); r=[]
    for A,B,C in(('P','N','UV'),('P2','N2','UV2')): # dichtbij en op afstand
        P=np.round(d[A]/2e-5).astype('i4'); assert np.abs(P).max()<32767,n; N=np.round(d[B]*127).astype('i4'); U=np.round((d[C]*s+[x,y])/[W,H]*65535).astype('i4'); q=np.concatenate([P,N,U],1); u,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.ravel(); T=inv.reshape(-1,3); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
        PS.append(u[:,:3].astype('<i2')); NS.append(u[:,3:6].astype('i1')); US.append(u[:,6:].astype('<u2')); IS.append(T.astype('<u2').ravel()); r+=[v0,len(u),i0,T.size]; v0+=len(u); i0+=T.size
    lo,hi=d['P'].min(0),d['P'].max(0); hd[n]=[*r[:4],float(d['ru']),float(d['me']),*[round(float(v),3) for v in(hi-lo)],*r[4:]]
# volgorde: gewone platte blokken, de gzip in de browser doet de rest
import gzip; J=json.dumps(hd,separators=(',',':')).encode(); J+=b' '*(-(len(J)+4)%4); R=struct.pack('<I',len(J))+J+np.concatenate(PS).tobytes()+np.concatenate(NS).tobytes()+np.concatenate(US).tobytes()+np.concatenate(IS).tobytes()
open(UIT+'/data/waren.bin','wb').write(gzip.compress(R,9)); vel.save(UIT+'/tex/waren.webp',quality=86,method=6); print(len(L),'waren',v0,'punten',i0//3,'driehoeken',os.path.getsize(UIT+'/data/waren.bin')//1024,'KB',os.path.getsize(UIT+'/tex/waren.webp')//1024,'KB'); 
