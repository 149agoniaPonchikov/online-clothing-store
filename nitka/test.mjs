import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {createHmac,randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {DatabaseSync} from 'node:sqlite'
import {once} from 'node:events'
import vm from 'node:vm'
const dir=mkdtempSync(tmpdir()+'/nitka-')
const env={...process.env,DATA_DIR:dir,ORIGIN:'http://127.0.0.1:3000'}
const pw=randomUUID()
const cli=(...args)=>execFileSync(process.execPath,['server.mjs',...args],{input:pw,env,encoding:'utf8'})
let child
try{
 cli('seed')
 const secret=cli('owner','owner').trim().split(' ').at(-1)
 const key=Buffer.from([...secret].map(c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')).join('').match(/.{8}/g).map(x=>parseInt(x,2)))
 const b=Buffer.alloc(8);b.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
 const h=createHmac('sha1',key).update(b).digest()
 const code=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
 child=spawn(process.execPath,['server.mjs'],{env,stdio:['ignore','pipe','inherit']})
 await new Promise((resolve,reject)=>{
  child.once('error',reject)
  child.once('exit',()=>reject(new Error('Test server stopped. Close start-shop.cmd and check port 3000.')))
  child.stdout.once('data',resolve)
 })
 async function api(path,data,cookie='',status=200){
  const r=await fetch(env.ORIGIN+'/api/'+path,{method:data?'POST':'GET',headers:{cookie,Origin:env.ORIGIN,'Content-Type':'application/json','X-Shop':'1'},body:JSON.stringify(data)})
  const result=await r.json()
  assert.equal(r.status,status,path+' '+(result.error||r.status))
  return path==='login'?r.headers.get('set-cookie').split(';')[0]:result
 }
 const owner=await api('login',{login:'owner',password:pw,code})
 const sample={alias:'versol',markup:350,exclude:'водій',raw:`™VOJELAVI- KOZAKOVA розвантажувальна 6310
Сукня-трапеція
# 1057 (ал-коз)
Ціна опт: 750 грн.
Ціна роздріб : 1050 грн.
Розміри - 48-50, 52-54, 56-58
Водій
ЧОРНИЙ.
https://t.me/x`}
 const draft=await api('telegram-preview',sample,owner)
 assert.equal(draft.retail,1400)
 assert.equal(draft.sku,'1057-VERSOL')
 assert.equal(draft.desc,'ЧОРНИЙ.')
 assert.deepEqual(draft.sizes,['48-50','52-54','56-58'])
 assert.equal(draft.active,false)
 await api('telegram-preview',{...sample,raw:sample.raw.replace('роздріб','опт')},owner,400)
 const optOnly=await api('telegram-preview',{...sample,raw:sample.raw.replace('Ціна роздріб : 1050 грн.','')},owner)
 assert.equal(optOnly.retail,1100)
 assert.equal(optOnly.opt,850)
 console.log('PASS Telegram preview')
 const catalog=await api('catalog')
 const p=catalog.retail.find(x=>x.id==='r1')
 assert.equal(catalog.wholesale.length,6)
 const body={key:randomUUID(),name:'Тест',phone:'0000000000',city:'Київ',delivery:'Тест',comment:'',pay:'100% передоплата на картку',items:[{pid:p.id,color:'black',size:'S',qty:2,price:p.sale}]}
 await api('order',{...body,key:randomUUID(),pay:'Оплата при отриманні (післяплата)'},'',400)
 const {id}=await api('order',body)
 assert.equal((await api('order',body)).id,id)
 const inspect=new DatabaseSync(dir+'/shop.sqlite')
 assert.equal(inspect.prepare('SELECT count(*) n FROM notifications').get().n,1)
 inspect.close()
 const w=catalog.wholesale[0]
 await api('order',{...body,key:randomUUID(),items:[{pid:w.id,color:w.colors[0],size:w.sizes[0],price:w.opt,qty:1}]},'',400)
 const user={login:'worker',password:randomUUID(),active:true,perms:['calls']}
 await api('user',user,owner)
 const employee=await api('login',user)
 assert.equal((await api('view')).role,'user')
 assert.equal((await api('me',undefined,owner)).role,'admin')
 assert.equal((await api('me',undefined,employee)).role,'staff')
 await api('orders',undefined,employee,403)
 await api('work/products',undefined,employee,403)
 await api('work/users',undefined,employee,403)
 const entry=(await api('work/orders',undefined,employee))[0]
 assert.equal(entry.delivery,undefined)
 await api('work/order-update',{id,version:1,call:'Передзвонити',note:'10:00'},employee)
 await api('orders',undefined,'',401)
 await api('products',undefined,employee,403)
 await api('user',{...user,version:1,active:false,password:''},owner)
 await api('me',undefined,employee,401)
 const stock=async()=> (await api('catalog')).retail.find(x=>x.id===p.id).stock.black
 await api('order-update',{id,version:2,status:'Підтверджено'},owner)
 assert.equal(await stock(),p.stock.black-2)
 await api('order-update',{id,version:3,status:'Виконано'},owner)
 assert.equal((await api('summary',undefined,owner)).finance.unknown,1)
 await api('expenses',{id,version:4,cost:700,extra:40},owner)
 const summary=(await api('summary',undefined,owner)).finance
 assert.equal(summary.result,p.sale*2-740)
 assert.equal(summary.revenue,p.sale*2)
 assert.equal(summary.pieces,2)
 await api('order-update',{id,version:5,status:'Скасовано'},owner)
 assert.equal((await api('summary',undefined,owner)).finance.revenue,0)
 console.log('PASS prepayment, one notification per order, cost and revenue')
 assert.equal(await stock(),p.stock.black)
 const newItem=await api('product',{details:{...p,sku:'NEW',name:'Льон & бавовна'},prices:p},owner)
 await api('product',{...newItem,version:1,prices:{...p,sale:1000}},owner)
 assert.equal((await api('catalog')).retail[0].sale,1000)
 cli('backup',dir+'/copy.sqlite')
 const copy=new DatabaseSync(dir+'/copy.sqlite')
 assert.equal(copy.prepare('SELECT COUNT(*) n FROM sessions').get().n,0)
 assert.equal(copy.prepare('SELECT COUNT(*) n FROM orders').get().n,1)
 copy.close()
 console.log('PASS login, catalog, orders, duplicates, wholesale minimum, calls, permissions, revocation, stock, prices, backup')
 const {me,content}=await api('view',undefined,owner)
 assert.ok(me.roles['Менеджер'].includes('orders.write'))
 const exported=await api('export',undefined,owner)
 assert(!('users' in exported)&&!('orders' in exported))
 await api('content',{revision:content.revision,changes:{faq:[{q:'Питання',a:'Відповідь'}]}},owner)
 assert.equal((await api('view')).content.faq[0].q,'Питання')
 await api('import',{data:exported},owner)
 assert.equal((await api('view')).content.faq[0].q,content.faq[0].q)
 await api('reset',{},owner)
 assert.equal((await api('catalog')).retail.length,8)
 assert.equal((await api('summary',undefined,owner)).count,1)
 const buyer={login:'buyer@example.org',password:randomUUID(),phone:'0000000000',name:'Тест'}
 await api('register',buyer)
 const client=await api('login',buyer)
 assert.equal((await api('view',undefined,client)).me.role,'user')
 assert.equal((await api('history',undefined,client)).length,0)
 await api('order',{...body,key:randomUUID()},client)
 assert.equal((await api('history',undefined,client)).length,1)
 await api('profile',{name:'Олена',phone:'0000000000',city:'Київ',delivery:'Тест'},client)
 assert.equal((await api('view',undefined,client)).me.name,'Олена')
 await api('review',{pid:p.id,text:'Відгук',author:'Олена',rating:5},client)
 const review=(await api('view')).reviews[0]
 await api('remove-review',{id:review.id},owner)
 console.log('PASS CMS, JSON, demo reset, customer profile, order ownership, reviews')
 const oldData=await api('archive',undefined,owner)
 oldData.orders=oldData.orders.slice(0,1)
 oldData.orders[0].id='ORD-5432'
 assert.equal((await api('archive',oldData,owner)).count,1)
 assert.equal((await api('archive',oldData,owner)).count,0)
 assert.equal((await api('orders',undefined,owner))[0].legacy,'ORD-5432')
 console.log('PASS archive, duplicate archive numbers')
 const person=await api('me',undefined,client)
 assert.equal(person.role,'user')
 assert.deepEqual(person.perms,[])
 const grant={link:true,login:person.login,number:person.accountNumber,active:true,perms:['catalog','layout']}
 await api('user',grant,owner)
 await api('me',undefined,client,401)
 const worker=await api('login',buyer)
 assert.equal((await api('me',undefined,worker)).role,'staff')
 const card=(await api('work/products',undefined,worker))[0]
 const details={...card,name:'Оновлена назва'}
 await api('product',{id:card.id,version:card.version,details},worker,403)
 await api('work/product',{id:card.id,version:card.version,prices:card},worker,403)
 await api('work/product',{id:card.id,version:card.version,details},worker)
 const member=(await api('users',undefined,owner)).find(x=>x.login===buyer.login)
 await api('user',{login:buyer.login,version:member.version,perms:[],active:false},owner)
 await api('me',undefined,worker,401)
 const shopper=await api('login',buyer)
 assert.equal((await api('me',undefined,shopper)).role,'user')
 assert.equal((await api('history',undefined,shopper)).length,1)
 await api('work/products',undefined,shopper,403)
 console.log('PASS guest, sole admin, grant to existing account, employee scope and revocation')
 const els={},stub=()=>({after(){},remove(){},classList:{add(){},remove(){},toggle(){}},dataset:{},style:{},setAttribute(){},querySelector:()=>({})})
 const document={createElement:stub,querySelector:k=>els[k]??=stub(),querySelectorAll:()=>[],addEventListener(){},body:stub(),documentElement:stub()}
 const location={hash:'#shop'}
 let render
 const ctx={console,document,location,URL,addEventListener:(k,v)=>{if(k==='hashchange')render=v},setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},fetch:url=>fetch(env.ORIGIN+url,{headers:{cookie:owner}}),localStorage:{getItem:()=>JSON.stringify({cart:[{pid:p.id,color:'black',size:'S',qty:1}]}) ,setItem(){}}}
 await vm.runInNewContext(readFileSync('public/app.js','utf8'),ctx)
 assert.ok(els['#app'].innerHTML?.includes('class="card'))
 for(const [path,term] of Object.entries({'product/r1':'pview','product/w1':'revForm',cart:'checkout',checkout:'coForm',faq:'faq',promos:'cards3','page/about':'бренд',favs:'Обране',account:'profForm','admin/products':'addProdBtn','admin/orders':'ordc','admin/promos':'data-pmed','admin/pages':'faqAddForm','admin/import':'vbForm','admin/team':'data-member','admin/layout':'data-ed-foot','admin/audit':'panel','admin/reviews':'Відгуків'})){
  location.hash='#'+path;await render();assert.ok(els['#app'].innerHTML.includes(term),path)
 }
 console.log('PASS storefront and original admin templates with test DOM')
 location.hash='#admin/finance';await render()
 assert.ok(els['#app'].innerHTML.includes('Виручка'))
 location.hash='#admin/orders';await render()
 assert.ok(els['#app'].innerHTML.includes('data-cost'))
 const sampleCatalog=await api('catalog')
 const shade='shade_1234567890abcd'
 sampleCatalog.retail=Array.from({length:1002},(_,i)=>({...p,id:'large'+i,pool:'nicel',cat:'women',sub:'Костюми',sku:'084-NICEL',onRequest:true,stock:{[shade]:0},colors:[shade],customColors:{[shade]:'Бордо'},photos:['/media/tg-'+'a'.repeat(64)+'.jpg']}))
 const orig=ctx.fetch
 ctx.fetch=url=>url==='/api/catalog'?Promise.resolve({ok:true,json:async()=>sampleCatalog}):orig(url)
 location.hash='#shop'
 await vm.runInNewContext(readFileSync('public/app.js','utf8'),ctx)
 const shopHTML=els['#app'].innerHTML
 assert.equal((shopHTML.match(/<article class="card /g)||[]).length,48)
 assert.ok(shopHTML.includes('loadMore')&&shopHTML.includes('Костюми')&&shopHTML.includes('Під замовлення'))
 location.hash='#product/large0';await render()
 const html=els['#app'].innerHTML
 assert.ok(html.includes('084 | nicel')&&html.includes('Бордо')&&html.includes('/media/tg-')&&!html.includes('99 од.'))
 console.log('PASS large catalog, shades, category, on-request and photos')
}finally{
 // Wait for Windows to close the temporary SQLite files before removing the directory.
 if(child?.pid && child.exitCode===null && child.signalCode===null){
  const stopped=once(child,'close')
  child.kill()
  await stopped
 }
 try{
  rmSync(dir,{recursive:true,force:true,maxRetries:8,retryDelay:150})
 }catch(err){
  if(!['EPERM','EBUSY','EACCES','ENOTEMPTY'].includes(err.code))throw err
  console.warn('Warning: temporary test folder still locked:',dir)
 }
}
