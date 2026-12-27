const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const e=vm.runInNewContext(read('src/engine.js')+'\nengine(3)')
const makeTable=require('../src/core/four-table'),makeLedger=require('../src/core/gostop-ledger')
const {brightSaleNotice,createSpecialEffect}=require('../src/effects/special')
const names=['나','유나','카이','미라'],random=(()=>{let seed=20261227;return()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})()
const table=makeTable(e,random),storage=()=>({getItem(){return null},setItem(){}})
const noticeFor=(r,receipt,seat=0)=>brightSaleNotice({forced:r.forced,sold:r.sellCards.length,price:r.price,sitter:r.sitter,receipt,saleCards:r.sellCards},seat,names)
;(async()=>{
 let cases=0
 for(const ring of [[0,1,2,3],[0,8,2,5]]){
  for(const starter of ring)for(const previous of [null,...ring])for(const first of [false,true])for(const second of [false,true]){
   const pre=table.prepare(e.defaults,starter,ring),calls=[],expectedCalls=[],events=[]
   let sitter=pre.order[3],forced=true
   const decisions={[pre.order[1]]:first,[pre.order[2]]:second}
   // Reconstruct the exact V44 decision loop, including no extra AI rolls.
   for(const id of pre.order.slice(1,3)){
    if(previous===id)continue
    expectedCalls.push(id)
    if(!decisions[id]){sitter=id;forced=false;break}
   }
   const actual=await table.participate(pre,previous,id=>{calls.push(id);return decisions[id]},event=>events.push(event))
   assert.deepEqual(calls,expectedCalls);assert.equal(actual.sitter,sitter);assert.equal(actual.forced,forced)
   assert.equal(actual.choices[starter],'dealer')
   assert.equal(actual.choices[sitter],forced?'sale':'sit')
   assert.equal(Object.keys(actual.choices).length,4)
   assert(!JSON.stringify(events).includes('"hands"'))
   assert.equal(events.at(-1).phase,'final')
   for(const id of calls){assert(events.some(x=>x.id===id&&x.phase==='asking'));assert(events.some(x=>x.id===id&&x.phase==='decision'))}
   if(pre.order.slice(1,3).includes(previous)&&events.some(x=>x.id===previous))assert.equal(actual.choices[previous],'must')
   cases++
  }
 }
 // Real human-last deal and positive receipt, including a capped payer.
 let pre
 for(let i=0;i<1000;i++){
  pre=table.prepare(e.defaults,1)
  if(pre.hands[0].some(c=>c.k==='광')&&pre.hands[0].some(c=>c.k==='쌍피'))break
 }
 assert(pre.hands[0].some(c=>c.k==='광')&&pre.hands[0].some(c=>c.k==='쌍피'))
 const choice=await table.participate(pre,null,()=>true);assert.equal(choice.sitter,0);assert(choice.forced)
 const sale=table.settle(pre,choice.sitter,choice.forced,{brightPrice:3,sellDouble:true})
 assert(!sale.seats.includes(0));assert.deepEqual(sale.payers,[2,3])
 const ledger=makeLedger(storage(),names);ledger.data.balance=[100,100,1,199]
 const receipt=ledger.sell(sale),gain=receipt.after[0]-receipt.before[0]
 assert.equal(gain,1+sale.price);assert(receipt.capped);assert.equal(receipt.after.reduce((a,b)=>a+b,0),400)
 const n=noticeFor(sale,receipt)
 assert.equal(n.title,'광팔기 성공!');assert.equal(n.pointText,'+'+gain+'P');assert(n.extras.includes('잔액 한도 적용'))
 assert.deepEqual(n.cards.map(c=>c.id),sale.sellCards.map(c=>c.id));assert(n.cards.some(c=>c.k==='광'));assert(n.cards.some(c=>c.k==='쌍피'))
 const payer=noticeFor(sale,receipt,2);assert.deepEqual(payer.cards,[]);assert(payer.extras.includes('내 지출 1P'))
 const dealer=noticeFor(sale,receipt,1);assert(!dealer.extras.some(s=>s.includes('내 지출')))
 const noDouble=table.settle(pre,0,true,{brightPrice:1,sellDouble:false});assert(noDouble.sellCards.every(c=>c.k==='광'));assert(noDouble.sellCards.length<sale.sellCards.length)
 const selfPass=table.settle(pre,0,false,{brightPrice:3,sellDouble:true});assert.equal(noticeFor(selfPass,null),null);assert.equal(selfPass.price,0)
 let zeroHand
 for(let i=0;i<1000;i++){zeroHand=table.prepare(e.defaults,1);if(!zeroHand.hands[0].some(c=>c.k==='광'||c.k==='쌍피'))break}
 const zero=table.settle(zeroHand,0,true,{brightPrice:3,sellDouble:true});assert.equal(zero.sellCards.length,0);assert.equal(zero.price,0)
 assert.equal(noticeFor(zero,null).pointText,'0P');assert.match(noticeFor(zero,null).caption,/판매할 .* 없음/)
 assert.equal(brightSaleNotice({forced:true,sold:sale.sellCards.length,price:sale.price,sitter:0,receipt,saleCards:[sale.sellCards[0]]},0,names).cards.length,0,'incomplete known card list must not be shown')
 // Actual cut-in renderer: big credited amount and the seller's real cards.
 const el=()=>({children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(){}})
 const oldDoc=global.document;global.document={createElement:el}
 try{
  const root=el(),fx=createSpecialEffect(root,{art:c=>'card-'+c.id,reduced:()=>true}),shown=fx.show(n)
  const panel=root.children[1];assert.equal(panel.children.find(c=>c.className==='special-sale-points').textContent,'+'+gain+'P')
  assert.deepEqual(panel.children.find(c=>c.className==='special-reveal').children.map(c=>c.src),Array.from(sale.sellCards,c=>'card-'+c.id))
  fx.cancel();await shown;assert(root.hidden)
 }finally{global.document=oldDoc}
 // Use the actual online model's public views, not fabricated receipt or cards.
 const model=require('../src/online/model')(e),players=names.map(name=>({name}))
 let m
 for(let i=0;i<1000;i++){m=model.create(e.defaults,0,players,{sale:{brightPrice:2,sellDouble:true}});if(m.join?.pre.order[3]===0&&m.join.pre.hands[0].some(c=>c.k==='광'))break}
 assert.equal(m.join.pre.order[3],0)
 const prior=names.map((_,id)=>model.snapshot(m,id)),sold=m.join.pre.hands[0].filter(c=>c.k==='광'||c.k==='쌍피')
 while(m.join){assert(model.apply(m,model.asking(m),{type:'join'},1000))}
 const motion=read('src/online/motion.js'),snippet=motion.slice(motion.indexOf('   const table=next.table,receipt='),motion.indexOf('   const fixed=specialNotice',motion.indexOf('   const table=next.table,receipt=')))
 const result=(previous,next)=>vm.runInNewContext(snippet+'\nsale',{previous,next,brightSaleNotice})
 const next=model.snapshot(m,0),on=result(prior[0],next)
 assert.equal(on.pointText,'+'+(next.table.rows.find(r=>r.kind==='sell').after[0]-100)+'P')
 assert.deepEqual(Array.from(on.cards,c=>c.id),Array.from(sold,c=>c.id))
 for(let id=1;id<4;id++)assert.equal(result(prior[id],model.snapshot(m,id)).cards.length,0)
 assert.equal(result(null,next).cards.length,0)
 assert.equal(result(prior[1],next).cards.length,0)
 // If the previous snapshot is stale, contains another player's own hand, or
 // is missing, display accounting only (never infer a hidden hand).
 assert.equal(result({...prior[0],round:prior[0].round-1},next).cards.length,0)
 const game=read('src/game.js'),html=read('index.html')
 assert.match(html,/id="four-participation-order" aria-label="참가 순서"/)
 assert.match(game,/table4\.participate\(pre,ledger\.data\.voluntary/)
 assert.match(game,/saleCards:roundInfo\.sitter===0\?roundInfo\.sellCards:\[\]/)
 assert.match(game,/skip\.disabled=!!roundInfo\?\.salePending/)
 assert.match(game,/if\(queue\.some\(notice=>notice\.key==='sale'\)&&roundInfo\)roundInfo\.salePending=false/)
 console.log(cases+' ordered decisions preserve V44 selection; real human bright sales, capped payment, zero cards, sell-double option, sale UI and online privacy checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
