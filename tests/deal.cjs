const assert=require('node:assert/strict'),{dealSequence,isNewDeal,createDealMotion}=require('../src/effects/deal.js')
function fixture(count,size,fieldSize){
 const hands=Array.from({length:count},(_,i)=>Array.from({length:size},(_,j)=>i+':'+j)),field=Array.from({length:fieldSize},(_,i)=>'f:'+i)
 const ordered=dealSequence(hands,field)
 assert.equal(ordered.length,count*size+fieldSize)
 assert.equal(new Set(ordered).size,ordered.length)
 assert.deepEqual(ordered.slice(0,count),hands.map(h=>h[0]))
 assert.deepEqual(ordered.filter(x=>x.startsWith('f:')),field)
 return ordered
}
fixture(2,10,8);fixture(3,7,6);fixture(4,7,6)
const fresh={rev:0,round:1,phase:'play',ready:[false,false]}
assert(isNewDeal(null,fresh));assert(!isNewDeal(null,{...fresh,rev:8}))
assert(isNewDeal({...fresh,rev:21,phase:'end',ready:[true,false]}, {...fresh,rev:22,round:2}))
assert(isNewDeal({...fresh,rev:21,phase:'end',ready:[true,false]}, {...fresh,rev:22,round:1}))
assert(!isNewDeal(fresh,{...fresh,rev:1}))
assert(!isNewDeal(fresh,{...fresh,rev:19,round:2}))
assert(!isNewDeal({...fresh,phase:'end'}, {...fresh,phase:'end',rev:1,ready:[true,false]}))
const el=face=>{const classes=new Set();return {classes,classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},querySelector:()=>face?{src:'test-face'}:null}}
;(async()=>{
 const events=[],resolvers=[]
 const flight={cancel(){while(resolvers.length)resolvers.shift()()},fly(o){events.push(o);return new Promise(resolve=>resolvers.push(resolve))}}
 const a=el(true),b=el(false),c=el(true),source={getBoundingClientRect:()=>({left:0,top:0,width:25,height:40})}
 const motion=createDealMotion({animate(){}},{flight,reduced:()=>false})
 const input={source,hands:[[{element:a,faceUp:true}],[{element:b,faceUp:false}]],field:[{element:c,faceUp:true}]}
 const p=motion.play(input)
 assert([a,b,c].every(x=>x.classes.has('deal-pending')))
 assert.equal(events.length,3);assert(events[0].flip&&!events[0].backOnly)
 assert.equal(events[1].src,null);assert(events[1].backOnly&&!events[1].flip)
 assert(events[2].delay>events[1].delay);assert.equal(events[2].duration-events[2].delay,310)
 resolvers.shift()();await Promise.resolve();assert(!a.classes.has('deal-pending'));assert(b.classes.has('deal-pending'))
 motion.cancel();await p;assert([a,b,c].every(x=>!x.classes.has('deal-pending')))
 const reduced=createDealMotion({animate(){}},{flight,reduced:()=>true});await reduced.play(input);assert.equal(events.length,3)
 assert([a,b,c].every(x=>!x.classes.has('deal-pending')))
 console.log('28/27/34-card deal schedules, first/repeat/reconnect detection, hidden hands, stagger, cancellation and reduced motion passed')
})().catch(e=>{console.error(e);process.exitCode=1})
// Dialog close events fire asynchronously, after "다음 판" has already started the deal.
// A re-render then would rebuild the hand without deal-pending and reveal it early.
{
 const fs=require('node:fs'),read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8'),game=read('src/game.js'),online=read('src/online/main.js')
 for(const m of game.matchAll(/addEventListener\('close',\(\)=>\{?([^\n]*?)\}?\)\n/g))if(/render\(\)/.test(m[1]))assert(/if\(!dealing\)render\(\)/.test(m[1]),'single-player close handler re-renders during deal: '+m[1])
 assert(/motionBusy&&arguments\.length===0\)return/.test(online),'online render must stay locked while the deal motion plays')
 for(const m of online.matchAll(/addEventListener\('close',([^\n]*)/g))if(/render\(\)/.test(m[1]))assert(/if\(!motionBusy&&view\?\.phase==='end'\)render\(\)/.test(m[1]),'online close handler may re-render outside settled end: '+m[1])
 console.log('Dialog close during opening deal keeps hands hidden (single and online)')
}

// Reproduce the tournament's delayed dialog-close race with the real single
// render function and the real opening motion. Rebuilding the DOM even once
// before the motion resolves replaces hidden targets with visible card faces.
;(async()=>{
 const fs=require('node:fs'),vm=require('node:vm')
 const source=fs.readFileSync(__dirname+'/../src/game.js','utf8')
 const from=source.indexOf(' function render('),to=source.indexOf(' const sounds=',from)
 assert(from>=0&&to>from,'single render function')
 assert(/dealing=true;try\{render\(true\);await dealer\.board/.test(source),'only the initial setup may render during a deal')
 const nodes=new Map()
 const $=id=>{if(!nodes.has(id))nodes.set(id,{replaceChildren(){}});return nodes.get(id)}
 let targets=[],paints=0,locked
 const ctx=vm.createContext({$,s:{phase:'play',turn:0,log:[],events:[],result:''},timer:0,clearTimeout(){},starting:false,dealing:true,decisionBusy:false,impactBusy:false,tournamentMode:true,three:false,four:false,
  updateTournament(){},showingOutcome:()=>false,contract:{board:()=>({})},spectator:()=>false,balances:()=>[100,100],title:['나','AI'],rules:{difficulty:1},
  board:{render(v,options){paints++;locked=options.locked;targets=[el(true),el(false),el(true)];return {mine:false,pick:false,actions:[]}}},
  tally:()=>'',renderRoundResult(){},fitCards(){},dialogOpen:()=>false})
 vm.runInContext(source.slice(from,to),ctx)
 vm.runInContext('render(true)',ctx)
 assert.equal(paints,1);assert.equal(locked,true,'input locked during deal')
 const flightResolvers=[]
 const flight={cancel(){while(flightResolvers.length)flightResolvers.shift()()},fly(){return new Promise(resolve=>flightResolvers.push(resolve))}}
 const motion=createDealMotion({animate(){}},{flight,reduced:()=>false})
 const [hand,back,field]=targets
 const pending=motion.play({source:{getBoundingClientRect:()=>({left:0,top:0,width:25,height:40})},hands:[[{element:hand,faceUp:true}],[{element:back,faceUp:false}]],field:[{element:field,faceUp:true}]})
 assert([hand,back,field].every(x=>x.classes.has('deal-pending')))
 // A delayed close event and any other ordinary render request cannot replace targets.
 vm.runInContext('render();render()',ctx)
 assert.equal(paints,1,'popup close repainted the hidden cards during the deal')
 assert.equal(targets[0],hand);assert(hand.classes.has('deal-pending'))
 flightResolvers.shift()();await Promise.resolve()
 assert(!hand.classes.has('deal-pending'));assert(back.classes.has('deal-pending'));assert(field.classes.has('deal-pending'))
 vm.runInContext('render()',ctx);assert.equal(paints,1)
 while(flightResolvers.length)flightResolvers.shift()()
 await pending
 assert([hand,back,field].every(x=>!x.classes.has('deal-pending')))
 vm.runInContext('dealing=false;render()',ctx)
 assert.equal(paints,2);assert.equal(locked,false,'input restored after dealing')
 vm.runInContext("impactBusy=true;decisionBusy=true;render()",ctx)
 assert.equal(paints,2,'ordinary paint cannot reveal cards during draw flight')
 vm.runInContext("render('impact')",ctx);assert.equal(paints,3);assert(locked)
 vm.runInContext("impactBusy=false;decisionBusy=false;render()",ctx)
 assert.equal(paints,4);assert(!locked)
 console.log('Tournament popup-close race: card nodes remain hidden until their own flight finishes; input restored afterward')
})().catch(e=>{console.error(e);process.exitCode=1})

