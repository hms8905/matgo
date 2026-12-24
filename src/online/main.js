import {onlineMotion} from './motion.js?v=15.2'
const $=id=>document.getElementById(id)
const e=engine(),model=onlineModel(e)
const msg=(s)=>{$('notice').textContent=s}
const show=name=>{for(const id of ['lobby','waiting','match'])$(id).hidden=id!==name}
const storageKey='moonlit-online-session-v15'
let api,art,roomCode=null,room=null,seat=null,view=null,match=null,busy=false,working=false,connected=false,unsubs=[],clearPresence=null,pendingCommand=null,lastPublish=-1,presenceMap={},absentSince=0,waitingSince=0,lastRefresh=0,autoPoll=0,actionPending=0
let presented=null,motion=null,motionBusy=false,presentationQueue=[],presentationGeneration=0
let rules=e.options()
try{rules=e.options(JSON.parse(localStorage.getItem('moonlit-rules-v10')||'{}'));$('nickname').value=localStorage.getItem('moonlit-online-nick')||''}catch{}
const ruleLabels={target:'고·스톱 점수',jokerCount:'조커 장수',jokerPip:'조커 피 가치',godori:'고도리',red:'홍단',blue:'청단',grass:'초단',goBonus:'고 보너스',piBak:'피박',piBakZero:'피 0장 피박',gwangBak:'광박',animalBak:'멍박',goBak:'고박',ppuk:'뻑',shake:'흔들기',bomb:'폭탄',jjok:'쪽',ttadak:'따닥',sweep:'쓸',nagari:'나가리',nagariChain:'연속 나가리',totalMode:'총통',totalPoints:'총통 점수',threePpuk:'삼뻑',threePpukPoints:'삼뻑 점수',firstPpuk:'첫뻑·연뻑',firstTtadak:'첫따닥',gukjin:'국진 전환',jokerSteal:'조커 피 뺏기',leadMode:'선공'}
const ranges={target:[5,7,10],jokerCount:[0,1,2,3,4],jokerPip:[2,3],totalMode:[0,1,2],totalPoints:[7,10],threePpukPoints:[7,10],leadMode:[0,1,2]}
for(const [k,label] of Object.entries(ruleLabels)){
 const l=document.createElement('label');l.textContent=label
 const el=document.createElement(typeof rules[k]==='boolean'?'input':'select');el.name=k
 if(el.tagName==='INPUT'){el.type='checkbox';el.checked=rules[k]}
 else{for(const v of ranges[k]){const o=new Option(k==='totalMode'?['끄기','즉시 승리','계속 선택'][v]:k==='leadMode'?['승자','교대','무작위'][v]:String(v),String(v));el.add(o)}el.value=String(rules[k])}
 l.append(el);$('host-rules').append(l)
}
function selectedRules(){const raw={};for(const el of $('host-rules').querySelectorAll('input,select'))raw[el.name]=el.type==='checkbox'?el.checked:Number(el.value);return e.options(raw)}
function nickname(){const n=$('nickname').value.trim().slice(0,20);if(!n)throw Error('닉네임을 입력해 주세요.');try{localStorage.setItem('moonlit-online-nick',n)}catch{}return n}
const enable=()=>{for(const id of ['auto','create','join'])$(id).disabled=!api||!connected||working||!!roomCode}
const saveRoom=()=>{try{if(roomCode)sessionStorage.setItem(storageKey,JSON.stringify({code:roomCode,uid:api.uid,match:seat===0?match:null}));else sessionStorage.removeItem(storageKey)}catch{}}
function btn(text,fn,parent=$('actions'),disabled=false){const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.onclick=fn;parent.append(b);return b}
function card(c,action=null,tag=''){
 const canonical=e.cards[c?.id];if(!canonical)return document.createElement('span')
 const x={...canonical,k:c.id===32&&c.k==='쌍피'?'쌍피':canonical.k}
 const el=document.createElement(action?'button':'span');if(action)el.type='button';el.className='oc'+(action?' match-card':'');el.dataset.motionId=x.id
 const img=document.createElement('img');img.src=art(x);img.alt='';img.draggable=false
 const label=x.m?x.m+'월 '+x.k:'조커';el.title=label;el.setAttribute('aria-label',label)
 el.append(img);if(tag||x.id===32&&x.k==='쌍피'){const small=document.createElement('span');small.className='card-tag';small.textContent=tag||'쌍피';el.append(small)}
 if(action)el.onclick=()=>send(action)
 return el
}
function piles(id,arr,rule){
 const el=$(id);el.replaceChildren();const p=e.score(arr,rule),sets=[['광',p.g,c=>c.k==='광'],['열끗',p.t,c=>['새','열끗'].includes(c.k)],['띠',p.r,c=>['띠','홍단','초단','청단'].includes(c.k)],['피',p.p,c=>['피','쌍피','조커'].includes(c.k)]]
 for(const [name,count,filter] of sets){const box=document.createElement('div');box.className='pile-box';const label=document.createElement('small');label.textContent=name+' '+count;box.append(label);for(const c of arr.filter(filter)){if(!e.cards[c.id])continue;const img=document.createElement('img');img.src=art(e.cards[c.id]);img.alt='';img.className='mini';img.dataset.motionId=c.id;box.append(img)}el.append(box)}
}
function render(v=presented||view,locked=false){
 if(!v||!room||motionBusy&&arguments.length===0)return
 const i=seat,j=1-i,own=v.actor===i&&Date.now()>actionPending,can=own&&connected&&!locked
 show('match');$('match-round').textContent=v.round+'판 · 온라인 친선';$('match-code').textContent='방 '+roomCode
 $('my-name').textContent=i===0?room.name:room.guest?.name||'나';$('opp-name').textContent=i===0?room.guest?.name||'상대':room.name
 for(const [p,k] of [['my',i],['opp',j]]){$(p+'-points').textContent=v.balance[k]+'P';$(p+'-score').textContent=(v.go[k]?v.go[k]+'고 · ':'')+e.score(v.won[k],v.rules).total+'점';piles(p+'-won',v.won[k],v.rules)}
 $('opp-backs').replaceChildren(...Array.from({length:Math.min(14,v.handCounts[j]+v.credits[j])},()=>document.createElement('i')))
 $('deck').textContent=v.deckCount+'장';$('field').replaceChildren()
 const groups=new Map();for(const c of v.field){if(!groups.has(c.m))groups.set(c.m,[]);groups.get(c.m).push(c)}
 for(const [m,g] of groups){const wrap=document.createElement('div');if(g.length===3&&Object.hasOwn(v.ppukOwners,m))wrap.className='stacked';else wrap.className='online-field-group';for(const c of [...g,...(v.ppukBonuses[m]||[])])wrap.append(card(c,can&&v.phase==='pick'&&v.pending.a.some(x=>x.id===c.id)?{type:'pick',id:c.id}:null));$('field').append(wrap)}
 if(v.pending)$('field').append(card(v.pending.c))
 $('hand').replaceChildren();for(const c of [...v.hand].sort((a,b)=>a.id-b.id)){$('hand').append(card(c,can&&v.phase==='play'?{type:'card',id:c.id}:null))}
 for(let n=0;n<v.credits[i];n++){const t=btn('폭탄패',()=>send({type:'bomb-draw'}),$('hand'),!can||v.phase!=='play');t.className='oc bomb-token'}
 $('actions').replaceChildren()
 if(v.phase==='end'){const ready=v.ready[i];btn(ready?'상대 응답 대기':v.matchOver?'100P로 재대결':'다음 판 준비',()=>send({type:'ready'}),$('actions'),ready||!connected||locked);$('turn-status').textContent=v.result+(v.ready[j]?' · 상대 준비 완료':'')}
 else if(v.phase==='motion')$('turn-status').textContent='패 이동 중…'
 else if(v.phase==='play'){for(const a of v.actions){if(a.type==='bomb')btn(a.month+'월 폭탄',()=>send(a),$('actions'),!can);else if(a.type==='shake')for(const c of v.hand.filter(c=>c.m===a.month))btn(a.month+'월 흔들기 · '+c.k,()=>send({...a,cardId:c.id}),$('actions'),!can)}$('turn-status').textContent=own?'내 차례':'상대 차례'}
 else if(v.phase==='pick')$('turn-status').textContent=own?'같은 월 바닥패 중 한 장 선택':'상대가 패를 선택하는 중'
 else if(v.phase==='go'){if(can){btn('고',()=>send({type:'go'}));btn('스톱',()=>send({type:'stop'}))}$('turn-status').textContent=own?'고 또는 스톱 선택':'상대가 고/스톱을 선택하는 중'}
 else if(v.phase==='total'){if(can){btn('총통 승리',()=>send({type:'total-stop'}));btn('계속 ×4',()=>send({type:'total-continue'}))}$('turn-status').textContent=own?'총통 · 선택하세요':'상대 총통'}
 else if(v.phase==='gukjin'){if(can){btn('열끗 유지',()=>send({type:'gukjin-animal'}));btn('쌍피 전환',()=>send({type:'gukjin-pip'}))}$('turn-status').textContent=own?'국진 용도 선택':'상대 국진 선택 중'}
 $('event').textContent=v.event||''
}
// Snapshots may arrive during a previous animation. Keep the input locked until
// the latest revision is presented, and never replay the same revision on refresh.
function accept(next){
 if(!next||view&&next.rev<view.rev)return
 if(view&&next.rev===view.rev){if(!motionBusy)render();return}
 view=next;actionPending=0
 if(!presented){presented=next;render();return}
 presentationQueue.push(next);drainPresentation()
}
async function drainPresentation(){
 if(motionBusy)return
 const token=presentationGeneration;motionBusy=true
 try{
  while(presentationQueue.length&&token===presentationGeneration){
   const next=presentationQueue.shift()
   try{if(motion)await motion.run(presented,next,(v,locked)=>{if(token===presentationGeneration)render(v,locked||presentationQueue.length>0)})
    else render(next,true)
   }catch{if(token===presentationGeneration)render(next,true)}
   if(token!==presentationGeneration)return
   presented=next
  }
 }finally{
  if(token===presentationGeneration){motionBusy=false;render()}
 }
}
async function publish(){
 if(!match||seat!==0||!room?.guest||!connected)return
 const code=roomCode,m=match,first=lastPublish<0;saveRoom()
 const views={}
 for(const [i,id] of [[0,api.uid],[1,room.guest.uid]])views['views/'+code+'/'+id]={rev:m.rev,payload:JSON.stringify(model.snapshot(m,i))}
 await api.patch(views);lastPublish=m.rev
 if(roomCode===code){accept(JSON.parse(views['views/'+code+'/'+api.uid].payload));if(first)msg('대전이 시작되었습니다.')}
}
async function hostAction(actor,a,expected){
 if(!match||seat!==0||busy||!connected||lastPublish!==match.rev||expected!==match.rev)return
 if(!model.apply(match,actor,a))return
 busy=true;try{await publish()}catch(err){msg('동기화 실패 · 연결을 다시 확인합니다. '+err.message)}finally{busy=false}
}
async function send(a){
 if(!view||!roomCode||!connected||motionBusy||presented?.rev!==view.rev||Date.now()<actionPending)return
 if(seat===0){await hostAction(0,a,view.rev);return}
 actionPending=Date.now()+1500;render()
 try{await api.write('commands/'+roomCode,{rev:view.rev,action:JSON.stringify(a)})}catch(err){msg('행동 전송 실패: '+err.message);actionPending=0;render()}
}
async function startHost(){
 if(match||busy||seat!==0||!room?.guest||room.status!=='waiting'||!connected)return
 busy=true
 try{
  if(room.status==='waiting')await api.write('rooms/'+roomCode+'/status','playing')
  if(room.mode==='auto')await api.clearWait()
  match=model.create(e.options(JSON.parse(room.rules)));saveRoom();await publish();msg('대전이 시작되었습니다.')
 }catch(err){msg('대전 시작 실패: '+err.message)}finally{busy=false}
}
function waiting(){
 show('waiting');$('invite-code').textContent=roomCode||'';$('waiting-title').textContent=room?.mode==='auto'?'자동 매칭 중':'친구를 기다리는 중';$('waiting-message').textContent=room?.mode==='auto'?'다른 플레이어가 접속하면 자동으로 시작돼요.':'방 코드를 친구에게 전달해 주세요.'
}
async function detach(){
 const old=clearPresence;clearPresence=null;for(const f of unsubs.splice(0))f()
 if(old)try{await old()}catch{}
}
async function leaveLocal(message){
 await detach();presentationGeneration++;presentationQueue=[];motion?.cancel();motionBusy=false;presented=null;roomCode=null;room=null;seat=null;view=null;match=null;pendingCommand=null;presenceMap={};lastPublish=-1;actionPending=0;absentSince=0;saveRoom();show('lobby');enable();msg(message||'대기실로 돌아왔습니다.')
}
async function attach(code,restored=null){
 const r=await api.read('rooms/'+code)
 if(!r)throw Error('방을 찾을 수 없어요.')
 if(r.host!==api.uid&&r.guest?.uid!==api.uid)throw Error('이 방의 참가자가 아닙니다.')
 roomCode=code;room=r;seat=r.host===api.uid?0:1;match=seat===0&&restored?model.restore(restored):null;lastPublish=-1;pendingCommand=null;waitingSince=Date.now();saveRoom();waiting();enable()
 clearPresence=await api.presence(code)
 unsubs.push(api.listen('rooms/'+code,async val=>{
  if(roomCode!==code)return
  if(!val){await leaveLocal('방이 닫혔습니다.');return}
  room=val
  if(seat===0&&val.guest&&!match&&val.status==='waiting')await startHost()
  if(view)render()
 },err=>msg('방 연결 오류: '+err.message)))
 unsubs.push(api.listen('presence/'+code,v=>{presenceMap=v||{}},err=>msg(err.message)))
 if(seat===0){
  unsubs.push(api.listen('commands/'+code,v=>{pendingCommand=v},err=>msg(err.message)))
  if(match){
   if(room.status==='waiting'&&room.guest)await api.write('rooms/'+code+'/status','playing')
   await publish()
  }else if(room.status==='playing'&&room.guest){msg('방장 게임 상태를 복구할 수 없습니다. 방을 나간 뒤 다시 시작해 주세요.')}
  else if(room.mode==='auto'&&room.status==='waiting'&&!room.guest){await api.publishWait(code);lastRefresh=Date.now()}
 }else{
  unsubs.push(api.listen('views/'+code+'/'+api.uid,val=>{
   if(!val)return
   try{const v=JSON.parse(val.payload);if(v.seat!==1||v.rev!==val.rev)return;accept(v);msg('상대와 연결되었습니다.')}catch{msg('대전 데이터 읽기 오류')}
  },err=>msg('대전 데이터 접근 실패: '+err.message)))
 }
}
async function tryCandidates(name,olderThan=Infinity){
 const a=await api.candidates()
 for(const c of a){if(c.created>olderThan)continue;try{return await api.join(c.code,name)}catch{}}
 return null
}
async function launch(mode){
 if(working||roomCode)return
 working=true;enable()
 try{
  const n=nickname();let code=null
  if(mode==='join'){code=$('room-code').value.trim().toUpperCase();if(!/^[A-Z0-9]{8}$/.test(code))throw Error('8자리 방 코드를 입력해 주세요.');code=await api.join(code,n)}
  if(mode==='auto')code=await tryCandidates(n)
  if(!code)code=await api.create(n,mode==='auto'?'auto':'private',mode==='auto'?e.defaults:selectedRules())
  await attach(code);msg('매칭 대기 중입니다.')
 }catch(err){if(roomCode)await leaveLocal('대전 연결 실패: '+err.message);else msg('대전 연결 실패: '+err.message)}
 finally{working=false;enable()}
}
async function pollAuto(){
 if(autoPoll||seat!==0||!room||room.mode!=='auto'||room.status!=='waiting'||room.guest||match||!connected)return
 autoPoll=Date.now();const code=roomCode
 try{
  const pool=await api.candidates(),older=pool.filter(x=>x.created<room.created||(x.created===room.created&&x.uid<api.uid))
  if(!older.length)return
  // Switch only while still unclaimed; rule rejects the lock if a guest joined first.
  await api.write('rooms/'+code+'/status','switching');await api.clearWait()
  let joined=null
  for(const c of older){try{joined=await api.join(c.code,room.name);break}catch{}}
  if(joined){const old=room;await detach();await api.cleanup(code,old);await attach(joined)}
  else{await api.write('rooms/'+code+'/status','waiting');await api.publishWait(code);lastRefresh=Date.now()}
 }catch(err){if(roomCode===code&&room?.status==='switching'){try{await api.write('rooms/'+code+'/status','waiting');await api.publishWait(code)}catch{}}}
 finally{autoPoll=0}
}
async function exit(){
 if(!roomCode||working)return
 working=true;const code=roomCode,r=room
 try{
  if(seat===0){if(match&&match.s.phase!=='end'&&connected){await hostAction(0,{type:'leave'},match.rev);await api.write('rooms/'+code+'/status','ended')}await api.clearWait();await detach();if(match)await new Promise(resolve=>setTimeout(resolve,500));await api.cleanup(code,r)}
  else{if(view&&view.phase!=='end'&&connected)await api.write('commands/'+code,{rev:view.rev,action:JSON.stringify({type:'leave'})});await detach()}
 }catch(err){msg('연결 종료 요청 실패: '+err.message)}
 finally{await leaveLocal('대기실로 돌아왔습니다.');working=false;enable()}
}
$('auto').onclick=()=>launch('auto');$('create').onclick=()=>launch('private');$('join-form').onsubmit=x=>{x.preventDefault();launch('join')}
$('cancel').onclick=exit;$('exit').onclick=()=>{if(confirm('대전을 종료할까요? 진행 중인 판은 기권 처리될 수 있습니다.'))exit()}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);msg('방 코드를 복사했습니다.')}catch{msg('방 코드: '+roomCode+' · 직접 복사해 주세요.')}}
let ticks=0
setInterval(async()=>{
 if(!roomCode||!room)return
 if(view){const left=Math.max(0,Math.ceil((view.deadline-Date.now())/1000));$('timer').textContent=view.phase==='end'?'':left+'초';if(actionPending&&Date.now()>actionPending){actionPending=0;render()}}
 if(!connected)return
 if(seat===0&&room.mode==='auto'&&!room.guest&&room.status==='waiting'){
  if(Date.now()-lastRefresh>90000){lastRefresh=Date.now();try{await api.publishWait(roomCode)}catch{}}
  if(++ticks%6===0)pollAuto()
 }
 if(seat===0&&room.guest&&!match&&room.status==='waiting'){await startHost();return}
 if(seat!==0){if(!presenceMap[room.host]&&view){msg('방장 연결이 끊겼습니다. 잠시 기다리거나 나가기를 선택해 주세요.')}return}
 if(!match||busy)return
 if(lastPublish!==match.rev){busy=true;try{await publish()}catch{}finally{busy=false};return}
 if(pendingCommand?.rev===match.rev){const p=pendingCommand;pendingCommand=null;try{await hostAction(1,JSON.parse(p.action),p.rev)}catch{};return}
 if(match.s.phase==='end')return
 if(!presenceMap[room.guest?.uid]){
  absentSince||=Date.now();if(Date.now()-absentSince>=60000)await hostAction(1,{type:'leave'},match.rev)
  return
 }
 absentSince=0
 if(match.deadline<=Date.now()&&model.timeout(match)){busy=true;try{await publish()}catch{}finally{busy=false}}
},500)
async function init(){
 if(location.protocol==='file:')return
 try{
  const legacy=await createCardArt();let skin='classic';try{skin=localStorage.getItem('moonlit-card-skin-v13')||'classic'}catch{}
  art=createSkinArt(legacy,HWATU_CLASSIC,()=>skin);motion=onlineMotion({art,cards:e.cards,element:$})
  const {connect}=await import('./firebase.js?v=15.1');api=await connect()
  api.listen('.info/connected',v=>{connected=!!v;enable();if(!v)msg('네트워크 연결을 기다리는 중…');else if(!roomCode)msg('온라인 서비스에 연결되었습니다.');else if(seat===0&&room?.mode==='auto'&&room.status==='waiting'&&!room.guest){api.publishWait(roomCode).catch(()=>{});lastRefresh=Date.now()}if(view)render()})
  enable();msg('온라인 서비스에 연결되었습니다.')
  let saved;try{saved=JSON.parse(sessionStorage.getItem(storageKey)||'null')}catch{}
  if(saved?.uid===api.uid&&saved.code){try{await attach(saved.code,saved.match)}catch{await leaveLocal('이전 방을 복구하지 못했습니다.')}}
 }catch(err){msg('Firebase 연결 실패: '+err.message+' · 익명 인증과 데이터베이스 규칙을 확인해 주세요.')}
}
init()
