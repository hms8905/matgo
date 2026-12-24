const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine()')
const model=require('../src/online/model.js')(e)
function verify(m){
 const s=m.s
 const cards=[...s.field,...s.hand.flat(),...s.won.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.pending?[s.pending.c]:[])]
 assert.equal(cards.length,48+s.rules.jokerCount)
 assert.equal(new Set(cards.map(c=>c.id)).size,cards.length)
 assert.equal(m.balance[0]+m.balance[1],200)
 for(const i of [0,1]){
  const v=model.snapshot(m,i);assert(!('d' in v));assert(!('played' in v));assert.equal(v.hand.length,s.hand[i].length)
  const text=JSON.stringify(v),known=new Set([...s.hand[i],...s.field,...s.won.flat(),...Object.values(s.ppukBonuses||{}).flat(),...(s.pending?[s.pending.c]:[])].map(c=>c.id))
  // Declared shake intentionally shows the three cards, even the two retained in hand.
  for(const f of v.motion?.frames||[]){
   assert(!('hands' in f.board),'opponent hand array in motion board')
   for(const c of f.reveal||[])known.add(c.id)
   assert(f.moves.every(x=>!x.to.startsWith('hand')||x.to==='hand'+i),'private replacement card disclosed')
  }
  assert(JSON.stringify(v).length<40000,'snapshot exceeds database rule payload cap')
  for(const c of [...s.hand[1-i],...s.d])if(!known.has(c.id))assert(!new RegExp('"id":'+c.id+'(?:[,}])').test(text),'hidden card in snapshot')
 }
}
let picks=[0,0],rounds=0,duels=0,drawFrames=0,playFrames=0,shakeFrames=0
for(let n=0;n<450;n++){
 let m=model.create({...e.defaults,jokerCount:n%5,target:[5,7,10][n%3]},0)
 for(let k=0;k<3;k++){
  for(let step=0;m.s.phase!=='end';step++){
   assert(step<150)
   verify(m);const s=m.s,i=model.actor(s)
   // The other seat can never place a card out of turn.
   const rev=m.rev;assert(!model.apply(m,1-i,{type:'card',id:s.hand[1-i][0]?.id},0));assert.equal(m.rev,rev)
   let a
   if(s.phase==='total')a={type:'total-stop'}
   else if(s.phase==='gukjin')a={type:e.aiGukjin(s)}
   else if(s.phase==='pick'){picks[i]++;a={type:'pick',id:s.pending.a[0].id}}
   else if(s.phase==='go')a={type:e.aiGo(s,100,1)}
   else if(s.phase==='play'){const x=e.ai(s,1);a=x.type?x:{type:'card',id:x.id}}
   assert(model.apply(m,i,a,0))
   const frames=model.snapshot(m,i).motion?.frames||[]
   if(frames.length===2){assert.equal(frames[1].kind,'draw');drawFrames++;assert(frames[1].moves.some(x=>x.from==='deck')||frames[1].board.deckCount===0)}
   if(frames.some(f=>f.moves.some(x=>x.from==='hand'+i&&!x.to.startsWith('hand'))))playFrames++
   if(a.type==='shake'){assert.equal(frames[0].reveal.length,3);shakeFrames++}
   if(step%4===0)m=model.restore(m)
  }
  verify(m);assert(m.settled);rounds++
  if(m.balance.includes(0))duels++
  assert(model.apply(m,0,{type:'ready'},0));assert(!model.apply(m,0,{type:'ready'},0));assert(model.apply(m,1,{type:'ready'},0));verify(m)
 }
}
assert(picks.every(n=>n>0));assert(drawFrames>0&&playFrames>0&&shakeFrames>0)
let m=model.create(e.defaults,0);if(m.s.phase!=='end'){assert(!model.timeout(m,29999));assert(model.timeout(m,30000))}
const config=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8'))
assert.equal(config.rules['.read'],false);assert.equal(config.rules['.write'],false)
console.log(rounds,'online model rounds passed, picks by both seats:',picks,'completed duels:',duels,'private snapshots, rehydration and point conservation verified; animation frames:',{drawFrames,playFrames,shakeFrames})
