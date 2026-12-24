// A duel departure is terminal, not a ready command or a second settlement.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const engine=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine')
const modelFor=require('../src/online/model.js')
const source=fs.readFileSync(__dirname+'/../src/online/session.js','utf8').replace(/^export /gm,'')
const {applyGuestBatch}=vm.runInThisContext('(function(){'+source+';return {applyGuestBatch}})()')
const e=engine(),model=modelFor(e),room={host:'h',guest:{uid:'g'}}
for(const id of [0,1]){
 let m=model.create({...e.defaults,leadMode:3},0,null,{interactiveLead:true})
 assert(m.leadSelection);assert(model.apply(m,id,{type:'leave'},1))
 assert.equal(m.s.phase,'end');assert.equal(m.s.winner,1-id);assert.equal(m.balance[id],0);assert.equal(m.balance[1-id],200)
 const state=JSON.stringify(m);assert(!model.apply(m,1-id,{type:'ready'},2));assert(!model.apply(m,id,{type:'leave'},3));assert(!model.timeout(m,60000));assert.equal(JSON.stringify(m),state)
 for(const i of [0,1]){const v=model.snapshot(m,i);assert.equal(v.departure.player,id);assert(v.departure.duringRound);assert.equal(v.rows[0].label,'기권')}
 m=model.restore(m);assert(!model.apply(m,1-id,{type:'ready'},4))
}
for(let k=0;k<30;k++){
 const m=model.create({...e.defaults,leadMode:2},0)
 while(m.s.phase!=='end')assert(model.timeout(m,m.deadline))
 const prior=JSON.stringify([m.balance,m.rows,m.count])
 assert(model.apply(m,1,{type:'leave',reason:'disconnect'},m.deadline))
 assert.equal(JSON.stringify([m.balance,m.rows,m.count]),prior)
 assert.equal(model.snapshot(m,0).departure.duringRound,false)
 assert.equal(model.snapshot(m,0).departure.reason,'disconnect')
 assert(!model.apply(m,0,{type:'ready'}))
}
const m=model.create({...e.defaults,leadMode:2},0);m.rev=5
const batch=applyGuestBatch(model,m,room,{g:{rev:4,action:'{"type":"leave"}'}})
assert(batch.applied);assert.equal(m.departure.player,1)
for(const n of [3,4]){
 const e3=engine(3),multi=modelFor(e3),m=multi.create({...e3.defaults,leadMode:3},0,Array.from({length:n},(_,i)=>({name:'p'+i})),{interactiveLead:true,deferNext:true})
 assert(multi.apply(m,1,{type:'leave',reason:'disconnect'},1));assert(m.players[1].ai);assert(!m.departure)
 const v=multi.snapshot(m,0);assert.equal(v.lastExit.name,'p1');assert.equal(v.lastExit.player,1)
 assert.equal(m.balance.reduce((a,b)=>a+b),100*n)
}
console.log('Duel forfeits during lead and play, settled-round departures, stale leave, terminal ready guard, 3/4-player AI departure notice and point conservation passed')
