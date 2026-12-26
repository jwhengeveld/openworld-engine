#!/bin/bash
# hele keten voor de werkkopie wereld, met tijd en geheugen
S=/tmp/claude-0/s/401722831756/scratchpad; export NG_DATA=/home/user/ng/d3; cd /home/user/ng/wereld/tools
for n in ${@:-terrain buildings knip ground objects hemel tegels}; do
 nice -n 10 python3 - "$n" "$S/log/n_$n.txt" <<'P' || { echo "FOUT in $n"; tail -4 $S/log/n_$n.txt; exit 1; }
import subprocess,sys,resource,time
t=time.time(); f=open(sys.argv[2],'w'); r=subprocess.run(['python3',sys.argv[1]+'.py'],stdout=f,stderr=subprocess.STDOUT).returncode
print(sys.argv[1],'klaar' if r==0 else 'fout %d'%r,'%.0f s'%(time.time()-t),'%.1f GB'%(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss/1048576),flush=True); sys.exit(r!=0)
P
done; echo EINDE
