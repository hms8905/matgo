// Controller wiring with a minimal DOM/transport mock (no browser or network).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8')
const session=read('src/online/session.js').replace(/^export /gm,'')
const main=read('src/online/main.js').replace(/^import .*$/gm,'').replace(/\ninit\(\)\s*$/,'')
const nodes=new Map(),motionEvents=[],messages=[]
const el=id=>{if(!nodes.has(id))nodes.set(id,{value:'2',hidden:false,addEventListener(){},classList:{toggle(){}},replaceChildren(){}});return nodes.get(id)}
const sandbox={assert,console,document:{getElementById:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null},
 engine:n=>({cards:[],options:x=>x||{},defaults:{}}),onlineModel:e=>({create:()=>({rev:0})}),pointPolicy:()=>({}),createGameSound:()=>({}),
 mountGameBoard:()=>{nodes.set('decision-effect',{});nodes.set('special-effect',{})},
 mountRuleSettings(){},fillRuleSettings(){},pointReport:()=>()=>{},setInterval(){},ResizeObserver:class{observe(){}disconnect(){}},
 createBoardUI:()=>({fitCards(){}}),onlineMotion:({element})=>{const target=element('decision-effect');motionEvents.push(target);return {cancel(){target.cancelled=true}}},
 motionEvents,messages}
const result=vm.runInNewContext(session+'\n'+main+`
(async()=>{
 art=()=>'';bindBoard();const old=motionEvents[0]
 setSize(4);assert(old.cancelled);assert.notEqual(motionEvents[1],old);assert.equal(motionEvents[1],$('decision-effect'))
 assert.equal(motionEvents.length,2)
 // A guest cancels between the initial roster read and the host locking it.
 const before={host:'h',guest:{uid:'a'},guest2:{uid:'b'},guest3:{uid:'c'},size:4,status:'waiting',rules:'{}'}
 const after={...before,status:'playing'};delete after.guest3
 room=before;roomCode='TESTCODE';seat=0;connected=true;busy=false;working=false
 let reads=0;const writes=[]
 api={read:async()=>++reads===1?before:after,write:async(path,v)=>writes.push(v)}
 waiting=()=>{};publish=async()=>{}
 await startHost()
 assert.equal(writes.join(','),'playing,waiting');assert.equal(match,null);assert.equal(busy,false)
 // If the host explicitly fills vacancies, use the authoritative locked roster.
 room=before;reads=0;fillRequested=true;writes.length=0
 await startHost();assert.equal(writes.join(','),'playing');assert(match)
 console.log('Board remount recreates motion, room-start roster race rolls back, explicit AI fill starts')
})()
`,sandbox)
result.catch(e=>{console.error(e);process.exitCode=1})
