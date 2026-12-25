"""Voertuigen: Unreal-pakketten -> een soep (npz) per voertuig in spelassen (x voor, y omhoog, z rechts, meters)."""
import json,re,os,sys,numpy as np,uamesh; sys.path.insert(0,'kit')
ST='ext/ue4/Static/'
SK={k:ST+v for k,v in dict(
 c3='Car/4Wheeled/Citroen',leon='Car/4Wheeled/Leon',a2='Car/4Wheeled/AudiA2',etron='Car/4Wheeled/AudiETron',tt='Car/4Wheeled/AudiTT',gran='Car/4Wheeled/BmwGranTourer',isetta='Car/4Wheeled/BmwIsetta',
 mini='Car/4Wheeled/MIni',merc='Car/4Wheeled/MercedesCCC',mini21='Car/4Wheeled/Mini2021',mustang='Car/4Wheeled/Mustang',micra='Car/4Wheeled/Nissan_Micra',patrol='Car/4Wheeled/Nissan_Patrol',tesla='Car/4Wheeled/Tesla',prius='Car/4Wheeled/Toyota_Prius',
 sprinter='Truck/Sprinter',ambu='Truck/Ambulance',brand='Truck/Firetruck',hgv='Truck/European_HGV',cola='Truck/CarlaCola',fm7='Truck/Truck',t2='Truck/VolkswagenT2',t221='Truck/Volkswagen_T2_2021',fuso='Bus/Mitsubishi_FusoRosa',
 vespa='Motorcycle/Vespa',harley='Motorcycle/Harley',yamaha='Motorcycle/Yamaha',ninja='Motorcycle/kawasakiNinja',oma='Bicycle/LeisureBike',cross='Bicycle/CrossBike',race='Bicycle/Roadbike').items()}
scan=json.load(open('scan.json'))
STAT=dict(gran='x/SM_BMWGrandTourer',mini='x/SM_MiniCooperS',prius='Car/4Wheeled/Toyota_Prius/Vh_Car_ToyotaPrius_NOrig',mustang='Car/4Wheeled/Mustang/SM_Mustang_prop') # skelet-uitvoering is stuk: vaste uitvoering gebruiken, wielen op plek herkennen
FLAT=[('Rubber',(.018,.018,.018),.82,0),('plastiCbLACK',(.018,.018,.019),.5,0),('Black',(.012,.012,.012),.35,0),('plasticgrey',(.085,.086,.088),.55,0),('PolishedAluminiumWhite',(.86,.87,.88),.10,1),('PolishedAluminiumBlack',(.10,.10,.105),.16,1),
 ('BrushedAluminiumWhite',(.74,.75,.76),.34,1),('BrushedAluminiumBlack',(.16,.16,.17),.38,1),('aluminium',(.62,.63,.64),.30,1),('White',(.78,.78,.76),.30,0),('OrangeMetal',(.85,.30,.02),.2,0),('Cloth',(.05,.05,.055),.9,0),('BackGroundGrill',(.012,.012,.012),.6,0),('Microlino',(.01,.01,.01),.4,0),('Skyblue',(.1,.3,1.),.3,0),('Generical_Interior',(.05,.05,.052),.7,0)]
def cls(name,o,veh,slot=''):
    n=o.get('name') or name; par=o.get('parent') or ''; t=o.get('tex') or {}; T={}
    for k,x in t.items():
        b=x.split('/')[-1]; l=b.lower(); 
        if l.startswith('t_flat') or 'white_d' in l or 'cardirt' in l or 'asphalt' in l or 'dirt' in l: continue
        if k=='Diffuse' or (re.search(r'(_d|_d_a|_c|basecolor|basecolortext|_color)$',l) and 'd' not in T): T['d']=x
        elif k=='Normal' or re.search(r'(_n|normal)$',l): T.setdefault('n',x)
        elif k in('ORM',) or re.search(r'(orm|ormh)$',l): T.setdefault('o',x)
        elif 'logo' in l or 'minimat' in l or l=='farostext' or l=='lights': T.setdefault('d',x)
    m=dict(name=n,tex=T,col=(.5,.5,.5),rough=.5,metal=0,cls='flat')
    L=n.lower()
    if 'licenseplate' in L: m['cls']='plate'; m['tex']={}; return m
    if par=='M_CarPaint_Master' or par=='M_CarExterior_Master' or n in('MI_CarExterior_Master',) or (n=='Skyblue' and veh in('isetta','oma')) or n in('CrossbikeBody',):
        m['cls']='paint'; m['tex'].pop('o',None) if par!='M_CarExterior_Master' else 0; return m
    if 'glass' in L or 'vehiclelights' in L or re.match(r'mi_lights_|worldgrid',L):
        m['cls']='lamp' if 'vehiclelights' in L or re.match(r'mi_lights_',L) else 'lglass' if 'light' in L else 'glass'
        if m['cls']!='lglass': m['tex']={}
        return m
    if 'light' in L: m['cls']='light'; m['rough']=.15; return m
    if T.get('d'): m['cls']='tex'; return m
    for k,c,r,me in FLAT:
        if k.lower() in L: m.update(col=c,rough=r,metal=me); return m
    m['onbekend']=1; return m
def qm(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def bonew(B):
    W=[]
    for n,p,t in B:
        M=np.eye(4); M[:3,:3]=qm(t[:4])@np.diag(t[7:10]); M[:3,3]=t[4:7]; W.append(W[p]@M if p>=0 and W else M)
    return W
def load(v):
    d=SK[v]; f=[x for x in scan['SkeletalMesh'] if ('ext/ue4/'+x).startswith(d+'/')]; f=[x for x in f if 'Cop' not in x][0]; m=uamesh.skel('ext/ue4/'+f); W=bonew(m['bones']); BN=[b[0] for b in m['bones']]
    MATS=[]; MI={}; P=[];N=[];UV=[];TRI=[];TM=[];PART=[]; nv=0
    def mid(gp,sl=''):
        k=gp.split('/')[-1]+'|'+gp
        if k not in MI: MI[k]=len(MATS); MATS.append(cls(gp.split('/')[-1],uamesh.mat(gp) if gp else {},v,sl))
        return MI[k]
    pos=np.concatenate([s['pos'] for s in m['secs']]); nor=np.concatenate([s['nor'] for s in m['secs']]); uv=np.concatenate([s['uv'][:,0] for s in m['secs']]); bone=np.concatenate([s['bm'][s['bi'][np.arange(len(s['pos'])),s['bw'].argmax(1)]] for s in m['secs']])
    tm=np.zeros(len(m['idx'])//3,int)
    for s in m['secs']: tm[s['base']//3:s['base']//3+s['tris']]=mid(*m['mats'][s['mat']])
    tri=m['idx'].reshape(-1,3).astype(int)
    if v in STAT:
        import kit
        f=[x for x in scan['StaticMesh'] if x.endswith(STAT[v].split('/')[-1]+'.uasset')][0]; s=uamesh.static('ext/ue4/'+f); iv=s['iv']; pos=s['pos'][iv]; nor=s['nor']; uv=s['uv'][0]; tri=s['tri'].astype(int); MATS.clear(); MI.clear(); mm=np.array([mid(*q) for q in s['mats']]); tm=mm[np.minimum(s['mat'],len(mm)-1)]; bone=np.zeros(len(pos),int); lab=kit.parts(pos/100,tri); c=pos[tri].reshape(-1,3); L=np.repeat(lab,3); n_=lab.max()+1; lo=np.full((n_,3),1e9); hi=-lo
        np.minimum.at(lo,L,c); np.maximum.at(hi,L,c)
        for i,n in enumerate(BN):
            if not re.match(r'Wheel_(Front|Rear)',n): continue
            w=W[i][:3,3]; R=42; ok=((lo[:,0]>w[0]-R)&(hi[:,0]<w[0]+R)&(lo[:,2]>w[2]-R)&(hi[:,2]<w[2]+R)&(np.abs((lo[:,1]+hi[:,1])/2-w[1])<22)); q=ok[lab]; bone[tri[q].ravel()]=i; print('   wiel',n,w.round(0).tolist(),int(q.sum()))
    P.append(pos);N.append(nor);UV.append(uv);TRI.append(tri);TM.append(tm);PART.append(bone.astype(int)); nv=len(pos)
    # losse ruiten, lampen en deuren
    has=any(x['cls']=='glass' for x in MATS)
    for x in scan['StaticMesh']:
        if not ('ext/ue4/'+x).startswith(d+'/') or 'Cop' in x: continue
        b=os.path.basename(x)[:-7]; l=b.lower()
        if 'parked' in l or re.search(r'(_|glass_?)int_?\d?(_|$)|_int\d?_',l.replace('sprinter','spr')) or l.startswith(('sm_sc','smc_')) : continue
        g=re.search(r'glass|window',l); li=re.search(r'light|blinker',l); do=re.search(r'door_?(front_?|back_?|rear_?)?(fl|fr|rl|rr|l|r)$|_door_(front|back)_(l|r)$|_door(l|r)$|^sm_door(l|r)_(mini2021|european_hgv)$',l) and not g
        if not(g or li or do): continue
        s=uamesh.static('ext/ue4/'+x)
        if s is None: continue
        if do and all('glass' in (q[0] or '').lower() for q in s['mats']): do=None; g=True
        if g and re.search(r'_int\d?(_|$)',l): continue
        if g and has and v not in('mustang',): continue
        if g and re.search(r'ext_?2',l) and v not in('micra',): continue
        T=np.eye(4)
        if do:
            side='l' if re.search(r'l$|^sm_doorl_',l) else 'r'; back='back' in l or 'rear' in l
            c=[i for i,n in enumerate(BN) if 'door' in n.lower() and (n.lower().endswith(side) or n.lower().endswith({'l':'left','r':'right'}[side])) ]
            if not c: print('   geen deurbot',v,b); continue
            T=W[c[0]]
        iv=s['iv']; p=s['pos'][iv]; n=s['nor']; uvv=s['uv'][0] if len(s['uv']) else np.zeros((len(iv),2)); M3=T[:3,:3]; p=p@M3.T+T[:3,3]; n=n@M3.T
        mm=np.array([mid(*(q if q[0] else ('/Game/x/MI_Glass/MI_Glass',''))) for q in s['mats']] or [mid('/Game/x/MI_Glass/MI_Glass')])
        if g: 
            for q in set(mm.tolist()): 
                if MATS[q]['name']=='WorldGridMaterial' or MATS[q]['cls'] not in('glass','lglass'): MATS[q]['cls']='glass'
        if li and not g:
            for q in set(mm.tolist()): MATS[q]['cls']='lamp' if MATS[q]['cls']!='tex' or 'light' in MATS[q]['name'].lower() else 'tex'
        P.append(p);N.append(n);UV.append(uvv);TRI.append(s['tri'].astype(int)+nv);TM.append(mm[np.minimum(s['mat'],len(mm)-1)]);PART.append(np.full(len(p),200 if li else 0)); nv+=len(p)
        print('   +',b,len(s['tri']))
    P=np.concatenate(P)[:,[0,2,1]]/100; N=np.concatenate(N)[:,[0,2,1]]; N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); UV=np.concatenate(UV); TRI=np.concatenate(TRI); TM=np.concatenate(TM); PART=np.concatenate(PART)
    wh=[(BN[i],(W[i][:3,3][[0,2,1]]/100).tolist()) for i in range(len(BN))]
    return dict(P=P.astype('f4'),N=N.astype('f4'),UV=UV.astype('f4'),T=TRI.astype('i4'),TM=TM.astype('i4'),B=PART.astype('i4')),MATS,wh
if __name__=='__main__':
    for v in (sys.argv[1:] or SK):
        A,M,wh=load(v); np.savez_compressed(f'vt/{v}.npz',**A); json.dump(dict(mats=M,bones=wh),open(f'vt/{v}.json','w'))
        print('##',v,len(A['T']),'driehoeken',A['P'].min(0).round(2).tolist(),A['P'].max(0).round(2).tolist())
        for i,m in enumerate(M):
            q=A['TM']==i
            if not q.any(): continue
            u=A['UV'][A['T'][q]]; mi=np.floor(u.min(1)+1e-4); uu=u-mi[:,None]; 
            print(f"  {i} {q.sum()} {m['cls']} {m['name']} {'ONBEKEND' if m.get('onbekend') else ''}",{k:x.split('/')[-1] for k,x in m['tex'].items()} if m['tex'] else '', 'uv',u.reshape(-1,2).min(0).round(2).tolist(),u.reshape(-1,2).max(0).round(2).tolist(),'spant %.2f'%((uu.max((1,2))>1.01).mean()) if m['tex'] else '')
