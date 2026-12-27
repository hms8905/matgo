// The same rules and private information boundaries apply to every rival.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {characterOrder:ids,characterCatalog}=require('../src/character.js')
let seed=33226
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const math=Object.create(Math);math.random=random
const source=fs.readFileSync(__dirname+'/../src/engine.js','utf8')
const make=n=>vm.runInNewContext(source+'\nengine('+n+')',{Math:math})
const key=x=>x?.type?JSON.stringify(x):String(x?.id)
assert.deepEqual(ids,['yuna','kai','mira','seorin','ren','leon','luna','sia','jet','arin'])
const e=make(2)
for(const id of ids){assert(e.strategyFor(id));assert.equal(characterCatalog[id].strategy,id)}
assert.equal(e.strategyFor('unknown'),null)
let differences=0
for(let n=0;n<100;n++){
 const s=e.deal({...e.defaults,jokerCount:n%5},n%2)
 if(s.phase!=='play')continue
 const answers=ids.map(id=>key(e.ai(s,1,()=>.99,id)))
 if(new Set(answers).size>1)differences++
 const rival=1-s.turn,hidden=[...s.hand[rival],...s.d].reverse(),altered={...s,hand:s.hand.slice(),d:hidden.slice(s.hand[rival].length)}
 altered.hand[rival]=hidden.slice(0,s.hand[rival].length)
 for(const id of ids)assert.equal(key(e.ai(s,2,()=>.9,id)),key(e.ai(altered,2,()=>.9,id)),id+' uses only public information')
}
assert(differences>=10,'rivals need recognizably distinct card choices')
const c=i=>e.cards[i]
const go={rules:e.options(),hand:[[c(0),c(4),c(8),c(12),c(16)],[c(24),c(28)]],field:[c(1),c(5),c(9)],won:[[c(20),c(28),c(32),c(36),c(40),c(44),c(2),c(3),c(6),c(7),c(10),c(11),c(14),c(15),c(18),c(19),c(22),c(23),c(26),c(27)],[]],turn:0,go:[0,0],credits:[0,0],shakes:[[],[]],phase:'go'}
assert.equal(e.aiGo(go,100,1,'mira'),'go')
assert.equal(e.aiGo(go,100,1,'seorin'),'stop')
assert.equal(e.aiGo(go,0,2,'mira'),'stop')
let rounds=0
for(const n of [2,3]){
 const e=make(n),contract=require('../src/core/match-view.js')(e)
 for(let round=0;round<120;round++){
  const s=e.deal({...e.defaults,jokerCount:round%5,shake:round%3!==0,bomb:round%4!==0},round%n)
  for(let steps=0;s.phase!=='end';steps++){
   assert(steps<400,'stalled')
   const i=contract.actor(s),level=(round+i)%3,style=ids[(round+i)%ids.length]
   const x=s.phase==='total'?'total-stop':s.phase==='draw'?null:s.phase==='play'?e.ai(s,level,random,style):s.phase==='pick'?e.aiPick(s,undefined,undefined,level,random,style):s.phase==='gukjin'?e.aiGukjin(s,level,style):e.aiGo(s,100,level,style)
   const r=contract.resolve(s,i,contract.action(s,x));assert(r.ok,style+' illegal '+JSON.stringify(x));e.act(s,r.x)
   const all=[...s.field,...s.won.flat(),...s.hand.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.pending?[s.pending.c]:[])]
   assert.equal(all.length,48+s.rules.jokerCount);assert.equal(new Set(all.map(c=>c.id)).size,all.length)
  }
  rounds++
 }
}
const e3=make(3),table=require('../src/core/four-table.js')(e3,random)
const ring=[0,5,4,2]
for(let i=0;i<30;i++){
 const pre=table.prepare(e3.defaults,ring[i%4],ring),all=[...pre.field,...pre.initial,...pre.hands.flat(),...pre.d]
 assert.equal(all.length,48);assert.equal(new Set(all.map(c=>c.id)).size,48)
 const r=table.settle(pre,pre.order[3],true);assert(r.seats.every(x=>ring.includes(x)));assert.equal(r.seats[r.starter],pre.starter)
 const s=e3.deal(e3.defaults,r.starter,0,r.prepared),contract=require('../src/core/match-view.js')(e3)
 table.fastForward(s,x=>{const a=contract.resolve(s,contract.actor(s),contract.action(s,x));assert(a.ok);e3.act(s,a.x)},()=>[100,100,100],()=>1,k=>ids[r.seats[k]-1])
 assert.equal(s.phase,'end')
}
const ledger=require('../src/core/gostop-ledger.js'),old={balance:[90,120,80,110],count:[2,3,4],rows:[{n:1,line:'old'}],carry:1,leader:2,starter:1}
for(const key of ['moonlit-four-ledger-v19','moonlit-gostop-ledger-v24']){
 const store=new Map([[key,JSON.stringify(old)]]),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},names=['나',...ids.map(id=>characterCatalog[id].short)]
 const l=ledger(storage,names,{key});assert.deepEqual(l.data.balance,[90,120,80,110,...Array(7).fill(100)]);assert.deepEqual(l.data.rows,old.rows);assert.deepEqual(l.data.count,old.count)
 assert.deepEqual(JSON.parse(store.get(key)).balance,l.data.balance)
}
const spy={...e3},calls=[]
for(const [name,pos] of [['ai',3],['aiPick',5],['aiGo',3],['aiGukjin',2]])spy[name]=(...a)=>{calls.push(a[pos]);return e3[name](...a)}
const model=require('../src/online/model.js')(spy),players=[{name:'Host'},{name:'서린',ai:true,level:1,strategy:'seorin'},{name:'렌',ai:true,level:2,strategy:'ren'}]
for(let j=0;j<12;j++){
 const m=model.create({...e3.defaults,leadMode:0},0,players)
 for(let step=0;m.s.phase!=='end';step++){
  assert(step<400);const i=model.actor(m.s);calls.length=0
  if(i){assert(model.aiStep(m,m.aiAt));for(const id of calls)assert.equal(id,players[i].strategy)}
  else{const s=m.s,x=s.phase==='total'?{type:'total-stop'}:s.phase==='pick'?{type:'pick',id:s.pending.a[0].id}:s.phase==='gukjin'?{type:e3.aiGukjin(s)}:s.phase==='go'?{type:'stop'}:e3.ai(s);assert(model.apply(m,0,x.type?x:{type:'card',id:x.id},m.aiAt))}
 }
 assert.equal(model.snapshot(m,0).players[1].strategy,'seorin');assert.equal(model.snapshot(m,0).players[2].strategy,'ren')
}
console.log('Ten strategies:',differences,'distinct-choice fixtures,',rounds,'legal games, 30 expanded 4-seat rounds, ledger migration, 12 online games, private info protection passed')
