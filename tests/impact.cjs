// Pure motion planning, timing and cancellation with a minimal Web Animations mock.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {captureFieldLayout,fieldReflowPlan,drawImpactPlan,handImpactPlan,bombImpactPlan,drawContact,impactReplacesEvent}=require('../src/effects/motion.js')
const c=(id,m=1)=>({id,m}),card=c(1),pair=c(2),other=c(3,2),second=c(4)
assert.equal(drawImpactPlan(c(9,0),[pair],[],null,[]),null)
assert.deepEqual(drawImpactPlan(card,[other],[],null,['조커 · 피 2장']),{kind:'miss',ids:[],returned:false,choice:false})
assert.deepEqual(drawImpactPlan(card,[pair,other],[],null,[]).ids,[2])
assert.equal(handImpactPlan(card,[other]),null)
assert.equal(handImpactPlan(c(9,0),[pair]),null)
assert.deepEqual(handImpactPlan(card,[pair,other]).ids,[2])
assert.equal(handImpactPlan(card,[pair],[],null,['뻑 회수']).kind,'recover')
for(const [event,kind] of [['쪽','jjok'],['따닥','ttadak'],['뻑 회수','recover'],['자뻑 회수','self']]){
 const p=drawImpactPlan(card,[pair],[],null,[event]);assert.equal(p.kind,kind);assert(impactReplacesEvent(kind,kind))
}
const ppuk=drawImpactPlan(card,[],[card,pair,second],null,['뻑 · 세 장을 바닥에','첫뻑 · 7P'])
assert.equal(ppuk.kind,'ppuk');assert.deepEqual(ppuk.ids,[2,4]);assert(ppuk.returned)
const pending=drawImpactPlan(card,[pair,second],[],{c:card,a:[pair,second]},[])
assert(pending.choice);assert.equal(pending.kind,'match');assert(handImpactPlan(card,[pair,second],[],{c:card,a:[pair,second]}).choice)
const a={left:60,top:80,width:40,height:60},b={left:108,top:80,width:40,height:60},dest={left:180,top:250,width:20,height:30},field={left:10,top:45,width:260,height:180}
const at=drawContact(pending,[a,b],dest,field)
assert(at.left>a.left&&at.left<b.left);assert.equal(at.width,a.width)
assert.equal(drawContact({kind:'miss'},[],dest,field),dest);assert.equal(drawContact(ppuk,[a,b],dest,field),dest)
const matched=drawImpactPlan(card,[pair],[],null,[])
const touch=drawContact(matched,[a],dest,field);assert(touch.left>a.left&&touch.left<a.left+a.width);assert.equal(touch.width,40)
assert(!impactReplacesEvent('match','sweep'))
const bombPlan=bombImpactPlan([card,pair,second],[c(5),other],1)
assert.deepEqual(bombPlan,{kind:'bomb',ids:[5],arrivals:[1,2],primary:4})
assert.equal(bombImpactPlan([card,pair],[c(5)],1),null)
assert.equal(bombImpactPlan([card,pair,second],[c(5),c(6)],1),null)
assert(impactReplacesEvent('bomb','bomb'))

// Real engine draws: plan only follows the actual normal draw, even with joker prefix.
const engine=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine')
let count=0,withJoker=0,handHits=0,handMisses=0,ppuks=0
for(const n of [2,3])for(let q=0;q<130;q++){
 const e=engine(n),s=e.deal({...e.defaults,jokerCount:4,difficulty:1},q%n)
 for(let steps=0;s.phase!=='end';steps++){
  assert(steps<150)
  const phase=s.phase
  if(phase==='draw'){
   const drawn=s.d.findLast(x=>x.m),before=s.field.slice(),events=s.events.length
   if(drawn&&!s.d.at(-1).m)withJoker++
   e.act(s,null)
   if(!drawn)continue
   const p=drawImpactPlan(drawn,before,s.field,s.pending,s.events.slice(events))
   assert(p)
   const expected=before.filter(x=>x.m===drawn.m)
   if(!p.returned)assert.deepEqual(Array.from(p.ids),Array.from(expected,x=>x.id))
   if(p.kind==='ppuk'){assert.equal(p.ids.length,2);ppuks++}
   if(s.phase==='pick'){assert.equal(p.kind,'match');assert(p.choice)}
   if(!expected.length&&!p.returned)assert.equal(p.kind,'miss')
   count++;continue
  }
  const next=phase==='play'?e.ai(s):phase==='pick'?s.pending.a[0]:phase==='go'?e.aiGo(s):phase==='gukjin'?e.aiGukjin(s):'total-stop'
  const before=phase==='play'?s.field.slice():[],handCard=phase==='play'&&next?.m?next:null
  e.act(s,next)
  if(handCard){
   const expected=before.filter(x=>x.m===handCard.m),plan=handImpactPlan(handCard,before,s.field,s.pending,s.events)
   assert.equal(!!plan,expected.length>0)
   if(plan){assert.deepEqual(Array.from(plan.ids),Array.from(expected,x=>x.id));handHits++}
   else handMisses++
  }
 }
}
assert(count>1000);assert(withJoker>0);assert(handHits>100);assert(handMisses>100);assert(ppuks>10)
console.log(count+' real engine draws; '+withJoker+' with joker prefix; '+ppuks+' ppuk stacks; '+handHits+' matched and '+handMisses+' unmatched hand plays passed')

// Resolve animations manually: impact must not happen on launch or on flip,
// only after the approach lands. Collection must wait for the hit pulse.
let reduced=false,animations=[],nodes=[]
function element(bounds){
 const classes=new Set()
 const obj={style:{},children:[],classes,rect:bounds,attrs:{},
  setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},cloneNode(){const clone=element(this.rect);clone.dataset={...this.dataset};for(const c of classes)clone.classList.add(c);return clone},
  classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
  append(...cs){this.children.push(...cs);for(const c of cs)c.parent=this},
  replaceChildren(){for(const c of this.children.slice())c.remove()},
  getBoundingClientRect(){return this.rect},
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)},
  animate(frames,opts){let resolve,reject;const finished=new Promise((r,j)=>{resolve=r;reject=j});const an={finished,resolve,reject,cancel:()=>reject(Error('cancelled')),frames,opts,node:this};animations.push(an);return an}}
 nodes.push(obj);return obj
}
const document={createElement:()=>element(),querySelectorAll:q=>nodes.filter(x=>x.classes.has(q.slice(1)))}
const motionSource=fs.readFileSync(__dirname+'/../src/effects/motion.js','utf8')
const motionContext=vm.createContext({document,matchMedia:()=>({matches:reduced}),getComputedStyle:()=>({boxShadow:'test shadow',borderRadius:'3px'})})
vm.runInContext(motionSource,motionContext)
const create=vm.runInContext('createCardFlight',motionContext)
const capture=vm.runInContext('captureFieldLayout',motionContext)
const layer=element(),target=element(dest),victim=element({...dest,left:205}),deck={left:20,top:60,width:20,height:30},hits=[]
const flights=create(layer)
const opts={src:'drawn',from:deck,target,contact:touch,kind:'match',companions:[{src:'victim',from:a,target:victim,hold:true}],onImpact:k=>hits.push(k)}
async function tick(){for(let i=0;i<12;i++)await Promise.resolve()}
;(async()=>{
 const promise=flights.impact(opts)
 assert.equal(hits.length,0);assert(target.classes.has('motion-target'));assert(victim.classes.has('motion-target'));assert.equal(animations.length,3)
 animations[1].resolve();animations[2].resolve();await tick();assert.equal(hits.length,0)
 animations[0].resolve();await tick();assert.deepEqual(hits,['match']);assert.equal(animations.length,6)
 assert.equal(layer.children.filter(x=>x.className==='card-impact-ring').length,1)
 // Bounce and struck-card shake must finish before either collection flight begins.
 animations[3].resolve();await tick();assert.equal(animations.length,6)
 animations[4].resolve();await tick();assert.equal(animations.length,8)
 animations[5].resolve();animations[6].resolve();animations[7].resolve();await promise
 assert(!target.classes.has('motion-target'));assert(!victim.classes.has('motion-target'));assert.equal(layer.children.length,0)
 animations=[];const cancel=flights.impact(opts);flights.cancel();await cancel;assert.equal(hits.length,1);assert.equal(layer.children.length,0);assert(!target.classes.has('motion-target'))
 reduced=true;animations=[];await flights.impact(opts);assert.equal(hits.length,2);assert.equal(animations.length,0)
 // Visible hand hits never flip; their approach and collection are faster.
 reduced=false;animations=[];hits.length=0
 const hand=flights.impact({...opts,origin:'hand',flip:false})
 assert.equal(animations.length,1);assert.equal(animations[0].opts.duration,220);assert.equal(hits.length,0)
 animations[0].resolve();await tick();assert.deepEqual(hits,['match'])
 animations[1].resolve();animations[2].resolve();animations[3].resolve();await tick()
 assert.equal(animations.length,6);assert.equal(animations[4].opts.duration,135)
 animations[4].resolve();animations[5].resolve();await hand
 // A completed hand hit must not close the gap in the rest of the
 // field when the post-action DOM is rendered. The old positions and
 // sizes persist until both won cards have arrived in the pile.
 const oldRest=element({...b,left:155}),oldStable=element({...b,left:215})
 oldRest.dataset={id:'3'};oldStable.dataset={id:'4'}
 const oldVictim=element(a);oldVictim.dataset={id:'2'}
 const mark=element({left:165,top:138,width:28,height:12});mark.classList.add('ppuk-marker')
 mark.parentElement={querySelectorAll:()=>[oldRest,oldStable]}
 const oldField={querySelectorAll:()=>[oldVictim,oldRest,oldStable,mark]}
 const beforeLayout=capture(oldField,matched)
 assert.equal(beforeLayout.length,4)
 assert.equal(capture(oldField,ppuk).length,0)
 assert.equal(capture(oldField,pending).length,0)
 assert.equal(capture(oldField,{kind:'miss'}).length,0)
 const newRest=element({...oldRest.rect,left:112,width:44,height:66}),newStable=element(oldStable.rect)
 newRest.dataset={id:'3'};newStable.dataset={id:'4'}
 const newMark=element({...mark.rect,left:125,top:144});newMark.classList.add('ppuk-marker')
 newMark.parentElement={querySelectorAll:()=>[newRest,newStable]}
 const newField={querySelectorAll:()=>[newRest,newStable,newMark]}
 const parked=fieldReflowPlan(newField,beforeLayout,[1,2])
 assert.equal(parked.length,3)
 const rest=parked.find(x=>x.target===newRest),badge=parked.find(x=>x.target===newMark)
 animations=[];hits.length=0
 const reorder=flights.impact({...opts,origin:'hand',flip:false,resting:parked})
 assert.equal(animations.length,1)
 assert(newRest.classes.has('motion-target'));assert(newMark.classes.has('motion-target'));assert(!newStable.classes.has('motion-target'))
 assert.equal(rest.clone.style.left,'155px');assert.equal(rest.clone.style.width,'40px')
 assert(layer.children.includes(rest.clone));assert(layer.children.includes(badge.clone))
 animations[0].resolve();await tick()
 assert.equal(animations.length,4)
 assert(animations.every(x=>x.node!==rest.clone&&x.node!==badge.clone))
 animations[1].resolve();animations[2].resolve();animations[3].resolve();await tick()
 assert.equal(animations.length,6)
 assert(animations.every(x=>x.node!==rest.clone&&x.node!==badge.clone))
 animations[4].resolve();await tick();assert.equal(animations.length,6)
 animations[5].resolve();await tick();assert.equal(animations.length,8)
 assert.equal(animations[6].node,rest.clone);assert.equal(animations[7].node,badge.clone)
 assert.equal(animations[6].opts.duration,155);assert(animations[6].frames[1].transform.includes('translate3d(-43px,0px,0) scale(1.1,1.1)'))
 assert(newRest.classes.has('motion-target'))
 animations[6].resolve();animations[7].resolve();await reorder
 assert(!newRest.classes.has('motion-target'));assert(!newMark.classes.has('motion-target'));assert.equal(layer.children.length,0)
 animations=[];const abortReflow=flights.impact({...opts,origin:'hand',flip:false,resting:parked})
 animations[0].resolve();await tick();animations.slice(1,4).forEach(x=>x.resolve());await tick();animations.slice(4,6).forEach(x=>x.resolve());await tick()
 assert.equal(animations.length,8);flights.cancel();await abortReflow
 assert(!newRest.classes.has('motion-target'));assert(!newMark.classes.has('motion-target'));assert.equal(layer.children.length,0)
 console.log('Unchanged field cards and existing markers hold their original position/size through impact and collection, then reflow, with cancellation cleanup')
 // On a ppuk both captured cards return to the exact new stacked
 // positions, then share the strong impact pulse. No extra transfer.
 animations=[];hits.length=0
 const stack=element(field),third=element({...a,left:a.left+20}),one=element(a),two=element({...a,left:a.left+10})
 third.closest=()=>stack
 const ppukOpts={src:'third',from:deck,target:third,contact:third.rect,kind:'ppuk',companions:[
  {src:'one',from:dest,target:one,hold:true,returnToStack:true},
  {src:'two',from:{...dest,left:210},target:two,hold:true,returnToStack:true}],onImpact:k=>hits.push(k)}
 const landed=flights.impact(ppukOpts)
 assert(stack.classes.has('impact-pending-stack'));assert.equal(animations.length,5)
 assert(animations[3].opts.delay>0);assert(animations[4].opts.delay>0)
 for(const an of animations.slice(0,3))an.resolve()
 await tick();assert.equal(hits.length,0,'no thud until returned pair is ready')
 animations[3].resolve();animations[4].resolve();await tick()
 assert.deepEqual(hits,['ppuk']);assert.equal(animations.length,9)
 for(const an of animations.slice(5,8)){assert.equal(an.opts.duration,155);assert(an.frames.some(f=>f.transform.includes('translateY(6px)')));an.resolve()}
 animations[8].resolve();await landed
 assert.equal(animations.length,9,'three already stacked cards must not fly away again')
 assert(!stack.classes.has('impact-pending-stack'));assert(!third.classes.has('motion-target'));assert(!one.classes.has('motion-target'));assert(!two.classes.has('motion-target'))
 assert.equal(layer.children.length,0)
 // Cancel while the return flights are in progress, before the thud.
 animations=[];const aborted=flights.impact(ppukOpts);flights.cancel();await aborted
 assert.equal(hits.length,1);assert(!stack.classes.has('impact-pending-stack'));assert.equal(layer.children.length,0)
 // A bomb holds the actual field face and all three committed cards travel
 // to the same collision. No capture or reflow is allowed before the pulse.
 animations=[];hits.length=0
 const bombTargets=Array.from({length:4},(_,i)=>element({...dest,left:dest.left+i*12}))
 const bombOptions={src:'primary',from:deck,target:bombTargets[0],contact:touch,origin:'hand',kind:'bomb',flip:false,
  companions:[{src:'first',from:{...deck,left:30},target:bombTargets[1],arrive:true},
   {src:'second',from:{...deck,left:40},target:bombTargets[2],arrive:true},
   {src:'field',from:a,target:bombTargets[3],hold:true}],onImpact:k=>hits.push(k)}
 const bombed=flights.impact(bombOptions)
 assert.equal(animations.length,3)
 animations[0].resolve();animations[1].resolve();await tick();assert.deepEqual(hits,[])
 animations[2].resolve();await tick();assert.deepEqual(hits,['bomb'])
 assert.equal(animations.length,8)
 for(const an of animations.slice(3,7)){assert(an.frames.some(f=>f.transform.includes('translateY(8px)')));an.resolve()}
 animations[7].resolve();await tick()
 assert.equal(animations.length,12);animations.slice(8).forEach(a=>a.resolve());await bombed
 assert(bombTargets.every(t=>!t.classes.has('motion-target')));assert.equal(layer.children.length,0)
 animations=[];const interrupted=flights.impact(bombOptions);flights.cancel();await interrupted
 assert.deepEqual(hits,['bomb']);assert.equal(layer.children.length,0)
 // Stolen pi is public but must move only after the four bomb cards have
 // been collected. It must never be mistaken for a fifth impact card.
 animations=[];hits.length=0
 const stolen=element({...dest,left:250}),stealOrder=[]
 const withSteal=flights.impact({...bombOptions,companions:[...bombOptions.companions,{src:'pi',from:{...dest,top:10},target:stolen,steal:true}],onSteal:()=>stealOrder.push('pi')})
 animations.slice(0,3).forEach(a=>a.resolve());await tick()
 assert.deepEqual(hits,['bomb']);assert.equal(animations.length,8);assert.deepEqual(stealOrder,[])
 animations.slice(3,8).forEach(a=>a.resolve());await tick()
 assert.equal(animations.length,12);assert.deepEqual(stealOrder,[])
 animations.slice(8,12).forEach(a=>a.resolve());await tick()
 assert.deepEqual(stealOrder,['pi']);assert.equal(animations.length,13)
 animations[12].resolve();await withSteal;assert(!stolen.classes.has('motion-target'));assert.equal(layer.children.length,0)
 console.log('Bomb: three hand cards converge on the actual field card, full four-card pulse precedes collection, cancellation clears ghosts')
 console.log('Hand and deck contact timing, exact ppuk pile return, unified triple-card pulse, marker, reduced motion and cancellation passed')
})().catch(e=>{console.error(e);process.exitCode=1})

// Integration with the real online frame presenter: the hand-play frame's
// field (not the pre-turn field or the final piles) is the impact reference.
;(async()=>{
 const boxes={deck:{left:20,top:70,width:24,height:36},field,hand:{left:40,top:300,width:240,height:80},'me-piles':dest,'ai-piles':dest,backs:{left:80,top:20,width:120,height:35}}
 const el=r=>({getBoundingClientRect:()=>r,classList:{remove(){}}})
 const cardMap=[c(0,0),card,pair,other,second],idNodes=new Map(),strike=[],draws=[],played=[],sequence=[]
 const nextBoard={field:[],won:[[card,pair,cardMap[0]],[]],handCounts:[2,2]}
 const handFrame={kind:'play',seat:0,moves:[{id:2,from:'hand0',to:'field'}],board:{field:[pair],won:[[],[]],handCounts:[2,2]},events:[],reveal:[]}
 const drawFrame={kind:'draw',seat:0,moves:[{id:0,from:'deck',to:'pile0'},{id:1,from:'deck',to:'pile0'},{id:2,from:'field',to:'pile0'}],board:nextBoard,events:['쪽'],reveal:[]}
 const previous={rev:8,round:1,seat:0,phase:'play',field:[],won:[[],[]],handCounts:[3,2]}
 const next={...previous,...nextBoard,rev:9,motion:{rev:9,frames:[handFrame,drawFrame]}}
 const mocks={
  createCardFlight:()=>({cancel(){},fly:async p=>played.push(p),impact:async p=>{draws.push(p);p.onImpact(p.kind);sequence.push('settled:'+p.kind)}}),
  createDealMotion:()=>({cancel(){}}),createDecisionEffect:()=>({cancel(){}}),createSpecialEffect:()=>({cancel(){},show:async n=>{if(n)sequence.push('notice:'+n.key)}}),
  captureFieldLayout,fieldReflowPlan,isNewDeal:()=>false,specialNotice:({events=[]})=>events.some(x=>x.startsWith('뻑 ·'))?{key:'ppuk'}:null,drawImpactPlan,handImpactPlan,bombImpactPlan,drawContact,impactReplacesEvent,innerWidth:800,
  matchMedia:()=>({matches:false}),document:{
   querySelectorAll:()=>[...idNodes].map(([id,node])=>({...node,dataset:{motionId:String(id)}})),
   querySelector:q=>q==='#hand .card'?el(a):idNodes.get(Number(q.match(/"(\d+)"/)?.[1]))||null
  }}
 const source=fs.readFileSync(__dirname+'/../src/online/motion.js','utf8').replace(/^export /gm,'')
 const makeOnline=vm.runInNewContext(source+'\nonlineMotion',mocks)
 const online=makeOnline({cards:cardMap,art:x=>'card-'+x.id,element:id=>el(boxes[id]||a),sounds:{sound(){},impactSound:(k,origin)=>{strike.push(k);sequence.push('hit:'+origin+':'+k)},eventSound:k=>sequence.push('event:'+k)},names:()=>['나','상대']})
 await online.run(previous,next,v=>{
  idNodes.clear();for(const x of v.field||[])idNodes.set(x.id,el(a))
  for(const x of v.won.flat())idNodes.set(x.id,el(dest))
 })
 assert.equal(draws.length,1);assert.equal(draws[0].src,'card-1');assert.equal(draws[0].kind,'jjok');assert.deepEqual(strike,['jjok'])
 assert.equal(draws[0].companions.find(x=>x.src==='card-2').from.left,a.left)
 assert(draws[0].companions.find(x=>x.src==='card-2').hold)
 assert(!draws[0].companions.find(x=>x.src==='card-0').hold)
 assert.equal(draws[0].contact.width,a.width);assert.equal(played.length,1)
 assert.equal(draws[0].origin,'deck')
 // Actual matched hand -> ppuk deck draw, using the same two public
 // revisioned frames as a host. The ppuk notice follows the stack, not vice versa.
 draws.length=0;strike.length=0;sequence.length=0;played.length=0
 idNodes.clear();idNodes.set(2,el(a));idNodes.set(4,el({...a,top:300}))
 const prior={...previous,field:[pair],handCounts:[3,2]}
 const capture={...handFrame,moves:[{id:4,from:'hand0',to:'pile0'},{id:2,from:'field',to:'pile0'}],board:{field:[],won:[[pair,second],[]],handCounts:[2,2]}}
 const stacked={field:[card,pair,second],won:[[],[]],handCounts:[2,2]}
 const miss={...drawFrame,moves:[{id:1,from:'deck',to:'field'},{id:2,from:'pile0',to:'field'},{id:4,from:'pile0',to:'field'}],board:stacked,events:['뻑 · 세 장을 바닥에']}
 await online.run(prior,{...prior,...stacked,rev:9,motion:{rev:9,frames:[capture,miss]}},v=>{
  idNodes.clear();for(const [i,x] of v.field.entries())idNodes.set(x.id,el({...a,left:a.left+i*10}))
  for(const x of v.won.flat())idNodes.set(x.id,el({...dest,left:dest.left+x.id}))
 })
 assert.equal(draws.length,2);assert.deepEqual(strike,['match','ppuk'])
 assert.equal(draws[0].origin,'hand');assert.equal(draws[0].flip,false);assert.equal(draws[0].src,'card-4')
 assert.equal(draws[0].companions[0].from.left,a.left)
 assert.equal(draws[1].origin,'deck');assert.equal(draws[1].contact.left,a.left)
 assert(draws[1].companions.every(x=>x.returnToStack&&x.from.top===dest.top))
 assert.deepEqual(sequence,['hit:hand:match','settled:match','hit:deck:ppuk','settled:ppuk','notice:ppuk'])
 // A real public bomb move list includes only the three committed hand
 // cards, the struck field card, and any stolen public pi (not a fourth hand).
 draws.length=0;strike.length=0;sequence.length=0;played.length=0
 const fourth=c(5);cardMap[5]=fourth
 const bombPrior={...previous,field:[fourth,other],handCounts:[4,2]}
 const bombBoard={field:[other],won:[[card,pair,second,fourth],[]],handCounts:[1,2]}
 const bombFrame={kind:'bomb',seat:0,board:bombBoard,events:['1월 폭탄 · 승리 시 ×2'],reveal:[],moves:[1,2,4].map(id=>({id,from:'hand0',to:'pile0'})).concat({id:5,from:'field',to:'pile0'})}
 idNodes.clear();idNodes.set(5,el(a));idNodes.set(3,el(b))
 await online.run(bombPrior,{...bombPrior,...bombBoard,rev:9,motion:{rev:9,frames:[bombFrame]}},v=>{
  idNodes.clear();for(const x of v.field||[])idNodes.set(x.id,el(a))
  for(const x of v.won.flat())idNodes.set(x.id,el(dest))
 })
 assert.equal(draws.length,1);assert.equal(draws[0].kind,'bomb');assert.equal(draws[0].src,'card-4')
 assert.equal(draws[0].companions.filter(x=>x.arrive).length,2)
 assert.equal(draws[0].companions.find(x=>x.hold).src,'card-5')
 assert.deepEqual(strike,['bomb'])
 console.log('Online hand and deck impacts reference actual public cards, with joker exclusion and ppuk notice after the landed stack')
})().catch(e=>{console.error(e);process.exitCode=1})

// Web Audio graph mock: no external files, no sound before unlock or while muted,
// and separate attacks for double hit / bomb.
{
 const attacks=[],oscillators=[]
 class Audio{
  constructor(){this.state='running';this.sampleRate=8000;this.currentTime=10;this.destination={}}
  createBuffer(){return {getChannelData:()=>new Float32Array(1000)}}
  createBiquadFilter(){return {frequency:{value:0},Q:{value:0},connect(){}}}
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){},value:0},connect(){}}}
  createBufferSource(){return {connect(){},start:t=>attacks.push(t)}}
  createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start:t=>oscillators.push(t),stop(){}}}
 }
 const sound=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/effects/sound.js','utf8')+'\ncreateGameSound()',{window:{AudioContext:Audio}})
 sound.impactSound('match');assert.equal(attacks.length,0)
 sound.unlockAudio();sound.impactSound('ttadak');assert.equal(attacks.length,2);assert(attacks[1]>attacks[0])
 sound.specialSound(true);assert.equal(attacks.length,5)
 sound.impactSound('ppuk');assert.equal(attacks.length,7);assert(attacks[6]-attacks[5]<.04)
 sound.impactSound('match','hand');assert.equal(attacks.length,8)
 const beforeGo=oscillators.length;sound.decisionSound(1);assert.equal(oscillators.length,beforeGo+2);sound.decisionSound(5);assert.equal(oscillators.length,beforeGo+5)
 sound.toggle({setAttribute(){}});sound.impactSound('match');sound.decisionSound(5);assert.equal(attacks.length,8);assert.equal(oscillators.length,beforeGo+5)
 console.log('Synthetic strike audio, double/triple attack and existing mute/unlock passed')
}
