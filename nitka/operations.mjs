export const pay='100% передоплата на картку'
const day=86400000
export function operations({run,one,all,put,audit,atomic}){
 const now=()=>Date.now()
 function alert(text){
  run('INSERT INTO notifications(stamp,message) VALUES(?,?)',now(),text)
 }
 function expire(){
  const cutoff=now()-60*day
  const live=new Set()
  for(const row of all("SELECT body,status,stamp FROM orders WHERE status!='Скасовано'")){
   const o=JSON.parse(row.body)
   if(o.legacy||row.status==='Виконано'&&Date.parse(row.stamp)<=cutoff)continue
   for(const i of o.items)live.add(i.sku.replace(/^OPT-/,''))
  }
  let count=0
  for(const r of all("SELECT body FROM products WHERE json_extract(body,'$.active')=1")){
   const p=JSON.parse(r.body)
   if(!p.pool)continue
   const key=p.sku.replace(/^OPT-/,'')
   const state=one('SELECT since FROM lifecycle WHERE sku=?',key)
   if(!state){run('INSERT OR IGNORE INTO lifecycle VALUES(?,?,0)',key,now());continue}
   if(state.since>cutoff||live.has(key))continue
   run('UPDATE lifecycle SET stopped=max(stopped,?) WHERE sku=?',now()/1000,key)
   hide(p,'idle');count++
  }
  return count
 }
 function hide(p,why){
  if(!p.active)return
  p.active=false;p.hiddenBy=why;p.version++;put(p);audit('system',why,p.sku)
 }
 function unavailable(raw,alias,stamp){
  if(!/розпродан[оі]|продано|нема[єе]? (?:в |у )?наявності|немає в наявності|нет в наличии|снят[ао]? с производства|знято з виробництва|закінчил[аио]с[ья]|товару немає|все продано|товара нет|відсутн(?:я|ій|є)|стоп продаж|закончился|закончилась|закончились|все розібрали|знято з продажу|снято с продажи|немає в продажу|відсутнє на складі/iu.test(raw))return false
  const ids=[...new Set([...raw.matchAll(/(?:#|№|арт(?:икул)?\.?|мод(?:ель)?\.?)[ :№#.–-]*([a-z0-9_-]*\d[a-z0-9_-]*)/gi)].map(m=>m[1].toUpperCase()))]
  const lines=raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  const whole=lines.some(line=>/^(?:[❌‼️!\s]*)(?:розпродано|продано|немає в наявності|нет в наличии|знято з виробництва|все продано|все розпродано)[.!❌‼️\s]*$/i.test(line))
  if(ids.length!==1||!whole&&/кольор|колір|цвет|розмір|размер|\d{2}\s*[-–]\s*\d{2}|чорн|біл[аиі]|черн|бел[ыа]|лише|тільки|только|крім|кроме|не продано|не розпродано/i.test(raw)){
   console.log('review: availability');return true
  }
  const key=ids[0]+'-'+alias.toUpperCase()
  const at=Number(stamp)||Date.now()/1000
  atomic(()=>{
   run('INSERT INTO lifecycle VALUES(?,?,?) ON CONFLICT(sku) DO UPDATE SET stopped=max(stopped,excluded.stopped)',key,now(),at)
   for(const row of all('SELECT body FROM products WHERE sku IN (?,?)',key,'OPT-'+key)){
    const p=JSON.parse(row.body)
    if(p.pool===alias&&(p.posted||0)<=at)hide(p,'sold')
   }
  })
  console.log('availability',key)
  return true
 }
 function booked(id,items,total){
  let cost=0
  for(const item of items){
   const row=one('SELECT cost FROM purchase WHERE pid=?',item.pid)
   if(!row){cost=null;break}
   cost+=row.cost*item.qty
  }
  run('INSERT INTO expenses VALUES(?,?,0,0)',id,cost)
  alert('7km style · Нове замовлення №'+id+'\n'+items.reduce((s,i)=>s+i.qty,0)+' шт. · '+total+' грн\n'+items.slice(0,6).map(i=>i.sku+' × '+i.qty).join('\n')+'\nПеревірте наявність і надішліть реквізити.')
 }
 function finance(){
  const f={completed:0,pieces:0,revenue:0,cost:0,extra:0,result:0,unknown:0,estimated:0,cancelled:0,open:0,retail:0,wholesale:0}
  for(const o of all('SELECT body,status,cost,extra,confirmed FROM orders LEFT JOIN expenses USING(id)')){
   const b=JSON.parse(o.body)
   if(b.legacy)continue
   if(o.status==='Скасовано'){f.cancelled++;continue}
   if(o.status!=='Виконано'){f.open++;continue}
   f.completed++;f.revenue+=b.total
   for(const i of b.items){f.pieces+=i.qty;f[i.mode==='wholesale'?'wholesale':'retail']+=i.qty*i.price}
   if(o.cost==null){f.unknown++;continue}
   if(!o.confirmed)f.estimated++
   f.cost+=o.cost;f.extra+=o.extra
   f.result+=b.total-o.cost-o.extra
  }
  return f
 }
 return {booked,unavailable,expire,finance,alert}
}
