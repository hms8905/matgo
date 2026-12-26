// Client-side visual playback of public, revisioned host motion frames.
export function onlineMotion({art,cards,element,sounds,names}){
 const layer=element('online-motion'),flights=createCardFlight(layer),dealer=createDealMotion(layer),decision=createDecisionEffect(element('decision-effect')),specialEffect=createSpecialEffect(element('special-effect'),{art})
 let generation=0
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
 const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width&&r.height?{left:r.left,top:r.top,width:r.width,height:r.height}:null}
 const collect=()=>{
  const positions=new Map()
  for(const node of document.querySelectorAll('#match [data-motion-id]')){const r=rect(node);if(r)positions.set(Number(node.dataset.motionId),r)}
  return positions
 }
 const area=id=>rect(element(id))
 const handSize=()=>rect(document.querySelector('#hand .card'))||{width:Math.min(60,Math.max(30,innerWidth*.078)),height:Math.min(90,Math.max(45,innerWidth*.117))}
 function center(r,size){return r?{left:r.left+r.width/2-size.width/2,top:r.top+r.height/2-size.height/2,...size}:null}
 // Opponents sit in turn order after me: the first uses backs/ai-piles, the second backs2/ai2-piles.
 function anchor(zone,seat,size,n=2){
  if(zone==='field')return center(area('field'),size)
  if(zone==='deck')return center(area('deck'),size)
  if(zone==='hand'+seat)return center(area('hand'),size)
  if(zone==='pile'+seat)return center(area('me-piles'),size)
  const k=Number(zone.slice(4)),second=Number.isInteger(k)&&(k-seat+n)%n===2
  if(zone.startsWith('hand'))return center(area(second?'backs2':'backs'),size)
  if(zone.startsWith('pile'))return center(area(second?'ai2-piles':'ai-piles'),size)
  return null
 }
 function cancel(){
  generation++;decision.cancel();flights.cancel();dealer.cancel();specialEffect.cancel()
  document.querySelectorAll('#match .motion-target').forEach(el=>el.classList.remove('motion-target'))
 }
 function duration(f){return f.kind==='shake'?640:f.kind==='bomb'?590:f.kind==='draw'?490:f.moves.length?410:0}
 function flight(move,old,target,fromFallback,toFallback,via,d){
  if(!cards[move.id])return Promise.resolve()
  return flights.fly({src:art(cards[move.id]),from:old||fromFallback,target,to:toFallback,via,duration:d,delay:move.from==='field'&&move.to.startsWith('pile')?Math.min(150,d*.26):0,flip:move.from==='deck'||!old&&move.from.startsWith('hand')})
 }
 async function run(previous,next,render){
  if(next.departure){render(next,false);return}
  const token=generation,frames=next.motion?.rev===next.rev?next.motion.frames:[],self=next.spectator?-1:next.seat,labels=names(next)
  const showLead=async(count,self)=>{
   const lead=next.lead
   if(lead&&Array.isArray(lead.picks)&&lead.picks.length===count&&lead.picks.every(id=>cards[id]?.m)&&typeof showLeadDraw==='function'){
    await showLeadDraw({result:lead,names:labels,cards,art,self})
   }
  }
  // 4 players: each round opens with the join phase (lead draw first on a fresh match);
  // the opening deal plays once the three players are known.
  if(next.phase==='join'){
   if(next.lead&&(!previous||previous.round!==next.round||previous.phase!=='join')){await showLead(next.players.length,next.me);if(token!==generation)return}
   render(next,false);return
  }
  if(next.phase==='lead'){render(next,false);return}
  const afterJoin=previous?.phase==='join'&&next.handCounts
  if(afterJoin||previous?.phase==='lead'||isNewDeal(previous,next)){
   if(!afterJoin){await showLead(next.handCounts.length,next.seat);if(token!==generation)return}
   render({...next,phase:'deal',actions:[],pending:null},true)
   await dealer.board(element('game-board'),next.seat,next.starter??next.actor,next.handCounts.length)
   if(token!==generation)return
   // Joining/initial deal can itself settle a bright sale or automatic total.
   const sale=next.table?brightSaleNotice(next.table,next.me,next.table.names):null
   const fixed=specialNotice({fixed:next.fixedSpecial,actor:next.winner,seat:self,names:labels})
   for(const notice of [sale,fixed].filter(Boolean)){
    if(token!==generation)return
    render({...next,phase:'motion',actions:[],pending:null},true)
    sounds.eventSound?.(notice.key);await specialEffect.show(notice)
   }
   if(token===generation)render(next,false)
   return
  }
  if(!previous||previous.round!==next.round||next.rev!==previous.rev+1||!frames?.length){render(next,false);return}
  for(const [index,f] of frames.entries()){
   if(token!==generation)return
   if(f.kind==='go'||f.kind==='stop'){
    // Older hosts used kind='go' for either choice. A real GO increases the count.
    const type=f.kind==='stop'||f.board.go[f.seat]===previous.go[f.seat]?'stop':'go'
    render({...next,...f.board,phase:'motion',actions:[],pending:f.board.pending},true)
    await decision.show(decisionNotice(type,f.seat,self,labels,f.board.go,0))
    continue
   }
   const fixed=index===frames.length-1?next.fixedSpecial:null
   const notice=specialNotice({events:f.events,kind:f.kind,actor:fixed?next.winner:f.seat,seat:self,names:labels,reveal:f.kind==='shake'?f.reveal:[],fixed})
   if(reduced()){
    if(notice){render({...next,...f.board,phase:'motion',actions:[],pending:f.board.pending},true);sounds.eventSound?.(notice.key);await specialEffect.show(notice)}
    continue
   }
   const before=collect(),size=handSize()
   const n=next.handCounts.length,fallback=new Map(['deck','field',...Array.from({length:n},(_,k)=>['hand'+k,'pile'+k]).flat()].map(z=>[z,anchor(z,next.seat,size,n)]))
   render({...next,...f.board,phase:'motion',actions:[],pending:f.board.pending},true)
   const d=duration(f),via=anchor('field',next.seat,size)
   if(!d&&!notice)continue
   if(notice)sounds.eventSound?.(notice.key);else if(f.moves.length)sounds.sound(f.moves.some(x=>x.to.startsWith('pile')))
   const flights=f.moves.map(x=>{
    const target=document.querySelector('#match [data-motion-id="'+Number(x.id)+'"]')
    const centerVia=x.to.startsWith('pile')&&(x.from==='deck'||x.from.startsWith('hand'))?via:null
    return flight(x,before.get(x.id),target,fallback.get(x.from),anchor(x.to,next.seat,size,n),centerVia,d||380,token)
   })
   await Promise.allSettled([...flights,specialEffect.show(notice)])
   if(token!==generation)return
  }
  if(token===generation)render(next,false)
 }
 return {run,cancel}
}
