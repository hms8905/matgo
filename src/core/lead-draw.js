// 낮장밤일: each player draws one of the 48 base cards to decide the first player.
// Day (06:00-17:59 on the deciding device): highest month leads. Night: lowest month leads.
// Same month: 광 > 열끗 > 띠 > 쌍피 > 피. A remaining exact tie draws again.
const leadKindRank={'광':4,'열끗':3,'새':3,'홍단':2,'청단':2,'초단':2,'띠':2,'쌍피':1,'피':0}
function isLeadDay(date=new Date()){const h=date.getHours();return h>=6&&h<18}
// Mode 3 draws when a fresh table starts; mode 4 draws every round.
function shouldDrawLead(mode,fresh){return Number(mode)===4||(Number(mode)===3&&fresh===true)}
function leadValue(card,day){return (day?card.m:13-card.m)*10+(leadKindRank[card.k]??0)}
function leadDraw(cards,count,{random=Math.random,date=new Date()}={}){
 const base=cards.filter(c=>c.m>=1&&c.m<=12),day=isLeadDay(date)
 if(!Number.isInteger(count)||count<2||count>base.length)throw new Error('invalid lead draw count')
 for(let attempt=0;attempt<100;attempt++){
  const pool=base.slice(),picks=[]
  for(let i=0;i<count;i++)picks.push(pool.splice(Math.floor(random()*pool.length),1)[0])
  const values=picks.map(c=>leadValue(c,day)),best=Math.max(...values)
  if(values.filter(v=>v===best).length===1)return {day,picks:picks.map(c=>c.id),starter:values.indexOf(best)}
 }
 throw new Error('lead draw did not resolve')
}
// The hidden offer is authoritative only on the deciding device (single/host).
// Twelve randomly selected, distinct base cards are offered without revealing faces.
function createLeadSelection(cards,count,{random=Math.random,date=new Date(),day=isLeadDay(date),drawId=1,attempt=1}={}){
 const base=cards.filter(c=>c.m>=1&&c.m<=12).map(c=>c.id),pool=[]
 if(!Number.isInteger(count)||count<2||count>4||base.length<12)throw Error('invalid lead selection')
 for(let i=0;i<12;i++)pool.push(base.splice(Math.floor(random()*base.length),1)[0])
 return {day,drawId,attempt,pool,claims:Array(count).fill(null)}
}
function claimLeadSlot(selection,id,slot){
 if(!selection||!Number.isInteger(id)||id<0||id>=selection.claims.length||!Number.isInteger(slot)||slot<0||slot>=selection.pool.length||selection.claims[id]!==null||selection.claims.includes(slot))return false
 selection.claims[id]=slot;return true
}
function availableLeadSlots(selection){return selection.pool.map((_,i)=>i).filter(i=>!selection.claims.includes(i))}
function randomLeadSlot(selection,random=Math.random){const slots=availableLeadSlots(selection);return slots[Math.floor(random()*slots.length)]}
function resolveLeadSelection(selection,cards){
 if(selection.claims.some(slot=>slot===null))return null
 const picks=selection.claims.map(slot=>selection.pool[slot]),values=picks.map(id=>leadValue(cards.find(c=>c.id===id),selection.day)),best=Math.max(...values)
 return {day:selection.day,picks,starter:values.filter(v=>v===best).length===1?values.indexOf(best):null}
}
function publicLeadSelection(selection){
 return {day:selection.day,drawId:selection.drawId,attempt:selection.attempt,count:selection.pool.length,claims:selection.claims.slice()}
}
if(typeof module!=='undefined')module.exports={leadDraw,leadValue,isLeadDay,leadKindRank,shouldDrawLead,createLeadSelection,claimLeadSlot,availableLeadSlots,randomLeadSlot,resolveLeadSelection,publicLeadSelection}
