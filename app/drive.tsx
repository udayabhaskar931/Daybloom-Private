import React,{useState,useEffect} from 'react'
import {Cloud,FolderOpen,Download,History,FileLock2,LoaderCircle,Plus,RefreshCw} from 'lucide-react'
import {Modal} from './editor'
import {android,canLink} from './documents'
import * as vault from './vault'
import type {useBook} from './data'
export function Drive({controller:c,close,select}:{controller:ReturnType<typeof useBook>,close:()=>void,select:(id:string)=>void}){
 const [tab,go]=useState<'Drive'|'Import'|'History'>('Drive')
 const [status,tell]=useState(''),[error,fail]=useState(''),[ok,note]=useState('')
 const [versions,list]=useState<Awaited<ReturnType<typeof vault.versions>>>([])
 const [password,pass]=useState(''),[file,pick]=useState<File>(),[old,legacy]=useState(true)
 const target=vault.target(),pending=status||c.status
 const busy=!!pending||c.saving
 useEffect(()=>{vault.versions().then(list)},[c.book])
 async function run(action:()=>Promise<void>){
  c.clear();fail('');note('');tell('Preparing…')
  try{await action()}catch(e){fail(vault.message(e))}
  finally{tell('')}
 }
 function connect(action:'manual'|'new'|'link'){
   fail('');note('');void c.sync(action)
 }
 return <Modal title="Storage & recovery" close={close} locked={busy}><div className="stack drive-info" data-working={busy||undefined}>
 <div className="drive-tabs">{(['Drive','Import','History'] as const).map(t=><button key={t} disabled={busy} aria-pressed={tab===t} onClick={()=>{go(t);fail('');note('');pass('');pick(undefined)}}>{t}</button>)}</div>
 {tab==='Drive'?<>
 <div className="transfer-hero"><Cloud/><div><strong>Google Drive</strong>
 <p>{target?'Linked file · '+target.name:'Your diary stays on this device until you choose a file.'}</p></div></div>
 {target?<><p>Daybloom checks this file at unlock, after saves and when you return. Keep the app open until it finishes. Wait for Drive to sync before editing on another device.</p>
 <div className="row wrap"><button className="primary" disabled={busy} onClick={()=>connect('manual')}><RefreshCw size={17}/>Sync now</button>
 <button className="soft" disabled={busy} onClick={()=>run(async()=>{await vault.disconnect();note('Disconnected. Both copies are still available.')})}>Disconnect</button></div></>:canLink?<div className="instruction"><strong><FolderOpen size={18}/>Connect your diary</strong>
 <p>{android?'Choose Google Drive in the Android file picker. Your Drive app must support file edits.':'Sign in to Google Drive for desktop. In the file picker choose a private folder inside My Drive.'} Use a new filename. To open this diary on a second device, choose Open from Google Drive on its welcome screen.</p>
 <div className="row wrap" style={{marginTop:14}}><button disabled={busy} className="primary" onClick={()=>connect('new')}><Plus size={16}/>Create Drive file</button><button className="soft" disabled={busy} onClick={()=>connect('link')}>Relink same diary</button></div></div>:<p>Use the encrypted copy option below. This browser cannot link a file.</p>}
 <hr/><div className="instruction"><strong><FileLock2 size={18}/>Independent backup</strong>
 <p>Includes every space, media, comments and trash. The same password opens this file. Keep a dated copy on a separate drive.</p></div>
 <button className="soft" disabled={busy} onClick={()=>run(async()=>{await vault.exportCopy(tell);note('Check your saved .bloom file before moving or deleting anything.')})}><Download size={17}/>Save encrypted copy</button>
 </>:tab==='Import'?<>
 <div className="instruction"><strong>Bring memories into new spaces</strong><p>Your current spaces stay in place. Choose a file format.</p></div>
 <div className="drive-tabs">{[true,false].map(v=><button key={String(v)} disabled={busy} aria-pressed={v===old} onClick={()=>{legacy(v);pick(undefined);pass('');fail('')}}>{v?'Old Daybloom ZIP':'Encrypted .bloom'}</button>)}</div>
 {old?<p>In your original Daybloom, choose Settings → Download diary. Select that ZIP here without extracting it. The old ZIP is unencrypted. Keep it private.</p>:<input type="password" aria-label="Backup password" autoComplete="off" placeholder="Backup password" value={password} onChange={e=>pass(e.target.value)}/>}
 <input key={String(old)} aria-label="Backup file" type="file" disabled={busy} accept={old?'.zip,application/zip':'.bloom,application/octet-stream'} onChange={e=>pick(e.target.files?.[0])}/>
 <button disabled={busy||!file||(!old&&!password)} className="primary" onClick={()=>run(async()=>{
  const v=await vault.importFile(file!,password,old,tell);c.commit(v.book);select(v.space);close()
 })}>Import as new spaces</button>
 </>:<><div className="instruction"><strong><History size={18}/>Local history</strong><p>Up to 10 previous saves stay encrypted on this device. Restoring changes all spaces and becomes a new save.</p></div>
 {!versions.length&&<p>Earlier saves will appear here.</p>}
 {versions.map(v=><div className="between" key={v.id}><div><b>{v.at?new Date(v.at).toLocaleString():'Unreadable version'}</b><p>{v.count} cards</p></div>
 <button className="soft" disabled={busy||!v.at} onClick={()=>{if(confirm('Restore all spaces to this save? Your current version will be in History.'))run(async()=>{const b=await vault.previous(v.id,tell);c.commit(b,true);select(b.settings.spaces[0].id);close()})}}>Restore</button></div>)}</>}
 {pending&&<div role="status" className="status-line"><LoaderCircle className="spin" size={18}/>{pending}</div>}
 {(error||c.warning)&&<p role="alert" className="error">{error||c.warning}</p>}
 {(ok||c.success)&&<p className="success" role="status">{ok||c.success}</p>}
 </div></Modal>
}
