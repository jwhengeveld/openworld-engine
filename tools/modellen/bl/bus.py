"""Stadsbus van 12 meter en de laadbak voor de vrachtwagen."""
import sys,json,numpy as np,math; sys.path.insert(0,'bl'); from bouw import *
def stoffen(b):
    b.mat('Lak',cls='paint'); b.mat('LakGrijs',(.055,.058,.062),.35); b.mat('LakWit',(.70,.70,.69),.25); b.mat('LakRood',(.42,.012,.02),.25); b.mat('Rubber',(.018,.018,.019),.82); b.mat('Zwart',(.012,.012,.013),.45); b.mat('ZwartGlas',(.006,.007,.008),.06); b.mat('Kunststof',(.045,.046,.048),.6); b.mat('Velg',(.55,.56,.57),.32,.9); b.mat('Alu',(.60,.61,.62),.35,.9); b.mat('Chroom',(.80,.81,.82),.12,1)
    b.mat('Glas',cls='glass'); b.mat('LampGlas',cls='lglass'); b.mat('LampVoor',(.85,.87,.9),.12,cls='lamp',fn=(4,4)); b.mat('Dagrij',(.9,.92,.95),.2,cls='lamp',fn=(5,5)); b.mat('Knipper',(.55,.20,.02),.25,cls='lamp',fn=(3,3)); b.mat('AchterRood',(.35,.01,.008),.2,cls='lamp',fn=(1,1)); b.mat('RemLicht',(.40,.012,.01),.2,cls='lamp',fn=(2,2)); b.mat('Kenteken',(.8,.5,.02),.3,cls='plate'); b.mat('Beeld',(1,1,1),.4,cls='beeld'); b.mat('Matrix',(1,1,1),.5,cls='led')
def wiel(b,c,r,w,z,part,dub=False):
    """vrachtwagen- of buswiel; z = buitenkant (+1 rechts)"""
    b.push(Matrix.Translation(V(c))@Matrix.Rotation(0 if z>0 else math.pi,4,'Y')); kw=dict(part=part,as_=(0,0,1))
    b.draai([(r*.62,-w/2),(r*.90,-w/2),(r*.975,-w/2+.02),(r,-w/2+.05),(r,-w*.17),(r-.014,-w*.17),(r-.014,-w*.12),(r,-w*.12),(r,w*.12),(r-.014,w*.12),(r-.014,w*.17),(r,w*.17),(r,w/2-.05),(r*.975,w/2-.02),(r*.90,w/2),(r*.78,w/2+.006),(r*.62,w/2-.004)],'Rubber',seg=44,**kw)
    R=r*.62; d=.05 if not dub else -.10
    b.draai([(R,-w/2),(R,w/2-.002),(R-.008,w/2+.004),(R-.022,w/2),(R-.03,w/2-.05),(R*.80,d+.02),(R*.62,d),(R*.40,d+.004),(R*.36,d+.05),(R*.30,d+.075),(0,d+.08)],'Velg',seg=44,**kw)
    for i in range(10): a=2*math.pi*i/10; x,y=R*.52*math.cos(a),R*.52*math.sin(a); b.cil((x,y,d),(x,y,d+.035),.017,'Chroom',seg=6,part=part,bev=.004,bs=1)
    for i in range(8): a=2*math.pi*(i+.5)/8; x,y=R*.725*math.cos(a),R*.725*math.sin(a); b.cil((x,y,d+.004),(x,y,d+.013),.033,'Zwart',seg=14,part=part)
    b.pop()
def zij(b,x0,x1,y0,y1,z,mat,uv=(0,0,1,1),d=0):
    """rechthoek op de zijkant met leesbare uv van buitenaf"""
    u0,v0,u1,v1=uv; L,R=(x0,x1) if z>0 else (x1,x0); b.vlak([(L,y0,z),(R,y0,z),(R,y1,z),(L,y1,z)],mat,uv=[(u0,v1),(u1,v1),(u1,v0),(u0,v0)])
def bak():
    b=Bouw(); stoffen(b); b.mat('Bak',(.72,.72,.71),.32); b.mat('Naad',(.30,.30,.30),.5); x0,x1,y0,y1,W=-3.93,1.52,1.30,3.72,2.55; z=W/2
    b.doos(((x0+x1)/2,y0+.06,0),(x1-x0,.12,W-.02),'Alu',r=.012); b.doos(((x0+x1)/2,(y0+y1)/2+.06,0),(x1-x0-.02,y1-y0-.12,W-.03),'Bak',r=.02)
    for s in(1,-1):
        for x in(x0+.03,x1-.03): b.doos((x,(y0+y1)/2,s*(z-.03)),(.075,y1-y0,.075),'Alu',r=.028,seg=3)
        b.doos(((x0+x1)/2,y1-.03,s*(z-.03)),(x1-x0,.075,.075),'Alu',r=.028,seg=3)
        xs=np.linspace(x0+.08,x1-.08,6)
        for x in xs[1:-1]: b.doos((x,(y0+y1)/2+.04,s*(z-.012)),(.05,y1-y0-.2,.012),'Bak',r=.004,seg=1)
        zij(b,x0+.35,x1-.35,1.62,3.55,s*(z-.0045),'Beeld')
        for x in(-3.3,-1.7,.0,1.2): b.doos((x,y0+.05,s*(z-.004)),(.10,.035,.02),'Knipper',r=.006)
        # zijafscherming onder de bak
        for y in(.62,.86): b.doos((-.62,y,s*(z-.06)),(2.0,.10,.03),'Alu',r=.01)
        for x in(-1.4,.2): b.doos((x,.95,s*(z-.10)),(.06,.75,.04),'Alu',r=.008)
    for zz in(-z+.03,z-.03): b.doos((x0+.03,(y0+y1)/2,zz),(.08,y1-y0,.08),'Alu',r=.03,seg=3)
    for s in(1,-1): # achterdeuren
        b.doos((x0-.012,(y0+y1)/2+.03,s*.615),(.03,y1-y0-.2,1.20),'Bak',r=.008); 
        for k in(.33,.86): b.cil((x0-.052,y0+.10,s*k),(x0-.052,y1-.10,s*k),.014,'Alu',seg=10); [b.doos((x0-.045,yy,s*k),(.035,.07,.06),'Alu',r=.008) for yy in(y0+.18,y0+.8,y1-.7,y1-.2)]
        b.doos((x0-.075,y0+.86,s*.46),(.014,.035,.30),'Alu',r=.006); [b.doos((x0-.03,yy,s*(z-.04)),(.03,.12,.09),'Alu',r=.01) for yy in(y0+.35,y0+1.2,y1-.4)]
    b.doos((x0-.03,(y0+y1)/2+.03,0),(.012,y1-y0-.2,.03),'Rubber',r=.004); b.doos((x0-.02,y0+.03,0),(.10,.13,W-.06),'Kunststof',r=.02)
    b.doos((x0-.02,.86,0),(.12,.14,2.3),'Alu',r=.02) # stootbalk
    for s in(1,-1): b.doos((x0-.09,.86,s*.98),(.03,.11,.30),'AchterRood',r=.012); b.doos((x0-.095,.86,s*.78),(.03,.10,.09),'RemLicht',r=.012); b.doos((x0-.02,y1-.03,s*1.1),(.04,.03,.09),'AchterRood',r=.008)
    A,M=b.uit(); import os
    if not os.path.exists('vt/hgv0.npz'): import shutil; shutil.copy('vt/hgv.npz','vt/hgv0.npz'); shutil.copy('vt/hgv.json','vt/hgv0.json')
    H=dict(np.load('vt/hgv0.npz')); J=json.load(open('vt/hgv0.json')); n=len(H['P']); m=len(J['mats']); O={k:np.concatenate([H[k],A[k]+(n if k=='T' else m if k=='TM' else 0)]).astype(H[k].dtype) for k in H}; schrijf('hgv',O,J['mats']+M,J['bones'])
def bus():
    b=Bouw(); stoffen(b); b.mat('Vloer',(.085,.088,.095),.7); b.mat('Plafond',(.62,.62,.61),.6); b.mat('Stof',(.012,.045,.13),.85); b.mat('Stof2',(.30,.02,.035),.85); b.mat('Kuip',(.10,.105,.11),.5); b.mat('Paal',(.80,.42,.01),.3); b.mat('Lichtbak',(.9,.9,.88),.4,cls='lamp',fn=(5,5)); b.mat('Rooster',(.02,.02,.021),.6)
    L,W,y0,y1=12.,2.55,.30,3.02; hz=W/2; h=L/2; AX=(3.30,-2.62); r=.478
    ram=[(-5.55,-4.15),(-4.10,-2.70),(-2.65,-1.25),(-1.20,-.30),(1.32,2.72),(2.77,4.02)]; links=[(-5.55,-4.15),(-4.10,-2.70),(-2.65,-1.25),(-1.20,.20),(.25,1.65),(1.70,3.10),(3.15,4.35)]; deur=[(-.22,1.24),(4.18,5.42)]; Y0,Y1=1.02,2.46
    def romp(krimp=0): 
        k=bmesh.new(); bmesh.ops.create_cube(k,size=1); bmesh.ops.scale(k,vec=(L-2*krimp,y1-y0-2*krimp,W-2*krimp),verts=k.verts); bmesh.ops.translate(k,vec=(0,(y0+y1)/2,0),verts=k.verts)
        # voorkant bol en licht achterover, achterkant recht
        ev=[e for e in k.edges if abs(e.verts[0].co.y-e.verts[1].co.y)>1]; ef=[e for e in ev if e.verts[0].co.x>0]; bmesh.ops.bevel(k,geom=ef,offset=.34,segments=9,profile=.56,affect='EDGES'); er=[e for e in k.edges if abs(e.verts[0].co.y-e.verts[1].co.y)>1 and e.verts[0].co.x<-h+.1+krimp and e.verts[1].co.x<-h+.1+krimp]; bmesh.ops.bevel(k,geom=er,offset=.14,segments=5,profile=.5,affect='EDGES')
        et=[e for e in k.edges if min(e.verts[0].co.y,e.verts[1].co.y)>y1-krimp-.01 and len(e.link_faces)==2 and any(abs(f.normal.y)<.5 for f in e.link_faces)]; bmesh.ops.bevel(k,geom=et,offset=.17,segments=6,profile=.5,affect='EDGES')
        eb=[e for e in k.edges if max(e.verts[0].co.y,e.verts[1].co.y)<y0+krimp+.01 and len(e.link_faces)==2 and any(abs(f.normal.y)<.5 for f in e.link_faces)]; bmesh.ops.bevel(k,geom=eb,offset=.05,segments=3,profile=.5,affect='EDGES')
        for s in(-1,1): snij(k,0,[]) 
        return k
    def voorover(k): # voorruit loopt schuin
        for v in k.verts:
            if v.co.x>4.6: t=(v.co.x-4.6)/1.4; y=v.co.y; v.co.x-=t*(max(0,y-1.0)**1.6*.085+max(0,.75-y)**2*.18)
    k=romp(); vert=sorted({v for a in(ram+links+deur) for v in a}|{v+o for a in(ram+links) for v,o in((a[0],.05),(a[1],-.05))}|{v+o for a in deur for v,o in((a[0],.045),(a[1],-.045),((a[0]+a[1])/2,-.022),((a[0]+a[1])/2,.022))}|{4.6,5.0,5.3,5.6,-5.86}); hor=[.42,.50,.70,Y0-.045,Y0,Y0+.045,1.25,1.6,2.0,Y1-.05,Y1,Y1+.045,2.38,2.30,2.80]
    snij(k,0,vert); snij(k,1,hor); snij(k,2,[-1.02,1.02,-.9,.9,-.55,.55]); bmesh.ops.remove_doubles(k,verts=k.verts,dist=1e-4)
    MI=dict(Lak=0,LakGrijs=1,Glas=2,ZwartGlas=3,Rooster=4,LakWit=5,LakRood=6); NM=['Lak','LakGrijs','Glas','ZwartGlas','Rooster','LakWit','LakRood']
    for f in k.faces:
        c=f.calc_center_median(); n=f.normal; x,y,z=c; m='Lak'
        zijde=abs(z)>hz-.02 and abs(n.z)>.8; voor=x>5.55 and n.x>.12 or x>5.80; achter=x<-h+.03
        if y<.50: m='LakGrijs'
        elif y<Y0-.045 and x<-3.6: m='LakRood'
        if zijde:
            R=ram if z>0 else links
            if Y0-.045<y<Y1+.045 and (-5.62<x<4.42 if z<0 else (-5.62<x<deur[0][0]-.0 or deur[0][1]<x<deur[1][0])): m='ZwartGlas'
            if Y0+.0<y<Y1 and any(a+.05<x<e-.05 for a,e in R) and Y0+.045<y<Y1-.05: m='Glas'
            if z>0:
                for a,e in deur:
                    if a<x<e and y<Y1+.045:
                        m='ZwartGlas'; mid=(a+e)/2
                        if .50<y<2.38 and (a+.045<x<mid-.022 or mid+.022<x<e-.045): m='Glas'
                        if y<.42: m='LakGrijs'
            if z<0 and 4.42<x<5.3 and Y0<y<Y1: m='Glas' if (4.6<x<5.3 and Y0+.045<y<Y1-.05) else 'ZwartGlas'
            if z>0 and 5.42<x<5.60 and Y0<y<Y1: m='ZwartGlas'
        if voor and y>1.02:
            m='ZwartGlas' if y>2.46 or y<1.07 else 'Glas'
            if y>2.80: m='Lak'
        if achter:
            if 1.25<y<2.38 and abs(z)<.90: m='ZwartGlas'
            if .70<y<1.02 and abs(z)<.9: m='Rooster'
        if y>2.80 and m=='Lak' and not voor: m='LakWit'
        f.material_index=MI[m]
    # wielkuipen uitsnijden
    for ax in AX:
        c=bmesh.new(); bmesh.ops.create_cone(c,cap_ends=True,segments=40,radius1=r+.075,radius2=r+.075,depth=4); bmesh.ops.translate(c,vec=(ax,r+.01,0),verts=c.verts); 
        for f in c.faces: f.material_index=4
        k=bool_(k,c)
    voorover(k); vr=[f for f in k.faces if f.material_index==4 and any(abs(math.hypot(v.co.x-ax,v.co.y-r-.01)-r-.075)<.004 for ax in AX for v in f.verts) and abs(f.normal.z)<.3]; bmesh.ops.delete(k,geom=vr,context='FACES')
    b.bm(k,NM,ang=32)
    # wielbakken, randen
    for ax in AX:
        for s in(1,-1):
            q=bmesh.new(); n=22; A=[];
            for zz in(s*(hz-.004),s*(hz-.44)): A.append([q.verts.new((ax+math.cos(t)*(r+.075),max(.30,r+.01+math.sin(t)*(r+.075)),zz)) for t in np.linspace(-.35,math.pi+.35,n)])
            for i in range(n-1): q.faces.new((A[0][i],A[0][i+1],A[1][i+1],A[1][i]))
            for f in q.faces: 
                f.normal_update(); c=f.calc_center_median(); 
                if f.normal.dot(V(ax,r,c.z)-c)<0: f.normal_flip()
            q.faces.new(A[1] if s>0 else A[1][::-1]); b.bm(q,'Kunststof',ang=60)
            pts=[(ax+math.cos(t)*(r+.085),r+.01+math.sin(t)*(r+.085),s*(hz+.001)) for t in np.linspace(-.30,math.pi+.30,26)]; b.buis([(x,y,z) for x,y,z in pts if y>.31],.013,'Zwart',seg=6)
    # vloer, plafond, wanden binnen
    b.doos((.0,.35,0),(L-.5,.04,W-.12),'Vloer',r=0); b.doos((-4.35,.62,0),(2.9,.50,W-.14),'Vloer',r=.02); b.doos((-.4,2.70,0),(L-1.6,.05,W-.30),'Plafond',r=.02)
    for s in(1,-1):
        b.doos((-.4,2.56,s*(hz-.18)),(L-1.8,.24,.10),'Plafond',r=.04,rot=Matrix.Rotation(s*.5,4,'X')); b.doos((-.4,2.655,s*.52),(L-2.2,.03,.14),'Lichtbak',r=.01)
        b.buis([(-5.2,1.92,s*.62),(3.9,1.92,s*.62)],.016,'Paal',seg=8)
    b.doos((-.62,.68,-(hz-.055)),(9.7,.66,.02),'Kuip',r=0); b.doos((-3.0,.68,hz-.055),(5.3,.66,.02),'Kuip',r=0); b.doos((2.7,.68,hz-.055),(2.8,.66,.02),'Kuip',r=0); b.doos((-5.62,1.35,0),(.05,2.3,W-.25),'Kuip',r=0)
    def stoel(x,y,z,d=1):
        b.push(Matrix.Translation(V(x,y,z))@Matrix.Rotation(0 if d>0 else math.pi,4,'Y')); b.doos((0,.43,0),(.42,.07,.43),'Kuip',r=.03,seg=2); b.doos((.0,.475,0),(.40,.045,.41),'Stof',r=.022,seg=2); b.doos((-.225,.82,0),(.055,.74,.43),'Kuip',r=.026,seg=2,rot=Matrix.Rotation(.12,4,'Z')); b.doos((-.185,.80,0),(.035,.62,.40),'Stof',r=.016,seg=2,rot=Matrix.Rotation(.12,4,'Z')); b.buis([(-.285,1.12,-.16),(-.30,1.21,-.16),(-.30,1.21,.16),(-.285,1.12,.16)],.013,'Paal',seg=6,rond=.04); b.doos((.02,.20,0),(.10,.40,.30),'Kunststof',r=.02,seg=1); b.pop()
    for x,y in((-5.15,.87),(-4.35,.87),(-3.55,.87)): 
        for z in(-.98,-.52,.52,.98): stoel(x,y,z)
    for x in(-1.55,-.75): [stoel(x,.37,z) for z in(-.98,-.52,.98,.52)]
    for x in(.05,.85): [stoel(x,.37,z) for z in(-.98,-.52)]
    for x in(2.05,2.85): stoel(x,.62,.98); stoel(x,.62,-.98)
    for x,z in((-.30,.62),(1.32,.62),(1.32,-.62),(-1.2,-.30),(3.9,.55),(-2.9,.30),(-2.9,-.30),(2.45,.62),(2.45,-.62)): b.cil((x,.37,z),(x,2.67,z),.017,'Paal',seg=8)
    # chauffeursplaats
    b.doos((5.12,.95,-.35),(.42,.42,1.45),'Kunststof',r=.09,seg=3); b.doos((4.80,1.12,-.62),(.24,.10,.62),'Zwart',r=.03,rot=Matrix.Rotation(-.35,4,'Z')); stoel(4.05,.62,-.62); b.doos((3.62,1.35,-.70),(.03,1.7,1.0),'Kuip',r=.01); b.doos((4.02,1.05,-.16),(.85,1.0,.03),'Kuip',r=.01)
    a=[2*math.pi*i/22 for i in range(22)]; Q=Matrix.Translation(V(4.62,1.22,-.62))@Matrix.Rotation(-.95,4,'Z'); b.buis([Q@V(0,math.sin(t)*.22,math.cos(t)*.22) for t in a],.014,'Zwart',seg=7,dicht=True); b.cil(Q@V(0,0,0),V(4.86,1.0,-.62),.02,'Zwart',seg=8); b.buis([Q@V(0,0,-.21),Q@V(.02,0,0),Q@V(0,0,.21)],.012,'Zwart',seg=6)
    # voorkant: lampen, bumper, spiegels, wissers, filmkast
    for s in(1,-1):
        b.push(Matrix.Translation(V(5.985,.76,s*.76))); b.extr(rondje(.44,.20,.075),.05,'ZwartGlas',as_='x',r=.012); 
        for q in(-.115,.02): b.cil((.012,0,q),(.034,0,q),.058,'LampVoor',seg=22,bev=.01); b.draai([(.066,0),(.070,.012),(.060,.014)],'Chroom',c=(.022,0,q),as_=(1,0,0),seg=22)
        b.doos((.024,.0,.145),(.02,.11,.055),'Knipper',r=.01); b.doos((.03,-.082,0),(.012,.014,.36),'Dagrij',r=.005); b.pop()
        b.doos((5.968,.52,s*.72),(.05,.07,.18),'LampVoor',r=.02)
        b.buis([(5.52,2.62,s*(hz-.10)),(5.86,2.66,s*(hz+.10)),(6.02,2.52,s*(hz+.16))],.022,'Zwart',seg=8,rond=.12); b.doos((6.02,2.18,s*(hz+.17)),(.11,.58,.23),'Zwart',r=.05,seg=3); b.vlak([(5.962,1.93,s*(hz+.17)-.095),(5.962,1.93,s*(hz+.17)+.095),(5.962,2.44,s*(hz+.17)+.095),(5.962,2.44,s*(hz+.17)-.095)],'Chroom')
        b.buis([(5.93,1.06,s*.10),(5.93,1.32,s*.42),(5.90,1.60,s*.80)],.011,'Zwart',seg=6); b.buis([(5.925,1.12,s*.52),(5.86,1.95,s*.93)],.012,'Zwart',seg=5)
        b.doos((-6.005,1.32,s*1.13),(.02,.34,.10),'AchterRood',r=.008); b.doos((-6.005,1.06,s*1.13),(.02,.15,.10),'RemLicht',r=.008); b.doos((-6.005,.90,s*1.13),(.02,.12,.10),'Knipper',r=.008); b.doos((-5.99,2.86,s*.9),(.04,.035,.14),'AchterRood',r=.008)
        for x in(-5.2,-3.7,-1.4,.6,2.2,4.3): 
            if not(s>0 and any(a-.1<x<e+.1 for a,e in deur)): b.doos((x,.62,s*(hz+.001)),(.09,.032,.014),'Knipper',r=.005)
    b.doos((5.95,.55,0),(.10,.16,1.2),'LakGrijs',r=.03); b.doos((6.0,.86,0),(.03,.05,.62),'Chroom',r=.012); b.vlak([(6.012,.50,.26),(6.012,.50,-.26),(6.012,.61,-.26),(6.012,.61,.26)],'Kenteken',uv=[(0,1),(1,1),(1,0),(0,0)])
    b.vlak([(-6.012,.76,-.26),(-6.012,.76,.26),(-6.012,.87,.26),(-6.012,.87,-.26)],'Kenteken',uv=[(0,1),(1,1),(1,0),(0,0)])
    b.doos((-5.99,.42,0),(.07,.18,2.2),'LakGrijs',r=.03); b.doos((-6.004,2.62,0),(.02,.24,.75),'ZwartGlas',r=.006)
    for i in range(7): b.doos((-6.006,.735+i*.042,0),(.016,.016,1.72),'Kunststof',r=.004,seg=1)
    fx=lambda y:6.0-(1.4/1.4)*(max(0,y-1.0)**1.6*.085); y2,y3=2.50,2.78; e=.006
    b.vlak([(fx(y2)+e,y2,.88),(fx(y2)+e,y2,-.88),(fx(y3)+e,y3,-.88),(fx(y3)+e,y3,.88)],'Matrix',uv=[(0,1),(1,1),(1,0),(0,0)]); b.vlak([(2.80,2.12,hz+.0035),(3.98,2.12,hz+.0035),(3.98,2.32,hz+.0035),(2.80,2.32,hz+.0035)],'Matrix',uv=[(0,1),(1,1),(1,0),(0,0)]); b.vlak([(-6.018,2.52,-.35),(-6.018,2.52,.35),(-6.018,2.72,.35),(-6.018,2.72,-.35)],'Matrix',uv=[(0,1),(.34,1),(.34,0),(0,0)])
    # dak: airco, accupakket, luiken
    b.doos((-3.4,3.13,0),(3.1,.26,1.75),'LakWit',r=.09,seg=3); b.doos((.9,3.11,0),(2.6,.22,1.6),'LakWit',r=.08,seg=3); b.doos((3.6,3.07,0),(.9,.11,.9),'LakWit',r=.04)
    for i in range(9): b.doos((-4.7+i*.32,3.265,0),(.20,.01,1.2),'Rooster',r=0)
    for a,e in deur: # deurgrepen en middennaad
        m=(a+e)/2; b.doos((m,1.40,hz+.002),(.03,2.0,.012),'Rubber',r=.004); [b.buis([(m+o,1.0,hz-.05),(m+o,1.7,hz-.05)],.014,'Paal',seg=6) for o in(-.10,.10)]
    BN=[]
    for ax,n in zip(AX,('Front','Rear')):
        for s,l in((-1,'Left'),(1,'Right')): BN.append([f'Wheel_{n}_{l}',[ax,r,s*(hz-.17)]]); wiel(b,(ax,r,s*(hz-.17)),r,.28,s,len(BN),dub=n=='Rear')
    A,M=b.uit(); A['B']=np.where(A['B']>0,A['B'],0); schrijf('bus',A,M,[['Romp',[0,0,0]]]+BN)
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]()
