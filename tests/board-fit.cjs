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
