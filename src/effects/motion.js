// Shared card movement; each controller decides when to animate.
// Snapshot only public field cards and existing ppuk markers before the
// controller renders the post-action board. New captures must not cause
// unrelated cards to recenter or resize while the incoming card is in flight.
function fieldLayoutNodes(field){
 const nodes=Array.from(field?.querySelectorAll?.('.card[data-id], .ppuk-marker')||[])
 return nodes.map(node=>{
  const marker=node.classList.contains('ppuk-marker')
  const ids=marker?Array.from(node.parentElement.querySelectorAll('.card[data-id]'),c=>Number(c.dataset.id)):[Number(node.dataset.id)]
  return {node,ids,key:marker?'stack:'+ids.join(','):'card:'+ids[0]}
 })
}
function captureFieldLayout(field,plan){
 // Preserve V40's placement for misses, pending choices and the newly
 // formed ppuk stack: only completed hits close gaps in the old field.
 if(!plan||plan.kind==='miss'||plan.kind==='ppuk'||plan.choice)return []
 return fieldLayoutNodes(field).map(({node,ids,key})=>{
  const from=node.getBoundingClientRect(),clone=node.cloneNode(true),css=getComputedStyle(node)
  // The overlay lives outside .field, so preserve the original card's
  // actual edge and shadow (especially the smaller mobile cards).
  Object.assign(clone.style,{boxShadow:css.boxShadow,borderRadius:css.borderRadius})
  return {key,ids,from,clone}
 })
}
function fieldReflowPlan(field,before,excluded=[]){
 const skip=new Set(excluded),after=new Map(fieldLayoutNodes(field).map(x=>[x.key,x.node]))
 return before.filter(x=>!x.ids.some(id=>skip.has(id))&&after.has(x.key)).map(x=>({...x,target:after.get(x.key)}))
}
function createCardFlight(layer){
 let animations=new Set(),generation=0
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
 const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width&&r.height?r:null}
 const valid=r=>r?.width>0&&r?.height>0
 const animate=(node,frames,options)=>{
  const a=node.animate(frames,options);animations.add(a)
  const done=a.finished.catch(()=>{}).finally(()=>animations.delete(a))
  return done
 }
 function cancel(){generation++;for(const a of animations)a.cancel();animations.clear();layer.replaceChildren();document.querySelectorAll('.motion-target').forEach(el=>el.classList.remove('motion-target'));document.querySelectorAll('.impact-pending-stack').forEach(el=>el.classList.remove('impact-pending-stack'))}
 function nodeAt(src,at,{flip=false,backOnly=false,skin=null}={}){
  const node=document.createElement('div');node.className='card-flight'+(!backOnly&&['classic','anime'].includes(skin)?' flight-'+skin:'')
  Object.assign(node.style,{left:at.left+'px',top:at.top+'px',width:at.width+'px',height:at.height+'px'})
  const face=document.createElement('img');face.alt='';if(!backOnly){face.src=src;node.append(face)}
  const back=document.createElement('span');back.className='card-flight-back';if(flip||backOnly)node.append(back)
  layer.append(node);return {node,face,back}
 }
 function fly({src,from,target,to:dest,via,duration=410,delay=0,flip=false,backOnly=false,landing=false,steal=false,skin=null}){
  const token=generation,to=rect(target)||dest
  if(reduced()||!valid(from)||!valid(to)||!layer.animate)return Promise.resolve()
  const {node,face,back}=nodeAt(src,from,{flip,backOnly,skin});if(steal)node.className+=' steal-flight';target?.classList.add('motion-target')
  const transform=(x,y,sx,sy)=>`translate3d(${x-from.left}px,${y-from.top}px,0) scale(${sx},${sy})`
  const frames=[{transform:'translate3d(0,0,0) scale(1)',offset:0}]
  if(landing){
   // Lift/flip, a moment of anticipation, then accelerate into the actual contact point.
   const x=from.left+(to.left-from.left)*.48,y=from.top+(to.top-from.top)*.43-Math.min(16,to.height*.18)
   const up=transform(x,y,to.width/from.width*1.07,to.height/from.height*1.07)
   frames[0].easing='cubic-bezier(.15,.7,.25,1)'
   frames.push({transform:up,offset:.48},{transform:up,offset:.59,easing:'cubic-bezier(.55,.05,.93,.72)'})
  }else if(via)frames.push({transform:transform(via.left,via.top,Math.max(1,Math.min(1.6,via.width/from.width)),via.height/from.height),offset:.47})
  frames.push({transform:transform(to.left,to.top,to.width/from.width,to.height/from.height),offset:1})
  const opts={duration:Math.max(1,duration-delay),easing:landing?'linear':'cubic-bezier(.2,.7,.25,1)',delay,fill:'both'}
  const a=animate(node,frames,opts)
  if(flip&&!backOnly){
   animate(back,[{opacity:1},{opacity:1,offset:.25},{opacity:0,offset:.48},{opacity:0}],{...opts,easing:'linear'})
   animate(face,[{transform:'scaleX(.15)',opacity:0},{transform:'scaleX(.15)',opacity:0,offset:.27},{transform:'scaleX(1)',opacity:1,offset:.5},{transform:'scaleX(1)',opacity:1}],{...opts,easing:'linear'})
  }
  return a.finally(()=>{node.remove();if(token===generation)target?.classList.remove('motion-target')})
 }
 // Hand play and deck draws share the same contact, pulse and collection
 // sequence. A hand card has a faster approach and only flips if it was hidden.
 async function impact({src,from,target,to:dest,contact,kind='miss',origin='deck',flip=origin==='deck',companions=[],resting=[],onImpact=()=>{},onSteal=()=>{}}){
  const token=generation,to=rect(target)||dest,hit=kind!=='miss',ppuk=kind==='ppuk',bomb=kind==='bomb'
  const touch=valid(contact)?contact:to
  if(reduced()||!valid(from)||!valid(to)||!valid(touch)||!layer.animate){onImpact(kind);if(companions.some(c=>c.steal))onSteal();return}
  const related=companions.filter(c=>valid(c.from)&&valid(rect(c.target)||c.to))
  const targets=new Set([target,...related.map(c=>c.target)].filter(Boolean)),ghosts=new Map()
  const same=(a,b,epsilon=2)=>Math.abs(a.left-b.left)+Math.abs(a.top-b.top)+Math.abs(a.width-b.width)+Math.abs(a.height-b.height)<epsilon
  const parked=[],waitingSteals=[]
  // Rendered field nodes are already in their final flex layout. Park
  // unchanged cards at the exact pre-action rectangles until collection
  // finishes. These ghosts are visual only; their originals own all input.
  for(const c of resting){
   const end=rect(c.target)
   if(!valid(c.from)||!valid(end)||same(c.from,end,.5)||targets.has(c.target))continue
   const node=c.clone
   node.removeAttribute('id');node.removeAttribute('data-id');node.removeAttribute('data-motion-id');node.setAttribute('aria-hidden','true');node.setAttribute('tabindex','-1')
   Object.assign(node.style,{position:'absolute',left:c.from.left+'px',top:c.from.top+'px',width:c.from.width+'px',height:c.from.height+'px',right:'auto',bottom:'auto',margin:'0',maxWidth:'none',minWidth:'0',transform:'none',transformOrigin:'top left',transition:'none',pointerEvents:'none',boxSizing:'border-box'})
   targets.add(c.target);parked.push({node,from:c.from,target:c.target})
  }
  const stack=ppuk?target?.closest?.('.ppuk-stack'):null
  let landing=null
  for(const el of targets)el.classList.add('motion-target')
  stack?.classList.add('impact-pending-stack')
  try{
   for(const c of parked)layer.append(c.node)
   // Keep stolen pi at the original opponent pile until the capture has landed.
   for(const c of related)if(c.steal)waitingSteals.push(nodeAt(c.src,c.from).node)
   const approachMs=bomb?340:origin==='hand'?220:hit?305:270
   // Keep struck field faces behind the approaching hand/deck card.
   for(const c of related)if(c.hold&&!(ppuk&&c.returnToStack))ghosts.set(c,{node:nodeAt(c.src,c.from).node,at:c.from})
   const approach=[fly({src,from,to:touch,flip,landing:true,duration:approachMs})]
   // Bomb: three newly public hand cards converge on the one real field
   // card. Their small offsets keep all four faces visible on contact.
   if(bomb){
    const arrivals=related.filter(c=>c.arrive)
    for(const [index,c] of arrivals.entries()){
     const offset=(arrivals.length-index)*.23
     const at={...touch,left:touch.left-touch.width*offset,top:touch.top-touch.height*offset*.32}
     approach.push(fly({src:c.src,from:c.from,to:at,flip:!!c.flip,landing:true,duration:approachMs-36*(arrivals.length-index)}).then(()=>{
      if(token===generation)ghosts.set(c,{node:nodeAt(c.src,at).node,at})
     }))
    }
   }
   for(const c of related)if(c.hold&&ppuk&&c.returnToStack){
    // On a real ppuk, the two cards just collected return from their
    // previous pile, arriving at their actual stack coordinates just
    // before the third card lands. Do not reveal the ppuk badge early.
    const at=rect(c.target)||c.to
    approach.push(fly({src:c.src,from:c.from,to:at,duration:approachMs-12,delay:Math.round(approachMs*.43)}).then(()=>{
     if(token===generation)ghosts.set(c,{node:nodeAt(c.src,at).node,at})
    }))
   }
   await Promise.allSettled(approach)
   if(token!==generation)return
   // Contact occurs after the approach animation actually finishes.
   landing=nodeAt(src,touch).node
   landing.style.transformOrigin='center'
   onImpact(kind)
   const pulseMs=bomb?190:ppuk?155:hit?(origin==='hand'?87:100):55,heavy=['ttadak','recover','self','last'].includes(kind)
   // Apply the same downward offset to all three stacked cards for a
   // cohesive heavy hit, instead of scattering the pair away from the ppuk.
   const stomp=[{transform:'translateY(0) scale(1)'},{transform:'translateY(6px) scale(1.055,.9)',offset:.22},{transform:'translateY(-1px) scale(1,1.025)',offset:.58},{transform:'translateY(0) scale(1)'}]
   const bombStomp=[{transform:'scale(1)'},{transform:'translateY(8px) scale(1.13,.83)',offset:.20},{transform:'translateY(-3px) scale(.98,1.065)',offset:.54},{transform:'translateY(0) scale(1)'}]
   const bounce=animate(landing,bomb?bombStomp:ppuk?stomp:[{transform:'scale(1)'},{transform:`translateY(2px) scale(${hit?1.08:1.025},${hit?.91:.97})`,offset:.23},{transform:'translateY(-2px) scale(.98,1.035)',offset:.57},{transform:'scale(1)'}],{duration:pulseMs,fill:'both'})
   const shakes=[...ghosts.values()].map(({node})=>{
    if(ppuk||bomb)node.style.transformOrigin='center'
    return animate(node,bomb?bombStomp:ppuk?stomp:[{transform:'translateX(0)'},{transform:`translateX(${heavy?-3:-2}px) rotate(-2deg)`,offset:.26},{transform:'translateX(2px) rotate(1deg)',offset:.58},{transform:'translateX(0)'}],{duration:pulseMs,fill:'both'})
   })
   if(hit){
    const burst=document.createElement('span');burst.className='card-impact-ring'+(bomb?' bomb-hit':ppuk?' dud solid-hit':origin==='hand'?' hand-hit':'')
    const radius=Math.max(24,Math.min(bomb?136:ppuk?100:82,touch.width*(bomb?1.85:ppuk?1.4:1.15)))
    Object.assign(burst.style,{left:touch.left+touch.width/2-radius/2+'px',top:touch.top+touch.height*.72-radius/2+'px',width:radius+'px',height:radius+'px'})
    layer.append(burst)
    animate(burst,[{transform:'scale(.48)',opacity:.95},{opacity:.65,offset:.24},{transform:`scale(${bomb?2.35:ppuk?1.9:1.65})`,opacity:0}],{duration:bomb?330:ppuk?245:185,easing:'cubic-bezier(.1,.8,.3,1)',fill:'both'}).finally(()=>burst.remove())
   }
   await Promise.allSettled([bounce,...shakes])
   if(token!==generation)return
   landing.remove();for(const g of ghosts.values())g.node.remove()
   // Only now may won cards travel to the pile. A ppuk stays stacked at
   // the field, with no second travel of the three already landed cards.
   const transfers=[],steals=[],collectionMs=bomb?210:origin==='hand'?135:170
   if(!same(touch,to))transfers.push(fly({src,from:touch,target,to,duration:collectionMs}))
   else target?.classList.remove('motion-target')
   for(const c of related){
    const end=rect(c.target)||c.to,from=ghosts.get(c)?.at||c.from
    if(c.steal&&!same(from,end)){steals.push({src:c.src,from,target:c.target,to:c.to,via:touch,steal:true,duration:245});continue}
    if(!same(from,end))transfers.push(fly({src:c.src,from,target:c.target,to:c.to,flip:!!c.flip&&!ghosts.has(c),duration:collectionMs}))
    else c.target?.classList.remove('motion-target')
   }
   // The actual three-card stack and its marker become available together.
   stack?.classList.remove('impact-pending-stack')
   await Promise.allSettled(transfers)
   if(token!==generation)return
   if(steals.length){waitingSteals.forEach(node=>node.remove());onSteal();await Promise.allSettled(steals.map((c,i)=>fly({...c,delay:i*28,duration:c.duration+i*28})))}
   if(token!==generation)return
   // Only after the won cards have left the table may the remaining
   // field cards close the gaps. Independent stacks keep their badge.
   await Promise.allSettled(parked.map(({node,from,target})=>{
    const end=rect(target)
    if(!valid(end))return Promise.resolve()
    return animate(node,[{transform:'none'},{transform:`translate3d(${end.left-from.left}px,${end.top-from.top}px,0) scale(${end.width/from.width},${end.height/from.height})`}],{duration:155,easing:'cubic-bezier(.2,.7,.25,1)',fill:'both'})
   }))
  }finally{
   landing?.remove();for(const node of waitingSteals)node.remove();for(const ghost of ghosts.values())ghost.node.remove();for(const c of parked)c.node.remove()
   if(token===generation){for(const el of targets)el.classList.remove('motion-target');stack?.classList.remove('impact-pending-stack')}
  }
 }
 return {fly,impact,cancel}
}
// Derived from the actual public cards and engine events, never the number of
// all cards gained (which may include unrelated joker/steal bonuses).
function drawImpactPlan(card,beforeField=[],afterField=[],pending=null,events=[]){
 if(!card?.m)return null
 const match=beforeField.filter(c=>c.id!==card.id&&c.m===card.m)
 const has=prefix=>events.some(x=>typeof x==='string'&&x.startsWith(prefix))
 const kind=has('뻑 ·')?'ppuk':has('자뻑 회수')?'self':has('뻑 회수')?'recover':has('따닥')?'ttadak':has('쪽')?'jjok':has('막판 · 세 장 획득')?'last':match.length?'match':'miss'
 // A ppuk returns a pair that was already collected during the hand play.
 const returned=kind==='ppuk'||kind==='last'&&!match.length
 const ids=(returned?afterField.filter(c=>c.id!==card.id&&c.m===card.m):match).map(c=>c.id)
 return {kind,ids,returned,choice:pending?.c?.id===card.id&&pending.a?.length===2}
}
// Only cards actually committed to the public capture may form the bomb.
function bombImpactPlan(handCards=[],beforeField=[],month){
 const hand=handCards.filter(c=>c?.m===month),field=beforeField.filter(c=>c.m===month)
 if(!month||hand.length!==3||field.length!==1||new Set([...hand,...field].map(c=>c.id)).size!==4)return null
 return {kind:'bomb',ids:[field[0].id],arrivals:hand.slice(0,2).map(c=>c.id),primary:hand[2].id}
}
function handImpactPlan(card,beforeField=[],afterField=[],pending=null,events=[]){
 if(!card?.m||!beforeField.some(c=>c.id!==card.id&&c.m===card.m))return null
 return drawImpactPlan(card,beforeField,afterField,pending,events)
}
function drawContact(plan,boxes,dest,field){
 // The third card of a ppuk lands directly at its final overlapped position.
 if(plan.kind==='ppuk'&&dest?.width&&dest?.height)return dest
 const rs=boxes.filter(r=>r?.width&&r?.height)
 if(!rs.length){
  if(plan.kind!=='miss'&&field?.width&&field?.height){
   const w=Math.min(64,field.width*.25,field.height*.52),h=w*1.5
   return {left:field.left+(field.width-w)/2,top:field.top+(field.height-h)/2,width:w,height:h}
  }
  return dest
 }
 const r=rs[0],last=plan.choice?rs.at(-1):r
 // Leave the struck card visibly exposed, and put a two-choice draw
 // between its candidates rather than implying that one has been chosen.
 const w=r.width,h=r.height,mid=(r.left+r.width/2+last.left+last.width/2)/2
 const rawX=plan.choice?mid-w*.5:r.left+w*.32,rawY=plan.choice?Math.min(r.top,last.top)-h*.22:r.top-h*.06
 const clamp=(value,min,max)=>Math.max(min,Math.min(value,Math.max(min,max)))
 return {left:field?.width?clamp(rawX,field.left,field.left+field.width-w):rawX,top:field?.height?clamp(rawY,field.top,field.top+field.height-h):rawY,width:w,height:h}
}
const impactReplacesEvent=(kind,key)=>kind===key&&['bomb','ppuk','jjok','ttadak','recover','self','last'].includes(kind)
if(typeof module!=='undefined')module.exports={createCardFlight,captureFieldLayout,fieldReflowPlan,drawImpactPlan,handImpactPlan,bombImpactPlan,drawContact,impactReplacesEvent}
