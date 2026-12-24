// Shared offline rule engine, with a private authoritative copy in the host tab.
// Guest snapshots contain only public information and that guest's own hand.
// 2 seats: 1:1 맞고 (unchanged). 3 seats: 고스톱 with per-seat players; empty seats
// and players who leave are played by the host's AI.
function onlineModel(e){
 const policy=(typeof pointPolicy==='function'?pointPolicy:require('../core/settlement.js'))()
 const contract=(typeof matchContract==='function'?matchContract:require('../core/match-view.js'))(e)
 const copy=x=>JSON.parse(JSON.stringify(x))
 const isInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 const drawLead=typeof leadDraw==='function'?leadDraw:require('../core/lead-draw.js').leadDraw
 const AI_DELAY=1100,DEAL_DELAY=2600,LEAD_DELAY=3400
 const size=m=>m.s.hand.length
 const others=(m,i)=>Array.from({length:size(m)},(_,k)=>k).filter(k=>k!==i)
 const isAi=(m,i)=>!!m.players?.[i]?.ai
 // 낮장밤일 decides the first round (and the first round after a 0P reset) on the host clock.
 const firstLead=(rules,now,n)=>rules.leadMode===3?drawLead(e.cards,n,{date:new Date(now)}):null
 function create(rules,now=Date.now(),players=null){
  const o=e.options(rules),probe=e.deal(o,0),n=probe.hand.length
  const list=players&&players.length===n?players.map(p=>({name:String(p.name||'').slice(0,20)||'플레이어',ai:!!p.ai})):null
  const lead=firstLead(o,now,n),s=e.deal(o,lead?lead.starter:Math.floor(Math.random()*n));s.online=true
  const m={s,lead,rev:0,round:1,balance:Array(n).fill(100),count:Array(n+1).fill(0),rows:[],ready:Array(n).fill(false),bonusCount:0,settled:false,deadline:now+30000,carry:0}
  if(list){m.players=list;m.aiAt=now+DEAL_DELAY+(lead?LEAD_DELAY:0)}
  settle(m);return m
 }
 function addEntry(m,row){m.balance=row.after;m.rows??=[];m.rows.unshift(row);m.rows.splice(30)}
 const number=m=>m.count.reduce((a,b)=>a+b,0)+1
 const nameOf=(m,i)=>m.players?.[i]?.name||'플레이어 '+(i+1)
 // Multi-seat payment: every payer is capped by their own balance (as in the offline ledger).
 function pay(m,winner,payments,label,kind,settlement=null){
  const before=m.balance.slice(),after=before.slice(),details=[]
  if(winner!==null)for(const p of payments){
   const amount=Math.min(after[p.payer],Math.max(0,p.points))
   after[p.payer]-=amount;after[winner]+=amount;details.push({...p,amount})
  }
  const line=winner===null?(label||'나가리'):(nameOf(m,winner)+' · '+label+(settlement?.multipliers?.length?' · '+settlement.multipliers.join(' ×2 · ')+' ×2':'')+(settlement?.dokbak!=null?' · '+nameOf(m,settlement.dokbak)+' 독박':''))
  addEntry(m,{n:number(m),winner,kind,line,before,after,details,capped:details.some(p=>p.amount<p.points)})
 }
 function settleMulti(m){
  const s=m.s
  for(const b of (s.bonuses||[]).slice(m.bonusCount)){
   if(m.balance.includes(0))break
   pay(m,b.i,others(m,b.i).map(i=>({seat:i,payer:i,points:b.points,factors:[]})),b.label+' '+b.points+'P씩','bonus');m.bonusCount++
   if(m.balance.includes(0)&&s.phase!=='end'){s.phase='end';s.winner=b.i;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  }
  if(s.phase==='end'&&!m.settled){
   const winner=s.winner??null,set=s.settlement||null
   pay(m,winner,set?.payments||[],winner===null?'나가리 · 다음 판 ×'+2**policy.carry(s):set?(set.label||'기본')+' '+set.points+'점':'포인트 소진','round',set)
   m.count[winner??size(m)]++;m.settled=true;m.carry=policy.carry(s)
  }
 }
 function settle(m){
  const s=m.s
  if(size(m)>2){settleMulti(m)}else{
   for(const b of (s.bonuses||[]).slice(m.bonusCount)){
    if(m.balance.includes(0))break
    addEntry(m,policy.entry(s,m.balance,b.i,m.count.reduce((a,b)=>a+b)+1,'bonus',b));m.bonusCount++
   }
   if(m.balance.includes(0)&&!m.settled&&s.settlement?.label!=='기권'){s.phase='end';s.winner=m.balance[0]?0:1;s.result='포인트 소진';s.settlement=null}
   if(s.phase==='end'&&!m.settled){
    const winner=s.winner??2
    addEntry(m,policy.entry(s,m.balance,winner,m.count.reduce((a,b)=>a+b)+1))
    m.count[winner]++;m.settled=true;m.carry=policy.carry(s)
   }
  }
  // AI seats are always ready for the next round.
  if(s.phase==='end'&&m.players)m.players.forEach((p,i)=>{if(p.ai)m.ready[i]=true})
 }
 const actor=contract.actor
 function result(m,seat){
  const s=m.s
  if(s.phase!=='end') return ''
  if(s.winner==null)return '나가리 · 무승부'
  if(size(m)>2)return (s.winner===seat?'내 승리':nameOf(m,s.winner)+' 승리')+(s.settlement?' · '+s.settlement.points+'점':'')
  return (s.winner===seat?'내 승리':'상대 승리')+(s.settlement?' · '+s.settlement.points+'점':'')+(s.settlement?.label==='기권'?' · 기권':'')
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
  const moves=[],n=s.hand.length
  for(const [id,to] of locations(s)){
   const from=before.get(id)
   if(from&&from!==to&&to!=='deck')moves.push({id,from,to})
  }
  return {kind,seat,moves,reveal:copy(reveal),events:copy((s.events||[]).slice(eventStart)),
   board:copy({hands:s.hand,field:s.field,won:s.won,shakes:s.shakes||Array.from({length:n},()=>[]),credits:s.credits||Array(n).fill(0),deckCount:s.d.length,go:s.go,ppukOwners:s.ppukOwners||{},ppukBonuses:s.ppukBonuses||{},pending:s.phase==='pick'?{c:s.pending.c,a:s.pending.a}:null})}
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
  const s=m.s,view={...contract.board(s,seat),rev:m.rev,round:m.round,balance:m.balance,count:m.count,rows:m.rows||[],ready:m.ready,settled:m.settled,deadline:m.deadline,result:result(m,seat),winner:s.phase==='end'?(s.winner??null):null,matchOver:m.balance.includes(0),lead:m.lead||null,motion:viewMotion(m,seat)}
  if(m.players){view.size=size(m);view.players=m.players.map(p=>({name:p.name,ai:!!p.ai}))}
  return view
 }
 function nextRound(m,now){
  const s=m.s,n=size(m)
  const reset=m.balance.includes(0), lead=reset?firstLead(s.rules,now,n):null, starter=lead?lead.starter:reset?Math.floor(Math.random()*n):s.rules.leadMode===2?Math.floor(Math.random()*n):s.rules.leadMode===1?(s.starter+1)%n:s.winner??s.starter
  if(reset){m.balance=Array(n).fill(100);m.carry=0;m.round=0}
  m.s=e.deal(s.rules,starter,m.carry);m.s.online=true;m.lead=lead;m.round++;m.ready=Array(n).fill(false);m.bonusCount=0;m.settled=false
  if(m.players)m.aiAt=now+DEAL_DELAY+(lead?LEAD_DELAY:0)
  settle(m)
 }
 function apply(m,seat,a,now=Date.now()){
  const s=m.s
  if(!a||!isInt(seat,0,size(m)-1)||typeof a.type!=='string')return false
  if(a.type==='ready'){
   if(s.phase!=='end'||m.ready[seat])return false
   m.motion=null;m.ready[seat]=true
   if(m.ready.every(Boolean))nextRound(m,now)
  }else if(a.type==='leave'){
   if(size(m)>2){
    // A player leaving a 고스톱 table hands the seat to the AI; the table plays on.
    const p=m.players?.[seat];if(!p||p.ai)return false
    m.motion=null;p.ai=true;p.left=true;p.name=p.name+' (AI)';m.aiAt=now+AI_DELAY
    if(s.phase==='end'){m.ready[seat]=true;if(m.ready.every(Boolean))nextRound(m,now)}
   }else{
    if(s.phase==='end')return false
    m.motion=null;s.phase='end';s.winner=1-seat;s.settlement=null;s.result='기권';s.settlement={base:m.balance[seat],points:m.balance[seat],multipliers:[],label:'기권'}
   }
  }else{
   const resolved=contract.resolve(s,seat,a)
   if(!resolved.ok||s.phase==='draw')return false
   const x=resolved.x
   const phase=s.phase,shots=[],eventStart=phase==='play'?0:(s.events||[]).length
   const reveal=a.type==='shake'?s.hand[seat].filter(c=>c.m===a.month):[]
   let before=locations(s)
   e.act(s,x)
   shots.push(frame(s,before,a.type==='bomb'||a.type==='shake'||phase==='go'?a.type:phase,seat,eventStart,reveal))
   // Preserve the intermediate hand-play state before the draw for both clients.
   if(s.phase==='draw'){
    before=locations(s);const start=(s.events||[]).length
    e.act(s,null);shots.push(frame(s,before,'draw',seat,start))
   }
   m.motion={frames:shots}
   if(m.players)m.aiAt=now+AI_DELAY
  }
  settle(m);m.rev++;m.deadline=now+30000;return true
 }
 // smart: AI seat at the table's difficulty; otherwise a timed-out human (safe defaults).
 function autoAction(m,seat,smart){
  const s=m.s,level=smart?(s.rules.difficulty??1):1
  if(s.phase==='play'){const x=e.ai(s,level);return x?.type?x:{type:'card',id:x?.id}}
  if(s.phase==='pick')return {type:'pick',id:(smart?e.aiPick(s,undefined,undefined,level):e.aiPick(s))?.id}
  if(s.phase==='total')return {type:'total-stop'}
  if(s.phase==='gukjin')return {type:smart?e.aiGukjin(s,level):e.aiGukjin(s)}
  if(s.phase==='go')return {type:smart?e.aiGo(s,Math.min(...others(m,seat).map(i=>m.balance[i])),level):'stop'}
  return null
 }
 function timeout(m,now=Date.now()){
  if(m.s.phase==='end'||m.deadline>now)return false
  const seat=actor(m.s)
  return apply(m,seat,autoAction(m,seat,isAi(m,seat)),now)
 }
 // Host tick: let an AI seat act once its short "thinking" delay has passed.
 function aiStep(m,now=Date.now()){
  if(!m.players||m.s.phase==='end')return false
  const seat=actor(m.s)
  if(!isAi(m,seat)||now<(m.aiAt||0))return false
  return apply(m,seat,autoAction(m,seat,true),now)
 }
 function restore(raw){
  const m=copy(raw),s=m.s;m.rows??=[]
  // JSON persistence loses object identity. Restore links used by the engine.
  const all=[...s.hand.flat(),...s.field,...s.won.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[])]
  const byId=new Map(all.map(c=>[c.id,c]))
  const link=c=>byId.get(c.id)||c
  if(s.played){s.played.c=link(s.played.c);s.played.take=s.played.take.map(link)}
  if(s.pending){s.pending.c=link(s.pending.c);s.pending.a=s.pending.a.map(link)}
  return m
 }
 return {create,apply,snapshot,timeout,aiStep,restore,actor}
}
if(typeof module!=='undefined')module.exports=onlineModel
