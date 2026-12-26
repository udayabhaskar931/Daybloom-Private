import {type Book,type Memory} from './model'
import {snapshot} from './api/schema'
type Progress=(s:string)=>void
const bad='This file is incomplete or is not an original Daybloom ZIP.'
function verify(value:unknown,msg=bad):asserts value {if(!value)throw Error(msg)}
const crcTable=Uint32Array.from({length:256},(_,n)=>{
 for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1
 return n>>>0
})
async function crc32(blob:Blob){
 let n=-1
 const stream=blob.stream().getReader()
 while(true){
   const {done,value}=await stream.read()
   if(done)break
   for(const b of value)n=crcTable[(n^b)&255]^(n>>>8)
 }
 return (n^-1)>>>0
}
type Member={offset:number,size:number,crc:number}
type ImportPlan={data:Book,files:Map<string,Blob>}
// Read only uncompressed Daybloom archives. Validate member names, lengths,
// contents and references before sending any media to the diary.
export async function inspectZip(zip:Blob,progress:Progress):Promise<ImportPlan>{
 const view=async(p:number,n:number)=>new DataView(await zip.slice(p,p+n).arrayBuffer())
 verify(zip.size>=22&&zip.size<=4294967295)
 const end=await view(zip.size-22,22),size=end.getUint32(12,true),offset=end.getUint32(16,true),count=end.getUint16(10,true)
 verify(end.getUint32(0,true)===0x06054b50&&offset+size===zip.size-22&&size<=16000000&&count>0)
 const table=await view(offset,size),members=new Map<string,Member>(),decoder=new TextDecoder()
 let p=0
 for(let i=0;i<count;i++){
  verify(p+46<=size&&table.getUint32(p,true)===0x02014b50)
  const len=table.getUint16(p+28,true),n=table.getUint32(p+24,true)
  verify(len<190&&p+46+len<=size&&table.getUint16(p+10,true)===0&&!(table.getUint16(p+8,true)&1)&&n===table.getUint32(p+20,true))
  const name=decoder.decode(new Uint8Array(table.buffer,p+46,len))
  verify(!members.has(name)&&/^(Daybloom\.json|Diary\.txt|media\/[\w-]+\.[\w+-]+)$/.test(name))
  members.set(name,{offset:table.getUint32(p+42,true),size:n,crc:table.getUint32(p+16,true)})
  p+=46+len+table.getUint16(p+30,true)+table.getUint16(p+32,true)
 }
 verify(p===size)
 async function member(name:string,type:string,limit:number){
  const e=members.get(name);verify(e&&e.size>0&&e.size<=limit&&e.offset+30<offset)
  const h=await view(e.offset,30)
  const len=h.getUint16(26,true),begin=e.offset+30+len+h.getUint16(28,true)
  verify(h.getUint32(0,true)===0x04034b50&&len===name.length&&begin+e.size<=offset)
  verify((await zip.slice(e.offset+30,e.offset+30+len).text())===name)
  const part=zip.slice(begin,begin+e.size,type)
  verify((await crc32(part))===e.crc,'A file failed its integrity check. Choose a different backup.')
  return part
 }
 const manifest=await member('Daybloom.json','application/json',32000000)
 await member('Diary.txt','text/plain',64000000)
 const raw=JSON.parse(await manifest.text())
 const parsed=snapshot.safeParse({...raw,revision:'portable'})
 verify(parsed.success&&raw.paths&&typeof raw.paths==='object')
 const data:Book={items:parsed.data.items,settings:parsed.data.settings}
 const files=new Map<string,Blob>(),refs=new Map<string,string>()
 const spaceIDs=new Set(data.settings.spaces.map(s=>s.id)),ids=new Set<string>()
 for(const m of data.items){
  verify(spaceIDs.has(m.space)&&!ids.has(m.id)&&!m.trashed&&Number.isFinite(Date.parse(m.day)))
  ids.add(m.id)
  const kind=m.kind==='photo'?'image':m.kind
  verify(['image','audio','video'].includes(kind)?m.files.length>0:m.files.length===0)
  for(const id of m.files)refs.set(id,kind)
  if(m.poster&&m.poster.includes('_')){
   if(raw.paths[m.poster])refs.set(m.poster,'image')
   else delete m.poster
  }
 }
 let n=0
 for(const [id,kind] of refs){
  const name=raw.paths[id];verify(typeof name==='string'&&name.startsWith('media/'+id+'.'))
  const ext=name.split('.').pop() as string
  const mime=raw.types?.[id]||kind+'/'+(({m4a:'mp4',mp3:'mpeg',jpg:'jpeg'} as Record<string,string>)[ext]||ext)
  verify(typeof mime==='string'&&mime.startsWith(kind+'/')&&/^(image\/(jpeg|png|gif|webp|avif|bmp)|video\/(mp4|webm|quicktime|ogg)|audio\/(webm|ogg|mpeg|mp4|mp3|wav|x-wav|x-m4a|aac))$/.test(mime))
  progress('Checking file '+(++n)+' of '+refs.size+'…')
  files.set(id,await member(name,mime,80*1024*1024))
 }
 return {data,files}
}
