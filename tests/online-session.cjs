// Regression checks for room identity, game positions, per-player records and command revisions.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const src=fs.readFileSync(__dirname+'/../src/online/session.js','utf8')
const {pileSeat,tally,applyGuestBatch,seatOf}=vm.runInThisContext('(function(){'+src.replace(/^export /gm,'')+';return {pileSeat,tally,applyGuestBatch,seatOf}})()')
const p=['host','guest','guest2','guest3']
const room={size:4,host:p[0],guest:{uid:p[1]},guest2:{uid:p[2]},guest3:{uid:p[3]}}
for(let id=0;id<4;id++)assert.equal(seatOf(room,p[id]),id)
assert.equal(seatOf(room,'stranger'),null)
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const model=require('../src/online/model.js')(e)
let tested=0
for(let g=0;g<30;g++){
 const m=model.create(e.defaults,0,p.map(name=>({name})))
 assert.equal(pileSeat(model.snapshot(m,3),-1),null)
 // Vary join/sit decisions so room identity and board position differ.
 while(m.join)assert(model.apply(m,model.asking(m),{type:g%2?'join':'sit'},0))
 for(let id=0;id<4;id++){
  const v=model.snapshot(m,id)
  for(const pos of [-1,0,1]){const k=pileSeat(v,pos);assert(Array.isArray(v.won[k]));assert.equal(k,(v.seat+pos+1)%3)}
  if(v.me!==v.seat)tested++
 }
 const sitter=m.table.sitter
 // Force the next legal tick until the model settles.
 for(let i=0;m.s.phase!=='end';i++){assert(i<400);assert(model.timeout(m,m.deadline))}
 const count=m.count.reduce((a,b)=>a+b,0)
 for(let id=0;id<4;id++){
  const t=tally(model.snapshot(m,id))
  assert.equal(t.wins+t.losses+t.draws+t.spectated,count)
  if(id===sitter){assert.equal(t.wins+t.losses+t.draws,0);assert.equal(t.spectated,count)}
 }
}
assert(tested>0)
// Only one normal turn action may apply from a batch with a shared revision.
const action=(rev,type)=>({rev,action:JSON.stringify({type})})
let m={rev:10,s:{phase:'play'},players:p.map(name=>({name}))}
const received=[],fake={apply(m,id,a){received.push([id,a.type]);m.rev++;return true}}
let batch=applyGuestBatch(fake,m,room,{guest:action(10,'card'),guest2:action(10,'card'),guest3:action(9,'card')})
assert.equal(batch.applied,true);assert.deepEqual(received,[[1,'card']]);assert.equal(m.rev,11)
// Ready requests from the same end state may be applied together, not into the next round.
received.length=0;m={rev:10,s:{phase:'end'},players:p.map(name=>({name}))}
batch=applyGuestBatch(fake,m,room,{guest:action(10,'ready'),guest2:action(10,'ready'),guest3:action(10,'card')})
assert.deepEqual(received,[[1,'ready'],[2,'ready']])
console.log('Room vs board positions, spectator-only records, join visibility and revision-batch guards passed')
