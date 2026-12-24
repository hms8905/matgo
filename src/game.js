async function game(){
 const $=id=>document.getElementById(id)
 const {deal,act,ai,score,cards,defaults,options,special,specialForCard,remaining}=engine()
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
 let s,timer,muted=false,audio=null,labels=false,choice=null,drawDelay=620
 let storage
 try{storage=window.localStorage}catch{}
 const ledger=createLedger(storage)
 const tally=()=>{const [w,l,d]=ledger.data.count;return w+'승 '+l+'패 '+d+'무'}
 const signed=n=>(n>0?'+':'')+n+'P'
 function report(row){
  const panel=$('history'),box=$('box')
  clearTimeout(timer);panel.replaceChildren();panel.classList.add('statement')
  function add(tag,str,cls=''){
   const el=document.createElement(tag);el.className=cls;el.textContent=str;panel.append(el);return el
  }
  function showBalances(before,after){
   const bal=add('div','','settlement-balances')
   for(const [label,prev,next] of [['나',before,after],['유나',before===null?null:200-before,200-after]]){
    const item=document.createElement('div'),name=document.createElement('span'),value=document.createElement('strong')
    name.textContent=label+' 보유 포인트';value.textContent=next+'P'
    item.append(name,value)
    if(prev!==null){const diff=document.createElement('small');diff.textContent=prev+'P → '+next+'P';item.append(diff)}
    bal.append(item)
   }
  }
  const names=['승리','패배','무승부']
  if(row){
   add('h2',row.n+'판 · '+names[row.winner])
   add('div',signed(row.delta),'change outcome'+row.winner)
   add('p',row.line)
   if(row.capped)add('p','남은 포인트까지만 정산했어요.')
   showBalances(row.before,row.after)
  }else{
   add('h2','포인트 내역')
   showBalances(null,ledger.data.mine)
  }
  if(ledger.over())add('h3',(ledger.data.mine?'내가':'유나가')+' 200P를 모아 최종 승리!')
  add('p',tally()+' · 최종 점수 1점당 1P')
  if(!ledger.saved)add('p','현재 창에서만 기록됩니다.')
  if(s.phase==='end')add('button',ledger.over()?'100P로 다시 대결':'다음 판','continue').onclick=()=>{box.close();start()}
  add('h3','최근 결산 30건')
  if(!ledger.data.rows.length)add('p','첫 판을 마치면 결과가 여기에 남아요.')
  for(const r of ledger.data.rows){
   const d=add('details',''),label=document.createElement('summary')
   label.textContent=r.n+'판  '+(r.kind==='bonus'?'특수 보상':names[r.winner])+'  '+signed(r.delta)+'   ·   내 잔액 '+r.after+'P'
   const info=document.createElement('p');info.textContent=r.line+(r.capped?' · 잔액 한도 적용':'')
   d.append(label,info)
  }
  if(!row&&ledger.data.rows.length)add('button','전적과 포인트 초기화','reset').onclick=()=>{
   if(confirm('모든 전적을 지우고 양쪽 모두 100P로 초기화할까요?')){ledger.reset();render();report()}
  }
  if(!box.open)box.showModal()
  box.scrollTop=0
 }
 $('record').onclick=()=>report()
 const title=['나','유나']
 const compact=()=>window.matchMedia('(max-width: 900px), (max-height: 640px) and (max-width: 1200px)').matches
 // Fit the actual visible card count within its allocated rectangle. This
 // also handles late-game fields, two-card choices, and rotation.
 function fitCards(){
  for(const id of ['hand','field']){
   const el=$(id)
   if(!compact()){el.style.removeProperty('--fit-card');continue}
   const css=getComputedStyle(el)
   const w=el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)-2
   const h=el.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom)-3
   const n=el.querySelectorAll('.card').length||1
   const gap=parseFloat(css.columnGap)||0, rowGap=parseFloat(css.rowGap)||0
   let best=0
   const cap=id==='hand'?66:60
   for(let cols=1;cols<=n;cols++){
    const rows=Math.ceil(n/cols)
    const maxW=(w-(cols-1)*gap)/cols, maxH=(h-(rows-1)*rowGap)/rows/1.5
    best=Math.max(best,Math.min(maxW,maxH,cap))
   }
   el.style.setProperty('--fit-card',Math.max(8,Math.floor(best))+'px')
  }
 }
 const reduceMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
 function card(c,playable=false,lit=false,kind=null){
  const tag=playable?'button':'span'
  return `<${tag} class="card ${c.m&&cardSkin==='classic'?'classic-card ':''}${lit?'match':''}${kind?' special-ready '+kind+'-ready':''}" data-id="${c.id}" aria-label="${describe(c)}${kind?(kind==='bomb'?' 폭탄 가능':' 흔들기 가능'):''}" title="${describe(c)}${kind?(kind==='bomb'?' · 폭탄 가능':' · 흔들기 가능'):''}" ${kind?'aria-haspopup="dialog"':''}><img src="${art(c)}" alt="" draggable="false"><span class="label">${describe(c)}</span>${kind?'<span class="special-chip">'+(kind==='bomb'?'폭탄':'흔들기')+'</span>':''}${c.id===32&&c.k==='쌍피'?'<span class="gukjin-chip">쌍피</span>':''}</${tag}>`
 }
 const category=c=>c.k==='광'?0:c.k==='새'||c.k==='열끗'?1:['피','쌍피','조커'].includes(c.k)?3:2
 function piles(cards,counts){
  return ['광','열끗','띠','피'].map((name,i)=>{
   const group=cards.filter(c=>category(c)===i)
   return `<div class="pile"><span>${name}<b>${counts[i]}</b></span><div class="pile-cards">${group.map(c=>card(c)).join('')}</div></div>`
  }).join('')
 }
 function render(){
  clearTimeout(timer)
  for(let i of [0,1]){
   let a=points(s.won[i]),side=i?'ai':'me'
   $(side).innerHTML=`<strong>${title[i]}</strong><button type="button" class="wallet" aria-label="${title[i]} 포인트 ${i?200-ledger.data.mine:ledger.data.mine}P, 결산 내역 열기"><span>포인트</span><b>${i?200-ledger.data.mine:ledger.data.mine}<small>P</small></b></button><span class="stats">${remaining(s,i)}장 남음</span><div class="round-score"><span>이번 판</span><b><span class="go">${s.go[i]?s.go[i]+'고 ':''}${s.shakes?.[i]?.length?'×'+2**s.shakes[i].length:''}</span>${a.total}점</b></div>`
   $(side).querySelector('.wallet').onclick=()=>report()
   $(side+'-piles').innerHTML=piles(s.won[i],[a.g,a.t,a.r,a.p])
  }
  $('backs').innerHTML='<i></i>'.repeat(s.hand[1].length)+'<i class="bomb-back" title="폭탄패">폭</i>'.repeat(s.credits?.[1]||0)
  $('deck-count').textContent=s.d.length+'장'
  $('deck').classList.toggle('empty',!s.d.length)
  const pick=s.phase==='pick',mine=!s.turn&&s.phase==='play'
  const sorted=a=>a.slice().sort((a,b)=>a.id-b.id)
  const actions=mine?special(s):[]
  const byMonth=new Map(actions.filter(a=>a.month).map(a=>[a.month,a.type]))
  const groups=new Map()
  for(const c of sorted(s.field)){
   if(!groups.has(c.m))groups.set(c.m,[])
   groups.get(c.m).push(c)
  }
  $('field').innerHTML=[...groups.values()].map(group=>{
   const m=group[0].m,owner=s.ppukOwners?.[m],stack=group.length===3&&owner!==undefined,ownerLabel=owner===-1?'바닥 뻑':owner?'유나 뻑':'내 뻑',extras=s.ppukBonuses?.[m]||[]
   return '<div class="field-group'+(stack?' ppuk-stack':'')+'"'+(stack?' title="'+m+'월 '+ownerLabel+' 3장"':'')+'>'+[...group,...extras].map(c=>{
    const ok=pick&&s.pending.a.includes(c)
    return card(c,ok,ok)
   }).join('')+(stack?'<span class="ppuk-marker">'+ownerLabel+'</span>':'')+'</div>'
  }).join('')+(pick?'<div class="field-group">'+card(s.pending.c,false,true)+'</div>':'')
  $('hand').innerHTML=sorted(s.hand[0]).map(c=>card(c,mine,mine&&(!c.m||s.field.some(f=>f.m===c.m)),byMonth.get(c.m))).join('')+Array.from({length:s.credits?.[0]||0},()=>mine?'<button type="button" class="card bomb-card" data-bomb-draw aria-label="폭탄패 사용, 덱에서 한 장 뒤집기"><b>폭탄패</b><small>뒤집기</small></button>':'<span class="card bomb-card"><b>폭탄패</b></span>').join('')
  const last=s.log.at(-1)||'',ruleEvent=s.events.at(-1)||''
  $('log').textContent=ruleEvent|| (last.includes('획득')?last.split(' · ').at(-1):'')
  $('buttons').replaceChildren()
  $('status').textContent=s.result||(s.phase==='total'?'총통 · 계속할까요?':s.phase==='gukjin'?'국진패 용도를 선택하세요':pick?'맞출 바닥패를 선택하세요':s.phase==='draw'?'패를 뒤집습니다':s.turn?'유나 차례':s.phase==='go'?'고를 부를까요?':'내 차례')+(s.phase!=='end'&&s.carry?' · 나가리 ×'+2**s.carry:'')+(s.phase!=='end'&&ruleEvent?' · '+ruleEvent.split(' · ')[0]:'')
  $('record').textContent=tally()+' · 포인트 내역 ›'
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
    const a=s.won[1],b=a.map(c=>c.id===32?{...c,k:'쌍피'}:c),x=points(a),y=points(b)
    move(y.total>x.total||(y.total===x.total&&x.t<4&&y.p>=x.p+2)?'gukjin-pip':'gukjin-animal');return
   }
   move(s.phase==='play'?ai(s):s.phase==='draw'?null:remaining(s,1)>=3&&s.go[1]===0&&points(s.won[0]).total<Math.max(3,rules.target-2)&&s.hand[1].some(c=>s.field.some(f=>f.m===c.m))&&ledger.data.mine>points(s.won[1]).total*2?'go':'stop')
  },s.phase==='draw'?drawDelay:1000)
 }
 function sound(capture=false){
  if(muted||!audio||audio.state!=='running')return
  const duration=.075,buffer=audio.createBuffer(1,Math.round(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(audio.sampleRate*.012))
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
  filter.type='bandpass';filter.frequency.value=capture?1200:1900;filter.Q.value=.85
  gain.gain.value=.15;src.buffer=buffer;src.connect(filter);filter.connect(gain);gain.connect(audio.destination);src.start()
 }
 function openSpecial(action,selected){
  if(s.phase!=='play'||s.turn!==0)return
  const group=s.hand[0].filter(c=>c.m===action.month)
  const valid=special(s).some(a=>a.type===action.type&&a.month===action.month)
  if(!valid||group.length!==3)return
  clearTimeout(timer)
  const bomb=action.type==='bomb'
  // When the shortcut is used instead of a hand card, prefer a low-value card.
  choice={action,selected:selected||group.find(c=>c.k==='피')||group[0],round:s}
  $('special-title').textContent=action.month+'월 '+(bomb?'폭탄':'흔들기')
  $('special-desc').textContent=bomb?'같은 월 4장을 한꺼번에 가져올까요?':'같은 월 3장을 공개하고 선택한 패를 낼까요?'
  $('special-benefits').textContent=bomb?'상대 피 1장 · 폭탄패 2장 · 승리 시 ×2':'손패 3장 공개 · 승리 시 ×2'
  $('special-use').textContent=bomb?'폭탄 사용':'흔들고 내기'
  const list=$('special-cards')
  function draw(){
   list.replaceChildren()
   for(const c of group){
    const b=document.createElement('button')
    b.type='button';b.className='choice-card';b.setAttribute('aria-pressed',String(choice.selected===c))
    b.setAttribute('aria-label',describe(c)+' 선택')
    const im=document.createElement('img');im.src=art(c);im.alt=describe(c)
    const label=document.createElement('span');label.textContent=choice.selected===c?'선택한 패':'손패'
    b.append(im,label);b.onclick=()=>{choice.selected=c;draw();list.querySelector('[aria-pressed="true"]').focus()};list.append(b)
   }
   if(bomb){
    const c=s.field.find(c=>c.m===action.month)
    if(c){const el=document.createElement('div');el.className='choice-card field-choice';const im=document.createElement('img');im.src=art(c);im.alt=describe(c);const label=document.createElement('span');label.textContent='바닥패';el.append(im,label);list.append(el)}
   }
  }
  draw();$('special-choice').showModal()
 }
 function selectSpecial(use){
  const pending=choice;choice=null
  $('special-choice').close()
  if(!pending||s!==pending.round||s.phase!=='play'||s.turn!==0)return
  unlockAudio()
  move(use?{...pending.action,cardId:pending.selected.id}:pending.selected)
 }
 $('special-use').onclick=()=>selectSpecial(true)
 $('special-normal').onclick=()=>selectSpecial(false)
 $('special-cancel').onclick=()=>{choice=null;$('special-choice').close()}
 $('special-choice').addEventListener('cancel',()=>{choice=null})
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
 function specialSound(bomb){
  if(muted||!audio||audio.state!=='running')return
  const now=audio.currentTime
  // Distinct short, synthetic game effects, no external audio assets.
  for(const [index,freq] of (bomb?[110,175,68]:[420,620,820]).entries()){
   const osc=audio.createOscillator(),gain=audio.createGain(),start=now+index*(bomb?.025:.055)
   osc.type=bomb?'triangle':'sine';osc.frequency.setValueAtTime(freq,start);osc.frequency.exponentialRampToValueAtTime(bomb?freq*.45:freq*1.12,start+.13)
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(bomb?.12:.07,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+.18)
   osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+.19)
  }
 }
 function unlockAudio(){
  if(muted)return
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
 }
 function positions(){
  const p=new Map()
  for(const el of document.querySelectorAll('.table .card[data-id]'))p.set(+el.dataset.id,el.getBoundingClientRect())
  return p
 }
 function fly(id,start,target,via){
  if(!start||!target||reduceMotion()||!target.animate)return
  const end=target.getBoundingClientRect(),im=document.createElement('img')
  if(!start.width||!end.width)return
  im.src=art(cards[id]);im.className='flying';im.style.width=start.width+'px';im.style.height=start.height+'px';im.style.left=start.left+'px';im.style.top=start.top+'px'
  $('motion').append(im);target.style.opacity='0'
  const deltaX=end.left-start.left,deltaY=end.top-start.top
  const scaleX=end.width/start.width,scaleY=end.height/start.height
  const frames=[{transform:'translate(0px,0px) scale(1)',transformOrigin:'top left'}]
  if(via)frames.push({transform:`translate(${via.left-start.left}px,${via.top-start.top}px) scale(1.10) rotate(5deg)`,transformOrigin:'top left',offset:.48})
  frames.push({transform:`translate(${deltaX}px,${deltaY}px) scale(${scaleX},${scaleY})`,transformOrigin:'top left'})
  const anim=im.animate(frames,{duration:via?470:365,easing:'cubic-bezier(.22,.8,.35,1)',fill:'forwards'})
  const clean=()=>{target.style.opacity='';im.remove()}
  anim.onfinish=clean;anim.oncancel=clean
 }
 function reactAfter(actor,phase,action,events,gained){
  const key=characterReaction({actor,phase,nextPhase:s.phase,action,events,gained,
   ownScore:points(s.won[1]).total,otherScore:points(s.won[0]).total,target:rules.target,
   remaining:remaining(s,1)+remaining(s,0),winner:s.winner})
  express(key)
 }
 function move(x){
  if(s.phase==='end')return
  clearEffect()
  if(x?.type){
   if(!special(s).some(a=>a.type===x.type&&a.month===x.month))return
   const i=s.turn,phase=s.phase,old=positions(),group=s.hand[i].filter(c=>c.m===x.month)
   const previous=new Set(s.won[i].map(c=>c.id)),backs=$('backs').getBoundingClientRect()
   const field=$('field').getBoundingClientRect()
   const fallback={left:backs.width&&backs.height?backs.left+backs.width/2-22:field.left+field.width/2-22,top:backs.height?backs.top:field.top,width:44,height:66}
   act(s,x)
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
  act(s,x)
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
  ledger.restart()
  clearTimeout(timer);$('motion').replaceChildren();clearEffect();choice=null;if($('special-choice').open)$('special-choice').close()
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
 $('sound').onclick=()=>{
  muted=!muted
  $('sound').textContent=muted?'효과음 꺼짐':'효과음 켜짐'
  $('sound').setAttribute('aria-pressed',String(!muted))
  if(!muted){unlockAudio();sound()}
 }
 $('new').onclick=()=>{unlockAudio();start()}
 const settings=$('settings'),form=$('rule-form')
 function fillSettings(values){
  for(const [key,val] of Object.entries(values)){
   const el=form.elements.namedItem(key)
   if(!el)continue
   if(el.type==='checkbox')el.checked=val;else el.value=String(val)
  }
 }
 $('settings-open').onclick=()=>{fillSettings(rules);$('personality').value=personality;$('card-skin').value=cardSkin;clearTimeout(timer);settings.showModal()}
 $('settings-close').onclick=()=>settings.close()
 $('gallery-open').onclick=()=>{
  settings.close()
  const months=['송학','매화','벚꽃','등나무','붓꽃','모란','싸리','억새','국화','단풍','오동','버드나무']
  const history=$('history')
  history.classList.add('gallery')
  const galleryCard=c=>'<figure class="gallery-card">'+card(c)+'<figcaption>'+(!c.m?'조커':c.k==='새'?'새 (열끗)':c.k)+'</figcaption></figure>'
  history.innerHTML='<h3>화투 도감 · '+(cardSkin==='classic'?'전통 화투':'애니메이션풍')+'</h3><div class="gallery-grid">'+months.map((name,i)=>
   '<section class="gallery-month"><h4>'+ (i+1)+'월 · '+name+'</h4><div class="row">'+cards.filter(c=>c.m===i+1).map(galleryCard).join('')+'</div></section>'
  ).join('')+'<section class="gallery-month"><h4>조커</h4><div class="row">'+cards.filter(c=>!c.m).map(galleryCard).join('')+'</div></section></div>'
  $('box').showModal()
 }
 $('box').addEventListener('close',()=>{$('history').classList.remove('gallery','statement');render()})
 $('reset-rules').onclick=()=>fillSettings(defaults)
 $('preset-standard').onclick=()=>fillSettings({...defaults,jokerCount:2,firstPpuk:false,firstTtadak:false,threePpuk:false,totalMode:1})
 $('preset-extended').onclick=()=>fillSettings({...defaults,jokerCount:2,jokerSteal:true})
 form.onsubmit=e=>{
  e.preventDefault()
  const values={}
  for(const key of Object.keys(defaults)){
   const el=form.elements.namedItem(key)
   values[key]=el.type==='checkbox'?el.checked:Number(el.value)
  }
  rules=options(values)
  cardSkin=$('card-skin').value==='anime'?'anime':'classic'
  if($('personality').value!==personality){character.setProfile($('personality').value);personality=character.profile}
  try{localStorage.setItem('moonlit-rules-v10',JSON.stringify(rules));localStorage.setItem('moonlit-character-v12',personality);localStorage.setItem('moonlit-card-skin-v13',cardSkin)}catch{}
  settings.close();start()
 }
 settings.addEventListener('close',()=>render())
 $('rules-open').onclick=()=>{
  $('history').innerHTML='<h3>규칙과 조작법</h3>'+[...$('rules').querySelectorAll('p')].map(p=>p.outerHTML).join('')
  $('box').showModal()
 }
 const observer=new ResizeObserver(fitCards)
 observer.observe($('hand'));observer.observe($('field'))
 window.addEventListener('resize',fitCards)
 
 for(const [id,i] of [['ai-piles',1],['me-piles',0]])$(id).onclick=()=>{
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
