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
// The same dialog is used by single and online play. Only public slot ownership is rendered.
function createLeadPicker({onPick,onExit}={}){
 let box=null,grid=null,summary=null,rule=null,countdown=null,note=null,key='',state=null
 function open(){
  box=document.createElement('dialog');box.className='lead-draw lead-picker';box.setAttribute('aria-labelledby','lead-picker-title')
  const h=document.createElement('h2');h.id='lead-picker-title';h.textContent='선 정하기 · 낮장밤일'
  rule=document.createElement('p');rule.className='lead-draw-rule'
  note=document.createElement('p');note.className='lead-picker-note';note.setAttribute('role','status')
  countdown=document.createElement('p');countdown.className='lead-picker-time'
  grid=document.createElement('div');grid.className='lead-picker-grid';grid.setAttribute('aria-label','뒷면 화투패')
  summary=document.createElement('div');summary.className='lead-picker-players'
  box.append(h,rule,note,countdown,grid,summary)
  if(onExit){const exit=document.createElement('button');exit.type='button';exit.className='lead-picker-exit';exit.textContent='대전 나가기';exit.onclick=onExit;box.append(exit)}
  box.addEventListener('cancel',e=>e.preventDefault());document.body.append(box);box.showModal()
 }
 function tick(now=Date.now()){
  if(countdown&&state){countdown.hidden=state.deadline==null;countdown.textContent=state.deadline==null?'':'남은 시간 '+Math.max(0,Math.ceil((state.deadline-now)/1000))+'초'}
 }
 function render(v,{names,self=0,locked=false,deadline=null}={}){
  if(!box)open()
  state={deadline};tick()
  const signature=JSON.stringify([v,names,self,locked])
  if(signature===key)return
  key=signature
  rule.textContent=v.day?'☀ 낮 (06~18시) · 높은 월이 선':'☾ 밤 (18~06시) · 낮은 월이 선'
  const chosen=v.claims[self]!==null,complete=v.claims.every(x=>x!==null)
  const label=i=>i===self?'나':names[i]||'플레이어 '+(i+1)
  note.textContent=(v.attempt>1?'동점 · 다시 뽑기! ':'')+(complete?'모두 선택했습니다.':chosen?'내 패 선택 완료 · 다른 참가자를 기다리는 중':locked?'선택 처리 중…':'뒷면 화투패 한 장을 골라 주세요.')
  const focus=grid.contains(document.activeElement)?document.activeElement.dataset.slot:null
  const buttons=[]
  for(let slot=0;slot<v.count;slot++){
   const owner=v.claims.indexOf(slot),b=document.createElement('button'),back=document.createElement('span'),caption=document.createElement('span')
   b.type='button';b.className='lead-pick-card'+(owner===self?' own':owner>=0?' taken':'');b.dataset.slot=String(slot);b.disabled=locked||chosen||owner>=0
   b.setAttribute('aria-label',(slot+1)+'번째 화투패'+(owner>=0?' · '+label(owner)+' 선택 완료':''))
   back.className='lead-pick-back';back.setAttribute('aria-hidden','true')
   caption.className='lead-pick-label';caption.textContent=owner>=0?label(owner):slot+1
   b.append(back,caption);b.onclick=()=>onPick(slot,v.drawId);buttons.push(b)
  }
  grid.replaceChildren(...buttons)
  if(focus!==null&&!buttons[Number(focus)]?.disabled)buttons[Number(focus)]?.focus({preventScroll:true})
  summary.replaceChildren(...v.claims.map((slot,i)=>{const e=document.createElement('span');e.className=slot===null?'':'selected';e.textContent=label(i)+' · '+(slot===null?'선택 중':'선택 완료');return e}))
 }
 function close(){if(!box)return;if(box.open)box.close();box.remove();box=null;key='';state=null}
 return {render,close,tick}
}
async function chooseSingleLead({cards,names,art,self=0,hold=2600,random=Math.random,date=new Date(),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
 let selection=createLeadSelection(cards,names.length,{random,date}),picker
 // The human always makes the first choice; AI choices begin only afterwards.
 try{
  for(;;){
   await new Promise(resolve=>{
    picker?.close();picker=createLeadPicker({onPick:(slot,drawId)=>{
     if(drawId!==selection.drawId||!claimLeadSlot(selection,self,slot))return
     picker.render(publicLeadSelection(selection),{names,self,locked:true});resolve()
    }})
    picker.render(publicLeadSelection(selection),{names,self})
   })
   for(let id=0;id<names.length;id++)if(id!==self){
    await pause(420);claimLeadSlot(selection,id,randomLeadSlot(selection,random));picker.render(publicLeadSelection(selection),{names,self,locked:true})
   }
   const result=resolveLeadSelection(selection,cards)
   await pause(350)
   if(result.starter!==null){picker.close();await showLeadDraw({result,names,cards,art,self,hold});return result}
   selection=createLeadSelection(cards,names.length,{random,day:selection.day,drawId:selection.drawId+1,attempt:selection.attempt+1})
  }
 }finally{picker?.close()}
}
if(typeof module!=='undefined')module.exports={showLeadDraw,createLeadPicker,chooseSingleLead}
