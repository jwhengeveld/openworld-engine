import sys
from PIL import Image
S='/tmp/claude-0/s/401722831756/scratchpad/shots/'
uit,*ns=sys.argv[1:]; W,H=960,540; kol=2
o=Image.new('RGB',(kol*(W+6),((len(ns)+kol-1)//kol)*(H+6)))
for k,n in enumerate(ns):
    try: a=Image.open(S+n+'.png').convert('RGB').resize((W,H))
    except Exception as e: print(n,e); continue
    o.paste(a,((k%kol)*(W+6),(k//kol)*(H+6)))
o.save(S+uit+'.png')
