// Shared card movement; each controller decides when to animate.
function createCardFlight(layer){
 let animations=new Set(),generation=0
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
 const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width&&r.height?r:null}
 function cancel(){generation++;for(const a of animations)a.cancel();animations.clear();layer.replaceChildren();document.querySelectorAll('.motion-target').forEach(el=>el.classList.remove('motion-target'))}
 function fly({src,from,target,to:dest,via,duration=410,delay=0,flip=false,backOnly=false}){
  const token=generation,to=target?rect(target):dest
  if(reduced()||!from?.width||!from?.height||!to?.width||!to?.height||!layer.animate)return Promise.resolve()
  const node=document.createElement('div');node.className='card-flight'
  Object.assign(node.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'})
  const face=document.createElement('img');face.alt='';if(!backOnly){face.src=src;node.append(face)}
  const back=document.createElement('span');back.className='card-flight-back';if(flip||backOnly)node.append(back)
  layer.append(node);target?.classList.add('motion-target')
  const transform=(x,y,sx,sy)=>`translate3d(${x-from.left}px,${y-from.top}px,0) scale(${sx},${sy})`
  const frames=[{transform:'translate3d(0,0,0) scale(1)',offset:0}]
  if(via)frames.push({transform:transform(via.left,via.top,Math.max(1,Math.min(1.6,via.width/from.width)),via.height/from.height),offset:.47})
  frames.push({transform:transform(to.left,to.top,to.width/from.width,to.height/from.height),offset:1})
  const opts={duration:Math.max(1,duration-delay),easing:'cubic-bezier(.2,.7,.25,1)',delay,fill:'both'}
  const a=node.animate(frames,opts);animations.add(a)
  if(flip&&!backOnly){
   const b=back.animate([{opacity:1},{opacity:1,offset:.25},{opacity:0,offset:.48},{opacity:0}],{...opts,easing:'linear'})
   const c=face.animate([{transform:'scaleX(.15)',opacity:0},{transform:'scaleX(.15)',opacity:0,offset:.27},{transform:'scaleX(1)',opacity:1,offset:.5},{transform:'scaleX(1)',opacity:1}],{...opts,easing:'linear'})
   for(const f of [b,c]){animations.add(f);f.finished.catch(()=>{}).finally(()=>animations.delete(f))}
  }
  return a.finished.catch(()=>{}).finally(()=>{animations.delete(a);node.remove();if(token===generation)target?.classList.remove('motion-target')})
 }
 return {fly,cancel}
}
