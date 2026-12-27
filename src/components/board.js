// Shared board markup and renderer. Only the current player's hand is accepted.
function mountGameBoard(root,playerCount=2){root.innerHTML=`
 ${playerCount===3?'<div class="opponent-row">':''}<div class="seat opponent"><div id="ai" class="score"></div><div id="backs" class="backrow"></div><div id="ai-piles" class="piles" tabindex="0" role="button" aria-label="상대가 획득한 패 자세히 보기"></div></div>
 ${playerCount===3?'<div class="seat opponent"><div id="ai2" class="score"></div><div id="backs2" class="backrow"></div><div id="ai2-piles" class="piles" tabindex="0" role="button" aria-label="두 번째 상대가 획득한 패 자세히 보기"></div></div></div>':''}
 <div class="play-area">
  <div class="deck-wrap"><div id="deck" class="deck" aria-hidden="true" data-stack="empty"></div><div class="deck-info" role="status" aria-atomic="true"><span class="deck-label">남은 뒷패</span><strong id="deck-count">0장</strong></div></div>
  <div id="field" class="field row" aria-label="바닥패"></div>
  <div class="discard-note"><span id="log"></span></div>
  <div id="status" role="status"></div>
  <div id="buttons"></div>
  <div id="decision-effect" class="decision-effect" hidden role="status" aria-live="polite" aria-atomic="true"></div>
  <div id="round-result" class="round-result" hidden role="status" aria-live="polite" aria-atomic="true"></div>
  <div id="special-effect" class="special-effect" hidden role="status" aria-live="polite" aria-atomic="true"></div>
 </div>
 <div class="seat player"><div id="hand" class="hand row" aria-label="내 손패"></div><div id="me" class="score"></div><div id="me-piles" class="piles" tabindex="0" role="button" aria-label="내가 획득한 패 자세히 보기"></div></div>
`}
// A visual stack is approximate; the number always uses the actual public deck count.
function renderDeckCount(deck,countNode,remaining){
 const count=Number.isInteger(remaining)&&remaining>0?remaining:0
 const stack=count===0?'empty':count===1?'single':count<=5?'few':count<=14?'medium':'full'
 if(deck.dataset.stack!==stack)deck.dataset.stack=stack
 deck.classList.toggle('empty',count===0)
 const label=count+'장'
 if(countNode.textContent!==label)countNode.textContent=label
}
function createBoardUI({e,art,getSkin,getRules}){
 const $=id=>document.getElementById(id)
 const describe=c=>c.m?c.m+'월 '+c.k:'조커 '+(Number(getRules().jokerPip)||2)+'피'
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const compact=()=>window.matchMedia('(max-width: 900px), (max-height: 640px)').matches
 // Fit the actual visible card count within its allocated rectangle. This
 // also handles late-game fields, two-card choices, and rotation.
 function fitCards(){
  for(const id of ['hand','field']){
   const el=$(id)
   const css=getComputedStyle(el)
   const w=el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)-2
   const h=el.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom)-5
   const n=el.querySelectorAll('.card').length||1
   const gap=parseFloat(css.columnGap)||0, rowGap=parseFloat(css.rowGap)||0
   let best=0
   const cap=compact()?(id==='hand'?66:60):80
   // Preserve same-month groups, including overlapping ppuk piles. Pack groups
   // in DOM order (flex wrapping cannot break a group across two rows).
   const groups=id==='field'?Array.from(el.querySelectorAll('.field-group'),g=>({count:g.querySelectorAll('.card').length,stack:g.classList.contains('ppuk-stack')})):[]
   const isCompact=compact()
   for(let size=cap;size>=8;size--){
    const items=groups.length?groups.flatMap(({count,stack})=>{
     if(stack)return [{w:size*(1+.26*(count-1)),h:size*1.5+(isCompact?7:13)}]
     if(isCompact)return Array.from({length:count},()=>({w:size,h:size*1.5}))
     return [{w:size*count+8,h:size*1.5+8}]
    }):Array.from({length:n},()=>({w:size,h:size*1.5}))
    let line=0,lineHeight=0,total=0,valid=true
    for(const item of items){
     if(item.w>w){valid=false;break}
     if(line&&line+gap+item.w>w){total+=lineHeight+rowGap;line=0;lineHeight=0}
     line+=(line?gap:0)+item.w;lineHeight=Math.max(lineHeight,item.h)
    }
    if(valid&&total+lineHeight<=h){best=size;break}
   }
   el.style.setProperty('--fit-card',Math.max(8,Math.floor(best))+'px')
  }
 }
 function card(c,playable=false,lit=false,kind=null){
  c={...e.cards[c.id],k:c.id===32&&c.k==='쌍피'?'쌍피':e.cards[c.id]?.k};if(!Number.isInteger(c.id))return ''
  const tag=playable?'button':'span'
  return `<${tag} class="card ${c.m&&getSkin()==='classic'?'classic-card ':''}${lit?'match':''}${kind?' special-ready '+kind+'-ready':''}" data-id="${c.id}" data-motion-id="${c.id}" aria-label="${describe(c)}${kind?(kind==='bomb'?' 폭탄 가능':' 흔들기 가능'):''}" title="${describe(c)}${kind?(kind==='bomb'?' · 폭탄 가능':' · 흔들기 가능'):''}" ${kind?'aria-haspopup="dialog"':''}><img src="${art(c)}" alt="" draggable="false"><span class="label">${describe(c)}</span>${kind?'<span class="special-chip">'+(kind==='bomb'?'폭탄':'흔들기')+'</span>':''}${c.id===32&&c.k==='쌍피'?'<span class="gukjin-chip">쌍피</span>':''}</${tag}>`
 }
 const category=c=>c.k==='광'?0:c.k==='새'||c.k==='열끗'?1:['피','쌍피','조커'].includes(c.k)?3:2
 function piles(cards,counts){
  return ['광','열끗','띠','피'].map((name,i)=>{
   const group=cards.filter(c=>category(c)===i)
   return `<div class="pile"><span>${name}<b>${Number(counts[i])||0}</b></span><div class="pile-cards">${group.map(c=>card(c)).join('')}</div></div>`
  }).join('')
 }

 function render(v,{names=['나','상대'],difficulty=null,locked=false,onReport=()=>{}}={}){
  // difficulty: one level for every AI, or a per-seat array (3/4-player single).
  const levelOf=k=>Array.isArray(difficulty)?difficulty[k]:difficulty
  const i=v.seat,opponents=v.won.slice(1).map((_,k)=>(i+1+k)%v.won.length),j=opponents[0],mine=!locked&&v.actor===i&&v.phase==='play',pick=!locked&&v.actor===i&&v.phase==='pick'
  for(const [k,side] of [[i,'me'],...opponents.map((k,n)=>[k,n?'ai2':'ai'])]){
   const a=e.score(v.won[k],v.rules),name=escape(names[k])
   $(side).innerHTML=`<strong title="${name}">${name}${v.starter===k?' <small class="lead-badge" aria-label="선공">선</small>':''}${k!==i&&levelOf(k)!=null?' <small class="difficulty-label">'+['하수','중수','고수'][levelOf(k)]+'</small>':''}</strong><button type="button" class="wallet" aria-label="${name} 포인트 ${Number(v.balance[k])||0}P, 결산 내역 열기"><span>포인트</span><b>${Number(v.balance[k])||0}<small>P</small></b></button><span class="stats">${(Number(v.handCounts[k])||0)+(Number(v.credits[k])||0)}장 남음</span><div class="round-score"><span>이번 판</span><b>${v.go[k]?'<span class="go go-badge go-badge-'+Math.max(1,Math.min(5,Number(v.go[k])||1))+'">'+(Number(v.go[k])||0)+' GO</span>':''}<span class="go">${v.shakes?.[k]?.length?'×'+2**v.shakes[k].length:''}</span>${Number(a.total)||0}점</b></div>`
   $(side).querySelector('.wallet').onclick=onReport
   $(side).classList.toggle('active-turn',v.won.length===3&&v.phase!=='end'&&v.actor===k)
   $(side+'-piles').innerHTML=piles(v.won[k],[a.g,a.t,a.r,a.p])
  }
  opponents.forEach((k,n)=>{$(n?'backs2':'backs').innerHTML='<i></i>'.repeat(v.handCounts[k])+'<i class="bomb-back" title="폭탄패">폭</i>'.repeat(v.credits[k])})
  renderDeckCount($('deck'),$('deck-count'),v.deckCount)
  const sorted=a=>a.slice().sort((a,b)=>a.id-b.id),actions=mine?v.actions:[],byMonth=new Map(actions.filter(a=>a.month&&['shake','bomb'].includes(a.type)).map(a=>[a.month,a.type])),groups=new Map()
  for(const c of sorted(v.field)){if(!groups.has(c.m))groups.set(c.m,[]);groups.get(c.m).push(c)}
  $('field').innerHTML=[...groups.values()].map(group=>{
   const m=Number(group[0].m),owner=v.ppukOwners?.[m],stack=group.length===3&&owner!==undefined,ownerLabel=owner===-1?'바닥 뻑':owner===i&&!v.spectator?'내 뻑':escape(names[owner]||'상대')+' 뻑',extras=v.ppukBonuses?.[m]||[]
   return '<div class="field-group'+(stack?' ppuk-stack':'')+'"'+(stack?' title="'+m+'월 '+ownerLabel+' 3장"':'')+'>'+[...group,...extras].map(c=>{const ok=pick&&v.pending?.a.some(x=>x.id===c.id);return card(c,ok,ok)}).join('')+(stack?'<span class="ppuk-marker">'+ownerLabel+'</span>':'')+'</div>'
  }).join('')+(v.pending?'<div class="field-group">'+card(v.pending.c,false,true)+'</div>':'')
  $('hand').innerHTML=sorted(v.hand).map(c=>card(c,mine,mine&&(!c.m||v.field.some(f=>f.m===c.m)),byMonth.get(c.m))).join('')+Array.from({length:v.credits[i]},()=>mine?'<button type="button" class="card bomb-card" data-bomb-draw aria-label="폭탄패 사용, 덱에서 한 장 뒤집기"><b>폭탄패</b><small>뒤집기</small></button>':'<span class="card bomb-card"><b>폭탄패</b></span>').join('')
  fitCards()
  return {mine,pick,actions}
 }
 return {render,card,fitCards}
}
