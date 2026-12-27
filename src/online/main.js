import {createEmoteUI} from './emote-ui.js?v=39'
import {onlineMotion} from './motion.js?v=45'
import {guestSlots,roomSize,slotsOf,guestCount,full,modeName,seatOf,pileSeat,tableOf,tally,applyGuestBatch,liveJoin,guestAt,pendingAt,reservationCount,queueWanted,autoFillDeadline,pendingPromotions} from './session.js?v=33'
const $=id=>document.getElementById(id)
// 2 players: 1:1 맞고. 3 players: 고스톱. 4 players: 고스톱 where three play each round and
// one sits out. Each room size has its own matchmaking queue.
// "seat" below is my room seat (identity); a 4-player view's v.seat is my game seat.
const engines={2:engine(),3:engine(3)},models={2:onlineModel(engines[2]),3:onlineModel(engines[3])}
const engineFor=n=>engines[n===2?2:3],modelFor=n=>models[n===2?2:3]
let e=engines[2],model=models[2],size=2
const policy=pointPolicy(),sounds=createGameSound()
mountGameBoard($('game-board'))
const msg=(s)=>{$('notice').textContent=s}
const show=name=>{syncEmotes(name==='match');if(name!=='match')$('achievements-open').disabled=false;for(const id of ['lobby','waiting','match'])$(id).hidden=id!==name;document.body.classList.toggle('in-match',name==='match');const p=name==='match'?$('online-side'):document.querySelector('.online-shell');if($('notice').parentElement!==p)p.append($('notice'))}
const storageKey='moonlit-online-session-v27'
let emoteUI=null
let api,art,board,picker,skin='classic',classicAvailable=true,pendingSkin=null,roomCode=null,room=null,seat=null,view=null,match=null,busy=false,working=false,connected=false,unsubs=[],clearPresence=null,pendingCommands={},lastPublish=-1,presenceMap={},absentSince={},waitingSince=0,lastRefresh=0,autoPoll=0,actionPending=0,fillRequested=false,observer=null
let presenceLoaded=false,peerLostAt=0,remoteClosed=null,closingRemote=false,lastExitRev=-1
let resultStage=null,resultTimer=null,refreshEndReport=false
let achievementStorage;try{achievementStorage=window.localStorage}catch{}
const achievementUI=createAchievementUI({storage:achievementStorage,onOpen:()=>!view||view.phase==='end'&&resultStage==='settlement'})

const resetResult=()=>{clearTimeout(resultTimer);resultTimer=null;resultStage=null;refreshEndReport=false}
const terminated=()=>!!(remoteClosed||view?.departure)
function syncEmotes(active=!$('match').hidden){
 emoteUI?.sync({api,code:roomCode,room,seat,connected,active:active&&!!view&&!terminated()&&!closingRemote})
}
const exitMatch=()=>seat===0&&!remoteClosed?exit():leaveLocal("대기실로 돌아왔습니다.")
let queueOpen=null,autoFillAt=0,viewUnsub=null,queueWorking=false,queueRetryAt=0
let presented=null,motion=null,motionBusy=false,presentationQueue=[],presentationGeneration=0,leadPicker=null
const ruleKeys={2:'moonlit-rules-v10',3:'moonlit-gostop-rules-v18',4:'moonlit-four-rules-v19'}
function savedRules(n){try{return engineFor(n).options(JSON.parse(localStorage.getItem(ruleKeys[n])||'{}'))}catch{return engineFor(n).options()}}
function savedSale(){try{const c=JSON.parse(localStorage.getItem('moonlit-sale-v19')||'{}');return {brightPrice:[1,2,3].includes(c.brightPrice)?c.brightPrice:1,sellDouble:c.sellDouble!==false}}catch{return {brightPrice:1,sellDouble:true}}}
let rules=savedRules(2)
try{$('nickname').value=localStorage.getItem('moonlit-online-nick')||''}catch{}
const lobbySize=()=>[3,4].includes(Number($('room-size').value))?Number($('room-size').value):2
const requestedMode=new URLSearchParams(location.search).get('mode')
if(requestedMode==='gostop'||requestedMode==='four')$('room-size').value=requestedMode==='four'?'4':'3'
function mountHostRules(){
 const n=lobbySize();$('auto-mode').textContent=modeName(n)+' 자동 매칭';mountRuleSettings($('host-rules'),n>2);fillRuleSettings($('host-rules'),savedRules(n))
 if(n===4){const sale=savedSale(),f=document.createElement('fieldset');f.innerHTML='<legend>광팔기</legend><label class="setting-select">광 1장당 각 지급<select id="host-bright-price"><option value="1">1P</option><option value="2">2P</option><option value="3">3P</option></select></label><label class="rule"><span>쌍피도 판매<small>1장당 각각 1P</small></span><input id="host-sell-double" type="checkbox"></label>';$('host-rules').prepend(f);$('host-bright-price').value=String(sale.brightPrice);$('host-sell-double').checked=sale.sellDouble}
 $('room-rules-summary').textContent=n===4?'친구 대전 규칙 · 4인 고스톱':n===3?'친구 대전 규칙 · 3인 고스톱':'친구 대전 규칙'
}
mountHostRules();$('room-size').onchange=mountHostRules
// 4-player rooms carry the bright-selling options next to the rules (options() ignores them).
function selectedRules(){const n=lobbySize(),r=engineFor(n).options(readRuleSettings($('host-rules'),engineFor(n).defaults));return n===4?{...r,sale:{brightPrice:Number($('host-bright-price').value),sellDouble:$('host-sell-double').checked}}:r}
function nickname(){const n=$('nickname').value.trim().slice(0,20);if(!n)throw Error('닉네임을 입력해 주세요.');try{localStorage.setItem('moonlit-online-nick',n)}catch{}return n}
const enable=()=>{for(const id of ['auto','create','join','room-size'])$(id).disabled=!api||!connected||working||!!roomCode}
const saveRoom=()=>{try{if(roomCode)sessionStorage.setItem(storageKey,JSON.stringify({code:roomCode,uid:api.uid,match:seat===0?match:null}));else sessionStorage.removeItem(storageKey)}catch{}}
function btn(text,fn,parent=$('buttons'),disabled=false){const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.onclick=fn;parent.append(b);return b}
const showPointReport=pointReport()
const uidOf=i=>i===0?room?.host:room?.[guestSlots[i-1]]?.uid
function names(v=presented||view){
 if(v?.players)return v.players.map(p=>p.name)
 return [room?.name||'상대',room?.guest?.name||'상대']
}
// Points and records by player (identity). 4-player views carry them in v.table because
// v.balance there follows the three game seats.
// Point report from my perspective. 3/4 players reuse the offline 고스톱 statement,
// rotated so that index 0 is always "나".
function report(){
 if(!view||seat===null||motionBusy||['lead','join'].includes(view.phase)||view.phase==='end'&&resultStage!=='settlement')return
 const v=view,T=tableOf(v,names(v)),i=T.me,n=T.balance.length
 const next=terminated()?exitMatch:v.phase==='end'&&!v.ready[i]&&connected&&!peerLostAt?()=>terminated()?exitMatch():send({type:'ready'}):null
 const nextLabel=terminated()?'대기실로 돌아가기':v.matchOver?'100P로 재대결':'다음 판 준비'
 const message=v.departure?(v.departure.player===i?'내가':'상대가')+(v.departure.duringRound?' 기권하여 대전이 종료되었습니다.':' 나가 기존 결산을 유지한 채 대전이 종료되었습니다.'):remoteClosed||null
 if(v.phase==='end')$('buttons').replaceChildren()
 if(n===2){const j=1-i;showPointReport({row:v.phase==='end'&&v.rows?.[0]?.kind==='round'?policy.perspective(v.rows[0],i,names()[j]):null,mine:v.balance[i],count:[v.count[i],v.count[j],v.count[2]],rows:(v.rows||[]).map(r=>policy.perspective(r,i,names()[j])),other:names()[j],saved:true,next,nextLabel,message});if(v.phase==='end')achievementUI.reportNotice($('history'));return}
 const rot=a=>a.slice(i).concat(a.slice(0,i)),idx=k=>k==null?null:(k-i+n)%n
 const rows=T.rows.map(r=>({...r,names:r.names?rot(r.names).map((n,k)=>k===0?'나':n):undefined,spectator:r.sitter===i,sitter:idx(r.sitter),winner:idx(r.winner),before:rot(r.before),after:rot(r.after),delta:r.after[i]-r.before[i],details:(r.details||[]).map(p=>({...p,payer:idx(p.payer),seat:idx(p.seat)}))}))
 const {wins,draws,losses,spectated}=tally(v),list=rot(T.names);list[0]='나'
 gostopPointReport({row:v.phase==='end'&&rows[0]?.kind==='round'?rows[0]:null,data:{balance:rot(T.balance),count:[wins,losses,draws],rows,spectated},names:list,seats:n,saved:true,next,nextLabel,message,reset:null})
 if(v.phase==='end')achievementUI.reportNotice($('history'))
}
$('record').onclick=report
// 4-player join phase: the two players after the dealer choose to play or sit out.
function renderRoster(){
 const el=$('match-reservations');if(!el)return
 const count=reservationCount(room),vacancies=room?size-1-guestCount(room):0
 el.hidden=!liveJoin(room)||(!count&&!vacancies)
 el.textContent=[count?'다음 판 예약 '+count+'명':'',vacancies?'AI 빈자리 '+vacancies+'명':''].filter(Boolean).join(' · ')
}
function renderJoin(v,locked){
 emoteUI?.layout(null);show('match');$('match-round').textContent=v.round+'판 · 온라인 4인 고스톱';$('match-code').textContent='방 '+roomCode;renderRoster()
 const j=v.join,name=id=>id===v.me?'나':v.players[id]?.name||'플레이어',dlg=$('four-join'),body=$('four-join-body'),actions=$('four-join-actions')
 body.replaceChildren();actions.replaceChildren()
 const list=document.createElement('ol');list.className='four-join-order'
 j.order.forEach((id,k)=>{
  const li=document.createElement('li'),c=j.choices[id]
  li.textContent=(k+1)+' · '+name(id)+' · '+(k===0?'선 · 참가':c==='join'?'참가':c==='sit'?'포기':c==='must'?'참가 (연속 포기 불가)':j.asking===id?'결정 중…':k===3?'둘 다 참가하면 광을 팝니다':'대기')
  if(j.asking===id)li.className='asking';list.append(li)
 })
 const hand=document.createElement('div');hand.className='row four-join-cards';hand.innerHTML=j.hand.map(c=>board.card(c)).join('')
 const field=document.createElement('div');field.className='row four-join-cards';field.innerHTML=board.card(j.fieldTop)+'<span class="card deal-back" aria-label="뒤집힌 패"></span>'.repeat(Math.max(0,j.fieldCount-1))
 const h=t=>{const p=document.createElement('p');p.className='four-join-label';p.textContent=t;return p}
 body.append(list,h('바닥 공개패'),field,h('내 손패 (7장)'),hand)
 if(j.asking===v.me){
  const note=h('참가하지 않으면 이번 판을 관전합니다. 자진 포기는 광값을 받지 않습니다.');actions.append(note)
  btn('참가',()=>send({type:'join'}),actions,!connected||locked||Date.now()<actionPending);btn('포기',()=>send({type:'sit'}),actions,!connected||locked||Date.now()<actionPending)
 }else actions.append(h(j.asking!=null?name(j.asking)+' 결정을 기다리는 중…':'곧 시작합니다'))
 btn('나가기',()=>$('exit').click(),actions)
 $('four-join-title').textContent='4인 고스톱 · 참가 여부'
 if(!dlg.open)dlg.showModal()
 $('record').textContent=(t=>t.wins+'승 '+t.losses+'패 '+t.draws+'무 · 관전 '+t.spectated+' · 포인트 내역')(tally(v))
}
function renderLead(v,locked){
 emoteUI?.layout(null);show('match');$('match-round').textContent=v.round+'판 · '+modeName(size);$('match-code').textContent='방 '+roomCode;renderRoster()
 renderRoundResult($('round-result'),null)
 if($('four-join').open)$('four-join').close()
 if($('box').open)$('box').close()
 if(!leadPicker)leadPicker=createLeadPicker({onPick:(slot,drawId)=>send({type:'lead-pick',slot,drawId}),onExit:()=>$('exit').click()})
 leadPicker.render(v.leadSelection,{names:names(v),self:seat,locked:locked||!connected||Date.now()<actionPending,deadline:v.deadline})
}
function render(v=presented||view,locked=false){
 if(!v||!room||motionBusy&&arguments.length===0)return
 if(v.phase!=='end'&&!motionBusy)resetResult()
 if(v.phase==='end'&&!motionBusy&&!locked&&!resultStage){
  resultStage='outcome';achievementUI.flush()
  resultTimer=setTimeout(()=>{
   if(resultStage!=='outcome'||presented?.phase!=='end')return
   resultStage='settlement';render();report()
  },1500)
 }
 locked=locked||terminated()||!!peerLostAt
 $('record').disabled=v.phase==='end'&&resultStage!=='settlement'
 $('achievements-open').disabled=v.phase!=='end'||resultStage!=='settlement'
 if(v.phase==='lead'){renderLead(v,locked);return}
 leadPicker?.close()
 if(v.phase==='join'){renderRoundResult($('round-result'),null);renderJoin(v,locked);return}
 if($('four-join').open)$('four-join').close()
 const i=v.seat,me=v.me??v.seat,n=v.handCounts.length,who=k=>k===i&&!v.spectator?'나':names(v)[k]||'상대',own=!v.spectator&&v.actor===i&&Date.now()>actionPending,can=own&&connected&&!locked
 const T=v.table,saleRow=T?.price?T.rows?.find(r=>r.n===v.round&&r.kind==='sell'&&r.winner===T.sitter):null,saleGain=saleRow?saleRow.after[T.sitter]-saleRow.before[T.sitter]:T?.sold===0?0:null
 const sitInfo=T&&T.sitter!=null?' · '+(T.sitter===me?'나':T.names[T.sitter])+' '+(T.forced?(T.sold?'광팔기 '+T.sold+'장'+(saleGain!=null?' · +'+saleGain+'P 획득':''):'광팔기 대상 · 판매할 패 없음'):'자진 포기 · 보상 없음'):''
 show('match');$('match-round').textContent=v.round+'판 · '+(T?'온라인 4인 고스톱':n===3?'온라인 3인 고스톱':'온라인 맞고')+sitInfo;$('match-code').textContent='방 '+roomCode;renderRoster()
 board.render(v,{names:names(v),difficulty:v.players?v.players.map(p=>p.ai&&p.level!=null?p.level:null):null,locked:!can,onReport:report})
 if(v.spectator)$('hand').innerHTML='<span class="spectator-hand">이번 판은 관전 중입니다</span>'
 $('buttons').replaceChildren()
 // Status text follows the real turn; 'own' only gates input while a command is in flight.
 const mine=!v.spectator&&v.actor===i,other=n===2?'상대':who(v.actor)
 const resultRow=(T?.rows||v.rows)?.[0]
 const delta=resultRow?.kind==='round'&&Array.isArray(resultRow.after)?resultRow.after[me]-resultRow.before[me]:null
 renderRoundResult($('round-result'),v.phase==='end'&&resultStage==='outcome'?roundResult({winner:v.winner,me:i,names:names(v),spectator:!!v.spectator,delta,round:v.round,final:v.matchOver,saleEnded:v.result==='광팔기 · 포인트 소진'}):null)
 if(v.phase==='end'){
  const ready=v.ready[me],count=v.ready.filter(Boolean).length,people=v.ready.length
  if(resultStage==='settlement'&&!$('box').open){
   if(terminated())btn('결산 확인 · 대전 종료',report)
   else if(ready)btn(people===2?'상대 응답 대기':'다른 플레이어 대기',()=>{},$('buttons'),true)
   else btn('결산 확인',report)
  }
  $('status').textContent=v.result+(terminated()?' · 대전 종료':people===2?(v.ready[1-me]?' · 상대 준비 완료':''):' · 준비 '+count+'/'+people)
 }
 else if(v.phase==='deal')$('status').textContent='패를 나누는 중…'
 else if(v.phase==='motion')$('status').textContent='패 이동 중…'
 else if(v.phase==='play'){if(can)for(const a of v.actions.filter(a=>a.type!=='bomb-draw')){const b=btn(a.month+'월 '+(a.type==='bomb'?'폭탄':'흔들기'),()=>picker.open(a));b.className='special-action';b.setAttribute('aria-haspopup','dialog')}$('status').textContent=mine?'내 차례':other+' 차례'}
 else if(v.phase==='pick')$('status').textContent=mine?'같은 월 바닥패 중 한 장 선택':(n===2?'상대가 패를 선택하는 중':other+' · 패 선택 중')
 else if(v.phase==='go'){if(can){btn('고',()=>send({type:'go'}));btn('스톱',()=>send({type:'stop'}))}$('status').textContent=mine?'고 또는 스톱 선택':(n===2?'상대가 고/스톱을 선택하는 중':other+' · 고/스톱 선택 중')}
 else if(v.phase==='total'){if(can){btn('총통 승리',()=>send({type:'total-stop'}));btn('계속 ×4',()=>send({type:'total-continue'}))}$('status').textContent=mine?'총통 · 선택하세요':other+' 총통'}
 else if(v.phase==='gukjin'){if(can){btn('열끗 유지',()=>send({type:'gukjin-animal'}));btn('쌍피 전환',()=>send({type:'gukjin-pip'}))}$('status').textContent=mine?'국진 용도 선택':other+' 국진 선택 중'}
 $('log').textContent=v.event||''
 if(remoteClosed&&v.phase!=='end'){
  $('status').textContent=remoteClosed;$('buttons').replaceChildren();btn('대기실로 돌아가기',exitMatch)
 }else if(peerLostAt&&!terminated())$('status').textContent='상대 연결 복구 대기 중'
 if(v.departure){const d=v.departure;msg((d.player===me?'내가':names(v)[d.player]||'상대')+(d.reason==='disconnect'?' 연결 끊김으로':' 나가서')+(d.duringRound?' 기권 처리되었습니다.':' 대전을 종료했습니다.'))}
 if(v.phase!=='end'&&v.carry)$('status').textContent+=' · 나가리 ×'+2**v.carry
 const {wins,draws,losses,spectated}=tally(v)
 $('record').textContent=wins+'승 '+losses+'패 '+draws+'무'+(T?' · 관전 '+spectated:'')+' · 포인트 내역'
 board.fitCards();emoteUI?.layout(v)
}
// Snapshots may arrive during a previous animation. Keep the input locked until
// the latest revision is presented, and never replay the same revision on refresh.
function accept(next){
 if(!next||view&&next.rev<view.rev)return
 if(view&&next.rev===view.rev){if(!motionBusy)render();return}
 picker?.cancel()
 if(next.lastExit&&next.lastExit.rev>lastExitRev){lastExitRev=next.lastExit.rev;msg(next.lastExit.name+'님이 '+(next.lastExit.reason==='disconnect'?'연결이 끊겨':'나가서')+' AI가 이어서 플레이합니다.')}
 if(view&&(next.round!==view.round||view.phase==='end'&&next.phase!=='end')){
  resetResult();achievementUI.beginRound();if($('box').open)$('box').close()
 }
 if(next.departure&&!view?.departure&&resultStage==='settlement')refreshEndReport=true
 if(next.phase!=='end')achievementUI.close()
 if(next.achievement&&roomCode&&room)achievementUI.record({...next.achievement,online:true},'online:'+roomCode+':'+room.created+':'+(next.me??next.seat)+':'+next.achievement.serial)
 view=next;actionPending=0;syncEmotes()
 if(!presented&&!motionBusy&&next.rev!==0&&!next.entry){applyQueuedSkin(null,next);presented=next;render();return}
 presentationQueue.push(next);drainPresentation()
}
function applyQueuedSkin(previous,next){
 if(pendingSkin===null||previous&&previous.round===next.round&&!(previous.phase==='end'&&next.phase!=='end'))return
 skin=pendingSkin;pendingSkin=null;updateCardSkinSelect($('card-skin'),skin,classicAvailable)
}
function queueSkin(value){
 const selected=normalizeCardSkin(value,classicAvailable)
 if(view||motionBusy)pendingSkin=selected
 else{skin=selected;pendingSkin=null}
 updateCardSkinSelect($('card-skin'),selected,classicAvailable)
}
async function drainPresentation(){
 if(motionBusy)return
 const token=presentationGeneration;motionBusy=true
 try{
  while(presentationQueue.length&&token===presentationGeneration){
   const next=presentationQueue.shift();applyQueuedSkin(presented,next)
   if(next.phase!=='lead')leadPicker?.close()
   try{if(motion)await motion.run(presented,next,(v,locked)=>{if(token===presentationGeneration)render(v,locked||presentationQueue.length>0)})
    else render(next,true)
   }catch{if(token===presentationGeneration)render(next,true)}
   if(token!==presentationGeneration)return
   presented=next
  }
 }finally{
  if(token===presentationGeneration){motionBusy=false;render();if(refreshEndReport){refreshEndReport=false;report()}}
 }
}
// Human seats that still receive snapshots (AI seats and players who left do not).
function viewers(m){
 const n=m.players?m.players.length:m.balance?.length||m.s.hand.length,out=[]
 for(let i=0;i<n;i++){if(m.players?.[i]?.ai||pendingAt(room,i)||guestAt(room,i)?.leaving)continue;const uid=uidOf(i);if(uid)out.push([i,uid])}
 return out
}
async function publish(){
 if(!match||seat!==0||!connected)return
 if(size===2&&!room?.guest)return
 const code=roomCode,m=match,first=lastPublish<0;saveRoom()
 const build=()=>{const views={};for(const [i,id] of viewers(m))views['views/'+code+'/'+id]={rev:m.rev,payload:JSON.stringify(model.snapshot(m,i))};return views}
 let views=build()
 try{await api.patch(views)}catch(err){
  const latest=await api.read('rooms/'+code)
  if(!latest||latest.host!==api.uid||roomCode!==code)throw err
  room=latest;views=build();await api.patch(views)
 }
 lastPublish=m.rev
 if(roomCode===code){accept(JSON.parse(views['views/'+code+'/'+api.uid].payload));if(first)msg('대전이 시작되었습니다.')}
}
async function hostAction(actor,a,expected){
 if(!match||seat!==0||busy||!connected||room?.status==='advancing'||lastPublish!==match.rev||expected!==match.rev)return
 if(!model.apply(match,actor,a))return
 busy=true;try{await publish()}catch(err){msg('동기화 실패 · 연결을 다시 확인합니다. '+err.message)}finally{busy=false}
}
// Ready and same-draw lead selections may share a revision; normal turn actions cannot.
async function processCommands(onlyLeave=false){
 if(!match||busy||lastPublish!==match.rev)return false
 const commands=Object.fromEntries(Object.entries(pendingCommands).filter(([,c])=>{
  if(!onlyLeave)return true
  try{return JSON.parse(c.action).type==='leave'}catch{return false}
 })), {applied,uids}=applyGuestBatch(model,match,room,commands)
 for(const uid of uids)if(pendingCommands[uid]===commands[uid])delete pendingCommands[uid]
 if(!applied)return false
 busy=true;try{await publish()}catch{}finally{busy=false}
 return true
}
async function send(a){
 sounds.unlockAudio()
 if(!view||!roomCode||!connected||terminated()||peerLostAt||motionBusy||presented?.rev!==view.rev||Date.now()<actionPending||a.type==='ready'&&resultStage!=='settlement')return
 if(seat===0){
  if(a.type==='lead-pick'){
   // Put the host's click in the same ordered queue, even while publishing another claim.
   // A guest command already observed by the host gets priority over a later host click.
   if(match?.leadSelection?.drawId!==a.drawId)return
   const uid=api.uid
   delete pendingCommands[uid]
   pendingCommands[uid]={rev:view.rev,action:JSON.stringify(a),local:true}
   actionPending=Date.now()+1500;render()
   await processCommands();return
  }
  await hostAction(0,a,view.rev);return
 }
 actionPending=Date.now()+1500;render()
 try{await api.write('commands/'+roomCode+'/'+api.uid,{rev:view.rev,action:JSON.stringify(a)})}catch(err){msg(a.type==='lead-pick'?'선택 상태가 바뀌었어요. 남은 패를 다시 골라 주세요.':'행동 전송 실패: '+err.message);actionPending=0;render()}
}
// Host selects distinct AI rivals and difficulty for empty seats.
const aiIds=characterOrder,levelNames=['하수','중수','고수'],levelKey='moonlit-online-ai-levels-v26',choiceKey='moonlit-online-ai-slots-v32'
let aiLevels={},aiChoices={};try{const raw=JSON.parse(localStorage.getItem(levelKey)||'{}');for(const id of aiIds)if([0,1,2].includes(raw[id]))aiLevels[id]=raw[id];const choices=JSON.parse(localStorage.getItem(choiceKey)||'{}');for(const k of ['guest','guest2','guest3'])if(aiIds.includes(choices[k]))aiChoices[k]=choices[k]}catch{}
const aiLevel=id=>aiLevels[id]??1
function tableSeats(r=room){
 const slots=slotsOf(r),assigned={},used=new Set()
 for(const k of slots){if(r[k]&&!r[k].pending)continue;const id=aiChoices[k];if(aiIds.includes(id)&&!used.has(id)){assigned[k]=id;used.add(id)}}
 return [{name:r.name},...slots.map(k=>{if(r[k]&&!r[k].pending)return {name:r[k].name};const id=assigned[k]||aiIds.find(x=>!used.has(x));used.add(id);return {name:characterCatalog[id].short+' (AI)',ai:true,aiId:id,slot:k}})]
}
function tablePlayers(r){return tableSeats(r).map(p=>p.ai?{name:p.name,ai:true,level:aiLevel(p.aiId),strategy:characterCatalog[p.aiId].strategy}:{name:p.name})}
async function startHost(){
 if(match||busy||working||autoPoll||seat!==0||room?.status!=='waiting'||!connected)return
 if(size===2?!room.guest:!(full(room)||fillRequested))return
 const code=roomCode,allowFill=size>2&&fillRequested&&(!room||room.mode!=='auto'||guestCount(room)>0)
 let locked=false
 busy=true
 try{
  // Read after the server locks the roster: a guest can cancel or join right before start.
  const latest=await api.read('rooms/'+code)
  if(latest?.status!=='waiting'||(!full(latest)&&(!allowFill||latest.mode==='auto'&&!guestCount(latest))))return
  const lock=liveJoin(latest)?'advancing':'playing'
  await api.write('rooms/'+code+'/status',lock);locked=true
  const roster=await api.read('rooms/'+code)
  if(!roster||roster.status!==lock)throw Error('방 상태가 변경되었습니다.')
  room=roster
  if(!full(roster)&&(!allowFill||roster.mode==='auto'&&!guestCount(roster))){
   await api.write('rooms/'+code+'/status','waiting');locked=false
   msg('참가자가 나갔습니다. 다시 기다립니다.');return
  }
  const raw=JSON.parse(roster.rules),r=e.options(raw)
  match=size===2?model.create(r,Date.now(),null,{interactiveLead:true}):model.create(r,Date.now(),tablePlayers(roster),{sale:raw.sale,deferNext:liveJoin(roster),interactiveLead:true})
  if(liveJoin(roster)){match.transition={promotions:[]};saveRoom();await finishTransition(code)}
  else{saveRoom();if(roster.mode==='auto')try{await api.clearWait(size);queueOpen=false}catch{};await publish()}
  msg('대전이 시작되었습니다.')
 }catch(err){
  if(locked&&!match)try{await api.write('rooms/'+code+'/status','waiting')}catch{}
  msg('대전 시작 실패: '+err.message)
 }finally{busy=false;fillRequested=false;autoFillAt=0;if(!match&&!view&&room?.status==='waiting')waiting()}
}
async function finishTransition(code){
 // The prepared model, revision and exact promotion plan are saved before this atomic write.
 // If refresh happens after the write, the playing roster already confirms activation.
 const latest=await api.read('rooms/'+code)
 if(!latest||latest.host!==api.uid||!match?.transition)throw Error('다음 판 상태를 확인하지 못했습니다.')
 if(latest.status==='advancing')await api.activate(code,match.transition.promotions)
 else if(latest.status!=='playing')throw Error('방 상태가 변경되었습니다.')
 const activated=await api.read('rooms/'+code)
 if(!activated||activated.status!=='playing')throw Error('다음 판을 열지 못했습니다.')
 room=activated
 for(const p of match.transition.promotions)if(room[p.slot]?.uid!==p.uid||room[p.slot]?.pending)throw Error('예약자 활성화가 일치하지 않습니다.')
 delete match.transition;saveRoom();await publish()
}
async function advanceHost(){
 if(!match?.deferNext||busy||working||!connected||seat!==0)return false
 const ready=!match.join&&match.s?.phase==='end'&&match.ready.every(Boolean)
 if(!match.transition&&!ready)return false
 busy=true;const code=roomCode
 try{
  if(!match.transition){
   let roster=await api.read('rooms/'+code)
   if(roster?.status==='playing'){await api.write('rooms/'+code+'/status','advancing');roster=await api.read('rooms/'+code)}
   if(roster?.status!=='advancing')throw Error('다음 판 준비 상태가 아닙니다.')
   room=roster
   const promotions=pendingPromotions(roster,match)
   if(!model.advance(match,promotions))throw Error('다음 판을 준비하지 못했습니다.')
   match.transition={promotions};saveRoom()
  }
  await finishTransition(code);return true
 }catch(err){msg('다음 판 준비 중 · '+err.message);return true}
 finally{busy=false}
}
function syncAutoFill(){
 autoFillAt=autoFillDeadline(room,autoFillAt)
 const el=$('auto-fill-countdown');if(!el)return;el.hidden=!autoFillAt
 const seconds=Math.max(0,Math.ceil((autoFillAt-Date.now())/1000))
 el.textContent=autoFillAt?(seat===0?seconds+'초 후 AI 충원 시작':'방장이 인원 대기 후 AI로 빈자리를 채워요.'):''
}
function waiting(){
 show('waiting');$('invite-code').textContent=roomCode||''
 const auto=room?.mode==='auto',n=roomSize(room),pending=pendingAt(room,seat),starting=room?.status==='advancing'||room?.status==='playing'
 $('waiting-title').textContent=modeName(n)+(auto?' · 자동 매칭 중':' · 참가자를 기다리는 중')
 $('waiting-message').textContent=auto?(n>2?'같은 인원으로 매칭하는 플레이어를 기다려요. '+(guestCount(room)+1)+'/'+n+'명 참가 · '+(liveJoin(room)?'2명 이상 모이면 15초 후 AI를 충원해요.':'방장이 AI로 빈자리를 채울 수 있어요.'):'다른 플레이어가 접속하면 자동으로 시작돼요.'):n>2?'방 코드를 친구에게 전달해 주세요. 빈자리는 AI로 채워서 바로 시작할 수도 있어요.':'방 코드를 친구에게 전달해 주세요.'
 if(pending){
  $('waiting-title').textContent=modeName(n)+' · 다음 판 참가 예약'
  $('waiting-message').textContent='현재 판이 끝날 때까지 기다려 주세요. 다음 판부터 AI 자리를 인수합니다. 자리의 포인트는 승계하고 개인 전적은 새로 시작합니다.'
 }else if(starting){
  $('waiting-title').textContent=modeName(n)+' · 시작 준비 중'
  $('waiting-message').textContent='참가자와 게임 상태를 동기화하고 있습니다.'
 }
 const list=$('waiting-players');list.replaceChildren()
 if(n>2&&room){
  const seating=tableSeats();seating.forEach((p,i)=>{
   const li=document.createElement('li'),label=document.createElement('span');li.className=p.ai?'empty':'filled'
   const reservation=guestAt(room,i)?.pending
   label.textContent=(i===0?'방장 · ':'')+(reservation?'예약 · '+guestAt(room,i).name:p.ai?(room.status==='waiting'?'AI 자리 · '+p.name:'빈 AI 자리'):p.name);li.append(label)
   // Only the host decides how strong the AI filling an empty seat plays.
   if(p.ai&&seat===0&&room.status==='waiting'){
    const rival=document.createElement('select');rival.setAttribute('aria-label','AI 캐릭터 선택');for(const id of aiIds)if(id===p.aiId||!seating.some(x=>x.aiId===id))rival.add(new Option(characterCatalog[id].short+' · '+characterCatalog[id].strategyLabel,id));rival.value=p.aiId;rival.onchange=()=>{for(const x of seating)if(x.ai)aiChoices[x.slot]=x.aiId;aiChoices[p.slot]=rival.value;try{localStorage.setItem(choiceKey,JSON.stringify(aiChoices))}catch{}waiting()};li.append(rival)
    const sel=document.createElement('select');sel.setAttribute('aria-label',p.name+' 실력');levelNames.forEach((t,k)=>sel.add(new Option('실력 · '+t,String(k))));sel.value=String(aiLevel(p.aiId));sel.onchange=()=>{aiLevels[p.aiId]=Number(sel.value);try{localStorage.setItem(levelKey,JSON.stringify(aiLevels))}catch{}};li.append(sel)}
   list.append(li)
  })
 }
 list.hidden=n===2
 const fill=$('fill-start');fill.hidden=!(room?.status==='waiting'&&seat===0&&n>2&&(!auto||guestCount(room)>0));fill.disabled=busy||fillRequested||!connected;syncAutoFill();$('cancel').textContent=pending?'참가 예약 취소':'대기 취소'
}
async function detach(){
 emoteUI?.reset()
 const old=clearPresence;clearPresence=null;if(viewUnsub){viewUnsub();viewUnsub=null;}for(const f of unsubs.splice(0))f()
 if(old)try{await old(connected)}catch{}
}
function setSize(n){
 if(n===size&&board)return
 motion?.cancel();motion=null
 size=n;e=engineFor(n);model=modelFor(n)
 mountGameBoard($('game-board'),n===2?2:3);document.body.classList.toggle('gostop-mode',n>2)
 if(art)bindBoard()
}
async function leaveLocal(message){
 achievementUI.close();achievementUI.flush();achievementUI.beginRound()
 await detach();resetResult();remoteClosed=null;closingRemote=false;presenceLoaded=false;peerLostAt=0;lastExitRev=-1;picker?.cancel();leadPicker?.close();if($('box').open)$('box').close();if($('four-join').open)$('four-join').close();presentationGeneration++;presentationQueue=[];motion?.cancel();renderRoundResult($('round-result'),null);motionBusy=false;presented=null;roomCode=null;room=null;seat=null;view=null;match=null;pendingCommands={};presenceMap={};lastPublish=-1;actionPending=0;absentSince={};fillRequested=false;autoFillAt=0;queueOpen=null;setSize(2);saveRoom();applyQueuedSkin(null,null);show('lobby');enable();msg(message||'대기실로 돌아왔습니다.')
}
async function closeRemote(message,fetchFinal=false){
 if(closingRemote||remoteClosed||!roomCode)return
 closingRemote=true;const code=roomCode
 if(fetchFinal&&seat!==0){
  try{const val=await api.read('views/'+code+'/'+api.uid);if(val&&roomCode===code){const v=JSON.parse(val.payload);if(v.rev===val.rev&&(v.me??v.seat)===seat)accept(v)}}catch{}
 }
 if(roomCode!==code)return
 if(!view||['lead','join'].includes(view.phase)){await leaveLocal(message);return}
 remoteClosed=message;peerLostAt=0;picker?.cancel();leadPicker?.close()
 if($('four-join').open)$('four-join').close()
 if($('box').open)$('box').close()
 await detach()
 if(roomCode!==code)return
 msg(message);render()
 if(!motionBusy&&view.phase==='end'&&resultStage==='settlement')report()
}
function subscribeView(code){
 if(viewUnsub||seat===0||seat===null||pendingAt(room,seat)||guestAt(room,seat)?.leaving)return
 viewUnsub=api.listen('views/'+code+'/'+api.uid,val=>{
  if(roomCode!==code||!val||remoteClosed||pendingAt(room,seat))return
  try{const v=JSON.parse(val.payload);if((v.me??v.seat)!==seat||v.rev!==val.rev)return;const first=!view;accept(v);if(first&&!v.departure&&!v.lastExit)msg(size===2?'상대와 연결되었습니다.':'대전에 연결되었습니다.')}catch{msg('대전 데이터 읽기 오류')}
 },err=>{if(roomCode===code&&!guestAt(room,seat)?.leaving)msg('대전 데이터 접근 실패: '+err.message)})
}
async function syncQueue(force=false){
 if(seat!==0||!connected||!roomCode||room?.mode!=='auto'||queueWorking||(!force&&Date.now()<queueRetryAt)||['switching','advancing'].includes(room.status))return
 const code=roomCode,n=size,wanted=queueWanted(room)
 if(!force&&wanted===queueOpen&&(!wanted||Date.now()-lastRefresh<90000))return
 queueWorking=true
 try{if(wanted)await api.publishWait(code,n);else await api.clearWait(n);if(roomCode===code){queueOpen=wanted;lastRefresh=Date.now();queueRetryAt=0}}
 catch(err){queueRetryAt=Date.now()+5000;throw err}
 finally{queueWorking=false}
}
async function attach(code,restored=null){
 const r=await api.read('rooms/'+code)
 if(!r||r.status==='ended')throw Error('방이 이미 종료되었습니다.')
 const mySeat=seatOf(r,api.uid)
 if(mySeat===null)throw Error('이 방의 참가자가 아닙니다.')
 setSize(roomSize(r))
 roomCode=code;room=r;seat=mySeat;remoteClosed=null;closingRemote=false;presenceLoaded=false;peerLostAt=0;lastExitRev=-1;resetResult();match=seat===0&&restored?model.restore(restored):null;lastPublish=-1;pendingCommands={};fillRequested=false;queueOpen=null;queueRetryAt=0;autoFillAt=0;waitingSince=Date.now();saveRoom();waiting();enable()
 clearPresence=await api.presence(code)
 unsubs.push(api.listen('rooms/'+code,async val=>{
  if(roomCode!==code)return
  if(!val||val.status==='ended'){if(working&&seat===0)return;await closeRemote(view?.departure?'대전이 종료되었습니다.':'방장이 방을 종료했습니다. 미완료 판은 추가 정산하지 않습니다.',!!val);return}
  if(seatOf(val,api.uid)!==seat){if(!working)await leaveLocal('대기실 참가가 취소되었습니다.');return}
  room=val;syncEmotes()
  if(seat===0&&!match&&val.status==='waiting')await startHost()
  if(roomCode!==code||!room)return
  if(seat!==0)subscribeView(code)
  if(!view)waiting()
  if(view){renderRoster();render()}
 },err=>msg('방 연결 오류: '+err.message)))
 unsubs.push(api.listen('presence/'+code,v=>{presenceMap=v||{};presenceLoaded=true},err=>msg(err.message)))
 if(seat===0){
  if(api.listenCommands)unsubs.push(api.listenCommands(code,(uid,command)=>{
   if(roomCode!==code)return
   delete pendingCommands[uid];if(command)pendingCommands[uid]=command
  },err=>msg(err.message)))
  else unsubs.push(api.listen('commands/'+code,v=>{pendingCommands={...(v||{})}},err=>msg(err.message)))
  if(match){
   if(match.transition){try{await finishTransition(code)}catch(err){msg('다음 판 연결을 복구하는 중 · '+err.message)}}
   else if(room.status==='advancing'&&match.deferNext){await advanceHost()}
   else{if(room.status==='waiting'&&(room.guest||size>2))await api.write('rooms/'+code+'/status','playing');await publish()}
  }else if(room.status==='advancing'&&liveJoin(room)){
   // Initial start lock without a saved deal (e.g. reload after acquiring the lock).
   try{await api.write('rooms/'+code+'/status','waiting')}catch{msg('방장 게임 상태를 복구할 수 없습니다. 방을 나간 뒤 다시 시작해 주세요.')}
  }else if(room.status==='playing'){msg('방장 게임 상태를 복구할 수 없습니다. 방을 나간 뒤 다시 시작해 주세요.')}
  if(room.mode==='auto'){if(match){try{await syncQueue(true)}catch{}}else await syncQueue(true)}
 }else subscribeView(code)
}
async function tryCandidates(name,n){
 const a=await api.candidates(n)
 for(const c of a){try{return await api.join(c.code,name,n)}catch{}}
 return null
}
async function launch(mode){
 sounds.unlockAudio()
 if(working||roomCode)return
 working=true;enable()
 const k=lobbySize();let code=null,created=false
 try{
  const n=nickname()
  if(mode==='join'){code=$('room-code').value.trim().toUpperCase();if(!/^[A-Z0-9]{8}$/.test(code))throw Error('8자리 방 코드를 입력해 주세요.');code=await api.join(code,n)}
  if(mode==='auto')code=await tryCandidates(n,k)
  if(!code){
   const defaults={...engineFor(k).defaults,leadMode:3}
   code=await api.create(n,mode==='auto'?'auto':'private',mode==='auto'?(k===4?{...defaults,sale:{brightPrice:1,sellDouble:true}}:defaults):selectedRules(),k);created=true
  }
  await attach(code);if(!view)msg(pendingAt(room,seat)?'다음 판 참가가 예약되었습니다.':roomSize(room)>2&&!liveJoin(room)?'기존 방식 대기실입니다. V29 규칙 게시 후 새 방에서 자동 AI 충원·참가 예약을 이용할 수 있어요.':'매칭 대기 중입니다.')
 }catch(err){
  if(code&&created){
   if(mode==='auto')try{await api.clearWait(k)}catch{}
   try{await api.cleanup(code,(await api.read('rooms/'+code))||{})}catch{}
  }else if(code)try{await api.leaveWaiting(code)}catch{}
  const reason=k>2&&/permission.denied/i.test(err.message)?'V29 Firebase 규칙을 게시한 뒤 다시 시도해 주세요.':err.message
  if(roomCode)await leaveLocal('대전 연결 실패: '+reason);else msg('대전 연결 실패: '+reason)
 }
 finally{working=false;enable()}
}
async function pollAuto(){
 if(autoPoll||queueWorking||busy||working||seat!==0||!room||room.mode!=='auto'||room.status!=='waiting'||guestCount(room)||match||!connected)return
 autoPoll=Date.now();const code=roomCode
 try{
  const pool=await api.candidates(size),older=pool.filter(x=>x.playing||x.occupied||x.created<room.created||(x.created===room.created&&x.uid<api.uid))
  if(!older.length)return
  // Switch only while still unclaimed; rule rejects the lock if a guest joined first.
  await api.write('rooms/'+code+'/status','switching');await api.clearWait(size);queueOpen=false
  let joined=null
  for(const c of older){try{joined=await api.join(c.code,room.name,size);break}catch{}}
  if(joined){const old=room;await detach();await api.cleanup(code,old);await attach(joined)}
  else{await api.write('rooms/'+code+'/status','waiting');await api.publishWait(code,size);queueOpen=true;lastRefresh=Date.now()}
 }catch(err){if(roomCode===code&&room?.status==='switching'){try{await api.write('rooms/'+code+'/status','waiting');await api.publishWait(code,size)}catch{}}}
 finally{autoPoll=0}
}
async function exit(){
 if(!roomCode||working)return
 if(remoteClosed){await leaveLocal();return}
 if(busy||autoPoll||queueWorking||pendingAt(room,seat)&&room?.status==='advancing'){msg('방 상태를 변경하는 중입니다. 잠시 후 다시 시도해 주세요.');return}
 working=true;let stay=false,closed=false;const code=roomCode,r=room
 try{
  if(!connected){await leaveLocal('연결이 끊겨 대기실로 돌아왔습니다.');return}
  if(seat===0){
   // 1:1 forfeits the round; a 고스톱 table simply closes when the host leaves.
   if(size===2&&match&&!match.departure){
    if(lastPublish!==match.rev)await publish()
    await hostAction(0,{type:'leave'},match.rev)
    if(lastPublish!==match.rev)await publish()
    if(!match.departure||lastPublish!==match.rev)throw Error('기권 결산을 전송하지 못했습니다.')
   }
   if(match&&connected){await api.write('rooms/'+code+'/status','ended');closed=true}
   if(r.mode==='auto')try{await api.clearWait(size)}catch{};await detach();if(match)await new Promise(resolve=>setTimeout(resolve,1200));await api.cleanup(code,(await api.read('rooms/'+code))||r)
  }
  else{
   // Before play, release the slot; after play, let the host process leave or the presence timeout.
   const released=connected&&!view?await api.leaveWaiting(code):false
   if(!released){
    if(liveJoin(r)){
     if(!await api.requestLeave(code)){const latest=await api.read('rooms/'+code);if(latest&&seatOf(latest,api.uid)!==null){stay=true;msg('다음 판 준비 중입니다. 잠시 후 다시 취소해 주세요.')}return}
    }else if(view&&!view.departure){
     let sent=false,error
     for(let attempt=0;attempt<3&&!sent;attempt++){
      try{const latest=await api.read('views/'+code+'/'+api.uid);await api.write('commands/'+code+'/'+api.uid,{rev:latest?.rev??view.rev,action:JSON.stringify({type:'leave'})});sent=true}catch(err){error=err}
     }
     if(!sent)throw error
    }
   }
   await detach()
  }
 }catch(err){stay=!closed;msg('연결 종료 요청 실패 · 잠시 후 다시 시도해 주세요. '+err.message)}
 finally{if(!stay)await leaveLocal('대기실로 돌아왔습니다.');working=false;enable()}
}
$('auto').onclick=()=>launch('auto');$('create').onclick=()=>launch('private');$('join-form').onsubmit=x=>{x.preventDefault();launch('join')}
const confirmExit=()=>terminated()||confirm(!view?'대기 중인 방에서 나갈까요?':size===2?'대전을 종료할까요? 진행 중인 판은 기권 처리되어 남은 포인트가 상대에게 넘어갑니다.':seat===0?'방을 닫을까요? 모든 참가자의 대전이 종료됩니다.':'대전에서 나갈까요? 내 자리는 AI가 이어서 플레이합니다.')
$('cancel').onclick=exit;$('exit').onclick=()=>{if(confirmExit())exit()}
document.querySelector('header .online-back')?.addEventListener('click',async ev=>{
 if(!roomCode)return
 ev.preventDefault();if(!confirmExit())return
 const url=ev.currentTarget.href;await exit();if(!roomCode)location.href=url
})
$('fill-start').onclick=async()=>{if(seat!==0||match||fillRequested)return;fillRequested=true;waiting();await startHost();if(!match){fillRequested=false;waiting()}}
$('four-join').addEventListener('cancel',ev=>ev.preventDefault())
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);msg('방 코드를 복사했습니다.')}catch{msg('방 코드: '+roomCode+' · 직접 복사해 주세요.')}}
let ticks=0
setInterval(async()=>{
 if(!roomCode||!room||remoteClosed)return
 if(view){leadPicker?.tick();const left=Math.max(0,Math.ceil((view.deadline-Date.now())/1000));$('timer').textContent=peerLostAt?'재접속 '+Math.max(0,Math.ceil((60000-Date.now()+peerLostAt)/1000))+'초':view.phase==='end'?'':left+'초';if(actionPending&&Date.now()>actionPending){actionPending=0;render()}}
 if(!connected||!presenceLoaded)return
 if(seat===0&&room.mode==='auto'&&!busy&&!working&&!autoPoll){
  try{await syncQueue()}catch{}
  if(room.status==='waiting'&&!full(room)&&++ticks%6===0)pollAuto()
 }
 if(seat===0&&!match&&room.status==='waiting'){
  if(busy||working||autoPoll)return
  // A closed tab may leave a waiting slot claimed; clear it after the same 60s grace as play.
  for(const slot of slotsOf(room)){
   const uid=room[slot]?.uid
   if(!uid)continue
   if(presenceMap[uid]){delete absentSince[uid];continue}
   absentSince[uid]||=Date.now()
   if(Date.now()-absentSince[uid]>=60000){
    busy=true
    try{await api.releaseAbsent(roomCode,slot,uid)}catch{}finally{busy=false;delete absentSince[uid]}
    return
   }
  }
  syncAutoFill();if(autoFillAt&&Date.now()>=autoFillAt)fillRequested=true
  await startHost();return
 }
 if(seat!==0){
  if(!view&&room.status==='waiting')syncAutoFill()
  if(!presenceMap[room.host]&&(view||pendingAt(room,seat)||room.status==='waiting')&&!terminated()){
   if(!peerLostAt){peerLostAt=Date.now();picker?.cancel();msg('방장 연결이 끊겼습니다. 60초 동안 재접속을 기다립니다.');render()}
   if(Date.now()-peerLostAt>=60000)await closeRemote('방장이 60초 이내 재접속하지 않아 대전을 종료했습니다. 미완료 판은 추가 정산하지 않습니다.')
  }else if(peerLostAt){peerLostAt=0;msg('방장과 다시 연결되었습니다.');render()}
  return
 }
 if(!match||busy||working)return
 if(match.transition||room.status==='advancing'){await advanceHost();return}
 if(lastPublish!==match.rev){busy=true;try{await publish()}catch{}finally{busy=false};return}
 if(match.departure)return
 if(size===2){
  const uid=room.guest?.uid
  if(uid&&!presenceMap[uid]){
   if(await processCommands(true))return
   if(!peerLostAt){peerLostAt=Date.now();picker?.cancel();msg('상대 연결이 끊겼습니다. 60초 동안 재접속을 기다립니다.');render()}
   if(Date.now()-peerLostAt>=60000){peerLostAt=0;await hostAction(1,{type:'leave',reason:'disconnect'},match.rev)}
   return
  }
  if(peerLostAt){
   if(await processCommands(true))return
   match.deadline+=Date.now()-peerLostAt;peerLostAt=0;match.motion=null;match.rev++;busy=true
   try{await publish();msg('상대와 다시 연결되었습니다.')}catch{}finally{busy=false}
   return
  }
 }
 if(await processCommands())return
 if(liveJoin(room)){
  for(const slot of slotsOf(room)){
   const i=guestSlots.indexOf(slot)+1,p=room[slot];if(!p)continue
   const id=p.uid
   if(presenceMap[id])delete absentSince[id];else absentSince[id]||=Date.now()
   const gone=!!p.leaving||(!presenceMap[id]&&Date.now()-absentSince[id]>=60000)
   if(!p.pending&&!match.players?.[i]?.ai&&gone){await hostAction(i,{type:'leave',reason:p.leaving?'leave':'disconnect'},match.rev);return}
   if((p.pending&&gone)||(!p.pending&&match.players?.[i]?.ai)){
    busy=true;try{await api.releasePlaying(roomCode,slot,id);room=await api.read('rooms/'+roomCode)}catch{}finally{busy=false;delete absentSince[id]}
    return
   }
  }
  if(await advanceHost())return
 }
 // Guests who stay disconnected for 60s forfeit (1:1) or hand their seat to the AI (고스톱).
 for(const [k,uid] of viewers(match)){
  if(k===0)continue
  if(presenceMap[uid]){delete absentSince[uid];continue}
  if(size===2)continue
  absentSince[uid]||=Date.now()
  if(Date.now()-absentSince[uid]>=60000){delete absentSince[uid];await hostAction(k,{type:'leave',reason:'disconnect'},match.rev);return}
 }
 if(!match.join&&match.s?.phase==='end')return
 if(model.aiStep(match)){busy=true;try{await publish()}catch{}finally{busy=false};return}
 if(match.deadline<=Date.now()&&model.timeout(match)){busy=true;try{await publish()}catch{}finally{busy=false}}
},500)
// Board element handlers; re-bound whenever the table is remounted for another size.
function bindBoard(){
 board=createBoardUI({e,art,getSkin:()=>skin,getRules:()=>view?.rules||rules})
 motion=onlineMotion({art,cards:e.cards,element:$,sounds,names,score:e.score})
 observer?.disconnect();observer=new ResizeObserver(()=>requestAnimationFrame(()=>{board.fitCards();emoteUI?.layout()}));observer.observe($('hand'));observer.observe($('field'))
 for(const id of ['field','hand'])$(id).onclick=ev=>{
  if(!presented||['join','lead'].includes(presented.phase)||presented.spectator||motionBusy||!connected||terminated()||peerLostAt||presented.rev!==view?.rev||Date.now()<actionPending)return
  if(ev.target.closest('[data-bomb-draw]')){send({type:'bomb-draw'});return}
  const el=ev.target.closest('button[data-id]');if(!el)return
  const cardId=Number(el.dataset.id),c=presented.hand.find(c=>c.id===cardId)
  const action=id==='hand'&&presented.actions.find(a=>a.month===c?.m)
  if(action)picker.open(action,c);else send({type:id==='hand'?'card':'pick',id:cardId})
 }
 for(const [id,pos] of [['me-piles',-1],['ai-piles',0],['ai2-piles',1]]){
  const el=$(id);if(!el)continue
  el.onclick=()=>{if(!presented||presented.phase==='lead'||!board||motionBusy||presented.phase==='end'&&resultStage!=='settlement')return;const k=pileSeat(presented,pos);if(k===null)return;const h=$('history');h.className='';h.replaceChildren();const title=document.createElement('h3');title.textContent=names(presented)[k]+'의 먹은 패';const row=document.createElement('div');row.className='row';row.innerHTML=presented.won[k].map(c=>board.card(c)).join('')||'아직 없어요';h.append(title,row);$('box').showModal()}
  el.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();el.click()}}
 }
}
async function init(){
 if(location.protocol==='file:')return
 try{
  const legacy=await createCardArt(),classicArt=typeof HWATU_CLASSIC==='undefined'?[]:HWATU_CLASSIC
  classicAvailable=hasClassicCardSet(classicArt);skin=readCardSkin('classic',classicAvailable)
  updateCardSkinSelect($('card-skin'),skin,classicAvailable);$('gallery-open').disabled=false
  art=createSkinArt(legacy,classicArt,()=>skin)
  window.addEventListener('storage',event=>{if(event.key===cardSkinKey&&(event.newValue==='classic'||event.newValue==='anime'))queueSkin(event.newValue)})
  bindBoard()
  picker=createSpecialPicker({art,describe:c=>c.m?c.m+'월 '+c.k:'조커 '+(view?.rules||rules).jokerPip+'피',getView:()=>presented,getToken:()=>view?.rev,onChoose:send})
  window.addEventListener('resize',()=>board.fitCards())
  emoteUI=createEmoteUI({button:$('emote-open'),panel:$('emote-panel'),grid:$('emote-grid'),mute:$('emote-mute'),bubbles:$('emote-bubbles'),status:$('emote-status'),storage:achievementStorage})
  const {connect}=await import('./firebase.js?v=38');api=await connect()
  api.listen('.info/connected',v=>{connected=!!v;syncEmotes();enable();if(!v)msg('네트워크 연결을 기다리는 중…');else if(!roomCode)msg('온라인 서비스에 연결되었습니다.');else if(remoteClosed)msg(remoteClosed);else if(seat===0&&room?.mode==='auto'){queueOpen=null}if(view)render();else if(room)waiting()})
  enable();msg('온라인 서비스에 연결되었습니다.')
  let saved;try{saved=JSON.parse(sessionStorage.getItem(storageKey)||'null')}catch{}
  if(saved?.uid===api.uid&&saved.code){try{await attach(saved.code,saved.match)}catch{await leaveLocal('이전 방을 복구하지 못했습니다.')}}
 }catch(err){msg('Firebase 연결 실패: '+err.message+' · 익명 인증과 데이터베이스 규칙을 확인해 주세요.')}
}
$('guide').onclick=()=>{const on=document.body.classList.toggle('show-labels');$('guide').setAttribute('aria-pressed',String(on))}
$('sound').onclick=()=>sounds.toggle($('sound'))
$('gallery-open').onclick=()=>{if(board)showCardGallery({cards:e.cards,card:board.card,cardSkin:skin})}
$('box').addEventListener('close',()=>{if(!$('box').open){$('history').classList.remove('gallery','statement');if(!motionBusy&&view?.phase==='end')render()}})
$('card-skin').value=skin
$('card-skin').onchange=()=>{const selected=normalizeCardSkin($('card-skin').value,classicAvailable);queueSkin(selected);try{localStorage.setItem(cardSkinKey,selected)}catch{}}
init()
