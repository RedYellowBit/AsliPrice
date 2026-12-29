"""Independent arithmetic and register verification for the controlled trial."""
import json, hashlib, zipfile, sys
from decimal import Decimal as D
from pathlib import Path
from collections import Counter
from datetime import datetime
root = Path(__file__).parent

def read(path):
    return json.loads((root/path).read_text(encoding='utf8'), parse_float=D)

for name, digest in read('freeze.json').items():
    path = root/name if name == 'expected.json' else root/'inputs'/name
    data = path.read_bytes()
    if name == 'expected.json':
        data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
    assert hashlib.sha256(data).hexdigest() == digest

gold = read('expected.json')
manual = read('manual.json')
transcript = []
unique = {}
shops = ['Padma Stores','Surya Foods','Lotus Supply']
for day, start, end in [('1',1,10),('2',11,15)]:
    path = root/f'day{day}.zip'
    names = [f'{i:02}.png' for i in range(start,end+1)]
    if '--pack' in sys.argv:
        with zipfile.ZipFile(path,'w') as z:
            for name in names:
                z.write(root/'inputs'/name, name)
    with zipfile.ZipFile(path) as z:
        assert z.namelist() == names
        for name in names:
            assert z.read(name) == (root/'inputs'/name).read_bytes()
    for r in gold[start-1:end]:
        for item,q,u,rate,amt in r['rows']:
            assert q*rate == amt
        assert sum(row[4] for row in r['rows'])-r['discount'] == r['total']
        assert 0 <= r['paid'] <= r['total']
        assert unique.setdefault((r['supplier'],r['invoice']),r) == r
    date,*lines = manual['mb'+day].splitlines()
    for line in lines:
        a = line.split(',')
        rows = [[a[i],D(a[i+1]),a[i+2],D(a[i+3]),D(a[i+4])] for i in (2,7)]
        transcript.append(dict(supplier=a[0], invoice=a[1], date=date, rows=rows,
                               discount=D(a[12]),total=D(a[13]),paid=D(a[14])))
    ledger = read(f'live/day{day}.json')
    saved = []
    for r in ledger['saved']:
        rows = [[row[k] for k in ('label','qty','unit','rate','amount')] for row in r['rows']]
        saved.append(dict(supplier=r['supplier'],invoice=r['invoice'],date=r['date'],rows=rows,
                          discount=D(r['discount'])/100, total=D(r['paise'])/100,
                          paid=D(r['paise'] if r['paid'] else r['partPaise'])/100))
    for records in (transcript,saved):
        assert len(records)==len(unique)
        assert sorted(records,key=lambda r:r['invoice']) == sorted(unique.values(),key=lambda r:r['invoice'])
    dues=[sum(r['total']-r['paid'] for r in unique.values() if r['supplier']==shop) for shop in shops]
    total=sum(r['total'] for r in unique.values())
    assert manual['balances'+day] == dues+[total]
    assert sorted(ledger['dues']) == sorted(f'{shop} · ₹{v:,}' for shop,v in zip(shops,dues))
    for unit in ('kg','pkt'):
        qty=sum(q for r in unique.values() for label,q,u,*_ in r['rows'] if label=='Rice' and u==unit)
        assert any(s.startswith(f'Rice\n{qty} {unit}\n') for s in ledger['history'])
        assert f'{qty}{unit}' in manual['hist'+day].replace(' ','')
    def stamp(k):
        return datetime.strptime(manual[k+day],'%Y-%m-%d %H:%M:%S UTC')
    responses=[read(f'live/{i}.json') for i in range(start,end+1)]
    assert all(r['status']==200 for r in responses)
    print(day,len(unique),total,dues,sum(dues),Counter(ledger['actions']))
    print('Manual seconds',stamp('h')-stamp('m'),'input fields',1+sum(len(x.split(',')) for x in lines))
    print('App ms',ledger['posting']+ledger['lookup'],'request ms',sum(r['ms'] for r in responses),
          Counter(tuple(e) for r in responses for e in r['events']))
