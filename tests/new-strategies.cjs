// Distinct tactics and bounded public-history behavior.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync(__dirname+'/../src/engine.js','utf8'),make=n=>{let seed=20261227+n;const math=Object.create(Math);math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};return vm.runInNewContext(source+'\nengine('+n+')',{Math:math})}
const e=make(2),c=i=>e.cards[i],key=x=>x?.type?JSON.stringify(x):String(x?.id)
const fixture={rules:e.options(),hand:[[c(0),c(4),c(8),c(12),c(16)],[c(24),c(28)]],field:[c(1),c(5),c(9)],won:[[c(20),c(28),c(32),c(36),c(40),c(44),c(2),c(3),c(6),c(7),c(10),c(11),c(14),c(15),c(18),c(19),c(22),c(23),c(26),c(27)],[]],turn:0,go:[0,0],credits:[0,0],shakes:[[],[]],phase:'go'}
assert.equal(e.aiGo(fixture,100,2,'leon'),'go')
assert.equal(e.aiGo(fixture,100,2,'seorin'),'stop')
assert.equal(e.aiGo(fixture,0,2,'leon'),'stop')
const pick={...fixture,won:[[],[]],field:[c(0),c(1)],phase:'pick'}
assert.equal(e.aiPick(pick,[c(0),c(1)],c(2),2,()=>.9,'luna').id,0)
const memory={},ended={...fixture,phase:'end',winner:0,publicStops:[1,0]}
assert(e.rememberPublicRound(ended,memory,['player','rival']))
assert(!e.rememberPublicRound(ended,memory,['player','rival']))
for(let i=0;i<12;i++)assert(e.rememberPublicRound({...ended,publicRemembered:false},memory,['player','rival']))
assert.equal(memory.player.length,8)
assert.deepEqual(Object.keys(memory.player[0]).sort(),['birds','blue','g','go','grass','p','r','red','stop','t'])
const again=e.deal(e.defaults);e.setPublicHistory(again,memory,['rival','player'])
assert.equal(JSON.stringify(e.aiView(again).history[1]),JSON.stringify(memory.player))
assert.equal(e.aiView(again).history[1].length,8)
const noHistory=e.aiView(again);assert(Object.isFrozen(noHistory.history[1][0]))
// Same public state, different completed-round public style: Arin changes denial.
const sample=(g,r)=>Array.from({length:8},()=>({g,t:0,r,p:0,go:0,stop:1}))
let changed=0,jetChanged=0,siaChanged=0,brightChanged=0
for(let i=0;i<220;i++){
 const s=e.deal({...e.defaults,jokerCount:i%3},i%2)
 if(s.phase!=='play')continue
 s.publicHistory=[[],[]];s.publicHistory[1-s.turn]=sample(5,0)
 const a=key(e.ai(s,2,()=>.9,'arin'))
 s.publicHistory[1-s.turn]=sample(0,10)
 if(key(e.ai(s,2,()=>.9,'arin'))!==a)changed++
 if(new Set([.05,.4,.95].map(v=>key(e.ai(s,2,()=>v,'jet')))).size>1)jetChanged++
 if(key(e.ai(s,2,()=>.9,'sia'))!==key(e.ai(s,2,()=>.9,'kai')))siaChanged++
 if(key(e.ai(s,2,()=>.9,'luna'))!==key(e.ai(s,2,()=>.9,'seorin')))brightChanged++
}
assert(changed>0,'adaptation had no effect');assert(jetChanged>0,'variable style had no effect');assert(siaChanged>0);assert(brightChanged>0)
// The host retains history across rounds, but never sends it to guest views.
const modelFor=require('../src/online/model.js')
for(const n of [3,4]){
 const e3=make(3),m=modelFor(e3),players=Array.from({length:n},(_,i)=>({name:'P'+i,ai:i>0,level:i%3,strategy:['','arin','leon','jet'][i]}))
 const state=m.create({...e3.defaults,leadMode:0},0,players)
 let now=100000
 for(let round=0;round<10;round++){
  while(state.join||state.s.phase!=='end'){
   now+=33000;assert(m.timeout(state,now));assert(now<100000000)
  }
  for(let id=0;id<n;id++){const v=m.snapshot(state,id);assert(!('aiMemory'in v)&&!('publicHistory'in v))}
  assert(Object.values(state.aiMemory).every(a=>a.length<=8))
  if(round<9){assert(m.apply(state,0,{type:'ready'},now));assert(!state.s||state.s.phase!=='end'||state.settled)}
 }
 assert(Object.values(state.aiMemory).some(a=>a.length>=2))
}
console.log('New tactics: adaptive choices',changed,'variable choices',jetChanged,'memory choices',siaChanged,'bright choices',brightChanged,'public summary cap and 3/4 player online history passed')
