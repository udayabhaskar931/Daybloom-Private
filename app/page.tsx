'use client'
import React,{useState,useEffect,useRef} from 'react'
import {CloudCheck,LayoutGrid,History,CalendarDays,ChevronDown,Search,Heart,Undo2,Redo2,Scan,Minus,Plus,Link2,CircleHelp,Check,Trash2,Download,RotateCcw,CloudUpload,PenLine,LoaderCircle,Palette,X,Folder,ChevronRight,Settings,Images} from 'lucide-react'
import {type Kind,type Mode,type Camera,type Position,type Memory,type Theme,type Settings as Prefs,kinds,uid,fresh,fit,openSpot,keyDay,label} from './model'
import {Editor,Detail,Modal,type Editing,mediaKind,checkFiles} from './editor'
import {Canvas,zoomAt} from './canvas'
import {Browse,Finder,Row} from './browse'
import {icons} from './cards'
import {Drive} from './drive'
import {LockKeyhole,FolderSync,ShieldCheck,CloudOff} from 'lucide-react'
import {useBook} from './data'
import {target as fileTarget} from './vault'
type Popup='drive'|'search'|'favorites'|'preferences'|'help'|'spaces'|'trash'
const modes={Canvas:LayoutGrid,Timeline:History,Calendar:CalendarDays}
const themes:Record<Theme,string>={sky:'Daydream',dusk:'Sunset',mint:'Meadow',paper:'Paper'}
function initialCamera(list:Memory[]):Camera{
 if(list.length&&list.every(m=>m.example)){
   if(innerWidth<700)return {x:6,y:-14,zoom:Math.min(.96,(innerWidth-52)/330,Math.max(.66,(innerHeight-268)/565))}
   return {x:0,y:0,zoom:Math.max(.45,Math.min(1.3,(innerWidth-116)/1100,(innerHeight-205)/595))}
 }
 if(!list.length)return {x:0,y:0,zoom:1}
 const all=fit(list,innerWidth,innerHeight)
 if(all.zoom<.65){
   const latest=list.find(m=>m.kind!=='sticker')||list[0]
   return {x:latest.x,y:latest.y,zoom:Math.min(1,(innerWidth-52)/latest.width)}
 }
 return {...all,zoom:Math.min(1.15,all.zoom)}
}
export default function App(){
 const controller=useBook()
 const {book,commit,undo,redo,canUndo,canRedo,saving,error,flush,warning,status}=controller
 const ready=true
 const [space,setSpace]=useState('home'),[mode,switchMode]=useState<Mode>('Canvas'),[day,changeDay]=useState('')
 const [camera,move]=useState<Camera>({x:0,y:0,zoom:1}),[pan,hold]=useState(false)
 const [modal,pop]=useState<Popup|null>(null),[view,inspect]=useState(''),[edit,compose]=useState<Editing|null>(null)
 const [link,connect]=useState<string|null>(null),[query,find]=useState(''),[note,speak]=useState('')
 const [name,typeName]=useState(''),[rename,renaming]=useState(false),[sure,confirm]=useState('')
 const [target,aim]=useState<Position|null>(null)
 const [initialized,on]=useState(false)
 const timer=useRef(0),lastSpace=useRef(''),readyCam=useRef(false)
 const {settings,items}=book, current=settings.spaces.find(s=>s.id===space)||settings.spaces[0]
 const cards=items.filter(m=>!m.trashed&&m.space===current.id).sort((a,b)=>b.day.localeCompare(a.day)||b.z-a.z)
 const maxZ=Math.max(0,...cards.map(m=>m.z)), selected=cards.find(m=>m.id===view)
 const trash=items.filter(m=>m.trashed&&m.space===current.id)
 const demo=cards.filter(m=>m.example)
 const dialog=!!(modal||selected||edit)
 function message(t:string){speak(t);clearTimeout(timer.current);timer.current=window.setTimeout(()=>speak(''),3000)}
 function close(){pop(null);compose(null);inspect('');confirm('');hold(false)}
 function popup(p:Popup){close();pop(p);connect(null);find('');typeName('');renaming(false)}
 function go(m:Mode){switchMode(m);connect(null);hold(false)}
 function focus(m:Memory){
   close();go('Canvas');move({x:m.x,y:m.y,zoom:Math.min(1.14,(innerWidth-46)/m.width)})
 }
 function prefs(p:Partial<Prefs>){commit({...book,settings:{...settings,...p}})}
 function update(m:Memory){commit({...book,items:items.map(i=>i.id===m.id?m:i)})}
 function showAll(){move(fit(cards,innerWidth,innerHeight))}
 function openCard(m:Memory){
   if(link!==null){
     if(!link){connect(m.id);return}
     if(link===m.id){connect('');return}
     const other=cards.find(n=>n.id===link)
     if(!other){connect(null);return}
     if(m.links.includes(link)||other.links.includes(m.id)){unlink(m,other);message('Link removed')}
     else {update({...other,links:[...other.links,m.id]});message('Memories linked')}
     connect(null);return
   }
   close();inspect(m.id)
 }
 function unlink(a:Memory,b:Memory){
   commit({...book,items:items.map(i=>i.id===a.id?{...a,links:a.links.filter(s=>s!==b.id)}:i.id===b.id?{...b,links:b.links.filter(s=>s!==a.id)}:i)})
 }
 function create(kind:Kind,pos?:Position,files?:File[],date?:string){
   close();connect(null);aim(pos||null)
   const m=fresh(kind,current.id,date||(mode==='Calendar'?day:keyDay()))
   compose({memory:m,files})
 }
 function drop(files:File[],pos?:Position){
   if(!files.length)return
   const kind=mediaKind(files[0]);if(!kind)return message('Drop a photo, audio file or video.')
   const msg=checkFiles(files,kind);if(msg)return message(msg)
   create(kind,pos,files)
 }
 function save(m:Memory){
   if(edit?.existing){update(m);close();message('Memory updated');return}
   const pt=target||openSpot(cards,{x:camera.x,y:camera.y},m)
   const next={...m,...pt,z:maxZ+1}
   commit({...book,items:[...items,next]})
   close();go('Canvas')
   const zoom=Math.min(Math.max(camera.zoom,.8),1.3,(innerWidth-45)/m.width)
   if(Math.abs(pt.x-camera.x)*zoom+m.width*zoom/2>innerWidth/2-20||Math.abs(pt.y-camera.y)*zoom+150*zoom>innerHeight/2-110||camera.zoom!==zoom)move({...pt,zoom})
   message(m.kind==='sticker'?'Sticker added':'Memory added')
 }
 function spaces(){
   if(!name.trim())return
   if(!rename&&settings.spaces.length>=300)return alert('You can keep up to 300 spaces.')
   if(rename){prefs({spaces:settings.spaces.map(s=>s.id===current.id?{...s,name:name.trim()}:s)});close();return}
   const id=uid();prefs({spaces:[...settings.spaces,{id,name:name.trim()}]});setSpace(id);close();go('Canvas')
 }
 function removeDemo(){
   commit({...book,items:items.map(m=>m.space===current.id&&m.example?{...m,trashed:true}:m)})
   close();message('Examples moved to trash')
 }
 function purge(m:Memory){
   commit({...book,items:items.filter(i=>i.id!==m.id).map(i=>i.links.includes(m.id)?{...i,links:i.links.filter(id=>id!==m.id)}:i)},true)
   confirm('')
 }
 useEffect(()=>{
   if(!ready)return
   changeDay(keyDay())
   try{const id=localStorage.getItem('daybloom-space');if(id&&settings.spaces.some(s=>s.id===id))setSpace(id)}catch{}
   on(true)
 },[ready])
 useEffect(()=>{
   if(!initialized||lastSpace.current===current.id)return
   lastSpace.current=current.id;readyCam.current=false
   let cam=initialCamera(cards)
   try{
     localStorage.setItem('daybloom-space',current.id)
     const raw=localStorage.getItem('daybloom-camera-'+current.id)
     if(raw){const c=JSON.parse(raw);if(c.zoom>0&&isFinite(c.x)&&isFinite(c.y)&&Math.abs(c.w-innerWidth)<90&&c.zoom<=4&&c.zoom>=.001)cam={x:c.x,y:c.y,zoom:c.zoom}}
   }catch{}
   move(cam)
 },[initialized,current.id])
 useEffect(()=>{
   if(!initialized)return
   if(!readyCam.current){readyCam.current=true;return}
   let saved=false
   const write=()=>{if(saved)return;try{localStorage.setItem('daybloom-camera-'+current.id,JSON.stringify({...camera,w:innerWidth}));saved=true}catch{}}
   const id=window.setTimeout(write,170)
   window.addEventListener('pagehide',write)
   return ()=>{clearTimeout(id);window.removeEventListener('pagehide',write)}
 },[camera,initialized,current.id])
 useEffect(()=>{
   if(!initialized||dialog||status)return
   const down=(e:KeyboardEvent)=>{
     if(e.key==='Escape'){connect(null);hold(false);return}
     if(e.key==='/'||((e.metaKey||e.ctrlKey)&&e.key==='k')){e.preventDefault();popup('search');return}
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
     if(e.ctrlKey||e.metaKey||e.altKey)return
     if(e.key==='n')create('entry')
     if(e.key==='?')popup('help')
     if(mode!=='Canvas')return
     if(e.code==='Space'&&!(e.target as HTMLElement).closest('button')){e.preventDefault();hold(true)}
     if(e.key==='0')showAll()
     if(['+','=','-'].includes(e.key))move(zoomAt(camera,e.key==='-'?.85:1.18))
     if(e.key.startsWith('Arrow')){
       e.preventDefault()
       const v=85/camera.zoom
       move({...camera,x:camera.x+(e.key==='ArrowLeft'?-v:e.key==='ArrowRight'?v:0),y:camera.y+(e.key==='ArrowUp'?-v:e.key==='ArrowDown'?v:0)})
     }
   }
   const up=(e:KeyboardEvent)=>{if(e.code==='Space')hold(false)}
   const paste=(e:ClipboardEvent)=>{if(e.clipboardData?.files.length)drop(Array.from(e.clipboardData.files))}
   const blur=()=>hold(false)
   window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('paste',paste);window.addEventListener('blur',blur)
   return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('paste',paste);window.removeEventListener('blur',blur)}
 })
   if(!initialized)return <main className="sky starting"><LoaderCircle className="spin"/></main>
 const grid=mode==='Canvas'
 return <main className={'app '+settings.theme} inert={!!status&&!dialog}>
 {grid?<Canvas items={cards} camera={camera} move={move} change={update} inspect={openCard} create={p=>create('note',p)} linking={link} pan={pan} dots={settings.dots} drop={drop}/>:
 <Browse items={cards} calendar={mode==='Calendar'} create={d=>create('entry',undefined,undefined,d)} open={openCard} day={day} changeDay={changeDay}/>}
 {grid&&cards.length===0&&<div className="blank"><img width={60} src="/favicon.svg" alt=""/><h2>What do you want to remember?</h2><p>Write a few words or drop a photo anywhere.</p><button className="primary" onClick={()=>create('entry')}><PenLine size={18}/>Write an entry</button><button className="start-import" onClick={()=>popup('drive')}>Connect Drive or import memories</button></div>}
 <header>
   <div className="brand glass"><img src="/favicon.svg" alt=""/><strong>Daybloom</strong><i/><button onClick={()=>popup('spaces')} title="Switch space"><span className="truncate">{current.name}</span><ChevronDown size={16}/></button></div>
   <nav className="glass">{(Object.keys(modes) as Mode[]).map(k=>{const Icon=modes[k];return <button key={k} aria-pressed={mode===k} onClick={()=>go(k)}><Icon size={18}/>{k}</button>})}</nav>
   <div className="right">
    <button className="glass search-trigger" aria-label="Search memories" onClick={()=>popup('search')}><Search size={19}/><span>Search</span><kbd>/</kbd></button>
    <button className="glass circle" title="Favorites" aria-label="Favorites" onClick={()=>popup('favorites')}><Heart size={21}/></button>
    <button className="glass circle" title="Settings" aria-label="Settings" onClick={()=>popup('preferences')}><Settings size={21}/></button>
   </div>
 </header>
 {grid&&<><div className="undo-corner">
 <div className="glass small-tools"><button title="Undo" aria-label="Undo" onClick={undo} disabled={!canUndo}><Undo2/></button><button title="Redo" aria-label="Redo" disabled={!canRedo} onClick={redo}><Redo2/></button></div>
 <button className="glass circle help" title="Help and shortcuts" aria-label="Help and shortcuts" onClick={()=>popup('help')}><CircleHelp size={21}/></button>
 </div>
 <div className="zoom glass small-tools">
 <button aria-label="Zoom out" title="Zoom out" onClick={()=>move(zoomAt(camera,1/1.2))}><Minus/></button>
 <button aria-label="Reset zoom" className="percent" onClick={()=>move({...camera,zoom:1})}>{Math.round(camera.zoom*100)}%</button>
 <button aria-label="Zoom in" title="Zoom in" onClick={()=>move(zoomAt(camera,1.2))}><Plus/></button><i/>
 <button aria-label="Fit all memories" title="Fit all memories (0)" onClick={showAll}><Scan/></button>
 </div></>}
 <div className="dock glass">
 {(Object.keys(kinds) as Kind[]).map(k=>{const Icon=icons[k];return <button key={k} title={'Add '+kinds[k].toLowerCase()} onClick={()=>create(k)}><span className={'tool-icon '+k}><Icon/></span>{k==='sticker'?'Stickers':kinds[k]}</button>})}
 {grid&&<><i/><button className={link!==null?'active':''} onClick={()=>connect(link===null?'':null)} title="Connect memories"><span className="tool-icon connection"><Link2/></span>Link</button></>}
 </div>
 {link!==null&&<div className="toast glass row">{link?'Choose a second memory to link or unlink':'Choose the first memory'}<button className="round" onClick={()=>connect(null)}><X size={17}/></button></div>}
 {note&&link===null&&!dialog&&!error&&<div className="toast glass" role="status">{note}</div>}
 {error?<div className="save-error glass row wrap" role="alert"><span>{error}</span><button className="soft" onClick={flush}>Retry</button></div>:
 <button className={'saving glass vault-state '+(warning?'attention':'')} title={warning||status||'Storage and recovery'} aria-label="Storage and recovery" disabled={saving||!!status} onClick={()=>popup('drive')}>{saving||status?<LoaderCircle className="spin" size={17}/>:warning?<CloudOff size={17}/>:<ShieldCheck size={17}/>}{saving?'Encrypting…':status?'Syncing…':warning?'Check Drive':fileTarget()?(controller.pending?'Sync pending':'Drive linked'):'On this device'}</button>}
 {edit&&<Editor editing={edit} close={close} save={save}/>}
 {selected&&<Detail key={selected.id} m={selected} close={close} change={update} edit={()=>{inspect('');compose({memory:selected,existing:true})}} locate={()=>focus(selected)} related={cards.filter(c=>selected.links.includes(c.id)||c.links.includes(selected.id))} unlink={n=>unlink(n,selected)} open={openCard} link={()=>{focus(selected);connect(selected.id)}} remove={()=>{update({...selected,trashed:true});close();message('Moved to trash')}} front={()=>{update({...selected,z:maxZ+1});focus(selected)}} search={tag=>{popup('search');find('#'+tag)}}/>}
 {(modal==='search'||modal==='favorites')&&<Finder items={cards} open={openCard} close={close} initial={query} hearts={modal==='favorites'}/>}
 {modal==='spaces'&&<Modal title="Your spaces" close={close}><div className="stack">
 {settings.spaces.map(s=><div key={s.id} className="row"><button className={'space-option grow '+(s.id===current.id?'picked':'')} onClick={()=>{setSpace(s.id);go('Canvas');close()}}><Folder size={19}/><strong className="truncate grow">{s.name}</strong><small>{items.filter(m=>m.space===s.id&&!m.trashed&&m.kind!=='sticker').length} memories</small>{s.id===current.id&&<Check size={18}/>}</button>{s.id===current.id&&<button className="round" title="Rename space" onClick={()=>{renaming(true);typeName(s.name)}}><PenLine size={18}/></button>}</div>)}
 <b>{rename?'Rename this space':'Start a new space'}</b>
 <div className="row"><input placeholder="Space name" aria-label="Space name" maxLength={55} value={name} onChange={e=>typeName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')spaces()}}/><button className="primary" disabled={!name.trim()} onClick={spaces}>{rename?'Rename':'Create'}</button></div>
 {rename&&<button className="soft" onClick={()=>{renaming(false);typeName('')}}>Cancel rename</button>}
 {demo.length>0&&<button className="soft" onClick={removeDemo}>Move examples to trash</button>}
 </div></Modal>}
 {modal==='drive'&&<Drive controller={controller} close={close} select={id=>{setSpace(id);go('Canvas')}}/>}
 {modal==='preferences'&&<Modal title="Settings" close={close}><div className="stack">
 <button className="pref-row" disabled={saving||!!status||!!error} onClick={()=>location.reload()}><LockKeyhole/>Lock diary<ChevronRight/></button>
 <button className="pref-row" disabled={saving||!!error||!!status} onClick={()=>popup('drive')}><FolderSync/>Storage &amp; recovery<ChevronRight/></button>
 <div className="row"><Palette size={18}/><b>Canvas background</b></div>
 <div className="theme-grid">{(Object.keys(themes) as Theme[]).map(t=><button className={settings.theme===t?'picked':''} key={t} onClick={()=>prefs({theme:t})}><span className={t}/>{themes[t]}</button>)}</div>
 <label className="between pref-row">Show dotted grid<input type="checkbox" checked={settings.dots} onChange={e=>prefs({dots:e.target.checked})}/></label>
 <button className="pref-row" onClick={()=>popup('spaces')}><Folder/>Manage spaces<ChevronRight/></button>
 <button className="pref-row" onClick={()=>popup('trash')}><Trash2/>Trash · {trash.length}<ChevronRight/></button>
 {demo.length>0&&<button className="pref-row" onClick={removeDemo}><Images/>Move examples to trash<ChevronRight/></button>}
 <button className="pref-row" onClick={()=>popup('help')}><CircleHelp/>How to use Daybloom<ChevronRight/></button>
 <div className="backup"><strong>Your private diary</strong><p>Saved entries and media are encrypted locally. Daybloom locks after five minutes without activity or one minute in the background. Save open edits before stepping away.</p></div>
 </div></Modal>}
 {modal==='trash'&&<Modal title="Trash" close={close}><div className="stack">{!trash.length?<p className="empty-text">No deleted memories in this space.</p>:trash.map(m=><div className="stack" key={m.id}><div className="row"><div className="grow truncate">{label(m)}</div><button className="soft" onClick={()=>{update({...m,trashed:false});focus(m)}}><RotateCcw size={15}/> Restore</button><button className="round danger" title="Remove from diary" onClick={()=>confirm(m.id)}><Trash2 size={17}/></button></div>
 {sure===m.id&&<div className="row wrap"><span>Remove from the diary and clear undo history? Local history and earlier backups can still contain this memory.</span><button className="soft" onClick={()=>confirm('')}>Cancel</button><button className="soft danger" onClick={()=>purge(m)}>Remove from diary</button></div>}</div>)}</div></Modal>}
 {modal==='help'&&<Modal title="Using Daybloom" close={close}><div className="stack guide">
 <b>Move through your canvas</b><p>Drag empty space, scroll, or use the arrow keys. Shift + scroll moves sideways. Pinch or use Ctrl + scroll to zoom. Press 0 to fit everything.</p>
 <b>Collect a memory</b><p>Choose a tool at the bottom. You can also drop or paste a photo, video, or recording, or double-click empty space for a note.</p>
 <b>Make it yours</b><p>Drag a card to move it. Tap to write comments, edit its size and tilt, or bring it to the front. Choose Link and tap two memories to connect them. Repeat to unlink.</p>
 <b>Find your way back</b><p>Press / to search, N to write, or Ctrl + Z to undo. Tap the heart to save a favorite. Choose a calendar date to write about that day.</p>
 <b>Start fresh</b><p>Use the menu beside Daybloom to create new spaces. Bring in your old diary through Settings → Storage &amp; recovery → Import.</p>
 </div></Modal>}
 </main>
}
