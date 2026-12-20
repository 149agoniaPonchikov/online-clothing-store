import {readFileSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {parsePost} from './telegram.mjs'

export async function listen(dir,colors,exists,save){
 const rules=JSON.parse(readFileSync(dir+'/groups.json','utf8'))
 const token=readFileSync(0,'utf8').trim()
 if(!/^\d+:[\w-]+$/.test(token))throw Error('Invalid token')
 const api=async(method,args)=>{
  const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(40000)})
  const data=await r.json()
  if(!data.ok)throw Error('Telegram API')
  return data.result
 }
 let offset=0
 const batches=new Map()
 console.log('Waiting for new posts...')
 for(;;){
  try{
   const updates=await api('getUpdates',{offset,timeout:batches.size?1:25,allowed_updates:['message','channel_post']})
   for(const u of updates){
    offset=u.update_id+1
    const m=u.message||u.channel_post
    if(!m)continue
    const rule=rules.find(r=>r.chat&&String(r.chat)===String(m.chat.id))
    if(!rule){console.log('Unconfigured chat ID',m.chat.id);continue}
    const key=m.chat.id+':'+(m.media_group_id||'msg'+m.message_id)
    const batch=batches.get(key)||{rule,files:[],text:[]}
    const photo=m.photo?.filter(p=>p.file_size<=170000).at(-1)
    if(photo&&batch.files.length<8)batch.files.push(photo.file_id)
    if(m.caption||m.text)batch.text.push(m.caption||m.text)
    batch.ready=Date.now()+(m.media_group_id?3000:0)
    batches.set(key,batch)
   }
   for(const [key,b] of batches){
    if(Date.now()<b.ready)continue
    batches.delete(key)
    try{
     const p=parsePost(b.text.join('\n'),b.rule.alias,b.rule.markup,b.rule.exclude||'',colors)
     if(exists(p.sku)){console.log('Duplicate',p.sku);continue}
     if(!p.colors.length){console.log('Check colors manually',p.sku);continue}
     p.photos=[]
     for(const file_id of b.files){
      const f=await api('getFile',{file_id})
      const r=await fetch('https://api.telegram.org/file/bot'+token+'/'+f.file_path,{signal:AbortSignal.timeout(20000)})
      if(!r.ok)throw Error()
      const bytes=Buffer.from(await r.arrayBuffer())
      if(bytes.length<=170000&&bytes.readUIntBE(0,3)===0xffd8ff)p.photos.push('data:image/jpeg;base64,'+bytes.toString('base64'))
     }
     save(p)
     console.log('Draft',p.sku,p.photos.length,'photos')
    }catch{console.log('Skipped post, check manually',key)}
   }
  }catch{console.log('Telegram unavailable. Check bot token and connection.');await sleep(5000)}
 }
}
