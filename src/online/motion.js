// Client-side visual playback of public, revisioned host motion frames.
export function onlineMotion({art,cards,element,sounds,names}){
 const layer=element('online-motion'),fx=element('special-effect'),flights=createCardFlight(layer),dealer=createDealMotion(layer),decision=createDecisionEffect(element('decision-effect'))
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
  generation++;decision.cancel();flights.cancel();dealer.cancel();fx.hidden=true;fx.replaceChildren()
  document.querySelectorAll('#match .motion-target').forEach(el=>el.classList.remove('motion-target'))
 }
 function duration(f){return f.kind==='shake'?640:f.kind==='bomb'?590:f.kind==='draw'?490:f.moves.length?410:0}
 function special(f,seat,labels){
  const words=(f.events||[]).join(' ')
  let title=f.kind==='shake'?'흔들기 ×2':f.kind==='bomb'?'폭탄 ×2':/자뻑/.test(words)?'자뻑 회수':/뻑 회수/.test(words)?'뻑 회수':/뻑 ·/.test(words)?'뻑!':/따닥/.test(words)?'따닥!':/쪽/.test(words)?'쪽!':/쓸/.test(words)?'쓸!':null
  if(!title)return false
  fx.replaceChildren();const strong=document.createElement('strong');strong.textContent=(f.seat===seat?'나':labels.length>2?labels[f.seat]||'상대':'상대')+' · '+title;fx.append(strong)
  if(f.kind==='shake'&&f.reveal?.length){const row=document.createElement('div');row.className='reveal-cards';for(const c of f.reveal){if(!cards[c.id])continue;const img=document.createElement('img');img.src=art(cards[c.id]);img.alt='';row.append(img)}fx.append(row)}
  fx.className='special-effect '+(f.kind==='bomb'?'bomb-effect':f.kind==='shake'?'shake-effect':'');fx.hidden=false;fx.dataset.kind=f.kind
  return true
 }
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
   if(token===generation)render(next,false)
   return
  }
  if(!previous||previous.round!==next.round||next.rev!==previous.rev+1||!frames?.length){render(next,false);return}
  for(const f of frames){
   if(token!==generation)return
   if(f.kind==='go'||f.kind==='stop'){
    // Older hosts used kind='go' for either choice. A real GO increases the count.
    const type=f.kind==='stop'||f.board.go[f.seat]===previous.go[f.seat]?'stop':'go'
    render({...next,...f.board,phase:'motion',actions:[],pending:f.board.pending},true)
    await decision.show(decisionNotice(type,f.seat,self,labels,f.board.go,0))
    continue
   }
   if(reduced())continue
   const before=collect(),size=handSize()
   const n=next.handCounts.length,fallback=new Map(['deck','field',...Array.from({length:n},(_,k)=>['hand'+k,'pile'+k]).flat()].map(z=>[z,anchor(z,next.seat,size,n)]))
   render({...next,...f.board,phase:'motion',actions:[],pending:f.board.pending},true)
   const shown=special(f,self,labels),d=duration(f),via=anchor('field',next.seat,size)
   if(!d&&!shown)continue
   if(f.kind==='bomb'||f.kind==='shake')sounds.specialSound(f.kind==='bomb');else if(f.moves.length)sounds.sound(f.moves.some(x=>x.to.startsWith('pile')))
   const flights=f.moves.map(x=>{
    const target=document.querySelector('#match [data-motion-id="'+Number(x.id)+'"]')
    const centerVia=x.to.startsWith('pile')&&(x.from==='deck'||x.from.startsWith('hand'))?via:null
    return flight(x,before.get(x.id),target,fallback.get(x.from),anchor(x.to,next.seat,size,n),centerVia,d||380,token)
   })
   const pause=shown?new Promise(resolve=>setTimeout(resolve,Math.max(550,d))):Promise.resolve()
   await Promise.allSettled([...flights,pause])
   if(token!==generation)return
   fx.hidden=true;fx.replaceChildren()
  }
  if(token===generation)render(next,false)
 }
 return {run,cancel}
}
