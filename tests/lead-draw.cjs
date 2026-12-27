const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {leadDraw,leadValue,isLeadDay,shouldDrawLead}=require('../src/core/lead-draw.js')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine()')
const e3=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const model=require('../src/online/model.js')(e)
const at=h=>new Date(2026,11,24,h,0,0)
const card=(m,k)=>e.cards.find(c=>c.m===m&&c.k===k)

// Day/night boundary on the deciding device clock.
assert.equal(isLeadDay(new Date(2026,0,1,5,59)),false)
assert.equal(isLeadDay(at(6)),true)
assert.equal(isLeadDay(new Date(2026,0,1,17,59)),true)
assert.equal(isLeadDay(at(18)),false)

// 낮장밤일 order and same-month tie-break: 광 > 열끗 > 띠 > 쌍피 > 피.
assert(leadValue(card(12,'광'),true)>leadValue(card(1,'광'),true))
assert(leadValue(card(1,'피'),false)>leadValue(card(12,'광'),false))
const order=[card(11,'광'),card(12,'열끗'),card(12,'띠'),card(11,'쌍피'),card(11,'피')]
assert(leadValue(card(12,'광'),true)>leadValue(card(12,'열끗'),true))
assert(leadValue(card(12,'열끗'),true)>leadValue(card(12,'띠'),true))
assert(leadValue(card(12,'띠'),true)>leadValue(card(12,'쌍피'),true))
assert(leadValue(card(11,'쌍피'),true)>leadValue(order[4],true))
assert(leadValue(card(8,'새'),false)>leadValue(card(8,'피'),false))

// Randomised draws: distinct base cards only, and the winner matches the rule.
for(const count of [2,3,4])for(const h of [12,22])for(let n=0;n<400;n++){
 const r=leadDraw(e.cards,count,{date:at(h)})
 assert.equal(r.day,h===12);assert.equal(r.picks.length,count);assert.equal(new Set(r.picks).size,count)
 const picks=r.picks.map(id=>e.cards[id]);assert(picks.every(c=>c.m>=1&&c.m<=12),'joker drawn')
 const values=picks.map(c=>leadValue(c,r.day)),best=Math.max(...values)
 assert.equal(values[r.starter],best);assert.equal(values.filter(v=>v===best).length,1)
 const months=picks.map(c=>c.m),target=r.day?Math.max(...months):Math.min(...months)
 assert.equal(picks[r.starter].m,target)
}

// Exact tie (both 1월 피) redraws; the second draw (1월 광, 1월 홍단) gives 광 the lead.
const seq=[2/48+1e-9,2/47+1e-9,0,0],r=leadDraw(e.cards,2,{date:at(12),random:()=>seq.shift()})
assert.deepEqual(r.picks,[0,1]);assert.equal(r.starter,0)
assert.throws(()=>leadDraw(e.cards,1))

// Option is accepted by both engines; unknown values still fall back.
assert.equal(e.options({leadMode:3}).leadMode,3);assert.equal(e3.options({leadMode:'3'}).leadMode,3);assert.equal(e.options({leadMode:4}).leadMode,4);assert.equal(e.options({leadMode:5}).leadMode,0)

// Online: first round and 0P reset are decided by the draw; later rounds follow the winner.
for(let n=0;n<60;n++){
 const m=model.create({leadMode:3})
 assert(m.lead,'lead draw missing');assert.equal(m.s.starter,m.lead.starter);assert.equal(m.lead.picks.length,2)
 for(const seat of [0,1])assert.deepEqual(model.snapshot(m,seat).lead,m.lead)
 const restored=model.restore(JSON.parse(JSON.stringify(m)));assert.deepEqual(restored.lead,m.lead)
 const winner=1-m.s.starter;m.s.phase='end';m.s.winner=winner;m.settled=true
 model.apply(m,0,{type:'ready'});model.apply(m,1,{type:'ready'})
 assert.equal(m.lead,null);assert.equal(model.snapshot(m,0).lead,null);assert.equal(m.s.starter,winner)
 m.s.phase='end';m.s.winner=0;m.settled=true;m.balance=[200,0]
 model.apply(m,0,{type:'ready'});model.apply(m,1,{type:'ready'})
 assert(m.lead,'reset round should redraw');assert.equal(m.s.starter,m.lead.starter);assert.deepEqual(m.balance,[100,100])
}
const plain=model.create({leadMode:0});assert.equal(plain.lead,null);assert.equal(model.snapshot(plain,1).lead,null)

// Pages load the new scripts before the code that uses them.
for(const [page,user] of [['index.html','src/game.js'],['online.html','src/online/model.js']]){
 const html=fs.readFileSync(__dirname+'/../'+page,'utf8')
 const core=html.indexOf('src/core/lead-draw.js'),ui=html.indexOf('src/components/lead-draw.js'),use=html.indexOf(user)
 assert(core>0&&ui>0&&core<use&&ui<use,page+' lead-draw script order')
}
assert(fs.readFileSync(__dirname+'/../src/components/settings.js','utf8').includes('<option value="3">승자 먼저 (첫판 낮장밤일)</option>'))
// Both 3- and 4-player tables: check the actual starter, including remapping after a sitter.
const model3=require('../src/online/model.js')(e3)
for(const size of [2,3,4])for(const h of [12,22])for(const mode of [3,4])for(let trial=0;trial<20;trial++){
 const mdl=size===2?model:model3
 const time=at(h).getTime()
 const m=mdl.create({leadMode:mode},time,size===2?null:Array.from({length:size},(_,i)=>({name:'P'+i})),{deferNext:size>2})
 const checkLead=()=>{
  assert.equal(m.lead.day,h===12)
  if(size===4){
   assert.equal(m.join.pre.starter,m.lead.starter)
   assert.equal(m.join.pre.order[0],m.lead.starter)
   for(const i of [0,1,2,3])assert.deepEqual(mdl.snapshot(m,i).lead,m.lead)
   if(m.join){assert(mdl.apply(m,mdl.asking(m),{type:'join'},time));if(m.join)assert(mdl.apply(m,mdl.asking(m),{type:'join'},time))}
   assert.equal(m.s.seats[m.s.starter],m.lead.starter)
  }else assert.equal(m.s.starter,m.lead.starter)
  assert.equal(mdl.snapshot(m,0).starter,m.s.starter)
  if(m.s.phase==='play')assert.equal(m.s.turn,m.s.starter)
 }
 checkLead()
 m.s.phase='end';m.s.winner=m.s.starter;m.settled=true;m.balance=Array(size).fill(100)
 m.ready=Array(size).fill(false)
 for(let i=0;i<size;i++)assert(mdl.apply(m,i,{type:'ready'},time))
 if(size>2)assert(mdl.advance(m,[],time))
 if(mode===4)checkLead();else assert.equal(m.lead,null)
}
assert(shouldDrawLead(3,true));assert(!shouldDrawLead(3,false));assert(shouldDrawLead(4,false));assert(!shouldDrawLead(0,true))
const game=fs.readFileSync(__dirname+'/../src/game.js','utf8')
assert.match(game,/const fresh=tournamentMode\?[^:\n]+:!s\|\|newTable===true\|\|ledger.over\(\)/);assert(game.includes('shouldDrawLead(rules.leadMode,fresh)'));assert(game.includes('settings.close();start(true)'))
console.log('낮장밤일 lead draw: day/night boundary, month and kind order, exact-tie redraw, 2-4 players, online first/reset rounds and page wiring passed')
