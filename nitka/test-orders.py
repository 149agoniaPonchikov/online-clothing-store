import os,tempfile,json,sqlite3,subprocess,time,uuid,urllib.request,urllib.error
from pathlib import Path
with tempfile.TemporaryDirectory() as d:
 env=dict(os.environ,DATA_DIR=d)
 path=Path(d)/'media'
 path.mkdir()
 name='tg-'+'a'*64+'.jpg'
 (path/name).write_bytes(bytes.fromhex("ffd8ff11"))
 for num in [11,12,11]:
  payload=dict(alias='versol',markup=350,exclude='',photos=['/media/'+name],minWholesale=5,raw=f'Костюм жіночий\n# {num}\nЦіна опт: 750 грн\nЦіна роздріб: 1050 грн\nРозміри: 48-50, 52-54\nКольори: бордо, чорний')
  subprocess.run(['node','server.mjs','feed'],env=env,input=json.dumps(payload).encode(),check=True)
 db=sqlite3.connect(d+'/shop.sqlite')
 assert db.execute('select count(*) from products').fetchone()[0]==4
 p=json.loads(db.execute('select body from products limit 1').fetchone()[0])
 assert p['customColors'] and p['sub']=='Костюми'
 for i in range(1000):
  p.update(id='p'+str(i),sku='m'+str(i))
  db.execute("insert into products values (?,?,?)",(p['id'],p['sku'],json.dumps(p)))
 db.commit()
 db.close()
 host='http://127.0.0.1:3000'
 server=subprocess.Popen(['node','server.mjs'],env=env)
 try:
  time.sleep(.45)
  shop=json.load(urllib.request.urlopen(host+"/api/catalog"))
  assert len(shop['retail'])==1002 and len(shop['wholesale'])==2
  items=[dict(pid=x['id'],color='black',size='48-50',price=850,qty=2) for x in shop['wholesale']]
  for count,status in [(2,400),(3,200)]:
   items[0]['qty']=count
   req=urllib.request.Request(host+'/api/order',headers={"Content-Type":"application/json",'Origin':host,'X-Shop':'1'},data=json.dumps(dict(key=str(uuid.uuid4()),items=items,name='Тест',phone='0000000000',city='Київ',delivery='Тест',comment='',pay='100% передоплата на картку')).encode())
   try: r=urllib.request.urlopen(req)
   except urllib.error.HTTPError as e: r=e
   print(r.code,r.read()[:120])
   assert r.code==status
  assert urllib.request.urlopen(host+"/media/"+name).read()==bytes.fromhex("ffd8ff11")
  print("PASS 1002 retail items, mixed wholesale, duplicates and media")
 finally: server.terminate();server.wait()
