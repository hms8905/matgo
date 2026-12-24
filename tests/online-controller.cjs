// Controller wiring with a minimal DOM/transport mock (no browser or network).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8')
const session=read('src/online/session.js').replace(/^export /gm,'')
const main=read('src/online/main.js').replace(/^import .*$/gm,'').replace(/\ninit\(\)\s*$/,'')
const nodes=new Map(),motionEvents=[],messages=[]
const el=id=>{if(!nodes.has(id))nodes.set(id,{value:'2',hidden:false,addEventListener(){},classList:{toggle(){}},replaceChildren(){}});return nodes.get(id)}
const sandbox={assert,console,URLSearchParams,location:{search:''},document:{getElementById:el,body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null},
 engine:n=>({cards:[],options:x=>x||{},defaults:{}}),onlineModel:e=>({create:()=>({rev:0})}),pointPolicy:()=>({}),createGameSound:()=>({unlockAudio(){}}),
 mountGameBoard:()=>{nodes.set('decision-effect',{});nodes.set('special-effect',{})},
 mountRuleSettings(){},fillRuleSettings(){},pointReport:()=>()=>{},setInterval(){},ResizeObserver:class{observe(){}disconnect(){}},
 createBoardUI:()=>({fitCards(){}}),onlineMotion:({element})=>{const target=element('decision-effect');motionEvents.push(target);return {cancel(){target.cancelled=true}}},
 motionEvents,messages}
const result=vm.runInNewContext(session+'\n'+main+`
(async()=>{
 art=()=>'';bindBoard();const old=motionEvents[0]
 setSize(4);assert(old.cancelled);assert.notEqual(motionEvents[1],old);assert.equal(motionEvents[1],$('decision-effect'))
 assert.equal(motionEvents.length,2)
 // Auto matching must respect the chosen room size and pass default rules for it.
 const createCalls=[],joinCalls=[]
 api={candidates:async n=>{joinCalls.push(n);return []},create:async(name,mode,rules,size)=>{createCalls.push({name,mode,rules,size});return 'TESTCODE'}}
 attach=async()=>{}
 for(const n of [2,3,4]){
  $('room-size').value=String(n);$('nickname').value='tester'
  await launch('auto')
  assert.equal(joinCalls.at(-1),n);assert.equal(createCalls.at(-1).size,n);assert.equal(createCalls.at(-1).mode,'auto')
 }
 assert.equal(createCalls.at(-1).rules.sale.brightPrice,1)
 assert.equal(createCalls.at(-1).rules.sale.sellDouble,true)
 // A guest cancels between the initial roster read and the host locking it.
 const before={host:'h',guest:{uid:'a'},guest2:{uid:'b'},guest3:{uid:'c'},size:4,status:'waiting',rules:'{}'}
 const after={...before,status:'playing'};delete after.guest3
 room=before;roomCode='TESTCODE';seat=0;connected=true;busy=false;working=false
 let reads=0;const writes=[]
 api={read:async()=>++reads===1?before:after,write:async(path,v)=>writes.push(v)}
 waiting=()=>{};publish=async()=>{}
 await startHost()
 assert.equal(writes.join(','),'playing,waiting');assert.equal(match,null);assert.equal(busy,false)
 // An auto room with zero people besides the host must not start as an offline AI match.
 room={host:'h',size:4,mode:'auto',status:'waiting',rules:'{}'}
 reads=0;fillRequested=true;writes.length=0;api.read=async()=>room
 await startHost();assert.equal(writes.length,0);assert.equal(match,null)
 // An auto host with a guest in the second slot cannot migrate to another room.
 room={...room,guest2:{uid:'a'}};api.candidates=async()=>{throw Error('occupied auto room tried to migrate')}
 await pollAuto();assert.equal(autoPoll,0)
 // If the host explicitly fills vacancies, use the authoritative locked roster.
 room=before;reads=0;fillRequested=true;writes.length=0;api.read=async()=>++reads===1?before:after
 await startHost();assert.equal(writes.join(','),'playing');assert(match)
 console.log('Board remount recreates motion, room-start roster race rolls back, explicit AI fill starts, auto mode selection and no solo auto start')
})()
`,sandbox)
result.catch(e=>{console.error(e);process.exitCode=1})
