'use client'
import React,{useRef,useState,useEffect} from 'react'
import {MemoryCard} from './cards'
import {type Camera,type Memory,type Position,label} from './model'

export type BoardProps={
 items:Memory[], camera:Camera,move:(cam:Camera)=>void,change:(m:Memory)=>void,
 inspect:(m:Memory)=>void,create:(pos:Position)=>void,linking:string|null,pan:boolean,
 dots:boolean,drop:(files:File[],pos:Position)=>void
}
const distance=(a:Position,b:Position)=>Math.hypot(b.x-a.x,b.y-a.y)
const midway=(a:Position,b:Position)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
export function zoomAt(c:Camera,factor:number,pt:Position={x:0,y:0}){
 const zoom=Math.min(4,Math.max(Math.min(.04,c.zoom),c.zoom*factor))
 return {zoom,x:c.x+pt.x/c.zoom-pt.x/zoom,y:c.y+pt.y/c.zoom-pt.y/zoom}
}
function coord(x:number,y:number){return {x:x-innerWidth/2,y:y-innerHeight/2}}
function world(p:Position,c:Camera){return {x:c.x+p.x/c.zoom,y:c.y+p.y/c.zoom}}
type Drag={start:Position,from:Camera,card?:Memory,pinch?:number,moved:boolean}
export function Canvas({items,camera,move,change,inspect,create,linking,pan,dots,drop}:BoardProps){
 const root=useRef<HTMLDivElement>(null),cam=useRef(camera),pointers=useRef(new Map<number,Position>()),drag=useRef<Drag|null>(null)
 const [ghost,setGhost]=useState<Memory|null>(null),[dragging,setDragging]=useState(false)
 const [over,setOver]=useState(false)
 cam.current=camera
 useEffect(()=>{
   function wheel(e:WheelEvent){
     e.preventDefault()
     const c=cam.current, k=(e.deltaMode?16:1)/c.zoom
     const next=e.ctrlKey||e.metaKey?zoomAt(c,Math.exp(-e.deltaY*.008),coord(e.clientX,e.clientY)):
       {...c,x:c.x+(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*k,y:c.y+(e.shiftKey?0:e.deltaY)*k}
     cam.current=next;move(next)
   }
   const el=root.current!
   el.addEventListener('wheel',wheel,{passive:false})
   return ()=>el.removeEventListener('wheel',wheel)
 },[move])
 const down=(e:React.PointerEvent)=>{
   if(e.button>1||(e.target as HTMLElement).closest('button'))return
   const p=coord(e.clientX,e.clientY)
   root.current!.setPointerCapture(e.pointerId)
   const pts=pointers.current
   pts.set(e.pointerId,p)
   if(pts.size>=2){
     const [a,b]=[...pts.values()]
     drag.current={from:camera,start:midway(a,b),pinch:Math.max(2,distance(a,b)),moved:true};setGhost(null)
   } else{
     const target=(e.target as HTMLElement).closest<HTMLElement>('[data-id]')
     drag.current={start:p,from:camera,card:pan||e.button===1?undefined:items.find(m=>m.id===target?.dataset.id),moved:false}
   }
 }
 const motion=(e:React.PointerEvent)=>{
   const d=drag.current,pts=pointers.current
   if(!d||!pts.has(e.pointerId))return
   const p=coord(e.clientX,e.clientY),c=d.from
   pts.set(e.pointerId,p)
   if(pts.size>=2&&d.pinch){
     const [a,b]=[...pts.values()],mid=midway(a,b),z=zoomAt(c,distance(a,b)/d.pinch,d.start)
     move({...z,x:z.x+(d.start.x-mid.x)/z.zoom,y:z.y+(d.start.y-mid.y)/z.zoom});return
   }
   if(!d.moved&&distance(d.start,p)<5)return
   d.moved=true;setDragging(true)
   const dx=(p.x-d.start.x)/c.zoom,dy=(p.y-d.start.y)/c.zoom
   if(d.card)setGhost({...d.card,x:d.card.x+dx,y:d.card.y+dy})
   else move({...c,x:c.x-dx,y:c.y-dy})
 }
 function end(e:React.PointerEvent){
   const d=drag.current,pts=pointers.current
   if(!pts.delete(e.pointerId))return
   if(pts.size>=1){drag.current={start:[...pts.values()][0],from:camera,moved:true};return}
   if(d?.card&&e.type==='pointerup'){
     if(ghost)change({...ghost,z:Math.max(0,...items.map(m=>m.z))+1})
     else if(!d.moved)inspect(d.card)
   }
   setDragging(false);setGhost(null);drag.current=null
 }
 const {x,y,zoom}=camera
 const shown=ghost?items.map(m=>m.id===ghost.id?ghost:m):items
 const byId=new Map(shown.map(m=>[m.id,m]))
 let gap=26*zoom
 while(gap<15)gap*=2
 while(gap>40)gap/=2
 return <div className={'canvas '+(dragging?'dragging ':'')+(over?'over ':'')+(linking?'linking ':'')+(pan?'panning':'')} ref={root}
  onPointerDown={down} onPointerMove={motion} onPointerUp={end} onPointerCancel={end}
  onDoubleClick={e=>{if(!(e.target as HTMLElement).closest('[data-id]'))create(world(coord(e.clientX,e.clientY),camera))}}
  onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setOver(false)}} onDrop={e=>{e.preventDefault();setOver(false);drop(Array.from(e.dataTransfer.files),world(coord(e.clientX,e.clientY),camera))}}>
  {dots&&<div className="dots" style={{backgroundSize:gap+'px '+gap+'px',backgroundPosition:'calc(50% - '+x*zoom%gap+'px) calc(50% - '+y*zoom%gap+'px)'}}/>}
  <div className="world" style={{transform:'scale('+zoom+') translate('+(-x)+'px,'+(-y)+'px)'}}>
   <svg className="threads" width={1} height={1}>
   {shown.flatMap(m=>m.links.map(id=>{
     const n=byId.get(id)
     if(!n)return null
     const dx=n.x-m.x,dy=n.y-m.y,l=Math.hypot(dx,dy)||1,bend=Math.min(75,l*.21)*(m.id==='lake'?-1:1)
     return <path key={m.id+id} d={`M${m.x} ${m.y} Q${(m.x+n.x)/2-dy/l*bend} ${(m.y+n.y)/2+dx/l*bend} ${n.x} ${n.y}`}/>
   }))}
   </svg>
   {shown.map(m=><div data-id={m.id} key={m.id} className={'placed '+(linking===m.id?'selected ':'')+(ghost?.id===m.id?'held':'')} style={{left:m.x,top:m.y,zIndex:ghost?.id===m.id?999999:m.z}}
    role="button" tabIndex={0} aria-label={'Open '+label(m)}
    onKeyDown={e=>{if(e.target===e.currentTarget&&e.key==='Enter')inspect(m)}}>
    <MemoryCard m={m} toggle={()=>change({...m,favorite:!m.favorite})}/>
   </div>)}
  </div>
  {over&&<div className="drop-message">Drop to add a memory</div>}
 </div>
}
