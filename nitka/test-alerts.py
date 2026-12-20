import tempfile,os
from types import SimpleNamespace
from unittest.mock import patch
with tempfile.TemporaryDirectory() as d:
    os.environ.update(DATA_DIR=d,TG_DIR=d)
    import alerts
    db=alerts.connect()
    for _ in range(2):
        alerts.warn('import','test')
        alerts.disk(db,SimpleNamespace(free=2*1024**3,total=75*1024**3))
    assert db.execute('select count(*) from notifications').fetchone()[0]==2
    seen=[]
    cfg={'token':'fake','chats':[1,2]}
    def send(token,method,chat_id,text):
        if chat_id==2 and len(seen)==2:
            seen.append('interrupted')
            raise TimeoutError()
        seen.append(chat_id)
    with patch('time.sleep'):
        alerts.deliver(db,cfg,send)
        alerts.deliver(db,cfg,send)
    assert seen==[1,1,'interrupted',2,2]
    assert not db.execute('select * from notifications').fetchall()
    db.close()
    print('PASS disk, cooldown, two recipients, durable retry')
