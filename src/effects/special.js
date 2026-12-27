// One presentation contract for single-player and revisioned online frames.
// Read only new, public engine events and explicitly revealed shake cards.
const specialThemes={
 bomb:{title:'폭탄!',caption:'같은 달 4장 획득 · 승리 시 ×2',symbol:'✹',ms:820,rank:90},
 shake:{title:'흔들기!',caption:'같은 달 3장 공개 · 승리 시 ×2',symbol:'✦',ms:990,rank:85},
 ppuk:{title:'뻑!',caption:'같은 달 3장이 바닥에 남았습니다',symbol:'!',ms:860,rank:65},
 recover:{title:'뻑 회수!',caption:'겹쳐 있던 패까지 4장 획득',symbol:'↗',ms:920,rank:75},
 self:{title:'자뻑 회수!',caption:'내가 만든 뻑을 되찾았습니다',symbol:'↻',ms:1000,rank:80},
 jjok:{title:'쪽!',caption:'낸 패와 뒤집은 패가 일치',symbol:'✦',ms:750,rank:50},
 ttadak:{title:'따닥!',caption:'같은 달 4장 획득',symbol:'✧',ms:870,rank:60},
 sweep:{title:'쓸!',caption:'바닥패를 모두 획득',symbol:'≋',ms:900,rank:70},
 joker:{title:'조커!',caption:'보너스 패 획득',symbol:'★',ms:730,rank:40},
 total:{title:'총통!',caption:'같은 달 4장을 모았습니다',symbol:'四',ms:1140,rank:100},
 triple:{title:'삼뻑!',caption:'특수 승리',symbol:'三',ms:1140,rank:105},
 last:{title:'막판 획득!',caption:'같은 달 3장 획득',symbol:'三',ms:730,rank:45},
 gukjin:{title:'국진!',caption:'국진패 용도 변경',symbol:'↔',ms:700,rank:35},
 bombdraw:{title:'폭탄패!',caption:'손패 대신 더미에서 한 장 뒤집기',symbol:'↓',ms:660,rank:30},
 sale:{title:'광팔기!',caption:'광값 정산',symbol:'光',ms:950,rank:88}
}
function specialNotice({events=[],kind,actor,seat,names=[],reveal=[],selectedId=null,fixed=null}={}){
 const effects=new Map(),bonuses=[],extras=[]
 let stolen=0,hasSteal=false,jokers=0,jokerPip=0
 const add=(key,caption=null,title=null)=>{if(!effects.has(key))effects.set(key,{key,...specialThemes[key],...(caption?{caption}:{}),...(title?{title}:{})})}
 for(const line of events){
  if(typeof line!=='string')continue
  const steal=line.match(/상대 피 카드 (\d+)장 획득/);if(steal){hasSteal=true;stolen+=Number(steal[1])}
  if(/^\d+월 폭탄(?: ·|$)/.test(line))add('bomb')
  else if(/^\d+월 흔들기 ·/.test(line))add('shake')
  else if(/^자뻑 회수(?: ·|$)/.test(line))add('self')
  else if(/^뻑 회수(?: ·|$)/.test(line))add('recover')
  else if(/^뻑 ·/.test(line))add('ppuk')
  else if(/^쪽(?: ·|$)/.test(line))add('jjok')
  else if(/^따닥(?: ·|$)/.test(line))add('ttadak')
  else if(/^쓸(?: ·|$)/.test(line))add('sweep')
  else if(/^조커 ·/.test(line)){jokers++;jokerPip+=Number(line.match(/조커 · 피 (\d+)장/)?.[1]||0);add('joker')}
  else if(/^총통 계속 ·/.test(line))add('total','계속하기 · 승리 시 ×4','총통 계속!')
  else if(/^막판 · 세 장 획득/.test(line))add('last')
  else if(/^국진 ·/.test(line))add('gukjin',line.includes('쌍피')?'쌍피로 전환':'열끗 유지')
  else if(/^폭탄패 ·/.test(line))add('bombdraw')
  const bonus=line.match(/^(첫뻑|2연뻑|3연뻑|첫따닥) · (\d+)P$/)
  if(bonus){bonuses.push({label:bonus[1],points:Number(bonus[2])});add(bonus[1]==='첫따닥'?'ttadak':'ppuk')}
 }
 if(kind==='bomb'||kind==='shake')add(kind)
 if(fixed&&['총통','삼뻑'].includes(fixed.label)){
  add(fixed.label==='삼뻑'?'triple':'total',Number.isFinite(fixed.points)?'특수 승리 · '+fixed.points+'점':'특수 승리')
 }
 if(!effects.size||!Number.isInteger(actor)||actor<0||actor>=names.length)return null
 const ordered=[...effects.values()].sort((a,b)=>b.rank-a.rank),main=ordered[0]
 if(main.key==='ppuk'){const bonus=bonuses.find(b=>b.label.includes('뻑'));if(bonus)main.title=bonus.label+'!'}
 if(main.key==='joker'&&jokers)main.caption='조커 '+jokers+'장 · 피 '+jokerPip+'장 가치'
 for(const item of ordered.slice(1))extras.push(item.key==='joker'&&jokers?'조커 '+jokers+'장 · 피 '+jokerPip+'장 가치':item.title)
 if(hasSteal)extras.push('상대 피 카드 '+(stolen?'+'+stolen+'장':'0장'))
 for(const b of bonuses)extras.push(b.label+' 보상 기준 '+b.points+'P')
 const revealed=main.key==='shake'?reveal.filter(c=>Number.isInteger(c?.id)&&c.id>=0&&c.id<48&&Number.isInteger(c.m)&&c.m>=1&&c.m<=12).slice(0,3):[]
 return {...main,who:actor===seat?'나':names[actor]||'상대',own:actor===seat,extras,month:events.map(s=>typeof s==='string'?s.match(/^(\d+)월 (?:폭탄|흔들기)/)?.[1]:null).find(Boolean)||null,
  // Only explicitly public shake cards are displayed by this event parser.
  // Seller-only cards are handled separately in brightSaleNotice.
  cards:revealed,selectedId:revealed.some(c=>c.id===selectedId)?selectedId:null}
}
// Compare only public captured cards at a completed turn boundary. Hand
// captures are provisional until the deck draw/pick has resolved (ppuk).
function captureProgressNotice({before=[],after=[],actor,seat,names=[],rules,score}={}){
 if(typeof score!=='function'||!rules||!Number.isInteger(actor)||actor<0||actor>=names.length||!Array.isArray(before[actor])||!Array.isArray(after[actor]))return null
 const a=before[actor],b=after[actor],delta=score(b,rules).total-score(a,rules).total
 const count=(cards,k)=>cards.filter(c=>c.k===k).length
 const combos=[['새','고도리','godori',5],['홍단','홍단','red',3],['청단','청단','blue',3],['초단','초단','grass',3]]
  .filter(([k,,rule])=>rules[rule]&&count(a,k)<3&&count(b,k)===3)
 if(!combos.length&&delta<=0)return null
 return {key:combos.length?'combo':'progress',title:combos.length?combos[0][1]+'!':'+'+delta+'점',
  caption:(combos.length&&delta>0?'+'+delta+'점 · ':'')+'현재 '+score(b,rules).total+'점',
  symbol:combos.length?'✦':'+',ms:combos.length?740:510,who:actor===seat?'나':names[actor]||'상대',own:actor===seat,
  extras:combos.slice(1).map(([,name,,points])=>name+' +'+points+'점'),cards:[]}
}
function stolenCardIds(before=[],after=[],actor){
 const ids=new Set(before.flatMap((a,k)=>k===actor?[]:a.map(c=>c.id)))
 return (after[actor]||[]).filter(c=>ids.has(c.id)&&['피','쌍피','조커'].includes(c.k)).map(c=>c.id)
}
// A sale receipt is public point accounting; actual receipts may be capped by
// the payers' remaining balances. Only the seller's own known cards can appear.
function brightSaleNotice({forced,sold,price,sitter,receipt=null,saleCards=[]},seat,names){
 if(!forced||!Array.isArray(names)||!Number.isInteger(sitter)||sitter<0||sitter>=names.length)return null
 const own=sitter===seat,valid=receipt?.kind==='sell'&&receipt.winner===sitter&&Array.isArray(receipt.before)&&Array.isArray(receipt.after)
 const received=valid?receipt.after[sitter]-receipt.before[sitter]:sold?null:0
 const delta=valid?receipt.after[seat]-receipt.before[seat]:null
 const total=Number.isFinite(received)&&received>=0?received:null
 const cards=own&&Array.isArray(saleCards)?saleCards.filter(c=>Number.isInteger(c?.id)&&c.id>=0&&c.id<48&&Number.isInteger(c.m)&&c.m>=1&&c.m<=12&&['광','쌍피'].includes(c.k)).slice(0,7):[]
 const revealed=cards.length===sold&&new Set(cards.map(c=>c.id)).size===cards.length?cards:[]
 const extras=[]
 if(!own&&delta<0)extras.push('내 지출 '+Math.abs(delta)+'P')
 if(receipt?.capped&&valid)extras.push('잔액 한도 적용')
 const caption=sold?(revealed.length?['광','쌍피'].map(k=>{const n=revealed.filter(c=>c.k===k).length;return n?k+' '+n+'장':''}).filter(Boolean).join(' · ')+' 판매':'판매 패 '+sold+'장')+' · 각 '+price+'P 기준':'판매할 광·쌍피 없음'
 return {key:'sale',...specialThemes.sale,title:own&&total>0?'광팔기 성공!':sold?'광팔기!':'광팔기',who:own?'나':names[sitter]||'상대',own,cards:revealed,extras,caption,pointText:total===null?null:total>0?'+'+total+'P':'0P',ms:own?1800:1200}
}
function createSpecialEffect(element,{art=()=>'',reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}={}){
 let timer=null,finish=null
 function cancel(){
  clearTimeout(timer);timer=null;element.hidden=true;element.replaceChildren();const resolve=finish;finish=null;resolve?.()
 }
 function show(notice){
  cancel();if(!notice)return Promise.resolve()
  const make=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text!==undefined)el.textContent=text;return el}
  element.className='special-effect special-cutin fx-'+notice.key
  const atmosphere=make('div','special-atmosphere');atmosphere.setAttribute('aria-hidden','true')
  const panel=make('div','special-panel'),emblem=make('span','special-emblem',notice.symbol);emblem.setAttribute('aria-hidden','true')
  const owner=make('span','special-actor',notice.who+(notice.month?' · '+notice.month+'월':''))
  const headline=make('strong','special-headline',notice.title)
  const caption=make('span','special-caption',notice.caption)
  panel.append(owner,emblem,headline,caption)
  if(notice.key==='sale'&&notice.pointText!=null)panel.append(make('b','special-sale-points',notice.pointText))
  if(['bomb','shake'].includes(notice.key)){
   const multiplier=make('span','special-multiplier','×2');multiplier.setAttribute('aria-hidden','true');panel.append(multiplier)
  }
  if(notice.cards?.length){const row=make('div','special-reveal');for(const c of notice.cards){const img=make('img','special-revealed-card');img.src=art(c);img.alt=c.m+'월 '+c.k+(c.id===notice.selectedId?' · 낼 패':'');if(c.id===notice.selectedId)img.className+=' selected-reveal';row.append(img)}panel.append(row)}
  if(notice.extras?.length){const row=make('div','special-extras');for(const label of notice.extras)row.append(make('span','special-chip-result',label));panel.append(row)}
  element.replaceChildren(atmosphere,panel);element.hidden=false
  return new Promise(resolve=>{finish=resolve;timer=setTimeout(cancel,reduced()?Math.min(notice.ms,notice.key==='sale'?1100:650):notice.ms)})
 }
 return {show,cancel}
}
if(typeof module!=='undefined')module.exports={specialNotice,captureProgressNotice,stolenCardIds,brightSaleNotice,createSpecialEffect}
