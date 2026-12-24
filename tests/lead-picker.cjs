const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8')
const body={children:[],append(...el){this.children.push(...el)}}
const events=[]
function element(tag){
 return {tag,children:[],dataset:{},style:{setProperty(){}},hidden:false,open:false,disabled:false,
  setAttribute(){},append(...els){this.children.push(...els)},replaceChildren(...els){this.children=els},
  addEventListener(){},showModal(){this.open=true;events.push(this.className)},close(){this.open=false},remove(){},
  contains(el){return this.children.includes(el)},focus(){}}
}
const sandbox={console,document:{body,createElement:element,activeElement:null},matchMedia:()=>({matches:true}),setTimeout:fn=>{queueMicrotask(fn);return 1},clearTimeout(){}}
const {createLeadPicker,chooseSingleLead,engine}=vm.runInNewContext(read('src/core/lead-draw.js')+'\n'+read('src/components/lead-draw.js')+'\n'+read('src/engine.js')+'\n({createLeadPicker,chooseSingleLead,engine})',sandbox)
;(async()=>{
 let chosen=[]
 const picker=createLeadPicker({onPick:(slot,id)=>chosen.push([slot,id])})
 const view={day:true,drawId:4,attempt:1,count:12,claims:[null,null,2]}
 picker.render(view,{names:['나','B','C'],self:0})
 const modal=body.children.at(-1),grid=modal.children[4]
 assert.equal(grid.children.length,12);assert(grid.children[2].disabled)
 assert(!grid.children[3].disabled);assert(!grid.children.some(c=>c.children.some(x=>x.tag==='img')),'faces must be hidden')
 grid.children[3].onclick();assert.deepEqual(chosen,[[3,4]])
 picker.render({...view,claims:[3,null,2]},{names:['나','B','C'],self:0})
 assert(grid.children.every(b=>b.disabled));assert(grid.children[3].className.includes('own'))
 picker.close();assert(!modal.open)
 // For single play, no AI takes a card before the human clicks.
 const e=engine(3),selection=chooseSingleLead({cards:e.cards,names:['나','AI1','AI2'],art:c=>'art-'+c.id,random:()=>0,date:new Date(2026,11,24,12),pause:()=>Promise.resolve()})
 const single=body.children.at(-1),picks=single.children[4]
 assert(picks.children.every(b=>!b.disabled));assert(!single.children[2].textContent.includes('완료'))
 picks.children[0].onclick()
 const result=await selection
 assert.equal(result.picks[0],0);assert.equal(new Set(result.picks).size,3)
 assert(events.includes('lead-draw'));assert(!single.open)
 console.log('Lead-picker DOM: face-down UI, occupied/own card state, single human-first ordering and reveal passed')
})().catch(err=>{console.error(err);process.exitCode=1})
