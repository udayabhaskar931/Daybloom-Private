import {z} from 'zod'
import {snapshot} from './api/schema'
import {uid,mediaURLs,type Book,keyDay} from './model'
import {read,write,prune} from './storage'
import {derive,random,seal,open,utf,saltText,encryptMedia,decryptMedia,sealedSize} from './crypto'
import {type Target,choose,permit,readFile,writeFile,download} from './documents'
import {inspectZip} from './archive'
const imageType=/^(image\/(jpeg|png|gif|webp|avif|bmp)|video\/(mp4|webm|quicktime|ogg)|audio\/(webm|ogg|mpeg|mp4|mp3|wav|x-wav|x-m4a|aac))$/
const info=z.object({size:z.number().int().min(1).max(80*1024*1024),type:z.string().regex(imageType)})
const fileID=/^[a-f0-9-]{36}_[a-f0-9]{32}$/
const documentSchema=snapshot.extend({
 revision:z.string().uuid(),at:z.number(),parents:z.array(z.string().uuid()).max(1024),
 files:z.record(z.string().regex(fileID),info)
})
type Info=z.infer<typeof info>
type Doc=z.infer<typeof documentSchema>
type Head={id:string,salt:Uint8Array<ArrayBuffer>,body:Blob}
type Log=(s:string)=>void
type Vault={key:CryptoKey,head:Head,data:Doc}
let live:Vault
let files:Record<string,Info>={}
let linked:Target|undefined
let histories:Head[]=[]
const empty=():Book=>({settings:{theme:'sky',dots:true,spaces:[{id:'home',name:'My space'}]},items:[]})
const magic='DBLOOM1\n'
export const message=(e:unknown)=>e instanceof DOMException?(e.name==='AbortError'?'Cancelled.':'File unavailable. Check Drive, permissions and free space.'):e instanceof Error&&!(e instanceof z.ZodError)?e.message:'Unable to open this diary.'
function verify(ok:unknown,text='Invalid or incomplete Daybloom file.'):asserts ok {if(!ok)throw Error(text)}
function refs(book:Book){
 const ids=new Set<string>()
 for(const m of book.items){
   for(const id of m.files)ids.add(id)
   if(m.poster&&m.poster!=='weekend')ids.add(m.poster)
 }
 return ids
}
function validate(input:unknown){
 const doc=documentSchema.parse(input)
 const ids=refs(doc),spaces=new Set(doc.settings.spaces.map(s=>s.id))
 verify(ids.size===Object.keys(doc.files).length&&[...ids].every(id=>!!doc.files[id]))
 verify(new Set(doc.items.map(s=>s.id)).size===doc.items.length&&doc.items.every(m=>spaces.has(m.space)))
 return doc
}
async function decode(head:Head,key:CryptoKey){
 const bytes=await open(key,'manifest',head.body)
 const data=validate(JSON.parse(new TextDecoder().decode(bytes)))
 verify(!head.id||head.id===data.revision)
 return data
}
async function header(file:Blob,auth:CryptoKey|string){
 const prefix=await file.slice(0,28).arrayBuffer()
 verify(prefix.byteLength===28&&new TextDecoder().decode(prefix.slice(0,8))===magic,'Select an encrypted .bloom diary.')
 const salt=new Uint8Array(prefix.slice(8,24)),size=new DataView(prefix).getUint32(24)
 verify(size>28&&size<=64*1024*1024&&file.size>=28+size)
 const head={id:'',salt,body:new Blob([await file.slice(28,28+size).arrayBuffer()])}
 const key=typeof auth==='string'?await derive(auth,salt):auth
 const data=await decode(head,key).catch(()=>{throw Error('Wrong password, different diary or damaged file. No changes made.')})
 head.id=data.revision
 const media=new Map<string,Blob>()
 let pos=28+size
 for(const id of Object.keys(data.files).sort()){
   const n=sealedSize(data.files[id].size)
   media.set(id,file.slice(pos,pos+n))
   pos+=n
 }
 verify(pos===file.size)
 return {key,head,data,media}
}
function cache(id:string,blob:Blob){
 const prev=mediaURLs.get(id)
 if(prev)URL.revokeObjectURL(prev)
 mediaURLs.set(id,URL.createObjectURL(blob))
}
const plain=new Map<string,Blob>()
function remember(id:string,b:Blob){cache(id,b);plain.set(id,b)}
export async function exportOriginal(id:string){
 try{
   const file=plain.get(id)
   if(!file||!confirm('Save a copy outside the encrypted diary? Anyone with that file can open it.'))return
   await download(file,'Memory-'+keyDay()+'.'+(file.type==='audio/mpeg'?'mp3':file.type.split('/')[1]))
 }catch(e){alert(message(e))}
}
export async function upload(file:Blob){
 const id=uid()+'_'+uid().replaceAll('-','')
 const meta=info.parse({size:file.size,type:file.type.split(';')[0]})
 const blob=await encryptMedia(live.key,id,file)
 await write({['m:'+id]:blob})
 files[id]=meta;remember(id,file)
 return id
}
export const hasLocal=async()=>!!await read('head')
export const current=():Book=>({items:live.data.items,settings:live.data.settings})
export const target=()=>linked
export const versions=async()=>Promise.all(histories.map(async h=>{
 try{const d=await decode(h,live.key);return {id:h.id,at:d.at,count:d.items.filter(m=>!m.trashed).length}}
 catch{return {id:h.id,at:0,count:0}}
}))
async function loadMedia(v:Vault,log:Log,archive?:Map<string,Blob>){
 let i=0
 const pending=new Map<string,Blob>()
 const entries=Object.keys(v.data.files)
 for(const id of entries){
  log('Checking attachment '+(++i)+' of '+entries.length+'…')
  if(!archive&&plain.has(id))continue
  const encrypted=archive?archive.get(id):await read<Blob>('m:'+id)
  verify(encrypted,'Missing local media. Open a verified backup.')
  const blob=await decryptMedia(v.key,id,v.data.files[id],encrypted).catch(()=>{throw Error('An attachment is damaged. Try an earlier copy.')})
  pending.set(id,blob)
 }
 return pending
}
function activate(v:Vault,pending:Map<string,Blob>){
 live=v;Object.assign(files,v.data.files)
 for(const [id,b] of pending)remember(id,b)
}
async function adopt(v:Vault,media:Map<string,Blob>,log:Log,dest?:Target,replaceID?:string,check?:()=>void){
 const pending=await loadMedia(v,log,media)
 const list=replaceID!==undefined?[]:live?[live.head,...histories].slice(0,10):[]
 const entries:Record<string,unknown>={head:v.head,history:list,drive:dest}
 // Copy bytes out of provider-backed files so the offline copy survives changes in Drive.
 for(const [id,b] of media)entries['m:'+id]=new Blob([await b.arrayBuffer()])
 check?.()
 await write(entries,replaceID??live?.head.id??'')
 histories=list;linked=dest;activate(v,pending)
}
export async function openFrom(password:string,log:Log,file?:Blob,t?:Target,replace=false){
 const input=file||await readFile(t!)
 const v=await header(input,password)
 const old=await read<Head>('head')
 verify(!old||replace,'There is already a local vault.')
 await adopt(v,v.media,log,t,old?.id||'')
}
export async function unlock(password:string,log:Log){
 const head=await read<Head>('head')
 verify(head,'No local diary.')
 const key=await derive(password,head.salt)
 const data=await decode(head,key).catch(()=>{throw Error('Incorrect password or damaged local diary.')})
 const v={head,key,data}
 const pending=await loadMedia(v,log)
 histories=await read<Head[]>('history')||[]
 linked=await read<Target>('drive')
 activate(v,pending)
 const keep=new Set(Object.keys(data.files))
 try{
   for(const h of histories)for(const id of Object.keys((await decode(h,key)).files))keep.add(id)
   await prune(keep,head.id)
 }catch{ /* Keep all data if any history is unreadable. */ }
}
export async function create(password:string){
 verify(password.length>=12,'Choose at least 12 characters.')
 const salt=random(16),key=await derive(password,salt)
 const data=validate({...empty(),files:{},parents:[],revision:uid(),at:Date.now()})
 const head={id:data.revision,salt,body:await seal(key,'manifest',utf(JSON.stringify(data)))}
 await write({head,history:[],drive:undefined},'')
 activate({head,key,data},new Map())
}
export async function save(book:Book){
 const subset:Record<string,Info>={}
 for(const id of refs(book)){verify(files[id],'Missing media.');subset[id]=files[id]}
 const data=validate({settings:book.settings,items:book.items,files:subset,at:Date.now(),revision:uid(),parents:[live.head.id,...live.data.parents].slice(0,1024)})
 const body=await seal(live.key,'manifest',utf(JSON.stringify(data)))
 verify(body.size<=64*1024*1024,'This diary exceeds the layout size limit.')
 const head={body,id:data.revision,salt:live.head.salt}
 const history=[live.head,...histories].slice(0,10)
 await write({head,history},live.head.id)
 histories=history;live={key:live.key,data,head}
}
export async function previous(id:string,log:Log){
 const head=histories.find(h=>h.id===id)
 verify(head)
 const data=await decode(head,live.key)
 const pending=await loadMedia({key:live.key,head,data},log)
 Object.assign(files,data.files)
 for(const [k,b] of pending)remember(k,b)
 return {settings:data.settings,items:data.items}
}
async function pack(log:Log){
 const {head,data,key}=live
 const length=new ArrayBuffer(4)
 new DataView(length).setUint32(0,head.body.size)
 const parts:BlobPart[]=[utf(magic),head.salt,length,head.body]
 let n=0
 for(const id of Object.keys(data.files).sort()){
   const b=await read<Blob>('m:'+id)
   verify(b)
   log('Verifying file '+(++n)+' of '+Object.keys(data.files).length+'…')
   await decryptMedia(key,id,data.files[id],b)
   parts.push(b)
 }
 return new Blob(parts,{type:'application/octet-stream'})
}
export async function exportCopy(log:Log){
 await download(await pack(log),'Daybloom-'+keyDay()+'-'+live.head.id.slice(0,6)+'.bloom')
}
export async function disconnect(){await write({drive:undefined});linked=undefined}
export async function importFile(blob:Blob,password:string,legacy:boolean,log:Log){
 let data:Book,media:Map<string,Blob>
 if(legacy){const parsed=await inspectZip(blob,log);data=parsed.data;media=parsed.files}
 else{const v=await header(blob,password);data=v.data;media=await loadMedia(v,log,v.media)}
 const prior=current()
 verify(prior.settings.spaces.length+data.settings.spaces.length<=300,'Too many spaces to import.')
 const spaceIDs=new Map(data.settings.spaces.map(s=>[s.id,uid()]))
 const ids=new Map(data.items.map(m=>[m.id,uid()]))
 const map=new Map<string,string>()
 for(const [id,b] of media){
   log('Encrypting file '+(map.size+1)+' of '+media.size+'…')
   map.set(id,await upload(b))
 }
 const spaces=data.settings.spaces.map(s=>({id:spaceIDs.get(s.id)!,name:('Imported · '+s.name).slice(0,55)}))
 const items=data.items.map(m=>({...m,id:ids.get(m.id)!,space:spaceIDs.get(m.space)!,files:m.files.map(id=>map.get(id)!),
   links:m.links.filter(k=>ids.has(k)).map(k=>ids.get(k)!),poster:m.poster==='weekend'?'weekend':m.poster?map.get(m.poster):undefined}))
 const book={settings:{...prior.settings,spaces:[...prior.settings.spaces,...spaces]},items:[...prior.items,...items]}
 return {book,space:spaces[0].id}
}
export async function sync(action:'new'|'link'|'manual'|'auto',log:Log,safe:()=>boolean){
 const t=action==='new'||action==='link'?await choose(action==='new'):linked
 verify(t,'Select a Drive file first.')
 await permit(t,action!=='auto')
 const before=live
 const check=()=>verify(before===live&&safe(),'Diary changed. Sync again after saving.')
 const remote=async()=>{
   const v=await header(await readFile(t),before.key)
   verify(saltText(v.head.salt)===saltText(before.head.salt),'This file is a different diary.')
   return v
 }
 let base=''
 if(action!=='new'){
   log('Checking the linked file…')
   const v=await remote()
   base=v.head.id
   check()
   if(base===before.head.id){
      if(action!=='auto')await loadMedia(v,log,v.media)
   }else if(v.data.parents.includes(before.head.id)){
      log('Loading newer memories…')
      check()
      await adopt(v,v.media,log,t,undefined,check)
      return true
   }else if(!before.data.parents.includes(base)){
      throw Error('Both copies have changes. Save a separate encrypted copy, then import the other file as new spaces. Disconnect and create a new Drive file for the combined diary.')
   }
 }
 if(base!==before.head.id){
   const bytes=await pack(log)
   if(base)verify((await remote()).head.id===base,'The shared diary changed. Sync again.')
   else verify((await readFile(t)).size===0,'Choose a new file name. Daybloom will not replace an existing file.')
   check()
   log('Writing encrypted diary…')
   await writeFile(t,bytes)
   const result=await remote()
   verify(result.head.id===before.head.id,'File update pending. Check Drive and retry.')
   await loadMedia(result,log,result.media)
 }
 if(t!==linked){await write({drive:t});linked=t}
 return false
}
