const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine()')
const model=require('../src/online/model.js')(e)
const {decisionNotice,createDecisionEffect}=require('../src/effects/decision.js')
for(const actor of [0,1])for(const type of ['go','stop']){
 const m=model.create(e.defaults,0);m.s.phase='go';m.s.turn=actor;m.s.go[actor]=1;m.settled=false
 assert(model.apply(m,actor,{type},0))
 for(const seat of [0,1]){
  const v=model.snapshot(m,seat),f=v.motion.frames[0]
  assert.equal(f.kind,type);assert.equal(f.seat,actor)
  const n=decisionNotice(f.kind,f.seat,seat,['방장','참가자'],f.board.go,0)
  assert.equal(n.who,seat===actor?'나':['방장','참가자'][actor])
  assert.equal(n.count,type==='go'?2:0)
  assert.equal(n.type,type)
 }
}
assert.equal(decisionNotice('draw',1,0,['나','유나'],[0,0],0),null)
function element(){return {hidden:true,children:[],append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args}}}
global.document={createElement:element}
;(async()=>{
 const el=element(),effect=createDecisionEffect(el,5)
 const go=effect.show(decisionNotice('go',1,0,['나','유나'],[0,3],0))
 assert(!el.hidden);assert.equal(el.children[0].children[1].textContent,'3 GO!')
 await go;assert(el.hidden)
 const stop=effect.show(decisionNotice('stop',1,0,['나','유나'],[0,3],0))
 assert.equal(el.children[0].children[1].textContent,'STOP!')
 effect.cancel();await stop;assert(el.hidden);assert.equal(el.children.length,0)
 const html=fs.readFileSync(__dirname+'/../src/components/board.js','utf8')
 assert(html.includes('decision-effect'));assert(html.includes('go-badge'))
 console.log('GO/STOP declaration, actor perspective, repeated GO count, cancellation, shared overlay checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
