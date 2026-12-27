const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine()')
const model=require('../src/online/model.js')(e)
const {decisionNotice,createDecisionEffect,decisionBadge}=require('../src/effects/decision.js')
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
assert.equal(decisionNotice('go',0,0,['나','상대'],[1,0],7,{goBonus:true}).benefit,'승리 시 +1점')
assert.equal(decisionNotice('go',0,0,['나','상대'],[4,0],7,{goBonus:true}).benefit,'승리 시 +2점 · ×4')
assert.equal(decisionNotice('go',0,0,['나','상대','상대2'],[3,0,0],7,{goBonus:true,goKeepBonus:false}).benefit,'승리 시 ×2')
assert.equal(decisionNotice('go',0,0,['나','상대'],[3,0],7,{goBonus:false}).benefit,'')
function element(){return {hidden:true,children:[],append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args}}}
global.document={createElement:element}
;(async()=>{
 const el=element(),effect=createDecisionEffect(el,5)
 const go=effect.show(decisionNotice('go',1,0,['나','유나'],[0,3],0))
 assert(!el.hidden);assert.equal(el.children[0].children[1].textContent,'3 GO!');assert(el.children[0].className.includes('go-tier-3'))
 await go;assert(el.hidden)
 const classes=new Set(),badge={classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}}
 for(const count of [1,2,3,4,5,6]){
  const pending=effect.show(decisionNotice('go',0,0,['나','유나'],[count,0],0),{badge})
  assert(el.children[0].className.includes('go-tier-'+Math.min(5,count)));assert.equal(el.children[0].children[1].textContent,count+' GO!');assert(classes.has('go-count-impact'))
  effect.cancel();await pending;assert(!classes.has('go-count-impact'))
 }
 const sides=[];assert.equal(decisionBadge(0,2,3,id=>{sides.push(id);return {querySelector:()=>badge}}),badge);assert.deepEqual(sides,['ai'])
 const stop=effect.show(decisionNotice('stop',1,0,['나','유나'],[0,3],0))
 assert.equal(el.children[0].children[1].textContent,'STOP!')
 effect.cancel();await stop;assert(el.hidden);assert.equal(el.children.length,0)
 const html=fs.readFileSync(__dirname+'/../src/components/board.js','utf8')
 assert(html.includes('decision-effect'));assert(html.includes('go-badge'))
 console.log('GO/STOP declaration, actor perspective, repeated GO count, cancellation, shared overlay checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
