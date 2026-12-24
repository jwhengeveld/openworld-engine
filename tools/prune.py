"""Stap 5b: kronen en heesters inkorten waar ze door een gevel zouden groeien. Mag vaker draaien."""
from common import *
import gzip
W=np.frombuffer(gzip.open(f'{OUT}/walls.bin').read(),'<f4').reshape(-1,6).astype(float)
S=shapely.linestrings(np.stack([W[:,:2],W[:,2:4]],1)); T=shapely.STRtree(S)
raw=gzip.open(f'{OUT}/trees.bin').read(); t=np.frombuffer(raw,np.uint8).reshape(-1,13).copy(); p=t[:,:6].copy().view('<i2').reshape(-1,3)[:,:2]/20.
d=np.full(len(t),99.); i,dd=T.query_nearest(shapely.points(p),max_distance=9,return_distance=True,all_matches=False); d[i[0]]=dd
r=t[:,7]/30.; mx=np.maximum(d*1.05,.9); n=r>mx; keep=d>.45; t[n,7]=np.clip(mx[n]*30,1,255); print('bomen',len(t),'ingekort',int(n.sum()),'weg',int((~keep).sum()))
with open(f'{OUT}/trees.bin','wb') as f: f.write(gzip.compress(t[keep].tobytes(),9,mtime=0))
