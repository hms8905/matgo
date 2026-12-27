// Verify card packing math at desktop and compact sizes without a browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const group=(count,stack=false)=>({querySelectorAll:()=>Array(count).fill({}),classList:{contains:()=>stack}})
let compact=false
const make=(w,h,cards,groups=[])=>({clientWidth:w,clientHeight:h,querySelectorAll:s=>s==='.card'?Array(cards).fill({}):groups,style:{setProperty(k,v){this[k]=Number.parseInt(v)}}})
let nodes={}
const fit=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/components/board.js','utf8')+'\ncreateBoardUI({}).fitCards',{
 document:{getElementById:k=>nodes[k]},window:{matchMedia:()=>({matches:compact})},
 getComputedStyle:()=>({paddingLeft:'4px',paddingRight:'4px',paddingTop:'4px',paddingBottom:'4px',columnGap:'6px',rowGap:'6px'})
})
for(const [w,h] of [[1050,200],[710,135],[390,120],[660,65]]){
 nodes={hand:make(w,h,10),field:make(w,h,14,[group(4),group(3,true),group(2),group(2),group(1),group(2)])}
 compact=w<500||h<80;fit()
 for(const id of ['hand','field']){
  const size=nodes[id].style['--fit-card'];assert(size>=8&&size<=80&&size*1.5<h,JSON.stringify({id,w,h,size}))
 }
 const small=nodes.hand.style['--fit-card'];nodes.hand.clientHeight=260;fit();assert(nodes.hand.style['--fit-card']>=small)
}
console.log('Hand and grouped field packing adapt to desktop/compact width and height; stacked cards supported')

// The stack only visualizes public remaining card count, without changing
// its footprint or narrating identical counts on repeated renders.
const src=fs.readFileSync(__dirname+'/../src/components/board.js','utf8')
const update=vm.runInNewContext(src+'\nrenderDeckCount')
const deck={dataset:{},classList:{toggle(name,value){this[name]=value}}}
let writes=0,value=''
const number={get textContent(){return value},set textContent(text){value=text;writes++}}
for(const [count,stack] of [[25,'full'],[15,'full'],[14,'medium'],[6,'medium'],[5,'few'],[2,'few'],[1,'single'],[0,'empty']]){
 update(deck,number,count)
 assert.equal(deck.dataset.stack,stack);assert.equal(number.textContent,count+'장')
 assert.equal(deck.classList.empty,count===0)
 const oldWrites=writes;update(deck,number,count);assert.equal(writes,oldWrites)
}
const mount=vm.runInNewContext(src+'\nmountGameBoard')
const root={};mount(root,3)
assert(root.innerHTML.includes('id="deck" class="deck" aria-hidden="true"'))
assert(root.innerHTML.includes('role="status" aria-atomic="true"><span class="deck-label">남은 뒷패</span><strong id="deck-count">0장'))
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine()')
const contract=require('../src/core/match-view.js')(e)
for(const jokerCount of [0,2,4]){
 const s=e.deal({...e.defaults,jokerCount})
 for(const seat of [0,1]){
  const view=contract.board(s,seat);update(deck,number,view.deckCount)
  assert.equal(number.textContent,s.d.length+'장');assert(!('d' in view))
 }
}
console.log('Stock display: exact public count, shrinking stack, empty state, no repeated count changes, shared 2/3-seat markup passed')
