'use client'
import React,{useState} from 'react'
import {ChevronLeft,ChevronRight,Heart,Plus,Search,CalendarDays,BookHeart} from 'lucide-react'
import {type Memory,kinds,showDay,label,cover,keyDay,dateOf} from './model'
import {icons} from './cards'
import {Modal} from './editor'

export function Row({m,open}:{m:Memory,open:()=>void}){
 const Icon=icons[m.kind],image=cover(m)
 return <button className="memory-row" onClick={open}>{image?<img alt="" src={image} loading="lazy"/>:<span className={'kind-icon '+m.kind}><Icon size={23}/></span>}
 <div className="grow"><strong className="truncate">{label(m)}</strong><small className="truncate">{showDay(m.day)} · {kinds[m.kind]}{m.mood&&' · '+m.mood}</small></div>
 {m.favorite&&<Heart className="pink" size={17} fill="currentColor"/>}</button>
}
export function Finder({items,open,close,initial,hearts}:{items:Memory[],open:(m:Memory)=>void,close:()=>void,initial:string,hearts:boolean}){
 const [query,write]=useState(initial),[fav,toggle]=useState(hearts),[kind,pick]=useState(''),[date,choose]=useState('')
 const list=items.filter(m=>m.kind!=='sticker'&&(!fav||m.favorite)&&(!kind||m.kind===kind)&&(!date||m.day===date)&&
 [m.title,m.body,m.day,m.mood,showDay(m.day),...m.tags.map(t=>'#'+t),...m.comments.map(c=>c.body)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const tags=[...new Set(items.flatMap(m=>m.tags))].slice(0,12)
 return <Modal title={fav?'Favorites':'Search memories'} close={close}>
 <div className="stack">
 <div className="input-with"><Search size={19}/><input autoFocus value={query} placeholder="Search stories, tags, moods, comments…" onChange={e=>write(e.target.value)}/></div>
 <div className="row wrap">
 <select value={kind} onChange={e=>pick(e.target.value)} aria-label="Type"><option value="">All types</option>{Object.entries(kinds).filter(([k])=>k!=='sticker').map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <input type="date" aria-label="Filter by date" value={date} onChange={e=>choose(e.target.value)}/>
 <button className={'soft '+(fav?'pink':'')} onClick={()=>toggle(!fav)} aria-pressed={fav}><Heart size={17} fill={fav?'currentColor':'none'}/>Favorites</button>
 </div>
 {tags.length>0&&<div className="row wrap">{tags.map(t=><button className="chip" key={t} onClick={()=>write(query==='#'+t?'':'#'+t)}>#{t}</button>)}</div>}
 <div className="results">{list.length?list.map(m=><Row key={m.id} m={m} open={()=>open(m)}/>):<p className="empty-text">{fav?'No favorites here yet. Tap the heart on a memory to save it.':'No matches. Try another word or date.'}</p>}</div>
 </div></Modal>
}

export function Browse({items,open,create,calendar,day,changeDay}:{items:Memory[],open:(m:Memory)=>void,create:(date:string)=>void,calendar:boolean,day:string,changeDay:(day:string)=>void}){
 const date=dateOf(day),y=date.getFullYear(),mo=date.getMonth()
 const month=(delta:number)=>changeDay(keyDay(new Date(y,mo+delta,1)))
 const list=items.filter(m=>m.kind!=='sticker')
 const byDay=new Map<string,Memory[]>()
 for(const m of list){const a=byDay.get(m.day)||[];a.push(m);byDay.set(m.day,a)}
 const today=keyDay(),matches=byDay.get(day)||[]
 return <div className="browse"><div className="browse-box glass">
 {calendar?<><div className="between"><h2>{date.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2>
 <div className="row"><button title="Previous month" className="round" onClick={()=>month(-1)}><ChevronLeft/></button><button className="soft" onClick={()=>changeDay(today)}>Today</button><button title="Next month" className="round" onClick={()=>month(1)}><ChevronRight/></button></div></div>
 <div className="month">
 {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(w=><b key={w}>{w}</b>)}
 {Array.from({length:new Date(y,mo,1).getDay()},(_,i)=><div key={i}/>)}
 {Array.from({length:new Date(y,mo+1,0).getDate()},(_,i)=>{
   const key=keyDay(new Date(y,mo,i+1)),arr=byDay.get(key)||[],img=arr.map(cover).find(Boolean)
   return <button className={(key===day?'current ':'')+(key===today?'today':'')} key={key} aria-label={showDay(key)+', '+arr.length+' memories'} onClick={()=>changeDay(key)}>
   <span>{i+1}</span>{img?<img src={img} alt=""/>:arr.length>0&&<i/>}</button>
 })}
 </div>
 <div className="between"><h3>{showDay(day)}</h3><button className="soft" onClick={()=>create(day)}><Plus size={18}/> Write entry</button></div>
 {matches.length?matches.map(m=><Row key={m.id} m={m} open={()=>open(m)}/>):<p className="empty-text">No memories on this day yet.</p>}</>:
 <><div className="between"><h2>Timeline</h2><button className="soft" onClick={()=>create(today)}><Plus size={18}/> Write today</button></div>
 {list.length?[...byDay].map(([d,group])=><section key={d} className="timeline-day"><h3><CalendarDays size={17}/>{showDay(d)}</h3>
 {group.map(m=><Row key={m.id} m={m} open={()=>open(m)}/>)}</section>):<div className="empty-text"><BookHeart/><p>Write your first entry to start your timeline.</p></div>}</>}
 </div></div>
}
