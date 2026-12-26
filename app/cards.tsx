'use client'
import React,{useRef,useState} from 'react'
import {BookOpen,Heart,Image as Photo,Video,Mic,StickyNote,Smile,Play,Pause,Layers,NotebookPen,Sun,Cloud,Moon,Leaf,Sparkles as Shine,CloudRain,HeartHandshake,Flame} from 'lucide-react'
import {type Memory,source,cover,time,showDay,label,widths} from './model'
export const icons={entry:NotebookPen,photo:Photo,video:Video,audio:Mic,note:StickyNote,sticker:Smile}
export const moods={Happy:Sun,Peaceful:Leaf,Excited:Shine,Loved:HeartHandshake,Tired:Moon,Sad:CloudRain,Anxious:Cloud,Angry:Flame}
export const stickers=['Heart','Sparkles','Daisy','Sun','Rainbow','Moon','Butterfly','Music','Camera','Coffee','Earth','Cherry','Leaf','Paw','Ribbon','Shell','Letter','Cake']
export function Sticker({name}:{name:string}){
 const emoji:Record<string,string>={Sun:'☀️',Rainbow:'🌈',Moon:'🌙',Butterfly:'🦋',Music:'🎵',Camera:'📷',Coffee:'☕',Earth:'🌎',Cherry:'🍒',Leaf:'🌿',Paw:'🐾',Ribbon:'🎀',Shell:'🐚',Letter:'💌',Cake:'🍰'}
 if(name==='Daisy')return <svg viewBox="0 0 100 100" className="cutout"><g stroke="#fff" strokeWidth="6" strokeLinejoin="round">{Array.from({length:9},(_,i)=><ellipse key={i} transform={'rotate('+i*40+' 50 50)'} cx="50" cy="27" rx="9" ry="21" fill="#fff9f0"/>)}</g><g>{Array.from({length:9},(_,i)=><ellipse key={i} transform={'rotate('+i*40+' 50 50)'} cx="50" cy="27" rx="10" ry="20" fill={i%2?'#fffbed':'#fffdf3'} stroke="#f3e7db" strokeWidth="1.3"/>)}</g><circle cx="50" cy="50" r="17" fill="#ffb82e"/><circle cx="49" cy="48" r="15" fill="#ffd45b"/><g fill="#7d4d21"><ellipse cx="44" cy="47" rx="1.65" ry="2.8"/><ellipse cx="55" cy="47" rx="1.65" ry="2.8"/></g><path d="M45 54q5 6 10 -1" stroke="#7d4d21" strokeLinecap="round" strokeWidth="2" fill="none"/></svg>
 if(name==='Heart')return <svg viewBox="0 0 100 100" className="cutout"><path d="M48 86C33 70 1 47 7 26 13 5 38 10 47 34 62 2 93 10 92 33 91 54 62 74 48 86Z" stroke="#fff" strokeWidth="8" strokeLinejoin="round" fill="#ff849f"/><path d="M48 82C33 67 6 47 10 29 15 9 35 13 47 39 62 8 90 12 89 33 88 52 62 70 48 82Z" fill="#ff89a6" stroke="#f86e94" strokeWidth="3"/><path d="M19 33q1-10 11-9" stroke="#ffd9e3" strokeWidth="6" strokeLinecap="round" fill="none"/></svg>
 if(name==='Sparkles')return <svg viewBox="0 0 100 100" className="cutout"><g stroke="white" strokeWidth="6" fill="#ffce4d" strokeLinejoin="round"><path d="M37 16Q42 49 66 55 42 61 37 91 30 61 7 55 30 49 37 16Z"/><path d="M73 3Q75 22 90 26 75 30 73 48 69 30 56 26 69 22 73 3Z"/><path d="M79 62Q82 73 92 77 82 79 79 92 76 79 66 77 76 73 79 62Z"/></g></svg>
 return <span className="emoji">{emoji[name]||'✦'}</span>
}
export function HeartButton({m,toggle}:{m:Memory,toggle:()=>void}){
 return <button className={'heart-btn '+(m.favorite?'loved':'')} aria-label={m.favorite?'Remove from favorites':'Add to favorites'} title={m.favorite?'Remove from favorites':'Add to favorites'} onClick={e=>{e.stopPropagation();toggle()}}><Heart fill={m.favorite?'currentColor':'none'} size={20}/></button>
}
export function Wave({m}:{m:Memory}){
 const ref=useRef<HTMLAudioElement>(null)
 const [playing,set]=useState(false),[elapsed,tick]=useState(0),[error,fail]=useState(false)
 return <div className="wave">
 <audio ref={ref} src={source(m.files[0])} preload="none" onPlay={()=>set(true)} onPause={()=>set(false)} onTimeUpdate={e=>tick(e.currentTarget.currentTime)} onEnded={()=>tick(0)}/>
 <button aria-label={playing?'Pause audio':'Play audio'} onClick={e=>{e.stopPropagation();if(playing)ref.current?.pause();else ref.current?.play().catch(()=>fail(true))}}>{playing?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}</button>
 <div className="bars">{Array.from({length:41},(_,i)=><b key={i} style={{height:(5+Math.pow(.5+.5*Math.sin(i*1.41),.7)*(11+20*Math.pow(Math.sin(i*.21),2)))+'px',opacity:elapsed>0&&i/41>elapsed/(m.length||1)?.35:1}}/>)}</div>
 <span>{error?'Error':time(playing?elapsed:m.length||0)}</span>
 </div>
}
export function MemoryCard({m,toggle}:{m:Memory,toggle:()=>void}){
 const photo=cover(m), heart=<HeartButton m={m} toggle={toggle}/>
 const zoom=m.width/widths[m.kind]
 const Mood=moods[m.mood as keyof typeof moods]
 return <div className={'card '+m.kind+' '+m.color+' '+(m.example?'demo-'+m.id:'')} style={{width:widths[m.kind],transform:'scale('+zoom+') rotate('+m.angle+'deg)'}} >
 {m.kind==='sticker'?<Sticker name={m.title}/>:m.kind==='note'?<>
 <div className="tape"/>{m.title&&<b>{m.title}</b>}<p>{m.body}</p>
 <svg className="sketch" viewBox="0 0 72 37"><path d="M4 22C23 13 43 12 62 17M16 28 Q39 19 57 22" stroke="#efa347" strokeWidth="4" fill="none" strokeLinecap="round"/></svg>
 </>:m.kind==='entry'?<>
 <div className="between"><span className="journal-date"><BookOpen size={19}/>{showDay(m.day)}</span>{heart}</div>
 <h2>{m.title||'Dear diary'}</h2><p>{m.body}</p>
 <div className="card-tags">{m.tags.slice(0,3).map(tag=><span key={tag}>#{tag}</span>)}{!m.tags.length&&Mood&&<span><Mood size={14}/>{m.mood}</span>}</div>
 </>:m.kind==='audio'?<>
 <div className="caption"><div className="grow"><h3>{label(m)}</h3><small>{showDay(m.day)}</small></div>{heart}</div><Wave m={m}/>
 </>:<>
 <div className="image-frame">
 {photo?<img src={photo} draggable="false" alt={m.title} loading="lazy"/>:<video src={source(m.files[0])+'#t=0.1'} muted playsInline preload="metadata"/>}
 {m.kind==='video'&&<><div className="play"><Play size={22} fill="white"/></div><div className="duration">{time(m.length||0)}</div></>}
 {m.files.length>1&&<div className="duration"><Layers size={13}/> {m.files.length}</div>}
 </div>
 <div className="caption"><div className="grow"><h3>{label(m)}</h3><small>{showDay(m.day)}</small></div>{heart}</div>
 </>}
 </div>
}
