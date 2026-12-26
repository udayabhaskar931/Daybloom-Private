// A file is linked only after a system picker and a successful vault check.
type Perm={mode:'readwrite'}
export type Target=FileSystemFileHandle&{
 queryPermission:(o:Perm)=>Promise<string>
 requestPermission:(o:Perm)=>Promise<string>
} | {uri:string,name:string}
type HostWindow=Window & {
 Bloom?:{send:(id:number,action:string,data:string)=>void}
 bloomResult?:(id:number,error:string,result:string)=>void
 showSaveFilePicker?:(o:unknown)=>Promise<Target>
 showOpenFilePicker?:(o:unknown)=>Promise<Target[]>
}
const host=window as HostWindow
export const android=!!host.Bloom
const calls=new Map<number,[(v:string)=>void,(v:Error)=>void]>()
let n=0
host.bloomResult=(i,err,v)=>{
 const cb=calls.get(i)
 calls.delete(i)
 if(cb){if(err)cb[1](Error(err));else cb[0](v)}
}
function send(action:string,arg=''){
 const id=++n
 return new Promise<string>((yes,no)=>{
  calls.set(id,[yes,no])
  host.Bloom!.send(id,action,arg)
 })
}
export const canLink=android||!!(host.showSaveFilePicker&&host.showOpenFilePicker)
export async function choose(create:boolean,name='Daybloom.bloom',mime='application/octet-stream'):Promise<Target>{
 if(android)return JSON.parse(await send(create?'create':'choose',JSON.stringify({name,mime})))
 const opts={id:'daybloom',suggestedName:name}
 if(create)return host.showSaveFilePicker!(opts)
 return (await host.showOpenFilePicker!({id:'daybloom',multiple:false}))[0]
}
export async function permit(t:Target,manual:boolean){
 if('uri' in t)return
 const opts:Perm={mode:'readwrite'}
 if(await (manual?t.requestPermission(opts):t.queryPermission(opts))!=='granted')throw Error('Allow access with Sync now, or reconnect the file.')
}
function encode(bytes:Uint8Array){
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s)
}
export async function readFile(t:Target){
 if(!('uri'in t))return await t.getFile()
 const pieces:Blob[]=[]
 await send('read',t.uri)
 try{
  for(;;){
   const value=await send('next')
   if(!value)break
   pieces.push(new Blob([Uint8Array.from(atob(value),v=>v.charCodeAt(0))]))
  }
 }finally{await send('end')}
 return new Blob(pieces)
}
export async function writeFile(t:Target,blob:Blob){
 if(!('uri'in t)){
   const out=await t.createWritable()
   try{await out.write(blob);await out.close()}catch(e){await out.abort().catch(()=>{});throw e}
   return
 }
 await send('write',t.uri)
 try{
  for(let i=0;i<blob.size;i+=384*1024)
   await send('push',encode(new Uint8Array(await blob.slice(i,i+384*1024).arrayBuffer())))
  await send('finish')
 }catch(e){await send('end').catch(()=>{});throw e}
}
export async function download(blob:Blob,name:string){
 if(android){const target=await choose(true,name,blob.type||'application/octet-stream');await writeFile(target,blob);return}
 const el=document.createElement('a')
 el.download=name;el.href=URL.createObjectURL(blob);el.click()
 setTimeout(()=>URL.revokeObjectURL(el.href),30000)
}
