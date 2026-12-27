// Shared card movement; each controller decides when to animate.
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
 function cancel(){generation++;for(const a of animations)a.cancel();animations.clear();layer.replaceChildren();document.querySelectorAll('.motion-target').forEach(el=>el.classList.remove('motion-target'))}
 function nodeAt(src,at,{flip=false,backOnly=false}={}){
  const node=document.createElement('div');node.className='card-flight'
  Object.assign(node.style,{left:at.left+'px',top:at.top+'px',width:at.width+'px',height:at.height+'px'})
  const face=document.createElement('img');face.alt='';if(!backOnly){face.src=src;node.append(face)}
  const back=document.createElement('span');back.className='card-flight-back';if(flip||backOnly)node.append(back)
  layer.append(node);return {node,face,back}
 }
 function fly({src,from,target,to:dest,via,duration=410,delay=0,flip=false,backOnly=false,landing=false}){
  const token=generation,to=rect(target)||dest
  if(reduced()||!valid(from)||!valid(to)||!layer.animate)return Promise.resolve()
  const {node,face,back}=nodeAt(src,from,{flip,backOnly});target?.classList.add('motion-target')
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
 // A draw has three real stages: approach/flip, contact, then collection.
 // The old public field cards are held as visual copies until contact, even
 // though the post-action board has already been painted (and remains locked).
 async function draw({src,from,target,to:dest,contact,kind='miss',companions=[],onImpact=()=>{}}){
  const token=generation,to=rect(target)||dest,hit=kind!=='miss'
  const touch=valid(contact)?contact:to
  if(reduced()||!valid(from)||!valid(to)||!valid(touch)||!layer.animate){onImpact(kind);return}
  const related=companions.filter(c=>valid(c.from)&&valid(rect(c.target)||c.to))
  const targets=new Set([target,...related.map(c=>c.target)].filter(Boolean)),ghosts=new Map()
  let landing=null
  for(const el of targets)el.classList.add('motion-target')
  try{
   for(const c of related)if(c.hold)ghosts.set(c,nodeAt(c.src,c.from).node)
   await fly({src,from,to:touch,flip:true,landing:true,duration:hit?305:270})
   if(token!==generation)return
   // This promise resolves on the actual landing frame, so sound doesn't lead the card.
   landing=nodeAt(src,touch).node
   landing.style.transformOrigin='center'
   onImpact(kind)
   const pulseMs=hit?100:55,heavy=['ppuk','ttadak','recover','self','last'].includes(kind)
   const bounce=animate(landing,[{transform:'scale(1)'},{transform:`translateY(2px) scale(${hit?1.08:1.025},${hit?.91:.97})`,offset:.23},{transform:'translateY(-2px) scale(.98,1.035)',offset:.57},{transform:'scale(1)'}],{duration:pulseMs,fill:'both'})
   const shakes=[...ghosts.values()].map(g=>animate(g,[{transform:'translateX(0)'},{transform:`translateX(${heavy?-3:-2}px) rotate(-2deg)`,offset:.26},{transform:'translateX(2px) rotate(1deg)',offset:.58},{transform:'translateX(0)'}],{duration:pulseMs,fill:'both'}))
   if(hit){
    const burst=document.createElement('span');burst.className='card-impact-ring'+(kind==='ppuk'?' dud':'')
    const radius=Math.max(24,Math.min(82,touch.width*1.15))
    Object.assign(burst.style,{left:touch.left+touch.width/2-radius/2+'px',top:touch.top+touch.height*.72-radius/2+'px',width:radius+'px',height:radius+'px'})
    layer.append(burst)
    animate(burst,[{transform:'scale(.48)',opacity:.88},{opacity:.58,offset:.24},{transform:'scale(1.65)',opacity:0}],{duration:185,easing:'cubic-bezier(.1,.8,.3,1)',fill:'both'}).finally(()=>burst.remove())
   }
   await Promise.allSettled([bounce,...shakes])
   if(token!==generation)return
   landing.remove();for(const g of ghosts.values())g.remove()
   const same=(a,b)=>Math.abs(a.left-b.left)+Math.abs(a.top-b.top)+Math.abs(a.width-b.width)+Math.abs(a.height-b.height)<2
   // Collect only after the impact. If the drawn card stays on the field,
   // its real DOM target becomes visible instead of an unnecessary extra flight.
   const transfers=[]
   if(!same(touch,to))transfers.push(fly({src,from:touch,target,to,duration:170}))
   else target?.classList.remove('motion-target')
   for(const c of related){
    const end=rect(c.target)||c.to
    if(!same(c.from,end))transfers.push(fly({src:c.src,from:c.from,target:c.target,to:c.to,flip:!!c.flip,duration:170}))
    else c.target?.classList.remove('motion-target')
   }
   await Promise.allSettled(transfers)
  }finally{
   landing?.remove();for(const ghost of ghosts.values())ghost.remove()
   if(token===generation)for(const el of targets)el.classList.remove('motion-target')
  }
 }
 return {fly,draw,cancel}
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
function drawContact(plan,boxes,dest,field){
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
const impactReplacesEvent=(kind,key)=>kind===key&&['ppuk','jjok','ttadak','recover','self','last'].includes(kind)
if(typeof module!=='undefined')module.exports={createCardFlight,drawImpactPlan,drawContact,impactReplacesEvent}
