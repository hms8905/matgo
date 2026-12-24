const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const model=require('../src/online/model.js')(e)
const code=fs.readFileSync(__dirname+'/../src/online/session.js','utf8').replace(/^export /gm,'')
const {autoFillDeadline,joinable,queueWanted,pendingPromotions,applyGuestBatch,seatOf}=vm.runInThisContext('(function(){'+code+';return {autoFillDeadline,joinable,queueWanted,pendingPromotions,applyGuestBatch,seatOf}})()')
let r={size:3,liveJoin:true,mode:'auto',status:'waiting',host:'h'}
assert.equal(autoFillDeadline(r,0,100),0)
r.guest={uid:'a',name:'Guest'}
assert.equal(autoFillDeadline(r,0,100),15100)
assert.equal(autoFillDeadline(r,15100,200),15100)
assert.equal(autoFillDeadline({...r,guest2:{uid:'b'}},15100,200),0)
assert.equal(autoFillDeadline({...r,mode:'private'},0,100),0)
assert.equal(autoFillDeadline({...r,liveJoin:false},0,100),0)
assert(joinable({...r,status:'playing'}))
assert(queueWanted({...r,status:'playing'}))
assert(!joinable({...r,status:'advancing'}))
assert(!joinable({...r,status:'playing',liveJoin:false}))
for(const n of [3,4]){
 for(let round=0;round<40;round++){
  const players=[{name:'Host'},{name:'Guest'},...Array.from({length:n-2},(_,i)=>({name:'AI '+i,ai:true,level:i%3}))]
  const m=model.create(e.defaults,100,players,{deferNext:true})
  let count=0
  while(m.join||m.s.phase!=='end'){assert(count++<500);assert(model.timeout(m,m.deadline))}
  // The game cannot advance itself even when both humans have readied.
  assert(m.settled);assert(m.ready.slice(2).every(Boolean))
  const oldRound=m.round,rev=m.rev,balance=m.balance.slice(),oldRows=m.rows.length
  assert(oldRows>0)
  assert(!model.advance(m,[{id:2,name:'New'}]))
  assert(model.apply(m,0,{type:'ready'}));assert(model.apply(m,1,{type:'ready'}))
  assert(m.ready.every(Boolean));assert.equal(m.round,oldRound);assert.equal(m.s.phase,'end')
  const roster={size:n,liveJoin:true,status:'advancing',host:'h',guest:{uid:'g',name:'Guest'},guest2:{uid:'n',name:'New',pending:true},...(n===4?{guest3:{uid:'n2',name:'New2',pending:true}}:{})}
  const playersBefore=JSON.stringify(m.players),reserved=pendingPromotions(roster,m)
  assert.equal(reserved.length,n-2)
  assert.equal(seatOf(roster,'n'),2)
  // A pending client is never able to send turn/ready commands.
  const force={...m,players:m.players.map(p=>({...p,ai:false}))}
  const ignored=applyGuestBatch({apply:()=>{throw Error('reservation illegally applied')}},force,roster,{n:{rev:m.rev,action:'{"type":"ready"}'}})
  assert(!ignored.applied)
  assert(!model.advance(m,[{id:1,name:'Not an AI'}]));assert.equal(JSON.stringify(m.players),playersBefore)
  assert(model.advance(m,reserved,10000));assert(m.rev>rev)
  assert.equal(m.players[2].name,'New');assert.equal(m.players[2].ai,false)
  const snapshot=model.snapshot(m,2),newRows=snapshot.rows??snapshot.table.rows
  // A freshly dealt table can legally end immediately (e.g. a total in the field).
  // Only rows from the new seat's entry revision may be included.
  assert(snapshot.entry);assert(newRows.every(r=>r.seq>=m.historyStart[2]))
  assert.equal(m.records[2].reduce((a,b)=>a+b),newRows.filter(r=>r.kind==='round'&&r.line!=='광팔기 · 포인트 소진').length)
  assert(snapshot.hand?.length||snapshot.join?.hand.length)
  if(!balance.includes(0)&&!newRows.length)assert.deepEqual(Array.from(m.balance),Array.from(balance))
  assert.equal(m.balance.reduce((a,b)=>a+b),n*100)
  assert(model.snapshot(m,0).rows?.length||model.snapshot(m,0).table.rows.length)
  assert(!model.snapshot(m,0).entry)
  const restored=model.restore(m);assert.equal(restored.players[2].name,'New');assert.equal(restored.rev,m.rev)
  // Late human disconnects: the seat becomes AI, can be replaced on a future boundary.
  assert(model.apply(m,2,{type:'leave'},11000));assert(m.players[2].ai)
  count=0;while(m.join||m.s.phase!=='end'){assert(count++<500);assert(model.timeout(m,m.deadline))}
  for(let i=0;i<n;i++)if(!m.ready[i])assert(model.apply(m,i,{type:'ready'}))
  assert(model.advance(m,[{id:2,name:'Replacement'}],22000))
  assert.equal(m.players[2].name,'Replacement')
  const replacement=model.snapshot(m,2),newEntries=replacement.rows??replacement.table.rows
  assert(newEntries.every(r=>r.seq>=m.historyStart[2]));assert.equal(m.records[2].reduce((a,b)=>a+b),newEntries.filter(r=>r.kind==='round'&&r.line!=='광팔기 · 포인트 소진').length)
  assert.equal(m.balance.reduce((a,b)=>a+b),n*100)
  assert(JSON.stringify(model.snapshot(m,2)).length<40000)
 }
}
console.log('80 live 3/4-player tables: timed fill, reservation guard, settled boundary promotion, private next deal, inherited balance, personal history reset, repeated leave/replacement and restore passed')
