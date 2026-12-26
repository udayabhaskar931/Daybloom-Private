const encoder=new TextEncoder()
export const utf=(v:string)=>encoder.encode(v)
export const random=(n:number)=>crypto.getRandomValues(new Uint8Array(n))
export const saltText=(s:Uint8Array)=>Array.from(s,n=>n.toString(16).padStart(2,'0')).join('')
export async function derive(password:string,salt:Uint8Array<ArrayBuffer>){
 const material=await crypto.subtle.importKey('raw',utf(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(k:CryptoKey,tag:string,bytes:BufferSource){
 const iv=random(12)
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf('Daybloom.1.'+tag),tagLength:128},k,bytes)
 return new Blob([iv,data])
}
export async function open(k:CryptoKey,tag:string,b:Blob){
 const iv=await b.slice(0,12).arrayBuffer()
 return crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:utf('Daybloom.1.'+tag),tagLength:128},k,await b.slice(12).arrayBuffer())
}
export const CHUNK=2*1024*1024
export const sealedSize=(n:number)=>n+Math.ceil(n/CHUNK)*28
export async function encryptMedia(k:CryptoKey,id:string,file:Blob){
 const chunks:Blob[]=[]
 for(let pos=0;pos<file.size;pos+=CHUNK){
  chunks.push(await seal(k,id+'/'+pos,await file.slice(pos,pos+CHUNK).arrayBuffer()))
 }
 return new Blob(chunks)
}
export async function decryptMedia(k:CryptoKey,id:string,info:{size:number,type:string},file:Blob){
 if(!file||file.size!==sealedSize(info.size))throw Error('Missing or truncated attachment.')
 const chunks:ArrayBuffer[]=[]
 for(let pos=0,i=0;pos<info.size;pos+=CHUNK,i+=CHUNK+28){
  chunks.push(await open(k,id+'/'+pos,file.slice(i,i+CHUNK+28)))
 }
 return new Blob(chunks,{type:info.type})
}
