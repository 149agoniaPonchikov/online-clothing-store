import {operations,pay} from './operations.mjs'
import {menuFor} from './classify.mjs'
import {parsePost} from './telegram.mjs'
import {DatabaseSync,backup} from 'node:sqlite'
import {createServer} from 'node:http'
import {randomBytes,randomUUID,scrypt,timingSafeEqual,createHash,createHmac} from 'node:crypto'
import {promisify} from 'node:util'
import {readFileSync, mkdirSync,existsSync} from 'node:fs'
import {isIP} from 'node:net'
import {fileURLToPath} from 'node:url'

process.umask(0o077)
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dir=process.env.DATA_DIR||'./data'
mkdirSync(dir,{recursive:true})
const db=new DatabaseSync(dir+'/shop.sqlite')
const run=(sql,...p)=>db.prepare(sql).run(...p)
const one=(sql,...p)=>db.prepare(sql).get(...p)
const all=(sql,...p)=>db.prepare(sql).all(...p)
const json=JSON.stringify, parse=JSON.parse
const seed=parse(readFileSync('seed.json','utf8'))
for(const c of seed.cats)if(['men','women','kids'].includes(c.id))c.subs=[...new Set([...c.subs,...menuFor(c.id)])]
const localFile=x=>/^\/media\/tg-[a-f0-9]{64}\.jpg$/.test(x)?dir+x:'public'+x
const rights=['orders.read','orders.write','calls','catalog','prices','pages','promos','layout','reviews']
const statusList=['Новий','Підтверджено','Комплектується','Відправлено','Виконано','Скасовано']
const calls=['Очікує','Не відповідає','Передзвонити','Зв’язалися']
function atomic(fn){
 db.exec('BEGIN IMMEDIATE')
 try{const value=fn();db.exec('COMMIT');return value}
 catch(e){db.exec('ROLLBACK');throw e}
}
db.exec(`
 PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(login TEXT PRIMARY KEY,pw TEXT,owner INTEGER,perms TEXT,active INTEGER,otp TEXT,lastStep INTEGER,version INTEGER);
 CREATE UNIQUE INDEX IF NOT EXISTS sole_admin ON users(owner) WHERE owner=1;
 CREATE TABLE IF NOT EXISTS account_numbers(login TEXT PRIMARY KEY REFERENCES users, number TEXT UNIQUE NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,login TEXT REFERENCES users,untilMs INTEGER,touched INTEGER);
 CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,sku TEXT UNIQUE,body TEXT);
 CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,stamp TEXT,k TEXT UNIQUE,digest TEXT,body TEXT,status TEXT,call TEXT,note TEXT,version INTEGER);
 CREATE TABLE IF NOT EXISTS audit(stamp TEXT,actor TEXT,action TEXT,target TEXT);
 CREATE TABLE IF NOT EXISTS lifecycle(sku TEXT PRIMARY KEY,since INTEGER,stopped REAL);
 CREATE TABLE IF NOT EXISTS purchase(pid TEXT PRIMARY KEY,cost INTEGER);
 CREATE TABLE IF NOT EXISTS expenses(id INTEGER PRIMARY KEY,cost INTEGER,extra INTEGER,confirmed INTEGER);
 CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT,stamp INTEGER,message TEXT);
 CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY,n INTEGER,expires INTEGER);
`)
const sha=s=>createHash('sha256').update(s).digest('hex')
const token=()=>randomBytes(32).toString('hex')
const derive=(pw,salt)=>promisify(scrypt)(pw,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024})
function check(ok,code=400,message='Перевірте введені дані'){
 if(!ok)throw Object.assign(new Error(message),{http:code})
}
const str=(s,n,min=1)=>{check(typeof s==='string'&&s.trim().length>=min&&s.length<=n&&!/[\x00-\x08\x0b-\x1f]/.test(s));return s.trim()}
const num=(x,max=1000000,min=0)=>{check(Number.isSafeInteger(x)&&x>=min&&x<=max);return x}
const loginName=s=>{let v=str(s,120,3).toLowerCase();check(/^[a-z0-9._+-]+(?:@[a-z0-9.-]+\.[a-z]{2,})?$/.test(v));return v}
let hashing=0
async function password(pw,saved){
 check(typeof pw==='string'&&pw.length>=15&&pw.length<=128)
 check(hashing<2,429,'Спробуйте пізніше')
 const [salt,key]=(saved||token()).split(':')
 hashing++
 try{
  const result=await derive(pw,salt)
  return saved?timingSafeEqual(result,Buffer.from(key,'hex')):salt+':'+result.toString('hex')
 }finally{hashing--}
}
function otpStep(u,code){
 if(!u.owner)return 0
 const now=Math.floor(Date.now()/30000)
 for(const step of [now,now-1,now+1]){
  const b=Buffer.alloc(8); b.writeBigUInt64BE(BigInt(step))
  const h=createHmac('sha1',Buffer.from(u.otp,'hex')).update(b).digest()
  const value=(h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000
  if(step>u.lastStep&&String(value).padStart(6,'0')===code)return step
 }
 return null
}
function audit(actor,action,target){
 run('INSERT INTO audit VALUES(?,?,?,?)',new Date().toISOString(),actor,action,String(target))
}
function put(p){
 run('INSERT INTO products VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET sku=excluded.sku,body=excluded.body',p.id,p.sku,json(p))
}
const ops=operations({run,one,all,put,audit,atomic})
const initial=parse(readFileSync('content.json','utf8'))
const groups={promos:'promos',pages:'pages',faq:'pages',footer:'layout',catMeta:'layout',subDescs:'layout'}
const roles={
 'Менеджер':['orders.read','orders.write','calls'],
 'Оператор дзвінків':['calls'],
 'Товарознавець':['catalog','prices'],
 'Редактор каталогу':['catalog'],
 'Менеджер цін':['prices'],
 'Контент-менеджер':['pages','promos','layout','reviews']
}
const imgHosts=(process.env.IMAGE_HOSTS||'').split(',').map(x=>x.trim().toLowerCase()).filter(x=>/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x))
function photo(x){
 check(typeof x==='string'&&x.length<=350000,400,'Завелике фото')
 if(/^\/media\/[\w-]{1,80}\.(jpg|jpeg|webp|png|avif)$/.test(x)&&existsSync(localFile(x)))return x
 if(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(x)){
  const bytes=Buffer.from(x.split(',')[1],'base64')
  const kind=bytes.toString('hex',0,8).startsWith('89504e470d0a1a0a')?'png':bytes.toString('hex',0,3)==='ffd8ff'?'jpeg':bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'webp':null
  check(kind&&x.startsWith('data:image/'+kind+';'))
  return x
 }
 if(x.length<=2048&&/^https:\/\//.test(x)&&URL.canParse(x)){
  const url=new URL(x)
  if(imgHosts.includes(url.host)&&!url.username&&!url.password)return url.href
 }
 check(false,400,'Фото має бути з /media/, дозволеного HTTPS-домену або PNG/JPEG/WebP у base64')
}
function link(x,external=false){
 const v=str(x,1000)
 if(!external&&/^#[a-zA-Z0-9_/-]*$/.test(v))return v
 check(/^https:\/\//.test(v)&&URL.canParse(v),400,'Посилання має починатися з # або https://')
 const url=new URL(v)
 check(!url.username&&!url.password)
 return url.href
}
const list=(arr,n,fn)=>{check(Array.isArray(arr)&&arr.length<=n);return arr.map(fn)}
const short=(x,n=160)=>str(x??'',n,0)
const safePhone=x=>{const v=short(x,32);check(!v||/^[+0-9() -]{7,32}$/.test(v));return v}
function cleanGroup(k,v){
 switch(k){
 case 'promos':return list(v,40,p=>{
  check(/^#[a-fA-F0-9]{6}$/.test(p.bg)&&['hanger','thread','box'].includes(p.deco))
  return {title:str(p.title,180),sub:short(p.sub,500),cta:short(p.cta,90),href:link(p.href||'#shop'),img:p.img?photo(p.img):'',light:!!p.light,deco:p.deco,badge:short(p.badge,40),bg:p.bg,active:p.active!==false}
 })
 case 'pages':return Object.fromEntries(Object.keys(initial.pages).map(id=>{
  const p=v[id];check(p)
  return [id,{title:str(p.title,160),blocks:list(p.blocks,150,b=>{
   check(['p','list','h2','h3'].includes(b.type))
   return b.type==='list'?{type:'list',items:list(b.items,100,x=>short(x,3000))}:{type:b.type,text:short(b.text,8000)}
  })}]
 }))
 case 'faq':return list(v,200,x=>({q:str(x.q,400),a:str(x.a,4000)}))
 case 'catMeta':return Object.fromEntries(seed.cats.map(c=>[c.id,{desc:short(v[c.id]?.desc,1500)}]))
 case 'subDescs':return Object.fromEntries(seed.cats.flatMap(c=>c.subs.map(s=>c.id+'::'+s)).filter(k=>Object.hasOwn(v,k)).map(k=>[k,short(v[k],1500)]))
 case 'footer':{
  check(/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v.email))
  return {helpTitle:str(v.helpTitle,200),helpSub:short(v.helpSub,400),phone:safePhone(v.phone),email:str(v.email,120),copy:short(v.copy,300),
   payments:list(v.payments,30,x=>str(x,80)),cols:list(v.cols,10,c=>({title:str(c.title,80),links:list(c.links,25,x=>({label:str(x.label,120),href:link(x.href)}))})),
   socials:list(v.socials,15,x=>({label:str(x.label,80),href:link(x.href,true),icon:['ig','tg','tt'].includes(x.icon)?x.icon:'tg'}))}
 }
 default:check(false)
 }
}
db.exec(`
 CREATE TABLE IF NOT EXISTS profiles(login TEXT PRIMARY KEY REFERENCES users,customer INTEGER,body TEXT);
 CREATE TABLE IF NOT EXISTS ownership(id INTEGER PRIMARY KEY REFERENCES orders,login TEXT REFERENCES users);
 CREATE TABLE IF NOT EXISTS cms(id INTEGER PRIMARY KEY,revision INTEGER,body TEXT);
 CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY,pid TEXT,author TEXT,text TEXT,rating INTEGER,date TEXT);
`)
run('INSERT OR IGNORE INTO cms VALUES(1,1,?)',json(initial))
if(!process.argv[2]) run("UPDATE cms SET body=replace(body,'Нитка','7km style'),revision=revision+1 WHERE instr(body,'Нитка')>0")
if(!process.argv[2]) run("UPDATE cms SET body=replace(body,'hello@nitka.ua','irinashopping9@gmail.com'),revision=revision+1 WHERE instr(body,'hello@nitka.ua')>0")
function content(){
 const {revision,body}=one('SELECT * FROM cms WHERE id=1')
 return {revision,...parse(body)}
}
if(!process.argv[2])atomic(()=>{
 const {revision,...c}=content()
 if(!c.cardOnlyV4){
  c.footer.payments=[pay]
  const blocks=c.pages.delivery.blocks
  const terms=initial.pages.delivery.blocks.find(b=>b.items?.includes(pay+'.'))
  const i=blocks.findIndex(b=>b.items?.some(t=>/післяплата|рахунок ФОП/i.test(t)))
  if(i>=0)blocks[i]=terms
  else if(!blocks.some(b=>b.items?.includes(pay+'.')))blocks.push(terms)
  c.cardOnlyV4=true
  run('UPDATE cms SET body=?,revision=revision+1 WHERE id=1',json(c))
 }
})
function writeContent(changes,expected,u,can){
 const {revision,...current}=content()
 check(expected===revision,409,'Вміст змінився. Оновіть сторінку')
 check(changes&&Object.keys(changes).length)
 for(const [k,v] of Object.entries(changes)){
  check(Object.hasOwn(groups,k)&&can(groups[k]),403)
  current[k]=cleanGroup(k,v)
 }
 check(Buffer.byteLength(json(current))<1800000,413,'Зменште розмір контенту')
 run('UPDATE cms SET body=?,revision=revision+1 WHERE id=1',json(current))
 audit(u.login,'content',Object.keys(changes).join(','))
 return {ok:true}
}
function accountNumber(login){
 const found=one('SELECT number FROM account_numbers WHERE login=?',login)
 if(found)return found.number
 run('INSERT OR IGNORE INTO account_numbers VALUES(?,?)',login,randomBytes(8).toString('hex').toUpperCase())
 return one('SELECT number FROM account_numbers WHERE login=?',login).number
}
function userRole(u){
 if(u?.owner===1)return 'admin'
 return u&&parse(u.perms).some(key=>rights.includes(key))?'staff':'user'
}
function profile(u){
 const row=one('SELECT * FROM profiles WHERE login=?',u.login)
 const data=row?parse(row.body):{}
 const perms=rights.filter(p=>u.owner||parse(u.perms).includes(p))
 const role=Object.keys(roles).find(r=>roles[r].length===perms.length&&roles[r].every(p=>perms.includes(p)))||'Власні права'
 return {...data,name:data.name||(u.owner?'Адміністратор':u.login),login:u.login,email:u.login,role:userRole(u),accountNumber:row?.customer?accountNumber(u.login):null,owner:u.owner===1,perms,roleLabel:u.owner?'Адміністратор':perms.length?role:'Покупець',...(u.owner?{roles,rights}:{})}
}
function optional(req){
 try{return identity(req)}catch(e){if(e.http!==401)throw e;return null}
}
function reviews(){return all('SELECT * FROM reviews ORDER BY id DESC')}
function addReview(d,date=new Date().toISOString().slice(0,10)){
 check(getProduct(d.pid))
 run('INSERT INTO reviews VALUES(NULL,?,?,?,?,?)',d.pid,str(d.author,80),str(d.text,2000),num(d.rating,5,1),date)
}
function catalogSnapshot(){
 const products=all('SELECT body FROM products ORDER BY rowid DESC').map(r=>parse(r.body))
 const catalogs=Object.fromEntries(['retail','wholesale'].map(m=>[m,products.filter(p=>p.mode===m)]))
 const {revision,...data}=content()
 return {format:2,catalogs,...data,reviews:reviews(),revision}
}
function restoreShop(data,u,reset){
 const replacement=reset?{...initial,catalogs:seed,reviews:[]}:data
 check(replacement?.catalogs)
 const previous=all('SELECT body FROM products').map(r=>parse(r.body))
 // Rebuild only the catalog. Orders and account identities remain independent.
 const ids=new Set()
 const protectedItems=all('SELECT body FROM orders WHERE status<>?',statusList[5]).flatMap(o=>parse(o.body).legacy?[]:parse(o.body).items)
 run('DELETE FROM products')
 for(const mode of ['retail','wholesale']){
  const arr=replacement.catalogs[mode]
  check(Array.isArray(arr)&&arr.length<=3000)
  for(const p of [...arr].reverse()){
   check(typeof p.id==='string'&&/^[a-zA-Z0-9_-]{1,50}$/.test(p.id)&&!ids.has(p.id))
   ids.add(p.id)
   const prev=previous.find(x=>x.id===p.id)
   check(!prev||prev.mode===mode)
   const stock=Object.fromEntries(list(p.colors,20,k=>[k,p.stock[k]??0]))
   const photos=list(p.photos||[],10,x=>typeof x==='string'?x:x.src)
   const details={...p,mode,stock,photos,active:p.active!==false}
   saveProduct({details,prices:{retail:p.retail,sale:p.sale||0,opt:p.opt||p.retail,minOpt:p.minOpt||1}},u,p.id)
   const item=getProduct(p.id)
   item.version=(prev?.version||0)+1
   item.sizeTable=list(p.sizeTable||[],40,r=>list(r,10,x=>short(String(x),100)))
   item.sizePrices=Object.fromEntries(item.sizes.filter(k=>p.sizePrices?.[k]).map(k=>[k,num(p.sizePrices[k],1000000,1)]))
   put(item)
  }
 }
 for(const i of protectedItems){
  const p=getProduct(i.pid)
  check(p?.colors.includes(i.color)&&p.sku===i.sku,409,'Ця заміна порушить зв’язок із замовленнями. Збережіть відповідні моделі та кольори.')
 }
 const changes=Object.fromEntries(Object.keys(groups).map(k=>[k,replacement[k]??initial[k]]))
 writeContent(changes,content().revision,u,()=>true)
 run('DELETE FROM reviews')
 for(const d of [...(replacement.reviews||[])].reverse()){
  check(/^\d{4}-\d{2}-\d{2}$/.test(d.date))
  addReview(d,d.date)
 }
 audit(u.login,reset?'demo reset':'restore',ids.size)
 return {count:ids.size}
}

const [cmd,arg]=process.argv.slice(2)
if(cmd==='owner'||cmd==='reset-owner'){
 const login=loginName(arg)
 const pw=await password(readFileSync(0,'utf8').replace(/\r?\n$/,''))
 const key=randomBytes(20)
 atomic(()=>{
  const old=one('SELECT login FROM users WHERE owner=1')
  if(cmd==='owner'){
   check(!old)
   run("INSERT INTO users VALUES(?,?,1,'[]',1,?,0,1)",login,pw,key.toString('hex'))
  }else{
   check(old?.login===login)
   run('UPDATE users SET pw=?,otp=?,lastStep=0,version=version+1 WHERE login=?',pw,key.toString('hex'),login)
  }
  run('DELETE FROM sessions')
  audit('console',cmd,login)
 })
 console.log('TOTP (SHA1, 6 digits, 30s):',Array.from(key,b=>b.toString(2).padStart(8,'0')).join('').match(/.{5}/g).map(x=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[parseInt(x,2)]).join(''))
 process.exit()
}
if(cmd==='seed'){
 atomic(()=>{
  check(!one('SELECT id FROM products LIMIT 1'))
  for(const mode of ['retail','wholesale'])for(const p of seed[mode])put({...p,mode,active:true,version:1})
 })
 process.exit()
}
if(cmd==='backup'){
 check(arg&&!existsSync(arg))
 await backup(db,arg)
 const copy=new DatabaseSync(arg)
 check(copy.prepare('PRAGMA integrity_check').get().integrity_check==='ok')
 copy.exec('DELETE FROM sessions; DELETE FROM limits; VACUUM')
 copy.close()
 process.exit()
}
if(cmd==='expire'){console.log(atomic(ops.expire));process.exit()}
check(!cmd||cmd==="telegram" ||cmd==="feed")
const origin=process.env.ORIGIN||'http://127.0.0.1:3000'
const dev=origin==='http://127.0.0.1:3000'
check(dev||(/^https:\/\//.test(origin)&&new URL(origin).origin===origin))
const cookie=dev?'nitka':'__Host-nitka'
function limit(key,max,ms){
 const now=Date.now()
 const k=sha(key)
 const n=one(`INSERT INTO limits VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET
 n=CASE WHEN expires<=? THEN 1 ELSE n+1 END,
 expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING n`,k,now+ms,now,now).n
 check(n<=max,429,'Забагато запитів. Спробуйте пізніше')
}
setInterval(()=>{
 run('DELETE FROM limits WHERE expires<=?',Date.now())
 run('DELETE FROM sessions WHERE untilMs<=? OR touched<?',Date.now(),Date.now()-1800000)
},60000).unref()
const getProduct=id=>parse(one('SELECT body FROM products WHERE id=?',str(id,50))?.body||'null')
function saveProduct(b,u,importId){
 const old=b.id?getProduct(b.id):null
 check(!b.id||old,404)
 check(!old||old.version===b.version,409,'Товар змінено. Оновіть сторінку')
 const allowed=key=>u.owner||parse(u.perms).includes(key)
 const p=old||{id:importId||randomUUID(),sizeTable:[],sizePrices:{},version:0}
 if(b.details){
  check(allowed('catalog'),403)
  const d=b.details
  const cat=seed.cats.find(c=>c.id===d.cat&&c.id!=='sale')
  check(cat);short(d.sub,100)
  check(['wholesale','retail'].includes(d.mode)&&(!old||p.mode===d.mode))
  const sku=str(d.sku,40).toUpperCase()
  check(/^[A-Z0-9_-]+$/.test(sku))
  check(!one('SELECT id FROM products WHERE sku=? AND id<>?',sku,p.id),409,'Артикул зайнятий')
  check(Array.isArray(d.sizes)&&d.sizes.length&&d.sizes.length<=20&&d.sizes.every(x=>typeof x==='string'&&/^[A-Z0-9-]{1,10}$/.test(x)))
  check(d.stock&&typeof d.stock==='object'&&!Array.isArray(d.stock))
  const colors=Object.keys(d.stock)
  const custom=d.customColors??p.customColors??{}
  p.customColors={}
  check(colors.length>0&&colors.length<=20)
  for(const k of colors)if(!seed.colors.some(c=>c[0]===k)){
   const n=str(custom[k],34)
   check(/^[а-яіїєґё]{3,18}(?:[ -][а-яіїєґё]{2,14})?$/iu.test(n)&&k==='shade_'+createHash('sha256').update(n.toLowerCase()).digest('hex').slice(0,14))
   p.customColors[k]=n
  }
  if(d.onRequest!==undefined)p.onRequest=d.onRequest===true
  if(!old&&['nicel','versol','gibral'].includes(d.pool))p.pool=d.pool
  colors.forEach(k=>num(d.stock[k],100000))
  if(old&&p.colors.some(k=>!colors.includes(k))){
   const live=all("SELECT body FROM orders WHERE status NOT IN (?,?)",statusList[0],statusList[5])
   check(!live.some(o=>!parse(o.body).legacy&&parse(o.body).items.some(i=>i.pid===p.id&&!colors.includes(i.color))),409,'Колір потрібен для повернення. Залиште кількість 0.')
  }
  const photos=list(d.photos,10,photo)
  if(old&&p.pool){
   if(!d.active)delete p.hiddenBy
   if(d.active&&!p.active){
    delete p.hiddenBy
    run('UPDATE lifecycle SET since=? WHERE sku=?',Date.now(),p.sku.replace(/^OPT-/,''))
   }
  }
  Object.assign(p,{mode:d.mode,sku,name:str(d.name,140),desc:str(d.desc,2000,0),cat:cat.id,sub:short(d.sub,100),colors,stock:d.stock,sizes:[...new Set(d.sizes)],photos,active:d.active===true,isNew:d.isNew===true})
 }
 if(b.prices){
  check(allowed('prices'),403)
  const a=b.prices
  Object.assign(p,{retail:num(a.retail,1000000,1),sale:num(a.sale),opt:num(a.opt,1000000,1),minOpt:num(a.minOpt,99,1)})
  check(p.sale<p.retail,400,'Акційна ціна має бути нижчою за звичайну')
 }
 check((b.prices||b.details)&&(old||(b.prices&&b.details)),403)
 p.version++
 put(p);audit(u.login,'product',p.id)
 return {id:p.id}
}
function order(b,ip,user){
 const key=str(b.key,36,36),hash=sha(json(b))
 const old=one('SELECT id,digest FROM orders WHERE k=?',key)
 if(old){check(old.digest===hash,409);return {id:old.id}}
 limit('order'+ip,8,600000)
 const phone=str(b.phone,32).replace(/[\s()-]/g,'')
 check(/^\+?[0-9]{9,15}$/.test(phone),400,'Перевірте телефон')
 limit('tel'+phone.replace('+',''),5,3600000)
 check(b.pay===pay,400,'Оновіть сторінку та перевірте спосіб оплати')
 check(Array.isArray(b.items)&&b.items.length&&b.items.length<=99)
 const qty=new Map(),stock=new Map()
 let count=0,total=0
 const items=b.items.map(i=>{
  check(i)
  const p=getProduct(i.pid)
  check(p?.active&&p.colors.includes(i.color)&&p.sizes.includes(i.size),409,'Оновіть кошик')
  const q=num(i.qty,99,1)
  count+=q;check(count<=99)
  const price=p.mode==='wholesale'?p.opt:p.sale||p.sizePrices[i.size]||p.retail
  check(price===i.price,409,'Ціна змінилася. Оновіть сторінку')
  total+=q*price
  const k=p.id+':'+i.color
  stock.set(k,(stock.get(k)||0)+q)
  check(p.onRequest||stock.get(k)<=p.stock[i.color],409,'Недостатній залишок. Оновіть сторінку')
  qty.set(p.id,(qty.get(p.id)||0)+q)
  return {onRequest:!!p.onRequest,pid:p.id,sku:p.sku,name:p.name,mode:p.mode,color:i.color,size:i.size,qty:q,price}
 })
 for(const [id,n] of qty){
  const p=getProduct(id)
  if(p.mode!=='wholesale')continue
  const amount=p.pool?items.reduce((a,i)=>a+(i.mode==='wholesale'&&getProduct(i.pid).pool===p.pool?i.qty:0),0):n
  check(amount>=p.minOpt,400,(p.pool||p.name)+' • мінімум '+p.minOpt+' шт.')
 }
 const data={name:str(b.name,100,2),phone,city:str(b.city,100),delivery:str(b.delivery,250),comment:str(b.comment,700,0),pay:b.pay,items,total}
 const row=run("INSERT INTO orders VALUES(NULL,?,?,?,?,?,?,'',1)",new Date().toISOString(),key,hash,json(data),statusList[0],calls[0])
 ops.booked(row.lastInsertRowid,items,total)
 if(user)run('INSERT INTO ownership VALUES(?,?)',row.lastInsertRowid,user.login)
 return {id:row.lastInsertRowid}
}
// Archive rows have no browser identity. Historical stock was handled by the old shop.
function importArchive(rows,u){
 let count=0
 for(const o of list(rows,5000,x=>x)){
  const source=str(String(o.id??''),60)
  check(/^[a-zA-Z0-9_-]+$/.test(source)&&statusList.includes(o.status))
  const key='history:'+source
  if(one('SELECT id FROM orders WHERE k=?',key)||(/^N-\d+$/.test(source)&&one('SELECT id FROM orders WHERE id=?',Number(source.slice(2)))))continue
  const c=o.customer
  check(c&&typeof o.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(o.date)&&Number.isFinite(Date.parse(o.date)))
  const items=list(o.items,99,i=>({pid:str(i.pid,50),sku:str(i.sku,64),name:str(i.name,180),color:str(i.color,50),size:str(i.size,30),qty:num(i.qty,99,1),price:num(i.price,1000000,1)}))
  const phone=safePhone(c.phone).replace(/[() -]/g,'')
  check(items.length&&/^\+?\d{9,15}$/.test(phone))
  const body={legacy:source,name:str(c.name,100),phone,city:short(c.city,100),delivery:short(c.delivery,250),pay:short(c.pay,100),comment:short(c.comment,700),items,total:items.reduce((n,i)=>n+i.qty*i.price,0)}
  run('INSERT INTO orders VALUES(NULL,?,?,?,?,?,?,?,1)',o.date+'T12:00:00Z',key,sha(json(body)),json(body),o.status,calls.includes(o.call)?o.call:calls[0],short(o.note,500))
  count++
 }
 audit(u.login,'archive',count)
 return {count}
}
function updateOrder(b,u,can){
 const o=one('SELECT * FROM orders WHERE id=?',num(b.id,Number.MAX_SAFE_INTEGER,1))
 check(o&&o.version===b.version,409,'Заявку змінено. Оновіть сторінку')
 if(b.status!==undefined){
  check(can('orders.write'),403)
  check(statusList.includes(b.status))
  const reserved=s=>![statusList[0],statusList[5]].includes(s)
  const delta=Number(reserved(o.status))-Number(reserved(b.status))
  if(delta&&!parse(o.body).legacy)for(const item of parse(o.body).items){
   const p=getProduct(item.pid)
   check(p?.colors.includes(item.color)&&(!reserved(b.status)||(p.active&&p.sizes.includes(item.size))),409,'Перевірте варіант товару')
   if(!p.onRequest)p.stock[item.color]+=delta*item.qty
   check(p.stock[item.color]>=0,409,'Не вистачає залишку')
   p.version++;put(p)
  }
  if(b.status==='Виконано'&&o.status!==b.status&&!parse(o.body).legacy){
   for(const i of parse(o.body).items)run('UPDATE lifecycle SET since=? WHERE sku=?',Date.now(),i.sku.replace(/^OPT-/,''))
  }
  o.status=b.status
 }else{
  check(can('calls'),403);check(calls.includes(b.call))
  o.call=b.call;o.note=str(b.note,500,0)
 }
 run('UPDATE orders SET status=?,call=?,note=?,version=version+1 WHERE id=?',o.status,o.call,o.note,o.id)
 audit(u.login,b.status?'status '+o.status:'call '+o.call,o.id)
 return {ok:true}
}
function identity(req){
 const sid=sha((req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||'')
 const now=Date.now()
 const u=one('SELECT users.* FROM sessions JOIN users USING(login) WHERE token=? AND untilMs>? AND touched>? AND active=1',sid,now,now-1800000)
 check(u,401,'Увійдіть знову')
 run('UPDATE sessions SET touched=? WHERE token=?',now,sid)
 return {...u,sid}
}
// Store management routes are owner-only. Employee routes use a closed list
// and must also pass the field-specific permission checks in the handlers.
const delegatedRoutes=new Set(['GET /api/products','GET /api/orders','GET /api/summary',
 'POST /api/telegram-preview','POST /api/product','POST /api/order-update','POST /api/remove','POST /api/remove-review','POST /api/content'])
const personalRoutes=new Set(['GET /api/history','POST /api/profile','POST /api/logout','GET /api/me'])
async function api(req,res,path,ip){
 const work=path.startsWith('/api/work/')
 if(work){
  path='/api/'+path.slice('/api/work/'.length)
  check(delegatedRoutes.has(req.method+' '+path),403,'Немає доступу')
 }
 const post=req.method==='POST'
 let b={}
 if(post){
  check(req.headers.origin===origin&&req.headers['x-shop']==='1',403)
  check(req.headers['content-type']==='application/json',415)
  let max=32768
  if(['/api/import','/api/archive','/api/content','/api/product'].includes(path)){
   const u=identity(req)
   check(userRole(u)===(work?'staff':'admin'),403,'Немає доступу')
   const perms=parse(u.perms)
   check(u.owner||(path==='/api/product'&&perms.some(k=>['catalog','prices'].includes(k)))||(path==='/api/content'&&perms.some(k=>Object.values(groups).includes(k))),403)
   max=['/api/import','/api/archive'].includes(path)?8388608:2097152
  }
  let size=0,parts=[]
  for await(const chunk of req){size+=chunk.length;check(size<=max,413);parts.push(chunk)}
  try{b=parse(Buffer.concat(parts).toString())}catch{check(false)}
  check(b&&typeof b==='object'&&!Array.isArray(b))
 }
 const route=req.method+' '+path
 const products=()=>all('SELECT body FROM products ORDER BY rowid DESC').map(r=>parse(r.body))
 if(route==='GET /api/catalog'){
  const list=products().filter(p=>p.active).sort((a,b)=>(b.posted||0)-(a.posted||0))
  return Object.fromEntries(['retail','wholesale'].map(m=>[m,list.filter(p=>p.mode===m)]))
 }
 if(route==='POST /api/order')return atomic(()=>order(b,ip,optional(req)))
 const setSession=(value,age)=>res.setHeader('Set-Cookie',cookie+'='+value+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+age+(dev?'':'; Secure'))
 if(route==='GET /api/view'){
  const user=optional(req)
  const me=user?profile(user):null
  const data=content()
  if(!me?.perms.includes('promos'))data.promos=data.promos.filter(p=>p.active)
  return {me,role:me?.role||'user',content:data,reviews:reviews(),imgHosts,calls}
 }
 if(route==='POST /api/review'){
  limit('review'+ip,4,3600000);check(getProduct(b.pid)?.active);addReview(b);return {}
 }
 if(route==='POST /api/register'){
  limit('signup'+ip,5,3600000)
  const login=loginName(b.login)
  check(login.includes('@'))
  const details={name:str(b.name,100,2),phone:safePhone(b.phone)}
  const pw=await password(b.password)
  const sid=token(),now=Date.now()
  atomic(()=>{
   const previous=optional(req)
   if(previous)run('DELETE FROM sessions WHERE token=?',previous.sid)
   check(!one('SELECT login FROM users WHERE login=?',login),409,'Ця адреса недоступна')
   run("INSERT INTO users VALUES(?,?,0,'[]',1,NULL,0,1)",login,pw)
   run('INSERT INTO profiles VALUES(?,1,?)',login,json(details))
   run('INSERT INTO sessions VALUES(?,?,?,?)',sha(sid),login,now+28800000,now)
  })
  setSession(sid,28800);return {}
 }
 if(route==='POST /api/login'){
  limit('login'+ip,20,900000)
  const login=loginName(b.login)
  limit('account'+login,8,900000)
  const u=one('SELECT * FROM users WHERE login=?',login)
  const ok=await password(b.password,u?.pw||'0'.repeat(64)+':'+'0'.repeat(128))
  const step=u&&ok?otpStep(u,b.code):null
  check(u?.active&&ok&&step!==null,401,'Перевірте логін, пароль та код')
  const sid=token(),now=Date.now()
  atomic(()=>{
   const previous=optional(req)
   if(previous)run('DELETE FROM sessions WHERE token=?',previous.sid)
   check(run('UPDATE users SET lastStep=? WHERE login=? AND version=? AND lastStep=?',step,login,u.version,u.lastStep).changes,401)
   run('INSERT INTO sessions VALUES(?,?,?,?)',sha(sid),login,now+28800000,now)
   audit(login,'login',login)
  })
  setSession(sid,28800);return {ok:true}
 }
 const u=identity(req)
 const role=userRole(u)
 if(!personalRoutes.has(route))check(role===(work?'staff':'admin'),403,'Немає доступу')
 const can=p=>role==='admin'||(work&&role==='staff'&&parse(u.perms).includes(p))
 switch(route){
 case 'GET /api/history':
  return all('SELECT orders.id,stamp,status,body FROM orders JOIN ownership USING(id) WHERE login=? ORDER BY orders.id DESC',u.login)
   .map(o=>({id:o.id,date:o.stamp.slice(0,10),status:o.status,total:parse(o.body).total}))
 case 'POST /api/profile':{
  const data={name:str(b.name,100),phone:safePhone(b.phone),city:short(b.city,100),delivery:short(b.delivery,250)}
  run('INSERT INTO profiles VALUES(?,0,?) ON CONFLICT(login) DO UPDATE SET body=excluded.body',u.login,json(data))
  return profile(u)
 }
 case 'POST /api/content':return atomic(()=>writeContent(b.changes,b.revision,u,can))
 case 'POST /api/remove-review':
  check(can('reviews'),403)
  run('DELETE FROM reviews WHERE id=?',num(b.id))
  audit(u.login,'remove review',b.id);return {}
 case 'POST /api/remove':return atomic(()=>{
  check(can('catalog'),403)
  const p=getProduct(b.id)
  check(p&&p.version===b.version,409)
  check(!all('SELECT body FROM orders WHERE status<>?',statusList[5]).some(o=>!parse(o.body).legacy&&parse(o.body).items.some(i=>i.pid===p.id)),409,'Товар пов’язаний із замовленням. Зніміть позначку показу на сайті.')
  run('DELETE FROM products WHERE id=?',p.id)
  run('DELETE FROM reviews WHERE pid=?',p.id)
  audit(u.login,'remove',p.id)
  return {}
 })
 case 'GET /api/summary':
  check(can('orders.read'),403)
  return {...(u.owner?{finance:ops.finance()}:{}),...one("SELECT COUNT(*) AS count, COALESCE(SUM(CASE WHEN status<>? THEN json_extract(body,'$.total') ELSE 0 END),0) AS total FROM orders",statusList[5])}
 case 'GET /api/archive':{
  check(u.owner,403)
  audit(u.login,'export','orders')
  return {orders:all('SELECT id,stamp,status,body,call,note FROM orders ORDER BY id').map(o=>{
   const {items,total,legacy,...customer}=parse(o.body)
   return {id:legacy||'N-'+o.id,date:o.stamp.slice(0,10),customer,items,total,status:o.status,call:o.call,note:o.note}
  })}
 }
 case 'POST /api/archive':
  check(u.owner,403)
  return atomic(()=>importArchive(b.orders,u))
 case 'GET /api/export':
  check(u.owner,403)
  audit(u.login,'export','catalog')
  return catalogSnapshot()
 case 'POST /api/import':
 case 'POST /api/reset':
  check(u.owner,403)
  try{return atomic(()=>restoreShop(b.data,u,route==='POST /api/reset'))}
  catch(e){if(e.http)throw e;check(false,400,'Не вдалося перевірити JSON. Зміни скасовано.')}
 case 'POST /api/logout':
  run('DELETE FROM sessions WHERE token=?',u.sid);setSession('',0);return {}
 case 'GET /api/me':
  return profile(u)
 case 'GET /api/products':
  check(can('catalog')||can('prices'),403);return products()
 case 'POST /api/telegram-preview':{
  check(can('catalog')&&can('prices'),403)
  const raw=str(b.raw,6000),exclude=short(b.exclude,500)
  try{return parsePost(raw,b.alias,b.markup,exclude,seed.colors)}
  catch(e){check(false,400,e.message)}
 }
 case 'POST /api/product':
  return atomic(()=>saveProduct(b,u))
 case 'GET /api/orders':{
  check(can('orders.read')||can('calls'),403)
  const before=Number(new URL(req.url,origin).searchParams.get('before')||Number.MAX_SAFE_INTEGER)
  return all('SELECT id,stamp,body,status,call,note,version FROM orders WHERE id<? ORDER BY id DESC LIMIT 50',num(before,Number.MAX_SAFE_INTEGER)).map(({body,...o})=>{
   const d=parse(body)
   return {...o,...(u.owner?{expenses:one('SELECT * FROM expenses WHERE id=?',o.id)}:{}),...(can('orders.read')?d:{name:d.name,phone:d.phone})}
  })
 }
 case 'POST /api/expenses':
  check(u.owner,403)
  return atomic(()=>{
   const id=num(b.id,Number.MAX_SAFE_INTEGER,1)
   const o=one('SELECT body,version FROM orders WHERE id=?',id)
   check(o&&!parse(o.body).legacy&&o.version===b.version,409)
   run('INSERT OR REPLACE INTO expenses VALUES(?,?,?,1)',id,num(b.cost,999999999),num(b.extra,999999999))
   run('UPDATE orders SET version=version+1 WHERE id=?',id)
   audit(u.login,'expenses',id)
   return {ok:true}
  })
 case 'POST /api/order-update':return atomic(()=>updateOrder(b,u,can))
 case 'GET /api/users':
  check(u.owner,403)
  return all(`SELECT u.login,u.active,u.perms,u.version,COALESCE(p.customer,0) AS personal
    FROM users u LEFT JOIN profiles p ON u.login=p.login
    WHERE u.owner=0 AND (COALESCE(p.customer,0)=0 OR u.perms<>'[]') ORDER BY u.login`).map(r=>({...r,perms:parse(r.perms)}))
 case 'GET /api/audit':
  check(u.owner,403);return all('SELECT * FROM audit ORDER BY rowid DESC LIMIT 100')
 case 'POST /api/user':{
  check(u.owner,403)
  const login=loginName(b.login)
  check(b.role===undefined&&b.owner===undefined,403)
  check(Array.isArray(b.perms)&&b.perms.every(p=>rights.includes(p))&&typeof b.active==='boolean')
  const permissions=new Set(b.perms)
  if(permissions.has('orders.write'))permissions.add('orders.read')
  const pw=b.password?await password(b.password):null
  return atomic(()=>{
   check(identity(req).owner,403)
   const old=one('SELECT * FROM users WHERE login=?',login)
   check(!old?.owner,403,'Права власника не змінюються')
   const personal=one('SELECT login FROM profiles WHERE customer=1 AND login=?',login)
   if(personal){
    check(!pw,409,'Для особистого кабінету оберіть «Підключити кабінет». Пароль не потрібен.')
    if(b.link){
     check(!parse(old.perms).length&&permissions.size&&b.active,409,'Виберіть права або оновіть список команди')
     check(str(b.number,32).toUpperCase()===accountNumber(login),409,'Звірте email та номер кабінету')
    }else{
     check(parse(old.perms).length&&old.version===b.version,409,'Оновіть список команди')
    }
    if(!b.active)permissions.clear()
    run('UPDATE users SET perms=?,version=version+1 WHERE login=?',json([...permissions]),login)
    run('DELETE FROM sessions WHERE login=?',login)
    audit(u.login,permissions.size?'grant '+[...permissions].join(','):'revoke',login)
    return {}
   }
   check(!b.link,409,'Звірте email та номер особистого кабінету')
   check(old?old.version===b.version:!b.version&&pw,409,'Перевірте логін, пароль або оновіть сторінку')
   run("INSERT INTO users VALUES(?,?,0,?,?,NULL,0,?) ON CONFLICT(login) DO UPDATE SET pw=excluded.pw,perms=excluded.perms,active=excluded.active,version=excluded.version",login,pw||old.pw,json([...permissions]),Number(b.active),(old?.version||0)+1)
   run('DELETE FROM sessions WHERE login=?',login)
   audit(u.login,(b.active?'permissions ':'disabled ')+[...permissions].join(','),login)
   return {}
  })
 }
 default:check(false,404)
 }
}
const headers={
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; style-src-attr 'none'; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: "+imgHosts.map(h=>'https://'+h).join(' ')+"; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
 'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
 'Cross-Origin-Opener-Policy':'same-origin','Cache-Control':'no-store'
}
const types={html:'text/html',css:'text/css',js:'text/javascript',webp:'image/webp',png:'image/png',avif:'image/avif',jpg:'image/jpeg',jpeg:'image/jpeg'}
if(cmd==='feed'){
 const {raw,alias,markup,exclude,photos,minWholesale=5,stamp=0}=parse(readFileSync(0,'utf8'))
 if(!['nicel','versol','gibral'].includes(alias))throw Error('Unknown source')
 if(ops.unavailable(raw,alias,stamp))process.exit()
 let p
 try{p=parsePost(raw,alias,markup,exclude,seed.colors)}catch{console.log('skip: format');process.exit()}
 if(!p.colors.length||p.desc.length>2000||!photos.length||p.opt>p.retail||p.retail>1000000||p.sizes.some(x=>x.length>10)||!/^[A-Z0-9_-]+$/.test(p.sku)||/розпродано|продано|немає в наявності|нет в наличии|знято з виробництва/i.test(raw)){
  console.log('skip: incomplete or unavailable',p.sku);process.exit()
 }
 const result=atomic(()=>{
  const state=one('SELECT * FROM lifecycle WHERE sku=?',p.sku)
  if(state?.stopped&&state.stopped>=Number(stamp))return []
  const existing=one('SELECT body FROM products WHERE sku=?',p.sku)
  if(existing){
   const old=parse(existing.body)
   if(!old.hiddenBy||old.active||old.posted>=stamp)return []
  }
  run('INSERT INTO lifecycle VALUES(?,?,0) ON CONFLICT(sku) DO UPDATE SET since=excluded.since',p.sku,Date.now())
  const prices={retail:p.retail,opt:p.opt??p.retail,sale:0,minOpt:1}
  const made=[]
  for(const mode of ['retail','wholesale']){
   if(mode==='wholesale'&&p.opt===null)continue
   const sku=(mode==='retail'?'':'OPT-')+p.sku
   const row=one('SELECT body FROM products WHERE sku=?',sku)
   const old=row&&parse(row.body)
   if(old&&(!old.hiddenBy||old.active||old.posted>=stamp||old.pool!==alias))continue
   if(old&&all("SELECT body FROM orders WHERE status NOT IN ('Виконано','Скасовано')").some(o=>parse(o.body).items.some(i=>i.pid===old.id)))continue
   const details={...p,sku,photos,mode,active:true,onRequest:true,pool:alias}
   const {id}=saveProduct({id:old?.id,version:old?.version,details,prices:{...prices,minOpt:mode==='wholesale'?minWholesale:1}},{owner:true,login:'telegram'})
   const item=getProduct(id)
   item.posted=Number(stamp)||0
   run('INSERT OR REPLACE INTO purchase VALUES(?,?)',id,p.opt!==null?p.opt-100:p.retail-markup)
   put(item);made.push(sku)
  }
  return made
 })
 console.log(result.length?'published':'duplicate',result.join(','),p.retail,p.opt,photos.length)
 process.exit()
}
if(cmd==='telegram'){
 const {listen}=await import('./bot.mjs')
 await listen(dir,seed.colors,sku=>one('SELECT id FROM products WHERE sku=?',sku),p=>{
  const details={...p,mode:'retail',active:false}
  atomic(()=>saveProduct({details,prices:{retail:p.retail,opt:p.retail,sale:0,minOpt:1}},{owner:true,login:'telegram'}))
 })
 process.exit()
}
atomic(ops.expire)
setInterval(()=>{try{atomic(ops.expire)}catch(e){console.error('Expiry failed',e.code)}},3600000).unref()
const server=createServer(async(req,res)=>{
 for(const [k,v] of Object.entries(headers))res.setHeader(k,v)
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
  check(req.headers.host===new URL(origin).host,403)
  const ip=dev?req.socket.remoteAddress:req.headers['x-real-ip']
  check(typeof ip==='string'&&isIP(ip),403)
  check(['POST','GET'].includes(req.method),405)
  const path=req.url.split('?')[0]
  if(path.startsWith('/api/')){
   limit('api'+ip,180,60000)
   const result=await api(req,res,path,ip)
   res.end(json(result));return
  }
  const file=path==='/'?'/index.html':path==='/admin'?'/index.html':path
  check(req.method==='GET'&&(/^\/(index\.html|styles\.css|app\.js)$/.test(file)||/^\/media\/[\w-]{1,80}\.(jpg|jpeg|png|avif|webp)$/.test(file)),404)
  check(existsSync(localFile(file)),404)
  const data=readFileSync(localFile(file))
  if(file.startsWith('/media/tg-'))res.setHeader('Cache-Control','public,max-age=2592000,immutable')
  res.setHeader('Content-Type',types[file.split('.').pop()])
  res.end(data)
 }catch(e){
  if(e instanceof TypeError && !e.http){e.http=400;e.message='Некоректний формат даних'}
  if(!e.http)console.error(e.code||e.name)
  res.statusCode=e.http||500
  res.end(json({error:e.http?e.message:'Помилка сервера'}))
 }
})
server.requestTimeout=15000
server.headersTimeout=10000
server.listen(3000,'127.0.0.1',()=>console.log('Listening on loopback'))
