"""Durable two-recipient Telegram alerts. No customer contact details are sent."""
from pathlib import Path
import os,json,time,sqlite3,secrets,shutil,sys,urllib.request,getpass
os.umask(0o077)
DATA=Path(os.environ.get('DATA_DIR','data'))
STATE=Path(os.environ.get('TG_DIR','private'))
CONFIG=STATE/'alerts.json'
def call(token,method,**body):
    request=urllib.request.Request('https://api.telegram.org/bot'+token+'/'+method,data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(request,timeout=30) as r: result=json.load(r)
    if not result.get('ok'): raise RuntimeError('Telegram API error')
    return result['result']

def setup():
    STATE.mkdir(exist_ok=True,parents=True)
    token=getpass.getpass('Bot token: ').strip()
    user=call(token,'getMe')['username']
    count=int(input('Recipients (1 or 2): '))
    if count not in (1,2): raise ValueError('Expected 1 or 2')
    chats=[]; offset=0
    for i in range(count):
        key=secrets.token_urlsafe(16)
        print('Recipient',i+1,'open this one-time link and press Start:',f'https://t.me/{user}?start={key}',flush=True)
        deadline=time.time()+300
        while time.time()<deadline:
            for u in call(token,'getUpdates',offset=offset,timeout=12,allowed_updates=['message']):
                offset=u['update_id']+1
                m=u.get('message',{}); chat=m.get('chat',{})
                if chat.get('type')!='private' or m.get('text')!='/start '+key or chat['id'] in chats: continue
                print('Check recipient:',repr(chat.get('first_name')),repr(chat.get('username')),chat['id'])
                if input('Allow this chat? [yes/no] ').strip()=='yes':
                    chats.append(chat['id']);break
            if len(chats)>i: break
        else: raise TimeoutError('Start link expired')
    tmp=CONFIG.with_suffix('.tmp')
    tmp.write_text(json.dumps(dict(token=token,chats=chats)))
    tmp.replace(CONFIG)
    print('Configured',len(chats),'recipients')

def connect():
    db=sqlite3.connect(DATA/'shop.sqlite',timeout=10)
    db.executescript('''
      CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT,stamp INTEGER,message TEXT);
      CREATE TABLE IF NOT EXISTS alert_state(k TEXT PRIMARY KEY,v INTEGER);
      CREATE TABLE IF NOT EXISTS delivered(event INTEGER,chat INTEGER,PRIMARY KEY(event,chat));
    ''')
    return db

def warn(key,message,cooldown=1800):
    try:
        db=connect()
        with db: enqueue(db,key,message,cooldown)
        db.close()
    except Exception as e: print('Alert enqueue failed',type(e).__name__,flush=True)

def enqueue(db,key,message,cooldown):
    now=int(time.time())
    row=db.execute('SELECT v FROM alert_state WHERE k=?',(key,)).fetchone()
    if row and now-row[0]<cooldown:return
    db.execute('INSERT OR REPLACE INTO alert_state VALUES(?,?)',(key,now))
    db.execute('INSERT INTO notifications(stamp,message) VALUES(?,?)',(now*1000,'7km style · '+message))

def disk(db,usage):
    free=usage.free/1024**3
    level=2 if free<3 else 1 if free<10 or usage.free/usage.total<0.15 else 0
    with db:
        if level:
            enqueue(db,'disk'+str(level),('Критично мало місця' if level==2 else 'Залишилось мало місця')+f' · {free:.1f} ГіБ вільно',21600)
        elif db.execute("SELECT 1 FROM alert_state WHERE k IN ('disk1','disk2')").fetchone():
            db.execute("DELETE FROM alert_state WHERE k IN ('disk1','disk2')")
            enqueue(db,'recovery',f'Вільне місце відновлено · {free:.1f} ГіБ',0)

def deliver(db,cfg,send=call):
    for chat in cfg['chats']:
        rows=db.execute('SELECT id,message FROM notifications WHERE NOT EXISTS (SELECT 1 FROM delivered WHERE event=id AND chat=?) ORDER BY id LIMIT 5',(chat,)).fetchall()
        for event,text in rows:
            try: send(cfg['token'],'sendMessage',chat_id=chat,text=text)
            except Exception as e:
                print('Delivery pending',event,type(e).__name__,flush=True);break
            with db:
                db.execute('INSERT OR IGNORE INTO delivered VALUES(?,?)',(event,chat))
                if all(db.execute('SELECT 1 FROM delivered WHERE event=? AND chat=?',(event,x)).fetchone() for x in cfg['chats']):
                    db.execute('DELETE FROM notifications WHERE id=?',(event,))
                    db.execute('DELETE FROM delivered WHERE event=?',(event,))
            time.sleep(1.05)

def run():
    cfg=json.loads(CONFIG.read_text())
    db=connect()
    check_at=0
    while True:
        if time.time()>=check_at:
            disk(db,shutil.disk_usage(DATA))
            check_at=time.time()+300
        deliver(db,cfg)
        time.sleep(5)

if __name__=='__main__':
    try:
        if '--setup' in sys.argv: setup()
        else: run()
    except Exception as e:
        print('Alerts error:',type(e).__name__,flush=True)
        sys.exit(1)
