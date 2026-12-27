import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'
import {getAuth,setPersistence,browserSessionPersistence,signInAnonymously} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'
import {getDatabase,ref,get,set,update,remove,onValue,onChildAdded,onChildChanged,onChildRemoved,onDisconnect,query,orderByChild,startAt,limitToFirst,serverTimestamp,runTransaction} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js'
import {firebaseConfig} from './config.js?v=27'
import {guestSlots,roomSize,slotsOf,guestCount,full,waitQueue,liveJoin,joinable} from './session.js?v=33'
export async function connect(){
 const app=initializeApp(firebaseConfig),auth=getAuth(app)
 await setPersistence(auth,browserSessionPersistence)
 await auth.authStateReady()
 const user=auth.currentUser||(await signInAnonymously(auth)).user
 const db=getDatabase(app),uid=user.uid,R=p=>ref(db,p)
 const read=async p=>(await get(R(p))).val()
 const listen=(p,fn,fail)=>onValue(R(p),s=>fn(s.val()),fail)
 // Child events preserve the host-observed arrival order for contested lead selections.
 function listenCommands(code,fn,fail){
  const node=R('commands/'+code),accept=s=>fn(s.key,s.val())
  const stop=[onChildAdded(node,accept,fail),onChildChanged(node,accept,fail),onChildRemoved(node,s=>fn(s.key,null),fail)]
  return ()=>stop.forEach(f=>f())
 }
 const write=(p,v)=>set(R(p),v)
 const sendEmote=(code,slot,sticker)=>write('emotes/'+code+'/'+slot,{uid,sticker,at:serverTimestamp()})
 // Firebase root reference must omit the path argument; an empty path is invalid.
 const patch=v=>update(ref(db),v)
 const codeOf=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
 async function create(name,mode,rules,size=2){
  for(let n=0;n<5;n++){
   const code=codeOf()
   const path='rooms/'+code,base={host:uid,name,mode,size,created:serverTimestamp(),status:'waiting',rules:JSON.stringify(rules)}
   try{await write(path,{...base,...(size>2?{liveJoin:true}:{})});return code}
   catch(e){
    if(await read(path))continue
    // Keep V28 rooms playable while the operator publishes V29 rules.
    if(size<=2||!/permission.denied/i.test(String(e.code||e.message)))throw e
    try{await write(path,base);return code}catch(err){if(await read(path))continue;throw err}
   }
  }
  throw new Error('방 코드 생성에 실패했어요.')
 }
 // Guest slots: guest (seat 1), guest2 (seat 2), guest3 (seat 3), up to the room size.
 async function join(code,name,expectedSize=null,retry=true){
  const room=await read('rooms/'+code),slots=slotsOf(room)
  if(expectedSize!==null&&(room?.mode!=='auto'||roomSize(room)!==expectedSize))throw new Error('다른 대전 유형의 방이에요.')
  if(!joinable(room)||room.host===uid||slots.some(k=>room[k]?.uid===uid))throw new Error('참가할 수 없는 방이에요.')
  for(const k of slots){
   if(room[k])continue
   try{await write('rooms/'+code+'/'+k,{uid,name,...(room.status==='playing'?{pending:true}:{})});return code}catch{}
  }
  if(retry){const fresh=await read('rooms/'+code);if(joinable(fresh)&&fresh.status!==room.status)return join(code,name,expectedSize,false)}
  throw new Error('다른 사람이 먼저 참가했거나 방이 가득 찼어요.')
 }
 // A pending guest owns only their own waiting slot; cancellation removes its presence too.
 async function leaveWaiting(code){
  const room=await read('rooms/'+code),slot=guestSlots.find(k=>room?.[k]?.uid===uid)
  if(!room||!slot||!(room.status==='waiting'||(room.status==='playing'&&liveJoin(room)&&room[slot].pending)))return false
  try{
   await patch({['rooms/'+code+'/'+slot]:null,['presence/'+code+'/'+uid]:null})
   return true
  }catch(err){
   const latest=await read('rooms/'+code)
   if(!latest||!guestSlots.some(k=>latest[k]?.uid===uid))return true
   if(latest.status!=='waiting'&&!(latest.status==='playing'&&latest[slot]?.pending))return false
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
 // A live guest's departure is independent of the constantly changing action revision.
 async function requestLeave(code){
  const r=await read('rooms/'+code),slot=slotsOf(r).find(k=>r[k]?.uid===uid)
  if(!slot||!liveJoin(r)||r[slot].pending||!['playing','advancing'].includes(r.status))return false
  await write('rooms/'+code+'/'+slot+'/leaving',true);return true
 }
 async function releasePlaying(code,slot,expectedUid){
  if(!guestSlots.includes(slot))return false
  const path='rooms/'+code+'/'+slot,guest=await read(path)
  if(guest?.uid!==expectedUid)return false
  await patch({['views/'+code+'/'+expectedUid]:null,['commands/'+code+'/'+expectedUid]:null,['presence/'+code+'/'+expectedUid]:null})
  const result=await runTransaction(R(path),current=>current?.uid===expectedUid?null:undefined,{applyLocally:false})
  return result.committed
 }
 // Called only with the table locked; slot promotions and the playing status are atomic.
 async function activate(code,promotions=[]){
  const values={['rooms/'+code+'/status']:'playing'}
  for(const p of promotions)values['rooms/'+code+'/'+p.slot]={uid:p.uid,name:p.name}
  await patch(values)
 }
 const waitingQuery=n=>query(R(waitQueue(n)),orderByChild('created'),startAt(Date.now()-180000),limitToFirst(30))
 async function candidates(size=2){
  const s=await get(waitingQuery(size)),a=[]
  s.forEach(v=>{const x=v.val();if(v.key!==uid&&/^[A-Z0-9]{8}$/.test(x?.code))a.push({uid:v.key,code:x.code})})
  // Refresh timestamps keep entries alive, but actual room creation time sets priority.
  // Prefer already populated rooms so new hosts can consolidate into them.
  const valid=await Promise.all(a.map(async c=>{
   try{
    const room=await read('rooms/'+c.code)
    if(room?.mode==='auto'&&room.host===c.uid&&roomSize(room)===size&&joinable(room))return {...c,created:room.created,occupied:guestCount(room),playing:room.status==='playing'}
   }catch{}
   return null
  }))
  const priority=x=>!x.playing&&x.occupied>0?0:x.playing?1:2
  return valid.filter(Boolean).sort((a,b)=>priority(a)-priority(b)||b.occupied-a.occupied||a.created-b.created||a.uid.localeCompare(b.uid))
 }
 async function publishWait(code,size=2){
  const path=waitQueue(size)+'/'+uid
  await onDisconnect(R(path)).remove()
  await write(path,{code,created:serverTimestamp()})
 }
 async function clearWait(size=2){const path=waitQueue(size)+'/'+uid;await remove(R(path));await onDisconnect(R(path)).cancel()}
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
  // Optional reactions must not block cleanup with older deployed DB rules.
  try{await remove(R('emotes/'+code))}catch{}
  const values={['rooms/'+code]:null,['commands/'+code]:null,['views/'+code+'/'+uid]:null,['presence/'+code+'/'+uid]:null}
  for(const k of guestSlots)if(room?.[k]?.uid){values['views/'+code+'/'+room[k].uid]=null;values['presence/'+code+'/'+room[k].uid]=null}
  await patch(values)
 }
 return {uid,read,listen,listenCommands,write,patch,sendEmote,create,join,leaveWaiting,requestLeave,releaseAbsent,releasePlaying,activate,candidates,publishWait,clearWait,presence,cleanup}
}
