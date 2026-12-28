#!/usr/bin/env python3
"""lagen.py [map]: de engine mag niets weten van een spel of een stad, een spel niets van een stad (zie docs/ENGINE.md)"""
import re,sys,glob,os
D=os.path.abspath(sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(__file__),'../../game')); fout=0
rang=lambda p:0 if p.startswith('engine/') else 1 if p.startswith('spellen/') else 2
for f in sorted(glob.glob(D+'/engine/**/*.js',recursive=True)+glob.glob(D+'/spellen/**/*.js',recursive=True)):
    h=os.path.relpath(f,D)
    for x in re.findall(r"(?:from|import)\s*\(?\s*['\"](\.[^'\"]+)['\"]",open(f).read()):
        g=os.path.relpath(os.path.normpath(os.path.join(os.path.dirname(f),x)),D)
        if rang(g)>rang(h): print(h,'gebruikt',g); fout=1
print('lagen niet in orde' if fout else 'lagen kloppen'); sys.exit(fout)
