// Shared offline rule engine, with a private authoritative copy in the host tab.
// Guest snapshots contain only public information and that guest's own hand.
// 2 players: 1:1 맞고 (unchanged). 3 players: 고스톱. 4 players: 고스톱 where each round
// three play and one sits out (join/sit decisions, bright selling, spectating).
// Players ("identities") are room seats 0..N-1 and own the points; s.seats maps the
// 3 game seats to identities in 4-player rounds (identity === game seat otherwise).
// Empty seats and players who leave are played by the host's AI.
function onlineModel(e){
 const policy=(typeof pointPolicy==='function'?pointPolicy:require('../core/settlement.js'))()
 const contract=(typeof matchContract==='function'?matchContract:require('../core/match-view.js'))(e)
 const makeTable=typeof fourTable==='function'?fourTable:(()=>{try{return require('../core/four-table.js')}catch{return null}})()
 const copy=x=>JSON.parse(JSON.stringify(x))
 const isInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 const drawLead=typeof leadDraw==='function'?leadDraw:require('../core/lead-draw.js').leadDraw
 const shouldLead=typeof shouldDrawLead==='function'?shouldDrawLead:require('../core/lead-draw.js').shouldDrawLead
 const leadOps=typeof createLeadSelection==='function'?{createLeadSelection,claimLeadSlot,randomLeadSlot,resolveLeadSelection,publicLeadSelection}:require('../core/lead-draw.js')
 const LEAD_PICK_MS=25000
 const AI_DELAY=1100,DEAL_DELAY=2600,LEAD_DELAY=3400,JOIN_DELAY=1300
 const seatsOf=m=>m.s.hand.length
 const people=m=>m.players?m.players.length:m.balance?.length||seatsOf(m)
 const idOf=(m,k)=>m.s?.seats?m.s.seats[k]:k
 const seatOf=(m,id)=>m.s?.seats?m.s.seats.indexOf(id):id
 const isAi=(m,id)=>!!m.players?.[id]?.ai
 // An AI player's own difficulty, else the table rule (players who left fall back to it).
 const levelOf=(m,id)=>m.players?.[id]?.level??(m.rules||m.s?.rules)?.difficulty??1
 const strategyOf=(m,id)=>isAi(m,id)&&e.strategyFor(m.players[id].strategy)?m.players[id].strategy:null
 const nameOf=(m,i)=>m.players?.[i]?.name||'플레이어 '+(i+1)
 // 낮장밤일 decides the first round (and the first round after a 0P reset) on the host clock.
 const firstLead=(rules,now,n,fresh=true)=>shouldLead(rules.leadMode,fresh)?drawLead(e.cards,n,{date:new Date(now)}):null
 function create(rules,now=Date.now(),players=null,opt={}){
  const o=e.options(rules),probe=e.deal(o,0),seats=probe.hand.length
  const n=players&&(players.length===seats||(players.length===4&&seats===3))?players.length:seats
  const list=players&&players.length===n?players.map(p=>({name:String(p.name||'').slice(0,20)||'플레이어',ai:!!p.ai,...([0,1,2].includes(p.level)?{level:p.level}:{}),...(p.ai&&e.strategyFor(p.strategy)?{strategy:p.strategy}:{})})):null
  const interactive=opt.interactiveLead===true,lead=interactive?null:firstLead(o,now,n),starter=lead?lead.starter:Math.floor(Math.random()*n)
  const m={lead,interactiveLead:interactive,rules:o,rev:0,round:1,balance:Array(n).fill(100),count:Array(n+1).fill(0),rows:[],ready:Array(n).fill(false),bonusCount:0,settled:false,deadline:now+30000,carry:0}
  if(list)m.players=list
  if(n>2){m.records=Array.from({length:n},()=>[0,0,0,0]);if(opt.deferNext)m.deferNext=true}
  if(n===4){
   m.four=true;m.rules=o;m.sale={brightPrice:[1,2,3].includes(opt.sale?.brightPrice)?opt.sale.brightPrice:1,sellDouble:opt.sale?.sellDouble!==false};m.spectated=Array(4).fill(0);m.voluntary=null;m.leader=null;m.starterId=null;m.s=null
   if(interactive&&shouldLead(o.leadMode,true))startLead(m,now)
   else startFour(m,now,starter,lead?LEAD_DELAY:0)
   return m
  }
  if(interactive&&shouldLead(o.leadMode,true)){startLead(m,now);return m}
  m.s=e.deal(o,starter);m.s.online=true
  if(list)m.aiAt=now+DEAL_DELAY+(lead?LEAD_DELAY:0)
  settle(m);return m
 }
 // ---- Interactive selection: private deck, public slot claims, one shared draw identifier.
 function startLead(m,now,previous=null){
  m.lead=null;m.join=null;m.s=null;m.motion=null;m.settled=false;m.bonusCount=0;m.ready=Array(people(m)).fill(false)
  m.leadSerial=(m.leadSerial||0)+1
  m.leadSelection=leadOps.createLeadSelection(e.cards,people(m),{date:new Date(now),...(previous?{day:previous.day,attempt:previous.attempt+1}:{}),drawId:m.leadSerial})
  m.aiAt=now+AI_DELAY;m.deadline=now+LEAD_PICK_MS
 }
 function pickLead(m,id,a,now){
  const l=m.leadSelection
  if(!l||a.drawId!==l.drawId||!leadOps.claimLeadSlot(l,id,a.slot))return false
  m.rev++
  const result=leadOps.resolveLeadSelection(l,e.cards)
  if(!result){m.aiAt=now+AI_DELAY;return true}
  if(result.starter===null){startLead(m,now,l);return true}
  m.leadSelection=null;m.lead=result
  if(m.four){startFour(m,now,result.starter,LEAD_DELAY);return true}
  m.s=e.deal(m.rules,result.starter,m.carry);m.s.online=true
  m.aiAt=now+DEAL_DELAY+LEAD_DELAY;m.deadline=now+30000+LEAD_DELAY
  settle(m);return true
 }
 function leadView(m,id){
  return {phase:'lead',seat:id,me:id,entry:m.entryRevision?.[id]===m.rev,rev:m.rev,round:m.round,deadline:m.deadline,leadSelection:leadOps.publicLeadSelection(m.leadSelection),...(m.players?{players:m.players.map(p=>({name:p.name,ai:!!p.ai}))}:{}),motion:null}
 }
 // ---- 4 players: deal four hands, ask the two players after the dealer, then play 3.
 function startFour(m,now,starterId,extra=0){
  const t4=makeTable(e),pre=t4.prepare(m.rules,starterId)
  m.join={pre,ask:0,choices:{}};m.s=null;m.motion=null;m.settled=false;m.bonusCount=0;m.ready=Array(4).fill(false)
  m.aiAt=now+JOIN_DELAY+extra;m.deadline=now+30000+extra
  advanceJoin(m,now)
 }
 const askers=m=>m.join.pre.order.slice(1,3)
 const asking=m=>m.join&&m.join.ask<2?askers(m)[m.join.ask]:null
 function advanceJoin(m,now){
  // The one who sat out voluntarily last round must play this one.
  while(m.join&&m.join.ask<2){const id=askers(m)[m.join.ask];if(m.voluntary!==id)return;m.join.choices[id]='must';m.join.ask++}
  if(m.join)finishJoin(m,m.join.pre.order[3],true,now)
 }
 function decide(m,id,join,now){
  if(asking(m)!==id)return false
  m.join.choices[id]=join?'join':'sit'
  if(join){m.join.ask++;m.aiAt=now+JOIN_DELAY;m.deadline=now+30000;advanceJoin(m,now)}else finishJoin(m,id,false,now)
  return true
 }
 function finishJoin(m,sitter,forced,now){
  const round=makeTable(e).settle(m.join.pre,sitter,forced,m.sale)
  if(round.price)pay(m,sitter,round.payers.map(i=>({seat:i,payer:i,points:round.price,factors:[]})),'광팔기 '+round.price+'P씩','sell')
  m.voluntary=forced?null:sitter
  m.table={sitter,forced,price:round.price,sold:round.sellCards.length,choices:m.join.choices,order:m.join.pre.order,dealer:m.join.pre.starter}
  const s=e.deal(m.rules,round.starter,m.carry,round.prepared);s.seats=round.seats.slice();s.online=true
  m.s=s;m.join=null;m.aiAt=now+DEAL_DELAY;m.deadline=now+30000
  if(m.balance.includes(0)){s.phase='end';s.winner=null;s.saleEnded=true;delete s.settlement;s.result='광팔기 · 포인트 소진'}
  settle(m)
 }
 function addEntry(m,row){
  m.balance=row.after;m.rows??=[];m.entrySerial=(m.entrySerial||0)+1
  // Store the identities' names at settlement time, so a later AI replacement cannot rename old rows.
  if(m.players)row.names=m.players.map(p=>p.name)
  row.seq=m.entrySerial;m.rows.unshift(row);m.rows.splice(30)
 }
 const rowsFor=(m,id)=>(m.rows||[]).filter(r=>!m.historyStart?.[id]||(r.seq||0)>=m.historyStart[id])
 const number=m=>m.four?m.round:m.count.reduce((a,b)=>a+b,0)+1
 // Multi-player payment by identity: every payer is capped by their own balance.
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
  const s=m.s,id=k=>k==null?null:idOf(m,k),inGame=Array.from({length:seatsOf(m)},(_,k)=>k)
  for(const b of (s.bonuses||[]).slice(m.bonusCount)){
   if(m.balance.includes(0))break
   pay(m,id(b.i),inGame.filter(k=>k!==b.i).map(k=>({seat:id(k),payer:id(k),points:b.points,factors:[]})),b.label+' '+b.points+'P씩','bonus');m.bonusCount++
   if(m.balance.includes(0)&&s.phase!=='end'){s.phase='end';s.winner=b.i;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  }
  if(s.phase==='end'&&!m.settled){
   const winner=id(s.winner??null),set=s.settlement?{...s.settlement,dokbak:id(s.settlement.dokbak??null),payments:(s.settlement.payments||[]).map(p=>({...p,seat:id(p.seat),payer:id(p.payer)}))}:null
   pay(m,winner,set?.payments||[],s.saleEnded?'광팔기 · 포인트 소진':winner===null?'나가리 · 다음 판 ×'+2**policy.carry(s):set?(set.label||'기본')+' '+set.points+'점':'포인트 소진','round',set)
   if(m.four)m.rows[0].sitter=m.table.sitter
   if(!s.saleEnded){
    m.count[winner??people(m)]++
    for(let i=0;i<people(m);i++){
     const spectating=m.four&&!s.seats.includes(i)
     m.records[i][spectating?3:winner===null?2:winner===i?0:1]++
     if(spectating)m.spectated[i]++
    }
   }
   m.settled=true;m.carry=s.saleEnded?0:policy.carry(s)
   if(m.four){m.starterId=id(s.starter);m.leader=winner??m.starterId}
  }
 }
 function settle(m){
  const s=m.s
  // The host retains up to eight public summaries per current identity.
  // These aggregates are not included in guest snapshots.
  const ids=s.seats||Array.from({length:seatsOf(m)},(_,i)=>i)
  m.aiMemory??={}
  if(!s.publicHistory)e.setPublicHistory(s,m.aiMemory,ids)
  if(people(m)>2){settleMulti(m)}else{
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
  if(s.phase==='end'&&m.settled)e.rememberPublicRound(s,m.aiMemory,ids)
  // AI players are always ready for the next round.
  if(s.phase==='end'&&m.players)m.players.forEach((p,i)=>{if(p.ai)m.ready[i]=true})
 }
 const actor=contract.actor
 function result(m,id){
  const s=m.s
  if(!s||s.phase!=='end') return ''
  if(s.saleEnded)return s.result
  if(s.winner==null)return (m.four&&seatOf(m,id)<0?'관전 · ':'')+'나가리 · 무승부'
  const w=idOf(m,s.winner)
  if(people(m)>2)return (m.four&&seatOf(m,id)<0?'관전 · ':'')+(w===id?'내 승리':nameOf(m,w)+' 승리')+(s.settlement?' · '+s.settlement.points+'점':'')
  return (s.winner===id?'내 승리':'상대 승리')+(s.settlement?' · '+s.settlement.points+'점':'')+(s.settlement?.label==='기권'?' · 기권':'')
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
 // seat -1 (a spectator) receives no hand at all.
 function viewMotion(m,seat){
  if(!m.motion)return null
  return {rev:m.rev,frames:m.motion.frames.map(f=>{
   const {hands,...board}=f.board
   return {kind:f.kind,seat:f.seat,events:f.events,reveal:f.reveal,
    moves:f.moves.filter(x=>!x.to.startsWith('hand')||x.to==='hand'+seat),
    board:{...board,hand:seat>=0?hands[seat]:[],handCounts:hands.map(x=>x.length)}}
  })}
 }
 function joinView(m,id){
  const pre=m.join.pre
  return {phase:'join',four:true,me:id,entry:m.entryRevision?.[id]===m.rev,rev:m.rev,round:m.round,deadline:m.deadline,ready:m.ready,lead:m.lead||null,
   players:m.players.map((p,i)=>({name:p.name,ai:!!p.ai,level:p.ai?levelOf(m,i):null,...(strategyOf(m,i)?{strategy:strategyOf(m,i)}:{})})),table:{me:id,names:m.players.map(p=>p.name),balance:m.balance,count:m.count,rows:rowsFor(m,id),spectated:m.spectated,records:m.records},
   join:{order:pre.order,dealer:pre.starter,asking:asking(m),choices:m.join.choices,must:m.voluntary,hand:copy(pre.hands[id]),fieldTop:copy(pre.field[0]),fieldCount:pre.field.length,sale:m.sale},carry:m.carry,motion:null}
 }
 function snapshot(m,id){
  if(m.leadSelection)return {...leadView(m,id),lastExit:m.lastExit||null}
  if(m.join)return {...joinView(m,id),lastExit:m.lastExit||null}
  const s=m.s,k=seatOf(m,id),spectator=k<0
  const view={...contract.board(s,spectator?0:k),entry:m.entryRevision?.[id]===m.rev,rev:m.rev,round:m.round,starter:s.starter,count:m.count,rows:rowsFor(m,id),ready:m.ready,settled:m.settled,deadline:m.deadline,result:result(m,id),winner:s.phase==='end'?(s.winner??null):null,matchOver:m.balance.includes(0),lead:m.lead||null,motion:viewMotion(m,spectator?-1:k)}
  // A settled personal receipt is stable across ready/reconnect revisions.
  // It contains only completion stats, never opponent hands or deck.
  if(s.phase==='end'&&m.settled){
   const receipt=spectator&&!s.saleEnded?{result:'spectate',sale:!!(m.table?.forced&&m.table?.sitter===id&&m.table?.sold>0)}:e.achievementSummary(s,k)
   if(receipt)view.achievement={...receipt,mode:people(m),serial:m.entrySerial||m.round}
  }
  if(s.phase==='end'&&['총통','삼뻑'].includes(s.settlement?.label))view.fixedSpecial={label:s.settlement.label,points:s.settlement.points}
  view.departure=m.departure||null;view.lastExit=m.lastExit||null
  if(m.records)view.records=m.records
  view.balance=s.seats?s.seats.map(i=>m.balance[i]):m.balance
  if(spectator){view.hand=[];view.actions=[];view.spectator=true}
  if(m.players){view.size=people(m);view.players=(s.seats||m.players.map((_,i)=>i)).map(i=>({name:m.players[i].name,ai:!!m.players[i].ai,level:m.players[i].ai?levelOf(m,i):null,...(strategyOf(m,i)?{strategy:strategyOf(m,i)}:{})}))}
  if(m.four){view.me=id;view.table={me:id,names:m.players.map(p=>p.name),balance:m.balance,count:m.count,rows:rowsFor(m,id),spectated:m.spectated,records:m.records,...m.table}}
  return view
 }
 function nextRound(m,now){
  const s=m.s,n=people(m);m.motion=null
  const reset=m.balance.includes(0), interactive=m.interactiveLead&&shouldLead((m.rules||s.rules).leadMode,reset), lead=interactive?null:firstLead(m.rules||s.rules,now,n,reset)
  if(m.four){
   if(reset){m.balance=Array(4).fill(100);m.carry=0;m.round=0;m.voluntary=null;m.leader=null;m.starterId=null}
   const r=m.rules.leadMode,rand=()=>Math.floor(Math.random()*4)
   const starter=lead?lead.starter:reset?rand():r===2?rand():r===1?(m.starterId==null?rand():(m.starterId+1)%4):(m.leader??rand())
   m.lead=lead;m.round++;if(interactive)startLead(m,now);else startFour(m,now,starter,lead?LEAD_DELAY:0);return
  }
  const starter=lead?lead.starter:reset?Math.floor(Math.random()*n):s.rules.leadMode===2?Math.floor(Math.random()*n):s.rules.leadMode===1?(s.starter+1)%n:s.winner??s.starter
  if(reset){m.balance=Array(n).fill(100);m.carry=0;m.round=0}
  if(interactive){m.round++;m.rules=s.rules;startLead(m,now);return}
  m.s=e.deal(s.rules,starter,m.carry);m.s.online=true;m.lead=lead;m.round++;m.ready=Array(n).fill(false);m.bonusCount=0;m.settled=false
  if(m.players)m.aiAt=now+DEAL_DELAY+(lead?LEAD_DELAY:0)
  settle(m)
 }
 // A new human takes the AI seat at a settled round boundary only. The seat's
 // balance is retained (300P/400P accounting remains conserved); personal records
 // and past settlement rows are not inherited. A zero balance follows normal reset.
 function advance(m,replacements=[],now=Date.now()){
  if(!m.deferNext||m.join||m.s?.phase!=='end'||!m.settled||!m.ready.every(Boolean))return false
  const seen=new Set()
  for(const p of replacements){
   if(!isInt(p.id,1,people(m)-1)||!isAi(m,p.id)||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim())return false
   seen.add(p.id)
  }
  for(const p of replacements){
   m.players[p.id]={name:p.name.slice(0,20),ai:false}
   if(m.aiMemory)delete m.aiMemory[p.id]
   m.records[p.id]=[0,0,0,0]
   m.historyStart??=Array(people(m)).fill(0)
   m.historyStart[p.id]=(m.entrySerial||0)+1
   m.entryRevision??=Array(people(m)).fill(-1);m.entryRevision[p.id]=m.rev+1
   if(m.spectated)m.spectated[p.id]=0
   if(m.voluntary===p.id)m.voluntary=null
  }
  nextRound(m,now);m.rev++;if(!m.join&&!m.leadSelection)m.deadline=now+30000
  return true
 }
 // id: the acting player (identity). In 4-player rounds it is mapped to its game seat.
 function apply(m,id,a,now=Date.now()){
  if(!a||m.departure||!isInt(id,0,people(m)-1)||typeof a.type!=='string')return false
  if(a.type==='leave'){
   if(people(m)>2){
    // A player leaving a 고스톱 table hands the seat to the AI; the table plays on.
    const p=m.players?.[id];if(!p||p.ai)return false
    m.lastExit={player:id,name:p.name,rev:m.rev+1,reason:a.reason==='disconnect'?'disconnect':'leave'};m.motion=null;p.ai=true;p.left=true;p.name=p.name.slice(0,15)+' (AI)';if(m.aiMemory)delete m.aiMemory[id];if(m.s?.publicHistory){const k=seatOf(m,id);if(k>=0)m.s.publicHistory[k]=[]}m.aiAt=now+AI_DELAY
    if(m.s?.phase==='end'&&!m.join){m.ready[id]=true;if(m.ready.every(Boolean)&&!m.deferNext)nextRound(m,now)}
    m.rev++;return true
   }
   const duringRound=!!m.leadSelection||m.s?.phase!=='end'
   m.departure={player:id,reason:a.reason==='disconnect'?'disconnect':'leave',duringRound}
   if(m.leadSelection){m.leadSelection=null;m.lead=null;m.s=e.deal(m.rules,0,m.carry);m.s.online=true}
   m.motion=null
   if(duringRound){
    const s=m.s;m.bonusCount=(s.bonuses||[]).length;s.phase='end';s.winner=1-id;s.result='기권';s.settlement={base:m.balance[id],points:m.balance[id],multipliers:[],label:'기권'}
    settle(m)
   }
   m.rev++;m.deadline=now;return true
  }
  if(m.leadSelection)return a.type==='lead-pick'&&pickLead(m,id,a,now)
  if(m.join){
   if(a.type!=='join'&&a.type!=='sit')return false
   if(!decide(m,id,a.type==='join',now))return false
   m.rev++;return true
  }
  const s=m.s
  if(a.type==='ready'){
   if(s.phase!=='end'||m.ready[id])return false
   m.motion=null;m.ready[id]=true
   if(m.ready.every(Boolean)&&!m.deferNext)nextRound(m,now)
  }else{
   const seat=seatOf(m,id)
   if(seat<0)return false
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
  if(!m.join&&!m.leadSelection)settle(m)
  m.rev++;if(!m.leadSelection)m.deadline=now+30000;return true
 }
 // smart: an AI player at the table's difficulty; otherwise a timed-out human (safe defaults).
 function autoAction(m,seat,smart){
  const s=m.s,level=smart?levelOf(m,idOf(m,seat)):1,style=smart?strategyOf(m,idOf(m,seat)):null,others=Array.from({length:seatsOf(m)},(_,k)=>k).filter(k=>k!==seat)
  if(s.phase==='play'){const x=e.ai(s,level,Math.random,style);return x?.type?x:{type:'card',id:x?.id}}
  if(s.phase==='pick')return {type:'pick',id:(smart?e.aiPick(s,undefined,undefined,level,Math.random,style):e.aiPick(s))?.id}
  if(s.phase==='total')return {type:'total-stop'}
  if(s.phase==='gukjin')return {type:smart?e.aiGukjin(s,level,style):e.aiGukjin(s)}
  if(s.phase==='go')return {type:smart?e.aiGo(s,Math.min(...others.map(k=>m.balance[idOf(m,k)])),level,style):'stop'}
  return null
 }
 const joinChoice=(m,id)=>makeTable(e).aiJoin(m.join.pre.hands[id],isAi(m,id)?levelOf(m,id):1,strategyOf(m,id))?{type:'join'}:{type:'sit'}
 function timeout(m,now=Date.now()){
  if(m.deadline>now)return false
  if(m.leadSelection){const l=m.leadSelection,id=l.claims.indexOf(null);return id>=0&&pickLead(m,id,{drawId:l.drawId,slot:leadOps.randomLeadSlot(l)},now)}
  if(m.join){const id=asking(m);return id!=null&&apply(m,id,joinChoice(m,id),now)}
  if(m.s.phase==='end')return false
  const seat=actor(m.s),id=idOf(m,seat)
  return apply(m,id,autoAction(m,seat,isAi(m,id)),now)
 }
 // Host tick: let an AI player act once its short "thinking" delay has passed.
 function aiStep(m,now=Date.now()){
  if(!m.players||now<(m.aiAt||0))return false
  if(m.leadSelection){
   const l=m.leadSelection
   // AI only chooses after all human players have chosen; timeout handles idle humans.
   if(l.claims.some((slot,id)=>slot===null&&!isAi(m,id)))return false
   const id=l.claims.findIndex((slot,id)=>slot===null&&isAi(m,id))
   return id>=0&&pickLead(m,id,{drawId:l.drawId,slot:leadOps.randomLeadSlot(l)},now)
  }
  if(m.join){const id=asking(m);return id!=null&&isAi(m,id)&&apply(m,id,joinChoice(m,id),now)}
  if(m.s.phase==='end')return false
  const seat=actor(m.s),id=idOf(m,seat)
  if(!isAi(m,id))return false
  return apply(m,id,autoAction(m,seat,true),now)
 }
 function restore(raw){
  const m=copy(raw);m.rows??=[]
  if((m.players?.length||0)>2&&!Array.isArray(m.records))throw Error('이전 온라인 대전 버전은 복구할 수 없습니다.')
  if(!m.s)return m
  const s=m.s
  // JSON persistence loses object identity. Restore links used by the engine.
  const all=[...s.hand.flat(),...s.field,...s.won.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[])]
  const byId=new Map(all.map(c=>[c.id,c]))
  const link=c=>byId.get(c.id)||c
  if(s.played){s.played.c=link(s.played.c);s.played.take=s.played.take.map(link)}
  if(s.pending){s.pending.c=link(s.pending.c);s.pending.a=s.pending.a.map(link)}
  return m
 }
 return {create,apply,advance,snapshot,timeout,aiStep,restore,actor,asking}
}
if(typeof module!=='undefined')module.exports=onlineModel
