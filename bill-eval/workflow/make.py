"""One-time controlled typeset fixtures. Windows fonts, Pillow. Never overwrite the frozen inputs."""
from pathlib import Path
import random,json,hashlib
from PIL import Image,ImageDraw,ImageFont
from decimal import Decimal as D
root=Path(__file__).parent
out=root/'inputs'
out.mkdir(exist_ok=False)
rng=random.Random(89219)
rows=[]
for i in range(15):
    if i in (5,9,13):
        original={5:1,9:3,13:6}[i]
        rows.append(rows[original])
        im=Image.open(out/f'{original+1:02}.png')
        if i==9:im=im.rotate(2,fillcolor='white')
    else:
        supplier=rng.choice(['Surya Foods','Padma Stores','Lotus Supply'])
        number='K'+str(rng.sample(sorted(set(range(210,980))-{int(r['invoice'][1:]) for r in rows}),1)[0])
        date='2026-12-'+('28' if i<10 else '29')
        lines=[]
        for item,unit in [("Rice",rng.choice(['kg','pkt'])),rng.choice([("Oil","L"),("Tea","g"),("Dal","kg"),("Salt","pkt")])]:
            q,p=(rng.choice([150,250,500]),0.6) if unit=='g' else (rng.randint(1,7),rng.randint(24,134))
            lines.append([item,q,unit,p,int(D(str(p))*q)])
        disc=rng.choice([0,5,10])
        total=sum(l[-1] for l in lines)-disc
        paid=total if i in [0,3,7,12,14] else total//3 if i in [1,4,11] else 0
        old=i in [2,6,10]
        rows.append(dict(supplier=supplier,invoice=number,date=date,rows=lines,discount=disc,total=total,paid=paid))
        im=Image.new('RGB',(920,1100),rng.choice(['#fff9ed','#f5f7ff','#fafaf6']))
        dr=ImageDraw.Draw(im)
        def write(x,y,s,size=42):
            dr.text((x,y),str(s),font=ImageFont.truetype('C:/Windows/Fonts/'+('segoepr.ttf' if old else 'segoeui.ttf'),size),fill='#19294d')
        write(55,36,supplier,58)
        write(55,152,'Invoice No: '+number,37)
        write(565,152,'/'.join(date.split('-')[::-1]),37)
        dr.line((40,245,875,245),fill='#647780',width=3)
        off=rng.randrange(0,55)
        for j,line in enumerate([['Product','Qty','','Rate','Amount']]+lines):
            y=264+j*105+off
            for x,v in zip([56,270,357,557,698],line):write(x,y,v,39)
            if j==1 and old:
                write(444,y,line[3]+8,36)
                dr.line((441,y+39,539,y+8),fill='#921f24',width=6)
        dr.line((40,652,875,652),fill='#647780',width=3)
        if disc:write(375,674,'Discount');write(700,674,disc)
        write(375,763,'Total');write(700,763,total)
        write(60,903,('Paid' if paid==total else 'Credit' if paid==0 else 'Part paid: '+str(paid)))
        write(310,1030,'SYNTHETIC  /  TEST ONLY',24)
    im.save(out/f'{i+1:02}.png')
(root/'expected.json').write_text(json.dumps(rows,indent=2)+'\n')
(root/'freeze.json').write_text(json.dumps({p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [*sorted(out.glob('*.png')),root/'expected.json']},indent=2)+'\n')
