#!/usr/bin/env python3
"""lagen.py [map]: de engine mag niets weten van een spel of een stad, een spel niets van een stad (zie docs/ENGINE.md).
Ook zonder invoer mag de engine niet vragen wélk spel er loopt: een spel geeft zijn wensen op in `regels` (engine/kern/spelregels.js)."""
import re,sys,glob,os
D=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(__file__),'../../game')); fout=0
rang=lambda p:0 if p.startswith('engine/') else 1 if p.startswith('spellen/') else 2
# een land (landen/<code>/) mag de engine gebruiken en zijn eigen map, niets anders
for f in sorted(glob.glob(D+'/engine/**/*.js',recursive=True)+glob.glob(D+'/spellen/**/*.js',recursive=True)):
    h=os.path.relpath(f,D)
    for x in re.findall(r"(?:from|import)\s*\(?\s*['\"](\.[^'\"]+)['\"]",open(f).read()):
        g=os.path.relpath(os.path.normpath(os.path.join(os.path.dirname(f),x)),D)
        if rang(g)>rang(h): print(h,'gebruikt',g); fout=1
for f in sorted(glob.glob(D+'/landen/**/*.js',recursive=True)):
    h=os.path.relpath(f,D); eigen='/'.join(h.split('/')[:2])+'/'
    for x in re.findall(r"(?:from|import)\s*\(?\s*['\"](\.[^'\"]+)['\"]",open(f).read()):
        g=os.path.relpath(os.path.normpath(os.path.join(os.path.dirname(f),x)),D)
        if not g.startswith((eigen,'engine/')): print(h,'gebruikt',g); fout=1
SPEL=re.compile(r"\bgameMode\b|\bGAME_MODES\b|dataset\.mode\b|data-mode\b|/spellen/")
for f in sorted(glob.glob(D+'/engine/**/*.js',recursive=True)):
    for n,r in enumerate(re.sub(r'/\*.*?\*/|(?<!:)//[^\n]*',lambda m:'\n'*m[0].count('\n'),open(f).read(),flags=re.S).split('\n'),1): # commentaar telt niet mee
        for m in SPEL.finditer(r): print(f'{os.path.relpath(f,D)}:{n} vraagt naar een spel: {m[0]}'); fout=1
print('lagen niet in orde' if fout else 'lagen kloppen'); sys.exit(fout)
