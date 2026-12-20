// Temporary, read-only storefront. No access to SQLite, profiles or owner sessions.
import {createServer} from 'node:http'
import {isIPv4} from 'node:net'
import {networkInterfaces} from 'node:os'
import {createInterface} from 'node:readline/promises'
function privateIP(ip){
 if(!isIPv4(ip))return false
 const [a,b]=ip.split('.').map(Number)
 return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168)
}
function addresses(interfaces){
 const found=[]
 for(const [name,items] of Object.entries(interfaces)){
  if(/hamachi|virtual|vpn|hyper-v|vethernet|tailscale|zerotier|tunnel|wireguard|docker|loopback|wsl|vmware|tap-windows/i.test(name))continue
  for(const nic of items||[]){
   if(!nic.internal&&privateIP(nic.address)&&isIPv4(nic.netmask)&&nic.netmask!=='0.0.0.0')found.push({...nic,name})
  }
 }
 return found
}
async function select(){
 if(process.argv[2]==='127.0.0.1')return {address:'127.0.0.1',netmask:'255.255.255.255'}
 const options=addresses(networkInterfaces())
 if(!options.length)throw Error('Нет адреса домашней сети. Проверьте Ethernet или Wi-Fi и запустите снова.')
 if(options.length===1)return options[0]
 console.log('Выберите подключение к тому же роутеру, что и телефон:')
 options.forEach((v,i)=>console.log((i+1)+'. '+v.name+' ('+v.address+')'))
 const rl=createInterface({input:process.stdin,output:process.stdout})
 try{
  const chosen=options[Number(await rl.question('Номер подключения: '))-1]
  if(!chosen)throw Error('Неверный номер. Запустите предпросмотр ещё раз.')
  return chosen
 }finally{rl.close()}
}
function sameNetwork(ip,host,mask){
 if(!isIPv4(ip)||(!privateIP(ip)&&ip!==host))return false
 const target=host.split('.'),bits=mask.split('.')
 return ip.split('.').every((v,i)=>(v&bits[i])===(target[i]&bits[i]))
}
let nic
try{nic=await select()}catch(e){console.error(e.message);process.exit(1)}
const host=nic.address
const origin='http://127.0.0.1:3000'
let port=3001
const get=path=>fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(6000)})
try{
 const view=await (await get('/api/view')).json()
 if(view.me!==null||!view.content)throw Error()
}catch{
 console.error('Сначала откройте start-shop.cmd. Дождитесь Listening on loopback. Затем снова запустите phone-preview.cmd.')
 process.exit(1)
}
const files=new Set(['/','/app.js','/styles.css','/api/view','/api/catalog'])
const server=createServer(async(req,res)=>{
 const fail=(code,error)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error}))}
 if(req.headers.host!==host+':'+port||!sameNetwork(req.socket.remoteAddress,host,nic.netmask))return fail(403,'Local preview only')
 const path=req.url.split('?')[0]
 if(req.method!=='GET'||(!files.has(path)&&!/^\/media\/[\w-]{1,80}\.(jpg|jpeg|png|avif|webp)$/.test(path)))return fail(403,'Режим перегляду. Надсилання даних вимкнено.')
 try{
  // Only literal public paths; never forward cookies, query strings or client headers.
  if(path==='/')console.log('Получен запрос на открытие витрины.')
  const src=await get(path)
  if(!src.ok)return fail(src.status,'Спробуйте оновити сторінку')
  for(const h of ['content-type','content-security-policy','x-content-type-options','referrer-policy','permissions-policy','x-frame-options']){
   if(src.headers.has(h))res.setHeader(h,src.headers.get(h))
  }
  res.setHeader('Cache-Control','no-store')
  if(path==='/api/view'){
   const v=await src.json()
   if(v.me!==null)return fail(403,'Guest preview unavailable')
   return res.end(JSON.stringify(v))
  }
  if(path==='/app.js'){
   // Prevent typing personal information in the HTTP preview.
   return res.end(`document.addEventListener('focusin',e=>{
    if(e.target.closest('form'))e.target.blur()
   },true)
   document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true)
   new MutationObserver(()=>{
    for(const f of document.querySelectorAll('form:not([data-preview])')){
     f.dataset.preview='1'
     const p=document.createElement('p')
     p.className='muted';p.textContent='Режим перегляду. Введення та надсилання даних вимкнено.'
     f.prepend(p)
     for(const el of f.elements)el.disabled=true
    }
   }).observe(document.body,{subtree:true,childList:true})
   ;`+await src.text())
  }
  res.end(Buffer.from(await src.arrayBuffer()))
 }catch{fail(502,'Check start-shop.cmd on the PC')}
})
function listen(){
 server.once('error',failed)
 server.listen(port,host,async()=>{
  server.off('error',failed)
  const url='http://'+host+':'+port+'/'
  try{
   const probe=await fetch(url+'api/catalog',{signal:AbortSignal.timeout(8000)})
   if(!probe.ok||!Array.isArray((await probe.json()).retail))throw Error()
  }catch{
   console.error('Не удалось открыть каталог. Проверьте окно start-shop.cmd и перезапустите предпросмотр.')
   process.exit(1)
  }
  console.log('\nОткройте на телефоне в домашней Wi-Fi сети:\n\n   '+url+'\n')
  console.log('Каталог доступен с компьютера. Когда телефон откроет страницу, ниже появится сообщение.')
  console.log('Только просмотр. Оставьте оба окна открытыми. Остановка: Ctrl+C или через 30 минут.')
  setTimeout(()=>process.exit(0),1800000).unref()
 })
}
function failed(e){
 if(e.code==='EADDRINUSE'&&port<3010){
  server.removeAllListeners('listening')
  port++
  listen()
  return
 }
 console.error(e.code==='EADDRNOTAVAIL'?'Адрес сети изменился. Перезапустите предпросмотр.':'Ошибка запуска предпросмотра: '+e.code)
 process.exitCode=1
}
listen()
