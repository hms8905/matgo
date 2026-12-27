// Controller wiring with a minimal DOM/transport mock (no browser or network).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8')
const session=read('src/online/session.js').replace(/^export /gm,'')
const main=read('src/online/main.js').replace(/^import .*$/gm,'').replace(/\ninit\(\)\s*$/,'')
const nodes=new Map(),motionEvents=[],messages=[],saved=[],reportCalls=[],scheduled=new Map(),overlays=[];let clockId=0
const el=id=>{if(!nodes.has(id))nodes.set(id,{value:'2',hidden:false,addEventListener(){},setAttribute(){},classList:{toggle(){}},children:[],replaceChildren(){this.children=[]},append(...x){this.children.push(...x)},close(){this.open=false}});return nodes.get(id)}
const sandbox={assert,console,URLSearchParams,location:{search:''},document:{getElementById:el,querySelector:el,createElement:()=>({setAttribute(){}}),body:{classList:{toggle(){}}}},localStorage:{getItem:()=>null},sessionStorage:{setItem:(k,v)=>saved.push(JSON.parse(v)),removeItem(){}},saved,
 createAchievementUI:()=>({close(){},flush(){},beginRound(){},record(){},reportNotice(){}}),
 engine:n=>({cards:[],options:x=>x||{},defaults:{}}),onlineModel:e=>({create:()=>({rev:0})}),pointPolicy:()=>({}),createGameSound:()=>({unlockAudio(){}}),
 mountGameBoard:()=>{nodes.set('decision-effect',{});nodes.set('special-effect',{})},
 mountRuleSettings(){},fillRuleSettings(){},pointReport:()=>x=>reportCalls.push(x),roundResult:x=>x,renderRoundResult:(el,r)=>overlays.push(r),setTimeout:f=>{scheduled.set(++clockId,f);return clockId},clearTimeout:id=>scheduled.delete(id),setInterval(){},ResizeObserver:class{observe(){}disconnect(){}},
 createBoardUI:()=>({fitCards(){}}),onlineMotion:({element})=>{const target=element('decision-effect');motionEvents.push(target);return {cancel(){target.cancelled=true}}},
 motionEvents,messages,reportCalls,scheduled,overlays}
const result=vm.runInNewContext(session+'\n'+read('src/character.js')+'\n'+main+`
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
 assert(createCalls.every(c=>c.rules.leadMode===3))
 assert.equal(createCalls.at(-1).rules.sale.brightPrice,1)
 assert.equal(createCalls.at(-1).rules.sale.sellDouble,true)
 // A guest cancels between the initial roster read and the host locking it.
 const prefs={name:'Host',size:4,guest:{name:'Guest'}};aiChoices={guest2:'ren',guest3:'ren'};let fill=tablePlayers(prefs);assert.equal(fill[2].strategy,'ren');assert.notEqual(fill[3].strategy,'ren');assert.equal(fill[3].strategy,'yuna');aiChoices={}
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
 // Live initial start must acquire the admission lock before opening the game.
 let liveRoster={host:'h',size:4,liveJoin:true,mode:'auto',status:'waiting',rules:'{}',guest:{uid:'g',name:'Guest'}}
 const clone=x=>JSON.parse(JSON.stringify(x))
 room=clone(liveRoster);roomCode='TESTCODE';match=null;fillRequested=true;reads=0;writes.length=0
 let activationFails=0,advanceCalls=0
 api={uid:'h',read:async()=>clone(liveRoster),write:async(path,status)=>{writes.push(status);liveRoster.status=status},
  activate:async(code,promotions)=>{writes.push('activate');if(activationFails-->0)throw Error('temporary connection failure');for(const p of promotions)liveRoster[p.slot]={uid:p.uid,name:p.name};liveRoster.status='playing'},
  listen:()=>()=>{},publishWait:async()=>{writes.push('queue+')},clearWait:async()=>{writes.push('queue-')}}
 model={create:(r,now,players,opt)=>({rev:0,players,deferNext:opt.deferNext})}
 await startHost()
 assert.deepEqual(Array.from(writes),['advancing','activate'])
 assert(match.deferNext);assert.equal(room.status,'playing');assert(!match.transition)
 // Queue stays open while live AI vacancies exist, and closes as reservations fill them.
 queueOpen=null;writes.length=0
 await syncQueue();assert.equal(writes.at(-1),'queue+')
 liveRoster.guest2={uid:'n',name:'New',pending:true};liveRoster.guest3={uid:'n2',name:'New2',pending:true}
 room=clone(liveRoster);await syncQueue();assert.equal(writes.at(-1),'queue-')
 // No private view for reserved guests, even if an accidental model flag says human.
 assert.deepEqual(Array.from(viewers({...match,players:match.players.map(p=>({...p,ai:false}))}).map(x=>x[1])),['h','g'])
 let listens=0;api.listen=()=>{listens++;return ()=>{}}
 seat=2;viewUnsub=null;subscribeView('TESTCODE');assert.equal(listens,0)
 seat=0
 // Settle then promote. The prepared deal is persisted before the network activation.
 match.s={phase:'end'};match.ready=[true,true,true,true];match.settled=true
 model.advance=(m,promotions)=>{advanceCalls++;assert.equal(promotions.length,2);m.s={phase:'play'};m.rev++;m.players[2]={name:'New'};m.players[3]={name:'New2'};return true}
 activationFails=1;writes.length=0
 assert(await advanceHost());assert.equal(advanceCalls,1)
 assert.equal(room.status,'advancing');assert(match.transition)
 assert(saved.at(-1).match.transition.promotions.length===2)
 // Retry from the persisted transition; do not deal a second time.
 match=clone(saved.at(-1).match)
 assert(await advanceHost());assert.equal(advanceCalls,1);assert.equal(room.status,'playing')
 assert(!match.transition);assert.equal(room.guest2.uid,'n');assert(!room.guest2.pending)
 seat=2;subscribeView('TESTCODE');assert.equal(listens,1)
 assert.deepEqual(Array.from(viewers(match).map(x=>x[1])),['h','g','n','n2'])
 seat=0
 // An authoritative end snapshot never exposes ready before the win/loss interval.
 resetResult();seat=0;size=2;room={host:'h',name:'Host',guest:{uid:'g',name:'Guest'},status:'playing'};roomCode='TESTCODE'
 view=presented={rev:42,phase:'end',seat:0,round:2,handCounts:[0,0],won:[[],[]],balance:[105,95],count:[1,0,0],ready:[false,false],rows:[],winner:0,result:'내 승리'};motionBusy=false;board={render(){},fitCards(){}}
 render();assert.equal(resultStage,'outcome');assert(overlays.at(-1));assert.equal($('buttons').children.length,0);assert($('record').disabled)
 report();assert.equal(reportCalls.length,0)
 render();assert.equal(scheduled.size,1)
 scheduled.get(resultTimer)();assert.equal(resultStage,'settlement');assert.equal(overlays.at(-1),null)
 assert.equal(reportCalls.at(-1).nextLabel,'다음 판 준비');assert.equal($('buttons').children.length,0)
 view.departure={player:1,duringRound:false};report();assert.equal(reportCalls.at(-1).nextLabel,'대기실로 돌아가기')
 resetResult()
 console.log('Online victory interval, settlement-only ready and terminal return action passed')
 console.log('Board remount recreates motion, room-start roster race rolls back, explicit AI fill, mode selection, no solo auto start, reserved-view guard, live queue and persisted atomic promotion retry passed')
})()
`,sandbox)
result.catch(e=>{console.error(e);process.exitCode=1})
