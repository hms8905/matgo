import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'
import {getAuth,setPersistence,browserSessionPersistence,signInAnonymously} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'
import {getDatabase,ref,get,set,update,remove,onValue,onDisconnect,query,orderByChild,startAt,limitToFirst,serverTimestamp,runTransaction} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js'
import {firebaseConfig} from './config.js?v=27'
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
 const guestSlots=['guest','guest2','guest3']
 async function create(name,mode,rules,size=2){
  for(let n=0;n<5;n++){
   const code=codeOf()
   try{await write('rooms/'+code,{host:uid,name,mode,size,created:serverTimestamp(),status:'waiting',rules:JSON.stringify(rules)});return code}
   catch(e){if(await read('rooms/'+code))continue;throw e}
  }
  throw new Error('방 코드 생성에 실패했어요.')
 }
 // Guest slots: guest (seat 1), guest2 (seat 2), guest3 (seat 3), up to the room size.
 async function join(code,name){
  const room=await read('rooms/'+code),slots=guestSlots.slice(0,(room?.size||2)-1)
  if(!room||room.status!=='waiting'||room.host===uid||slots.some(k=>room[k]?.uid===uid))throw new Error('참가할 수 없는 방이에요.')
  for(const k of slots){
   if(room[k])continue
   try{await write('rooms/'+code+'/'+k,{uid,name});return code}catch{}
  }
  throw new Error('다른 사람이 먼저 참가했거나 방이 가득 찼어요.')
 }
 // A pending guest owns only their own waiting slot; cancellation removes its presence too.
 async function leaveWaiting(code){
  const room=await read('rooms/'+code),slot=guestSlots.find(k=>room?.[k]?.uid===uid)
  if(!room||room.status!=='waiting'||!slot)return false
  try{
   await patch({['rooms/'+code+'/'+slot]:null,['presence/'+code+'/'+uid]:null})
   return true
  }catch(err){
   const latest=await read('rooms/'+code)
   if(!latest||!guestSlots.some(k=>latest[k]?.uid===uid))return true
   if(latest.status!=='waiting')return false
   throw err
  }
 }
 // Host inactivity sweep. The transaction and server rule both guard a reused slot.
 async function releaseAbsent(code,slot,expectedUid){
  if(!guestSlots.includes(slot))return false
  const path='rooms/'+code+'/'+slot,guest=await read(path)
  if(guest?.uid!==expectedUid)return false
  const result=await runTransaction(R(path),current=>current?.uid===expectedUid?null:undefined,{applyLocally:false})
  return result.committed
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
  let active=true
  const unsub=listen('.info/connected',async up=>{
   if(!up||!active)return
   try{await onDisconnect(R(p)).remove();if(active)await write(p,true);else await onDisconnect(R(p)).cancel()}catch{}
  })
  return async(online=true)=>{active=false;unsub();if(online){await onDisconnect(R(p)).cancel();await remove(R(p))}}
 }
 async function cleanup(code,room){
  const values={['rooms/'+code]:null,['commands/'+code]:null,['views/'+code+'/'+uid]:null,['presence/'+code+'/'+uid]:null}
  for(const k of guestSlots)if(room?.[k]?.uid){values['views/'+code+'/'+room[k].uid]=null;values['presence/'+code+'/'+room[k].uid]=null}
  await patch(values)
 }
 return {uid,read,listen,write,patch,create,join,leaveWaiting,releaseAbsent,candidates,publishWait,clearWait,presence,cleanup}
}
