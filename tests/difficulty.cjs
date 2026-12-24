const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
let dealSeed=20261224
const math=Object.create(Math)
math.random=()=>{dealSeed=(Math.imul(dealSeed,1664525)+1013904223)>>>0;return dealSeed/4294967296}
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine()', {Math:math})
const c=id=>e.cards[id]
assert.equal(e.options().difficulty,1)
for(const difficulty of [0,1,2])assert.equal(e.options({difficulty:String(difficulty)}).difficulty,difficulty)
assert.equal(e.options({difficulty:7}).difficulty,1)
const actionKey=x=>x?.type?JSON.stringify(x):String(x?.id)
const fixture={rules:{...e.defaults,difficulty:2},field:[c(2),c(9),c(21),c(33)],hand:[[c(16),c(24)],[c(0),c(8),c(20),c(32)]],won:[[],[c(4),c(12)]],d:[c(5),c(6),c(10),c(11)],go:[0,0],last:[6,6],turn:1,phase:'play',credits:[0,0],ppukOwners:{},shakes:[[],[]]}
const a=actionKey(e.ai(fixture))
const b=actionKey(e.ai({...fixture,hand:[[c(5),c(6)],fixture.hand[1]],d:[c(16),c(24),c(10),c(11)]}))
assert.equal(a,b,'high AI must not inspect hidden hand or deck order')
assert.equal(a,actionKey(e.ai({...fixture,d:fixture.d.slice().reverse()})))
const special={...fixture,field:[c(3)],hand:[[c(16)],[c(0),c(1),c(2),c(8)]],won:[[],[]]}
assert.equal(e.ai(special,1).type,'bomb')
assert.equal(e.ai(special,2).type,'bomb')
const combo={...fixture,won:[[],[c(5),c(9)]]}
assert.equal(e.aiPick(combo,[c(0),c(1)],c(2),1).id,0)
assert.equal(e.aiPick(combo,[c(0),c(1)],c(2),2).id,1,'high AI should complete hongdan instead of blindly selecting gwang')
assert.equal(e.aiGo({...fixture,phase:'go'},100,0),'stop')
assert.equal(e.aiGo({...fixture,phase:'go'},0,2),'stop')
let rng=21619
const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
function battle(start,levels){
 const s=structuredClone(start)
 for(let step=0;s.phase!=='end';step++){
  assert(step<160,'AI must terminate')
  const i=s.phase==='total'?s.totalOwner:s.turn,level=levels[i]
  s.rules.difficulty=level
  const x=s.phase==='total'?'total-stop':s.phase==='gukjin'?e.aiGukjin(s,level):s.phase==='play'?e.ai(s,level,random):s.phase==='pick'?e.aiPick(s,undefined,undefined,level,random):s.phase==='go'?e.aiGo(s,100,level):null
  if(s.phase==='play')assert(x,'missing legal action')
  e.act(s,x)
  const all=[...s.field,...s.won.flat(),...s.hand.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.pending?[s.pending.c]:[])]
  assert.equal(all.length,48+s.rules.jokerCount)
  assert.equal(new Set(all.map(c=>c.id)).size,all.length)
 }
 return s.winner
}
const rounds=Number(process.argv[2]||120)
for(const [weak,strong] of [[0,1],[1,2]]){
 const counts=[0,0,0]
 for(let n=0;n<rounds;n++){
  const start=e.deal({...e.defaults,jokerCount:n%3},n%2)
  for(const flip of [0,1]){
   const winner=battle(start,flip?[strong,weak]:[weak,strong])
   counts[winner==null?2:winner===flip?0:1]++
  }
 }
 console.log('Difficulty',weak,'vs',strong,':',counts[0],'weaker wins,',counts[1],'stronger wins,',counts[2],'draws (',rounds*2,'rounds )')
}
