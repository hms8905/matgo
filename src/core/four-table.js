// Four participants, exactly three active seats; the dealer always plays.
function fourTable(e,random=Math.random){
 const ids=[0,1,2,3],shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const quad=a=>a.some(c=>c.m&&a.filter(x=>x.m===c.m).length===4)
 // ring: clockwise seating of identities starting from me (default 0,1,2,3).
 function prepare(rules,starter,ring=ids){
  const d=shuffle(e.cards.slice(0,48+rules.jokerCount)),field=[],initial=[]
  while(field.length<6){const c=d.shift();(c.m?field:initial).push(c)}
  const hands=[];for(const id of ring)hands[id]=d.splice(0,7)
  if(quad(field)||hands.filter(quad).length>1||(!rules.totalMode&&hands.some(quad)))return prepare(rules,starter,ring)
  const at=Math.max(0,ring.indexOf(starter))
  return {starter,order:ring.slice(at).concat(ring.slice(0,at)),field,initial,hands,d}
 }
 function aiJoin(hand,level=1,strategy=null){
  const value=hand.reduce((n,c)=>n+({광:3,새:1.4,열끗:1,홍단:1,청단:1,초단:1,쌍피:1.3,조커:2}[c.k]||0),0)
  const style=e.strategyFor?.(strategy),bias=style?.join??0
  const sets=hand.filter(c=>['새','홍단','청단','초단'].includes(c.k)).length
  const prefer=strategy==='ren'?sets*.4:strategy==='mira'?hand.filter(c=>c.m&&hand.filter(x=>x.m===c.m).length>=3).length*.45:strategy==='luna'?hand.filter(c=>c.k==='광').length*.95:strategy==='sia'?hand.filter(c=>c.m&&hand.filter(x=>x.m===c.m).length>=2).length*.2:0
  return quad(hand)||value+prefer>=(level===0?3.5:level===2?4.8:4.2)+bias||random()<.22
 }
 // Single-player participation sequence. Presentation gets only identities and
 // decisions (never hands); exactly the same two ordered decisions as before.
 async function participate(pre,previousVoluntary,choose,onUpdate=()=>{}){
  const choices={[pre.starter]:'dealer'}
  let sitter=pre.order[3],forced=true
  const update=(phase,id=null)=>onUpdate({phase,id,choices:{...choices},sitter,forced})
  for(const id of pre.order.slice(1,3)){
   if(previousVoluntary===id){choices[id]='must';await update('decision',id);continue}
   await update('asking',id)
   const join=await choose(id)
   choices[id]=join?'join':'sit'
   if(!join){sitter=id;forced=false}
   await update('decision',id)
   if(!join)break
  }
  for(const id of pre.order)if(!choices[id])choices[id]=id===sitter?'sale':'auto'
  await update('final')
  return {sitter,forced,choices}
 }
 function settle(pre,sitter,forced,opt={}){
  const seats=pre.order.filter(i=>i!==sitter)
  // Keep human at local seat 0 when participating; retain clockwise order.
  if(seats.includes(0)){while(seats[0]!==0)seats.push(seats.shift())}
  const sellCards=forced?pre.hands[sitter].filter(c=>c.k==='광'||(opt.sellDouble&&c.k==='쌍피')):[]
  const prepared={field:pre.field,initial:pre.initial,hand:seats.map(i=>pre.hands[i]),d:shuffle([...pre.d,...pre.hands[sitter]])}
  return {seats,sitter,forced,sellCards,prepared,starter:seats.indexOf(pre.starter),payers:seats.filter(i=>i!==pre.starter),price:sellCards.reduce((n,c)=>n+(c.k==='광'?(opt.brightPrice||1):1),0)}
 }
 // levelOf(seat): that AI's difficulty (undefined falls back to the table rule).
 function fastForward(s,step,balances=()=>[100,100,100],levelOf=()=>undefined,strategyOf=()=>null){
  let steps=0
  while(s.phase!=='end'&&steps++<400){
   const k=s.phase==='total'?s.totalOwner:s.turn,lv=levelOf(k),style=strategyOf(k)
   const action=s.phase==='total'?'total-stop':s.phase==='pick'?e.aiPick(s,undefined,undefined,lv,random,style):s.phase==='play'?e.ai(s,lv,random,style):s.phase==='draw'?null:s.phase==='gukjin'?e.aiGukjin(s,lv,style):e.aiGo(s,Math.min(...balances().filter((_,i)=>i!==s.turn)),lv,style)
   step(action)
  }
  return {ended:s.phase==='end',steps}
 }
 return {prepare,aiJoin,participate,settle,fastForward}
}
if(typeof module!=='undefined')module.exports=fourTable

