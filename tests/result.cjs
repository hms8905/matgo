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
