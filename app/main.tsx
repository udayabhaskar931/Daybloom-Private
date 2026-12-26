import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {LockKeyhole,Eye,EyeOff,ArrowRight,LoaderCircle,ShieldCheck,FolderOpen,ChevronLeft} from 'lucide-react'
import App from './page'
import * as vault from './vault'
import {choose,canLink,android} from './documents'
if(!android&&location.hostname==='127.0.0.1'){
 const ping=()=>fetch('/alive',{method:'POST'}).catch(()=>{})
 ping();setInterval(ping,15000)
 addEventListener('pagehide',()=>navigator.sendBeacon('/closed'))
}
function Gate(){
 const [ready,show]=useState(false),[local,found]=useState<boolean|null>(null),[file,pick]=useState<Blob|null>(null)
 const [mode,go]=useState<'create'|'unlock'|'drive'|'copy'>('create')
 const [password,pass]=useState(''),[repeat,confirmPass]=useState(''),[visible,see]=useState(false)
 const [status,progress]=useState(''),[error,fail]=useState('')
 useEffect(()=>{
  vault.hasLocal().then(b=>{found(b);go(b?'unlock':'create')}).catch(()=>fail('Local storage is unavailable. Check your device permissions.'))
 },[])
 function route(m:typeof mode){pass('');confirmPass('');fail('');see(false);pick(null);go(m)}
 async function submit(e:React.FormEvent){
  e.preventDefault()
  if(status||local===null)return
  fail('')
  if(mode==='create'&&password!==repeat)return fail('Passwords do not match.')
  if(mode==='copy'&&!file)return fail('Choose your .bloom file first.')
  if(local&&mode==='copy'&&!confirm('Recovery replaces the entire local diary and its local history after checking the file. Continue only if you have saved your current diary elsewhere or cannot open it.'))return
  progress('Opening diary…')
  try{
   if(mode==='drive')await vault.openFrom(password,progress,undefined,await choose(false))
   else if(mode==='create')await vault.create(password)
   else if(mode==='unlock')await vault.unlock(password,progress)
   else await vault.openFrom(password,progress,file!,undefined,!!local)
   pass('');confirmPass('');pick(null)
   navigator.storage?.persist?.().catch(()=>{})
   show(true)
  }catch(e){fail(vault.message(e))}
  finally{progress('')}
 }
 if(ready)return <App/>
 const first=mode==='create',unlock=mode==='unlock',drive=mode==='drive'
 return <main className="sky gate">
 <div className="gate-card glass">
 <div className="row gate-brand"><img width={55} height={55} alt="" src="/icon192.png"/><div><b>Daybloom</b><div className="eyebrow"><LockKeyhole size={12}/> PRIVATE DIARY</div></div></div>
 {local!==null?<form onSubmit={submit} className="stack" autoComplete="off">
 <div><h1>{first?'Start your diary':unlock?'Welcome back':drive?'Open from Drive':'Restore a copy'}</h1>
 <p>{first?'Create a password for your entries, photos and recordings.':unlock?'Enter your password to open this device’s encrypted diary.':drive?'Enter the original password, then select the same .bloom file in Google Drive.':'Select an encrypted .bloom file. This restores an offline copy with its original password.'}</p></div>
 {mode==='copy'&&<input type="file" aria-label="Encrypted diary" accept=".bloom,application/octet-stream" onChange={e=>pick(e.target.files?.[0]||null)}/>}
 <label className="pass-label">Diary password
 <span className="pass-field"><input value={password} required minLength={first?12:1} maxLength={1024} type={visible?'text':'password'} name="diary" onChange={e=>pass(e.target.value)} placeholder={first?'At least 12 characters':'Your password'} autoComplete="off"/>
 <button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>see(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></span></label>
 {first&&<><label className="pass-label">Confirm password<input required type={visible?'text':'password'} autoComplete="off" value={repeat} placeholder="Type it again" onChange={e=>confirmPass(e.target.value)}/></label>
 <div className="protect"><ShieldCheck size={19}/><span>Keep your password somewhere safe. There’s no reset or recovery key.</span></div></>}
 <button className="primary" disabled={!!status}>{status?<><LoaderCircle className="spin" size={19}/>{status}</>:<>{first?'Create private diary':unlock?'Unlock diary':drive?'Choose Drive file':'Restore diary'}<ArrowRight size={18}/></>}</button>
 {!status&&<div className="gate-links">
 {first&&canLink&&<button type="button" onClick={()=>route('drive')}><FolderOpen size={17}/>Open from Google Drive</button>}
 {first||unlock?<button type="button" onClick={()=>route('copy')}>{unlock?'Recover from a backup':'Restore an encrypted copy'}</button>:<button type="button" onClick={()=>route(local?'unlock':'create')}><ChevronLeft size={17}/>Back</button>}
 </div>}
 </form>:!error&&<LoaderCircle className="spin"/>}
 {error&&<p className="error" role="alert">{error}</p>}
 </div>
 </main>
}
createRoot(document.getElementById('root')!).render(<Gate/>)
