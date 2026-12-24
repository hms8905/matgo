// Shared offline rule engine, with a private authoritative copy in the host tab.
// Guest snapshots contain only public information and that guest's own hand.
function onlineModel(e){
 const copy=x=>JSON.parse(JSON.stringify(x))
 const isInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 function create(rules,now=Date.now()){
  const s=e.deal(e.options(rules),Math.floor(Math.random()*2));s.online=true
  const m={s,rev:0,round:1,balance:[100,100],count:[0,0,0],ready:[false,false],bonusCount:0,settled:false,deadline:now+30000,carry:0}
  settle(m);return m
 }
 function settle(m){
  const s=m.s
  for(const b of (s.bonuses||[]).slice(m.bonusCount)){
   transfer(m,b.i,b.points)
   m.bonusCount++
  }
  if(m.balance.includes(0)&&s.phase!=='end'){
   s.phase='end';s.winner=m.balance[0]?0:1;s.result='포인트 소진';s.settlement=null
  }
  if(s.phase==='end'&&!m.settled){
   if(s.winner===0||s.winner===1) transfer(m,s.winner,s.settlement?.points||0)
   m.count[s.winner??2]++;m.settled=true
   m.carry=s.winner==null&&s.rules.nagari?(s.rules.nagariChain?Math.min(30,(s.carry||0)+1):1):0
  }
 }
 function transfer(m,w,n){
  if((w!==0&&w!==1)||!Number.isFinite(n)||n<0)return
  const x=Math.min(m.balance[1-w],Math.floor(n));m.balance[w]+=x;m.balance[1-w]-=x
 }
 function actor(s){return s.phase==='total'?s.totalOwner:s.turn}
 function result(m,seat){
  const s=m.s
  if(s.phase!=='end') return ''
  if(s.winner==null)return '나가리 · 무승부'
  return (s.winner===seat?'내 승리':'상대 승리')+(s.settlement?' · '+s.settlement.points+'점':'')
 }
 // Keep public motion events separate from authoritative game state. Only cards
 // that have been played, drawn into public zones, or deliberately shaken are revealed.
 function locations(s){
  const z=new Map(),put=(a,zone)=>a.forEach(c=>z.set(c.id,zone))
  put(s.d,'deck');put(s.drawBonuses||[],'deck')
  s.hand.forEach((a,i)=>put(a,'hand'+i));s.won.forEach((a,i)=>put(a,'pile'+i))
  put(s.field,'field');put(Object.values(s.ppukBonuses||{}).flat(),'field')
  if(s.pending)put([s.pending.c],'field')
  return z
 }
 function frame(s,before,kind,seat,eventStart,reveal=[]){
  const moves=[]
  for(const [id,to] of locations(s)){
   const from=before.get(id)
   if(from&&from!==to&&to!=='deck')moves.push({id,from,to})
  }
  return {kind,seat,moves,reveal:copy(reveal),events:copy((s.events||[]).slice(eventStart)),
   board:copy({hands:s.hand,field:s.field,won:s.won,credits:s.credits||[0,0],deckCount:s.d.length,go:s.go,ppukOwners:s.ppukOwners||{},ppukBonuses:s.ppukBonuses||{},pending:s.phase==='pick'?{c:s.pending.c,a:s.pending.a}:null})}
 }
 function viewMotion(m,seat){
  if(!m.motion)return null
  return {rev:m.rev,frames:m.motion.frames.map(f=>{
   const {hands,...board}=f.board
   return {kind:f.kind,seat:f.seat,events:f.events,reveal:f.reveal,
    moves:f.moves.filter(x=>!x.to.startsWith('hand')||x.to==='hand'+seat),
    board:{...board,hand:hands[seat],handCounts:hands.map(x=>x.length)}}
  })}
 }
 function snapshot(m,seat){
  const s=m.s,can=actor(s)===seat
  const actions=s.phase==='play'&&can?e.special(s):[]
  return {rev:m.rev,round:m.round,phase:s.phase,actor:actor(s),seat,hand:s.hand[seat],field:s.field,won:s.won,handCounts:s.hand.map(a=>a.length),credits:s.credits||[0,0],deckCount:s.d.length,go:s.go,rules:s.rules,carry:s.carry,balance:m.balance,count:m.count,ready:m.ready,settled:m.settled,deadline:m.deadline,ppukOwners:s.ppukOwners||{},ppukBonuses:s.ppukBonuses||{},pending:s.phase==='pick'?{c:s.pending.c,a:s.pending.a}:null,actions,event:(s.events||[]).at(-1)||'',result:result(m,seat),winner:s.phase==='end'?(s.winner??null):null,matchOver:m.balance.includes(0),motion:viewMotion(m,seat)}
 }
 function apply(m,seat,a,now=Date.now()){
  const s=m.s
  if(!a||!isInt(seat,0,1)||typeof a.type!=='string')return false
  if(a.type==='ready'){
   if(s.phase!=='end'||m.ready[seat])return false
   m.motion=null;m.ready[seat]=true
   if(m.ready.every(Boolean)){
    const reset=m.balance.includes(0), starter=reset?Math.floor(Math.random()*2):s.rules.leadMode===2?Math.floor(Math.random()*2):s.rules.leadMode===1?1-s.starter:s.winner??s.starter
    if(reset){m.balance=[100,100];m.carry=0;m.count=[0,0,0];m.round=0}
    m.s=e.deal(s.rules,starter,m.carry);m.s.online=true;m.round++;m.ready=[false,false];m.bonusCount=0;m.settled=false
   }
  }else if(a.type==='leave'){
   if(s.phase==='end')return false
   m.motion=null;s.phase='end';s.winner=1-seat;s.settlement=null;s.result='기권';transfer(m,1-seat,m.balance[seat])
  }else{
   if(actor(s)!==seat||s.phase==='end')return false
   let x
   if(s.phase==='play'){
    if(a.type==='card')x=s.hand[seat].find(c=>c.id===a.id)
    else if(['bomb','shake','bomb-draw'].includes(a.type)){
     if(!e.special(s).some(v=>v.type===a.type&&v.month===a.month))return false
     if(a.type==='shake'&&!s.hand[seat].some(c=>c.id===a.cardId&&c.m===a.month))return false
     x={type:a.type,month:a.month,cardId:a.cardId}
    }else return false
    if(!x)return false
   }else if(s.phase==='pick'){
    if(a.type!=='pick')return false;x=s.pending.a.find(c=>c.id===a.id);if(!x)return false
   }else if(s.phase==='go'){
    if(!['go','stop'].includes(a.type))return false;x=a.type
   }else if(s.phase==='total'){
    if(!['total-stop','total-continue'].includes(a.type))return false;x=a.type
   }else if(s.phase==='gukjin'){
    if(!['gukjin-pip','gukjin-animal'].includes(a.type))return false;x=a.type
   }else return false
   const phase=s.phase,shots=[],eventStart=phase==='play'?0:(s.events||[]).length
   const reveal=a.type==='shake'?s.hand[seat].filter(c=>c.m===a.month):[]
   let before=locations(s)
   e.act(s,x)
   shots.push(frame(s,before,a.type==='bomb'||a.type==='shake'?a.type:phase,seat,eventStart,reveal))
   // Preserve the intermediate hand-play state before the draw for both clients.
   if(s.phase==='draw'){
    before=locations(s);const start=(s.events||[]).length
    e.act(s,null);shots.push(frame(s,before,'draw',seat,start))
   }
   m.motion={frames:shots}
  }
  settle(m);m.rev++;m.deadline=now+30000;return true
 }
 function timeout(m,now=Date.now()){
  if(m.s.phase==='end'||m.deadline>now)return false
  const s=m.s,seat=actor(s);let a
  if(s.phase==='play'){const x=e.ai(s,1);a=x?.type?x:{type:'card',id:x?.id}}
  else if(s.phase==='pick')a={type:'pick',id:e.aiPick(s)?.id}
  else if(s.phase==='total')a={type:'total-stop'}
  else if(s.phase==='gukjin')a={type:e.aiGukjin(s)}
  else if(s.phase==='go')a={type:'stop'}
  return apply(m,seat,a,now)
 }
 function restore(raw){
  const m=copy(raw),s=m.s
  // JSON persistence loses object identity. Restore links used by the engine.
  const all=[...s.hand.flat(),...s.field,...s.won.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[])]
  const byId=new Map(all.map(c=>[c.id,c]))
  const link=c=>byId.get(c.id)||c
  if(s.played){s.played.c=link(s.played.c);s.played.take=s.played.take.map(link)}
  if(s.pending){s.pending.c=link(s.pending.c);s.pending.a=s.pending.a.map(link)}
  return m
 }
 return {create,apply,snapshot,timeout,restore,actor}
}
if(typeof module!=='undefined')module.exports=onlineModel
