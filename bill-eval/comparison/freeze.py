from pathlib import Path
import hashlib, json, zipfile
from decimal import Decimal as D
root=Path(__file__).resolve().parent
gold=json.loads((root/'gold.json').read_text('utf8'),parse_float=D)
assert len(gold)==10
for c in gold:
    due=sum(r[3] for r in c['rows'])-c.get('discount',0)
    assert c['total']-due==c['delta']
    if 'percent' in c: assert (due+c['discount'])*c['percent']==100*c['discount']
    for i,(_,q,p,v) in enumerate(c['rows']):
        if q is not None and p is not None: assert v-q*p==c.get('lineDifferences',[0]*len(c['rows']))[i]
files=[root/'blind'/f'{i:02}.png' for i in range(1,11)]+[root/'blind'/f for f in ('PROMPT.txt','NOTICE.txt')]
digest={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files+[root/'gold.json']}
lock=root/'hashes.json'
if lock.exists(): assert json.loads(lock.read_text())==digest
else: lock.write_text(json.dumps(digest,indent=2)+'\n')
with zipfile.ZipFile(root/'ChatGPT-blind.zip','w') as z:
    for p in files:z.write(p,p.name)
print('10 gold checks and blind pack complete')
