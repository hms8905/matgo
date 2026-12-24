const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const e=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/engine.js'),'utf8')+'\nengine(3)')
const table=require('../src/core/four-table.js')(e),makeLedger=require('../src/core/gostop-ledger.js')
const storage={getItem(){return null},setItem(){}},names=['나','유나','카이','미라']
let observed=0,paid=0,forcedCount=0
for(let n=0;n<1600;n++){
 const starter=n%4,r=e.options({jokerCount:n%5,difficulty:n%3}),pre=table.prepare(r,starter)
 assert.equal(pre.hands.length,4);assert(pre.hands.every(h=>h.length===7));assert.equal(pre.field.length,6)
 const forced=Math.floor(n/4)%2===0,sitter=forced?pre.order[3]:pre.order[1+Math.floor(n/8)%2],round=table.settle(pre,sitter,forced,{sellDouble:true,brightPrice:1})
 if(forced)forcedCount++;else assert.equal(round.price,0)
 assert.equal(round.seats.length,3);assert(!round.seats.includes(sitter));assert(round.seats.includes(starter))
 assert(!round.payers.includes(starter)&&!round.payers.includes(sitter));assert.equal(round.payers.length,2)
 const l=makeLedger(storage,names),s=e.deal(r,round.starter,0,round.prepared);s.seats=round.seats
 l.sell(round);if(round.price)paid++
 assert.equal(l.data.balance[sitter],100+round.price*2)
 const all=()=>[...s.hand.flat(),...s.field,...s.d,...s.won.flat(),...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.phase==='pick'?[s.pending.c]:[])]
 const deck=all();assert.equal(deck.length,48+r.jokerCount);assert.equal(new Set(deck.map(c=>c.id)).size,deck.length)
 const result=table.fastForward(s,action=>{e.act(s,action);l.sync(s)},()=>round.seats.map(i=>l.data.balance[i]))
 assert(result.ended&&result.steps<400)
 l.record(s)
 assert.equal(l.data.balance.reduce((a,b)=>a+b,0),400);assert(l.data.balance.every(p=>p>=0))
 if(sitter===0){observed++;assert.equal(l.data.spectated,1);assert.equal(l.data.count.reduce((a,b)=>a+b,0),0)}
 assert.equal(l.data.balance[sitter],100+round.price*2,'spectator must not pay round or event losses')
}
assert(observed>0&&paid>0);console.log('1600 four-player rounds; forced sellers',forcedCount,'paid',paid,'spectating',observed,'spectator fast-forward, 400P and unique cards preserved')
