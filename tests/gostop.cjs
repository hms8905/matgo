const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const contract=require('../src/core/match-view.js')(e),makeLedger=require('../src/core/gostop-ledger.js')
const totalCards=s=>[...s.hand.flat(),...s.field,...s.d,...s.won.flat(),...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.pending?[s.pending.c]:[])]
const c=id=>e.cards[id]
assert.equal(e.defaults.target,3);assert.equal(e.defaults.totalPoints,5);assert.equal(e.defaults.threePpukPoints,3)
let goCount=0,bomb=0,ppuk=0,stop=0
for(let n=0;n<1800;n++){
 const s=e.deal({...e.defaults,jokerCount:n%5,difficulty:n%3,firstPpuk:n%2===0,totalMode:n%3},n%3)
 assert.deepEqual(Array.from(s.hand,h=>h.length),[7,7,7]);assert.equal(s.field.length,6)
 const ledger=makeLedger({getItem(){return null},setItem(){}});let steps=0
 for(;s.phase!=='end';steps++){
  assert(steps<200,'stalled: '+JSON.stringify(s));const i=contract.actor(s),v=contract.board(s,i)
  assert(i>=0&&i<3);assert.equal(v.hand,s.hand[i]);assert(!('d' in v));assert.equal(v.won.length,3)
  const x=s.phase==='total'?(n%2?'total-stop':'total-continue'):s.phase==='gukjin'?e.aiGukjin(s):s.phase==='play'?e.ai(s):s.phase==='pick'?s.pending.a[0]:s.phase==='go'?(s.go[i]||n%2?'stop':'go'):null
  if(x==='go')goCount++;if(x==='stop')stop++;if(x?.type==='bomb')bomb++
  const r=contract.resolve(s,i,contract.action(s,x));assert(r.ok,JSON.stringify({phase:s.phase,action:x,turn:s.turn}))
  assert(!contract.resolve(s,(i+1)%3,contract.action(s,x)).ok)
  e.act(s,r.x);ledger.sync(s)
  if(s.events.some(x=>x.startsWith('뻑 ·')))ppuk++
  const all=totalCards(s);assert.equal(all.length,48+s.rules.jokerCount,JSON.stringify(s));assert.equal(new Set(all.map(c=>c.id)).size,all.length)
  assert(s.won.every(a=>Number.isFinite(e.score(a,s.rules).total)))
  assert.equal(ledger.data.balance.reduce((a,b)=>a+b),300)
 }
 const row=ledger.record(s);assert(row);assert.equal(ledger.record(s),undefined);assert.equal(ledger.data.balance.reduce((a,b)=>a+b),300)
 assert(ledger.data.balance.every(x=>x>=0))
}
assert(goCount&&stop&&bomb&&ppuk)
// Individual loser factors, 5-pip boundary, and one GO loser paying the other's share.
const win=[c(0),c(8),c(28),c(2),c(3),c(6),c(7),c(10),c(11),c(14),c(15),c(18),c(19)]
const s={rules:{...e.defaults,godori:false,red:false,blue:false,grass:false},won:[win,[c(22),c(23),c(26),c(27),c(30)],[c(44),c(34),c(35),c(38),c(39),c(42),c(43)]],go:[0,0,0],shakes:[[],[],[]],carry:0,totalMultiplier:[0,0,0]}
let a=e.settlement(s,0);assert.equal(a.base,4);assert.equal(a.points,4);assert.equal(a.charges[0].points,16);assert.equal(a.charges[1].points,4);assert.equal(a.total,20)
s.go[1]=1;a=e.settlement(s,0);assert.equal(a.dokbak,1);assert(a.payments.every(p=>p.payer===1))
s.go[2]=1;a=e.settlement(s,0);assert.equal(a.dokbak,null);assert.deepEqual(Array.from(a.payments,p=>p.payer),[1,2])
s.go=[3,0,0];a=e.settlement(s,0);assert.equal(a.points,8);s.rules.goKeepBonus=true;assert.equal(e.settlement(s,0).points,12)
const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},ledger=makeLedger(storage)
s.go=[0,1,0];s.phase='end';s.winner=0;s.starter=0;s.settlement=e.settlement(s,0);ledger.record(s)
assert.equal(ledger.data.balance[1],80);assert.equal(ledger.data.balance[2],100);assert.equal(ledger.data.balance[0],120)
const big={phase:'end',winner:2,starter:0,rules:e.defaults,settlement:{base:50,points:50,multipliers:[],payments:[{payer:0,seat:0,points:300},{payer:1,seat:1,points:300}]}}
ledger.record(big);assert(ledger.over());assert(ledger.data.balance.every(n=>n>=0));assert.equal(ledger.data.balance.reduce((a,b)=>a+b),300)
ledger.restart();assert.deepEqual(ledger.data.balance,[100,100,100])
console.log('1800 three-player rounds, separate loser factors, dokbak, GO bonus, card and 300P conservation:',{goCount,bomb,ppuk,stop})
// Each opponent individually loses a pip on bomb and two on own ppuk.
// Use unique immutable IDs in a controlled board (the rest of the deck is irrelevant here).
function fixture(field,hand,won,owner={}){
 return {rules:e.options(),field:field.map(c),hand:[hand.map(c),[c(17)],[c(21)]],d:[c(40),c(24)],won:[[],...won.map(a=>a.map(c))],go:[0,0,0],last:[2,2,2],turn:0,phase:'play',pending:null,played:null,ppukOwners:owner,ppukBonuses:{},shakes:[[],[],[]],bombs:[[],[],[]],credits:[0,0,0],turns:[0,0,0],ppuks:[0,0,0],streak:[0,0,0],bonuses:[],totalMultiplier:[0,0,0],log:[],events:[]}
}
let f=fixture([3],[0,1,2,4],[[6,7],[10,11]])
e.act(f,{type:'bomb',month:1});assert.equal(f.won[0].length,6);assert.equal(f.won[1].length,1);assert.equal(f.won[2].length,1);assert.equal(f.credits[0],2)
f=fixture([0,1,2],[3,4],[[6,7],[10,11]],{1:0});e.act(f,f.hand[0][0]);assert.equal(f.won[0].length,8);assert.equal(f.won[1].length,0);assert.equal(f.won[2].length,0)
f=fixture([0],[1,4],[[6,7],[10,11]]);f.d=[c(40),c(2)];e.act(f,f.hand[0][0]);e.act(f,null);assert.equal(f.field.length,3);assert.equal(f.bonuses[0].points,3)
const l=makeLedger({getItem(){return null},setItem(){}});l.sync(f);assert.deepEqual(l.data.balance,[106,97,97]);l.sync(f);assert.deepEqual(l.data.balance,[106,97,97])
s.rules.piBakLimit=4;s.go=[0,0,0];assert.equal(e.settlement(s,0).charges[0].points,8)
console.log('Bomb and self-ppuk steal from both opponents, first-ppuk payment and regional pi-bak option passed')
