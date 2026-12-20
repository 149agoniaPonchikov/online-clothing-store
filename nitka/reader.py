"""Read subscribed channels and pass new clothing posts to the local shop."""
import asyncio, hashlib, shutil, json, os, re, subprocess, sys, time
from pathlib import Path
from alerts import warn
from getpass import getpass
os.umask(0o077)
ROOT=Path(__file__).resolve().parent
STATE=Path(os.environ.get('TG_DIR',ROOT/'private')).resolve()
STATE.mkdir(exist_ok=True,parents=True,mode=0o700)
def collect(messages):
    groups={}
    for m in sorted(messages,key=lambda m:m.id):
        if m.video or m.document or getattr(m,'action',None): continue
        photo=m.photo if not m.web_preview else None
        if not photo and not m.raw_text: continue
        key=('album',m.grouped_id) if m.grouped_id else ('single',m.id)
        b=groups.setdefault(key,dict(id=m.id,t=m.date.timestamp(),text=[],photos=[]))
        if photo: b['photos'].append(m)
        if m.raw_text:
            b['text'].append(m.raw_text)
            if getattr(m,'edit_date',None):b['edited']=m.edit_date.timestamp()
    posts=list(groups.values())
    for p in posts:
        p['raw']='\n'.join(p['text'])
        p['product']=bool(re.search(r'(?:#|№|арт(?:икул)?|мод(?:ель)?)[. :№#-]*[a-z-]*\d',p['raw'],re.I) and re.search('розмір|размер',p['raw'],re.I))
        p['stop']=bool(re.search(r'розпродан[оі]|продано|нема[єе]? (?:в |у )?наявності|нет в наличии|снят[ао]? с производства|знято з виробництва|закінчил[аио]с[ья]|товару немає|товара нет|відсутн(?:я|ій|є)|стоп продаж|закончился|закончилась|закончились|все розібрали|знято з продажу|снято с продажи|немає в продажу|відсутнє на складі',p['raw'],re.I))
    for i,p in enumerate(posts):
        if not p['product'] or p['photos'] or not i: continue
        prev=posts[i-1]
        if prev['product'] or not prev['photos'] or p['t']-prev['t']>300: continue
        if not re.fullmatch(r'[\s\d,./–—-]*',prev['raw']): continue
        if i>1 and posts[i-2]['photos'] and not posts[i-2]['product'] and p['t']-posts[i-2]['t']<=300: continue
        if prev['raw'] and not set(re.findall(r'\d+',prev['raw'])).issubset(re.findall(r'\d+',p['raw'])): continue
        p['photos']=prev['photos']
    return [p for p in posts if p['product'] or p['stop']]

def is_photo(m):
    return bool(m.photo and not (m.web_preview or m.video or m.document or getattr(m,'action',None)))

def write(path,content):
    tmp=path.with_suffix('.part')
    tmp.write_bytes(content)
    tmp.replace(path)

async def history(client,entity,limit):
    items=[]
    count=0
    async for m in client.iter_messages(entity,limit=None):
        if m.date.timestamp()>time.time()-90: continue
        items.append(m)
        if is_photo(m):
            count+=1
            if count>=limit: break
    return items

async def picture(client,m,media,index):
    key=index/str(m.id)
    if key.exists():
        name=key.read_text()
        if (media/name).is_file(): return '/media/'+name
    if shutil.disk_usage(media).free<1024**3: raise RuntimeError('Disk space below 1 GiB')
    data=await client.download_media(m,bytes)
    if not data or not data.startswith(b'\xff\xd8\xff') or len(data)>12*1024**2:
        print('Unusable JPEG',m.id,flush=True)
        return None
    name='tg-'+hashlib.sha256(data).hexdigest()+'.jpg'
    if not (media/name).exists(): write(media/name,data)
    write(key,name.encode())
    return '/media/'+name

async def sync(client,entity,rule):
    alias=rule['alias']
    cursor=STATE/(alias+'.cursor')
    last=int(cursor.read_text()) if cursor.exists() else 0
    initial=not last or '--history' in sys.argv
    if initial:
        limit=int(rule.get('historyPhotos',2000))
        if not 1<=limit<=2000: raise ValueError('historyPhotos')
        messages=await history(client,entity,limit)
    else:
        pending=[m async for m in client.iter_messages(entity,min_id=last,reverse=True,limit=160)]
        older=await client.get_messages(entity,limit=40,max_id=last+1)
        messages=list(older)+pending
    ready=[m for m in messages if (initial or m.id>last) and m.date.timestamp()<time.time()-90]
    editfile=STATE/(alias+'.edits')
    prior=json.loads(editfile.read_text()) if editfile.exists() else {}
    recent={} if initial else {str(m.id):m.edit_date.timestamp() for m in older if getattr(m,'edit_date',None)}
    changed={int(k) for k,t in recent.items() if prior.get(k,0)<t}
    if not ready and not changed: return
    end=max((m.id for m in ready),default=last)
    if not initial and len(pending)==160 and ready[-1].grouped_id:
        end=max((m.id for m in ready if m.grouped_id!=ready[-1].grouped_id),default=last)
    media=Path(os.environ.get('DATA_DIR',ROOT/'data')).resolve()/'media'
    index=STATE/('index-'+alias)
    media.mkdir(parents=True,exist_ok=True)
    index.mkdir(exist_ok=True)
    photos={}
    for m in ready:
        if m.id<=end and is_photo(m):
            photos[m.id]=await picture(client,m,media,index)
            if len(photos)%100==0: print(alias,'photos',len(photos),flush=True)
    print(alias,'photo messages',len(photos),flush=True)
    misses=[]
    for p in reversed(collect(messages)):
        changed_stop=p['id'] in changed and p['stop']
        if p['id']>end or (not initial and p['id']<=last and not changed_stop): continue
        urls=[]
        for m in p['photos'][:10]:
            if m.id not in photos and m.id<=last and not initial:
                photos[m.id]=await picture(client,m,media,index)
            url=photos.get(m.id)
            if url and url not in urls: urls.append(url)
        item=dict(rule,raw=p['raw'],photos=urls,stamp=p.get('edited',p['t']) if p['stop'] else p['t'])
        print(alias,p['id'],flush=True)
        r=subprocess.run(['node','server.mjs','feed'],input=json.dumps(item).encode(),cwd=ROOT,check=True,stdout=subprocess.PIPE)
        result=r.stdout.decode().strip()
        print(result,flush=True)
        if result.startswith(('skip','review')): misses.append(p['id'])
    if misses:
        warn('skip-'+alias,f'Імпорт {alias} · пропущено {len(misses)} повідомлень. Перевірте ID '+', '.join(map(str,misses[:8])),900)
    if not initial:write(editfile,json.dumps(recent).encode())
    write(cursor,str(max(last,end)).encode())

async def main():
    from telethon import TelegramClient,errors
    config=STATE/'api.json'
    if '--login' in sys.argv:
        config.write_text(json.dumps([int(input('API ID: ')),getpass('API hash: ').strip()]))
    api_id,api_hash=json.loads(config.read_text())
    client=TelegramClient(str(STATE/'reader'),api_id,api_hash,receive_updates=False)
    if '--login' in sys.argv:
        await client.start()
        await client.disconnect()
        return
    await client.connect()
    try:
        if not await client.is_user_authorized(): raise RuntimeError('Run --login first')
        rules=json.loads((STATE/'channels.json').read_text())
        sources={}
        while True:
            for r in rules:
                name=r['channel'].strip().removeprefix('https://t.me/').strip('@/ ')
                if not name: continue
                if r['alias'] not in ('nicel','versol','gibral') or not re.fullmatch('[a-zA-Z0-9_]+',name): raise ValueError('Check channels.json')
                try:
                    if name not in sources: sources[name]=await client.get_entity('@'+name)
                    await sync(client,sources[name],r)
                except errors.FloodWaitError as e:
                    warn('wait-'+r['alias'],f"Telegram · пауза {e.seconds} с для "+r['alias'])
                    await asyncio.sleep(e.seconds+1)
                except Exception as e:
                    warn('import-'+r['alias'],'Помилка імпорту '+r['alias']+' · '+type(e).__name__)
                    print(r['alias'],type(e).__name__,flush=True)
                    if '--once' in sys.argv or '--history' in sys.argv: raise
            if '--once' in sys.argv or '--history' in sys.argv: break
            await asyncio.sleep(120)
    finally: await client.disconnect()
if __name__=='__main__':
    try: asyncio.run(main())
    except Exception as e:
        if '--login' not in sys.argv:warn('reader','Імпорт зупинено · '+type(e).__name__)
        raise
