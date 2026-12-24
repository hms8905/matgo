// Identity (room seat) and game-position helpers. Room IDs never index a 3-seat board.
export const guestSlots=['guest','guest2','guest3']
export const roomSize=r=>[3,4].includes(r?.size)?r.size:2
export const slotsOf=r=>guestSlots.slice(0,roomSize(r)-1)
export const guestCount=r=>r?slotsOf(r).filter(k=>r[k]).length:0
export const full=r=>!!r&&guestCount(r)===roomSize(r)-1
export const liveJoin=r=>roomSize(r)>2&&r?.liveJoin===true
export const guestAt=(r,i)=>i>0?r?.[guestSlots[i-1]]:null
export const pendingAt=(r,i)=>guestAt(r,i)?.pending===true
export const reservationCount=r=>r?slotsOf(r).filter(k=>r[k]?.pending===true).length:0
export const joinable=r=>!!r&&!full(r)&&(r.status==='waiting'||(liveJoin(r)&&r.status==='playing'))
export const queueWanted=r=>r?.mode==='auto'&&joinable(r)
export const AUTO_FILL_MS=15000
// Full tables start immediately; only a new multi-player auto room can start after two humans wait.
export function autoFillDeadline(r,previous=0,now=Date.now()){
 return liveJoin(r)&&r.mode==='auto'&&r.status==='waiting'&&guestCount(r)>0&&!full(r)?previous||now+AUTO_FILL_MS:0
}
export function pendingPromotions(r,m){
 if(!liveJoin(r)||r.status!=='advancing')return []
 return slotsOf(r).flatMap((slot,i)=>{
  const player=r[slot],id=i+1
  return player?.pending&&m.players?.[id]?.ai?[{slot,id,uid:player.uid,name:player.name}]:[]
 })
}
// Keep the original 맞고 queue so old clients can never see 3/4-player rooms.
export const waitQueue=n=>n===3||n===4?'waitingGostop/'+n:'waiting'
export const modeName=n=>n===2?'1:1 맞고':n+'인 고스톱'
export const seatOf=(r,uid)=>{
 if(!r||!uid)return null
 if(r.host===uid)return 0
 const k=slotsOf(r).findIndex(s=>r[s]?.uid===uid)
 return k<0?null:k+1
}
export function pileSeat(v,pos){
 if(!v||!Array.isArray(v.won)||!Number.isInteger(v.seat)||v.seat<0||v.seat>=v.won.length)return null
 const n=v.won.length
 if(pos===-1)return v.seat
 return pos>=0&&pos<n-1?(v.seat+1+pos)%n:null
}
export function tableOf(v,names=[]){
 return v.table||{me:v.seat,names,balance:v.balance,count:v.count,rows:v.rows||[],records:v.records}
}
export function tally(v){
 const T=tableOf(v),N=T.balance.length
 if(T.records?.[T.me]){
  const [wins,losses,draws,spectated]=T.records[T.me]
  return {wins,losses,draws,spectated}
 }
 const wins=T.count[T.me],draws=T.count[N]
 return {wins,draws,losses:T.count.slice(0,N).reduce((a,b)=>a+b,0)-wins,spectated:0}
}
// Same draw selections can be accepted from older presented revisions: the draw identifier,
// seat and slot still need to match, and a taken slot can never be claimed a second time.
// Arrival order is the order in which the host observes child events (not client clocks).
export function applyGuestBatch(model,match,room,commands){
 const base=match.rev,ending=match.s?.phase==='end'&&!match.join,drawId=match.leadSelection?.drawId
 const parse=c=>{try{return JSON.parse(c.action)}catch{return null}}
 const batch=Object.entries(commands||{}).filter(([,c])=>c?.rev===base||c?.rev<base&&(parse(c)?.type==='leave'||drawId!=null&&parse(c)?.type==='lead-pick'))
 // A departure applies before ready requests, even if a turn was published meanwhile.
 batch.sort(([,a],[,b])=>Number(parse(b)?.type==='leave')-Number(parse(a)?.type==='leave'))
 let applied=false,round=match.s
 for(const [uid,c] of batch){
  const k=seatOf(room,uid),a=parse(c)
  // Host lead clicks enter the same local queue, never the remote Firebase command path.
  if(k===null||!a||(k===0&&!(c.local===true&&a.type==='lead-pick'))||match.players?.[k]?.ai||pendingAt(room,k)||guestAt(room,k)?.leaving)continue
  try{
   const sameDraw=drawId!=null&&a.type==='lead-pick'&&a.drawId===drawId&&match.leadSelection?.drawId===drawId
   if(c.rev!==base&&!sameDraw&&a.type!=='leave')continue
   if(applied&&!sameDraw&&(!ending||a.type!=='ready'||match.s!==round||match.join))continue
   if(model.apply(match,k,a)){
    applied=true
    if(!sameDraw&&(!ending||a.type!=='ready'))break
   }
  }catch{}
 }
 return {applied,base,uids:batch.map(([uid])=>uid)}
}
