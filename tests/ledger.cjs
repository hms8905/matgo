const assert=require('node:assert/strict'),fs=require('node:fs')
const make=Function(fs.readFileSync(__dirname+'/../src/ledger.js','utf8')+';return createLedger')()
let storage={getItem(){return this.val},setItem(k,v){this.val=v}}
let l=make(storage)
function end(winner,points,factors=[],base=points){
 const s={phase:'end',winner,settlement:winner===null?undefined:{base,points,multipliers:factors}}
 const row=l.record(s);assert.equal(l.record(s),undefined);return row
}
assert.equal(l.data.mine,100)
assert.equal(l.record({phase:'play'}),undefined)
assert.equal(end(0,7).after,107)
assert.equal(end(1,36,['3고','광박'],7).after,71)
assert.equal(end(null).after,71)
l=make(storage);assert.equal(l.data.mine,71)
assert.equal(end(1,120).delta,-71);assert(l.over())
l.restart();assert.equal(l.data.mine,100)
assert.equal(end(0,200).after,200)
l.restart()
for(let i=0;i<40;i++)end(null)
assert.equal(l.data.rows.length,30);assert.equal(l.data.rows[0].n,45)
l.reset();assert.equal(make(storage).data.mine,100);assert.equal(l.data.rows.length,0)
assert.equal(make(null).saved,false)
console.log('Ledger tests passed')
l.reset()
let round={phase:'play',bonuses:[{i:0,label:'첫뻑',points:7}],starter:1,rules:{nagari:true,nagariChain:true},carry:0}
l.sync(round);l.sync(round);assert.equal(l.data.mine,107);assert.equal(l.data.rows[0].kind,'bonus');
round.phase='end';round.winner=null;l.record(round);assert.equal(l.data.carry,1);assert.equal(l.data.leader,1)
l.record({phase:'end',winner:null,starter:1,rules:round.rules,carry:1});assert.equal(l.data.carry,2)
l.record({phase:'end',winner:0,starter:1,rules:round.rules,settlement:{base:7,points:28,multipliers:['나가리','나가리']}});assert.equal(l.data.mine,135);assert.equal(l.data.carry,0);assert.equal(l.data.leader,0)
assert.equal(make(storage).data.leader,0)
console.log('V10 immediate payouts and persisted nagari checks passed')
