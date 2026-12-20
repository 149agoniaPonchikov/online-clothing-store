from types import SimpleNamespace as Obj
import os, tempfile, datetime, asyncio,sqlite3,json
with tempfile.TemporaryDirectory() as tmp:
 os.environ.update(TG_DIR=tmp,DATA_DIR=tmp)
 import reader
 def post(i,text='',photo=False,video=False):
    return Obj(id=i,raw_text=text,photo=Obj(sizes=[Obj(size=20,w=400)]) if photo else None,video=video,action=False,document=False,web_preview=False,grouped_id=None,date=datetime.datetime.fromtimestamp(i*60))
 class Client:
    async def iter_messages(self,entity,**kwargs):
        for m in reversed(entity): yield m
    async def get_messages(self,entity,**kwargs): return entity
    async def download_media(self,*a,**k): return b'\xff\xd8\xff'
 examples=[
 ('nicel',"""Kablookfashion
Акція до новорічних свят 😍найулюбленіші кофтинки з альпаки
за ціною 380 грн 💥 даруємо класну знижку
Вже в наявності у дуже великій кількості
Модель 084
Тканина: альпака
Розміри: 42-44,46-48,50-52
Колір : молоко , беж , графіт , шоколад , марсал , блакитний ,
рожевий
Тканина тягнеться в міру""",730,7),
 ('versol',"""™VOJELAVI- KOZAKOVA розвантажувальна 6310
Сукня- еко шкіра трапеція.
# 1057  (ал-коз)
● Ціна опт: 750 грн.
● Ціна роздріб : 1050 грн.
● Розміри -  48-50,  52-54,  56-58
● Тканина: Еко шкіра
За 52-54 розміром.
■ Кольори виробу:
ЧОРНИЙ.
Марсала.
Бутилочний.
Мокко.
Мята.
Електрик.""",1400,6),
 ('gibral',"""SEVEN 7 км блакитна 795 -синя 1523
Увага ‼ НОВИНКА‼
🆕🆕Новинка🆕
Чоловічий теплий костюм з щільного флісу полар 💥
Мод: 980.
Розмір: 42-44, 46-48, 50-52, 54-56.
Тканина: фліс полар
Кольори: темно-синій, графіт, чорний та коричневий.
Ціна- 920грн.
Заміри на модель 980 чоловічий костюм!!!
Кофта: 42-44,46-48,50-52,54-56.""",1270,4)]
 for alias,text,price,count in examples:
    feed=[post(1,'48-50, 52-54, 56-58' if alias=='versol' else '',True),post(2,text,video=True),post(4,text)]
    assert len(reader.collect(feed))==1
    asyncio.run(reader.sync(Client(),feed,dict(alias=alias,markup=350,exclude='')))
    with sqlite3.connect(tmp+'/shop.sqlite') as db:
        p=json.loads(db.execute("select body from products where json_extract(body,'$.mode')='retail' order by rowid desc limit 1").fetchone()[0])
        print(p['sku'],p['name'],p['colors'],p['sizes'],flush=True)
        assert p['retail']==price and len(p['colors'])==count and p['active'] and p['onRequest'] and len(p['photos'])==1
        row=db.execute("select body from products where sku=?",('OPT-'+p['sku'],)).fetchone()
        if alias=='versol':
            w=json.loads(row[0])
            assert w['opt']==850 and w['photos']==p['photos'] and w['minOpt']==5
        else: assert row is None
        assert p['cat']==('men' if alias=='gibral' else 'women')
 db.close()
 import subprocess,time
 def status():
    with sqlite3.connect(tmp+'/shop.sqlite') as d:
        return [json.loads(r[0]) for r in d.execute("SELECT body FROM products WHERE sku LIKE '%-VERSOL'")]
 def notice(raw,t):
    item=dict(alias='versol',markup=350,raw=raw,photos=status()[0]['photos'],exclude='',stamp=t)
    subprocess.run(['node','server.mjs','feed'],input=json.dumps(item).encode(),check=True)
 assert reader.collect([post(10,'#1057 немає в наявності')])[0]['stop']
 notice('#1057 немає в наявності',500)
 assert all(not p['active'] for p in status())
 notice(examples[1][1],400)
 assert all(not p['active'] for p in status())
 notice(examples[1][1].replace('1050','1150'),600)
 assert all(p['active'] and p['retail']==1500 for p in status())
 notice(examples[1][1],700)
 assert all(p['retail']==1500 for p in status())
 notice('#1057 немає в наявності чорного кольору',800)
 assert all(p['active'] for p in status())
 with sqlite3.connect(tmp+'/shop.sqlite') as d:
    d.execute("UPDATE lifecycle SET since=? WHERE sku='1057-VERSOL'",(int((time.time()-61*86400)*1000),))
    d.execute("INSERT INTO orders(id,stamp,body,status) values(1,?,?,?)",(datetime.datetime.now(datetime.timezone.utc).isoformat(),json.dumps(dict(items=[dict(sku='OPT-1057-VERSOL')])), 'Новий'))
 subprocess.run(['node','server.mjs','expire'],check=True)
 assert all(p['active'] for p in status())
 with sqlite3.connect(tmp+'/shop.sqlite') as d:
    d.execute("UPDATE orders SET status='Скасовано'")
 subprocess.run(['node','server.mjs','expire'],check=True)
 assert all(not p['active'] for p in status())
 print('PASS availability, price preservation, reappearance, stale posts and 60 days')
 import contextlib, io
 class Bulk(Client):
    calls=0
    async def download_media(self,m,*a,**k):
        self.calls+=1
        if self.calls==501: raise ConnectionError('simulated interruption')
        return b'\xff\xd8\xff'+str(m.id).encode()
 batch=[post(i,photo=True) for i in range(1,2006)]
 bulk=Bulk()
 rule=dict(alias='nicel',markup=350,exclude='',historyPhotos=2000)
 reader.STATE.joinpath('nicel.cursor').unlink()
 with contextlib.redirect_stdout(io.StringIO()):
    try: asyncio.run(reader.sync(bulk,batch,rule))
    except ConnectionError: pass
    else: raise AssertionError('Missing interruption')
    assert not reader.STATE.joinpath('nicel.cursor').exists()
    asyncio.run(reader.sync(bulk,batch,rule))
    assert bulk.calls==2001
    assert len(list(reader.STATE.joinpath('index-nicel').iterdir()))==2001
    assert len(list(reader.STATE.joinpath('media').glob('*.jpg')))==2001
 print('PASS interrupted 2000-photo import, file reuse and cursor')
