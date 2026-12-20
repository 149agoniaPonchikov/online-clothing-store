function displaySku(s){return String(s).replace(/^OPT-(?=.+-(?:NICEL|VERSOL|GIBRAL)$)/,"").replace(/-(NICEL|VERSOL|GIBRAL)$/,(_,a)=>' | '+a.toLowerCase())}
(async()=>{
const cloneData=x=>JSON.parse(JSON.stringify(x))
function uuid(){
 if(crypto.randomUUID)return crypto.randomUUID()
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128
 return Array.from(bytes,(n,i)=>([4,6,8,10].includes(i)?'-':'')+n.toString(16).padStart(2,'0')).join('')
}
const TKEY='nitka-theme';
const MAX_CART_QTY=99;
const MAX_TOASTS=3;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('uk-UA').format(Math.round(n))+' грн';
const normPh=p=>typeof p==='string'?{src:p,alt:''}:{src:p?.src||'',alt:p?.alt||''};
const CATS=[
  {id:'women',n:'Жінкам',i:'dress',subs:['Сукні та сарафани','Блузи та сорочки','Светри та кардигани','Штани та спідниці','Верхній одяг']},
  {id:'men',n:'Чоловікам',i:'shirt',subs:['Сорочки та футболки','Худі та світшоти','Джинси та штани','Куртки та пальта','Костюми']},
  {id:'kids',n:'Дітям',i:'baby',subs:['Комбінезони','Футболки та лонгсліви','Костюми та сукні','Верхній одяг для дітей']},
  {id:'bags',n:'Сумки та рюкзаки',i:'bag',subs:['Рюкзаки міські','Сумки через плече','Шопери та тоути','Дорожні сумки']},
  {id:'home',n:'Текстиль для дому',i:'home',subs:['Постільна білизна','Пледи та покривала','Рушники','Скатертини та серветки']},
  {id:'acc',n:'Аксесуари',i:'sparkle',subs:['Шарфи та хустки','Ремені та гаманці','Головні убори','Шкарпетки та колготи']},
  {id:'sale',n:'Розпродаж',i:'tag',subs:[]}
];
const catN=id=>CATS.find(c=>c.id===id)?.n||'';
const COLORS=[["graphite", "Графіт", "#45474e"], ["chocolate", "Шоколад", "#543426"], ["marsala", "Марсала", "#753444"], ["bottle", "Пляшковий", "#145541"], ["mocha", "Мокко", "#92735d"], ["mint", "М’ята", "#a4e4cf"], ["electric", "Електрик", "#163cec"],
  ['black','Чорний','#1c1c1c'],['white','Білий','#f4f4f2'],['cream','Молочний','#efe6d5'],
  ['grey','Сірий','#8c8f94'],['navy','Темно-синій','#1f365c'],['blue','Блакитний','#6c9bd2'],
  ['red','Червоний','#c8372d'],['terracotta','Теракотовий','#c46243'],['pink','Рожевий','#df9aa8'],
  ['green','Зелений','#2e6f4e'],['olive','Оливковий','#6d7343'],['beige','Бежевий','#c8b59b'],
  ['brown','Коричневий','#6e472b'],['yellow','Гірчичний','#d9a726'],['purple','Сливовий','#5d3a66']
];
const cHex=k=>COLORS.find(c=>c[0]===k)?.[2]||"#888";
const cName=k=>COLORS.find(c=>c[0]===k)?.[1]||k;
const SIZES=['XS','S','M','L','XL','XXL'];
const STATUSES=['Новий','Підтверджено','Комплектується','Відправлено','Виконано','Скасовано'];
const STATUS_STYLE={
  'Новий':'','Підтверджено':'','Комплектується':'opt','Відправлено':'opt','Виконано':'','Скасовано':'sale'
};
const S={mode:'retail',cat:'all',sub:'',search:'',filters:{sizes:[],colors:[],maxPrice:0,onlySale:false,inStock:false},sort:'featured',promoIdx:0,favs:[],recent:[],cart:[],catalogs:{retail:[],wholesale:[]},orders:[],reviews:[]}
let me=null,staff=[],events=[],historyRows=[],stats={},desk=[],callOptions=[],imgHosts=[],before='',revision=0,loading=0,idle
const currentUser=()=>me
const isAdmin=()=>me?.role==='admin'&&me.owner===true
const isStaff=()=>me?.role==='staff'
const inDesk=seg=>(seg==='admin'&&isAdmin())||(seg==='work'&&isStaff())
const delegated=new Set(['telegram-preview','products','orders','summary','product','order-update','remove','remove-review','content'])
const visible=k=>!!me?.perms.includes(k)
const editItem=()=>visible('catalog')||visible('prices')
const createItem=()=>visible('catalog')&&visible('prices')
const labels={'orders.read':'Перегляд замовлень','orders.write':'Зміна статусу й резерв','calls':'Дзвінки','catalog':'Товари та залишки','prices':'Ціни та мінімальна партія','pages':'Сторінки й FAQ','promos':'Акції та банери','layout':'Категорії й підвал','reviews':'Модерація відгуків'}
const roleFor=u=>Object.keys(me.roles).find(k=>me.roles[k].length===u.perms.length&&me.roles[k].every(p=>u.perms.includes(p)))||''
const phSrc=p=>typeof p==='string'?p:p.src
function link(x){
 if(typeof x!=='string')return '#shop'
 if(/^#[a-zA-Z0-9_/-]*$/.test(x))return x
 try{const u=new URL(x);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
 return '#shop'
}
function isSafeUrl(x){
 if(typeof x!=='string')return false
 if(/^\/media\/[\w-]{1,80}\.(jpg|jpeg|webp|png|avif)$/.test(x)||/^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/]+={0,2}$/.test(x))return true
 try{const u=new URL(x);return u.protocol==='https:'&&imgHosts.includes(u.host)&&!u.username&&!u.password}catch{return false}
}
function notifySessionChange(){
 try{localStorage.setItem('nitka-refresh',String(Date.now()))}catch{}
}
addEventListener('storage',e=>{if(e.key==='nitka-refresh')location.reload()})
function errorMessage(e){toast(e.message||'Помилка мережі','bad')}
async function api(path,data){
 if(isStaff()&&delegated.has(path.split('?')[0]))path='work/'+path
 const r=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Shop':'1'},body:JSON.stringify(data)})
 if(r.status===401&&path!=='login'){location.replace('/#account');location.reload();throw Error('Увійдіть знову')}
 if(r.status===413)throw Error('Дані завеликі. Зменште розмір файлу або фото.')
 const result=await r.json()
 if(!r.ok)throw Error(result.error)
 if(me){clearTimeout(idle);idle=setTimeout(()=>location.reload(),1800000)}
 return result
}
async function refresh(){
 const id=++loading
 const [data,v]=await Promise.all([api('catalog'),api('view')])
 if(id!==loading)return
 applyCatalog(data)
 me=v.me;imgHosts=v.imgHosts;callOptions=v.calls
 const c=v.content;revision=c.revision
 for(const k of ['promos','pages','faq','catMeta','subDescs','footer'])S[k]=c[k]
 S.reviews=v.reviews
 S.orders=[];stats={};staff=[];events=[];desk=[];historyRows=[]
 if(me){
  clearTimeout(idle);idle=setTimeout(()=>location.reload(),1800000)
  const {seg,arg}=parseRoute()
  const [my,items,orders,summary,team,audit]=await Promise.all([
   seg==='account'?api('history'):[],
   inDesk(seg)&&editItem()?api('products'):[],
   inDesk(seg)&&(!arg||arg==='orders')&&(visible('orders.read')||visible('calls'))?api('orders?before='+before):[],
   inDesk(seg)&&visible('orders.read')?api('summary'):{},
   inDesk(seg)&&arg==='team'&&me.owner?api('users'):[],
   inDesk(seg)&&arg==='audit'&&me.owner?api('audit'):[]
  ])
  if(id!==loading)return
  historyRows=my;desk=items;desk.forEach(addShades);stats=summary;staff=team;events=audit
  S.orders=orders.map(o=>({...o,date:new Date(o.stamp).toLocaleString('uk-UA'),customer:o}))
 }
}
function paint(){
 $$('[data-bg]').forEach(el=>{
  const bg=el.dataset.bg
  if(/^#[0-9a-f]{6}$/i.test(bg)){
   el.style.setProperty('--pbg',bg)
   if(el.classList.contains('panel'))el.style.backgroundColor=bg
  }
 })
 const track=$('.ptrack')
 if(track)track.style.transform='translate3d('+(-100*S.promoIdx)+'%,0,0)'
}
async function reloadShop(){
 await refresh();render()
}
function adminTabs(){
 return [
 ['products','Товари',editItem()],
 ['finance','Статистика',me?.owner],
 ['orders','Замовлення',visible('orders.read')||visible('calls')],
 ['promos','Акції та банери',visible('promos')],
 ['pages','Сторінки й FAQ',visible('pages')],
 ['import','Імпорт · Telegram / Viber',createItem()],
 ['layout','Оформлення',visible('layout')],
 ['reviews','Відгуки',visible('reviews')],
 ['team','Команда й ролі',me?.owner],
 ['audit','Журнал',me?.owner]
 ].filter(t=>t[2])
}
function renderTeam(){
 const form=(u,index)=>`<details class="panel member" ${u.login?'':'open'}><summary>${u.login?esc(u.login)+' · '+esc(roleFor(u)||'Власні права')+(u.active?'':' · вимкнено'):index===-2?'Підключити кабінет за email':'＋ Додати працівника'}</summary>
 <form method="post" class="form" data-member="${index}">
 <div class="f2"><label class="fld">Email або логін<input class="inp" name="login" autocomplete="off" required minlength="3" maxlength="120" value="${esc(u.login)}" ${u.login?'readonly':''}></label>
 ${index===-2?'<label class="fld">Номер кабінету працівника<input class="inp" name="number" maxlength="16" minlength="16" autocomplete="off" required></label>':u.personal?'<p class="muted">Особистий кабінет. Пароль знає лише працівник.</p>':`<label class="fld">${u.login?'Новий пароль (залиште пустим, щоб не змінювати)':'Пароль від 15 символів'}<input class="inp" type="password" name="pw" autocomplete="new-password" minlength="15" maxlength="128" ${u.login?'':'required'}></label>`}</div>
 <label class="fld">Роль<select class="sel" name="role"><option value="">Власні права</option>${Object.keys(me.roles).map(k=>`<option ${roleFor(u)===k?'selected':''}>${esc(k)}</option>`).join('')}</select></label>
 <div class="permissions">${me.rights.map(k=>`<label class="chk"><input type="checkbox" name="perm" value="${esc(k)}" ${u.perms.includes(k)?'checked':''}> ${esc(labels[k])}</label>`).join('')}</div>
 <label class="chk"><input type="checkbox" name="active" ${u.active?'checked':''}> ${u.personal?'Робочий доступ (зніміть, щоб залишити тільки покупки)':'Доступ увімкнено'}</label>
 <button class="btn sm">Зберегти доступ</button></form></details>`
 return '<p class="muted note">Оберіть роль або позначте окремі права. Зміна статусу включає перегляд замовлень. Після збереження працівник має увійти знову.</p>'+form({active:true,perms:[]},-1)+'<p class="muted note">Уже є акаунт? Звірте з працівником email і номер з розділу «Мій кабінет». Не запитуйте пароль.</p>'+form({active:true,perms:[]},-2)+staff.map(form).join('')
}
function renderCalls(o){
 return `<form method="post" class="panel callrow" data-call="${o.id}"><div><b>№${o.id} · ${esc(o.name)}</b> · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a><p class="muted">${esc(o.status)} · ${esc(o.date)}</p></div>
 <select class="sel" name="call">${callOptions.map(k=>`<option ${k===o.call?'selected':''}>${esc(k)}</option>`).join('')}</select>
 <input class="inp" name="note" value="${esc(o.note)}" maxlength="500" placeholder="Коли передзвонити, результат"><button class="btn sm">Зберегти дзвінок</button></form>`
}
function moreTabs(tab){
 if(tab==='team')return renderTeam()
 if(tab==='audit')return events.map(e=>`<p class="panel note">${esc([new Date(e.stamp).toLocaleString('uk-UA'),e.actor,e.action,e.target].join(' · '))}</p>`).join('')
 if(tab==='reviews')return S.reviews.map(r=>`<div class="panel faqrow"><div><b>${esc(r.author)} · ${esc(r.rating)} / 5 · ${esc(findProdById(r.pid).prod?.name||r.pid)}</b><p>${esc(r.text)}</p></div><button class="btn danger sm" data-review="${r.id}">Видалити</button></div>`).join('')||'Відгуків поки немає.'
 if(tab==='layout')return `<div class="panel form"><h3>Категорії</h3><div class="tabs">${CATS.map(c=>`<button class="chip" data-ed-cat="${c.id}">✎ ${esc(c.n)}</button>`).join('')}</div><p>Опис підкатегорій</p><div class="tabs">${CATS.flatMap(c=>c.subs.map(x=>`<button class="chip" data-ed-cat="${c.id}" data-ed-sub="${esc(x)}">${esc(x)}</button>`)).join('')}</div><p></p><h3>Підвал сайту</h3><div class="tabs"><button class="chip" data-ed-foot="help">Контакти</button><button class="chip" data-ed-foot="pay">Способи оплати</button><button class="chip" data-ed-foot="links">Посилання й соцмережі</button><button class="chip" data-ed-foot="copy">Копірайт</button></div></div>`
 return ''
}
async function contentSave(changes){
 await api('content',{changes,revision})
 await reloadShop();toast('Збережено')
}
function field(form,name,label,value='',type='text'){
 const l=document.createElement('label');l.className='fld';l.textContent=label
 const input=document.createElement(type==='area'?'textarea':'input')
 if(type==='area')input.rows=4
 else input.type=type
 input.name=name;input.className='inp';input.value=value
 l.append(input);form.append(l);return input
}
function modal(title,build,saveFn){
 const m=document.createElement('div');m.className='modal'
 m.innerHTML='<div class="panel"><button type="button" class="mx" aria-label="Закрити">×</button><h2></h2><form method="post" class="form"></form></div>'
 m.querySelector('h2').textContent=title
 const form=m.querySelector('form')
 build(form)
 const button=document.createElement('button');button.className='btn sm';button.textContent='Зберегти';form.append(button)
 m.querySelector('button').onclick=()=>m.remove()
 m.onclick=e=>{if(e.target===m)m.remove()}
 form.onsubmit=e=>{e.preventDefault();guard(form,async()=>{await saveFn(Object.fromEntries(new FormData(form)));m.remove()})}
 document.body.append(m)
}
function editPromo(i){
 const p=S.promos[i]||{title:'Нова акція',sub:'',badge:'АКЦІЯ',cta:'До каталогу',href:'#shop',img:'',bg:'#e8f4ec',deco:'hanger',active:true}
 modal('Слайд та акція',f=>{
  for(const [k,n] of Object.entries({title:'Заголовок',sub:'Опис',badge:'Позначка',cta:'Кнопка',href:'Посилання (#shop або https://)',img:'Фото',bg:'Колір фону'}))field(f,k,n,p[k],k==='bg'?'color':'text')
  const d=document.createElement('select');d.className='sel';d.name='deco'
  for(const [key,name] of [['hanger','Вішак'],['thread','Нитка'],['box','Коробка']])d.add(new Option(name,key))
  d.value=p.deco;f.append(d)
  field(f,'light','Світлий текст','yes','checkbox').checked=p.light
 },v=>{
  const promos=S.promos.slice()
  promos[i]={...p,...v,light:!!v.light}
  return contentSave({promos})
 })
}
function editFooter(k){
 const footer=cloneData(S.footer)
 const fields={help:{helpTitle:'Заголовок',helpSub:'Опис',phone:'Телефон',email:'Email'},copy:{copy:'Копірайт'},pay:{payments:'Способи оплати через кому'},links:{cols:'Колонки та посилання (JSON)',socials:'Соцмережі (JSON)'}}[k]
 modal('Підвал сайту',f=>{
  for(const [key,n] of Object.entries(fields))field(f,key,n,k==='links'?JSON.stringify(footer[key],null,2):k==='pay'?footer.payments.join(', '):footer[key],k==='links'?'area':'text')
 },v=>{
  for(const key of Object.keys(fields))footer[key]=k==='links'?parseJson(v[key]):k==='pay'?v[key].split(',').map(x=>x.trim()).filter(Boolean):v[key]
  return contentSave({footer})
 })
}
function editCategory({edCat:id,edSub:sub}){
 const k=id+'::'+sub
 modal(sub||catN(id),f=>field(f,'desc','Опис',sub?S.subDescs[k]:S.catMeta[id]?.desc,'area'),v=>contentSave(sub?{subDescs:{...S.subDescs,[k]:v.desc}}:{catMeta:{...S.catMeta,[id]:{desc:v.desc}}}))
}
function parseJson(s){try{return JSON.parse(s)}catch{throw Error('Перевірте формат JSON')}}
async function guard(el,fn){
 if(el.dataset.busy)return
 el.dataset.busy='1'
 const btn=el.tagName==='FORM'?el.querySelector('button[type=submit],button:not([type])'):el
 if(btn)btn.disabled=true
 try{await fn()}catch(e){
  const err=el.querySelector('#authErr')
  if(err){err.hidden=false;err.textContent=e.message}
  else errorMessage(e)
 }finally{delete el.dataset.busy;if(btn)btn.disabled=false}
}
let pending=false,attempt=null;
const save=()=>{try{
 const {cart,mode,recent,favs}=S;
 localStorage.setItem('nitka-cart-v3',JSON.stringify({cart,mode,recent,favs}));
}catch{}};
function restore(){
 try{
  const raw=localStorage.getItem('nitka-cart-v3');
  if(!raw||raw.length>50000)return;
  const d=JSON.parse(raw);
  S.mode=d.mode==='wholesale'?'wholesale':'retail';
  for(const k of ['favs','recent'])if(Array.isArray(d[k]))S[k]=d[k].filter(id=>allProducts().some(p=>p.id===id)).slice(0,200);
  if(Array.isArray(d.cart))for(const x of d.cart.slice(0,99)){
   const p=allProducts().find(p=>p.id===x?.pid);
   if(!p||!p.colors.includes(x.color)||!p.sizes.includes(x.size)||!Number.isInteger(x.qty)||x.qty<1||x.qty>99)continue;
   if(S.cart.some(i=>i.pid===p.id&&i.color===x.color&&i.size===x.size))continue;
   S.cart.push({pid:p.id,color:x.color,size:x.size,mode:p.mode,qty:x.qty});
  }
 }catch{}
}
const modeList=(m=S.mode)=>S.catalogs?.[m==='wholesale'?'wholesale':'retail']||[];
const allProducts=()=>[...modeList('retail'),...modeList('wholesale')];
function findProdById(id,preferredMode){
  if(preferredMode){
    const hit=modeList(preferredMode).find(x=>x.id===id);
    if(hit)return{prod:hit,mode:preferredMode};
  }
  const cur=modeList(S.mode).find(x=>x.id===id);
  if(cur)return{prod:cur,mode:S.mode};
  const r=modeList('retail').find(x=>x.id===id);
  if(r)return{prod:r,mode:'retail'};
  const w=modeList('wholesale').find(x=>x.id===id);
  if(w)return{prod:w,mode:'wholesale'};
  return{prod:null,mode:S.mode};
}

/* pricing & stock */
const colorStock=(p,color)=>p.onRequest?MAX_CART_QTY:Math.max(0,+(p?.stock?.[color]??0)||0);
const totalStock=p=>(p?.colors||[]).reduce((a,c)=>a+colorStock(p,c),0);
const isOut=p=>totalStock(p)<=0;
const hasSale=p=>!isOut(p)&&p.sale>0&&p.sale<p.retail;
const retailUnit=(p,size)=>hasSale(p)?p.sale:(+p.sizePrices?.[size]||p.retail);
const effectivePrice=(p,qty,mode=S.mode,size='')=>{
  if(mode==='wholesale')return +p.opt||retailUnit(p,size);
  return retailUnit(p,size);
};
const cardPrice=(p,mode=S.mode)=>{
  const vals=(p.sizes||[]).map(s=>+p.sizePrices?.[s]).filter(Boolean);
  const minSz=vals.length?Math.min(...vals):0;
  if(mode==='wholesale'){
    const wVal=+p.opt||minSz||p.retail;
    return{main:wVal,sub:`опт · від ${p.minOpt||1} шт${p.pool&&p.minOpt>1?' разом '+p.pool:''}`,strike:0};
  }
  if(hasSale(p))return{main:p.sale,sub:`роздріб · знижка з ${fmt(p.retail)}`,strike:p.retail};
  if(minSz&&minSz!==p.retail)return{main:minSz,sub:`роздріб від ${fmt(minSz)}`,strike:0};
  return{main:p.retail,sub:'роздрібна ціна',strike:0};
};
function formatColorStock(p,color){
  if(p.onRequest)return {cls:'',txt:'Під замовлення · наявність підтвердить менеджер'}
  const cs=colorStock(p,color);
  const cname=cName(color);
  if(cs<=0)return{cls:'out',txt:`Колір «${cname}»: немає в наявності`};
  if(cs<=5)return{cls:'low',txt:`Колір «${cname}»: залишилось мало (${cs} од.)`};
  return{cls:'',txt:`Колір «${cname}»: в наявності (${cs} од.)`};
}
function inCartColorQty(pid,color,excludeItem=null){
  return S.cart
    .filter(x=>x!==excludeItem&&x.pid===pid&&x.color===color)
    .reduce((a,b)=>a+(+b.qty||0),0);
}
function maxAddableForColor(p,color,excludeItem=null){
  const avail=colorStock(p,color);
  const alreadyColor=inCartColorQty(p.id,color,excludeItem);
  const otherCartQty=S.cart.filter(x=>x!==excludeItem).reduce((a,b)=>a+(+b.qty||0),0);
  const globalRem=Math.max(0,MAX_CART_QTY-otherCartQty);
  return Math.max(0,Math.min(avail-alreadyColor,globalRem));
}

/* product artwork / photos */
function artSvg(p,color){
  const hex=cHex(color||p.colors?.[0]||'grey');
  const stroke=hex.toLowerCase()==='#f4f4f2'||hex.toLowerCase()==='#efe6d5'?'#444':'rgba(255,255,255,.78)';
  const shapes={
    women:`<path d="M46 24h28l6 14-12 6 14 48H32l14-48-12-6z" fill="${hex}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/><path d="M46 24c0 8 28 8 28 0" fill="none" stroke="${stroke}" stroke-width="2"/>`,
    men:`<path d="M36 24h48l12 18-14 10-8-10v50H46V42l-8 10-14-10z" fill="${hex}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`,
    kids:`<circle cx="60" cy="24" r="10" fill="${hex}" stroke="${stroke}" stroke-width="2"/><path d="M40 38h40l8 14-10 6-6-8v42H48V50l-6 8-10-6z" fill="${hex}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`,
    bags:`<path d="M44 42v-6a16 16 0 0 1 32 0v6" fill="none" stroke="${stroke}" stroke-width="2.6"/><rect x="28" y="42" width="64" height="52" rx="10" fill="${hex}" stroke="${stroke}" stroke-width="2.2"/><path d="M28 58h64" stroke="${stroke}" stroke-width="1.8" opacity=".6"/>`,
    home:`<rect x="22" y="28" width="76" height="64" rx="8" fill="${hex}" stroke="${stroke}" stroke-width="2.2"/><path d="M22 48h76M46 28v64" stroke="${stroke}" stroke-width="1.8" opacity=".55"/>`,
    acc:`<path d="M32 34c18-10 38 10 56 0v48c-18 10-38-10-56 0z" fill="${hex}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>`,
    sale:`<path d="M60 20l34 34-36 36-34-34V20z" fill="${hex}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="46" cy="34" r="5" fill="#fff"/>`
  };
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(p.name)}">${shapes[p.cat]||shapes.women}</svg>`;
}
function artBox(p,color,cls='',idx=0){
  const c=color||p.colors?.[0]||'grey';
  const list=(p.photos||[]).map(normPh).filter(x=>x.src&&isSafeUrl(x.src));
  const ph=list[idx]||list[0];
  if(ph)return `<div class="artbox ph ${cls}" data-ui="0-${esc(cHex(c))}"><img src="${esc(ph.src)}" alt="${esc(ph.alt||p.name)}" loading="lazy"></div>`;
  return `<div class="artbox noph ${cls}" data-ui="0-${esc(cHex(c))}">${artSvg(p,c)}</div>`;
}
function promoArtwork(pm){
  const safeImg=pm.img&&isSafeUrl(pm.img)?pm.img:'';
  const img=safeImg?`<img class="simg" src="${esc(safeImg)}" alt="" draggable="false">`:'';
  const decos={
    hanger:`<svg class="sdeco" viewBox="0 0 180 180" aria-hidden="true"><path d="M90 36a14 14 0 1 1-14 14c0 9 14 13 14 22v8l-66 42a10 10 0 0 0 5 18h112a10 10 0 0 0 5-18L96 80" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".22"/></svg>`,
    box:`<svg class="sdeco" viewBox="0 0 180 180" aria-hidden="true"><path d="M36 62l54-26 54 26v64l-54 26-54-26z" fill="currentColor" opacity=".12"/><path d="M36 62l54 26 54-26M90 88v64" fill="none" stroke="currentColor" stroke-width="4.5" opacity=".24"/></svg>`,
    thread:`<svg class="sdeco" viewBox="0 0 180 180" aria-hidden="true"><ellipse cx="92" cy="96" rx="44" ry="34" fill="currentColor" opacity=".14"/><path d="M52 84c28 12 56-12 80 0M56 104c26 12 52-12 76 0M128 122c16 8 22 22 14 34" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".25"/></svg>`
  };
  return `${img}${decos[pm.deco]||decos.hanger}`;
}
function navIcon(name){
  const d={
    dress:'M12 3l3 4 4 1-2 5 3 8H6l3-8-2-5 4-1z',
    shirt:'M8 4h8l5 5-3 4-2-2v9H8V11l-2 2-3-4z',
    baby:'M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM7 11h10l3 4-2 2-1-2v6H7v-6l-1 2-2-2z',
    bag:'M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2',
    home:'M4 7h16v11H4zM4 12h16M10 7v11',
    sparkle:'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
    tag:'M12 3l9 9-9 9-9-9V3zM8.5 8.5h.01'
  }[name]||d?.tag;
  return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
}
function chev(){return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`}
function socIcon(name){
  const paths={
    ig:'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.5-.75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z',
    tg:'M21 4 3 11l6 2 2 6 3-3 5 4z',
    tt:'M14 4v11a4 4 0 1 1-4-4M14 4c1 3 3 4 6 4'
  };
  return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]||paths.tg}"/></svg>`;
}

/* smooth fading toasts */
function dismissToast(el){
  if(!el||el.dataset.closing)return;
  el.dataset.closing='1';
  clearTimeout(+el.dataset.timer||0);
  el.style.transition='opacity .45s ease, transform .45s ease';
  el.style.opacity='0';
  el.style.transform='translateY(-6px)';
  setTimeout(()=>el.remove(),460);
}
function toast(msg,action,onAct){
  const box=$('#toasts');
  if(!box)return;
  while(box.children.length>=MAX_TOASTS){
    box.firstElementChild.remove();
  }
  const isBad=action==='bad';
  const el=document.createElement('div');
  el.className='toast'+(isBad?' bad':'');
  el.style.opacity='0';
  el.style.transform='translateY(-6px)';
  el.style.transition='opacity .25s ease, transform .25s ease';
  el.innerHTML=`<span>${esc(msg)}</span>${action&&!isBad?`<a href="#">${esc(action)}</a>`:''}<button type="button" class="tx" aria-label="Закрити">×</button>`;
  el.querySelector('.tx').onclick=()=>dismissToast(el);
  if(action&&!isBad&&onAct)el.querySelector('a').onclick=e=>{e.preventDefault();onAct();dismissToast(el)};
  box.append(el);
  requestAnimationFrame(()=>{
    el.style.opacity='1';
    el.style.transform='translateY(0)';
  });
  const timer=setTimeout(()=>dismissToast(el),2200);
  el.dataset.timer=String(timer);
}
function setMode(m){
  if(m!=='retail'&&m!=='wholesale')return;
  S.mode=m;S.sub='';save();render();
}

/* filtering & sorting */
function filtered(){
  let list=modeList(S.mode).slice();
  if(S.cat==='sale')list=list.filter(hasSale);
  else if(S.cat!=='all')list=list.filter(p=>p.cat===S.cat);
  if(S.sub)list=list.filter(p=>p.sub===S.sub);
  const q=S.search.trim().toLowerCase();
  if(q)list=list.filter(p=>`${p.name} ${p.sku} ${catN(p.cat)} ${p.sub} ${p.desc}`.toLowerCase().includes(q));
  const f=S.filters;
  if(f.sizes.length)list=list.filter(p=>f.sizes.some(s=>p.sizes.includes(s)));
  if(f.colors.length)list=list.filter(p=>f.colors.some(c=>p.colors.includes(c)));
  if(f.maxPrice>0)list=list.filter(p=>cardPrice(p).main<=f.maxPrice);
  if(f.onlySale)list=list.filter(hasSale);
  if(f.inStock)list=list.filter(p=>!p.onRequest&&!isOut(p));
  const by={
    featured:(a,b)=>(b.isNew?1:0)-(a.isNew?1:0),
    priceAsc:(a,b)=>cardPrice(a).main-cardPrice(b).main,
    priceDesc:(a,b)=>cardPrice(b).main-cardPrice(a).main,
    newest:(a,b)=>(b.isNew?1:0)-(a.isNew?1:0)||(b.posted||0)-(a.posted||0)||b.id.localeCompare(a.id),
    name:(a,b)=>a.name.localeCompare(b.name,'uk')
  }[S.sort]||((a,b)=>(b.isNew?1:0)-(a.isNew?1:0));
  return list.sort(by);
}
const activeFilterCount=()=>{
  const f=S.filters;
  return f.sizes.length+f.colors.length+(f.maxPrice>0?1:0)+(f.onlySale?1:0)+(f.inStock?1:0);
};

/* header & category rail */
function renderHeader(){
  $('#modeTop').innerHTML=['retail','wholesale'].map(m=>`<button type="button" class="${S.mode===m?'on':''}" data-mode="${m}">${m==='retail'?'Роздріб':'Опт'}</button>`).join('');
  const qty=S.cart.reduce((s,i)=>s+i.qty,0);
  const cc=$('#cc');cc.textContent=qty;
  const u=currentUser();
  const ab=$('#accbtn');
  ab.classList.toggle('in',!!u);
  ab.querySelector('span').textContent=isAdmin()?'Адміністратор':u?'Мій кабінет':'Увійти';
  const adm=$('#admbtn');
  if(isAdmin()&&!adm){
    const template=document.createElement('template')
    template.innerHTML=`<a class="hbtn adm" href="#admin" id="admbtn"><svg class="i" viewBox="0 0 24 24"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/></svg><span>Для адміна</span></a>`
    ab.after(template.content)
  }else if(!isAdmin()&&adm)adm.remove()
  const fc=$('#fc');
  if(fc){fc.textContent=S.favs.length;fc.hidden=!S.favs.length}
  const onShop=(location.hash||'').replace(/^#/, '').split('/')[0]==='';
  const onShopRoute=!location.hash||location.hash==='#shop'||location.hash.startsWith('#shop/');
  document.body.classList.toggle('has-side',onShopRoute||onShop);
  const rail=$('#rail');
  const openCat=rail.dataset.open||'';
  rail.innerHTML=
    `<button type="button" class="chip cc ${S.cat==='all'&&!S.sub?'on':''}" data-cat="all">Усі товари</button>`+
    CATS.map(c=>c.id==='sale'
      ?`<button type="button" class="chip cc sale ${S.cat==='sale'?'on':''}" data-cat="sale">Розпродаж</button>`
      :`<button type="button" class="chip cc ${S.cat===c.id?'on':''}" data-cat="${c.id}" aria-expanded="${openCat===c.id}">${esc(c.n)}${c.subs.length?chev():''}</button>`
    ).join('')+
    `<span class="sep" aria-hidden="true"></span>`+
    `<a class="chip plain" href="#page/delivery">Доставка й оплата</a>`+
    `<a class="chip plain" href="#page/wholesale">Умови опту</a>`+
    `<a class="chip plain" href="#faq">FAQ</a>`;
  renderMega(openCat);
}
function renderMega(catId){
  const mega=$('#mega'),c=CATS.find(x=>x.id===catId);
  if(!c||!c.subs.length){mega.classList.remove('open');mega.innerHTML='';return}
  mega.innerHTML=`<div class="wrap mg"><button type="button" class="mx mgx" data-a="close-mega" aria-label="Закрити меню">×</button><div class="mgh"><h3>${esc(c.n)}</h3><p class="muted">${esc(S.catMeta[c.id]?.desc||'')}</p><button type="button" class="btn sm" data-pick-cat="${c.id}">Усі в розділі</button></div><ul class="subs">${c.subs.map(s=>{const d=S.subDescs?.[c.id+'::'+s]||'';return `<li><button type="button" class="sublink ${S.cat===c.id&&S.sub===s?'on':''}" data-pick-cat="${c.id}" data-pick-sub="${esc(s)}"><span>${esc(s)}</span>${d?`<small>${esc(d)}</small>`:''}</button></li>`}).join('')}</ul></div>`;
  mega.classList.add('open');
}

/* promo slider */
const activePromos=()=>S.promos.filter(p=>p.active!==false);
function renderPromoSlider(){
  const list=activePromos();
  if(!list.length)return '';
  const idx=((S.promoIdx%list.length)+list.length)%list.length;
  S.promoIdx=idx;
  return `<div class="promo" data-promo><div class="pv"><div class="ptrack" data-ui="1-${-idx*100}">${list.map(pm=>`<div class="slide ${pm.light?'lt':''} ${pm.img?'hasimg':''}" data-bg="${esc(pm.bg)}"><div class="stx"><h2>${esc(pm.title)}</h2><p>${esc(pm.sub)}</p>${pm.cta?`<a class="scta" href="${esc(link(pm.href))}">${esc(pm.cta)} <svg class="i" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></a>`:''}</div>${pm.badge?`<div class="sbadge">${esc(pm.badge)}</div>`:''}${promoArtwork(pm)}</div>`).join('')}</div></div>${list.length>1?`<button type="button" class="parr prev" data-pdir="-1" aria-label="Попередній слайд"><svg class="i" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button><button type="button" class="parr next" data-pdir="1" aria-label="Наступний слайд"><svg class="i" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button><div class="pdots">${list.map((_,i)=>`<button type="button" class="${i===idx?'on':''}" data-pgo="${i}" aria-label="Слайд ${i+1}"></button>`).join('')}</div>`:''}</div><div class="promo-all"><a href="#promos">Усі акції та пропозиції →</a></div>`;
}
function setPromoSlide(n){
  const list=activePromos();if(!list.length)return;
  S.promoIdx=((n%list.length)+list.length)%list.length;save();
  const track=$('.ptrack');if(track)track.style.transform=`translate3d(${-S.promoIdx*100}%,0,0)`;
  $$('.pdots button').forEach((b,i)=>b.classList.toggle('on',i===S.promoIdx));
}
let promoTimer;
function restartPromoTimer(){clearInterval(promoTimer);if(activePromos().length>1)promoTimer=setInterval(()=>setPromoSlide(S.promoIdx+1),5500)}

/* category sidebar */
function renderSidebar(){
  const adm=isAdmin();
  const curList=modeList(S.mode);
  const allCnt=curList.length,saleCnt=curList.filter(hasSale).length;
  const openId=S.cat!=='all'&&S.cat!=='sale'?S.cat:'';
  const pen=(cat,sub='')=>adm?`<button type="button" class="edpen" data-ed-cat="${cat}" data-ed-sub="${esc(sub)}" title="Редагувати опис">✎</button>`:'';
  return `<aside class="side" id="side" aria-label="Каталог категорій"><div class="sidehd"><b>Каталог (${S.mode==='wholesale'?'Опт':'Роздріб'})</b><button type="button" class="mx" id="sideClose" aria-label="Закрити">×</button></div><div class="spw"><button type="button" class="sp sp1 ${S.cat==='sale'?'on':''}" data-scat="sale"><span class="spi">%</span><span><b>Розпродаж</b><small>Знижки до −30% · ${saleCnt} од.</small></span></button></div><div class="cl"><div class="cr"><button type="button" class="ci ${S.cat==='all'&&!S.sub?'on':''}" data-scat="all">${navIcon('tag')}<span>Усі товари</span><small>${allCnt}</small></button></div>${CATS.filter(c=>c.id!=='sale').map(c=>{const cnt=curList.filter(p=>p.cat===c.id).length;const hasS=c.subs.length>0;const isOn=S.cat===c.id&&!S.sub;const isOpen=openId===c.id;return `<div class="cg ${isOpen?'open':''}"><div class="cr"><button type="button" class="ci ${isOn?'on':''}" data-scat="${c.id}">${navIcon(c.i)}<span>${esc(c.n)}</span><small>${cnt}</small></button>${pen(c.id)}${hasS?`<button type="button" class="cx" data-stoggle="${c.id}" aria-expanded="${isOpen}" aria-label="Підкатегорії ${esc(c.n)}">${chev()}</button>`:''}</div>${hasS?`<div class="cs"><div class="csin">${c.subs.map(s=>{const sc=curList.filter(p=>p.cat===c.id&&p.sub===s).length;return `<div class="cr"><button type="button" class="sub2 ${S.cat===c.id&&S.sub===s?'on':''}" data-scat="${c.id}" data-ssub="${esc(s)}"><span>${esc(s)}</span><small>${sc}</small></button>${pen(c.id,s)}</div>`}).join('')}</div></div>`:''}</div>`}).join('')}</div><div class="sidelinks"><a href="#page/delivery">Доставка й оплата</a><a href="#page/returns">Обмін і повернення</a><a href="#page/wholesale">Умови для опту</a><a href="#faq">Часті запитання</a><a href="#page/contacts">Контакти</a></div></aside><div class="sideback" id="sideback"></div>`;
}
function toggleSide(open){
  const s=$('#side'),b=$('#sideback');if(!s)return;
  const want=open!==undefined?open:!s.classList.contains('open');
  s.classList.toggle('open',want);b?.classList.toggle('open',want);
  document.body.classList.toggle('noscroll',want);
}

/* product card */
const isFav=id=>S.favs.includes(id);
function toggleFav(id){
  const i=S.favs.indexOf(id);
  if(i>=0){S.favs.splice(i,1);toast('Прибрано з обраного')}
  else{S.favs.push(id);toast('Додано до обраного','Перейти',()=>location.hash='#favs')}
  save();renderHeader();
  $$(`.favc[data-fav="${id}"]`).forEach(b=>{b.classList.toggle('on',isFav(id));b.setAttribute('aria-pressed',isFav(id))});
  const fb=$('#favDetailBtn');if(fb){fb.classList.toggle('on',isFav(id));fb.querySelector('span').textContent=isFav(id)?'В обраному':'Додати в обране'}
}
function card(p,idx=0,opts={}){
  const cp=cardPrice(p);if(p.onRequest)cp.sub='Під замовлення · '+cp.sub;const out=isOut(p),adm=isAdmin(),fav=isFav(p.id);
  const phs=(p.photos||[]).map(normPh).filter(x=>x.src&&isSafeUrl(x.src));
  const ci=Math.min(Math.max(+opts.cidx||0,0),Math.max(phs.length-1,0));
  const multi=phs.length>1;
  return `<article class="card ${multi?'manual':''}" data-pid="${p.id}" data-cidx="${ci}" data-ui="3-${Math.min(idx,8)}">${adm?`<button type="button" class="edbtn" data-edit="${p.id}">✎ Редагувати</button>`:''}<button type="button" class="favc ${fav?'on':''} ${adm?'adm':''}" data-fav="${p.id}" aria-pressed="${fav}" aria-label="${fav?'Прибрати з обраного':'Додати до обраного'}"><svg viewBox="0 0 24 24"><path d="M12 20.5s-7.8-4.7-9.7-9.6C.9 7.3 3 4 6.5 4c2 0 3.7 1.1 5.5 3.2C13.8 5.1 15.5 4 17.5 4 21 4 23.1 7.3 21.7 10.9c-1.9 4.9-9.7 9.6-9.7 9.6z"/></svg></button><div class="art"><a href="#product/${p.id}">${artBox(p,p.colors[0],'',ci)}</a>${multi?`<button type="button" class="carr l" data-cdir="-1" aria-label="Попереднє фото">‹</button><button type="button" class="carr r" data-cdir="1" aria-label="Наступне фото">›</button><span class="gcnt">${ci+1}/${phs.length}</span>`:''}<a class="qv" href="#product/${p.id}">Швидкий перегляд</a></div><div class="cb"><a class="nm" href="#product/${p.id}">${esc(p.name)}</a><div class="sw">${p.colors.map(c=>`<i data-ui="0-${esc(cHex(c))}" title="${esc(cName(c))} ${p.onRequest?'під замовлення':'('+colorStock(p,c)+' од.)'}"></i>`).join('')}</div><div class="pr"><b class="${hasSale(p)?'red':''}">${fmt(cp.main)}</b>${cp.strike?`<s>${fmt(cp.strike)}</s>`:''}<span>${esc(cp.sub)}</span></div><button type="button" class="btn sm ${out?'ghost':''}" ${out?'disabled':''} data-quick-add="${p.id}">${out?'Немає в наявності':'У кошик'}</button></div></article>`;
}

/* shop view */
let shown=48,viewKey=''
function renderShop(){
  const key=JSON.stringify([S.mode,S.search,S.cat,S.sub,S.filters,S.sort])
  if(viewKey!==key){viewKey=key;shown=48}
  const list=filtered(),f=S.filters,cnt=activeFilterCount();
  const catObj=CATS.find(c=>c.id===S.cat);
  const modeLabel=S.mode==='wholesale'?'Опт':'Роздріб';
  const baseTitle=!catObj||S.cat==='all'?(S.sub||'Усі товари'):(S.sub?`${catObj.n} · ${S.sub}`:catObj.n);
  const title=`${baseTitle} (${modeLabel})`;
  const subDesc=S.sub?S.subDescs?.[S.cat+'::'+S.sub]:'';
  const desc=subDesc||(catObj&&S.cat!=='all'?S.catMeta[catObj.id]?.desc:'')||(S.mode==='wholesale'?'Окремий каталог оптових позицій та партій для бізнесу і магазинів.':'Окремий каталог роздрібних товарів із актуальними цінами та залишками.');
  const tags=[];
  if(S.search)tags.push(['search',`Пошук: «${S.search}»`]);
  f.sizes.forEach(s=>tags.push(['size:'+s,`Розмір: ${s}`]));
  f.colors.forEach(c=>tags.push(['color:'+c,`Колір: ${cName(c)}`]));
  if(f.maxPrice>0)tags.push(['maxPrice',`До ${fmt(f.maxPrice)}`]);
  if(f.onlySale)tags.push(['onlySale','Зі знижкою']);
  if(f.inStock)tags.push(['inStock','В наявності']);

  return `<div class="shoplay">${renderSidebar()}<div class="shopmain">${renderPromoSlider()}<section class="hero"><div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div><div class="modes3"><button type="button" class="mc ${S.mode==='retail'?'on':''}" data-mode="retail"><b>Роздріб</b><span>Окремий роздрібний каталог</span></button><button type="button" class="mc ${S.mode==='wholesale'?'on':''}" data-mode="wholesale"><b>Опт</b><span>Окремий оптовий каталог</span></button></div></section><div class="toolbar"><button type="button" class="btn ghost sm sidebtn" id="sidebtn">☰ Категорії</button><h2>${esc(title)}<small>${list.length} од.</small></h2><button type="button" class="btn ghost sm" id="ftoggle">Фільтри${cnt?` (${cnt})`:''}</button><select class="sel" id="sort" aria-label="Сортування"><option value="featured" ${S.sort==='featured'?'selected':''}>Популярні</option><option value="priceAsc" ${S.sort==='priceAsc'?'selected':''}>Дешевші спочатку</option><option value="priceDesc" ${S.sort==='priceDesc'?'selected':''}>Дорожчі спочатку</option><option value="newest" ${S.sort==='newest'?'selected':''}>Новинки</option><option value="name" ${S.sort==='name'?'selected':''}>За назвою (А–Я)</option></select></div><div class="fpanel" id="fpanel"><div class="fin"><div class="fgrid"><div><h4>Розмір</h4><div class="row">${SIZES.map(s=>`<button type="button" class="sz ${f.sizes.includes(s)?'on':''}" data-fsize="${s}">${s}</button>`).join('')}</div></div><div><h4>Колір</h4><div class="row">${COLORS.map(([k,n,hex])=>`<button type="button" class="dot ${f.colors.includes(k)?'on':''}" data-fcol="${k}" data-ui="4-${hex}" title="${n}" aria-label="${n}"></button>`).join('')}</div></div><div><h4>Максимальна ціна, грн</h4><input class="inp" type="number" min="0" step="50" id="fmax" value="${f.maxPrice||''}" placeholder="Наприклад, 1500"></div><div><h4>Наявність та акції</h4><div class="row" data-ui="5"><label class="chk"><input type="checkbox" id="fsale" ${f.onlySale?'checked':''}> Тільки зі знижкою</label><label class="chk"><input type="checkbox" id="fstock" ${f.inStock?'checked':''}> Лише в наявності</label>${cnt?`<button type="button" class="lnk" id="freset">Скинути всі фільтри</button>`:''}</div></div></div></div></div><div class="act">${tags.map(([k,l])=>`<button type="button" class="tag" data-rmtag="${esc(k)}">${esc(l)} <i>×</i></button>`).join('')}</div>${list.length?`<div class="grid">${list.slice(0,shown).map((p,i)=>card(p,i)).join('')}</div>${list.length>shown?'<button type="button" id="loadMore" class="btn">Показати ще</button>':''}`:`<div class="empty"><p>За обраними умовами товарів у вкладці «${esc(modeLabel)}» не знайдено.</p><button type="button" class="btn ghost sm" data-ui="6" id="freset2">Скинути фільтри</button></div>`}${renderRecent()}</div></div>`;
}

/* product detail view */
function renderProduct(id){
  const{prod:p,mode:pMode}=findProdById(id);
  if(!p)return `<div class="empty"><p>Товар не знайдено.</p><a class="btn sm" data-ui="6" href="#shop">Повернутися до каталогу</a></div>`;
  if(!S.recent.includes(p.id)){S.recent=[p.id,...S.recent.filter(x=>x!==p.id)].slice(0,10);save()}
  const firstInStock=p.colors.find(c=>colorStock(p,c)>0);
  const color=firstInStock||p.colors[0]||'black',size=p.sizes[0]||'M';
  const stkInfo=formatColorStock(p,color);
  const canAdd=maxAddableForColor(p,color)>0;
  const unitPrice=effectivePrice(p,1,pMode,size);
  
    const revs=S.reviews.filter(r=>r.pid===p.id);
  const rel=modeList(pMode).filter(x=>x.id!==p.id&&x.cat===p.cat).slice(0,4);
  const phs=(p.photos||[]).map(normPh).filter(x=>x.src&&isSafeUrl(x.src));
  const fav=isFav(p.id);
  const specs=[
    ['Артикул',displaySku(p.sku)],
    ['Розділ каталогу',pMode==='wholesale'?'Опт':'Роздріб'],
    ['Категорія',catN(p.cat)+(p.sub?` · ${p.sub}`:'')],
    ['Доступні розміри',p.sizes.join(', ')],
    ['Кольори та залишки',p.colors.map(c=>`<span class="spc"><i class="dot" data-ui="7-${esc(cHex(c))}"></i>${esc(cName(c))} ${p.onRequest?'під замовлення':'('+colorStock(p,c)+' од.)'}</span>`).join('')]
  ];

  return `<div class="crumbs"><a href="#shop">Каталог</a><span>/</span><a href="#shop/${p.cat}">${esc(catN(p.cat))}</a>${p.sub?`<span>/</span><span>${esc(p.sub)}</span>`:''}<span>/</span><span>${esc(p.name)}</span></div><div class="pg" id="pview" data-pid="${p.id}" data-pmode="${pMode}" data-color="${color}" data-size="${size}" data-qty="1" data-pidx="0"><div class="gal"><div class="gmain">${artBox(p,color,'',0)}${phs.length>1?`<button type="button" class="garr l" id="gprev" aria-label="Попереднє фото">‹</button><button type="button" class="garr r" id="gnext" aria-label="Наступне фото">›</button><span class="gcnt" id="gcnt">1/${phs.length}</span>`:''}</div>${phs.length>1?`<div class="thumbs">${phs.map((ph,i)=>`<button type="button" class="tb ${i===0?'on':''}" data-gthumb="${i}">${artBox(p,color,'',i)}</button>`).join('')}</div>`:''}</div><div class="pinfo"><div data-ui="8"><div><div class="muted" data-ui="9">Артикул: ${esc(displaySku(p.sku))} · ${pMode==='wholesale'?'Опт':'Роздріб'}</div><h1>${esc(p.name)}</h1></div>${isAdmin()?`<button type="button" class="btn ghost sm" data-edit="${p.id}" data-emode="${pMode}">✎ Редагувати</button>`:''}</div><div class="stk ${stkInfo.cls}" id="pstk">${esc(stkInfo.txt)}</div><p>${esc(p.desc)}</p><div><div class="lbl">Колір: <b id="pcolname">${esc(cName(color))}</b></div><div class="row" data-ui="10">${p.colors.map(c=>{const cs=colorStock(p,c);return `<button type="button" class="dot ${c===color?'on':''} ${cs<=0?'soldout':''}" data-pcol="${c}" data-ui="0-${esc(cHex(c))}" title="${esc(cName(c))} ${p.onRequest?'під замовлення':'('+cs+' од.)'}" aria-label="${esc(cName(c))} ${p.onRequest?'під замовлення':'('+cs+' од.)'}"></button>`}).join('')}</div></div><div><div class="lbl">Розмір <a href="#sizetbl">Розмірна сітка</a></div><div class="row" data-ui="11">${p.sizes.map(s=>{const sp=+p.sizePrices?.[s];return `<button type="button" class="sz ${s===size?'on':''}" data-psize="${s}">${s}${sp?`<small>${fmt(sp)}</small>`:''}</button>`}).join('')}</div></div><div><div class="lbl">Ціна (${pMode==='wholesale'?'Опт':'Роздріб'})</div><div class="tiers"><div class="tier on"><b class="${hasSale(p)?'red':''}" id="tprice">${fmt(unitPrice)}</b><span>${pMode==='wholesale'?'Мінімум '+p.minOpt+(p.pool?' шт. сумарно для '+p.pool:' шт. на модель'):'Роздрібна позиція'}</span><em>${hasSale(p)?`Знижка з ${fmt(p.retail)}`:'Актуальна ціна'}</em></div></div></div><div class="hint" id="phint" ${colorStock(p,color)>0?'hidden':''}>Обраного кольору зараз немає в наявності — оберіть інший колір.</div><div class="buy"><div class="qty"><button type="button" id="qminus" aria-label="Зменшити">−</button><span id="pqty">1</span><button type="button" id="qplus" aria-label="Збільшити" ${!canAdd?'disabled':''}>+</button></div><button type="button" class="btn" id="padd" ${!canAdd?'disabled':''} data-ui="12">${colorStock(p,color)<=0?'Немає в наявності':!canAdd?'Ліміт кольору в кошику':`Додати в кошик · <span id="ptot">${fmt(unitPrice)}</span>`}</button></div><div class="pacts"><button type="button" class="favbtn ${fav?'on':''}" id="favDetailBtn" data-fav="${p.id}" aria-pressed="${fav}"><svg viewBox="0 0 24 24"><path d="M12 20.5s-7.8-4.7-9.7-9.6C.9 7.3 3 4 6.5 4c2 0 3.7 1.1 5.5 3.2C13.8 5.1 15.5 4 17.5 4 21 4 23.1 7.3 21.7 10.9c-1.9 4.9-9.7 9.6-9.7 9.6z"/></svg><span>${fav?'В обраному':'Додати в обране'}</span></button></div></div></div><section class="blk"><h2>Характеристики</h2><div class="tbl"><table class="spt"><tbody>${specs.map(([k,v])=>`<tr><th>${esc(k)}</th><td>${k==='Кольори та залишки'?v:esc(v)}</td></tr>`).join('')}</tbody></table></div></section><section class="blk" id="sizetbl"><h2>Розмірна сітка</h2><div class="tbl"><table><thead><tr><th>Розмір</th><th>Груди, см</th><th>Талія, см</th><th>Стегна, см</th></tr></thead><tbody>${p.sizeTable.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section><section class="blk"><h2>Відгуки покупців (${revs.length})</h2><div class="rvgrid"><div>${revs.length?revs.map(r=>`<div class="panel" data-orig="0"><div data-orig="1"><b>${esc(r.author)}</b><span class="muted" data-orig="2">${esc(r.date)}</span></div><div class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</div><p data-orig="3">${esc(r.text)}</p></div>`).join(''):'<p class="muted">Поки що відгуків немає — залиште перший.</p>'}</div><form method="post" class="panel form" id="revForm"><h3>Залишити відгук</h3><div class="fld"><label>Ваше ім’я</label><input class="inp" name="author" maxlength="80" required placeholder="Наприклад, Марія"></div><div class="fld"><label>Оцінка</label><select class="sel" name="rating"><option value="5">★★★★★ — Відмінно</option><option value="4">★★★★☆ — Добре</option><option value="3">★★★☆☆ — Нормально</option><option value="2">★★☆☆☆ — Слабко</option><option value="1">★☆☆☆☆ — Погано</option></select></div><div class="fld"><label>Коментар</label><textarea class="inp" rows="3" name="text" required maxlength="2000" placeholder="Як сіла річ, якість тканини, доставка…"></textarea></div><button type="submit" class="btn sm" id="revSubmit">Надіслати відгук</button></form></div></section>${rel.length?`<section class="blk"><h2>Схожі моделі</h2><div class="grid">${rel.map((x,i)=>card(x,i)).join('')}</div></section>`:''}${renderRecent()}`;
}

/* cart & checkout */
function addToCart(pid,color,size,qty=1,preferredMode){
  const{prod:p,mode:pMode}=findProdById(pid,preferredMode);
  if(!p)return false;
  const c=color||p.colors.find(x=>colorStock(p,x)>0)||p.colors[0]||'black';
  const s=size||p.sizes[0]||'M';
  const avail=colorStock(p,c);
  if(avail<=0){toast(`Колір «${cName(c)}» закінчився`,'bad');return false}
  const ex=S.cart.find(i=>i.pid===pid&&i.color===c&&i.size===s);
  const maxAdd=maxAddableForColor(p,c,ex)-(ex?.qty||0);
  if(maxAdd<=0){
    const curInColor=inCartColorQty(pid,c);
    if(curInColor>=avail)toast(`Досягнуто ліміт кольору «${cName(c)}» (${avail} од.)`,'bad');
    else toast(`Досягнуто максимальний ліміт кошика (${MAX_CART_QTY} од.)`,'bad');
    return false;
  }
  const addQty=Math.min(Math.max(1,+qty||1),maxAdd);
  if(ex){ex.qty+=addQty;ex.mode=pMode}
  else S.cart.push({pid,mode:pMode,color:c,size:s,qty:addQty});
  save();renderHeader();
  const cb=$('#cartbtn');cb?.classList.remove('bump');void cb?.offsetWidth;cb?.classList.add('bump');
  if((location.hash||'')==='#cart')render();
  else location.hash='#cart';
  return true;
}
function cartTotals(){
  let retailSum=0,actualSum=0,count=0;
  const rows=S.cart.map(item=>{
    const{prod:p,mode:pMode}=findProdById(item.pid,item.mode);
    if(!p)return null;
    const availColor=colorStock(p,item.color);
    const unit=effectivePrice(p,item.qty,pMode,item.size);
    const rUnit=retailUnit(p,item.size);
    const lineTotal=unit*item.qty;
    retailSum+=rUnit*item.qty;actualSum+=lineTotal;count+=item.qty;
    return{...item,p,pMode,availColor,unit,rUnit,lineTotal};
  }).filter(Boolean);
  return{rows,count,retailSum,actualSum,savings:Math.max(0,retailSum-actualSum)};
}
function renderCart(){
  const{rows,count,retailSum,actualSum,savings}=cartTotals();
  if(!rows.length)return `<div class="empty"><h2>Кошик порожній</h2><p data-ui="13">Оберіть товари у вкладці «Роздріб» або «Опт», щоб оформити замовлення.</p><div data-ui="14"><a class="btn" href="#shop">Продовжити покупки</a></div></div>`;
  return `<div class="chd"><h1>Кошик <small class="muted" data-ui="15">(${count} од. / ліміт ${MAX_CART_QTY})</small></h1><div class="cacts"><a class="btn ghost sm" href="#shop">← Продовжити покупки</a><button type="button" class="clr" id="clearCart"><span>×</span> Очистити кошик</button></div></div><div class="two"><div>${rows.map(r=>{const canInc=maxAddableForColor(r.p,r.color,S.cart.find(x=>x.pid===r.pid&&x.color===r.color&&x.size===r.size))>0;return `<div class="line" data-ckey="${r.pid}|${r.color}|${r.size}"><a class="th" href="#product/${r.p.id}">${artBox(r.p,r.color)}</a><div><a class="nm" href="#product/${r.p.id}">${esc(r.p.name)}</a><div class="meta"><span>Розмір: <b>${esc(r.size)}</b></span><span>Колір: <b>${esc(cName(r.color))}</b></span><span>${r.p.onRequest?'Під замовлення':'Ліміт кольору: '+r.availColor+' од.'}</span><span>${fmt(r.unit)} / шт</span><span class="pill ${r.pMode==='wholesale'?'opt':''}">${r.pMode==='wholesale'?'Опт':'Роздріб'}</span>${r.pMode==='retail'&&hasSale(r.p)?'<span class="pill sale">Знижка</span>':''}</div></div><div class="rt"><b>${fmt(r.lineTotal)}</b><div class="qty"><button type="button" class="cqty" data-d="-1">−</button><span>${r.qty}</span><button type="button" class="cqty" data-d="1" ${!canInc?'disabled':''}>+</button></div><button type="button" class="x crem">Видалити</button></div></div>`}).join('')}</div><aside class="panel sticky sum"><h3>Разом</h3><div><span>Товари (${count} од.)</span><span>${fmt(retailSum)}</span></div>${savings>0?`<div><span>Знижка</span><span data-ui="16">−${fmt(savings)}</span></div>`:''}<div><span>Доставка</span><span class="muted">За тарифами перевізника</span></div><div class="tot"><span>До сплати</span><span>${fmt(actualSum)}</span></div><a class="btn" href="#checkout">Оформити замовлення</a><a class="btn ghost sm" href="#shop">Продовжити покупки</a></aside></div>`;
}
function renderCheckout(){
  const{rows,count,actualSum}=cartTotals();
  if(!rows.length)return renderCart();
  
  const isOptOrder=rows.some(r=>r.pMode==='wholesale');
  return `<h1>Оформлення замовлення</h1>${rows.some(r=>r.p.onRequest)?'<p>Товари під замовлення. Менеджер уточнить наявність до оплати.</p>':''}<p class="muted" data-ui="17">Режим: <b>${isOptOrder?'Оптове / змішане замовлення':'Роздрібне замовлення'}</b></p><div class="two"><form method="post" class="panel form" id="coForm"><div role="alert" id="coErr" class="err" hidden></div><div class="f2"><div class="fld"><label>Ім’я та прізвище *</label><input class="inp" name="name" minlength="2" maxlength="100" value="${esc(me?.name||'')}" required placeholder="Олена Коваленко"></div><div class="fld"><label>Телефон *</label><input class="inp" name="phone" maxlength="32" type="tel" value="${esc(me?.phone||'')}" required placeholder="+380671234567"></div></div><div class="f2"><div class="fld"><label>Місто *</label><input class="inp" name="city" maxlength="100" value="${esc(me?.city||'')}" required placeholder="Київ"></div><div class="fld"><label>Спосіб оплати</label><select class="sel" name="pay"><option>100% передоплата на картку</option></select><small>Реквізити надасть менеджер після підтвердження наявності.</small></div></div><div class="fld"><label>Спосіб доставки та відділення / адреса *</label><input class="inp" name="delivery" maxlength="250" value="${esc(me?.delivery||'')}" required placeholder="Нова Пошта, відділення №24"></div><div class="fld"><label>Коментар до замовлення</label><textarea class="inp" rows="2" name="comment" maxlength="700" placeholder="Побажання щодо кольору, часу дзвінка або реквізитів"></textarea></div><button type="submit" class="btn">Надіслати заявку · ${fmt(actualSum)}</button></form><aside class="panel sum"><h3>Ваше замовлення (${count} од.)</h3>${rows.map(r=>`<div><span>${esc(r.p.name)} (${esc(r.size)}, ${esc(cName(r.color))}) × ${r.qty}</span><b>${fmt(r.lineTotal)}</b></div>`).join('')}<div class="tot"><span>Разом</span><span>${fmt(actualSum)}</span></div></aside></div>`;
}
async function submitCheckout(form){
  const fd=new FormData(form);
  const name=String(fd.get('name')||'').trim(),phone=String(fd.get('phone')||'').trim(),city=String(fd.get('city')||'').trim(),delivery=String(fd.get('delivery')||'').trim(),pay=String(fd.get('pay')||''),comment=String(fd.get('comment')||'').trim();
  const err=$('#coErr');
  form.querySelectorAll('.bad').forEach(x=>x.classList.remove('bad'));
  const bads=[];
  if(!name)bads.push(['name','Вкажіть ім’я']);
  if(phone.replace(/\D/g,'').length<9)bads.push(['phone','Вкажіть коректний номер телефону']);
  if(!city)bads.push(['city','Вкажіть місто']);
  if(!delivery)bads.push(['delivery','Вкажіть відділення або адресу доставки']);
  if(bads.length){
    bads.forEach(([f])=>{const el=form.elements[f];if(el)el.classList.add('bad')});
    err.textContent=bads.map(x=>x[1]).join('. ');err.hidden=false;return;
  }
  const{rows,actualSum}=cartTotals();
  if(!rows.length)return;
  for(const r of rows){
    const avail=colorStock(r.p,r.color);
    const sameColorTotal=rows.filter(x=>x.p.id===r.p.id&&x.color===r.color).reduce((a,b)=>a+b.qty,0);
    if(sameColorTotal>avail){
      err.textContent=`Для «${r.p.name}» (${cName(r.color)}) доступно лише ${avail} од.`;
      err.hidden=false;return;
    }
  }
  for(const row of rows){
    if(row.pMode==='wholesale'&&rows.filter(r=>r.pMode==='wholesale'&&(row.p.pool?r.p.pool===row.p.pool:r.p.id===row.p.id)).reduce((sum,r)=>sum+r.qty,0)<row.p.minOpt){
      err.textContent=(row.p.pool||row.p.name)+' • мінімум '+row.p.minOpt+' шт.';err.hidden=false;return;
    }
  }
  const items=rows.map(r=>({pid:r.p.id,color:r.color,size:r.size,qty:r.qty,price:r.unit}));

  if(pending)return;
  const payload=JSON.stringify({name,phone,city,delivery,pay,comment,items});
  if(attempt?.payload!==payload)attempt={payload,key:uuid()};
  pending=true;
  const btn=form.querySelector('button[type=submit]');
  btn.disabled=true;err.hidden=true;
  try{
    const res=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json','X-Shop':'1'},body:JSON.stringify({...JSON.parse(payload),key:attempt.key})});
    const d=await res.json();
    if(!res.ok){err.textContent=d.error;err.hidden=false;return}
    if(!Number.isSafeInteger(d.id))throw Error();
    S.cart=[];save();attempt=null;
    location.hash='#sent/'+d.id;
  }catch{err.hidden=false;err.textContent='Немає підтвердження. Повторіть без зміни даних на цій сторінці.'}
  finally{pending=false;btn.disabled=false}
}
function renderAccount(){
  const u=currentUser();
  if(!u)return `<div class="two"><form method="post" class="panel form" id="loginForm"><h2>Вхід до кабінету</h2><div id="authErr" class="err" hidden></div><div class="fld"><label>Email або логін</label><input class="inp" autocomplete="username" name="email" maxlength="120" required></div><div class="fld"><label>Пароль</label><input class="inp" type="password" name="pass" autocomplete="current-password" maxlength="128" required></div><div class="fld"><label>Код з автентифікатора (лише власник)</label><input class="inp" autocomplete="one-time-code" name="code" inputmode="numeric" maxlength="6"></div><button type="submit" class="btn">Увійти</button></form><form method="post" class="panel form" id="regForm"><h2>Реєстрація</h2><div class="fld"><label>Ім’я та прізвище</label><input class="inp" name="name" required placeholder="Ваше ім’я"></div><div class="fld"><label>Email</label><input class="inp" type="email" name="email" maxlength="120" required placeholder="you@example.com"></div><div class="fld"><label>Телефон</label><input class="inp" name="phone" placeholder="+380..."></div><div class="fld"><label>Пароль</label><input class="inp" type="password" name="pass" required autocomplete="new-password" minlength="15" maxlength="128"></div><button type="submit" class="btn ghost">Створити акаунт</button></form></div>`;
  const myOrders=historyRows;
  return `<div class="chd"><div><h1>${esc(u.name)}</h1><p class="muted">${esc(u.email)} · ${esc(u.roleLabel)}</p>${u.accountNumber?`<small class="muted">Номер кабінету · ${esc(u.accountNumber)}</small>`:''}</div><div data-orig="4">${isAdmin()?'<a class="btn sm" href="#admin">Адмін-панель</a>':isStaff()?'<a class="btn sm" href="#work">Робочий кабінет</a>':''}<button type="button" class="btn ghost sm" id="logoutBtn">Вийти</button></div></div><div class="two"><form method="post" class="panel form" id="profForm"><h3>Контактні дані</h3><div class="fld"><label>Ім’я</label><input class="inp" name="name" value="${esc(u.name)}"></div><div class="fld"><label>Телефон</label><input class="inp" name="phone" value="${esc(u.phone||'')}"></div><div class="fld"><label>Місто</label><input class="inp" name="city" value="${esc(u.city||'')}"></div><div class="fld"><label>Доставка за замовчуванням</label><input class="inp" name="delivery" value="${esc(u.delivery||'')}"></div><button type="submit" class="btn sm">Зберегти профіль</button></form><div class="panel"><h3>Замовлення (${myOrders.length})</h3>${myOrders.length?myOrders.map(o=>`<div data-orig="5"><div data-orig="1"><b>${esc(o.id)}</b><span class="pill ${STATUS_STYLE[o.status]||''}">${esc(o.status)}</span></div><div class="muted" data-orig="2">${esc(o.date)} · ${fmt(o.total)}</div></div>`).join(''):'<p class="muted" data-orig="6">Замовлень ще немає.</p>'}</div></div>`;
}
function costs(o){
 if(!me?.owner||o.legacy)return ''
 const c=o.expenses||{}
 return `<details class="member"><summary>Витрати · ${c.confirmed?'внесено':c.cost==null?'потрібна закупівельна сума':'попередня оцінка'}</summary>
 <form class="form" data-cost="${o.id}"><div class="f2">
 <label>Закупівля за все замовлення, грн<input class="inp" required type="number" name="cost" min="0" max="999999999" value="${c.cost??''}"></label>
 <label>Інші витрати, грн<input class="inp" required type="number" name="extra" min="0" max="999999999" value="${c.extra??0}"></label>
 </div><p>Врахуйте доставку за власний кошт, доплати, комісії та пакування.</p><button class="btn sm">Зберегти витрати</button></form></details>`
}
function finances(f){
 if(!f)return ''
 const tiles=[['Виручка',fmt(f.revenue)],['Роздріб',fmt(f.retail)],['Опт',fmt(f.wholesale)],['Продано одиниць',f.pieces],['Закупівля',fmt(f.cost)],['Інші витрати',fmt(f.extra)],['Результат після витрат',fmt(f.result)],['Середній чек',fmt(f.completed?f.revenue/f.completed:0)]]
 return `<section class="panel"><h2>Виконані замовлення · весь період</h2>
 <p>Виконано ${f.completed} · В роботі ${f.open} · Скасовано ${f.cancelled}</p>
 <div class="stats">${tiles.map(([label,value])=>'<div><b>'+value+'</b><span>'+label+'</span></div>').join('')}</div>
 <p>У виручці враховані всі виконані замовлення магазину без архіву. Результат обчислено для ${f.completed-f.unknown} із ${f.completed} замовлень з відомою або оціненою закупівлею.</p>
 <p>Попередня оцінка за ціною постачальника · ${f.estimated}. Без даних про закупівлю · ${f.unknown}. Уточнюйте суми у вкладці «Замовлення» → «Витрати». Враховано лише внесені витрати.</p></section>`
}
function renderOrderCard(o){
  const st=STATUSES.includes(o.status)?o.status:'Новий';
  return `<div class="panel ordc" data-ordcard="${esc(o.id)}"><header><div><b>${esc(o.id)}</b>${o.legacy?' · Архів '+esc(o.legacy)+' (без резерву)':''} · <span class="muted">${esc(o.date)}</span> · <b>${fmt(o.total)}</b></div><div data-orig="7"><span class="pill ${STATUS_STYLE[st]||''}" data-ostbadge>${esc(st)}</span><select class="sel ost" ${visible('orders.write')?'':'hidden'} data-oid="${esc(o.id)}">${STATUSES.map(s=>`<option value="${esc(s)}" ${st===s?'selected':''}>${esc(s)}</option>`).join('')}</select></div></header><div class="muted" data-orig="8">${esc(o.customer.name)} · ${esc(o.customer.phone)} · ${esc(o.customer.city)} (${esc(o.customer.delivery)}) · ${esc(o.customer.pay)} · ${esc(o.customer.comment)} · ${esc(o.call)} ${esc(o.note)}</div><div class="tbl"><table><thead><tr><th>Артикул</th><th>Назва</th><th>Колір / Розмір</th><th>К-сть</th><th>Ціна</th></tr></thead><tbody>${o.items.map(i=>`<tr><td>${esc(i.sku)}</td><td>${esc(i.name)}</td><td>${esc(cName(i.color))} / ${esc(i.size)}</td><td>${i.qty}</td><td>${fmt(i.price)}</td></tr>`).join('')}</tbody></table></div>${costs(o)}</div>`;
}
function renderAdmin(tab='products'){
  if(!inDesk(parseRoute().seg))return renderAccount()
  const curList=(editItem()?desk:allProducts()).filter(p=>p.mode===S.mode);
  const modeLabel=S.mode==='wholesale'?'Опт':'Роздріб';
  const revenue=stats.total??0;
  const lowStock=curList.filter(p=>totalStock(p)<=5).length;
  const tabs=adminTabs();
  if(!tabs.length)return '<p class="panel">Власник ще не надав прав доступу.</p>'
  if(!tabs.some(t=>t[0]===tab))tab=tabs[0][0]
  let body=tab==='finance'?finances(stats.finance):moreTabs(tab);
  if(tab==='products'){
    body=`<div data-orig="10"><div data-orig="11"><h3>Товари (${curList.length})</h3><div class="modes"><button type="button" class="${S.mode==='retail'?'on':''}" data-mode="retail">Роздріб (${modeList('retail').length})</button><button type="button" class="${S.mode==='wholesale'?'on':''}" data-mode="wholesale">Опт (${modeList('wholesale').length})</button></div></div><button type="button" class="btn sm" id="addProdBtn" ${createItem()?'':'hidden'}>+ Додати товар у «${esc(modeLabel)}»</button></div><div class="tbl"><table><thead><tr><th>Товар</th><th>Артикул</th><th>Категорія</th><th>Ціна (${esc(modeLabel)})</th><th>Залишок</th><th></th></tr></thead><tbody>${curList.map(p=>`<tr><td><div class="oi"><span class="oth">${artBox(p)}</span><span>${esc(p.name)}${p.active?'':' · приховано'}</span></div></td><td>${esc(p.sku)}</td><td>${esc(catN(p.cat))}</td><td>${hasSale(p)?`<b data-orig="12">${fmt(p.sale)}</b> <s>${fmt(p.retail)}</s>`:fmt(cardPrice(p,S.mode).main)}</td><td>${p.onRequest?'Під замовлення':totalStock(p)+' од.'}</td><td data-orig="13"><button type="button" class="btn ghost sm" data-edit="${p.id}" data-emode="${S.mode}">Редагувати</button> <button type="button" class="btn danger sm" ${visible('catalog')?'':'hidden'} data-delprod="${p.id}" data-dmode="${S.mode}">×</button></td></tr>`).join('')}</tbody></table></div>`;
  }else if(tab==='orders'){
    body='<div class="tabs"><button class="btn sm ghost" data-before="">Оновити замовлення</button></div>'+ (S.orders.map(o=>(visible('orders.read')?renderOrderCard(o):'')+(visible('calls')?renderCalls(o):'')).join('')||'<p>Замовлень немає</p>')+(S.orders.length===50?`<button class="btn ghost" data-before="${S.orders[S.orders.length-1].id}">Старіші замовлення</button>`:'');
  }else if(tab==='promos'){
    body=`<div data-orig="14"><h3>Слайдер та акції</h3><button type="button" class="btn sm" id="addPromoBtn">+ Додати слайд</button></div><div class="pmlist">${S.promos.map((pm,i)=>`<div class="panel pmrow ${pm.active===false?'off':''}"><div class="pmthumb"><div class="slide ${pm.light?'lt':''} ${pm.img?'hasimg':''}" data-bg="${esc(pm.bg)}"><div class="stx"><h2>${esc(pm.title)}</h2><p>${esc(pm.sub)}</p></div>${pm.badge?`<div class="sbadge">${esc(pm.badge)}</div>`:''}${promoArtwork(pm)}</div></div><div><b>${esc(pm.title)}</b><div class="muted" data-orig="2">${esc(pm.sub)}</div></div><span class="pill">${pm.active===false?'Вимкнено':'Активний'}</span><div class="pmact"><button type="button" class="btn ghost sm" data-pmtog="${i}">${pm.active===false?'Увімкнути':'Сховати'}</button><button type="button" class="btn ghost sm" data-pmed="${i}">Змінити</button><button type="button" class="btn danger sm" data-pmdel="${i}">×</button></div></div>`).join('')}</div>`;
  }else if(tab==='pages'){
    const keys=Object.keys(S.pages);
    const cur=keys[0]||'about';
    body=`<div class="pgtabs">${keys.map(k=>`<button type="button" class="chip ${k===cur?'on':''}" data-pgtab="${k}">${esc(S.pages[k].title)}</button>`).join('')}</div><form method="post" class="panel form" id="pgForm" data-pgkey="${cur}"><div class="fld"><label>Заголовок сторінки</label><input class="inp" name="title" value="${esc(S.pages[cur].title)}"></div><div class="fld"><label>Текст сторінки (кожен абзац з нового рядка)</label><textarea class="inp" rows="6" name="text">${esc((S.pages[cur].blocks||[]).map(b=>b.items?b.items.join('\n'):b.text).filter(Boolean).join('\n\n'))}</textarea></div><button type="submit" class="btn sm">Зберегти сторінку</button></form><h3 data-orig="15">FAQ</h3><div class="faqed">${S.faq.map((f,i)=>`<div class="panel faqrow"><div><b>${esc(f.q)}</b><div class="fa">${esc(f.a)}</div></div><button type="button" class="btn danger sm" data-faqdel="${i}">Видалити</button></div>`).join('')}</div><form method="post" class="panel form" id="faqAddForm"><h4>Додати запитання у FAQ</h4><div class="fld"><label>Запитання</label><input class="inp" name="q" required></div><div class="fld"><label>Відповідь</label><textarea class="inp" rows="2" name="a" required></textarea></div><button type="submit" class="btn ghost sm">Додати запитання</button></form>`;
  }else if(tab==='import'){
    body=`<form method="post" class="panel form" id="tgForm" ${S.mode==='retail'?'':'hidden'}>
<h3>Telegram · Роздріб</h3>
<div class="f2"><label>Група<select class="sel" name="alias"><option value="nicel">1 · nicel</option><option value="versol">2 · versol</option><option value="gibral">3 · gibral</option></select></label>
<label>Націнка до роздрібної або єдиної ціни, грн<input class="inp" type="number" min="0" max="100000" name="markup" value="350" required></label></div>
<textarea class="inp vbta" required name="raw" maxlength="6000" placeholder="Вставте допис з артикулом, роздрібною ціною та розмірами"></textarea>
<label>Прибрати рядки зі словами (через кому)<input class="inp" name="exclude" maxlength="500" placeholder="Назва постачальника, адреса"></label>
<p class="muted">Перевірте опис, додайте фото, виберіть кольори та вкажіть залишки. Для публікації позначте «Показувати на сайті».</p>
<button class="btn sm">Перевірити картку</button></form><div class="two"><form method="post" class="panel form" id="vbForm"><h3>Парсер поста з Viber (${esc(modeLabel)})</h3><p class="muted" data-orig="2">Товар буде додано лише у поточну вкладку «${esc(modeLabel)}». Якщо ціни немає, буде 1290 грн. Початковий залишок — по 10 шт. чорного й молочного кольору.</p><textarea class="inp vbta" name="raw" maxlength="6000" required placeholder="Сукня базова\nЦіна: 1450 грн\nРозміри: S, M, L\nОпис..."></textarea><button type="submit" class="btn sm">Розпізнати й додати у «${esc(modeLabel)}»</button></form><div class="panel form" ${me.owner?'':'hidden'}><h3>JSON експорт / імпорт</h3><p class="muted" data-orig="2">Каталоги, оформлення, сторінки та відгуки. Без користувачів, сесій і замовлень.</p><div data-orig="4"><button type="button" class="btn ghost sm" id="expJsonBtn">Скопіювати JSON</button><button type="button" class="btn danger sm" id="resetSeedBtn">Скинути до демо-даних</button></div><textarea class="inp vbta" id="jsonBox" placeholder="Вставте JSON сюди для імпорту..."></textarea><button type="button" class="btn sm" id="impJsonBtn">Імпортувати JSON</button><details class="member"><summary>Архів замовлень · лише власник</summary><p class="muted">Файл містить персональні дані. Для імпорту вставте старий JSON у поле вище. Архів не змінює залишки.</p><div class="tabs"><button type="button" class="btn ghost sm" id="downloadOrders">Завантажити замовлення</button><button type="button" class="btn ghost sm" id="importOrders">Додати архів</button></div></details></div></div>`;
  }
  return `<h1>${isAdmin()?'Адмін-панель':'Робочий кабінет'}</h1><div class="stats"><div><b>${curList.length}</b><span>Товарів у «${esc(modeLabel)}»</span></div><div><b>${stats.count??'—'}</b><span>Замовлень</span></div><div><b>${visible('orders.read')?fmt(revenue):'—'}</b><span>Сума виконаних/активних</span></div><div><b>${lowStock}</b><span>Малий залишок у «${esc(modeLabel)}»</span></div></div><div class="tabs">${tabs.map(([k,l])=>`<button type="button" class="chip ${tab===k?'on':''}" data-atab="${k}">${l}</button>`).join('')}</div>${body}`;
}

/* product editor modal */
function openProdEditor(pid,targetMode=S.mode,draft){
  const list=modeList(targetMode);
  const p=draft?draft:pid?(desk.find(x=>x.id===pid)||list.find(x=>x.id===pid)):({active:true,sku:(targetMode==='wholesale'?'OPT-':'NT-')+uuid().slice(0,6).toUpperCase(),name:'',cat:'women',sub:'Сукні та сарафани',retail:1200,sale:0,opt:1200,minOpt:1,sizes:['S','M','L'],colors:['black','cream'],stock:{black:10,cream:10},isNew:true,desc:''});
  if(!p)return;
  const m=document.createElement('div');m.className='modal';m.id='edModal';
  const modeLabel=targetMode==='wholesale'?'Опт':'Роздріб';
  m.innerHTML=`<div class="panel wide"><button type="button" class="mx" data-close-ed aria-label="Закрити">×</button><h2>${pid?`Редагувати товар (${modeLabel})`:`Новий товар у вкладку «${modeLabel}»`}</h2><form method="post" class="form" id="prodEdForm" data-orig="16"><div class="f2"><div class="fld"><label>Назва *</label><input class="inp" name="name" value="${esc(p.name)}" required></div><div class="fld"><label>Артикул</label><input class="inp" name="sku" value="${esc(p.sku)}"></div></div><div class="f2"><div class="fld"><label>Категорія</label><select class="sel" name="cat">${CATS.filter(c=>c.id!=='sale').map(c=>`<option value="${c.id}" ${p.cat===c.id?'selected':''}>${esc(c.n)}</option>`).join('')}</select></div><div class="fld"><label>Підкатегорія</label><input class="inp" name="sub" value="${esc(p.sub)}"></div></div><div class="f2"><div class="fld"><label>Ціна (${modeLabel}), грн</label><input class="inp" type="number" name="price" value="${targetMode==='wholesale'?p.opt:p.retail}" min="1"></div><div class="fld" ${targetMode==='retail'?'':'hidden'}><label>Акційна ціна (0 — без знижки)</label><input class="inp" type="number" name="sale" value="${p.sale||0}" min="0"></div></div><div class="fld"><label>Розміри (через кому)</label><input class="inp" name="sizes" value="${esc(p.sizes.join(', '))}"></div><div class="fld"><label>Кольори та залишки</label><div class="cols">${COLORS.map(([k,n,hex])=>`<label class="colr"><input type="checkbox" name="col" value="${k}" ${p.colors.includes(k)?'checked':''}><span class="dot" data-dot="${hex}"></span><span>${n}</span><input class="inp cs" type="number" min="0" name="stk_${k}" value="${p.stock[k]??0}"></label>`).join('')}</div></div><div class="fld"><label>Фото по одному в рядку (/media/, дозволений HTTPS або PNG/JPEG/WebP у base64)</label><textarea class="inp" rows="2" name="photos">${esc((p.photos||[]).map(phSrc).join('\n'))}</textarea></div><div class="fld"><label>Опис</label><textarea class="inp" rows="3" name="desc">${esc(p.desc)}</textarea></div><label class="fld" ${targetMode==='wholesale'?'':'hidden'}>Мінімальна оптова партія<input class="inp" name="minOpt" type="number" min="1" max="99" value="${p.minOpt||1}"></label><label class="chk"><input type="checkbox" name="onRequest" ${p.onRequest?'checked':''}> Під замовлення без обліку залишків</label><label class="chk"><input type="checkbox" name="active" ${p.active?'checked':''}> Показувати на сайті</label><label class="chk"><input type="checkbox" name="isNew"  ${p.isNew?'checked':''}> Позначити як новинку</label><div data-orig="17"><button type="button" class="btn ghost" data-close-ed>Скасувати</button><button type="submit" class="btn">Зберегти</button></div></form></div>`;
  document.body.append(m);
  m.querySelectorAll('[data-close-ed]').forEach(b=>b.onclick=()=>m.remove());
  m.onclick=e=>{if(e.target===m)m.remove()};
  const f=m.querySelector('#prodEdForm')
  for(const input of f.querySelectorAll('input,select,textarea')){
   const price=['price','sale','minOpt'].includes(input.name)
   input.disabled=price?!visible('prices'):!visible('catalog')
  }
  f.onsubmit=e=>{
   e.preventDefault()
   guard(f,async()=>{
    const fd=new FormData(f),v=Object.fromEntries(fd)
    const details=visible('catalog')?{
     customColors:Object.fromEntries(COLORS.filter(([id])=>id.startsWith("shade_")).map(([id,n])=>[id,n])),onRequest:!!v.onRequest,mode:targetMode,name:v.name,sku:v.sku,cat:v.cat,sub:v.sub,desc:v.desc,
     sizes:v.sizes.toUpperCase().split(',').map(s=>s.trim()).filter(Boolean),
     stock:Object.fromEntries(fd.getAll('col').map(k=>[k,+v['stk_'+k]])),
     photos:v.photos.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),
     isNew:!!v.isNew,active:!!v.active
    }:undefined
    const prices=visible('prices')?{retail:targetMode==='retail'||!pid?+v.price:p.retail,opt:targetMode==='wholesale'||!pid?+v.price:p.opt,sale:targetMode==='wholesale'?0:+v.sale,minOpt:+v.minOpt||1}:undefined
    await api('product',{id:pid,version:p.version,details,prices})
    m.remove();await reloadShop();toast('Товар збережено')
   })
  }
}

function renderFavs(){
  const pool=allProducts();
  const items=S.favs.map(id=>pool.find(p=>p.id===id)).filter(Boolean);
  return `<div class="chd"><h1>Обране <small class="muted" data-ui="15">(${items.length})</small></h1><a class="btn ghost sm" href="#shop">До каталогу</a></div>${items.length?`<div class="grid">${items.map((p,i)=>card(p,i)).join('')}</div>`:`<div class="empty"><p>Список обраного порожній.</p><a class="btn sm" data-ui="6" href="#shop">Обрати товари</a></div>`}`;
}
function renderRecent(){
  const pool=allProducts();
  const items=S.recent.map(id=>pool.find(p=>p.id===id)).filter(Boolean);
  if(!items.length)return '';
  return `<section class="blk"><div class="rvh"><h2>Нещодавно переглянуті</h2><div class="rvnav"><button type="button" data-rvdir="-1" aria-label="Вліво">‹</button><button type="button" data-rvdir="1" aria-label="Вправо">›</button></div></div><div class="rvrow" id="rvrow">${items.map(p=>`<div class="rvi">${card(p,0)}<button type="button" class="rvx" data-rvdel="${p.id}" aria-label="Прибрати">×</button></div>`).join('')}</div></section>`;
}
function renderPromosPage(){
  return `<div class="chd"><h1>Акції та пропозиції</h1><a class="btn ghost sm" href="#shop">До каталогу</a></div><div class="cards3">${activePromos().map(pm=>`<div class="panel" data-bg="${esc(pm.bg)}" data-ui="20">${pm.badge?`<span class="pill" data-ui="19">${esc(pm.badge)}</span>`:''}<h3>${esc(pm.title)}</h3><p data-ui="20">${esc(pm.sub)}</p>${pm.cta?`<a class="btn sm" data-ui="21" href="${esc(link(pm.href))}">${esc(pm.cta)}</a>`:''}</div>`).join('')}</div>`;
}
function renderPage(slug){
  const pg=Object.prototype.hasOwnProperty.call(S.pages,slug)?S.pages[slug]:S.pages.about;
  return `<div class="pt"><h1>${esc(pg.title)}</h1>${(pg.blocks||[]).map(b=>{
    if(b.type==='h2')return `<h2>${esc(b.text)}</h2>`;
    if(b.type==='h3')return `<h3>${esc(b.text)}</h3>`;
    if(b.type==='list')return `<ul>${(b.items||[]).map(it=>`<li>${esc(it)}</li>`).join('')}</ul>`;
    return `<p>${esc(b.text)}</p>`;
  }).join('')}</div>`;
}
function renderFaq(){
  return `<div class="pt"><h1>Часті запитання</h1><div class="faq">${S.faq.map((f,i)=>`<details ${i===0?'open':''}><summary><span>${esc(f.q)}</span></summary><p>${esc(f.a)}</p></details>`).join('')}</div></div>`;
}

function renderFooter(){
  const f=S.footer,adm=isAdmin();
  const pen=(k)=>adm?`<button type="button" class="edpen" data-ed-foot="${k}" title="Редагувати">✎</button>`:'';
  $('#foot').innerHTML=`<div class="fhelp"><div><b>${esc(f.helpTitle)}</b><span class="muted">${esc(f.helpSub)}</span>${pen('help')}</div><div class="fhb"><a class="btn sm" href="tel:${esc(f.phone.replace(/[^\d+]/g,''))}">${esc(f.phone)}</a><a class="btn ghost sm" href="mailto:${esc(f.email)}">${esc(f.email)}</a></div></div><div class="fcols"><div><a href="#shop" class="logo"><i></i>7km style</a><p class="muted" data-orig="18">Одяг, сумки та домашній текстиль для роздробу й опту.</p><div class="fsoc">${(f.socials||[]).map(s=>`<a href="${esc(link(s.href))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.label)}">${socIcon(s.icon)}</a>`).join('')}</div></div>${(f.cols||[]).map(c=>`<div><h4>${esc(c.title)}</h4>${(c.links||[]).map(l=>`<a href="${esc(link(l.href))}">${esc(l.label)}</a>`).join('')}</div>`).join('')}</div><div class="fpay"><span>Оплата:</span>${(f.payments||[]).map(x=>`<span class="pb">${esc(x)}</span>`).join('')}${pen('pay')}</div><div class="fbot"><span>${esc(f.copy)}${pen('copy')}</span><span>Роздріб і опт · Україна</span></div>`;
}

function parseRoute(){
  const h=(location.hash||'#shop').replace(/^#/, '');
  const[seg,arg]=h.split('/');
  return{seg:seg||'shop',arg:arg||''};
}
function render(){
  renderHeader();
  const{seg,arg}=parseRoute();
  document.body.classList.toggle('faq-mode',seg==='faq'||seg==='page');
  if(seg==='opt'){S.mode='wholesale';S.sub='';save();location.hash='#shop';return}
  if(seg==='shop'){
    if(CATS.some(c=>c.id===arg)){S.cat=arg;S.sub=''}
    else if(arg==='all'){S.cat='all';S.sub=''}
    $('#app').innerHTML=renderShop();
    restartPromoTimer();
  }else if(seg==='product')$('#app').innerHTML=renderProduct(arg);
  else if(seg==='cart')$('#app').innerHTML=renderCart();
  else if(seg==='checkout')$('#app').innerHTML=renderCheckout();

  else if(seg==='sent'&&/^\d+$/.test(arg))$('#app').innerHTML='<h1>Заявку №'+arg+' прийнято</h1><p>Менеджер підтвердить наявність та надішле реквізити для 100% передоплати на картку. Зачекайте на підтвердження перед оплатою.</p><a href="#shop">До каталогу</a>';
  else if(seg==='account')$('#app').innerHTML=renderAccount();
  else if(seg==='admin'||seg==='work'){
    if(inDesk(seg))$('#app').innerHTML=renderAdmin(arg)
    else{history.replaceState(null,'','/#account');$('#app').innerHTML=renderAccount()}
  }
  else if(seg==='favs')$('#app').innerHTML=renderFavs();
  else if(seg==='promos')$('#app').innerHTML=renderPromosPage();
  else if(seg==='page')$('#app').innerHTML=renderPage(arg);
  else if(seg==='faq')$('#app').innerHTML=renderFaq();
  else $('#app').innerHTML=renderShop();
  renderFooter();paint();
}

/* search autocomplete */
function renderSug(){
  const box=$('#sug'),q=S.search.trim().toLowerCase();
  if(!q){box.hidden=true;box.innerHTML='';return}
  const matches=modeList(S.mode).filter(p=>`${p.name} ${p.sku} ${catN(p.cat)}`.toLowerCase().includes(q)).slice(0,6);
  if(!matches.length){box.hidden=true;return}
  const hi=esc;
  box.innerHTML=matches.map(p=>`<a href="#product/${p.id}"><span class="th">${artBox(p)}</span><span class="nm">${hi(p.name)}</span><b>${fmt(cardPrice(p).main)}</b></a>`).join('');
  box.hidden=false;
}

/* theme */
function applyTheme(t){
  document.documentElement.setAttribute('data-theme',t);
  try{localStorage.setItem(TKEY,t)}catch{}
  const b=$('#themebtn span');if(b)b.textContent=t==='dark'?'Світла тема':'Темна тема';
}

/* delegated events */
document.addEventListener('click',e=>{
  const t=e.target;
  if(pending){e.preventDefault();return}
  if(t.id==='loadMore'){shown+=48;$('#app').innerHTML=renderShop();return}
  const hit=t.closest('[data-edit],[data-ed-cat],[data-ed-foot],[data-delprod],[data-pmtog],[data-pmed],[data-pmdel],[data-pgtab],[data-review],[data-faqdel],[data-atab],[data-before],#addProdBtn,#addPromoBtn,#downloadOrders,#importOrders,#expJsonBtn,#impJsonBtn,#resetSeedBtn,#logoutBtn');
  if(hit){e.preventDefault();guard(hit,()=>manageClick(hit));return}
  if(t.closest('[data-a="theme"]')){
    const cur=document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light';
    applyTheme(cur==='dark'?'light':'dark');return;
  }
  const mb=t.closest('[data-mode]');
  if(mb){
    setMode(mb.dataset.mode);
    return;
  }
  if(t.closest('[data-a="home"]')){S.cat='all';S.sub='';S.search='';$('#q').value='';save();return}
  if(t.closest('#sidebtn')){toggleSide(true);return}
  if(t.closest('#sideClose')||t.closest('#sideback')){toggleSide(false);return}
  const sc=t.closest('[data-scat]');
  if(sc){
    const c=sc.dataset.scat,sub=sc.dataset.ssub||'';
    if(c==='sale')S.cat='sale';else S.cat=c;
    S.sub=sub;save();toggleSide(false);
    if((location.hash||'').split('/')[0]!=='#shop')location.hash='#shop';else render();
    return;
  }
  const st=t.closest('[data-stoggle]');
  if(st){st.closest('.cg')?.classList.toggle('open');return}
  const chipCat=t.closest('.rail .cc[data-cat]');
  if(chipCat){
    const cid=chipCat.dataset.cat;
    const hasSubs=CATS.find(x=>x.id===cid)?.subs.length;
    if(hasSubs&&$('#rail').dataset.open!==cid){$('#rail').dataset.open=cid;renderHeader();return}
    $('#rail').dataset.open='';S.cat=cid;S.sub='';save();
    if((location.hash||'').split('/')[0]!=='#shop')location.hash='#shop';else render();
    return;
  }
  const pk=t.closest('[data-pick-cat]');
  if(pk){S.cat=pk.dataset.pickCat;S.sub=pk.dataset.pickSub||'';$('#rail').dataset.open='';save();if((location.hash||'').split('/')[0]!=='#shop')location.hash='#shop';else render();return}
  if(t.closest('[data-a="close-mega"]')||(!t.closest('#mega')&&!t.closest('.rail .cc'))){
    if($('#rail')?.dataset.open){$('#rail').dataset.open='';renderHeader()}
  }
  const pdir=t.closest('[data-pdir]');if(pdir){setPromoSlide(S.promoIdx+(+pdir.dataset.pdir));restartPromoTimer();return}
  const pgo=t.closest('[data-pgo]');if(pgo){setPromoSlide(+pgo.dataset.pgo);restartPromoTimer();return}
  if(t.closest('#ftoggle')){$('#fpanel')?.classList.toggle('open');return}
  const fsz=t.closest('[data-fsize]');
  if(fsz){const s=fsz.dataset.fsize,i=S.filters.sizes.indexOf(s);if(i>=0)S.filters.sizes.splice(i,1);else S.filters.sizes.push(s);save();render();return}
  const fcol=t.closest('[data-fcol]');
  if(fcol){const c=fcol.dataset.fcol,i=S.filters.colors.indexOf(c);if(i>=0)S.filters.colors.splice(i,1);else S.filters.colors.push(c);save();render();return}
  const rmtag=t.closest('[data-rmtag]');
  if(rmtag){
    const k=rmtag.dataset.rmtag;
    if(k==='search'){S.search='';$('#q').value=''}
    else if(k.startsWith('size:'))S.filters.sizes=S.filters.sizes.filter(x=>x!==k.slice(5));
    else if(k.startsWith('color:'))S.filters.colors=S.filters.colors.filter(x=>x!==k.slice(6));
    else if(k==='maxPrice')S.filters.maxPrice=0;
    else if(k==='onlySale')S.filters.onlySale=false;
    else if(k==='inStock')S.filters.inStock=false;
    save();render();return;
  }
  if(t.closest('#freset')||t.closest('#freset2')){S.filters={sizes:[],colors:[],maxPrice:0,onlySale:false,inStock:false};S.search='';if($('#q'))$('#q').value='';save();render();return}
  const qa=t.closest('[data-quick-add]');if(qa){addToCart(qa.dataset.quickAdd,'','',1,S.mode);return}
  const fav=t.closest('[data-fav]');if(fav){toggleFav(fav.dataset.fav);return}
  const carr=t.closest('[data-cdir]');
  if(carr){
    e.preventDefault();const cardEl=carr.closest('.card');if(!cardEl)return;
    const{prod:p}=findProdById(cardEl.dataset.pid);
    const phs=(p?.photos||[]).map(normPh).filter(x=>x.src&&isSafeUrl(x.src));
    if(!phs.length)return;
    const next=(((+cardEl.dataset.cidx||0)+(+carr.dataset.cdir))%phs.length+phs.length)%phs.length;
    cardEl.dataset.cidx=next;
    const img=cardEl.querySelector('.artbox img');if(img){img.src=phs[next].src;img.alt=phs[next].alt||p.name}
    const cnt=cardEl.querySelector('.gcnt');if(cnt)cnt.textContent=`${next+1}/${phs.length}`;
    return;
  }
  const rvdir=t.closest('[data-rvdir]');if(rvdir){$('#rvrow')?.scrollBy({left:+rvdir.dataset.rvdir*260,behavior:'smooth'});return}
  const rvdel=t.closest('[data-rvdel]');if(rvdel){S.recent=S.recent.filter(x=>x!==rvdel.dataset.rvdel);save();render();return}
  if(t.closest('#clearCart')){S.cart=[];save();render();toast('Кошик очищено');return}
  const cqty=t.closest('.cqty');
  if(cqty){
    const[pid,color,size]=(cqty.closest('.line')?.dataset.ckey||'').split('|');
    const it=S.cart.find(x=>x.pid===pid&&x.color===color&&x.size===size);
    const{prod:p}=findProdById(pid,it?.mode);
    if(it&&p){
      const d=+cqty.dataset.d;
      if(d>0){
        const maxAdd=maxAddableForColor(p,color,it)-it.qty;
        if(maxAdd<=0){
          const avail=colorStock(p,color);
          toast(`Ліміт для кольору «${cName(color)}»: ${avail} од.`,'bad');
          return;
        }
        it.qty+=Math.min(d,maxAdd);
      }else{
        it.qty+=d;
        if(it.qty<=0)S.cart=S.cart.filter(x=>x!==it);
      }
      save();renderHeader();render();
    }
    return;
  }
  if(t.closest('.crem')){const key=t.closest('.line')?.dataset.ckey;S.cart=S.cart.filter(x=>`${x.pid}|${x.color}|${x.size}`!==key);save();render();return}
  /* product page controls */
  const pv=$('#pview');
  if(pv){
    const{prod:p,mode:pMode}=findProdById(pv.dataset.pid,pv.dataset.pmode);
    const syncPv=()=>{
      const c=pv.dataset.color,s=pv.dataset.size;
      const maxAdd=maxAddableForColor(p,c);
      const q=maxAdd>0?Math.min(Math.max(1,+pv.dataset.qty||1),maxAdd):1;
      pv.dataset.qty=q;
      const unit=effectivePrice(p,q,pMode,s);
      const stkInfo=formatColorStock(p,c);
      const pst=$('#pstk');pst.className='stk '+stkInfo.cls;pst.textContent=stkInfo.txt;
      $('#pcolname').textContent=cName(c);$('#pqty').textContent=q;
      
      $('#tprice').textContent=fmt(unit);
      const cs=colorStock(p,c);$('#phint').hidden=cs>0;
      $('#qminus').disabled=q<=1||maxAdd<=0;
      $('#qplus').disabled=maxAdd<=0||q>=maxAdd;
      $('#padd').disabled=maxAdd<=0;
      $('#padd').innerHTML=cs<=0?'Немає в наявності':maxAdd<=0?'Ліміт кольору в кошику':`Додати в кошик · <span id="ptot">${fmt(unit*q)}</span>`;
      $$('[data-pcol]').forEach(b=>b.classList.toggle('on',b.dataset.pcol===c));
      $$('[data-psize]').forEach(b=>b.classList.toggle('on',b.dataset.psize===s));
      const list=(p.photos||[]).map(normPh).filter(x=>x.src&&isSafeUrl(x.src));
      const pi=Math.min(Math.max(+pv.dataset.pidx||0,0),Math.max(list.length-1,0));
      if(list[pi]){$('.gmain').querySelector('img').src=list[pi].src;$('.gmain').querySelector('img').alt=list[pi].alt||p.name;if($('#gcnt'))$('#gcnt').textContent=`${pi+1}/${list.length}`}
      $$('[data-gthumb]').forEach((b,i)=>b.classList.toggle('on',i===pi));
    };
    const pc=t.closest('[data-pcol]');if(pc){pv.dataset.color=pc.dataset.pcol;pv.dataset.qty=1;syncPv();return}
    const ps=t.closest('[data-psize]');if(ps){pv.dataset.size=ps.dataset.psize;syncPv();return}
    if(t.closest('#qminus')){pv.dataset.qty=Math.max(1,(+pv.dataset.qty||1)-1);syncPv();return}
    if(t.closest('#qplus')){const maxA=maxAddableForColor(p,pv.dataset.color);pv.dataset.qty=Math.min(maxA,(+pv.dataset.qty||1)+1);syncPv();return}
    if(t.closest('#padd')){addToCart(p.id,pv.dataset.color,pv.dataset.size,+pv.dataset.qty||1,pMode);return}
    const gt=t.closest('[data-gthumb]');if(gt){pv.dataset.pidx=+gt.dataset.gthumb;syncPv();return}
    if(t.closest('#gprev')||t.closest('#gnext')){
      const len=(p.photos||[]).map(normPh).filter(x=>x.src&&isSafeUrl(x.src)).length;
      if(len>1){pv.dataset.pidx=(((+pv.dataset.pidx||0)+(t.closest('#gprev')?-1:1))%len+len)%len;syncPv()}
      return;
    }
  }
});

document.addEventListener('change',e=>{
  const t=e.target;
  const f=t.closest('form[data-member]')
  if(f){
    const perms=[...f.querySelectorAll('[name=perm]')]
    if(t.name==='role')for(const c of perms)c.checked=(me.roles[t.value]||[]).includes(c.value)
    if(t.name==='perm'){
     if(t.value==='orders.write'&&t.checked)perms.find(c=>c.value==='orders.read').checked=true
     if(t.value==='orders.read'&&!t.checked)perms.find(c=>c.value==='orders.write').checked=false
     f.elements.role.value=roleFor({perms:perms.filter(x=>x.checked).map(c=>c.value)})
    }
  }
  if(t.classList.contains('ost')){
   const o=S.orders.find(o=>o.id===+t.dataset.oid)
   guard(t,async()=>{
    try{await api('order-update',{id:o.id,version:o.version,status:t.value});await reloadShop();toast('Статус оновлено')}
    catch(e){t.value=o.status;throw e}
   })
  }
  if(t.id==='sort'){S.sort=t.value;save();render()}
  if(t.id==='fmax'){S.filters.maxPrice=Math.max(0,+t.value||0);save();render()}
  if(t.id==='fsale'){S.filters.onlySale=t.checked;save();render()}
  if(t.id==='fstock'){S.filters.inStock=t.checked;save();render()}
});

document.addEventListener('input',e=>{
  if(e.target.id==='q'){S.search=e.target.value;renderSug();if((location.hash||'').split('/')[0]==='#shop'||!location.hash)render()}
});

async function manageClick(t){
 const d=t.dataset
 if(t.id==='logoutBtn'){await api('logout',{});notifySessionChange();location.replace('/#shop');location.reload();return}
 if(d.atab){before='';const next=(isAdmin()?'#admin/':'#work/')+d.atab;if(location.hash===next)await reloadShop();else location.hash=next;return}
 if(d.before!==undefined){before=d.before;await reloadShop();return}
 if((d.edit||d.edCat||d.edFoot)&&!isAdmin()&&!inDesk(parseRoute().seg))return
 if(d.edit){openProdEditor(d.edit,d.emode||findProdById(d.edit).mode);return}
 if(t.id==='addProdBtn'){openProdEditor(null,S.mode);return}
 if(d.delprod){
  const p=desk.find(p=>p.id===d.delprod)
  if(confirm('Видалити «'+p.name+'»?')){await api('remove',{id:p.id,version:p.version});await reloadShop()}
  return
 }
 if(d.edCat)return editCategory(d)
 if(d.edFoot)return editFooter(d.edFoot)
 if(d.pmed!==undefined)return editPromo(+d.pmed)
 if(t.id==='addPromoBtn')return editPromo(S.promos.length)
 if(d.pmtog!==undefined||d.pmdel!==undefined){
  const promos=cloneData(S.promos)
  if(d.pmdel!==undefined){if(!confirm('Видалити слайд?'))return;promos.splice(+d.pmdel,1)}
  else promos[d.pmtog].active=!promos[d.pmtog].active
  return contentSave({promos})
 }
 if(d.pgtab){
  const f=$('#pgForm'),p=S.pages[d.pgtab]
  f.dataset.pgkey=d.pgtab;f.elements.title.value=p.title;f.elements.text.value=blocksText(p)
  $$('[data-pgtab]').forEach(t=>t.classList.toggle('on',t.dataset.pgtab===d.pgtab));return
 }
 if(d.faqdel!==undefined&&confirm('Видалити запитання?'))return contentSave({faq:S.faq.filter((_,i)=>i!==+d.faqdel)})
 if(d.review&&confirm('Видалити відгук?')){await api('remove-review',{id:+d.review});await reloadShop();return}
 if(t.id==='downloadOrders'&&confirm('Файл містить персональні дані покупців. Завантажити на цей пристрій?')){
  const data=await api('archive')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download='7km-style-orders.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 if(t.id==='importOrders'&&confirm('Додати замовлення з поля JSON як архів? Перевірте, що видалили демо-замовлення. Повторні номери пропускаються.')){
  const {orders}=parseJson($('#jsonBox').value)
  if(!Array.isArray(orders))throw Error('JSON не містить замовлень')
  const r=await api('archive',{orders});await reloadShop();toast('Додано до архіву: '+r.count)
 }
 if(t.id==='expJsonBtn'){
  const s=JSON.stringify(await api('export'))
  $('#jsonBox').value=s
  try{await navigator.clipboard.writeText(s);toast('JSON скопійовано')}catch{$('#jsonBox').select();toast('Скопіюйте виділений текст')}
 }
 if(t.id==='impJsonBtn'){
  const raw=$('#jsonBox').value
  if(raw.length>8388608)throw Error('Завеликий файл')
  const d=parseJson(raw)
  if(!d?.catalogs)throw Error('Потрібні обидва каталоги')
  const data=Object.fromEntries(['catalogs','promos','pages','footer','faq','catMeta','subDescs','reviews'].map(k=>[k,d[k]]))
  if(confirm('Замінити каталоги, сторінки, банери, оформлення та відгуки? Збережіть поточний JSON перед заміною. Облікові записи й замовлення не імпортуються.')){
   await api('import',{data});await reloadShop();toast('Імпорт завершено')
  }
 }
 if(t.id==='resetSeedBtn'&&confirm('Повернути демонстраційні товари й оформлення? Поточні товари, контент та відгуки буде замінено. Замовлення та облікові записи залишаться.')){
  await api('reset',{});await reloadShop();toast('Відновлено демо-дані')
 }
}
function blocksText(p){return p.blocks.map(b=>b.items?b.items.join('\n'):b.text).join('\n\n')}
async function handleForm(f){
 const fd=new FormData(f),v=Object.fromEntries(fd)
 if(f.id==='loginForm'||f.id==='regForm'){
  const signup=f.id==='regForm'
  await api(signup?'register':'login',{login:v.email,password:v.pass,code:v.code?.trim(),name:v.name,phone:v.phone})
  const next=signup?'#account':(await api('view')).me?.role==='admin'?'#admin':'#account'
  notifySessionChange()
  location.replace('/'+next);location.reload();return
 }
 if(f.id==='profForm'){me=await api('profile',v);render();toast('Профіль оновлено');return}
 if(f.id==='revForm'){
  await api('review',{pid:$('#pview').dataset.pid,author:v.author,text:v.text,rating:+v.rating})
  await reloadShop();toast('Відгук додано');return
 }
 if(f.id==='pgForm'){
  const k=f.dataset.pgkey,p=S.pages[k]
  const blocks=v.text===blocksText(p)?p.blocks:v.text.split(/\r?\n\r?\n/).map(x=>x.trim()).filter(Boolean).map((x,i)=>x.includes('\n')?{type:'list',items:x.split('\n').filter(Boolean)}:{type:['h2','h3'].includes(p.blocks[i]?.type)?p.blocks[i].type:'p',text:x})
  await contentSave({pages:{...S.pages,[k]:{title:v.title,blocks}}})
  Array.from($$('[data-pgtab]')).find(b=>b.dataset.pgtab===k)?.click()
  return
 }
 if(f.id==='faqAddForm')return contentSave({faq:[...S.faq,{q:v.q,a:v.a}]})
 if(f.id==='tgForm'){
  const draft=await api('telegram-preview',{...v,markup:+v.markup})
  addShades(draft);openProdEditor(undefined,'retail',draft)
  return
 }
 if(f.id==='vbForm'){
  const lines=v.raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  if(!lines.length)throw Error('Вставте текст поста')
  const price=+(v.raw.match(/(\d[\d ]{0,7})\s*грн/i)?.[1]||'1290').replace(/ /g,'')
  const sizes=(v.raw.match(/(?:розміри|размеры)\s*:\s*([^\n]+)/i)?.[1]||'S,M,L').toUpperCase().split(/[, /]+/).filter(Boolean)
  const details={sku:(S.mode==='wholesale'?'VBW-':'VB-')+uuid().slice(0,8),mode:S.mode,name:lines[0].slice(0,70),desc:lines.slice(1).join(' ').slice(0,500)||lines[0],cat:'women',sub:'Сукні та сарафани',sizes,stock:{black:10,cream:10},photos:[],isNew:true,active:true}
  const r=await api('product',{details,prices:{retail:price,sale:0,opt:price,minOpt:1}})
  await reloadShop();toast('Товар додано','Відкрити',()=>location.hash='#product/'+r.id);return
 }
 if(f.hasAttribute('data-member')){
  const u=staff[+f.dataset.member]
  await api('user',{login:v.login,link:f.dataset.member==='-2',number:v.number,version:u?.version,password:v.pw,active:!!v.active,perms:fd.getAll('perm')})
  await reloadShop();toast('Доступ збережено');return
 }
 if(f.dataset.cost){
  const o=S.orders.find(o=>o.id===+f.dataset.cost)
  await api('expenses',{id:o.id,version:o.version,cost:+v.cost,extra:+v.extra})
  await reloadShop();toast('Витрати збережено');return
 }
 if(f.dataset.call){
  const o=S.orders.find(o=>o.id===+f.dataset.call)
  await api('order-update',{id:o.id,version:o.version,note:v.note,call:v.call})
  await reloadShop();toast('Дзвінок збережено')
 }
}

document.addEventListener('submit',e=>{
  const f=e.target
  e.preventDefault()
  if(f.id==='coForm'){submitCheckout(f);return}
  if(f.matches('#loginForm,#regForm,#profForm,#revForm,#pgForm,#faqAddForm,#tgForm,#vbForm,[data-member],[data-cost],[data-call]'))guard(f,()=>handleForm(f))
})
const initialSubs=CATS.map(c=>c.subs.slice())
function addShades(p){
 for(const [id,label] of Object.entries(p.customColors||{})){
  if(/^shade_[a-f0-9]{14}$/.test(id)&&/^[а-яіїєґё -]{3,34}$/iu.test(label)&&!COLORS.some(c=>c[0]===id))COLORS.push([id,label,'#939393'])
 }
}
function applyCatalog(data){
 CATS.forEach((c,i)=>c.subs=initialSubs[i].slice())
 for(const p of [...data.retail,...data.wholesale]){
  addShades(p)
  const cat=CATS.find(c=>c.id===p.cat)
  if(cat&&p.pool&&p.sub&&!cat.subs.includes(p.sub)&&cat.subs.length<16)cat.subs.push(p.sub)
 }
 // Raw template tokens are restricted to identifiers. Escape free text at insertion.
 for(const mode of ['retail','wholesale']){
   if(!Array.isArray(data[mode]))throw Error('Catalog');
   S.catalogs[mode]=data[mode].filter(p=>p&&p.mode===mode&&
    typeof p.id==='string'&&/^[a-zA-Z0-9_-]{1,50}$/.test(p.id)&&
    CATS.some(c=>c.id===p.cat)&&
    Array.isArray(p.colors)&&p.colors.length&&p.colors.every(k=>COLORS.some(c=>c[0]===k))&&
    Array.isArray(p.sizes)&&p.sizes.length&&p.sizes.every(x=>typeof x==='string'&&/^[A-Z0-9-]{1,10}$/.test(x))&&
    Number.isInteger(p.minOpt)&&Array.isArray(p.photos)&&Array.isArray(p.sizeTable));
 }
 for(const p of allProducts())for(const size of p.sizes)if(!SIZES.includes(size))SIZES.push(size);
}
try{
 const directLogin=location.pathname==='/admin'&&!location.hash
 if(directLogin)history.replaceState(null,'','/#admin')
 await refresh()
 if(directLogin&&!isAdmin())history.replaceState(null,'','/#account')
 restore()
 try{applyTheme(localStorage.getItem(TKEY)==='dark'?'dark':'light')}catch{}
 addEventListener('hashchange',async()=>{
   document.querySelectorAll('.modal').forEach(m=>m.remove())
   try{
    if(['admin','work','account'].includes(parseRoute().seg)){
     $('#app').textContent='Завантаження…'
     before=''
     await refresh()
    }
    render()
   }catch(e){$('#app').textContent=e.message}
 })
 addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 render();
}catch(e){console.error(e);$('#app').textContent='Не вдалося завантажити каталог. Оновіть сторінку.'}
})();
