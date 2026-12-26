const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {seatOrders,normalizeSeatOrder,moveSeat,ringNext,rotateRing}=require('../src/core/seat-order.js')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const contract=require('../src/core/match-view.js')(e),makeLedger=require('../src/core/gostop-ledger.js'),fourTable=require('../src/core/four-table.js')

// Choices: every AI permutation, always starting with me.
assert.deepEqual(seatOrders(3),[[0,1,2],[0,2,1]])
const four=seatOrders(4);assert.equal(four.length,6);assert(four.every(r=>r[0]===0&&new Set(r).size===4))
assert.equal(new Set(four.map(String)).size,6)

// Stored values are validated; anything malformed falls back to the default order.
assert.deepEqual(normalizeSeatOrder(['2','1'],3),[0,2,1])
assert.deepEqual(normalizeSeatOrder([0,3,1,2],4),[0,3,1,2])
for(const bad of [null,'x',[1,1],[0,1],[0,1,5],[2,1,0],[0,1,2,3]])assert.deepEqual(normalizeSeatOrder(bad,3),[0,1,2],JSON.stringify(bad))
assert.equal(ringNext([0,2,1],0),2);assert.equal(ringNext([0,2,1],2),1);assert.equal(ringNext([0,2,1],1),0)
assert.equal(ringNext([0,1],1),0);assert.equal(ringNext([0,1],0),1)
assert.deepEqual(rotateRing([0,3,1,2],1),[1,2,0,3])

// 4-player: the deal/participation order follows the ring from the dealer, and the
// active seats keep that clockwise order with me first.
const t4=fourTable(e)
for(const ring of four)for(const starter of [0,1,2,3]){
 const pre=t4.prepare(e.defaults,starter,ring);assert.deepEqual(pre.order,rotateRing(ring,starter))
 for(const sitter of pre.order.slice(1)){
  // When I sit out (spectating) the seats keep the dealer-first order instead.
  const round=t4.settle(pre,sitter,false),expect=sitter===0?pre.order.filter(i=>i!==0):ring.filter(i=>i!==sitter)
  assert.deepEqual(round.seats,expect);assert.equal(round.seats[round.starter],starter)
 }
}
assert.deepEqual(t4.prepare(e.defaults,2).order,[2,3,0,1],'default ring unchanged')

// 3-player with a swapped ring: seat 1 is 카이 (identity 2). Points and names follow
// identities, and turn order runs 나 → 카이 → 유나.
for(let n=0;n<600;n++){
 const ring=n%2?[0,2,1]:[0,1,2],starterId=n%3,s=e.deal({...e.defaults,difficulty:n%3,jokerCount:n%3},ring.indexOf(starterId))
 s.seats=ring.slice()
 const ledger=makeLedger({getItem(){return null},setItem(){}}),turns=[]
 for(let steps=0;s.phase!=='end';steps++){
  assert(steps<200,'stalled');const i=contract.actor(s)
  if(s.phase==='play'&&turns.at(-1)!==i)turns.push(i)
  const x=s.phase==='total'?'total-stop':s.phase==='gukjin'?e.aiGukjin(s):s.phase==='play'?e.ai(s):s.phase==='pick'?s.pending.a[0]:s.phase==='go'?'stop':null
  const r=contract.resolve(s,i,contract.action(s,x));assert(r.ok);e.act(s,r.x);ledger.sync(s)
 }
 for(let k=1;k<Math.min(turns.length,6);k++)assert.equal(turns[k],(turns[k-1]+1)%3,'seat turn order')
 if(turns.length)assert.equal(ring[turns[0]],starterId,'starter identity')
 const before=ledger.data.balance.slice(),row=ledger.record(s)
 assert.equal(ledger.data.balance.reduce((a,b)=>a+b),300)
 if(s.winner!=null){
  const id=ring[s.winner];assert.equal(row.winner,id)
  if(ledger.data.balance[id]>before[id])assert(row.line.startsWith(['나','유나','카이'][id]),row.line)
  assert.equal(ledger.data.leader,id)
 }
 assert.equal(ledger.data.starter,starterId)
}

// The single-player page wires the helper, the setting and the seat-aware ledger view.
const html=fs.readFileSync(__dirname+'/../index.html','utf8'),game=fs.readFileSync(__dirname+'/../src/game.js','utf8')
assert(html.indexOf('src/core/seat-order.js')>0&&html.indexOf('src/core/seat-order.js')<html.indexOf('src/game.js'))
assert(game.includes("allNames=three?['나',...characterOrder.map(id=>characterCatalog[id].short)]:title"),'3/4-player identities are 나·유나·카이·미라, separate from the seat titles')
assert(/three\?seats\.map\(i=>ledger\.data\.balance\[i\]\)/.test(game),'balances must be mapped by seat')
assert(game.includes('table4.prepare(rules,starter,ring)')&&game.includes("$('seat-order-list')")&&game.includes('moveSeat(draftRing'))
assert(game.includes("legacy:{key:'moonlit-gostop-ledger-v18',size:3}"),'3-player ledger migrates the old 3-identity record')

// 3-player single: two of the three AIs sit in; the ring picks them from identities 0..3.
assert.deepEqual(normalizeSeatOrder([0,3,1],3,[0,1,2,3]),[0,3,1])
assert.deepEqual(normalizeSeatOrder([0,3,3],3,[0,1,2,3]),[0,1,2])
assert.deepEqual(normalizeSeatOrder([2,1],3,[0,1,2,3]),[0,2,1],'v22 stored order stays valid')
assert.deepEqual(moveSeat([0,1,2,3],3,-1),[0,1,3,2]);assert.deepEqual(moveSeat([0,1,2],1,-1),[0,1,2],'me stays first')
assert.deepEqual(moveSeat([0,1,2],2,1),[0,1,2],'last stays last')

// Ledger: 4 identities, only the seated three pay or collect; the old record carries over.
{
 const mem={'moonlit-gostop-ledger-v18':JSON.stringify({balance:[80,150,70],count:[2,3,1],rows:[],carry:0,leader:1,starter:2})}
 const st={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v}},names=['나','유나','카이','미라']
 const l=makeLedger(st,names,{key:'moonlit-gostop-ledger-v24',legacy:{key:'moonlit-gostop-ledger-v18',size:3}})
 assert.deepEqual(l.data.balance,[80,150,70,100]);assert.deepEqual(l.data.count,[2,3,1])
 for(let n=0;n<200;n++){
  const ring=[[0,3,1],[0,2,3],[0,1,2]][n%3],s=e.deal({...e.defaults,difficulty:n%3},n%3);s.seats=ring.slice()
  const out=[0,1,2,3].find(i=>!ring.includes(i)),before=l.data.balance[out]
  for(let k=0;s.phase!=='end';k++){assert(k<200);const i=contract.actor(s),x=s.phase==='total'?'total-stop':s.phase==='gukjin'?e.aiGukjin(s):s.phase==='play'?e.ai(s):s.phase==='pick'?s.pending.a[0]:s.phase==='go'?'stop':null;const r=contract.resolve(s,i,contract.action(s,x));e.act(s,r.x);l.sync(s)}
  l.record(s);assert.equal(l.data.balance.reduce((a,b)=>a+b),400);assert.equal(l.data.balance[out],before,'sitting-out AI keeps its balance')
  if(l.over())l.restart()
 }
}

// Per-AI difficulty: the spectator fast-forward asks for each acting seat's level, and the
// single-player AI calls pass that level to every engine decision.
{
 const asked=new Set(),s=e.deal(e.defaults,0)
 t4.fastForward(s,a=>{const r=contract.resolve(s,contract.actor(s),contract.action(s,a));if(r.ok)e.act(s,r.x)},()=>[100,100,100],k=>{asked.add(k);return [0,2,1][k]})
 assert(s.phase==='end'&&asked.size>=2,'fast-forward used per-seat levels')
 for(const call of ['e.aiPick(s,undefined,undefined,lv,Math.random,style)','aiGukjin(s,lv,style)','ai(s,lv,Math.random,style)','ledger.data.mine,lv,style)','levelOfId(allIds[id])','balances,levelOfSeat,strategyOfSeat)'])assert(game.includes(call),'missing per-AI level: '+call)
}
console.log('Seat order: 3/4-player choices, validation, ring rotation, 4-player deal/participation order, 600 swapped 3-player rounds with identity-safe points, 3-of-4 seating with ledger migration and per-AI levels passed')
