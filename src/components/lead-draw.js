// 낮장밤일 reveal: shows each player's drawn card, then resolves on a timer or a click.
function showLeadDraw({result,names,cards,art,self=0,hold=2600}){
 return new Promise(resolve=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const box=document.createElement('dialog');box.className='lead-draw';box.setAttribute('aria-labelledby','lead-draw-title')
  const h=document.createElement('h2');h.id='lead-draw-title';h.textContent='선 정하기 · 낮장밤일'
  const rule=document.createElement('p');rule.className='lead-draw-rule';rule.textContent=result.day?'☀ 낮 (06~18시) · 높은 월이 선':'☾ 밤 (18~06시) · 낮은 월이 선'
  const row=document.createElement('div');row.className='lead-draw-row'
  result.picks.forEach((id,i)=>{
   const c=cards[id],seat=document.createElement('figure');seat.className='lead-draw-seat'+(i===result.starter?' lead':'');seat.style.setProperty('--i',i)
   const img=document.createElement('img');img.src=art(c);img.alt=c.m+'월 '+c.k
   const cap=document.createElement('figcaption'),name=document.createElement('strong'),kind=document.createElement('small')
   name.textContent=(names[i]||'플레이어 '+(i+1))+(i===self&&names[i]!=='나'?' (나)':'');kind.textContent=c.m+'월 '+c.k
   cap.append(name,kind);seat.append(img,cap);row.append(seat)
  })
  const note=document.createElement('p');note.className='lead-draw-result';note.setAttribute('role','status')
  note.textContent='선 · '+(names[result.starter]||'플레이어 '+(result.starter+1))
  const ok=document.createElement('button');ok.type='button';ok.textContent='시작'
  box.append(h,rule,row,note,ok);document.body.append(box)
  let done=false,timer
  const finish=()=>{if(done)return;done=true;clearTimeout(timer);if(box.open)box.close();box.remove();resolve()}
  ok.onclick=finish;box.addEventListener('cancel',e=>{e.preventDefault();finish()})
  box.showModal();ok.focus({preventScroll:true})
  timer=setTimeout(finish,reduced?Math.min(hold,1800):hold+result.picks.length*180)
 })
}
if(typeof module!=='undefined')module.exports={showLeadDraw}
