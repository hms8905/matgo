const assert=require('node:assert/strict'),fs=require('node:fs')
const {roundResult,resultCard,renderRoundResult}=require('../src/components/result.js')
for(const n of [2,3,4])for(let me=0;me<n;me++)for(let winner=0;winner<n;winner++){
 const names=Array.from({length:n},(_,i)=>'P'+i),r=roundResult({winner,me,names,delta:winner===me?8:-4,round:2})
 assert.equal(r.type,winner===me?'win':'loss')
 assert.equal(r.title,winner===me?'승리!':'패배')
 assert.equal(r.subtitle,(winner===me?'나':names[winner])+' 승리')
 assert.equal(roundResult({winner,me,names,spectator:true}).type,'watch')
}
assert.equal(roundResult({winner:null}).type,'draw')
assert.equal(roundResult({winner:null,spectator:true}).type,'watch')
assert.equal(roundResult({winner:null,saleEnded:true}).type,'ended')
function element(){return {dataset:{},hidden:true,children:[],append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args}}}
global.document={createElement:element}
const el=element(),n=roundResult({winner:1,me:0,names:['나','상대'],delta:-12,round:5})
renderRoundResult(el,n)
assert(!el.hidden);assert.equal(el.children[0].children[1].textContent,'패배');assert.equal(el.children[0].children.at(-1).textContent,'정산 -12P')
const old=el.children[0];renderRoundResult(el,{...n});assert.equal(el.children[0],old)
renderRoundResult(el,null);assert(el.hidden);assert.equal(el.children.length,0)
assert(resultCard(n,true).className.includes('report-result'))
for(const path of ['index.html','online.html']){const html=fs.readFileSync(__dirname+'/../'+path,'utf8');assert(html.indexOf('src/components/result.js')<html.indexOf('src/components/report.js'))}
console.log('Shared result UI: all human seats, spectator, draw, sale termination, settlement delta, repeated renders and page wiring passed')
// Single-controller end gate: the restart/report cannot run during the result timer.
{
 const vm=require('node:vm'),source=fs.readFileSync(__dirname+'/../src/game.js','utf8')
 const timerCode=source.slice(source.indexOf(' function finishRound('),source.indexOf(' const board=createBoardUI'))
 const state={s:{phase:'end'},settlementReady:false,outcomeTimer:null,renderCount:0,reportRows:[],timers:new Map(),nextId:0}
 state.setTimeout=(fn,ms)=>{assert.equal(ms,1500);state.timers.set(++state.nextId,fn);return state.nextId}
 state.clearTimeout=id=>state.timers.delete(id);state.render=()=>state.renderCount++;state.report=row=>state.reportRows.push(row)
 vm.runInNewContext(timerCode+'\nfinishRound({n:1})',state)
 assert.equal(state.settlementReady,false);assert.equal(state.reportRows.length,0)
 state.timers.get(state.outcomeTimer)()
 assert.equal(state.settlementReady,true);assert.equal(state.reportRows[0].n,1)
 assert.equal(state.renderCount,1)
 assert(source.includes('if(starting||dealing||showingOutcome())return'))
 assert(source.includes("if(settlementReady&&!$('box').open)"))
 console.log('Single result timer gates settlement and restart, next-round control appears only at settlement')
}
