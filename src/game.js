async function game(){
 const $=id=>document.getElementById(id)
 const mode=new URLSearchParams(location.search).get('mode'),tournamentMode=mode==='tournament',four=mode==='four',three=four||mode==='gostop',playerCount=three?3:2
 document.body.classList.toggle('tournament-mode',tournamentMode);
 document.body.classList.toggle('gostop-mode',three);document.body.classList.toggle('four-mode',four)
 const singleMode=tournamentMode?'tournament':four?'four':three?'gostop':'matgo'
 if(three){$('game-title').textContent=four?'달빛고스톱 4인':'달빛고스톱';document.title=four?'달빛고스톱 V46 · 4인':'달빛고스톱 V46'}
 $('online-link').href='online.html?v=46'+(four?'&mode=four':three?'&mode=gostop':'')
 if(tournamentMode){$('game-title').textContent='달빛 토너먼트';document.title='달빛 토너먼트 V46';$('tournament-open').hidden=false;$('tournament-progress').hidden=false;document.querySelector('#rules p').textContent='8인 토너먼트 · 대결마다 각 100P 시작. 2승을 먼저 얻거나 상대가 0P가 되면 다음 라운드에 진출합니다. 나가리는 재경기하며 완료한 판까지 저장합니다. 진행 중인 판은 새로고침 시 다시 시작합니다.'}

 mountGameBoard($('game-board'),playerCount);if(four)document.querySelector('.opponent-row').prepend($('four-summary'))
 const e=engine(playerCount),contract=matchContract(e)
 const {deal,act,ai,aiGo,aiGukjin,score,cards,defaults,options,special,specialForCard,remaining}=e
 const legacyArt=await createCardArt()
 const classicArt=typeof HWATU_CLASSIC==='undefined'?[]:HWATU_CLASSIC,classicAvailable=hasClassicCardSet(classicArt)
 let cardSkin=readCardSkin('classic',classicAvailable),pendingCardSkin=null
 const art=createSkinArt(legacyArt,classicArt,()=>cardSkin)
 updateCardSkinSelect($('card-skin'),cardSkin,classicAvailable)
 window.addEventListener('storage',event=>{if(event.key===cardSkinKey&&(event.newValue==='classic'||event.newValue==='anime'))pendingCardSkin=normalizeCardSkin(event.newValue,classicAvailable)})
 const portrait=$('art')
 let characterId='yuna'
 if(!three)try{characterId=normalizeCharacter(localStorage.getItem('moonlit-opponent-v17'))}catch{}
 const profileKey=id=>id==='yuna'?'moonlit-character-v12':'moonlit-personality-'+id+'-v17'
 function savedPersonality(id){let p;try{p=localStorage.getItem(profileKey(id))}catch{}return characterProfile(id,p)}
 let personality=savedPersonality(characterId),character=createCharacter(personality,Math.random,characterId)
 let portraitCache=new Map(),currentMood='',portraitRevision=0,neutralPortrait=''
 const title=three?['나','유나','카이']:['나',characterCatalog[characterId].short],allNames=three?['나',...characterOrder.map(id=>characterCatalog[id].short)]:title,allIds=['',...characterOrder];let seats=[0,1,2],roundInfo=null,starting=false;const spectator=()=>four&&!seats.includes(0)
 const aiIds=['','yuna','kai'],aiCharacters=three?allIds.map(id=>id?createCharacter(savedPersonality(id),Math.random,id):null):[];const table4=four?fourTable(e):null
 // Seating ring (clockwise from me) for 3/4-player modes; ledger keeps identity indexes.
 // 3-player single seats me plus two of the three AIs; the ring also says who sits in.
 const seatKey=four?'moonlit-four-seats-v22':'moonlit-gostop-seats-v24',seatCount=four?4:playerCount,seatPool=allIds.map((_,i)=>i)
 let ring=seatPool.slice(0,seatCount);if(three)try{ring=normalizeSeatOrder(JSON.parse(localStorage.getItem(seatKey)??(four?null:localStorage.getItem('moonlit-gostop-seats-v22'))??'null'),seatCount,seatPool)}catch{}
 function applySeats(next){seats=next.slice();title.splice(0,seats.length,...seats.map(i=>allNames[i]));aiIds.splice(0,seats.length,...seats.map(i=>allIds[i]))}
 if(three)applySeats(four?ring.slice(0,3):ring)
 const caches=new Map();let shownSeat=1
 function loadCharacter(){
  const c=characterCatalog[characterId];if(!three)title[1]=c.short
  portraitRevision++;currentMood='';portraitCache=caches.get(characterId)||new Map();neutralPortrait=c.art.neutral
  portrait.src=neutralPortrait;portrait.alt=c.name;portrait.dataset.mood='neutral'
  $('character-name').textContent=c.name;$('character-name').title=c.strategyLabel+' · '+c.strategyNote;$('game-subtitle').textContent=three?ring.slice(1).map(i=>allNames[i]).join(' · ')+'와 '+(four?'4인':'3인')+' 고스톱':c.short+' · '+c.strategyLabel
  $('art').closest('aside').dataset.character=characterId
  if(!caches.has(characterId)){for(const [key,path] of Object.entries(c.art)){const img=new Image();img.src=path;portraitCache.set(key,img)}caches.set(characterId,portraitCache)}
 }
 loadCharacter()
 function express(event,seat=shownSeat){
  if(three){if(!aiIds[seat])seat=aiIds.findIndex(id=>id);shownSeat=seat;const id=aiIds[seat];if(id!==characterId){characterId=id;loadCharacter()}}
  const {mood,line}=(three?aiCharacters[allIds.indexOf(aiIds[shownSeat])]:character).speak(event)
  $('voice').textContent=line
  if(mood===currentMood)return
  currentMood=mood
  const rev=++portraitRevision,source=portraitCache.get(mood)
  const apply=()=>{if(rev!==portraitRevision)return;portrait.src=source?.src||neutralPortrait;portrait.dataset.mood=mood}
  if(!source||source.complete&&source.naturalWidth)apply()
  else source.decode().then(apply,()=>{if(rev===portraitRevision){portrait.src=neutralPortrait;portrait.dataset.mood='neutral';currentMood='neutral'}})
 }

 let rules=options(),saleOptions={sellDouble:true,brightPrice:1};if(four)try{const cfg=JSON.parse(localStorage.getItem('moonlit-sale-v19')||'{}');if([1,2,3].includes(cfg.brightPrice))saleOptions.brightPrice=cfg.brightPrice;if(typeof cfg.sellDouble==='boolean')saleOptions.sellDouble=cfg.sellDouble}catch{}
 const ruleKey=four?'moonlit-four-rules-v19':three?'moonlit-gostop-rules-v18':'moonlit-rules-v10'
 try{
  const saved=localStorage.getItem(ruleKey)
  const old=JSON.parse(localStorage.getItem('moonlit-rules-v9')||'{}')
  rules=options(saved?JSON.parse(saved):three?defaults:{...old,piBak:true,gwangBak:true,animalBak:true,goBak:true,jjok:true,ttadak:true,sweep:true})
  if(!saved&&!tournamentMode)localStorage.setItem(ruleKey,JSON.stringify(rules))
 }catch{}
 // Per-AI difficulty for 3/4-player single (defaults to the old shared difficulty).
 const levelKey=four?'moonlit-four-levels-v24':'moonlit-gostop-levels-v24'
 let aiLevels={};if(three)try{const raw=JSON.parse(localStorage.getItem(levelKey)||'{}');for(const id of allIds.slice(1))if([0,1,2].includes(raw[id]))aiLevels[id]=raw[id]}catch{}
 const levelOfId=id=>aiLevels[id]??rules.difficulty
 const levelOfSeat=k=>three&&aiIds[k]?levelOfId(aiIds[k]):rules.difficulty
 const strategyOfId=id=>characterCatalog[id]?.strategy||null
 const strategyOfSeat=k=>strategyOfId(three?aiIds[k]:characterId)
 const describe=c=>c.m?c.m+'월 '+c.k:'조커 '+rules.jokerPip+'피'
 const points=a=>score(a,rules)
 let s,timer,labels=false,drawDelay=620,decisionBusy=false,specialBusy=false,dealing=false,impactBusy=false
 const decision=createDecisionEffect($('decision-effect')),specialEffect=createSpecialEffect($('special-effect'),{art})
 let outcomeTimer=null,settlementReady=false
 const showingOutcome=()=>s?.phase==='end'&&!settlementReady
 let storage
 try{storage=window.localStorage}catch{}
 const achievementUI=createAchievementUI({storage,onOpen:()=>{if(starting||dealing||decisionBusy||showingOutcome())return false;clearTimeout(timer);return true},onClose:()=>{if(!dealing)render()}})
 const opponentLedgers=new Map()
 function getLedger(id){if(!opponentLedgers.has(id))opponentLedgers.set(id,createLedger(storage,characterCatalog[id].short,id));return opponentLedgers.get(id)}
 let ledger=tournamentMode?null:four?createGostopLedger(storage,allNames,{key:'moonlit-four-ledger-v19'}):three?createGostopLedger(storage,allNames,{key:'moonlit-gostop-ledger-v24',legacy:{key:'moonlit-gostop-ledger-v18',size:3}}):getLedger(characterId)
 // In-memory recent public round observations only; identities survive seat rotations.
 const publicMemory=Object.create(null),memoryIds=()=>three?seats:['human',characterId]
 const balances=()=>three?seats.map(i=>ledger.data.balance[i]):[ledger.data.mine,200-ledger.data.mine]
 const tally=()=>{const [w,l,d]=ledger.data.count;return w+'승 '+l+'패 '+d+'무'+(four?' · 관전 '+(ledger.data.spectated||0):'')}
 const tournament=tournamentMode?createTournament(storage,e,characterCatalog):null
 let tourUI=null,tourMatchId=null
 const tournamentBaseRules={...rules}
 const tourMatch=()=>tournament?.match(tourMatchId)
 function tourMessage(){
  const m=tourMatch();if(!m)return null
  const i=m.players.indexOf(TOURNAMENT_HUMAN)
  const label=TOURNAMENT_STAGES[m.stage]+' · '+m.score[i]+' : '+m.score[1-i]
  return label+(m.winner?(m.winner===TOURNAMENT_HUMAN?(m.stage===2?' · 토너먼트 우승!':' · '+TOURNAMENT_STAGES[m.stage+1]+' 진출!'):' · 탈락'):' · 2승 선취')
 }
 function updateTournament(){
  if(!tournamentMode)return
  $('tournament-progress').textContent=tourMessage()||'대회 준비'
  $('game-subtitle').textContent=(tourMessage()||'8인 맞고 토너먼트')
 }
 function creditTournament(){
  if(tournament?.champion===TOURNAMENT_HUMAN){const t=tournament.state;achievementUI.recordTournament(t.rules.difficulty,'tournament:'+t.id+':champion');return true}
  return false
 }
 function startTournamentMatch(id){
  if(!tournamentMode)return
  const m=tournament.active;if(!m||m.id!==id)return
  if(tourMatchId===id&&s&&s.phase!=='end'){render();return}
  if(tourMatchId!==id||!ledger){
   clearTimeout(timer);clearTimeout(outcomeTimer);s=null;settlementReady=true
   tourMatchId=id;rules=options(tournament.state.rules)
   characterId=m.players.find(p=>p!==TOURNAMENT_HUMAN)
   personality=savedPersonality(characterId);character=createCharacter(personality,Math.random,characterId);loadCharacter()
   ledger=tournamentLedger(e,characterCatalog[characterId].short,m.ledger)
  }
  updateTournament();start()
 }
 function tournamentLobby(required=false){
  if(!tourUI)return
  tourUI.open({required,inPlay:!!s&&s.phase!=='end'&&tourMatchId===tournament.active?.id})
 }
 const showPointReport=pointReport()
 function report(row){
  if(!s||decisionBusy||starting||dealing||showingOutcome())return
  clearTimeout(timer)
  if(s.phase==="end")$("buttons").replaceChildren()
  if(three){gostopPointReport({row,data:ledger.data,names:allNames,seats:seatCount,activeIds:ring,saved:ledger.saved,next:s.phase==='end'?start:null,reset:()=>{ledger.reset();render();report()}});if(s.phase==='end')achievementUI.reportNotice($('history'));return}
  const tm=tourMatch(),done=!!tm?.winner
  showPointReport({row,mine:ledger.data.mine,count:ledger.data.count,rows:ledger.data.rows,other:title[1],saved:tournamentMode?tournament.saved:ledger.saved,next:s.phase==='end'?(done?()=>tournamentLobby(true):start):null,nextLabel:done?'대진표 · '+(tm.winner===TOURNAMENT_HUMAN?(tm.stage===2?'우승 결과':TOURNAMENT_STAGES[tm.stage+1]+' 진출'):'대회 결과'):ledger.over()?'100P로 다시 대결':'다음 판',message:tournamentMode?tourMessage():null,reset:tournamentMode?null:()=>{ledger.reset();render();report()}})
  if(s.phase==='end')achievementUI.reportNotice($('history'))
 }
 $('record').onclick=()=>report()
 function finishRound(row){
  achievementUI.flush()
  clearTimeout(outcomeTimer)
  const current=s
  outcomeTimer=setTimeout(()=>{if(s===current&&s.phase==='end'){settlementReady=true;render();report(row)}},1500)
 }
 const board=createBoardUI({e,art,getSkin:()=>cardSkin,getRules:()=>rules})
 const {fitCards,card}=board
 const coreAct=(s,x)=>{const r=contract.resolve(s,contract.actor(s),contract.action(s,x));if(r.ok)act(s,r.x)}
 // The deal animation holds references to the freshly rendered card nodes.
 // A delayed dialog close must never replace them while they're hidden.
 function render(prepareDeal=false){
  if(starting||!s||(dealing&&prepareDeal!==true)||(impactBusy&&prepareDeal!=='impact'))return
  clearTimeout(timer)
  $('new').disabled=showingOutcome()||dealing||decisionBusy
  if(tournamentMode){$('tournament-open').disabled=showingOutcome()||dealing||decisionBusy;updateTournament()}
  $('record').disabled=showingOutcome()||decisionBusy||dealing
  $('settings-open').disabled=showingOutcome()||decisionBusy||dealing
  $('single-mode-open').disabled=showingOutcome()||decisionBusy||dealing
  $('achievements-open').disabled=showingOutcome()||decisionBusy||dealing
  const view=contract.board(s,0);if(spectator()){view.hand=[];view.actions=[];view.spectator=true}
  if(four){
   const summary=$('four-summary');summary.hidden=false
   summary.dataset.sale=roundInfo?.forced&&roundInfo.sitter===0&&roundInfo.received>0?'own':''
   summary.textContent=roundInfo?allNames[roundInfo.sitter]+' · '+(roundInfo.forced?(roundInfo.sellCards.length?'광팔기 '+roundInfo.sellCards.length+'장 · +'+roundInfo.received+'P 획득':'광팔기 대상 · 판매할 패 없음'):'자진 포기 · 보상 없음')+' · 잔액 '+ledger.data.balance[roundInfo.sitter]+'P'+(spectator()?' · 관전 중':roundInfo.myDelta<0?' · 내 지출 '+Math.abs(roundInfo.myDelta)+'P':''):'4인 대기'
   if(spectator()&&!dealing&&s.phase!=='end'){const skip=document.createElement('button');skip.type='button';skip.id='skip-spectator';skip.textContent='이번 판 스킵';skip.disabled=!!roundInfo?.salePending;skip.onclick=skipSpectator;summary.append(' ',skip)}
  }
  const {mine,pick,actions}=board.render({...view,balance:balances()},{names:title,difficulty:three?title.map((_,k)=>aiIds[k]?levelOfId(aiIds[k]):null):rules.difficulty,locked:decisionBusy||dealing||spectator(),onReport:()=>report()})
  if(spectator())$('hand').innerHTML='<span class="spectator-hand">'+title[0]+' 손패 '+s.hand[0].length+'장 · 관전 중</span>';
  const last=s.log.at(-1)||'',ruleEvent=s.events.at(-1)||''
  $('log').textContent=ruleEvent|| (last.includes('획득')?last.split(' · ').at(-1):'')
  $('buttons').replaceChildren()
  $('status').textContent=(s.result?s.result.replace(/^유나 승리/,title[1]+' 승리').replace(/^내 승리/,title[0]+' 승리').replace(/^상대 ([12]) 승리/,(_,i)=>title[Number(i)]+' 승리'):'')||(s.phase==='total'?title[s.totalOwner]+' 총통 · 계속할까요?':s.phase==='gukjin'?'국진패 용도를 선택하세요':pick?'맞출 바닥패를 선택하세요':s.phase==='draw'?'패를 뒤집습니다':(s.turn||spectator())?title[s.turn]+' 차례':s.phase==='go'?'고를 부를까요?':'내 차례')+(s.phase!=='end'&&s.carry?' · 나가리 ×'+2**s.carry:'')+(s.phase!=='end'&&ruleEvent?' · '+ruleEvent.split(' · ')[0]:'')
  $('record').textContent=tally()+' · 포인트 내역 ›'
  renderRoundResult($('round-result'),showingOutcome()&&!decisionBusy&&!dealing?roundResult({winner:s.winner,me:0,names:title,spectator:spectator(),delta:s.result==='대결 종료'?null:ledger.data.rows[0]?.delta,round:s.result==='대결 종료'?null:ledger.data.rows[0]?.n,final:ledger.over()||!!tourMatch()?.winner,saleEnded:!!s.saleEnded}):null)
  if(dealing){$('status').textContent='패를 나누는 중…';fitCards();return}
  if(decisionBusy){$('status').textContent=impactBusy?(impactBusy==='hand'?'손패 이동 중…':'뒷패 확인 중…'):specialBusy?'특수 상황 연출 중…':'고 · 스톱 선언';fitCards();return}
  if(s.phase==='end'){
   if(settlementReady&&!$('box').open){$('buttons').innerHTML='<button id="again">결산 확인</button>';$('again').onclick=()=>report(s.result==='대결 종료'?null:ledger.data.rows[0])}
   fitCards();return
  }
  if(s.phase==='total'&&s.totalOwner===0&&!spectator()){
   $('buttons').innerHTML='<button id="total-stop">총통 승리</button><button id="total-continue">계속 ×4</button>'
   for(const k of ['total-stop','total-continue'])$(k).onclick=()=>move(k)
   fitCards();return
  }
  if(s.phase==='gukjin'&&!s.turn&&!spectator()){
   $('buttons').innerHTML='<button id="gukjin-animal">열끗 유지</button><button id="gukjin-pip">쌍피 전환</button>'
   for(const k of ['gukjin-animal','gukjin-pip'])$(k).onclick=()=>move(k)
   fitCards();return
  }
  if(s.phase==='go'&&!s.turn&&!spectator()){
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
  if(dialogOpen())return
  if(s.phase==='draw'||s.phase==='total'||s.turn||spectator())timer=setTimeout(()=>{
   if(dialogOpen())return
   if(s.phase==='total'){move('total-stop');return}
   const lv=levelOfSeat(s.turn),style=strategyOfSeat(s.turn)
   if(s.phase==='pick'){move(e.aiPick(s,undefined,undefined,lv,Math.random,style));return}
   if(s.phase==='gukjin'){
    move(aiGukjin(s,lv,style));return
   }
   move(s.phase==='play'?ai(s,lv,Math.random,style):s.phase==='draw'?null:aiGo(s,three?Math.min(...balances().filter((_,i)=>i!==s.turn)):ledger.data.mine,lv,style))
  },s.phase==='draw'?drawDelay:1000)
 }
 const sounds=createGameSound(),{sound,eventSound,unlockAudio}=sounds
 const picker=createSpecialPicker({art,describe,getView:()=>contract.board(s,0),getToken:()=>s,onChoose:a=>{unlockAudio();const r=contract.resolve(s,0,a);if(r.ok)move(r.x)}})
 function openSpecial(action,selected){clearTimeout(timer);picker.open(action,selected)}
 function clearEffect(){
  impactBusy=false;specialBusy=false;specialEffect.cancel();drawDelay=620
 }
 function noticeFor(events,actor,kind,reveal=[],selectedId=null){
  const fixed=s.phase==='end'?s.settlement:null
  return specialNotice({events,kind,actor:fixed&&['총통','삼뻑'].includes(fixed.label)?s.winner:actor,seat:spectator()?-1:0,names:title,reveal,selectedId,fixed})
 }
 // Keep the next action and final result behind the cut-in. Card flights run
 // concurrently; cancelling/spectator skipping cannot resume an obsolete round.
 function presentSpecial(notices,entry,impactKind=null){
  const queue=[].concat(notices||[]).filter(Boolean)
  if(!queue.length){render();if(entry)finishRound(entry);return}
  const current=s;specialBusy=true;decisionBusy=true;render()
  ;(async()=>{
   for(const notice of queue){
    if(s!==current||!specialBusy)return
    if(!impactReplacesEvent(impactKind,notice.key))eventSound(notice.key);await specialEffect.show(notice)
   }
   if(s!==current||!specialBusy)return
   specialBusy=false;decisionBusy=false
   if(queue.some(notice=>notice.key==='sale')&&roundInfo)roundInfo.salePending=false
   if(s.phase==='draw')drawDelay=240
   render();if(entry)finishRound(entry)
  })()
 }
 let progressBaseline=null
 function rememberProgress(actor){
  if(!progressBaseline||progressBaseline.round!==s||progressBaseline.actor!==actor){
   progressBaseline={round:s,actor,turn:s.turns?.[actor]||0,won:s.won.map(a=>a.slice())}
  }
 }
 function completedProgress(actor){
  const base=progressBaseline
  if(!base||base.round!==s||base.actor!==actor||(!['go','end'].includes(s.phase)&&(s.turns?.[actor]||0)===base.turn))return null
  progressBaseline=null
  return captureProgressNotice({before:base.won,after:s.won,actor,seat:spectator()?-1:0,names:title,rules,score})
 }
 function positions(){
  const p=new Map()
  for(const el of document.querySelectorAll('.table .card[data-id]'))p.set(+el.dataset.id,el.getBoundingClientRect())
  return p
 }
 const flights=createCardFlight($('motion')),dealer=createDealMotion($('motion')),fourDealer=four?createDealMotion($('four-deal-motion')):null
 function fly(id,start,target,via,opts={}){
  if(!start||!target)return
  const center=via?{...via,width:start.width*1.1,height:start.height*1.1}:null
  return flights.fly({src:art(cards[id]),from:start,target,via:center,duration:via?470:365,...opts})
 }
 function handOrigin(i,id,old,field){
  if(old.has(id))return old.get(id)
  const row=$(i===0?'hand':three&&i===2?'backs2':'backs').getBoundingClientRect()
  const r=row.width&&row.height?row:field,width=Math.min(44,r.width||44)
  return {left:r.left+r.width/2-width/2,top:r.top,width,height:width*1.5}
 }
 function presentImpact(played,plan,old,{from,deck,field,origin='deck',bombSource=null,stolenIds=[]},gained,notice,entry,progress=null){
  const current=s,fieldBefore=captureFieldLayout($('field'),plan);impactBusy=origin;decisionBusy=true;render('impact')
  const targetOf=id=>document.querySelector('.table .card[data-id="'+id+'"]')
  const target=targetOf(played.id),dest=target?.getBoundingClientRect()
  const bonuses=plan.kind==='ppuk'?(s.ppukBonuses?.[played.m]||[]):[]
  const ids=[...new Set([...plan.ids,...gained.map(c=>c.id),...bonuses.map(c=>c.id)])].filter(id=>id!==played.id)
  const companions=ids.map(id=>{
   const target=targetOf(id),hold=plan.ids.includes(id),arrive=plan.arrivals?.includes(id),returnToStack=plan.kind==='ppuk'&&hold
   const start=old.get(id)||(arrive?bombSource?.(id):null)||(returnToStack?target?.getBoundingClientRect():!cards[id].m?deck:null)
   return {src:art(cards[id]),from:start,target,hold,arrive,returnToStack,steal:stolenIds.includes(id),flip:!old.has(id)&&!hold}
  }).filter(c=>c.from&&c.target)
  const boxes=companions.filter(c=>c.hold).map(c=>c.from)
  const contact=drawContact(plan,boxes,dest,field)
  let cutin=null,struck=false
  flights.impact({src:art(cards[played.id]),from,target,to:dest,contact,origin,flip:origin==='deck'||!old.has(played.id),kind:plan.kind,companions,resting:fieldReflowPlan($('field'),fieldBefore,[played.id,...ids]),onSteal:()=>{if(s===current&&impactBusy)eventSound('steal')},onImpact:kind=>{
   if(s!==current||!impactBusy)return
   struck=true;sounds.impactSound(kind,origin)
   // Show the ppuk stack and its solid hit BEFORE the large cut-in.
   // Other special events can still play concurrently with the collection.
   if(notice&&!['ppuk','bomb'].includes(kind)&&!stolenIds.length){specialBusy=true;if(!impactReplacesEvent(kind,notice.key))eventSound(notice.key);cutin=specialEffect.show(notice)}
  }}).catch(()=>{}).finally(async()=>{
   if(cutin)await cutin
   if(s!==current||!impactBusy)return
   impactBusy=false;specialBusy=false;decisionBusy=false
   if(notice&&!cutin){presentSpecial([notice,progress],entry,struck?plan.kind:null);return}
   if(progress){presentSpecial(progress,entry);return}
   if(s.phase==='draw')drawDelay=origin==='hand'?150:240
   render();if(entry)finishRound(entry)
  })
 }
 function presentShake(played,old,actor,field,notice,entry){
  const current=s;impactBusy='hand';specialBusy=true;decisionBusy=true;render('impact')
  const target=document.querySelector('.table .card[data-id="'+played.id+'"]')
  const from=handOrigin(actor,played.id,old,field)
  target?.classList.add('motion-target')
  ;(async()=>{
   try{
    eventSound(notice.key);await specialEffect.show(notice)
    if(s!==current||!impactBusy)return
    await flights.fly({src:art(cards[played.id]),from,target,flip:!old.has(played.id),landing:true,duration:225})
    if(s!==current||!impactBusy)return
    sound()
   }finally{
    if(s===current&&impactBusy){
     target?.classList.remove('motion-target')
     impactBusy=false;specialBusy=false;decisionBusy=false
     if(s.phase==='draw')drawDelay=150
     render();if(entry)finishRound(entry)
    }
   }
  })()
 }
 function reactAfter(actor,phase,action,events,gained){
  const seat=three?(s.phase==='end'&&aiIds[s.winner]?s.winner:aiIds[actor]?actor:aiIds[shownSeat]?shownSeat:aiIds.findIndex(id=>id)):1
  const winner=s.winner==null?s.winner:s.winner===seat?1:0
  const key=characterReaction({actor:actor===seat?1:0,phase,nextPhase:s.phase,action,events,gained,
   ownScore:points(s.won[seat]).total,otherScore:Math.max(...s.won.filter((_,i)=>i!==seat).map(a=>points(a).total)),target:rules.target,
   remaining:s.hand.reduce((n,_,i)=>n+remaining(s,i),0),winner})
  express(key,seat)
 }
 function move(x){
  if(starting||dealing)return
  if(s.phase==='end'||decisionBusy)return
  clearEffect()
  if(x?.type){
   if(!special(s).some(a=>a.type===x.type&&a.month===x.month))return
   const i=s.turn,phase=s.phase,old=positions(),group=s.hand[i].filter(c=>c.m===x.month),beforeField=s.field.slice(),beforeWon=s.won.map(a=>a.slice())
   rememberProgress(i)
   const previous=new Set(s.won[i].map(c=>c.id)),backs=$(three&&i===2?'backs2':'backs').getBoundingClientRect()
   const field=$('field').getBoundingClientRect()
   const fallback={left:backs.width&&backs.height?backs.left+backs.width/2-22:field.left+field.width/2-22,top:backs.height?backs.top:field.top,width:44,height:66}
   coreAct(s,x)
   if(s.phase===phase)return
   const entry=settle()
   reactAfter(i,phase,x,s.events,s.won[i].filter(c=>!previous.has(c.id)).length)
   const chosen=s.played?.c||s.pending?.c
   const notice=noticeFor(s.events,i,x.type,group,chosen?.id),stolenIds=stolenCardIds(beforeWon,s.won,i),progress=completedProgress(i)
   if(x.type==='shake'){
    const c=s.played?.c||s.pending?.c,plan=handImpactPlan(c,beforeField,s.field,s.pending,s.events)
    if(plan){presentImpact(c,plan,old,{from:handOrigin(i,c.id,old,field),deck:$('deck').getBoundingClientRect(),field,origin:'hand'},s.won[i].filter(c=>!previous.has(c.id)),notice,entry);return}
    if(c&&notice){presentShake(c,old,i,field,notice,entry);return}
   }
   if(x.type==='bomb'){
    const plan=bombImpactPlan(group,beforeField,x.month)
    if(plan){const c=cards[plan.primary];presentImpact(c,plan,old,{from:handOrigin(i,c.id,old,field),deck:$('deck').getBoundingClientRect(),field,origin:'hand',bombSource:id=>handOrigin(i,id,old,field),stolenIds},s.won[i].filter(c=>!previous.has(c.id)),notice,entry,progress);return}
   }
   presentSpecial(notice,entry)
   if(x.type==='bomb'){
    const gained=s.won[i].filter(c=>!previous.has(c.id))
    const via={left:field.left+field.width/2-28,top:field.top+field.height/2-42}
    for(const c of gained)fly(c.id,old.get(c.id)||(group.includes(c)?fallback:null),document.querySelector('.table .card[data-id="'+c.id+'"]'),via)
   }else if(x.type==='shake'){
    const c=s.played?.c||s.pending?.c
    if(c)fly(c.id,old.get(c.id)||fallback,document.querySelector('.table .card[data-id="'+c.id+'"]'))
   }else if(!notice)sound()
   return
  }
  const i=contract.actor(s),phase=s.phase,old=positions(),previous=new Set(s.won[i].map(c=>c.id)),oldEvents=s.events.slice(),handPlayed=s.played,beforeWon=s.won.map(a=>a.slice())
  if(phase==='play')rememberProgress(i)
  const deck=$('deck').getBoundingClientRect(),backs=$(three&&i===2?'backs2':'backs').getBoundingClientRect()
  const field=$('field').getBoundingClientRect()
  const beforeField=['play','draw'].includes(phase)?s.field.slice():[]
  const played=phase==='play'?x:phase==='draw'?(s.d.findLast(c=>c.m)||s.d.at(-1)):phase==='pick'?s.pending.c:null
  if(phase==='play'&&!x)return
  coreAct(s,x)
  const entry=settle()
  const gained=s.won[i].filter(c=>!previous.has(c.id)),stolenIds=stolenCardIds(beforeWon,s.won,i),progress=completedProgress(i)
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
   const declaration=decisionNotice(x,i,spectator()?-1:0,title,s.go,points(s.won[i]).total,rules)
   if(x==='go')sounds.decisionSound(declaration.count);else eventSound('stop')
   decision.show(declaration,{badge:decisionBadge(i,0,s.go.length,$)}).then(()=>{
    if(s!==current||!decisionBusy)return
    decisionBusy=false;render();if(entry)finishRound(entry)
   })
   return
  }
  const notice=noticeFor(events,i,phase)
  if(played?.m&&(phase==='play'||phase==='draw')){
   const origin=phase==='draw'?'deck':'hand'
   const plan=(origin==='deck'?drawImpactPlan:handImpactPlan)(played,beforeField,s.field,s.pending,events)
   if(plan){
    presentImpact(played,plan,old,{from:origin==='deck'?deck:handOrigin(i,played.id,old,field),deck,field,origin,stolenIds},gained,notice,entry,progress);return
   }
  }
  const targetOf=id=>document.querySelector('.table .card[data-id="'+id+'"]')
  const moveFallback=()=>{
   const jobs=[]
   if(played){
    if(!notice)sound(!!gained.length)
    const from=old.get(played.id)||(phase==='draw'?deck:i?{left:backs.left+backs.width/2-22,top:backs.top,width:44,height:66}:null)
    const via=gained.length&&phase!=='pick'?{left:field.left+field.width/2-28,top:field.top+field.height/2-42}:null
    jobs.push(fly(played.id,from,targetOf(played.id),via))
    for(const c of gained)if(c.id!==played.id&&!stolenIds.includes(c.id))jobs.push(fly(c.id,old.get(c.id),targetOf(c.id)))
    if(events.some(t=>t.startsWith('뻑 ·')))for(const c of s.field.filter(c=>previous.has(c.id)))jobs.push(fly(c.id,old.get(c.id),targetOf(c.id)))
   }
   return Promise.allSettled(jobs)
  }
  if(progress||stolenIds.length){
   const current=s;impactBusy=phase==='draw'?'deck':'hand';decisionBusy=true;render('impact')
   const stolen=stolenIds.map(id=>({id,target:targetOf(id)}))
   for(const x of stolen)x.target?.classList.add('motion-target')
   ;(async()=>{
    await moveFallback()
    if(s!==current||!impactBusy)return
    if(stolen.length){eventSound('steal');await Promise.allSettled(stolen.map(({id,target})=>fly(id,old.get(id),target,null,{steal:true,duration:250})))}
    if(s!==current||!impactBusy)return
    for(const x of stolen)x.target?.classList.remove('motion-target')
    impactBusy=false;decisionBusy=false;presentSpecial([notice,progress],entry)
   })()
   return
  }
  presentSpecial(notice,entry);moveFallback()
 }
 function completedRow(){
  e.rememberPublicRound(s,publicMemory,memoryIds())
  const row=ledger.record(s)
  if(row){
   const receipt=spectator()&&!s.saleEnded?{result:'spectate',sale:!!(roundInfo?.forced&&roundInfo?.sellCards.length)}:spectator()?null:e.achievementSummary(s,0)
   const token=tournamentMode?'tournament:'+tournament.state.id+':'+tourMatchId+':round:'+ledger.data.count.reduce((a,b)=>a+b,0):achievementUI.nextToken()
   if(tournamentMode&&!tournament.record(tourMatchId,ledger.data))throw Error('대회 결산을 저장하지 못했습니다.')
   if(receipt)achievementUI.record({...receipt,mode:four?4:playerCount,online:false,hard:!spectator()&&(three?aiIds.slice(1).every((_,j)=>levelOfSeat(j+1)===2):rules.difficulty===2),rivals:three?aiIds.filter(Boolean):[characterId]},token)
   if(tournamentMode){creditTournament();updateTournament()}
  }
  return row
 }
 function settle(){
  ledger.sync(s)
  if(three){if(s.phase==='end')return completedRow();return}
  if(ledger.over()&&s.bonuses?.length){s.phase='end';s.winner=three?balances().indexOf(Math.max(...balances())):ledger.data.mine?0:1;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  if(s.phase==='end')return completedRow()
 }
 function skipSpectator(){
  if(!spectator()||starting||dealing||s.phase==='end'||roundInfo?.salePending)return
  decisionBusy=false;decision.cancel();clearTimeout(timer);flights.cancel();dealer.cancel();fourDealer?.cancel();clearEffect();picker.cancel()
  let row
  table4.fastForward(s,action=>{coreAct(s,action);const entry=settle();if(entry)row=entry},balances,levelOfSeat,strategyOfSeat)
  if(s.phase==='end'){express(s.winner==null?'draw':'win',s.winner??1);render();if(row)finishRound(row)}
  else render()
 }
 const fourPause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 function renderFourOrder(pre,choices={},asking=null){
  const list=$('four-participation-order'),labels={dealer:'필수 참가',join:'참가',sit:'자진 포기',must:'의무 참가',sale:'광팔기 확정',auto:'참가 확정'}
  list.replaceChildren()
  pre.order.forEach((id,index)=>{
   const li=document.createElement('li'),position=document.createElement('small'),name=document.createElement('strong'),status=document.createElement('span')
   const state=choices[id]||(id===asking?'asking':'waiting')
   li.dataset.state=state;li.dataset.self=String(id===0)
   if(id===asking)li.setAttribute('aria-current','step')
   position.textContent=index===0?'1 · 선':index===3?'4 · 말번':(index+1)+' · 순번'
   name.textContent=allNames[id];status.textContent=labels[state]||(state==='asking'?'결정 중…':index===3?'광팔기 대기':'참가 대기')
   li.append(position,name,status);list.append(li)
  })
 }
 async function showFourDecision(pre,event){
  const {phase,id,choices,sitter,forced}=event,note=$('four-deal-note')
  $('four-title').textContent='4인 고스톱 · 참가 결정'
  renderFourOrder(pre,choices,phase==='asking'?id:null)
  const name=allNames[id]
  if(phase==='asking'){
   note.textContent=id===0?'내 차례 · 참가 또는 포기를 선택하세요.':name+'의 참가 결정을 기다리는 중…'
   if(id!==0)await fourPause(300)
  }else if(phase==='decision'){
   note.textContent=name+(choices[id]==='sit'?' · 자진 포기 (광값 없음)':choices[id]==='must'?' · 의무 참가 (연속 포기 불가)':' · 참가')
   await fourPause(480)
  }else{
   const sold=forced?pre.hands[sitter].filter(c=>c.k==='광'||(saleOptions.sellDouble&&c.k==='쌍피')).length:0
   note.textContent=allNames[sitter]+(forced?(sitter===0?(sold?' · 내가 광을 팝니다!':' · 광팔기 대상이지만 판매할 패가 없습니다.'):' · 광팔기 확정'):' · 자진 포기, 나머지 세 명 참가')
   await fourPause(620)
  }
 }
 async function previewFourDeal(pre){
  const dlg=$('four-choice'),back='<span class="card deal-back" aria-label="뒤집힌 패"></span>'
  $('four-title').textContent='4인 고스톱 · 패 배분';$('four-deal-note').textContent='네 명에게 7장씩 패를 나눕니다.';renderFourOrder(pre,{[pre.starter]:'dealer'})
  $('four-deal-seats').innerHTML=pre.order.filter(i=>i!==0).map(i=>'<div data-deal-seat="'+i+'"><strong>'+allNames[i]+(i===pre.starter?' · 선':'')+'</strong><div class="row">'+back.repeat(7)+'</div></div>').join('')
  $('four-hand').innerHTML=pre.hands[0].map(c=>card(c)).join('')
  $('four-field').innerHTML=card(pre.field[0])+back.repeat(pre.field.length-1)
  $('four-instructions').hidden=true;$('four-join').hidden=true;$('four-pass').hidden=true
  dlg.classList.remove('participation-ready');dlg.oncancel=ev=>ev.preventDefault();dlg.showModal()
  const targets=(node,face)=>Array.from(node.querySelectorAll('.card'),element=>({element,faceUp:typeof face==='function'?face(element):face}))
  await fourDealer.play({source:$('four-deal-source'),hands:pre.order.map(i=>i===0?targets($('four-hand'),true):targets(dlg.querySelector('[data-deal-seat="'+i+'"]'),false)),field:targets($('four-field'),el=>!el.classList.contains('deal-back'))});dlg.classList.add('participation-ready')
 }
 function chooseParticipation(){
  return new Promise(resolve=>{
   $('four-instructions').hidden=false;$('four-join').hidden=false;$('four-pass').hidden=false
   let done=false
   const choose=join=>{if(done)return;done=true;$('four-instructions').hidden=true;$('four-join').hidden=true;$('four-pass').hidden=true;resolve(join)}
   $('four-join').onclick=()=>choose(true);$('four-pass').onclick=()=>choose(false)
   $('four-join').focus()
  })
 }
 async function start(newTable=false){
  if(starting||dealing||showingOutcome())return
  if(tournamentMode&&(!tourMatch()||tourMatch().winner||s&&s.phase!=='end'))return
  if(pendingCardSkin!==null){cardSkin=pendingCardSkin;pendingCardSkin=null;updateCardSkinSelect($('card-skin'),cardSkin,classicAvailable)}
  achievementUI.beginRound()
  const fresh=tournamentMode?ledger.data.count.every(n=>n===0):!s||newTable===true||ledger.over()
  clearTimeout(outcomeTimer);settlementReady=false;renderRoundResult($('round-result'),null);decisionBusy=false;decision.cancel();if(!tournamentMode)ledger.restart()
  clearTimeout(timer);flights.cancel();dealer.cancel();fourDealer?.cancel();clearEffect();picker.cancel()
  // Random and stored leaders are identities; only players seated this round can lead.
  const anyone=()=>ring[Math.floor(Math.random()*ring.length)]
  let starter=rules.leadMode===2?anyone():rules.leadMode===1?(ledger.data.starter===null?anyone():ringNext(ring,ledger.data.starter)):(ledger.data.leader??anyone())
  if(!ring.includes(starter))starter=anyone()
  if(shouldDrawLead(rules.leadMode,fresh)){
   // Show the draw in seating order; map the winning position back to its identity.
   starting=true;try{const lead=await chooseSingleLead({names:ring.map(i=>allNames[i]),cards,art});starter=ring[lead.starter]}finally{starting=false}
  }
  if(four){
   starting=true;const pre=table4.prepare(rules,starter,ring);await previewFourDeal(pre)
   const {sitter,forced}=await table4.participate(pre,ledger.data.voluntary,id=>id===0?chooseParticipation():table4.aiJoin(pre.hands[id],levelOfId(allIds[id]),strategyOfId(allIds[id])),event=>showFourDecision(pre,event))
   if($('four-choice').open)$('four-choice').close();const round=table4.settle(pre,sitter,forced,saleOptions)
   roundInfo=round;seats=round.seats;title.splice(0,3,...seats.map(i=>allNames[i]));aiIds.splice(0,3,...seats.map(i=>allIds[i]))
   s=deal(rules,round.starter,ledger.data.carry,round.prepared);s.seats=seats.slice()
   const receipt=ledger.sell(round);roundInfo.saleReceipt=receipt;roundInfo.received=receipt?receipt.after[sitter]-receipt.before[sitter]:0;roundInfo.myDelta=receipt?.delta||0;roundInfo.salePending=forced
   if(ledger.over()){s.phase='end';s.winner=null;s.saleEnded=true;delete s.settlement;s.result='광팔기 · 포인트 소진'}
   starting=false
  }else if(three){applySeats(ring);s=deal(rules,seats.indexOf(starter),ledger.data.carry);s.seats=seats.slice()}
  else s=deal(rules,starter,ledger.data.carry);

  e.setPublicHistory(s,publicMemory,memoryIds())
  const row=settle()
  if(s.phase==='end')express(s.winner!=null&&aiIds[s.winner]?'win':s.winner===0?'lose':'draw',s.winner??1)
  else if(s.phase==='total')express(s.totalOwner>0?'ownTotal':'otherTotal',s.totalOwner>0?s.totalOwner:1)
  else express('start',s.turn||1)
  if(!four){dealing=true;try{render(true);await dealer.board($('game-board'),0,s.starter,playerCount)}finally{dealing=false}}
  const sale=four&&roundInfo?brightSaleNotice({forced:roundInfo.forced,sold:roundInfo.sellCards.length,price:roundInfo.price,sitter:roundInfo.sitter,receipt:roundInfo.saleReceipt,saleCards:roundInfo.sitter===0?roundInfo.sellCards:[]},0,allNames):null
  presentSpecial([sale,noticeFor([],s.winner,'deal')],row)
 }
 for(let id of ['field','hand'])$(id).onclick=e=>{
  if(!s||starting||dealing||spectator())return
  if(id==='hand'&&e.target.closest('[data-bomb-draw]')){unlockAudio();move({type:'bomb-draw'});return}
  let el=e.target.closest('button[data-id]')
  if(el){
   unlockAudio()
   const c=[...s.hand[0],...s.field].find(x=>x.id===Number(el.dataset.id))
   const offer=id==='hand'&&s.turn===0?specialForCard(s,c):null
   if(offer)openSpecial(offer,c);else move(c)
  }
 }
 const modeDialog=$('single-mode-dialog')
 function dialogOpen(){return $('box').open||$('settings').open||modeDialog.open||$('special-choice').open||achievementUI.dialog.open||tourUI?.dialog.open}
 function openSingleMode(){if(starting||dealing||decisionBusy||showingOutcome()||modeDialog.open)return;clearTimeout(timer);modeDialog.showModal()}
 for(const link of modeDialog.querySelectorAll('[data-single-mode]')){
  if(link.dataset.singleMode===singleMode){link.setAttribute('aria-current','page');link.onclick=event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();modeDialog.close()}}}
 }
 $('single-mode-open').onclick=openSingleMode
 $('single-mode-close').onclick=()=>modeDialog.close()
 modeDialog.addEventListener('close',()=>{if(!dealing)render()})
 $('guide').onclick=()=>{
  labels=!labels;document.body.classList.toggle('show-labels',labels)
  $('guide').setAttribute('aria-pressed',String(labels));$('guide-state').textContent=labels?'켜짐':'꺼짐'
 }
 $('sound').onclick=()=>sounds.toggle($('sound'))
 $('new').onclick=()=>{if(tournamentMode)return;unlockAudio();start()}
 const settings=$('settings'),form=$('rule-form');mountRuleSettings($('shared-rule-fields'),three);settings.classList.toggle('display-only',tournamentMode)
 function fillSettings(values){fillRuleSettings(form,values)}
 const choices=$('character-choices'),profileSelect=$('personality')
 let draftId=characterId,draftProfiles={}
 function setDraft(id){
  draftId=normalizeCharacter(id)
  const c=characterCatalog[draftId]
  for(const input of choices.querySelectorAll('input'))input.checked=input.value===draftId
  profileSelect.replaceChildren(...c.profiles.map(key=>new Option(characterProfiles[key].label,key)))
  profileSelect.value=characterProfile(draftId,draftProfiles[draftId]||savedPersonality(draftId))
 }
 if(four){const extra=document.createElement('fieldset');extra.innerHTML='<legend>광팔기</legend><label class="setting-select">광 1장당 각 지급<select id="bright-price"><option value="1">1P</option><option value="2">2P</option><option value="3">3P</option></select></label><label class="rule"><span>쌍피도 판매<small>1장당 각각 1P</small></span><input id="sell-double" type="checkbox"></label>'; $('shared-rule-fields').before(extra)}
 if(three){
  // Each AI: personality and difficulty (3-player: also whether it sits in). Seat order is a
  // list with up/down buttons instead of a list of every permutation.
  $('character-legend').textContent='고스톱 AI 상대';$('character-note').textContent=('참가할 AI '+(seatCount-1)+'명을 고르세요.')+' 포인트는 캐릭터별로 유지되며 맞고와 별도로 저장됩니다.';$('single-personality').hidden=true;choices.classList.add('three-choices')
  $('difficulty').closest('fieldset').hidden=true
  const levelNames=['하수','중수','고수']
  for(const id of allIds.slice(1)){
   const c=characterCatalog[id],card=document.createElement('div');card.className='opponent-choice ai-setup';card.dataset.ai=id
   const img=document.createElement('img');img.src=c.art.neutral;img.loading='lazy';img.alt=''
   const details=document.createElement('span'),name=document.createElement('strong'),select=document.createElement('select'),level=document.createElement('select')
   name.textContent=c.name;select.id='profile-'+id;select.setAttribute('aria-label',c.name+' 성격');for(const key of c.profiles)select.add(new Option(characterProfiles[key].label,key))
   level.id='level-'+id;level.setAttribute('aria-label',c.name+' 실력');levelNames.forEach((t,i)=>level.add(new Option('실력 · '+t,String(i))))
   const strategy=document.createElement('small');strategy.textContent=c.strategyLabel+' · '+c.strategyNote;details.append(name,strategy,select,level)
   {const join=document.createElement('label');join.className='ai-join';const box=document.createElement('input');box.type='checkbox';box.id='join-'+id;join.append(box,' 참가');name.append(join);box.onchange=()=>toggleJoin(allIds.indexOf(id),box)}
   card.append(img,details);choices.append(card)
  }
  const order=document.createElement('div');order.className='seat-order';order.innerHTML='<p class="seat-order-title">자리 순서 · 내 다음 차례부터</p><ol id="seat-order-list"></ol><p id="seat-note" class="rule-note" role="status"></p>'
  choices.after(order)
 }else for(const [id,c] of Object.entries(characterCatalog)){
  const label=document.createElement('label');label.className='opponent-choice'
  const radio=document.createElement('input');radio.type='radio';radio.name='opponent';radio.value=id
  const img=document.createElement('img');img.src=c.art.neutral;img.loading='lazy';img.alt=''
  const details=document.createElement('span');const name=document.createElement('strong');name.textContent=c.name
  const type=document.createElement('small');type.textContent=c.strategyLabel+' · '+c.strategyNote
  details.append(name,type);label.append(radio,img,details);choices.append(label)
  radio.onchange=()=>{draftProfiles[draftId]=profileSelect.value;setDraft(id)}
 }
 profileSelect.onchange=()=>{draftProfiles[draftId]=profileSelect.value}
 // Draft seating for the settings dialog: draftRing[0] is me, then AIs in turn order.
 let draftRing=ring.slice()
 function seatsValid(){return draftRing.length===seatCount}
 function renderOrder(){
  const list=$('seat-order-list');if(!list)return
  list.replaceChildren()
  draftRing.forEach((id,pos)=>{
   const li=document.createElement('li'),label=document.createElement('span');label.textContent=pos?allNames[id]:'나 (고정)';li.append(label)
   if(pos)for(const [text,step,aria] of [['▲',-1,'앞으로'],['▼',1,'뒤로']]){const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',allNames[id]+' '+aria);b.disabled=step<0?pos===1:pos===draftRing.length-1;b.onclick=()=>{draftRing=moveSeat(draftRing,id,step);renderOrder()};li.append(b)}
   list.append(li)
  })
  const ok=seatsValid();$('apply-rules').disabled=!ok
  $('seat-note').textContent=ok?'▲▼로 차례 순서를 바꿉니다. 첫 번째 AI가 내 바로 다음 차례입니다.':'참가할 AI를 '+(seatCount-1)+'명 선택하세요. (현재 '+(draftRing.length-1)+'명)'
 }
 function toggleJoin(idx,box){
  if(box.checked){if(draftRing.length>=seatCount){box.checked=false;$('seat-note').textContent='참가 AI는 '+(seatCount-1)+'명입니다. 다른 AI를 먼저 빼 주세요.';return}draftRing.push(idx)}
  else draftRing=draftRing.filter(i=>i!==idx)
  renderOrder()
 }

 $('settings-open').onclick=()=>{if(decisionBusy||starting||dealing||showingOutcome())return;if(tournamentMode){clearTimeout(timer);settings.showModal();return}fillSettings(rules);if(four){$('bright-price').value=String(saleOptions.brightPrice);$('sell-double').checked=saleOptions.sellDouble}if(three){for(const id of allIds.slice(1)){$('profile-'+id).value=aiCharacters[allIds.indexOf(id)].profile;$('level-'+id).value=String(levelOfId(id));$('join-'+id).checked=ring.includes(allIds.indexOf(id))}draftRing=ring.slice();renderOrder()}else{draftProfiles={[characterId]:personality};setDraft(characterId)};$('card-skin').value=cardSkin;clearTimeout(timer);settings.showModal()}
 $('settings-close').onclick=()=>settings.close()
 $('gallery-open').onclick=()=>{
  settings.close()
  showCardGallery({cards,card,cardSkin})
 }
 $('box').addEventListener('close',()=>{$('history').classList.remove('gallery','statement');if(!dealing)render()})
 $('reset-rules').onclick=()=>{if(!tournamentMode)fillSettings(defaults)}
 $('preset-standard').onclick=()=>fillSettings({...defaults,difficulty:Number(form.elements.difficulty.value),jokerCount:2,firstPpuk:false,firstTtadak:false,threePpuk:false,totalMode:1})
 $('preset-extended').onclick=()=>fillSettings({...defaults,difficulty:Number(form.elements.difficulty.value),jokerCount:2,jokerSteal:true})
 form.onsubmit=e=>{
  e.preventDefault();if(tournamentMode)return
  rules=options(readRuleSettings(form,defaults));if(four){saleOptions={brightPrice:Number($('bright-price').value),sellDouble:$('sell-double').checked};try{localStorage.setItem('moonlit-sale-v19',JSON.stringify(saleOptions))}catch{}}
  if(three&&!seatsValid())return
  cardSkin=normalizeCardSkin($('card-skin').value,classicAvailable);pendingCardSkin=null
  try{localStorage.setItem(cardSkinKey,cardSkin)}catch{}
  if(three){
   ring=normalizeSeatOrder(draftRing,seatCount,seatPool);try{localStorage.setItem(seatKey,JSON.stringify(ring))}catch{}
   for(const id of allIds.slice(1))aiLevels[id]=Number($('level-'+id).value)
   try{localStorage.setItem(levelKey,JSON.stringify(aiLevels))}catch{}
   $('game-subtitle').textContent=ring.slice(1).map(i=>allNames[i]).join(' · ')+'와 '+(four?'4인':'3인')+' 고스톱'
   for(const id of allIds.slice(1)){const n=allIds.indexOf(id),profile=characterProfile(id,$('profile-'+id).value);aiCharacters[n]=createCharacter(profile,Math.random,id);try{localStorage.setItem(profileKey(id),profile)}catch{}}try{localStorage.setItem(ruleKey,JSON.stringify(rules))}catch{};settings.close();start(true);return}
  const nextId=normalizeCharacter(draftId),nextProfile=characterProfile(nextId,profileSelect.value)
  if(nextId!==characterId){characterId=nextId;loadCharacter();ledger=getLedger(characterId)}
  personality=nextProfile;character=createCharacter(personality,Math.random,characterId)
  try{localStorage.setItem('moonlit-opponent-v17',characterId);localStorage.setItem('moonlit-rules-v10',JSON.stringify(rules));localStorage.setItem(profileKey(characterId),personality)}catch{}
  settings.close();start(true)
 }
 settings.addEventListener('close',()=>{if(!dealing)render()})
 $('rules-open').onclick=()=>{if(decisionBusy||dealing||starting||showingOutcome())return;
  $('history').innerHTML='<h3>규칙과 조작법</h3>'+[...$(three?'gostop-rules':'rules').querySelectorAll('p')].map(p=>p.outerHTML).join('');if(four)$('history').innerHTML=$('history').innerHTML.replace('각 100P, 총 300P.','각 100P, 총 400P.').replace('외면·쇼당·광팔기는 이번 3인 모드에 포함되지 않습니다.','외면·쇼당은 포함되지 않습니다.')+'<p>4인: 각 100P, 총 400P. 선 필수 참가, 2·3번째 순서에서 참가 또는 포기. 둘 다 참가하면 마지막 사람이 광을 팝니다. 선 제외 두 참가자가 광값을 각각 지급. 기본 광 1P/장, 쌍피 1P/장, 설정 변경 가능. 자진 포기는 보상 없음, 연속 자진 포기는 금지. 빠진 손패는 덱에 합쳐집니다.</p>'
  clearTimeout(timer);$('box').showModal()
 }
 const observer=new ResizeObserver(fitCards)
 observer.observe($('hand'));observer.observe($('field'))
 window.addEventListener('resize',fitCards)
 
 for(const [id,i] of [['ai-piles',1],['me-piles',0],...(three?[['ai2-piles',2]]:[])])$(id).onclick=()=>{
  if(!s||decisionBusy||dealing||starting||showingOutcome())return
  $('history').innerHTML='<h3>'+title[i]+'의 먹은 패</h3><div class="row">'+(s.won[i].map(c=>card(c)).join('')||'아직 없어요')+'</div>'
  $('box').showModal()
 }
 for(const id of ['ai-piles','me-piles',...(three?['ai2-piles']:[])])$(id).onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$(id).click()}}
 function clearTournamentBoard(){clearTimeout(timer);clearTimeout(outcomeTimer);s=null;tourMatchId=null;ledger=null;settlementReady=true;renderRoundResult($('round-result'),null)}
 if(tournamentMode){
  tourUI=createTournamentUI(tournament,characterCatalog,{
   onOpen:()=>{if(starting||dealing||decisionBusy||showingOutcome())return false;clearTimeout(timer);return true},
   onClose:()=>{if(!dealing)render()},
   onCreate:level=>{clearTournamentBoard();tournament.create(level,tournamentBaseRules);updateTournament()},
   onAbandon:()=>{clearTournamentBoard();tournament.abandon();updateTournament()},
   onPlay:startTournamentMatch,onModeSelect:openSingleMode})
  $('tournament-open').onclick=()=>tournamentLobby(false)
  if(tournament.state)tournament.progress()
  if(creditTournament())achievementUI.flush()
  updateTournament();tournamentLobby(true)
 }else if(ledger.over()){
  s=deal(rules);s.phase='end';s.winner=three?balances().indexOf(Math.max(...balances())):ledger.data.mine?0:1;s.result='대결 종료'
  settlementReady=true;s.hand=Array.from({length:playerCount},()=>[]);s.field=[];s.d=[];express(s.winner>0?'win':'lose',s.winner||1);render();report()
 }else start()
}
game()
