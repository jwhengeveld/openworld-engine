#!/usr/bin/env python3
"""Nagelopen plekken van supermarkten, na shops.py, knip.py en logos.py: python3 tools/winkels_bij.py
De automatische plaatsing kiest soms de verkeerde muur of een oud adres. Hier staat per zaak de goede gevel (OpenStreetMap, december 2026).
Een nieuwe gevel is niet uit de stad geknipt: de pui staat er een handbreed voor (d = 0) en binnen kom je in de losse winkelkamer.
Op de oude plek is de gevel al open; daar komt de zaak die er wel zit, of een dichte muur (stijl 'dicht', met de steenkleur in srt). Mag vaker draaien."""
import json,gzip,io,math,os
from stad import OUT as STADSMAP
from PIL import Image,ImageDraw,ImageFont
HIER=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HIER,'..','game')
W=json.load(open(f'{STADSMAP}/winkels.json')); P={r[0]:r for r in W['puien']}
# nr: merk, naam, soort voor wat er op de oude, open plek komt
RUIL={1040:('-','Grapes And Bottles','super'),1109:('-','Bloemenshop Nederland','bloemen'),1219:('jumbo','',''),1001:('-','Twenty-5','kleding'),1059:('plus','',''),1061:('aldi','','')}
DICHT={1020:'8d8f90',1029:'b39a6c',1148:'8c8f92'}   # nr: kleur van de muur
# nr, merk, naam, soort, gevel van (x,z) naar (x,z), plek van het midden langs die gevel in meters, breedte, hoogte, grond
NIEUW=[(1300,'plus','','',(264.67,-1123.71),(261.98,-1102.91),7.2,12.8,4.0,1.6),
 (1301,'lidl','','',(-591.59,-1552.41),(-575.17,-1588.47),11.5,14.,4.0,.9),
 (1302,'ah','','',(481.24,1054.90),(443.,1057.84),10.,13.,5.,.6),
 (1303,'ah','','',(32.61,2462.66),(9.69,2470.34),8.,13.,4.6,1.4),
 (1304,'aldi','','',(599.,-1986.31),(648.82,-1968.29),13.,13.,4.3,1.1),
 (1305,'-','Nettorama','super',(282.38,-496.82),(269.08,-457.69),17.,14.,6.,1.1),
 (1306,'-','Palmyra Supermarkt','super',(-257.17,13.22),(-240.62,13.45),5.,8.,4.6,.9)]
KANT={1300:(-1,0),1301:(1,.4),1302:(0,1),1303:(-.3,-1),1304:(.3,-1),1305:(-1,-.3),1306:(0,-1)}   # welke kant buiten is
EIGEN={'Palmyra Supermarkt':['super','-','1f4a34','f3ecd9','c9a24a','ece8e0','tg','w','h'],'Bloemenshop Nederland':['bloemen','-','23404a','f2ede1','c98d3c','ece8e0','tl','w','h'],'Twenty-5':['kleding','-','16181b','f3efe6','8a7a62','ece8e0','hl','w','h']}
for nr,(m,n,s) in RUIL.items(): P[nr][1],P[nr][13],P[nr][14]=m,n,s
for nr,k in DICHT.items(): P[nr][1],P[nr][2],P[nr][13],P[nr][14]='-','dicht','',k
for nr,m,n,s,a,b,op,w,top,y in NIEUW:
    L=math.dist(a,b); u=((b[0]-a[0])/L,(b[1]-a[1])/L); N=(-u[1],u[0]); q=KANT[nr]
    if N[0]*q[0]+N[1]*q[1]<0: N=(-N[0],-N[1])
    assert op-w/2>=.1 and op+w/2<=L-.1,(nr,op,w,L); c=[a[i]+u[i]*op+N[i]*.10 for i in(0,1)]; t=(N[1],-N[0]); f=lambda v:round(v,2)
    P[nr]=[nr,m,'wijk',f(c[0]+t[0]*w/2),f(c[1]+t[1]*w/2),f(c[0]-t[0]*w/2),f(c[1]-t[1]*w/2),round(N[0],4),round(N[1],4),0,0,0,0,n,s,top,y]
for n,e in EIGEN.items(): W['eigen']['e:'+n]=[n,*e]
W['puien']=[P[r[0]] for r in W['puien'] if r[0]<1300]+[P[q[0]] for q in NIEUW]
json.dump(W,open(f'{STADSMAP}/winkels.json','w'),ensure_ascii=False,separators=(',',':'))
# --- naamborden die nog niet op het vel staan, in de strook onderaan
q=json.loads(gzip.decompress(open(f'{OUT}/data/logos.bin','rb').read())); LG=q['logos']; mis=[n for n in EIGEN if 'e:'+n not in LG]
if mis:
    from fontTools.ttLib import TTFont; from fontTools.varLib.instancer import instantiateVariableFont; from fontTools.pens.recordingPen import DecomposingRecordingPen
    F=TTFont(f'{OUT}/vendor/overpass.woff2'); F=instantiateVariableFont(F,{'wght':800}) if 'fvar' in F else F; F.flavor=None; bf=io.BytesIO(); F.save(bf); GS,CM,UPM=F.getGlyphSet(),F.getBestCmap(),F['head'].unitsPerEm
    AT=Image.open(f'{OUT}/tex/logos.webp').convert('RGBA'); x,y,PX=4,max(v['r'][1]+v['r'][3] for v in LG.values())+5,50; k=PX/UPM
    def ringen(s):
        """omtrek van de letters, in beeldpunten met y omlaag"""
        R,dx=[],0.
        for ch in s:
            g=CM[ord(ch)]; pen=DecomposingRecordingPen(GS); GS[g].draw(pen); r=[]; mix=lambda *p:lambda t:[sum(math.comb(len(p)-1,i)*(1-t)**(len(p)-1-i)*t**i*v[j] for i,v in enumerate(p)) for j in(0,1)]
            for op,a in pen.value:
                if op=='moveTo': r=[a[0]]
                elif op=='lineTo': r.append(a[0])
                elif op=='curveTo': c=mix(r[-1],*a); r+=[c(t/5) for t in range(1,6)]
                elif op=='qCurveTo':
                    a=list(a); v=r[-1]
                    for i in range(len(a)-1): e=a[-1] if i==len(a)-2 else ((a[i][0]+a[i+1][0])/2,(a[i][1]+a[i+1][1])/2); c=mix(v,a[i],e); r+=[c(t/4) for t in range(1,5)]; v=e
                else: R.append([((px+dx)*k,-py*k) for px,py in r]); r=[]
            dx+=F['hmtx'][g][0]
        return R
    binnen=lambda p,r:sum((r[i][1]>p[1])!=(r[i-1][1]>p[1]) and p[0]<(r[i-1][0]-r[i][0])*(p[1]-r[i][1])/(r[i-1][1]-r[i][1])+r[i][0] for i in range(len(r)))%2
    for n in mis:
        R=ringen(n); x0,y0=min(p[0] for r in R for p in r),min(p[1] for r in R for p in r); R=[[(p[0]-x0+1,p[1]-y0+1) for p in r] for r in R]; w,h=(math.ceil(max(p[i] for r in R for p in r))+1 for i in(0,1)); assert y+h+2<=AT.size[1] and x+w<AT.size[0],'vel vol'
        kl=tuple(int(EIGEN[n][3][i:i+2],16) for i in(0,2,4)); M=Image.new('L',(w*4,h*4)); d=ImageDraw.Draw(M); diep=[sum(binnen(r[0],o) for o in R if o is not r) for r in R]
        for r,e in sorted(zip(R,diep),key=lambda q:q[1]): d.polygon([(a*4,b*4) for a,b in r],fill=0 if e%2 else 255)
        T=Image.new('RGBA',(w+4,h+4),(*kl,0)); T.paste(Image.merge('RGBA',[Image.new('L',(w,h),c) for c in kl]+[M.resize((w,h),Image.LANCZOS)]),(2,2)); AT.paste(T,(x-2,y-2)); vl=lambda r:[round(v*8) for p in r for v in p]
        LG['e:'+n]=dict(r=[x,y,w,h],k=EIGEN[n][3],p=[[vl(r)]+[vl(o) for o,e2 in zip(R,diep) if e2==e+1 and binnen(o[0],r)] for r,e in zip(R,diep) if e%2==0]); x+=w+8
    AT.save(f'{OUT}/tex/logos.webp',quality=93,method=6,alpha_quality=97,exact=True); open(f'{OUT}/data/logos.bin','wb').write(gzip.compress(json.dumps(q,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0)); print('naamborden erbij',mis,os.path.getsize(f'{OUT}/tex/logos.webp'))
print('zaken',len(W['puien']))
