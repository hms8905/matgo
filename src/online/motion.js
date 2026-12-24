// Client-side visual playback of public, revisioned host motion frames.
export function onlineMotion({art,cards,element}){
 const layer=element('online-motion'),fx=element('online-effect')
 let generation=0,animations=new Set()
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
 const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width&&r.height?{left:r.left,top:r.top,width:r.width,height:r.height}:null}
 const collect=()=>{
  const positions=new Map()
  for(const node of document.querySelectorAll('#match [data-motion-id]')){const r=rect(node);if(r)positions.set(Number(node.dataset.motionId),r)}
  return positions
 }
 const area=id=>rect(element(id))
 const handSize=()=>rect(document.querySelector('#hand .oc'))||{width:Math.min(60,Math.max(30,innerWidth*.078)),height:Math.min(90,Math.max(45,innerWidth*.117))}
 function center(r,size){return r?{left:r.left+r.width/2-size.width/2,top:r.top+r.height/2-size.height/2,...size}:null}
 function anchor(zone,seat,size){
  if(zone==='field')return center(area('field'),size)
  if(zone==='deck')return center(rect(document.querySelector('.draw-back')),size)
  if(zone==='hand'+seat)return center(area('hand'),size)
  if(zone.startsWith('hand'))return center(area('opp-backs'),size)
  if(zone==='pile'+seat)return center(area('my-won'),size)
  if(zone.startsWith('pile'))return center(area('opp-won'),size)
  return null
 }
 function cancel(){
  generation++;for(const a of animations)a.cancel();animations.clear();layer.replaceChildren();fx.hidden=true;fx.replaceChildren()
  document.querySelectorAll('#match .motion-target').forEach(el=>el.classList.remove('motion-target'))
 }
 function duration(f){return f.kind==='shake'?640:f.kind==='bomb'?590:f.kind==='draw'?490:f.moves.length?410:0}
 function special(f,seat){
  const words=(f.events||[]).join(' ')
  let title=f.kind==='shake'?'흔들기 ×2':f.kind==='bomb'?'폭탄 ×2':/자뻑/.test(words)?'자뻑 회수':/뻑 회수/.test(words)?'뻑 회수':/뻑 ·/.test(words)?'뻑!':/따닥/.test(words)?'따닥!':/쪽/.test(words)?'쪽!':/쓸/.test(words)?'쓸!':null
  if(!title)return false
  fx.replaceChildren();const strong=document.createElement('strong');strong.textContent=(f.seat===seat?'나':'상대')+' · '+title;fx.append(strong)
  if(f.kind==='shake'&&f.reveal?.length){const row=document.createElement('div');row.className='online-reveal';for(const c of f.reveal){if(!cards[c.id])continue;const img=document.createElement('img');img.src=art(cards[c.id]);img.alt='';row.append(img)}fx.append(row)}
  fx.hidden=false;fx.dataset.kind=f.kind
  return true
 }
 function flight(move,old,target,fromFallback,toFallback,via,d,token){
  const from=old||fromFallback,to=target?rect(target):toFallback
  if(!from||!to||!cards[move.id]||!layer.animate)return Promise.resolve()
  // Hidden opponent hand and the draw deck start as a card back.
  const flip=move.from==='deck'||!old&&move.from.startsWith('hand')
  const node=document.createElement('div');node.className='online-flying'
  Object.assign(node.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'})
  const face=document.createElement('img');face.src=art(cards[move.id]);face.alt='';node.append(face)
  const back=document.createElement('span');back.className='online-flight-back';if(flip)node.append(back)
  layer.append(node);target?.classList.add('motion-target')
  const transform=(x,y,sx,sy)=>`translate3d(${x-from.left}px,${y-from.top}px,0) scale(${sx},${sy})`
  const frames=[{transform:'translate3d(0,0,0) scale(1)',offset:0}]
  if(via){const sx=Math.max(1,Math.min(1.6,via.width/from.width)),sy=via.height/from.height;frames.push({transform:transform(via.left,via.top,sx,sy),offset:.47})}
  frames.push({transform:transform(to.left,to.top,to.width/from.width,to.height/from.height),offset:1})
  const delay=move.from==='field'&&move.to.startsWith('pile')?Math.min(150,d*.26):0
  const options={duration:d-delay,easing:'cubic-bezier(.2,.7,.25,1)',delay,fill:'both'}
  const a=node.animate(frames,options);animations.add(a)
  if(flip){
   const b=back.animate([{opacity:1},{opacity:1,offset:.25},{opacity:0,offset:.48},{opacity:0}],{...options,easing:'linear'})
   const c=face.animate([{transform:'scaleX(.15)',opacity:0},{transform:'scaleX(.15)',opacity:0,offset:.27},{transform:'scaleX(1)',opacity:1,offset:.5},{transform:'scaleX(1)',opacity:1}],{...options,easing:'linear'})
   animations.add(b);animations.add(c);b.finished.catch(()=>{}).finally(()=>animations.delete(b));c.finished.catch(()=>{}).finally(()=>animations.delete(c))
  }
  return a.finished.catch(()=>{}).finally(()=>{animations.delete(a);node.remove();if(token===generation)target?.classList.remove('motion-target')})
 }
 async function run(previous,next,render){
  const token=generation,frames=next.motion?.rev===next.rev?next.motion.frames:[]
  if(reduced()||!previous||previous.round!==next.round||next.rev!==previous.rev+1||!frames?.length){render(next,false);return}
  for(const f of frames){
   if(token!==generation)return
   const before=collect(),size=handSize()
   const fallback=new Map(['deck','field','hand0','hand1','pile0','pile1'].map(z=>[z,anchor(z,next.seat,size)]))
   render({...next,...f.board,phase:'motion',actions:[],pending:f.board.pending},true)
   const shown=special(f,next.seat),d=duration(f),via=anchor('field',next.seat,size)
   if(!d&&!shown)continue
   const flights=f.moves.map(x=>{
    const target=document.querySelector('#match [data-motion-id="'+Number(x.id)+'"]')
    const centerVia=x.to.startsWith('pile')&&(x.from==='deck'||x.from.startsWith('hand'))?via:null
    return flight(x,before.get(x.id),target,fallback.get(x.from),anchor(x.to,next.seat,size),centerVia,d||380,token)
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
