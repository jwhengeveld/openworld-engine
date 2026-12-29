#!/usr/bin/env python3
"""imports.py [map]: kijkt of elke naam die een speelbestand invoert ook echt uitgevoerd wordt door het andere bestand"""
import re,sys,glob,os
D=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(__file__),'../../game'); X={}
def uit(f):
    if f in X: return X[f]
    s=re.sub(r'/\*.*?\*/','',open(f).read(),flags=re.S); n=set(); X[f]=n # zonder commentaar: dat mag tussen de namen staan
    for m in re.finditer(r'export\s+(?:async\s+)?(?:function\*?|class)\s+([\w$]+)',s): n.add(m[1])
    for m in re.finditer(r'export\s*\{([^}]*)\}',s):
        for q in m[1].split(','):
            q=q.strip()
            if q: n.add(q.split(' as ')[-1].strip())
    for m in re.finditer(r'export\s+(?:const|let|var)\s',s): # ook "export const a = …, b = …": elke naam voor een = of komma op het hoogste niveau
        i=m.end(); d=0; naam=True; j=i
        while j<len(s):
            c=s[j]
            if naam:
                k=re.compile(r'\s*([\w$]+)').match(s,j)
                if k: n.add(k[1]); j=k.end(); naam=False; continue
                if s[j]=='{':
                    e=s.index('}',j); [n.add(q.split(':')[-1].split('=')[0].strip()) for q in s[j+1:e].split(',')]; j=e+1; naam=False; continue
                break
            if c in '([{': d+=1
            elif c in ')]}': d-=1
            elif c in '\'"`':
                k=j+1
                while k<len(s) and s[k]!=c: k+=2 if s[k]=='\\' else 1
                j=k
            elif d==0 and c==',': naam=True
            elif d==0 and c==';' or d<0: break
            j+=1
    for m in re.finditer(r"export\s*\*\s*from\s*'(\.[^']+)'",s): n|=uit(os.path.join(os.path.dirname(f),m[1]))
    return n
fout=0
for f in sorted([f for m in ('engine','spellen','steden') for f in glob.glob(D+'/'+m+'/**/*.js',recursive=True)]+glob.glob(D+'/*.js')):
    for m in re.finditer(r"import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'",open(f).read()):
        g=os.path.normpath(os.path.join(os.path.dirname(f),m[2])); 
        if not os.path.exists(g): print(os.path.basename(f),'mist bestand',m[2]); fout=1; continue
        for q in m[1].split(','):
            a=q.split(' as ')[0].strip()
            if a and a not in uit(g): print(os.path.basename(f),':',a,'staat niet in',m[2]); fout=1
print('invoer klopt' if not fout else 'FOUT'); sys.exit(fout)
