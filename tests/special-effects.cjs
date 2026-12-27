const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8')
const {specialNotice,captureProgressNotice,stolenCardIds,brightSaleNotice,createSpecialEffect}=require('../src/effects/special.js')
const {drawImpactPlan,handImpactPlan,bombImpactPlan,captureFieldLayout,fieldReflowPlan,impactReplacesEvent}=require('../src/effects/motion.js')
const make=n=>vm.runInNewContext(read('src/engine.js')+'\nengine('+n+')')
const e=make(2),model=require('../src/online/model.js')(e),c=id=>e.cards[id]
const names=['나','유나'],cfg={...e.defaults,ppuk:true,jjok:true,ttadak:true,sweep:true}
const notice=(events,extra={})=>specialNotice({events,actor:0,seat:0,names,...extra})
function fixture(field,hand,draw,rules=cfg){
 return {rules,field:field.map(c),hand:[hand.map(c),[c(16)]],d:[c(28),c(draw)],won:[[],[c(14),c(15),c(18)]],go:[0,0],last:[99,99],turn:0,starter:0,phase:'play',pending:null,played:null,log:[],events:[],result:''}
}
function play(s){e.act(s,s.hand[0][0]);if(s.phase==='pick')e.act(s,s.pending.a[0]);e.act(s,null);if(s.phase==='pick')e.act(s,s.pending.a[0]);return s}
let s=play(fixture([1],[0,4],2))
let n=notice(s.events);assert.equal(n.key,'ppuk');assert.equal(n.title,'첫뻑!');assert(n.extras.includes('첫뻑 보상 기준 7P'));assert.equal(s.field.length,3)
assert.equal(notice(play(fixture([1],[0,4],2,{...cfg,ppuk:false,sweep:false})).events),null)
s=play(fixture([5],[0,4],2));n=notice(s.events);assert.equal(n.key,'jjok');assert(n.extras.includes('상대 피 카드 +1장'))
s=play(fixture([1,2,5],[0,4],3));n=notice(s.events);assert.equal(n.key,'ttadak');assert(n.extras.includes('첫따닥 보상 기준 7P'))
s=play(fixture([1,5],[0,8],4));assert.equal(notice(s.events).key,'sweep')
for(const owner of [0,1,-1]){
 s=fixture([0,1,2],[3,4],8);s.ppukOwners={1:owner};s.won[1]=[c(14)];e.act(s,c(3))
 n=notice(s.events);assert.equal(n.key,owner===0?'self':'recover');assert(n.extras.includes('상대 피 카드 +1장'),'show actual stolen cards, not rule maximum')
}
s=fixture([3,5],[0,1,2,4],8);e.act(s,{type:'bomb',month:1})
n=notice(s.events,{kind:'bomb',reveal:[c(0),c(1),c(2)]});assert.equal(n.key,'bomb');assert(n.caption.includes('승리 시 ×2'));assert.equal(n.cards.length,0);assert.equal(n.month,'1')
s=fixture([5],[0,1,2,4],8);const revealed=s.hand[0].filter(x=>x.m===1);e.act(s,{type:'shake',month:1,cardId:2})
n=notice(s.events,{kind:'shake',reveal:revealed,selectedId:2});assert.equal(n.key,'shake');assert.equal(n.selectedId,2);assert.deepEqual(Array.from(n.cards,x=>x.id),[0,1,2])
assert.equal(notice(['1월 흔들기 · 공개'],{reveal:revealed,selectedId:20}).selectedId,null)
assert.equal(notice(['폭탄패 · 덱에서 한 장 뒤집기']).key,'bombdraw')
assert.equal(notice(['국진 · 쌍피로 전환']).caption,'쌍피로 전환')
assert.equal(notice(['막판 · 세 장 획득']).key,'last')
assert.equal(notice(['총통 계속 · 승리 시 ×4']).key,'total')
assert.equal(notice(['조커 · 피 3장','조커 · 피 3장']).caption,'조커 2장 · 피 6장 가치')
n=notice(['자뻑 회수 · 상대 피 카드 2장 획득','쓸 · 상대 피 카드 1장 획득','조커 · 피 2장'])
assert.equal(n.key,'self');assert(n.extras.includes('쓸!'));assert(n.extras.includes('상대 피 카드 +3장'));assert(n.extras.includes('조커 1장 · 피 2장 가치'))
n=notice(['뻑 · 세 장을 바닥에','3연뻑 · 21P'],{fixed:{label:'삼뻑',points:7}});assert.equal(n.key,'triple');assert(n.extras.includes('3연뻑 보상 기준 21P'))
assert.equal(notice(['자뻑 회수 · 상대 피 카드 0장 획득']).extras[0],'상대 피 카드 0장')
assert.equal(notice(['고!','낸 패 1월 피','피박']),null)
assert.equal(brightSaleNotice({forced:true,sold:2,price:3,sitter:3},0,['나','유나','카이','렌']).who,'렌')
assert.equal(brightSaleNotice({forced:false,sold:0,price:0,sitter:0},0,names),null)
// A hand capture can temporarily finish a ribbon set, but a ppuk removes
// those cards again. The celebration compares the resolved turn result.
for(const drawn of [3,8]){
 const round=fixture([0,5],[1,4],drawn);round.won[0]=[c(5),c(9)];round.field=[c(0),c(12)]
 const before=round.won.map(a=>a.slice())
 e.act(round,c(1))
 assert.equal(captureProgressNotice({before,after:round.won,actor:0,seat:0,names,rules:cfg,score:e.score}).key,'combo')
 e.act(round,null)
 const completed=captureProgressNotice({before,after:round.won,actor:0,seat:0,names,rules:cfg,score:e.score})
 if(drawn===3){assert(round.events.some(t=>t.startsWith('뻑 ·')));assert.equal(completed,null)}
 else{assert.equal(completed.title,'홍단!');assert(completed.caption.includes('현재 3점'))}
}
const beforePip=[[],[c(14)]],afterPip=[[c(14)],[]]
assert.deepEqual(stolenCardIds(beforePip,afterPip,0),[14])
assert.equal(captureProgressNotice({before:[[],[]],after:[[c(1),c(5),c(9)],[]],actor:0,seat:0,names,rules:{...cfg,red:false},score:e.score}),null)

// Online public snapshots for both seats preserve the same event, not hidden hand.
let m=model.create(e.defaults,0);m.s=fixture([3,5],[0,1,2,4],8);m.s.online=true
assert(model.apply(m,0,{type:'bomb',month:1},1))
for(const seat of [0,1]){
 const v=model.snapshot(m,seat),f=v.motion.frames[0],n=specialNotice({events:f.events,kind:f.kind,actor:f.seat,seat,names:['방장','손님'],reveal:f.reveal})
 assert.equal(n.key,'bomb');assert.equal(n.who,seat===0?'나':'방장');assert.equal(n.cards.length,0)
 assert.equal(v.motion.frames[1].events.some(t=>t.includes('월 폭탄 ·')),false)
}
m=model.create(e.defaults,0);m.s=fixture([5],[0,1,2,4],8);m.s.online=true
assert(model.apply(m,0,{type:'shake',month:1,cardId:2},1))
const shake=m,guest=model.snapshot(shake,1);assert.equal(guest.motion.frames[0].reveal.length,3);assert(guest.motion.frames.every(f=>!('hands' in f.board)))
m=model.create(e.defaults,0);m.s=fixture([5],[0,1,2,4],8);Object.assign(m.s,{phase:'total',totalOwner:0,totalMonth:1,totalMultiplier:[0,0],online:true})
assert(model.apply(m,0,{type:'total-stop'},2));assert.equal(model.snapshot(m,1).fixedSpecial.label,'총통');assert(!('hand' in model.snapshot(m,1).fixedSpecial))
// DOM rendering, cancellation and no hidden card images on other situations.
function element(){return {hidden:true,children:[],append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},setAttribute(k,v){this[k]=v},getBoundingClientRect(){return {left:0,top:0,width:40,height:60}}}}
global.document={createElement:element}
;(async()=>{
 const el=element(),effect=createSpecialEffect(el,{art:c=>'card-'+c.id,reduced:()=>true})
 const reveal=notice(['1월 흔들기 · 공개 · 승리 시 ×2'],{kind:'shake',reveal:[c(0),c(1),c(2)],selectedId:1})
 const p=effect.show(reveal);assert(!el.hidden);assert(el.className.includes('fx-shake'))
 const panel=el.children[1];assert.equal(panel.children.find(x=>x.className==='special-headline').textContent,'흔들기!')
 assert.equal(panel.children.find(x=>x.className==='special-reveal').children.length,3)
 assert(panel.children.find(x=>x.className==='special-reveal').children[1].className.includes('selected-reveal'))
 assert.equal(panel.children.find(x=>x.className==='special-multiplier').textContent,'×2')
 const replacement=effect.show({...notice(['뻑 · 세 장을 바닥에']),ms:5});await p;assert(el.className.includes('fx-ppuk'));assert(!el.hidden)
 await replacement;assert(el.hidden);assert.equal(el.children.length,0)
 const another=effect.show(reveal);effect.cancel();await another;assert(el.hidden)
 // Real online motion controller with mock visual surface. Both normal and reduced
 // movement keep the revision locked until the static/animated notice has completed.
 const previous={...guest,rev:guest.rev-1,round:guest.round,phase:'play'},next={...guest,phase:'end',motion:{...guest.motion,frames:[guest.motion.frames[0]]}}
 for(const reduce of [false,true]){
  const seen=[],renders=[],nodes=new Map(),played=[]
  let resolveFx
  const sandbox={specialNotice,brightSaleNotice,drawImpactPlan,handImpactPlan,bombImpactPlan,captureFieldLayout,fieldReflowPlan,impactReplacesEvent,matchMedia:()=>({matches:reduce}),innerWidth:400,
   document:{querySelectorAll:()=>[],querySelector:()=>null},isNewDeal:()=>false,
   createCardFlight:()=>({fly:p=>{played.push(p);return Promise.resolve()},cancel(){}}),createDealMotion:()=>({board:()=>Promise.resolve(),cancel(){}}),
   createDecisionEffect:()=>({show:()=>Promise.resolve(),cancel(){}}),createSpecialEffect:()=>({show(n){if(!n)return Promise.resolve();seen.push(n);return new Promise(r=>resolveFx=r)},cancel(){resolveFx?.()}})}
  const factory=vm.runInNewContext(read('src/online/motion.js').replace('export function','function')+'\nonlineMotion',sandbox)
  const controller=factory({art:()=>'',cards:e.cards,element:k=>{if(!nodes.has(k))nodes.set(k,element());return nodes.get(k)},sounds:{sound(){},eventSound(){}},names:()=>['방장','손님']})
  let run=controller.run(previous,next,(v,locked)=>renders.push([v.phase,locked]))
  assert.equal(seen[0].key,'shake');assert.equal(seen[0].selectedId,2);assert.deepEqual(renders.at(-1),['motion',true]);assert.equal(played.length,0);resolveFx();await run
  assert.equal(played.length,reduce?0:1)
  assert.deepEqual(renders.at(-1),['end',false])
  renders.length=0;seen.length=0;played.length=0
  run=controller.run(previous,next,(v,locked)=>renders.push([v.phase,locked]));controller.cancel();await run
  assert(!renders.some(x=>x[0]==='end'),'cancelled revision must not render completion');assert.equal(played.length,0)
 }
 // The real online engine's two-frame hand + draw sequence must never
 // celebrate a provisional set that is undone in the second frame.
 for(const drawn of [3,8]){
  const live=model.create(e.defaults,0),round=fixture([0,12],[1,4],drawn);round.won[0]=[c(5),c(9)];round.online=true;live.s=round
  const before=JSON.parse(JSON.stringify(model.snapshot(live,1)));assert(model.apply(live,0,{type:'card',id:1},1))
  const after=model.snapshot(live,1),seen=[],nodes=new Map()
  const sandbox={specialNotice,captureProgressNotice,brightSaleNotice,drawImpactPlan,handImpactPlan,bombImpactPlan,impactReplacesEvent,matchMedia:()=>({matches:true}),innerWidth:400,
   document:{querySelectorAll:()=>[],querySelector:()=>null},isNewDeal:()=>false,
   createCardFlight:()=>({cancel(){}}),createDealMotion:()=>({cancel(){}}),createDecisionEffect:()=>({cancel(){}}),
   createSpecialEffect:()=>({show:async n=>{if(n)seen.push(n)},cancel(){}})}
  const factory=vm.runInNewContext(read('src/online/motion.js').replace('export function','function')+'\nonlineMotion',sandbox)
  const controller=factory({art:()=>'',cards:e.cards,element:k=>{if(!nodes.has(k))nodes.set(k,element());return nodes.get(k)},sounds:{sound(){},eventSound(){}},names:()=>['방장','손님'],score:e.score})
  await controller.run(before,after,()=>{})
  assert.equal(seen.some(x=>x.key==='combo'),drawn===8)
 }
 // Single-controller lock and outcome handoff: the last cut-in precedes win UI.
 const game=read('src/game.js'),snippet=game.slice(game.indexOf(' function presentSpecial('),game.indexOf(' function positions('))
 let release;const order=[],scope={s:{phase:'end'},decisionBusy:false,specialBusy:false,drawDelay:620,render:()=>order.push(scope.decisionBusy?'locked':'render'),finishRound:()=>order.push('settlement'),eventSound:()=>order.push('sound'),impactReplacesEvent,specialEffect:{show:()=>new Promise(r=>release=r)}}
 vm.runInNewContext(snippet+'\npresentSpecial({key:"triple"},{n:1})',scope)
 assert(scope.decisionBusy&&scope.specialBusy);assert.deepEqual(order,['locked','sound']);release()
 await new Promise(r=>setImmediate(r));assert.deepEqual(order,['locked','sound','render','settlement']);assert(!scope.decisionBusy)
 for(const file of ['index.html','online.html'])assert(read(file).includes('src/effects/special.js?v=42'))
 console.log('Special scenes: real engine events, actual card counts, simultaneous events, shake privacy, 4-seat seller, online fixed win, cancellation, reduced motion and single result order passed')
})().catch(err=>{console.error(err);process.exitCode=1})
