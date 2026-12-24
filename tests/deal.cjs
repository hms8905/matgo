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
