// Opening deal presentation. It only consumes visible DOM card targets.
// Opponent hands are always represented by back-only cards.
function dealSequence(hands,field,extra=[]){
 const ordered=[],length=Math.max(0,...hands.map(h=>h.length)),split=length===10?5:4,fieldSplit=Math.ceil(field.length/2)
 for(const [from,to,ff,ft] of [[0,split,0,fieldSplit],[split,length,fieldSplit,field.length]]){
  for(let i=from;i<to;i++)for(const h of hands)if(h[i])ordered.push(h[i])
  ordered.push(...field.slice(ff,ft))
 }
 return ordered.concat(extra)
}
function isNewDeal(previous,next){
 if(!next)return false
 if(!previous)return next.rev===0||next.entry===true
 if(next.rev!==previous.rev+1)return false
 return previous.round!==next.round||previous.phase==='end'&&previous.ready?.some(Boolean)&&!next.ready?.some(Boolean)
}
function createDealMotion(layer,{flight=createCardFlight(layer),reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches}={}){
 let generation=0,pending=new Set()
 function cancel(){generation++;flight.cancel();for(const el of pending)el.classList.remove('deal-pending');pending.clear()}
 async function play({source,hands,field,extra=[]}){
  cancel();const token=generation
  if(reduced()||!source||!layer.animate)return
  const from=source.getBoundingClientRect();if(!from.width||!from.height)return
  const cards=dealSequence(hands,field,extra).filter(t=>t?.element)
  for(const t of cards){pending.add(t.element);t.element.classList.add('deal-pending')}
  const step=cards.length>30?34:42
  try{
   await Promise.allSettled(cards.map((t,i)=>{
    const delay=i*step,src=t.faceUp?t.element.querySelector('img')?.src:null
    // Capture artwork and its exact face style from this round's rendered
    // target, not a cached card or the preference after an animation starts.
    const skin=src?(t.element.classList.contains?.('classic-card')?'classic':'anime'):null
    return flight.fly({src,skin,from,target:t.element,delay,duration:delay+310,flip:!!src,backOnly:!src}).finally(()=>{
     if(token===generation){t.element.classList.remove('deal-pending');pending.delete(t.element)}
    })
   }))
  }finally{if(token===generation){for(const el of pending)el.classList.remove('deal-pending');pending.clear()}}
 }
 async function board(root,seat,starter,count){
  root.classList.add('dealing-board')
  try{
  const get=id=>root.querySelector('#'+id),items=(node,selector,faceUp)=>Array.from(node?.querySelectorAll(selector)||[],element=>({element,faceUp}))
  const others=Array.from({length:count-1},(_,k)=>(seat+1+k)%count)
  const groups=Array.from({length:count},(_,i)=>i===seat?items(get('hand'),'.card',true):items(get(others.indexOf(i)===0?'backs':'backs2'),'i',false))
  const first=Number.isInteger(starter)&&starter>=0&&starter<count?starter:0
  const hands=Array.from({length:count},(_,i)=>groups[(first+i)%count])
  await play({source:get('deck'),hands,field:items(get('field'),'.card',true),extra:['me-piles','ai-piles','ai2-piles'].flatMap(id=>items(get(id),'.card',true))})
  }finally{root.classList.remove('dealing-board')}
 }
 return {play,board,cancel}
}
if(typeof module!=='undefined')module.exports={dealSequence,isNewDeal,createDealMotion}

