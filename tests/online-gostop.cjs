const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const model=require('../src/online/model.js')(e)
const cardsOf=s=>[...s.field,...s.hand.flat(),...s.won.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.pending?[s.pending.c]:[])]
function verify(m){
 const s=m.s,all=cardsOf(s)
 assert.equal(all.length,48+s.rules.jokerCount);assert.equal(new Set(all.map(c=>c.id)).size,all.length)
 assert.equal(m.balance.reduce((a,b)=>a+b),300);assert(m.balance.every(n=>n>=0))
 for(const i of [0,1,2]){
  const v=model.snapshot(m,i),text=JSON.stringify(v)
  assert(!('d' in v));assert.equal(v.size,3);assert.equal(v.players.length,3);assert.deepEqual(v.hand,s.hand[i])
  assert.deepEqual(v.handCounts,s.hand.map(h=>h.length))
  for(const f of v.motion?.frames||[]){assert(!('hands' in f.board));assert(f.moves.every(x=>!x.to.startsWith('hand')||x.to==='hand'+i))}
  const known=new Set([...s.hand[i],...s.field,...s.won.flat(),...Object.values(s.ppukBonuses||{}).flat(),...(s.pending?[s.pending.c]:[]),...(v.motion?.frames||[]).flatMap(f=>f.reveal)].map(c=>c.id))
  for(const c of [...s.hand.filter((_,k)=>k!==i).flat(),...s.d])if(!known.has(c.id))assert(!new RegExp('"id":'+c.id+'(?:[,}])').test(text),'hidden card leaked to seat '+i)
  assert(text.length<40000,'snapshot exceeds database payload cap')
 }
}
const humanAction=(s,i)=>{
 if(s.phase==='total')return {type:'total-stop'}
 if(s.phase==='gukjin')return {type:e.aiGukjin(s)}
 if(s.phase==='pick')return {type:'pick',id:s.pending.a[0].id}
 if(s.phase==='go')return {type:e.aiGo(s,100,1)}
 const x=e.ai(s,1);return x.type?x:{type:'card',id:x.id}
}
let rounds=0,aiMoves=0,humanMoves=0,matches=0,leaves=0
const layouts=[[false,true,true],[false,false,true],[false,false,false],[false,true,false]]
for(let g=0;g<60;g++){
 const ai=layouts[g%layouts.length],players=ai.map((x,i)=>({name:['방장','손님1','손님2'][i],ai:x}))
 let now=0,m=model.create({...e.defaults,jokerCount:g%3,difficulty:g%3,leadMode:g%4},now,players)
 assert.equal(m.balance.length,3);assert.equal(m.count.length,4);assert.equal(m.ready.length,3)
 verify(m)
 for(let r=0;r<4;r++){
  for(let step=0;m.s.phase!=='end';step++){
   assert(step<400,'stalled');now+=1200
   const i=model.actor(m.s)
   if(m.players[i].ai){
    const rev=m.rev;assert(!model.aiStep(m,m.aiAt-1),'AI waits for its delay');assert(model.aiStep(m,Math.max(now,m.aiAt)));assert.equal(m.rev,rev+1);aiMoves++
   }else{
    // Out-of-turn seats are rejected; humans cannot act for an AI seat either.
    for(const k of [0,1,2])if(k!==i){const rev=m.rev;assert(!model.apply(m,k,{type:'card',id:m.s.hand[k][0]?.id},now));assert.equal(m.rev,rev)}
    assert(!model.aiStep(m,now+1e6),'aiStep never plays a human seat')
    assert(model.apply(m,i,humanAction(m.s,i),now));humanMoves++
   }
   // A guest leaving mid-round hands the seat to the AI.
   if(g%7===3&&r===1&&step===4&&!m.players[1].ai){assert(model.apply(m,1,{type:'leave'},now));assert(m.players[1].ai);assert.match(m.players[1].name,/\(AI\)$/);leaves++}
   if(step%5===0){m=model.restore(m);verify(m)}
  }
  assert(m.settled);rounds++
  // AI seats are ready immediately; the round starts once every human is ready.
  m.players.forEach((p,i)=>assert.equal(m.ready[i],!!p.ai))
  const humans=m.players.map((p,i)=>p.ai?null:i).filter(i=>i!==null),round=m.round
  for(const [k,i] of humans.entries()){assert(model.apply(m,i,{type:'ready'},now));if(m.round===round)assert(!model.apply(m,i,{type:'ready'},now),'duplicate ready');if(k<humans.length-1)assert.equal(m.round,round)}
  assert(m.round===round+1||m.round===1,'next round dealt');verify(m)
  if(m.round===1)matches++
 }
}
assert(aiMoves>0&&humanMoves>0&&leaves>0)

// Settlement: winner collects from both losers, capped per payer, rows carry names.
{
 const m=model.create(e.defaults,0,[{name:'A'},{name:'B',ai:true},{name:'C',ai:true}])
 for(let k=0;m.s.phase!=='end';k++){assert(k<400,'stalled');const i=model.actor(m.s);if(m.players[i].ai)assert(model.aiStep(m,m.aiAt));else assert(model.apply(m,i,humanAction(m.s,i),m.aiAt))}
 const row=m.rows[0];assert.equal(row.kind,'round');assert.equal(m.balance.reduce((a,b)=>a+b),300)
 if(m.s.winner!=null){assert(row.line.startsWith(['A','B','C'][m.s.winner]));assert(row.details.every(p=>p.payer!==m.s.winner&&p.amount<=p.points))}
 const v=model.snapshot(m,1);assert.equal(v.result,m.s.winner==null?'나가리 · 무승부':m.s.winner===1?'내 승리'+(m.s.settlement?' · '+m.s.settlement.points+'점':''):['A','B','C'][m.s.winner]+' 승리'+(m.s.settlement?' · '+m.s.settlement.points+'점':''))
}
// 2-seat rooms keep the old forfeit rule; 3-seat rooms never forfeit on leave.
{
 const m=model.create(e.defaults,0,[{name:'A'},{name:'B'},{name:'C'}])
 if(m.s.phase!=='end'){assert(model.apply(m,2,{type:'leave'},0));assert.notEqual(m.s.phase,'end');assert(m.players[2].ai);assert(!model.apply(m,2,{type:'leave'},0))}
}
console.log(rounds,'online 고스톱 rounds (3 seats, mixed human/AI):',{aiMoves,humanMoves,leaves,matches},'— turn guards, AI delay, leave→AI, auto-ready, 300P conservation and per-seat privacy passed')
// Per-AI difficulty: every engine decision of an AI player uses that player's own level;
// a player who left (no level of its own) uses the table rule.
{
 const calls=[],spy={...e}
 for(const k of ['ai','aiGo','aiGukjin'])spy[k]=(...a)=>{calls.push([k,a.at(-1)]);return e[k](...a)}
 spy.aiPick=(s,a,c,level)=>{calls.push(['aiPick',level]);return e.aiPick(s,a,c,level)}
 const m4=require('../src/online/model.js')(spy)
 const m=m4.create({...e.defaults,difficulty:1},0,[{name:'A'},{name:'B',ai:true,level:0},{name:'C',ai:true,level:2}])
 const want={1:0,2:2}
 for(let k=0;m.s.phase!=='end';k++){
  assert(k<400);const i=m4.actor(m.s)
  if(m.players[i].ai){calls.length=0;assert(m4.aiStep(m,m.aiAt));for(const [,lv] of calls)assert.equal(lv,want[i],'AI '+i+' plays at its own level')}
  else assert(m4.apply(m,i,humanAction(m.s,i),m.aiAt))
 }
 const v=m4.snapshot(m,0);assert.deepEqual(v.players.map(p=>p.level),[null,0,2])
 const left=m4.create({...e.defaults,difficulty:2},0,[{name:'A'},{name:'B'},{name:'C',ai:true,level:0}])
 if(left.s.phase!=='end'){assert(m4.apply(left,1,{type:'leave'},0));assert.deepEqual(m4.snapshot(left,0).players.map(p=>p.level),[null,2,0])}
 console.log('Per-AI levels: each AI decides at its own level; a player who left uses the table level')
}
