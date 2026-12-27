// Verify the AI observation boundary and keep every strategy compatible with
// the live engine. Optional argv[2]: an old engine source for behavior parity.
'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync(__dirname+'/../src/engine.js','utf8')
const oldSource=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null
const fourTable=require('../src/core/four-table.js')
const legacy=[null,'yuna','kai','mira','seorin','ren'],styles=[...legacy,'leon','luna','sia','jet','arin']
function rng(seed){let a=seed>>>0;return ()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return a/4294967296}}
function make(n,seed,code=source){const math=Object.create(Math);math.random=rng(seed);return vm.runInNewContext(code+'\nengine('+n+')',{Math:math})}
const key=x=>x?.type?JSON.stringify(x):x&&typeof x==='object'?'card:'+x.id:String(x)
const snapshot=x=>JSON.stringify(x)
function hidden(a){
 return new Proxy(a,{get(t,k){assert.equal(k,'length','AI read a private card');return t.length},set(){throw Error('AI changed a private hand')}})
}
function blind(s){
 const v={...s,hand:s.hand.map((a,j)=>j===s.turn?a:hidden(a))}
 Object.defineProperty(v,'d',{get(){throw Error('AI read the draw pile')}})
 return v
}
function altered(s){
 // Relocate private cards between other hands and the deck without changing any public count.
 const pool=[...s.hand.filter((_,j)=>j!==s.turn).flat(),...s.d].reverse()
 return {...s,hand:s.hand.map((a,j)=>j===s.turn?a:pool.splice(0,a.length)),d:pool}
}
function decide(e,s,level,style,seed){
 if(s.phase==='play')return e.ai(s,level,rng(seed),style)
 if(s.phase==='pick')return e.aiPick(s,undefined,undefined,level,rng(seed),style)
 if(s.phase==='go')return e.aiGo(s,100,level,style)
 if(s.phase==='gukjin')return e.aiGukjin(s,level,style)
 return s.phase==='total'?'total-stop':null
}
function checkView(e,s){
 const v=e.aiView(blind(s))
 assert.equal(snapshot(v),snapshot(e.aiView(altered(s))))
 assert(!('hand' in v)&&!('d' in v)&&!('deck' in v)&&!('log' in v))
 assert.equal(snapshot(v.ownHand.map(c=>[c.id,c.m,c.k])),snapshot(s.hand[s.turn].map(c=>[c.id,c.m,c.k])))
 assert.equal(snapshot(v.remaining),snapshot(s.hand.map((_,i)=>e.remaining(s,i))))
 assert.notEqual(v.ownHand,s.hand[s.turn])
 assert.notEqual(v.rules,s.rules)
 const visible=new Set([...s.hand[s.turn],...s.field,...s.won.flat(),...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[])].map(c=>c.id))
 function examine(x){
  if(!x||typeof x!=='object')return
  assert(Object.isFrozen(x),'AI observation must be immutable')
  if(Object.hasOwn(x,'id'))assert(visible.has(x.id),'hidden card leaked into AI observation')
  Object.values(x).forEach(examine)
 }
 examine(v)
 if(v.ownHand.length){assert.notEqual(v.ownHand[0],s.hand[s.turn][0]);assert.throws(()=>{v.ownHand[0].id=-1},TypeError)}
}
let checks=0,rounds=0,steps=0
const phases={play:0,pick:0,go:0,gukjin:0},counts={2:0,3:0,4:0}
for(const n of [2,3,4]){
 const e=make(n===2?2:3,20261227+n),old=oldSource?make(n===2?2:3,20261227+n,oldSource):null
 const table=fourTable(e,rng(44)),contract=require('../src/core/match-view.js')(e)
 for(let r=0;r<80;r++){
  const rules=e.options({jokerCount:r%5,difficulty:r%3,totalMode:r%3})
  let s
  if(n===4){
   const pre=table.prepare(rules,r%4),id=pre.order[3],result=table.settle(pre,id,true)
   s=e.deal(rules,result.starter,0,result.prepared)
  }else s=e.deal(rules,r%n)
  for(let k=0;s.phase!=='end';k++){
   assert(k<220,'game stalled')
   const before=snapshot(s),deck=s.d.map(c=>c.id)
   const style=styles[(r+k)%styles.length],level=(r+k)%3,seed=r*1000+k
   const x=decide(e,s,level,style,seed)
   if(Object.hasOwn(phases,s.phase)){
    checkView(e,s)
    const pairs=k%13===0?[0,1,2].flatMap(l=>styles.map(id=>[l,id])):[[level,style]]
    for(const [lv,id] of pairs){
     const expected=key(decide(e,s,lv,id,seed))
     assert.equal(key(decide(e,blind(s),lv,id,seed)),expected)
     assert.equal(key(decide(e,altered(s),lv,id,seed)),expected)
     if(old&&legacy.includes(id))assert.equal(key(decide(old,s,lv,id,seed)),expected,'V33 behavior changed')
     checks++;phases[s.phase]++
    }
   }
   assert.equal(snapshot(s),before,'decision changed live game state')
   if(s.phase==='play'&&!x?.type)assert(s.hand[s.turn].includes(x),'returned card lost live identity')
   if(s.phase==='pick')assert(s.pending.a.includes(x),'returned pick lost live identity')
   const a=contract.resolve(s,contract.actor(s),contract.action(s,x));assert(a.ok)
   e.act(s,a.x)
   assert.equal(snapshot(s.d.map(c=>c.id)),snapshot(deck.slice(0,s.d.length)),'deck reordered')
   const all=[...s.field,...s.won.flat(),...s.hand.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.pending?[s.pending.c]:[])]
   assert.equal(all.length,48+rules.jokerCount);assert.equal(new Set(all.map(c=>c.id)).size,all.length)
   steps++
  }
  rounds++;counts[n]++
 }
}
for(const phase of Object.keys(phases))assert(phases[phase]>0,'missing '+phase+' coverage')
console.log('AI privacy:',JSON.stringify({rounds,counts,steps,checks,phases,oldParity:!!oldSource}))
