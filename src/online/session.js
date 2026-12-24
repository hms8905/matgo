// Identity (room seat) and game-position helpers. Room IDs never index a 3-seat board.
export const guestSlots=['guest','guest2','guest3']
export const roomSize=r=>[3,4].includes(r?.size)?r.size:2
export const slotsOf=r=>guestSlots.slice(0,roomSize(r)-1)
export const guestCount=r=>r?slotsOf(r).filter(k=>r[k]).length:0
export const full=r=>!!r&&guestCount(r)===roomSize(r)-1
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
// Only ready commands for the same completed round can be coalesced across revisions.
// Every other valid action is applied once, against the exact revision shown to the client.
export function applyGuestBatch(model,match,room,commands){
 const base=match.rev,ending=match.s?.phase==='end'&&!match.join
 const batch=Object.entries(commands||{}).filter(([,c])=>c?.rev===base)
 let applied=false,round=match.s
 for(const [uid,c] of batch){
  const k=seatOf(room,uid)
  if(!k||match.players?.[k]?.ai)continue
  try{
   const a=JSON.parse(c.action)
   if(applied&&(!ending||a?.type!=='ready'||match.s!==round||match.join))continue
   if(model.apply(match,k,a)){
    applied=true
    if(!ending||a.type!=='ready')break
   }
  }catch{}
 }
 return {applied,base,uids:batch.map(([uid])=>uid)}
}
