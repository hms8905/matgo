// Pure motion planning, timing and cancellation with a minimal Web Animations mock.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {drawImpactPlan,drawContact,impactReplacesEvent}=require('../src/effects/motion.js')
const c=(id,m=1)=>({id,m}),card=c(1),pair=c(2),other=c(3,2),second=c(4)
assert.equal(drawImpactPlan(c(9,0),[pair],[],null,[]),null)
assert.deepEqual(drawImpactPlan(card,[other],[],null,['조커 · 피 2장']),{kind:'miss',ids:[],returned:false,choice:false})
assert.deepEqual(drawImpactPlan(card,[pair,other],[],null,[]).ids,[2])
for(const [event,kind] of [['쪽','jjok'],['따닥','ttadak'],['뻑 회수','recover'],['자뻑 회수','self']]){
 const p=drawImpactPlan(card,[pair],[],null,[event]);assert.equal(p.kind,kind);assert(impactReplacesEvent(kind,kind))
}
const ppuk=drawImpactPlan(card,[],[card,pair,second],null,['뻑 · 세 장을 바닥에','첫뻑 · 7P'])
assert.equal(ppuk.kind,'ppuk');assert.deepEqual(ppuk.ids,[2,4]);assert(ppuk.returned)
const pending=drawImpactPlan(card,[pair,second],[],{c:card,a:[pair,second]},[])
assert(pending.choice);assert.equal(pending.kind,'match')
const a={left:60,top:80,width:40,height:60},b={left:108,top:80,width:40,height:60},dest={left:180,top:250,width:20,height:30},field={left:10,top:45,width:260,height:180}
const at=drawContact(pending,[a,b],dest,field)
assert(at.left>a.left&&at.left<b.left);assert.equal(at.width,a.width)
assert.equal(drawContact({kind:'miss'},[],dest,field),dest)
const matched=drawImpactPlan(card,[pair],[],null,[])
const touch=drawContact(matched,[a],dest,field);assert(touch.left>a.left&&touch.left<a.left+a.width);assert.equal(touch.width,40)
assert(!impactReplacesEvent('match','sweep'))

// Real engine draws: plan only follows the actual normal draw, even with joker prefix.
const engine=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine')
let count=0,withJoker=0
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
   if(s.phase==='pick'){assert.equal(p.kind,'match');assert(p.choice)}
   if(!expected.length&&!p.returned)assert.equal(p.kind,'miss')
   count++;continue
  }
  const next=phase==='play'?e.ai(s):phase==='pick'?s.pending.a[0]:phase==='go'?e.aiGo(s):phase==='gukjin'?e.aiGukjin(s):'total-stop'
  e.act(s,next)
 }
}
assert(count>1000);assert(withJoker>0)
console.log(count+' real engine draws; '+withJoker+' with joker prefix; actual field match, ppuk, two-choice and special cues passed')

// Resolve animations manually: impact must not happen on launch or on flip,
// only after the approach lands. Collection must wait for the hit pulse.
let reduced=false,animations=[],nodes=[]
function element(bounds){
 const classes=new Set()
 const obj={style:{},children:[],classes,rect:bounds,
  classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},
  append(...cs){this.children.push(...cs);for(const c of cs)c.parent=this},
  replaceChildren(){for(const c of this.children.slice())c.remove()},
  getBoundingClientRect(){return this.rect},
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)},
  animate(frames,opts){let resolve,reject;const finished=new Promise((r,j)=>{resolve=r;reject=j});const an={finished,resolve,reject,cancel:()=>reject(Error('cancelled')),frames,opts,node:this};animations.push(an);return an}}
 nodes.push(obj);return obj
}
const document={createElement:()=>element(),querySelectorAll:()=>nodes.filter(x=>x.classes.has('motion-target'))}
const create=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/effects/motion.js','utf8')+'\ncreateCardFlight',{document,matchMedia:()=>({matches:reduced})})
const layer=element(),target=element(dest),victim=element({...dest,left:205}),deck={left:20,top:60,width:20,height:30},hits=[]
const flights=create(layer)
const opts={src:'drawn',from:deck,target,contact:touch,kind:'match',companions:[{src:'victim',from:a,target:victim,hold:true}],onImpact:k=>hits.push(k)}
async function tick(){for(let i=0;i<12;i++)await Promise.resolve()}
;(async()=>{
 const promise=flights.draw(opts)
 assert.equal(hits.length,0);assert(target.classes.has('motion-target'));assert(victim.classes.has('motion-target'));assert.equal(animations.length,3)
 animations[1].resolve();animations[2].resolve();await tick();assert.equal(hits.length,0)
 animations[0].resolve();await tick();assert.deepEqual(hits,['match']);assert.equal(animations.length,6)
 assert.equal(layer.children.filter(x=>x.className==='card-impact-ring').length,1)
 // Bounce and struck-card shake must finish before either collection flight begins.
 animations[3].resolve();await tick();assert.equal(animations.length,6)
 animations[4].resolve();await tick();assert.equal(animations.length,8)
 animations[5].resolve();animations[6].resolve();animations[7].resolve();await promise
 assert(!target.classes.has('motion-target'));assert(!victim.classes.has('motion-target'));assert.equal(layer.children.length,0)
 animations=[];const cancel=flights.draw(opts);flights.cancel();await cancel;assert.equal(hits.length,1);assert.equal(layer.children.length,0);assert(!target.classes.has('motion-target'))
 reduced=true;animations=[];await flights.draw(opts);assert.equal(hits.length,2);assert.equal(animations.length,0)
 console.log('Flip -> actual contact -> one impact cue -> card collection; held targets, reduced motion and cancellation passed')
})().catch(e=>{console.error(e);process.exitCode=1})

// Integration with the real online frame presenter: the hand-play frame's
// field (not the pre-turn field or the final piles) is the impact reference.
;(async()=>{
 const boxes={deck:{left:20,top:70,width:24,height:36},field,hand:{left:40,top:300,width:240,height:80},'me-piles':dest,'ai-piles':dest,backs:{left:80,top:20,width:120,height:35}}
 const el=r=>({getBoundingClientRect:()=>r,classList:{remove(){}}})
 const cardMap=[c(0,0),card,pair,other],idNodes=new Map(),strike=[],draws=[],played=[]
 const nextBoard={field:[],won:[[card,pair,cardMap[0]],[]],handCounts:[2,2]}
 const handFrame={kind:'play',seat:0,moves:[{id:2,from:'hand0',to:'field'}],board:{field:[pair],won:[[],[]],handCounts:[2,2]},events:[],reveal:[]}
 const drawFrame={kind:'draw',seat:0,moves:[{id:0,from:'deck',to:'pile0'},{id:1,from:'deck',to:'pile0'},{id:2,from:'field',to:'pile0'}],board:nextBoard,events:['쪽'],reveal:[]}
 const previous={rev:8,round:1,seat:0,phase:'play',field:[],won:[[],[]],handCounts:[3,2]}
 const next={...previous,...nextBoard,rev:9,motion:{rev:9,frames:[handFrame,drawFrame]}}
 const mocks={
  createCardFlight:()=>({cancel(){},fly:async p=>played.push(p),draw:async p=>{draws.push(p);assert.equal(strike.length,0);p.onImpact(p.kind)}}),
  createDealMotion:()=>({cancel(){}}),createDecisionEffect:()=>({cancel(){}}),createSpecialEffect:()=>({cancel(){},show:async()=>{}}),
  isNewDeal:()=>false,specialNotice:()=>null,drawImpactPlan,drawContact,impactReplacesEvent,innerWidth:800,
  matchMedia:()=>({matches:false}),document:{
   querySelectorAll:()=>[...idNodes].map(([id,node])=>({...node,dataset:{motionId:String(id)}})),
   querySelector:q=>q==='#hand .card'?el(a):idNodes.get(Number(q.match(/"(\d+)"/)?.[1]))||null
  }}
 const source=fs.readFileSync(__dirname+'/../src/online/motion.js','utf8').replace(/^export /gm,'')
 const makeOnline=vm.runInNewContext(source+'\nonlineMotion',mocks)
 const online=makeOnline({cards:cardMap,art:x=>'card-'+x.id,element:id=>el(boxes[id]||a),sounds:{sound(){},impactSound:k=>strike.push(k)},names:()=>['나','상대']})
 await online.run(previous,next,v=>{
  idNodes.clear();for(const x of v.field||[])idNodes.set(x.id,el(a))
  for(const x of v.won.flat())idNodes.set(x.id,el(dest))
 })
 assert.equal(draws.length,1);assert.equal(draws[0].src,'card-1');assert.equal(draws[0].kind,'jjok');assert.deepEqual(strike,['jjok'])
 assert.equal(draws[0].companions.find(x=>x.src==='card-2').from.left,a.left)
 assert(draws[0].companions.find(x=>x.src==='card-2').hold)
 assert(!draws[0].companions.find(x=>x.src==='card-0').hold)
 assert.equal(draws[0].contact.width,a.width);assert.equal(played.length,1)
 console.log('Online hand->draw frame integration uses the actual captured field card, not the joker or final pile')
})().catch(e=>{console.error(e);process.exitCode=1})

// Web Audio graph mock: no external files, no sound before unlock or while muted,
// and separate attacks for double hit / bomb.
{
 const attacks=[]
 class Audio{
  constructor(){this.state='running';this.sampleRate=8000;this.currentTime=10;this.destination={}}
  createBuffer(){return {getChannelData:()=>new Float32Array(1000)}}
  createBiquadFilter(){return {frequency:{value:0},Q:{value:0},connect(){}}}
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){},value:0},connect(){}}}
  createBufferSource(){return {connect(){},start:t=>attacks.push(t)}}
  createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}}}
 }
 const sound=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/effects/sound.js','utf8')+'\ncreateGameSound()',{window:{AudioContext:Audio}})
 sound.impactSound('match');assert.equal(attacks.length,0)
 sound.unlockAudio();sound.impactSound('ttadak');assert.equal(attacks.length,2);assert(attacks[1]>attacks[0])
 sound.specialSound(true);assert.equal(attacks.length,5)
 sound.toggle({setAttribute(){}});sound.impactSound('match');assert.equal(attacks.length,5)
 console.log('Synthetic strike audio, double/triple attack and existing mute/unlock passed')
}
