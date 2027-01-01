"""Welke stad de scripts maken: STAD=<id> python3 tools/...  Leest game/steden/<id>/stad.json (plus eventuele inhoud/*.json), hetzelfde als het spel."""
import os,json,math
def lees_stad(map_pad):
    j=json.load(open(os.path.join(map_pad,'stad.json'),encoding='utf-8'))
    for rel in (j.get('inhoud') or []):
        if not isinstance(rel,str) or not rel.startswith('inhoud/') or '..' in rel: continue
        p=os.path.join(map_pad,rel)
        if not os.path.exists(p): continue
        d=json.load(open(p,encoding='utf-8'))
        for k,v in d.items():
            if k=='$schema': continue
            if k=='gaten' and isinstance(v,dict):
                j['gaten']={**(j.get('gaten') or {}),**v}
            else:
                j[k]=v
    return j
HIER=os.path.dirname(os.path.abspath(__file__)); STAD=os.environ.get('STAD','nieuwegein'); MAP=os.path.join(HIER,'..','game','steden',STAD)
J=lees_stad(MAP); OUT=os.path.join(MAP,'data')   # de kaartbestanden van deze stad
DATA=os.environ.get('NG_DATA') or os.path.join(HIER,'..','work','data' if STAD=='nieuwegein' else 'data-'+STAD)   # brongegevens en tussenbestanden: elke stad een eigen map, buiten de repository
GEDEELD=os.path.join(HIER,'..','game','data')   # modellen en mensen, voor alle steden
CX,CY=map(float,J['rd']); V=J['venster']; CH=J['tegel']   # oorsprong in Rijksdriehoek, venster in spelmaten (z = zuid), tegelmaat
X0,X1,Y0,Y1=V['x'],V['x']+V['w'],-(V['z']+V['h']),-V['z']   # venster: oost en noord in meters
assert all(v%CH==0 for v in(X0,X1,Y0,Y1)),'het venster moet op hele tegels liggen'
def graden(x,y):
    """Rijksdriehoek -> (lengte, breedte), goed op ongeveer een meter"""
    a,b=(x-155000)*1e-5,(y-463000)*1e-5
    return (5.38720621+(5260.52916*a+105.94684*a*b+2.45656*a*b*b-.81885*a**3+.05594*a*b**3-.05607*a**3*b+.01199*b-.00256*a**3*b*b)/3600,
            52.15517440+(3235.65389*b-32.58297*a*a-.2475*b*b-.84978*a*a*b-.0655*b**3-.01709*a*a*b*b-.00738*a+.0053*a**4)/3600)
_H=[graden(CX+x,CY+y) for x in(X0,X1) for y in(Y0,Y1)]; _R=.001; WSEN=(min(h[0] for h in _H)-_R,min(h[1] for h in _H)-_R,max(h[0] for h in _H)+_R,max(h[1] for h in _H)+_R)   # venster in graden, met een rand van zo'n honderd meter
