import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'
import {getAuth,setPersistence,browserSessionPersistence,signInAnonymously} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'
import {getDatabase,ref,get,set,update,remove,onValue,onDisconnect,query,orderByChild,startAt,limitToFirst,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js'
import {firebaseConfig} from './config.js'
export async function connect(){
 const app=initializeApp(firebaseConfig),auth=getAuth(app)
 await setPersistence(auth,browserSessionPersistence)
 await auth.authStateReady()
 const user=auth.currentUser||(await signInAnonymously(auth)).user
 const db=getDatabase(app),uid=user.uid,R=p=>ref(db,p)
 const read=async p=>(await get(R(p))).val()
 const listen=(p,fn,fail)=>onValue(R(p),s=>fn(s.val()),fail)
 const write=(p,v)=>set(R(p),v)
 // Firebase root reference must omit the path argument; an empty path is invalid.
 const patch=v=>update(ref(db),v)
 const codeOf=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
 async function create(name,mode,rules){
  for(let n=0;n<5;n++){
   const code=codeOf()
   try{await write('rooms/'+code,{host:uid,name,mode,created:serverTimestamp(),status:'waiting',rules:JSON.stringify(rules)});return code}
   catch(e){if(await read('rooms/'+code))continue;throw e}
  }
  throw new Error('방 코드 생성에 실패했어요.')
 }
 async function join(code,name){
  const room=await read('rooms/'+code)
  if(!room||room.status!=='waiting'||room.host===uid||room.guest)throw new Error('참가할 수 없는 방이에요.')
  try{
   await write('rooms/'+code+'/guest',{uid,name})
   return code
  }catch{throw new Error('다른 사람이 먼저 참가했거나 방이 닫혔어요.')}
 }
 const waitingQuery=()=>query(R('waiting'),orderByChild('created'),startAt(Date.now()-180000),limitToFirst(30))
 async function candidates(){
  const s=await get(waitingQuery()),a=[]
  s.forEach(v=>{if(v.key!==uid)a.push({uid:v.key,...v.val()})})
  return a
 }
 async function publishWait(code){
  await onDisconnect(R('waiting/'+uid)).remove()
  await write('waiting/'+uid,{code,created:serverTimestamp()})
 }
 async function clearWait(){await remove(R('waiting/'+uid));await onDisconnect(R('waiting/'+uid)).cancel()}
 async function presence(code){
  const p='presence/'+code+'/'+uid
  await onDisconnect(R(p)).remove();await write(p,true)
  const unsub=listen('.info/connected',async up=>{
   if(!up)return
   try{await onDisconnect(R(p)).remove();await write(p,true)}catch{}
  })
  return async()=>{unsub();await onDisconnect(R(p)).cancel();await remove(R(p))}
 }
 async function cleanup(code,room){
  const values={['rooms/'+code]:null,['commands/'+code]:null,['views/'+code+'/'+uid]:null,['presence/'+code+'/'+uid]:null}
  if(room?.guest?.uid){values['views/'+code+'/'+room.guest.uid]=null;values['presence/'+code+'/'+room.guest.uid]=null}
  await patch(values)
 }
 return {uid,read,listen,write,patch,create,join,candidates,publishWait,clearWait,presence,cleanup}
}
