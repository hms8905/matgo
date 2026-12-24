const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const ops=require('../src/core/lead-draw.js')
const make=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine')
const modelFor=require('../src/online/model.js'),e=make(),cards=e.cards
const at=h=>new Date(2026,11,24,h,0,0).getTime()
const session=fs.readFileSync(__dirname+'/../src/online/session.js','utf8').replace(/^export /gm,'')
const batch=vm.runInThisContext('(function(){'+session+';return applyGuestBatch})()')
const room={size:4,host:'h',guest:{uid:'a'},guest2:{uid:'b'},guest3:{uid:'c'}}
const pick=(m,slot)=>({type:'lead-pick',slot,drawId:m.leadSelection.drawId})
const cmd=(rev,a)=>({rev,action:JSON.stringify(a)})
// Hidden offer and duplicate-slot guards, selection order, exact tie.
let l=ops.createLeadSelection(cards,4,{random:()=>0,date:new Date(at(12))})
assert.equal(l.pool.length,12);assert.equal(new Set(l.pool).size,12);assert(!('pool' in ops.publicLeadSelection(l)))
assert(ops.claimLeadSlot(l,3,4));assert(!ops.claimLeadSlot(l,2,4));assert(!ops.claimLeadSlot(l,3,5));assert(!ops.claimLeadSlot(l,1,12))
assert(ops.claimLeadSlot(l,1,0));assert(ops.claimLeadSlot(l,0,1));assert(ops.claimLeadSlot(l,2,5));assert(ops.resolveLeadSelection(l,cards))
l=ops.createLeadSelection(cards,2,{random:()=>0,date:new Date(at(12))});ops.claimLeadSlot(l,0,2);ops.claimLeadSlot(l,1,3);assert.equal(ops.resolveLeadSelection(l,cards).starter,null)
for(const n of [2,3,4])for(const h of [12,22])for(let trial=0;trial<45;trial++){
 const mdl=modelFor(make(n===2?2:3)),now=at(h),players=n===2?null:Array.from({length:n},(_,i)=>({name:'P'+i}))
 let m=mdl.create({leadMode:4},now,players,{interactiveLead:true,deferNext:n>2})
 const leadRound=()=>{
  let tries=0
  while(m.leadSelection){
   const l=m.leadSelection;assert(++tries<50);assert.equal(l.day,h===12)
   const initial=m.rev
   for(let i=n-1;i>=0;i--){
    const v=mdl.snapshot(m,i);assert.equal(v.phase,'lead');assert.equal(v.me,i);assert(!('pool' in v.leadSelection));assert(!('hand' in v));assert(!('lead' in v));assert(!('d' in v))
    assert.equal(v.leadSelection.drawId,l.drawId)
    const slot=ops.availableLeadSlots(l)[0];assert(mdl.apply(m,i,pick(m,slot),now))
    if(i>0){assert(!mdl.apply(m,i,pick(m,ops.availableLeadSlots(l)[0]),now));assert(!mdl.apply(m,i-1,pick(m,slot),now))}
   }
   assert.equal(m.rev,initial+n)
  }
  assert(m.lead);assert.equal(m.lead.day,h===12)
  if(n===4){assert.equal(m.join.pre.starter,m.lead.starter);while(m.join)assert(mdl.apply(m,mdl.asking(m),{type:'join'},now));assert.equal(m.s.seats[m.s.starter],m.lead.starter)}
  else assert.equal(m.s.starter,m.lead.starter)
  assert.equal(mdl.snapshot(m,0).starter,m.s.starter)
  if(m.s.phase==='play')assert.equal(m.s.turn,m.s.starter)
 }
 leadRound()
 m.s.phase='end';m.s.winner=m.s.starter;m.settled=true;m.balance=Array(n).fill(100);m.ready=Array(n).fill(false)
 for(let i=0;i<n;i++)assert(mdl.apply(m,i,{type:'ready'},now))
 if(n>2)assert(mdl.advance(m,[],now))
 assert(m.leadSelection);leadRound()
}
// Same slot contested by different players, arrival order (not numeric/seat order).
let mdl=modelFor(make(3)),m=mdl.create({leadMode:3},at(12),['H','A','B','C'].map(name=>({name})),{interactiveLead:true})
let result=batch(mdl,m,room,{c:cmd(0,pick(m,4)),a:cmd(0,pick(m,4)),b:cmd(0,pick(m,2))})
assert(result.applied);assert.equal(m.leadSelection.claims[3],4);assert.equal(m.leadSelection.claims[1],null);assert.equal(m.leadSelection.claims[2],2)
assert(batch(mdl,m,room,{a:cmd(0,pick(m,5))}).applied);assert.equal(m.leadSelection.claims[1],5)
assert(!batch(mdl,m,room,{a:cmd(m.rev,pick(m,6))}).applied)
m=mdl.restore(JSON.parse(JSON.stringify(m)));assert.equal(m.leadSelection.claims[3],4);assert(!('pool' in mdl.snapshot(m,0).leadSelection))
assert(!batch(mdl,m,room,{h:cmd(m.rev,pick(m,7))}).applied)
assert(batch(mdl,m,room,{h:{...cmd(m.rev,pick(m,7)),local:true}}).applied)
assert(!m.leadSelection||m.leadSelection.attempt>1)
// Force exact tie and verify stale commands from the former draw never take a card.
mdl=modelFor(e);m=mdl.create({leadMode:3},at(12),null,{interactiveLead:true})
m.leadSelection.pool=[2,3,...cards.slice(4,14).map(c=>c.id)]
const oldId=m.leadSelection.drawId
assert(mdl.apply(m,0,pick(m,0),at(12)));assert(mdl.apply(m,1,pick(m,1),at(12)))
assert(m.leadSelection.drawId>oldId);assert.equal(m.leadSelection.attempt,2);assert(!mdl.apply(m,1,{type:'lead-pick',slot:4,drawId:oldId},at(12)))
// AI waits for humans and timeout fills absent human choices; repeated ties are bounded by real retries.
mdl=modelFor(make(3));m=mdl.create({leadMode:3},at(12),[{name:'H'},{name:'G'},{name:'AI',ai:true},{name:'AI2',ai:true}],{interactiveLead:true})
assert(!mdl.aiStep(m,m.aiAt));assert(mdl.apply(m,1,pick(m,0),at(12)))
assert(!mdl.aiStep(m,m.aiAt));assert(mdl.apply(m,0,pick(m,1),at(12)))
assert(mdl.aiStep(m,m.aiAt));assert(mdl.aiStep(m,m.aiAt))
for(let i=0;m.leadSelection;i++){assert(i<40);assert(mdl.timeout(m,m.deadline))}
assert(m.join);assert(m.lead)
mdl=modelFor(e);m=mdl.create({leadMode:3},at(12),null,{interactiveLead:true})
assert(mdl.apply(m,1,{type:'leave'},at(12)));assert.equal(m.s.phase,'end');assert.equal(m.s.winner,0);assert(!m.leadSelection)
console.log('270 interactive 2–4-player tables, private offer, simultaneous slot conflicts, stale draw protection, tie redraw, AI waiting, timeout, reload and forfeiture passed')
