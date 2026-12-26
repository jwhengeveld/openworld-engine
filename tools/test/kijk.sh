#!/bin/bash
# kijk.sh <naam van de werkkopie> "<query>" <WxH> naam=js ...   beelden in $S/shots/<naam>.png ; js mag v() b() f() k() gebruiken
# NF=beelden per stap (3), SEC=speelseconden per stap (.4), VERS=1 = verse pagina, MOB=1 = telefoon, STAP=bestand.json = kant-en-klare stappen [[naam,js,sec,beelden],..], C=tekens per regel
S=/tmp/claude-0/s/401722831756/scratchpad; n=$1; q=$2; m=$3; shift 3
python3 - "$n" "$q" "$m" "$@" <<'P'
import sys,os,json,urllib.request
n,q,m,*a=sys.argv[1:]; nf=int(os.environ.get('NF','3')); sec=float(os.environ.get('SEC','.4')); st=[]
if os.environ.get('STAP'): st=json.load(open(os.environ['STAP']))
for x in a:
    k,_,j=x.partition('='); st.append([k,j,sec,nf])
d=json.dumps(dict(naam=n,q=q,maat=m,stappen=st,vers=bool(os.environ.get('VERS')),mobiel=bool(os.environ.get('MOB')),kaal0=bool(os.environ.get('KAAL0')))).encode()
r=urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request('http://localhost:8200/doe',d),timeout=3000).read().decode()
c=int(os.environ.get('C','500'))
for l in r.split('\n'): print(l[:c if not l.startswith(('error','PAGEERR','FOUT','NGERR')) else 3000])
P
