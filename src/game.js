async function game(){
 const $=id=>document.getElementById(id)
 mountGameBoard($('game-board'))
 const e=engine(),contract=matchContract(e)
 const {deal,act,ai,aiGo,aiGukjin,score,cards,defaults,options,special,specialForCard,remaining}=e
 let cardSkin='classic'
 try{if(localStorage.getItem('moonlit-card-skin-v13')==='anime')cardSkin='anime'}catch{}
 const legacyArt=await createCardArt()
 const classicArt=typeof HWATU_CLASSIC==='undefined'?[]:HWATU_CLASSIC
 const art=createSkinArt(legacyArt,classicArt,()=>cardSkin)
 const portrait=$('art'),neutralPortrait=portrait.src
 let personality='playful'
 try{personality=localStorage.getItem('moonlit-character-v12')||personality}catch{}
 const character=createCharacter(personality)
 personality=character.profile
 // Decode all expressions up front so switching the portrait does not flash.
 const portraitCache=new Map()
 for(const [key,mood] of Object.entries(characterMoods))if(mood.path){
  const img=new Image();img.src=mood.path;portraitCache.set(key,img)
 }
 let currentMood='neutral',portraitRevision=0
 function express(event){
  const {mood,line}=character.speak(event)
  $('voice').textContent=line
  if(mood===currentMood)return
  currentMood=mood
  const rev=++portraitRevision,source=portraitCache.get(mood)
  const apply=()=>{if(rev!==portraitRevision)return;portrait.src=source?.src||neutralPortrait;portrait.dataset.mood=mood}
  if(!source||source.complete&&source.naturalWidth)apply()
  else source.decode().then(apply,()=>{if(rev===portraitRevision){portrait.src=neutralPortrait;portrait.dataset.mood='neutral';currentMood='neutral'}})
 }

 let rules=options()
 try{
  const saved=localStorage.getItem('moonlit-rules-v10')
  const old=JSON.parse(localStorage.getItem('moonlit-rules-v9')||'{}')
  rules=options(saved?JSON.parse(saved):{...old,piBak:true,gwangBak:true,animalBak:true,goBak:true,jjok:true,ttadak:true,sweep:true})
  if(!saved)localStorage.setItem('moonlit-rules-v10',JSON.stringify(rules))
 }catch{}
 const describe=c=>c.m?c.m+'월 '+c.k:'조커 '+rules.jokerPip+'피'
 const points=a=>score(a,rules)
 let s,timer,labels=false,drawDelay=620,decisionBusy=false
 const decision=createDecisionEffect($('decision-effect'))
 let storage
 try{storage=window.localStorage}catch{}
 const ledger=createLedger(storage)
 const tally=()=>{const [w,l,d]=ledger.data.count;return w+'승 '+l+'패 '+d+'무'}
 const showPointReport=pointReport()
 function report(row){
  if(decisionBusy)return
  clearTimeout(timer)
  showPointReport({row,mine:ledger.data.mine,count:ledger.data.count,rows:ledger.data.rows,other:'유나',saved:ledger.saved,next:s.phase==='end'?start:null,nextLabel:ledger.over()?'100P로 다시 대결':'다음 판',reset:()=>{ledger.reset();render();report()}})
 }
 $('record').onclick=()=>report()
 const title=['나','유나']
 const board=createBoardUI({e,art,getSkin:()=>cardSkin,getRules:()=>rules})
 const {fitCards,card}=board
 const coreAct=(s,x)=>{const r=contract.resolve(s,contract.actor(s),contract.action(s,x));if(r.ok)act(s,r.x)}
 function render(){
  clearTimeout(timer)
  const {mine,pick,actions}=board.render({...contract.board(s,0),balance:[ledger.data.mine,200-ledger.data.mine]},{names:title,difficulty:rules.difficulty,locked:decisionBusy,onReport:()=>report()})
  const last=s.log.at(-1)||'',ruleEvent=s.events.at(-1)||''
  $('log').textContent=ruleEvent|| (last.includes('획득')?last.split(' · ').at(-1):'')
  $('buttons').replaceChildren()
  $('status').textContent=s.result||(s.phase==='total'?'총통 · 계속할까요?':s.phase==='gukjin'?'국진패 용도를 선택하세요':pick?'맞출 바닥패를 선택하세요':s.phase==='draw'?'패를 뒤집습니다':s.turn?'유나 차례':s.phase==='go'?'고를 부를까요?':'내 차례')+(s.phase!=='end'&&s.carry?' · 나가리 ×'+2**s.carry:'')+(s.phase!=='end'&&ruleEvent?' · '+ruleEvent.split(' · ')[0]:'')
  $('record').textContent=tally()+' · 포인트 내역 ›'
  if(decisionBusy){$('status').textContent='고 · 스톱 선언';fitCards();return}
  if(s.phase==='end'){
   $('buttons').innerHTML='<button id="again">한 판 더</button>';if(ledger.over())$('again').textContent='100P로 다시 대결';$('again').onclick=start;fitCards();return
  }
  if(s.phase==='total'&&s.totalOwner===0){
   $('buttons').innerHTML='<button id="total-stop">총통 승리</button><button id="total-continue">계속 ×4</button>'
   for(const k of ['total-stop','total-continue'])$(k).onclick=()=>move(k)
   fitCards();return
  }
  if(s.phase==='gukjin'&&!s.turn){
   $('buttons').innerHTML='<button id="gukjin-animal">열끗 유지</button><button id="gukjin-pip">쌍피 전환</button>'
   for(const k of ['gukjin-animal','gukjin-pip'])$(k).onclick=()=>move(k)
   fitCards();return
  }
  if(s.phase==='go'&&!s.turn){
   $('buttons').innerHTML='<button id="go">고</button><button id="stop">스톱</button>'
   for(let k of ['go','stop'])$(k).onclick=()=>move(k)
   fitCards();return
  }
  if(mine){
   for(const action of actions.filter(a=>a.type!=='bomb-draw')){
    const b=document.createElement('button');b.type='button';b.className='special-action'
    b.textContent=action.month+'월 '+(action.type==='shake'?'흔들기':'폭탄')
    b.setAttribute('aria-haspopup','dialog');b.onclick=()=>openSpecial(action);$('buttons').append(b)
   }
  }
  fitCards()
  if(s.phase==='draw'||s.phase==='total'||s.turn)timer=setTimeout(()=>{
   if($('box').open||$('settings').open||$('special-choice').open){render();return}
   if(s.phase==='total'){move('total-stop');return}
   if(s.phase==='gukjin'){
    move(aiGukjin(s));return
   }
   move(s.phase==='play'?ai(s):s.phase==='draw'?null:aiGo(s,ledger.data.mine))
  },s.phase==='draw'?drawDelay:1000)
 }
 const sounds=createGameSound(),{sound,specialSound,unlockAudio}=sounds
 const picker=createSpecialPicker({art,describe,getView:()=>contract.board(s,0),getToken:()=>s,onChoose:a=>{unlockAudio();const r=contract.resolve(s,0,a);if(r.ok)move(r.x)}})
 function openSpecial(action,selected){clearTimeout(timer);picker.open(action,selected)}
 function clearEffect(){
  const el=$('special-effect');el.hidden=true;el.replaceChildren();drawDelay=620
 }
 function showSpecialEffect(action,i,group){
  const el=$('special-effect'),bomb=action.type==='bomb'
  el.className='special-effect '+(bomb?'bomb-effect':'shake-effect')
  const titleEl=document.createElement('strong');titleEl.textContent=title[i]+' · '+action.month+'월 '+(bomb?'폭탄!':'흔들기!')+'  ×2'
  el.append(titleEl)
  if(!bomb){
   const reveal=document.createElement('div');reveal.className='reveal-cards'
   for(const c of group){const im=document.createElement('img');im.src=art(c);im.alt=describe(c);reveal.append(im)}
   el.append(reveal)
  }
  el.hidden=false;drawDelay=bomb?1000:1500
 }
 function positions(){
  const p=new Map()
  for(const el of document.querySelectorAll('.table .card[data-id]'))p.set(+el.dataset.id,el.getBoundingClientRect())
  return p
 }
 const flights=createCardFlight($('motion'))
 function fly(id,start,target,via){
  if(!start||!target)return
  const center=via?{...via,width:start.width*1.1,height:start.height*1.1}:null
  flights.fly({src:art(cards[id]),from:start,target,via:center,duration:via?470:365})
 }
 function reactAfter(actor,phase,action,events,gained){
  const key=characterReaction({actor,phase,nextPhase:s.phase,action,events,gained,
   ownScore:points(s.won[1]).total,otherScore:points(s.won[0]).total,target:rules.target,
   remaining:remaining(s,1)+remaining(s,0),winner:s.winner})
  express(key)
 }
 function move(x){
  if(s.phase==='end'||decisionBusy)return
  clearEffect()
  if(x?.type){
   if(!special(s).some(a=>a.type===x.type&&a.month===x.month))return
   const i=s.turn,phase=s.phase,old=positions(),group=s.hand[i].filter(c=>c.m===x.month)
   const previous=new Set(s.won[i].map(c=>c.id)),backs=$('backs').getBoundingClientRect()
   const field=$('field').getBoundingClientRect()
   const fallback={left:backs.width&&backs.height?backs.left+backs.width/2-22:field.left+field.width/2-22,top:backs.height?backs.top:field.top,width:44,height:66}
   coreAct(s,x)
   if(s.phase===phase)return
   const entry=settle()
   reactAfter(i,phase,x,s.events,s.won[i].filter(c=>!previous.has(c.id)).length)
   if(x.type==='bomb'||x.type==='shake')showSpecialEffect(x,i,group)
   render()
   if(entry)report(entry)
   if(x.type==='bomb'){
    const gained=s.won[i].filter(c=>!previous.has(c.id))
    const via={left:field.left+field.width/2-28,top:field.top+field.height/2-42}
    for(const c of gained)fly(c.id,old.get(c.id)||(group.includes(c)?fallback:null),document.querySelector('.table .card[data-id="'+c.id+'"]'),via)
    specialSound(true)
   }else if(x.type==='shake'){
    const c=s.played?.c
    if(c)fly(c.id,old.get(c.id)||fallback,document.querySelector('.table .card[data-id="'+c.id+'"]'))
    specialSound(false)
   }else sound()
   return
  }
  const i=s.turn,phase=s.phase,old=positions(),previous=new Set(s.won[i].map(c=>c.id)),oldEvents=s.events.slice(),handPlayed=s.played
  const deck=$('deck').getBoundingClientRect(),backs=$('backs').getBoundingClientRect()
  const field=$('field').getBoundingClientRect()
  const played=phase==='play'?x:phase==='draw'?s.d.at(-1):phase==='pick'?s.pending.c:null
  if(phase==='play'&&!x)return
  coreAct(s,x)
  const entry=settle()
  const gained=s.won[i].filter(c=>!previous.has(c.id))
  const events=phase==='play'?s.events:s.events.slice(oldEvents.length)
  const earlier=handPlayed?.count?[handPlayed.c,...handPlayed.take].filter(c=>s.won[i].includes(c)).length:0
  const turnGain=gained.length+((phase==='draw'||phase==='pick')?earlier:0)
  // Ordinary hand-to-draw transitions are brief; speak after the completed turn.
  // Special actions, joker, go/stop, and end states react immediately.
  if(s.phase==='end'||events.length||s.phase!=='draw'){
   if(!(phase==='draw'&&!events.length&&!turnGain&&oldEvents.some(t=>/폭탄|흔들기/.test(t))&&s.phase==='play'))reactAfter(i,phase,x,events,turnGain)
  }
  if(phase==='go'&&(x==='go'||x==='stop')){
   const current=s
   decisionBusy=true;render()
   decision.show(decisionNotice(x,i,0,title,s.go,points(s.won[i]).total)).then(()=>{
    if(s!==current||!decisionBusy)return
    decisionBusy=false;render();if(entry)report(entry)
   })
   return
  }
  render()
  if(entry)report(entry)
  if(played){
   sound(!!gained.length)
   const to=document.querySelector('.table .card[data-id="'+played.id+'"]')
   const from=old.get(played.id)||(phase==='draw'?deck:i?{left:backs.left+backs.width/2-22,top:backs.top,width:44,height:66}:null)
   const via=gained.length&&phase!=='pick'?{left:field.left+field.width/2-28,top:field.top+field.height/2-42}:null
   fly(played.id,from,to,via)
   for(const c of gained)if(c.id!==played.id)fly(c.id,old.get(c.id),document.querySelector('.table .card[data-id="'+c.id+'"]'))
  }
 }
 function settle(){
  ledger.sync(s)
  if(ledger.over()&&s.bonuses?.length){s.phase='end';s.winner=ledger.data.mine?0:1;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  return s.phase==='end'?ledger.record(s):undefined
 }
 function start(){
  decisionBusy=false;decision.cancel();ledger.restart()
  clearTimeout(timer);flights.cancel();clearEffect();picker.cancel()
  let starter=rules.leadMode===2?Math.floor(Math.random()*2):rules.leadMode===1?(ledger.data.starter===null?Math.floor(Math.random()*2):1-ledger.data.starter):(ledger.data.leader??Math.floor(Math.random()*2))
  s=deal(rules,starter,ledger.data.carry);
  const row=settle()
  if(s.phase==='end')express(s.winner===1?'win':s.winner===0?'lose':'draw')
  else if(s.phase==='total')express(s.totalOwner===1?'ownTotal':'otherTotal')
  else express('start')
  render();if(row)report(row)
 }
 for(let id of ['field','hand'])$(id).onclick=e=>{
  if(id==='hand'&&e.target.closest('[data-bomb-draw]')){unlockAudio();move({type:'bomb-draw'});return}
  let el=e.target.closest('button[data-id]')
  if(el){
   unlockAudio()
   const c=[...s.hand[0],...s.field].find(x=>x.id===Number(el.dataset.id))
   const offer=id==='hand'&&s.turn===0?specialForCard(s,c):null
   if(offer)openSpecial(offer,c);else move(c)
  }
 }
 $('guide').onclick=()=>{
  labels=!labels;document.body.classList.toggle('show-labels',labels)
  $('guide').setAttribute('aria-pressed',String(labels))
 }
 $('sound').onclick=()=>sounds.toggle($('sound'))
 $('new').onclick=()=>{unlockAudio();start()}
 const settings=$('settings'),form=$('rule-form');mountRuleSettings($('shared-rule-fields'))
 function fillSettings(values){fillRuleSettings(form,values)}
 $('settings-open').onclick=()=>{if(decisionBusy)return;fillSettings(rules);$('personality').value=personality;$('card-skin').value=cardSkin;clearTimeout(timer);settings.showModal()}
 $('settings-close').onclick=()=>settings.close()
 $('gallery-open').onclick=()=>{
  settings.close()
  showCardGallery({cards,card,cardSkin})
 }
 $('box').addEventListener('close',()=>{$('history').classList.remove('gallery','statement');render()})
 $('reset-rules').onclick=()=>fillSettings(defaults)
 $('preset-standard').onclick=()=>fillSettings({...defaults,difficulty:Number(form.elements.difficulty.value),jokerCount:2,firstPpuk:false,firstTtadak:false,threePpuk:false,totalMode:1})
 $('preset-extended').onclick=()=>fillSettings({...defaults,difficulty:Number(form.elements.difficulty.value),jokerCount:2,jokerSteal:true})
 form.onsubmit=e=>{
  e.preventDefault()
  rules=options(readRuleSettings(form,defaults))
  cardSkin=$('card-skin').value==='anime'?'anime':'classic'
  if($('personality').value!==personality){character.setProfile($('personality').value);personality=character.profile}
  try{localStorage.setItem('moonlit-rules-v10',JSON.stringify(rules));localStorage.setItem('moonlit-character-v12',personality);localStorage.setItem('moonlit-card-skin-v13',cardSkin)}catch{}
  settings.close();start()
 }
 settings.addEventListener('close',()=>render())
 $('rules-open').onclick=()=>{if(decisionBusy)return;
  $('history').innerHTML='<h3>규칙과 조작법</h3>'+[...$('rules').querySelectorAll('p')].map(p=>p.outerHTML).join('')
  $('box').showModal()
 }
 const observer=new ResizeObserver(fitCards)
 observer.observe($('hand'));observer.observe($('field'))
 window.addEventListener('resize',fitCards)
 
 for(const [id,i] of [['ai-piles',1],['me-piles',0]])$(id).onclick=()=>{
  if(decisionBusy)return
  $('history').innerHTML='<h3>'+title[i]+'의 먹은 패</h3><div class="row">'+(s.won[i].map(c=>card(c)).join('')||'아직 없어요')+'</div>'
  $('box').showModal()
 }
 for(const id of ['ai-piles','me-piles'])$(id).onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(id).click()}}
 if(ledger.over()){
  s=deal(rules);s.phase='end';s.winner=ledger.data.mine?0:1;s.result='대결 종료'
  s.hand=[[],[]];s.field=[];s.d=[];express(s.winner===1?'win':'lose');render();report()
 }else start()
}
game()
