// Reactions use room identity, never game-seat indices or the action/revision stream.
export const STICKERS=Object.freeze({
 wave:'안녕!',good:'잘했어!',laugh:'하하!',surprise:'앗!',pout:'치이…',cry:'힝…',
 wink:'좋았어!',thanks:'고마워!',tongue:'메롱!',smug:'씨익~',innocent:'어라~?',challenge:'덤벼!'
})
export const EMOTE_COOLDOWN=2200
const SLOTS=['host','guest','guest2','guest3']
const allowed=id=>typeof id==='string'&&Object.hasOwn(STICKERS,id)
export const emoteImage=id=>'assets/emotes/yuna-'+id+'.webp'
function participant(room,slot){
 if(!room||!SLOTS.includes(slot))return null
 if(slot==='host')return room.host?{uid:room.host,name:room.name}:null
 if(SLOTS.indexOf(slot)>=(room.size===3||room.size===4?room.size:2))return null
 const p=room[slot];return p?.uid&&!p.pending&&!p.leaving?p:null
}
export function createEmoteChannel({onSticker=()=>{},onState=()=>{},clock=Date.now}={}){
 let ctx=null,key=null,stop=null,generation=0,ready=false,failed=false,first=true,sending=false,nextAt=0,seen={}
 const state=()=>({visible:!!key,ready:!!key&&ready&&!!ctx?.connected,failed,sending,remaining:Math.max(0,nextAt-clock())})
 const notify=()=>onState(state())
 function reset(){
  generation++;const old=stop;stop=null;old?.();key=null;ctx=null;ready=false;failed=false;first=true;sending=false;nextAt=0;seen={};notify()
 }
 function sync(next){
  const slot=SLOTS[next?.seat],p=participant(next?.room,slot)
  const valid=next?.active&&next.api&&next.code&&next.api.uid===p?.uid&&['playing','advancing'].includes(next.room.status)
  if(!valid){if(key)reset();return}
  const id=next.code+':'+next.room.created+':'+slot+':'+p.uid
  if(id!==key){reset();key=id}
  const wasConnected=ctx?.connected;ctx={...next,slot}
  // On reconnect take a fresh baseline rather than replaying missed reactions.
  if(!next.connected){
   if(stop){generation++;stop();stop=null;ready=false;first=true;sending=false;failed=false;seen={}}
   notify();return
  }
  if(stop||failed&&wasConnected){notify();return}
  const token=++generation;first=true;ready=false;failed=false
  try{
   const unsubscribe=next.api.listen('emotes/'+next.code,snapshot=>{
    if(token!==generation||!ctx)return
    for(const k of SLOTS){
     const ev=snapshot?.[k],person=participant(ctx.room,k)
     if(!ev||!person||ev.uid!==person.uid||!allowed(ev.sticker)||!Number.isFinite(ev.at))continue
     const last=seen[k]
     if(last?.uid===ev.uid&&ev.at<=last.at)continue
     seen[k]={uid:ev.uid,at:ev.at}
     if(!first&&ev.uid!==ctx.api.uid)onSticker({slot:k,name:person.name||'플레이어',id:ev.sticker,own:false})
    }
    first=false;ready=true;notify()
   },()=>{
    if(token!==generation)return
    ready=false;failed=true;notify()
   })
   if(token===generation)stop=unsubscribe
   else unsubscribe?.()
  }catch{if(token===generation){ready=false;failed=true;notify()}}
  notify()
 }
 async function send(id){
  if(!allowed(id)||!state().ready||sending||clock()<nextAt)return false
  const token=generation,{api,code,slot,room}=ctx,p=participant(room,slot)
  sending=true;nextAt=clock()+EMOTE_COOLDOWN;notify()
  try{
   await api.sendEmote(code,slot,id)
   if(token!==generation)return false
   onSticker({slot,name:p.name||'나',id,own:true});return true
  }catch{return false}
  finally{if(token===generation){sending=false;nextAt=Math.max(nextAt,clock()+EMOTE_COOLDOWN);notify()}}
 }
 return {sync,send,reset,state}
}

// Public four-player seat order follows fourTable.settle(): omit the sitter,
// rotate to identity 0 when present. Never match a player by nickname.
export function emoteSeat(slot,v,own=false){
 const id=SLOTS.indexOf(slot),n=v?.handCounts?.length
 if(id<0||![2,3].includes(n)||!Number.isInteger(v?.seat)||v.seat<0||v.seat>=n||['lead','join'].includes(v.phase))return {anchor:'match-round',role:own?'나':'플레이어',side:own?'own':'spectator'}
 let identities=Array.from({length:n},(_,i)=>i)
 if(v.table&&v.table.sitter!=null){
  if(id===v.table.sitter)return {anchor:'match-round',role:own?'나 · 관전':'관전 중',side:own?'own':'spectator'}
  const seats=v.table.order?.filter(i=>i!==v.table.sitter)
  if(!seats||seats.length!==n||new Set(seats).size!==n)return {anchor:'match-round',role:own?'나':'플레이어',side:own?'own':'spectator'}
  const zero=seats.indexOf(0)
  identities=zero>0?seats.slice(zero).concat(seats.slice(0,zero)):seats
 }
 const k=identities.indexOf(id)
 if(k<0)return {anchor:'match-round',role:own?'나':'플레이어',side:own?'own':'spectator'}
 const position=(k-v.seat+n)%n
 if(position===0)return {anchor:'me',role:own?'나':v.spectator?'하단 플레이어':'플레이어',side:own?'own':'bottom'}
 return {anchor:position===1?'ai':'ai2',role:n===2?'상대':position===1?'왼쪽 상대':'오른쪽 상대',side:position===1?'left':'right'}
}
