import {classify} from './classify.mjs'
import {createHash} from 'node:crypto'
const variants={
 cream:/молоко|молочн/,beige:/беж/,graphite:/граф[іи]т/,chocolate:/шоколад/,
 marsala:/марсал/,bottle:/бутилоч|пляшков/,mocha:/мокк?о/,mint:/мята|мятн/,
 electric:/електрик|электрик/,navy:/темно[ -]?син/,black:/чорн|черн/,brown:/коричн/,
 pink:/рожев|розов/,blue:/блакитн|голуб/
}
export function parsePost(text,alias,markup,exclude,colors){
 if(!['nicel','versol','gibral'].includes(alias)||!Number.isInteger(markup)||markup<0||markup>100000)throw Error('Перевірте групу та націнку')
 const lines=text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,' ').split(/\r?\n/).map(s=>s.trim().replace(/[ \t\u00a0]+/g,' ')).filter(Boolean)
 const marker=/(?:^|\s)(?:#|№|арт(?:икул)?\.?|мод(?:ель)?\.?)(?:[ :№#.–-]*)([a-z0-9_-]*\d[a-z0-9_-]*)/i
 const ids=[...new Set(lines.map(s=>s.match(marker)?.[1]).filter(Boolean))]
 const retail=/роздріб|розниц|розничн|роздр/i
 const candidates=lines.filter(s=>retail.test(s))
 const prices=(candidates.length?candidates:lines.filter(s=>!/опт/i.test(s))).flatMap(s=>[...s.matchAll(/(?:роздріб(?:на)?|розниц[аы]|розничная|роздр|ціною|ціна|цена)(?:\s+(?:ціна|цена))?\s*[:=–-]?\s*(\d{1,3}(?: \d{3})+|\d+)(?!\d|[.,]\d)/gi)].map(m=>Number(m[1].replaceAll(' ',''))))
 const wholesale=lines.flatMap(s=>[...s.matchAll(/опт(?:ова|овая)?(?:\s+(?:ціна|цена))?\s*[:=–-]?\s*(\d{1,3}(?: \d{3})+|\d+)(?!\d|[.,]\d|\s*шт)/gi)].map(m=>Number(m[1].replaceAll(' ',''))))
 if(!prices.length&&!candidates.length&&wholesale[0])prices.push(wholesale[0])
 if(new Set(wholesale).size>1)throw Error('Неоднозначна оптова ціна')
 const sl=lines.find(s=>/(?:розміри?|размеры?)\s*[:–-]/i.test(s))||''
 const sizes=[...new Set((sl.split(/розміри?|размеры?/i)[1]||'').toUpperCase().replace(/\s*[-–—]\s*/g,'-').match(/\b\d{2,3}(?:-\d{2,3})?\b|\b(?:X{0,4}[SL]|M|\dXL)\b/g)||[])]
 if(ids.length!==1||ids[0].length>25||!prices[0]||new Set(prices).size!==1||!sizes.length)throw Error('Потрібні артикул, одна ціна та розміри')
 const blocked=exclude.split(/[,\n]/).map(s=>s.trim().toLowerCase()).filter(Boolean)
 const skip=/#|№|арт[. :]|артикул|цін[ао]|цена|опт|роздр|розниц|грн|₴|контейнер|розвантаж|разгруз|™|@|https?:|t\.me|(?:\d[ ()-]*){10}|vojela|kozakova|ал-коз|kablook|vojelavi|sevenanna|seven\s*7|голубая 1427|блакитна 795|синя 1523|новинк|увага|акція|знижк|в наявності у дуже|вайбер|телеграм|viber|замовлен|заказ|дроп|відправк|посилан|менеджер|постачальник|поставщик|склад №|підписуй|реклама|www\./i
 const clean=lines.filter(s=>s!==sl&&!marker.test(s)&&!skip.test(s)&&!blocked.some(word=>s.toLowerCase().includes(word))).map(s=>s.replace(/[\p{Extended_Pictographic}\uFE0F]/gu,'').trim()).filter(Boolean)
 if(!clean.length)throw Error('Немає опису')
 let name=clean[0]
 if(alias==='nicel'&&/кофт/i.test(text)&&/альпак/i.test(text))name='Кофта з альпаки'
 else clean.shift()
 const start=clean.findIndex(s=>/кол[ь]?ор|колір|цвет/i.test(s))
 const palette=[]
 if(start<0)palette.push(...clean)
 else{
  const first=clean[start].replace(/^.*?(?:кол[ь]?ори?|колір|цвет[аы]?)(?:\s+виробу)?\s*[:–-]?/i,'').trim()
  if(first)palette.push(first)
  for(const line of clean.slice(start+1,start+21)){
   if(/[:\d]|тканин|замір|вимір|фасон|довжин|сезон|розмір|матеріал|фото|параметр|зріст|тягнеться/i.test(line)||line.split(' ').length>4&&!/[,;]/.test(line))break
   palette.push(line)
  }
 }
 const customColors={},selected=new Set()
 for(const token of palette.join(',').toLowerCase().split(/[,;./\n]|\s+(?:та|і|и)\s+/)){
  const t=token.replace(/['’ʼ]/g,'').trim().replace(/^[•▪■●\s]+/,'')
  const hits=colors.filter(([k,n])=>variants[k]?.test(t)||t.includes(n.toLowerCase().replace(/['’ʼ]/g,'')))
  if(hits.length)hits.forEach(([k])=>selected.add(k))
  else if(start>=0&&/^[а-яіїєґё]{3,18}(?:[ -][а-яіїєґё]{2,14})?$/iu.test(t)&&!/(наявн|лише|дуже|продан|відсутн|немає|модел|виробу)/.test(t)){
   const id='shade_'+createHash('sha256').update(t).digest('hex').slice(0,14)
   customColors[id]=t[0].toUpperCase()+t.slice(1)
   selected.add(id)
  }
 }
 const keys=[...selected]
 if(!name.trim()||keys.length>20||sizes.length>20||!wholesale.length&&candidates.length&&prices.length>1)throw Error('Перевірте варіанти')
 return {name:name.slice(0,140),desc:clean.join('\n'),sku:ids[0].toUpperCase()+'-'+alias.toUpperCase(),sizes,retail:prices[0]+markup,opt:wholesale[0]?wholesale[0]+100:null,colors:keys,customColors,stock:Object.fromEntries(keys.map(k=>[k,0])),...classify(name),isNew:true,active:false}
}
