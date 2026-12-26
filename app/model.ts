export type Kind='entry'|'photo'|'video'|'audio'|'note'|'sticker'
export type Mode='Canvas'|'Timeline'|'Calendar'
export type Position={x:number,y:number}
export type Camera=Position & {zoom:number}
export type Memory=Position & {
  id:string,space:string,kind:Kind,title:string,body:string,day:string,tags:string[],mood:string,
  favorite:boolean,color:string,angle:number,width:number,z:number,files:string[],poster?:string,length?:number,
  links:string[],comments:{id:string,at:string,body:string}[],trashed?:boolean,example?:boolean
}
export type Theme='sky'|'dusk'|'mint'|'paper'
export type Settings={spaces:{id:string,name:string}[],theme:Theme,dots:boolean}
export type Book={settings:Settings,items:Memory[]}
export const kinds:Record<Kind,string>={entry:'Journal',photo:'Photo',video:'Video',audio:'Voice',note:'Note',sticker:'Sticker'}
export const uid=()=>crypto.randomUUID()
export const keyDay=(d=new Date())=>[String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export const dateOf=(d:string)=>new Date(d+'T12:00:00')
export const showDay=(d:string)=>dateOf(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
export const time=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
export const mediaURLs=new Map<string,string>()
export function source(id:string){return mediaURLs.get(id)||''}
export function cover(c:Memory){
  if(c.kind==='photo')return source(c.poster||c.files[0])
  if(c.poster==='weekend')return '/weekend.jpg'
  return c.poster?source(c.poster):undefined
}
export const label=(m:Memory)=>m.title||m.body.slice(0,50)||kinds[m.kind]
export const widths:Record<Kind,number>={entry:330,photo:304,video:316,audio:302,note:230,sticker:90}
export const tones:Record<Kind,string>={entry:'lavender',photo:'pearl',video:'pearl',audio:'rose',note:'butter',sticker:'pearl'}
export function fresh(kind:Kind,space:string,day=keyDay(),id=uid()):Memory {
  return {id,kind,space,title:'',body:'',day,tags:[],mood:'',favorite:false,color:tones[kind],x:0,y:0,z:1,angle:0,width:widths[kind],files:[],links:[],comments:[]}
}
export function extent(m:Memory){
  const base=m.kind==='audio'?148:m.kind==='entry'?248:m.kind==='note'?200:m.kind==='sticker'?90:274
  return base*m.width/widths[m.kind]
}
export function fit(items:Memory[],w:number,h:number):Camera {
  if(!items.length)return {x:0,y:0,zoom:1}
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  items.forEach(m=>{
    l=Math.min(l,m.x-m.width*.54);r=Math.max(r,m.x+m.width*.54)
    t=Math.min(t,m.y-extent(m)*.54);b=Math.max(b,m.y+extent(m)*.54)
  })
  return {x:(l+r)/2,y:(t+b)/2,zoom:Math.max(.001,Math.min(1.8,(w-54)/(r-l),Math.max(140,h-(w<720?245:210))/(b-t)))}
}
export function openSpot(items:Memory[],pos:Position,m:Memory){
  const clear=(x:number,y:number)=>items.every(c=>c.kind==='sticker'||Math.abs(c.x-x)>(c.width+m.width)*.51+28||Math.abs(c.y-y)>(extent(c)+extent(m))*.51+26)
  if(clear(pos.x,pos.y)||m.kind==='sticker')return pos
  for(let i=1;i<100;i++){
    const n=i*8
    for(let k=0;k<n;k++){
      const x=pos.x+Math.round(65*i*Math.sin(Math.PI*2*k/n)),y=pos.y+Math.round(65*i*Math.cos(Math.PI*2*k/n))
      if(clear(x,y))return {x,y}
    }
  }
  return pos
}
