'use client'
import {upload,exportOriginal} from './vault'
import React,{useEffect,useRef,useState} from 'react'
import {X,Mic,Upload,Check,Trash2,Square,Download,Pencil,LocateFixed,Link2,Plus,Send,Unlink,ChevronLeft,ChevronRight,MessagesSquare,ImagePlus,Layers,RotateCcw,Maximize2} from 'lucide-react'
import {icons,HeartButton,moods,stickers,Sticker} from './cards'
import {type Memory,type Kind,kinds,label,uid,source,showDay,time,widths} from './model'
export function Modal({children,close,title,wide=false,locked=false}:{children:React.ReactNode,close:()=>void,title:string,wide?:boolean,locked?:boolean}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const node=ref.current!;node.showModal();return ()=>node.close()},[])
  return <dialog aria-label={title} ref={ref} className={wide?'wide':''} onCancel={e=>{e.preventDefault();if(!locked)close()}} onClick={e=>{if(!locked&&e.target===ref.current)close()}}>
    <div className="modal">
     <div className="between modal-head"><h2>{title}</h2><button aria-label="Close" disabled={locked} className="round" onClick={close}><X/></button></div>
     {children}
    </div>
  </dialog>
}
export const fileTypes={photo:'image/jpeg,image/png,image/gif,image/webp,image/avif,image/bmp',video:'video/mp4,video/webm,video/quicktime,video/ogg',audio:'audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,audio/x-wav,audio/webm,audio/aac'}
export const mediaKind=(file:File):Kind|undefined=>file.type.startsWith('image/')?'photo':file.type.startsWith('video/')?'video':file.type.startsWith('audio/')?'audio':undefined
const MiB=1024*1024
export function checkFiles(files:File[],kind:Kind){
 if(!files.length)return 'Choose a file first.'
 if(files.length>(kind==='photo'?12:1))return kind==='photo'?'Choose up to 12 photos.':'Choose one recording or video at a time.'
 for(const file of files){
   if(!file.size||file.size>80*MiB)return 'Each file must be between 1 byte and 80 MB.'
   if(mediaKind(file)!==kind)return 'Choose one type of media at a time.'
   if(!Object.values(fileTypes).join(',').split(',').includes(file.type.split(';')[0]))return 'Unsupported file. Try a JPG, PNG, MP4, WebM or MP3.'
 }
 return ''
}
async function previewBlob(file:File){
  const video=file.type.startsWith('video')
  const el=document.createElement(video?'video':'img') as HTMLVideoElement|HTMLImageElement
  const url=URL.createObjectURL(file)
  try{
   const ready=await new Promise<boolean>(resolve=>{
    const timer=window.setTimeout(()=>resolve(false),8000)
    function finish(ok:boolean){clearTimeout(timer);resolve(ok)}
    if(el instanceof HTMLVideoElement){el.muted=true;el.playsInline=true;el.preload='auto'
      el.onloadedmetadata=()=>{if(isFinite(el.duration)&&el.duration>0)el.currentTime=Math.min(1.1,el.duration*.2)}
      el.onseeked=()=>finish(true)
      el.onloadeddata=()=>{if(!isFinite(el.duration)||!el.duration)finish(true)}
    }
    else el.onload=()=>finish(true)
    el.onerror=()=>finish(false);el.src=url
   })
   if(!ready)return
   const w=el instanceof HTMLVideoElement?el.videoWidth:el.naturalWidth
   const h=el instanceof HTMLVideoElement?el.videoHeight:el.naturalHeight
   if(!w||!h||(!video&&file.size<400000))return
   const scale=Math.min(1,900/Math.max(w,h))
   const cv=document.createElement('canvas');cv.width=w*scale;cv.height=h*scale
   cv.getContext('2d')!.drawImage(el,0,0,cv.width,cv.height)
   if(video){
     const pixels=cv.getContext('2d')!.getImageData(0,0,cv.width,cv.height).data
     let light=false
     for(let i=0;i<pixels.length;i+=196){if(pixels[i]+pixels[i+1]+pixels[i+2]>42){light=true;break}}
     if(!light)return
   }
   return await new Promise<Blob|null>(resolve=>cv.toBlob(resolve,'image/jpeg',.84))
  } finally{URL.revokeObjectURL(url)}
}
function Recorder({onFinish,busy,error}:{onFinish:(f:File,t:number)=>void,busy:(v:boolean)=>void,error:(s:string)=>void}){
 const recorder=useRef<MediaRecorder|null>(null),alive=useRef(true)
 const [running,set]=useState(false),[clock,tick]=useState(0),[requesting,request]=useState(false)
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;const r=recorder.current;if(r?.state==='recording')r.stop();r?.stream.getTracks().forEach(t=>t.stop())}},[])
 useEffect(()=>{if(running){const t=setInterval(()=>tick(n=>n+1),1000);return ()=>clearInterval(t)}},[running])
 const start=async()=>{
   let stream:MediaStream|undefined
   try{
     error('');request(true);stream=await navigator.mediaDevices.getUserMedia({audio:true})
     if(!alive.current){stream.getTracks().forEach(t=>t.stop());return}
     const r=new MediaRecorder(stream),parts:Blob[]=[]
     recorder.current=r
     const begin=Date.now()
     r.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
     r.onstop=()=>{
       r.stream.getTracks().forEach(t=>t.stop())
       if(!alive.current)return
       set(false);busy(false)
       const type=r.mimeType.split(';')[0]||'audio/webm'
       onFinish(new File(parts,'voice.'+type.split('/')[1],{type}),Math.max(1,Math.round((Date.now()-begin)/1000)))
     }
     r.start(1000);tick(0);set(true);busy(true)
   }catch{stream?.getTracks().forEach(t=>t.stop());error('Microphone unavailable. Allow microphone access or upload an audio file.')}
   finally{request(false)}
 }
 return <button className={'soft '+(running?'danger':'')} disabled={requesting} onClick={()=>running?recorder.current?.stop():start()}>{running?<><Square fill="currentColor" size={15}/> Stop · {time(clock)}</>:<><Mic size={17}/>{requesting?'Waiting for mic…':'Record voice'}</>}</button>
}
export type Editing={memory:Memory,existing?:boolean,files?:File[]}
export function Editor({editing,close,save}:{editing:Editing,close:()=>void,save:(m:Memory)=>void}){
 const {memory,existing}=editing
 const [m,update]=useState(memory),[tags,setTags]=useState(memory.tags.join(', ')),[error,fail]=useState('')
 const [files,setFiles]=useState<File[]>(editing.files||[]),[urls,setUrls]=useState<string[]>([])
 const [recording,rec]=useState(false),[progress,progressTo]=useState(''),[discard,confirm]=useState(false)
 const [duration,setTime]=useState(0)
 const fileRef=useRef<HTMLInputElement>(null),kind=m.kind,Icon=icons[kind],media=kind==='photo'||kind==='audio'||kind==='video'
 const change=(patch:Partial<Memory>)=>{update(prev=>({...prev,...patch}));fail('')}
 const isBusy=!!progress
 useEffect(()=>{
   const list=files.map(f=>URL.createObjectURL(f));setUrls(list)
   return ()=>list.forEach(u=>URL.revokeObjectURL(u))
 },[files])
 function accept(list:File[]){
   if(!list.length)return
   const msg=checkFiles(list,kind);fail(msg);if(msg)return
   setTime(0);setFiles(list)
 }
 async function submit(){
   const next={...m,title:m.title.trim(),body:m.body.trim(),tags:[...new Set(tags.split(/[,\n#]+/).map(t=>t.trim()).filter(Boolean))],example:false}
   if(next.tags.length>30||next.tags.some(t=>t.length>60))return fail('Use up to 30 tags with 60 characters each.')
   if(!next.day||!/^\d{4}-\d\d-\d\d$/.test(next.day))return fail('Choose a valid date.')
   if(!media&&!next.title&&!next.body)return fail(kind==='sticker'?'Choose a sticker.':'Write a title or a few words first.')
   if(media&&!files.length&&!m.files.length)return fail('Add your '+(kind==='audio'?'recording':kinds[kind].toLowerCase())+' first.')
   if(files.length){
     const msg=checkFiles(files,kind);if(msg)return fail(msg)
     try{
       next.files=[]
       for(let i=0;i<files.length;i++){
         progressTo('Encrypting '+(i+1)+' of '+files.length+'…')
         next.files.push(await upload(files[i]))
       }
       if(kind==='video'||kind==='photo'){
         const thumb=await previewBlob(files[0]).catch(()=>null)
         if(thumb)next.poster=await upload(thumb)
       }
       if(kind==='audio'||kind==='video')next.length=Math.round(duration)||0
     } catch(e){fail(e instanceof Error?e.message:'Could not encrypt this file. Check free space.');progressTo('');return}
   }
   if(!next.title&&media)next.title=kind==='audio'?'Voice note':kind==='video'?'Video memory':'Photo memory'
   save(next)
 }
 const exit=()=>{if(m!==memory||tags!==memory.tags.join(', ')||files.length||recording)confirm(true);else close()}
 return <Modal title={existing?'Edit memory':({entry:'New journal entry',photo:'Add photos',video:'Add video',audio:'New voice note',note:'New note',sticker:'Add a sticker'})[kind]} close={exit} locked={isBusy}>
 <div className="stack">
 {kind!=='sticker'&&<div className="row"><span className={'kind-icon '+kind}><Icon size={19}/></span><input type="date" aria-label="Memory date" value={m.day} min="0001-01-01" max="9999-12-31" onChange={e=>change({day:e.target.value})}/><span className="grow"/><HeartButton m={m} toggle={()=>change({favorite:!m.favorite})}/></div>}
 {kind==='sticker'?<div className="sticker-grid">{stickers.map(name=><button className={m.title===name?'picked':''} key={name} title={name} onClick={()=>change({title:name})}><Sticker name={name}/></button>)}</div>:<>
 {media&&!existing&&<div className="filebox" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!recording)accept(Array.from(e.dataTransfer.files))}}>
 <input ref={fileRef} hidden type="file" multiple={kind==='photo'} accept={fileTypes[kind]} onChange={e=>{accept(Array.from(e.target.files||[]));e.target.value=''}}/>
 {urls.length>0&&(kind==='photo'?<div className="thumbs">{urls.map((u,i)=><div key={u}><img src={u} alt={'Photo '+(i+1)}/><button title="Remove photo" onClick={()=>setFiles(files.filter((_,j)=>i!==j))}><X size={15}/></button></div>)}</div>:kind==='video'?<video playsInline controls src={urls[0]} onLoadedMetadata={e=>{if(isFinite(e.currentTarget.duration))setTime(e.currentTarget.duration)}}/>:<audio controls src={urls[0]} onLoadedMetadata={e=>{if(isFinite(e.currentTarget.duration))setTime(e.currentTarget.duration)}}/>)}
 <div className="row center wrap">
 {kind==='audio'&&<Recorder busy={rec} error={fail} onFinish={(f,t)=>{accept([f]);setTime(t)}}/>}
 {!recording&&<button className="soft" onClick={()=>fileRef.current?.click()}>{kind==='photo'?<ImagePlus size={18}/>:<Upload size={18}/>}{urls.length?'Choose again':kind==='photo'?'Choose photos':kind==='video'?'Choose a video':'Choose audio'}</button>}
 </div>
 {!recording&&<small>{kind==='photo'?'Up to 12 photos · 80 MB each':kind==='video'?'MP4 or WebM recommended · 80 MB max':'Record here or upload a file · 80 MB max'}</small>}
 </div>}
 <input className="title-input" autoFocus={!media} aria-label="Title" placeholder={kind==='note'?'Title (optional)':'Give this memory a title'} maxLength={200} value={m.title} onChange={e=>change({title:e.target.value})}/>
 <textarea className={kind==='note'?'hand':''} aria-label="Story" rows={kind==='entry'?7:3} maxLength={60000} placeholder={media?'What was happening in this moment?':kind==='note'?'Write a little reminder…':'What do you want to remember about this day?'} value={m.body} onChange={e=>change({body:e.target.value})}/>
 <input aria-label="Tags" placeholder="Tags, separated by commas" value={tags} onChange={e=>setTags(e.target.value)}/>
 <div className="row wrap">
 <select aria-label="Mood" value={m.mood} onChange={e=>change({mood:e.target.value})}><option value="">Add mood</option>{Object.keys(moods).map(s=><option key={s}>{s}</option>)}</select>
 <div className="grow"/>
 <div className="row palette">{['pearl','lavender','butter','rose','mint','blue'].map(c=><button key={c} title={c+' card'} className={'swatch '+c} onClick={()=>change({color:c})}>{m.color===c&&<Check size={15}/>}</button>)}</div>
 </div>
 </>}
 {(existing||kind==='sticker')&&<div className="row adjust"><label>Size<input type="range" min={kind==='sticker'?50:180} max={kind==='sticker'?280:520} value={m.width} onChange={e=>change({width:+e.target.value})}/></label><label>Tilt<input type="range" min={-30} max={30} value={m.angle} onChange={e=>change({angle:+e.target.value})}/></label><button className="round" title="Reset size and tilt" onClick={()=>change({width:widths[kind],angle:0})}><RotateCcw size={17}/></button></div>}
 {error&&<div role="alert" className="error">{error}</div>}
 {discard?<div className="row wrap"><b>Discard changes?</b><span className="grow"/><button className="soft" onClick={()=>confirm(false)}>Keep editing</button><button className="soft danger" onClick={close}>Discard</button></div>:<div className="row end"><button className="soft" disabled={isBusy} onClick={exit}>Cancel</button><button className="primary" disabled={isBusy||recording} onClick={submit}>{progress|| (existing?'Save changes':kind==='sticker'?'Place sticker':'Save memory')}</button></div>}
 </div></Modal>
}

export function Detail({m,close,edit,change,locate,remove,link,related,unlink,open,front,search}:{m:Memory,close:()=>void,edit:()=>void,change:(m:Memory)=>void,locate:()=>void,remove:()=>void,link:()=>void,related:Memory[],unlink:(c:Memory)=>void,open:(c:Memory)=>void,front:()=>void,search:(tag:string)=>void}){
 const [text,write]=useState(''),[index,go]=useState(0),[large,zoom]=useState(false),[asking,ask]=useState(false)
 const file=m.files[index],Icon=icons[m.kind],isSticker=m.kind==='sticker'
 const post=()=>{
   if(!text.trim())return
   change({...m,example:false,comments:[...m.comments,{id:uid(),body:text.trim(),at:new Date().toISOString()}]});write('')
 }
 return <Modal title={kinds[m.kind]+(m.example?' · Example':'')} close={close} wide={large}>
 <div className="stack detail">
 {isSticker?<div className="big-sticker"><Sticker name={m.title}/></div>:<>
 {file&&<div className="viewer">
 {m.kind==='photo'?<><img className={large?'large':''} src={source(file)} alt={m.title} onClick={()=>zoom(!large)}/><button className="round expand" title="Expand photo" onClick={()=>zoom(!large)}><Maximize2 size={18}/></button>
 {m.files.length>1&&<div className="row center"><button className="round" aria-label="Previous photo" onClick={()=>go((index+m.files.length-1)%m.files.length)}><ChevronLeft/></button>{index+1} / {m.files.length}<button className="round" aria-label="Next photo" onClick={()=>go((index+1)%m.files.length)}><ChevronRight/></button></div>}</>:m.kind==='video'?<video src={source(file)} controls autoPlay playsInline/>:<audio src={source(file)} controls/>}
 </div>}
 <div className="row"><Icon size={19}/><span className="muted">{showDay(m.day)}{m.mood&&' · '+m.mood}</span><span className="grow"/><HeartButton m={m} toggle={()=>change({...m,favorite:!m.favorite})}/></div>
 {m.title&&<h2>{m.title}</h2>}{m.body&&<p className={m.kind==='note'?'hand':''}>{m.body}</p>}
 {m.tags.length>0&&<div className="row wrap">{m.tags.map(t=><button className="chip" key={t} onClick={()=>search(t)}>#{t}</button>)}</div>}
 </>}
 <div className="row wrap actionrow"><button className="soft" onClick={edit}><Pencil size={16}/> Edit</button><button className="soft" onClick={locate}><LocateFixed size={17}/> Locate</button><button className="soft" onClick={link}><Link2 size={17}/> Link</button><button className="round" onClick={front} title="Bring to front"><Layers size={18}/></button>{file&&<button className="round" onClick={()=>exportOriginal(file)} title="Save unencrypted original"><Download size={18}/></button>}<button className="round danger" onClick={()=>ask(true)} title="Move to trash"><Trash2 size={18}/></button></div>
 {asking&&<div className="row wrap"><b>Move to trash?</b><span className="grow"/><button className="soft" onClick={()=>ask(false)}>Cancel</button><button className="soft danger" onClick={remove}>Move to trash</button></div>}
 {related.length>0&&<><b>Linked memories</b>{related.map(n=><div className="row" key={n.id}><button className="soft truncate" onClick={()=>open(n)}>{label(n)}</button><button className="round" title="Unlink" onClick={()=>unlink(n)}><Unlink size={17}/></button></div>)}</>}
 {!isSticker&&<><div className="row"><MessagesSquare size={18}/><b>Comments{m.comments.length>0?' · '+m.comments.length:''}</b></div>
 {m.comments.map(c=><div className="comment" key={c.id}><div className="between"><small>{new Date(c.at).toLocaleString()}</small><button title="Remove comment" className="round" onClick={()=>change({...m,comments:m.comments.filter(o=>o.id!==c.id)})}><X size={15}/></button></div><p>{c.body}</p></div>)}
 <div className="row"><textarea rows={2} placeholder="Add a comment…" aria-label="Comment" maxLength={8000} value={text} onChange={e=>write(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();post()}}}/><button className="primary" disabled={!text.trim()} onClick={post} aria-label="Post comment"><Send size={19}/></button></div></>}
 </div></Modal>
}
