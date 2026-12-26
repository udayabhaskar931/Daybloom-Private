let opened:Promise<IDBDatabase>|undefined
export function database(){
 return opened??=new Promise<IDBDatabase>((yes,no)=>{
  const request=indexedDB.open('daybloom-private',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('vault')
  request.onsuccess=()=>yes(request.result)
  request.onerror=()=>no(request.error)
 })
}
export async function read<T>(key:string):Promise<T|undefined>{
 const db=await database()
 return new Promise((yes,no)=>{
  const r=db.transaction('vault','readonly').objectStore('vault').get(key)
  r.onsuccess=()=>yes(r.result)
  r.onerror=()=>no(r.error)
 })
}
export async function write(entries:Record<string,unknown>,expected?:string){
 const db=await database()
 return new Promise<void>((yes,no)=>{
  const tx=db.transaction('vault','readwrite',{durability:'strict'})
  const store=tx.objectStore('vault')
  let stale=false
  const apply=()=>{for(const [k,v] of Object.entries(entries))if(v===undefined)store.delete(k);else store.put(v,k)}
  if(expected!==undefined){
    const current=store.get('head')
    current.onsuccess=()=>{
      if((current.result?.id||'')!==expected){stale=true;tx.abort()}else apply()
    }
  }else apply()
  tx.oncomplete=()=>yes()
  tx.onabort=()=>no(Error(stale?'Another window changed the vault. Lock and reopen.':'Could not save locally. Check device storage.'))
 })
}
export async function prune(keep:Set<string>,expected:string){
 const db=await database()
 return new Promise<void>((yes,no)=>{
  const tx=db.transaction('vault','readwrite')
  const store=tx.objectStore('vault'),check=store.get('head')
  check.onsuccess=()=>{
   if(check.result?.id!==expected)return
   const c=store.openKeyCursor()
   c.onsuccess=()=>{const item=c.result;if(item){const k=String(item.key);if(k.startsWith('m:')&&!keep.has(k.slice(2)))store.delete(k);item.continue()}}
  }
  tx.oncomplete=()=>yes()
  tx.onabort=()=>no(tx.error)
 })
}
