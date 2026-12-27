const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {createTournament,tournamentLedger,tournamentWinner,simulateTournamentMatch,TOURNAMENT_KEY,TOURNAMENT_HUMAN}=require('../src/core/tournament.js')
const {characterCatalog}=require('../src/character.js'),{createAchievements}=require('../src/core/achievements.js')
const source=fs.readFileSync(__dirname+'/../src/engine.js','utf8')
let seed=20261227
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const math=Object.create(Math);math.random=random
const e=vm.runInNewContext(source+'\nengine()',{Math:math})
const memory=new Map(),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}
const make=()=>createTournament(storage,e,characterCatalog,{random})
const verify=t=>{
 const s=t.state
 assert.equal(s.rounds.flat().length,7)
 const entrants=s.rounds[0].flatMap(m=>m.players)
 assert.equal(new Set(entrants).size,8);assert(entrants.includes(TOURNAMENT_HUMAN))
 for(let k=0;k<3;k++)for(const m of s.rounds[k]){
  assert.equal(m.balance[0]+m.balance[1],200)
  if(k>0)assert.deepEqual(m.players,[s.rounds[k-1][2*m.index].winner,s.rounds[k-1][2*m.index+1].winner])
  if(m.winner){assert(m.players.includes(m.winner));const i=m.players.indexOf(m.winner);assert(m.score[i]===2||m.balance[i]===200)}
  assert(m.score.every(n=>n<=2))
 }
}
const finish=(ledger,winner,points=7)=>{
 const s=e.deal({target:7},0);s.phase='end';s.winner=winner;s.settlement=winner==null?null:{base:points,points,multipliers:[]}
 assert(ledger.record(s));assert(!ledger.record(s));return s
}
let t=make()
assert(t.create(1,{...e.defaults,leadMode:3,jokerCount:2}));verify(t)
assert.equal(t.state.rules.difficulty,1);assert.equal(t.state.rules.jokerCount,2)
assert.equal(t.state.rounds[0].filter(m=>m.winner).length,3)
let first=t.active;assert(first&&first.stage===0)
let ledger=tournamentLedger(e,'opponent',first.ledger)
finish(ledger,0);assert(t.record(first.id,ledger.data));assert(!t.record(first.id,ledger.data),'duplicate settlement')
verify(t)
let reloaded=make();assert.equal(reloaded.active.id,first.id);assert.deepEqual(reloaded.active.ledger.count,[1,0,0]);assert.equal(reloaded.active.ledger.mine,107)
// A bonus before the round ends stays in the temporary match ledger only.
ledger=tournamentLedger(e,'opponent',reloaded.active.ledger)
const partial={phase:'play',rules:e.defaults,bonuses:[{i:1,label:'첫뻑',points:7}],winner:null,carry:0}
ledger.sync(partial);assert.equal(ledger.data.mine,100);assert.equal(make().active.ledger.mine,107)
t=reloaded;ledger=tournamentLedger(e,'opponent',t.active.ledger)
finish(ledger,null);assert(t.record(first.id,ledger.data));assert.equal(t.active.ledger.count[2],1)
finish(ledger,0);assert(t.record(first.id,ledger.data));assert.equal(t.active.stage,1);assert.equal(t.active.ledger,null)
verify(t)
let second=t.active;ledger=tournamentLedger(e,'next',second.ledger);finish(ledger,0,200);assert(t.record(second.id,ledger.data));assert.equal(t.match(second.id).reason,'points');assert.equal(t.active.stage,2)
let third=t.active;ledger=tournamentLedger(e,'final',third.ledger);finish(ledger,0);assert(t.record(third.id,ledger.data));finish(ledger,0);assert(t.record(third.id,ledger.data));assert.equal(t.champion,TOURNAMENT_HUMAN);assert(!t.active);verify(t)
assert.equal(make().champion,TOURNAMENT_HUMAN)
assert.deepEqual([...memory.keys()],[TOURNAMENT_KEY],'normal opponent point ledgers untouched')
const a=createAchievements(storage,()=>7)
assert(!a.equip('table','champion'));assert(a.recordTournament(2,'tournament:'+t.state.id+':champion').some(x=>x.id==='tournamentHard'))
assert(a.equip('table','champion'));assert.equal(a.snapshot().stats.played,0);assert.equal(a.snapshot().stats.tournamentWins,1)
assert.deepEqual(a.recordTournament(2,'tournament:'+t.state.id+':champion'),[])
assert.equal(createAchievements(storage).snapshot().appearance.table,'champion')
// Early elimination still resolves the remaining real AI bracket.
for(let n=0;n<6;n++){
 t=make();assert(t.create(n%3,{...e.defaults,leadMode:n%5,jokerCount:n%3}));verify(t)
 const m=t.active;ledger=tournamentLedger(e,'opponent',m.ledger)
 finish(ledger,1,200);assert(t.record(m.id,ledger.data));assert(t.champion&&t.champion!==TOURNAMENT_HUMAN);assert.equal(t.state.rounds.flat().filter(x=>x.winner).length,7);verify(t)
 assert.equal(make().champion,t.champion)
}
for(const [p,q] of [['yuna','arin'],['sia','leon'],['kai','jet']]){
 const result=simulateTournamentMatch(e,[p,q],e.options({...e.defaults,difficulty:2,leadMode:4}),characterCatalog,random)
 assert([p,q].includes(result.winner));assert.equal(result.balance[0]+result.balance[1],200)
}
const blocked=createTournament({getItem(){throw Error()},setItem(){throw Error()}},e,characterCatalog,{random})
assert(blocked.create(0,e.defaults));assert.equal(blocked.saved,false);assert(blocked.active)
console.log('8-seat tournament, real AI matches, level/rule snapshot, two-win and point knockout, draw replay, resume, isolated ledger, full elimination and champion reward passed')
