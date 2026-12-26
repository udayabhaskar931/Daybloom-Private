import {useEffect,useRef,useState} from 'react'
import type {Book} from './model'
import * as vault from './vault'
export function useBook(){
 const [book,set]=useState(vault.current)
 const [saving,busy]=useState(false),[error,fail]=useState(''),[version,bump]=useState(0)
 const [pending,queued]=useState(false)
 const [status,report]=useState(''),[warning,warn]=useState(''),[success,note]=useState('')
 const writing=useRef(false),syncing=useRef(false)
 const local=useRef(book),saved=useRef(book)
 const past=useRef<Book[]>([]),future=useRef<Book[]>([])
 function install(b:Book){local.current=b;set(b);void flush()}
 function commit(b:Book,reset=false){
   past.current=reset?[]:[...past.current.slice(-24),local.current];future.current=[];install(b)
 }
 function undo(){if(past.current.length){future.current.push(local.current);install(past.current.pop()!)}}
 function redo(){if(future.current.length){past.current.push(local.current);install(future.current.pop()!)}}
 async function flush(){
  if(writing.current)return
  writing.current=true;busy(true);fail('');note('')
  try{
   while(saved.current!==local.current){
    const target=local.current
    await vault.save(target)
    saved.current=target
   }
   queued(!!vault.target());bump(v=>v+1)
  }catch(e){fail(vault.message(e))}
  finally{busy(false);writing.current=false}
 }
 const clean=()=>!writing.current&&local.current===saved.current
 async function sync(action:Parameters<typeof vault.sync>[0]){
   if(syncing.current||!clean()||action==='auto'&&(!vault.target()||document.hidden||!!document.querySelector('dialog[open]')))return
   syncing.current=true;report('Checking file…');warn('');note('')
   try{
    if(await vault.sync(action,report,()=>clean()&&(action!=='auto'||!document.querySelector('dialog[open]')))){
     past.current=[];future.current=[]
     const b=vault.current();local.current=saved.current=b;set(b)
    }
    queued(false);note('File checked at '+new Date().toLocaleTimeString()+'. Confirm cloud upload in Drive.')
   }catch(e){warn(vault.message(e))}
   finally{syncing.current=false;report('')}
 }
 useEffect(()=>{
   if(!vault.target())return
   let timer:number
   const activate=()=>{
     if(!vault.target()||document.hidden||syncing.current)return
     if(document.querySelector('dialog[open]')){timer=window.setTimeout(activate,3000);return}
     void sync('auto')
   }
   timer=window.setTimeout(activate,version?4700:900)
   const active=()=>{if(!document.hidden){clearTimeout(timer);timer=window.setTimeout(activate,800)}}
   const online=active
   addEventListener('online',online);document.addEventListener('visibilitychange',active)
   return ()=>{clearTimeout(timer);removeEventListener('online',online);document.removeEventListener('visibilitychange',active)}
 },[version,!!vault.target()])
 useEffect(()=>{
   let touched=Date.now(),hidden=0
   const input=()=>{touched=Date.now()}
   const check=()=>{
     if((Date.now()-touched>300000||hidden&&Date.now()-hidden>60000)&&clean()&&!syncing.current&&!document.querySelector('[data-working]'))location.reload()
   }
   const visibility=()=>{if(document.hidden)hidden=Date.now();else{check();hidden=0}}
   const leave=(e:BeforeUnloadEvent)=>{if(!clean()||syncing.current){e.preventDefault();e.returnValue=true}}
   const timer=setInterval(check,5000)
   addEventListener('keydown',input);addEventListener('pointerdown',input);addEventListener('input',input);addEventListener('wheel',input)
   document.addEventListener('visibilitychange',visibility)
   addEventListener('beforeunload',leave)
   return ()=>{clearInterval(timer);removeEventListener('beforeunload',leave);removeEventListener('keydown',input);removeEventListener('pointerdown',input);removeEventListener('input',input);removeEventListener('wheel',input);document.removeEventListener('visibilitychange',visibility)}
 },[])
 return {book,pending,commit,undo,redo,canUndo:!!past.current.length,canRedo:!!future.current.length,saving,error,flush,sync,status,warning,success,clear:()=>{note('');warn('')}}
}
