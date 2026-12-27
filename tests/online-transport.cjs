const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../src/online/firebase.js','utf8').replace(/^import .*$/gm,'').replace('export async function connect','async function connect')
const session=fs.readFileSync(__dirname+'/../src/online/session.js','utf8').replace(/^export /gm,'')
const calls=[],writes=[],disconnected=[],db={},auth={currentUser:{uid:'host'},authStateReady:async()=>{}},data={}
let conflicting=false,legacyRules=false,randomByte=0
const sandbox={crypto:{getRandomValues:a=>a.fill(randomByte++)},firebaseConfig:{},initializeApp:()=>({}),getAuth:()=>auth,setPersistence:async()=>{},browserSessionPersistence:{},getDatabase:()=>db,ref:(...args)=>{
 assert.equal(args[0],db)
 if(args.length>1)assert(args[1], 'SDK rejects empty path; omit the path argument for root')
 return {isRoot:args.length===1,path:args[1]}
},get:async r=>({val:()=>data[r.path]??null,forEach:fn=>Object.entries(data[r.path]||{}).forEach(([key,value])=>fn({key,val:()=>value}))}),
query:r=>r,orderByChild:()=>{},startAt:()=>{},limitToFirst:()=>{},
set:async(r,v)=>{if(legacyRules&&v?.liveJoin)throw Error('PERMISSION_DENIED');writes.push([r.path,v]);data[r.path]=v},
remove:async r=>{delete data[r.path];writes.push([r.path,null])},
onDisconnect:r=>({remove:async()=>disconnected.push(r.path),cancel:async()=>disconnected.push('cancel:'+r.path)}),
serverTimestamp:()=>123,
update:async(r,v)=>{assert(r.isRoot,'fan-out updates must use root ref');calls.push(v);if(conflicting)throw Error('PERMISSION_DENIED')},
runTransaction:async(r,fn,options)=>{
 assert.equal(options.applyLocally,false)
 const result=fn(data[r.path])
 return {committed:result===null}
}}
;(async()=>{
 const api=await vm.runInNewContext(session+'\n'+src+'\nconnect()',sandbox)
 // V29 room creation and safe fallback when V28 rules are still published.
 let codeCreated=await api.create('Host','auto',{},3)
 assert.equal(data['rooms/'+codeCreated].liveJoin,true)
 legacyRules=true;codeCreated=await api.create('Host','auto',{},4)
 assert.equal(data['rooms/'+codeCreated].size,4)
 assert.equal(data['rooms/'+codeCreated].liveJoin,undefined)
 legacyRules=false
 const views={'views/TESTCODE/host':{rev:0,payload:'{}'},'views/TESTCODE/guest':{rev:0,payload:'{}'}}
 await api.sendEmote('TESTCODE','host','tongue')
 assert.equal(writes.at(-1)[0],'emotes/TESTCODE/host')
 assert.equal(writes.at(-1)[1].uid,'host')
 assert.equal(writes.at(-1)[1].sticker,'tongue')
 assert.equal(writes.at(-1)[1].at,123)
 await api.patch(views)
 assert.equal(calls[0],views)
 await api.cleanup('TESTCODE',{guest:{uid:'guest'}})
 assert.equal(Object.keys(calls[1]).length,6)
 assert.equal(calls[1]['rooms/TESTCODE'],null)
 // Simulate the signed-in user's guest seat in a different host's waiting room.
 data['rooms/TESTCODE']={host:'other',status:'waiting',guest2:{uid:'host'}}
 assert(await api.leaveWaiting('TESTCODE'))
 assert.deepEqual(Object.keys(calls[2]).sort(),['presence/TESTCODE/host','rooms/TESTCODE/guest2'])
 assert.equal(calls[2]['rooms/TESTCODE/guest2'],null)
 data['rooms/TESTCODE'].status='playing';assert.equal(await api.leaveWaiting('TESTCODE'),false)
 data['rooms/TESTCODE']={host:'other',status:'waiting',guest2:{uid:'someone-else'}}
 assert.equal(await api.leaveWaiting('TESTCODE'),false)
 // Host's inactivity cleanup must not delete a replacement guest from the same slot.
 data['rooms/TESTCODE/guest2']={uid:'replacement'}
 assert.equal(await api.releaseAbsent('TESTCODE','guest2','old-guest'),false)
 assert.equal(await api.releaseAbsent('TESTCODE','guest2','replacement'),true)
 assert.equal(await api.releaseAbsent('TESTCODE','host','replacement'),false)
 // Check actual queue routing, room-size/mode revalidation, roster priority and joining.
 for(const n of [2,3,4]){
  const path=n===2?'waiting':'waitingGostop/'+n
  await api.publishWait('TESTCODE',n)
  assert.equal(writes.at(-1)[0],path+'/host')
  assert.equal(disconnected.at(-1),path+'/host')
  await api.clearWait(n)
  assert.equal(writes.at(-1)[0],path+'/host')
  assert.equal(disconnected.at(-1),'cancel:'+path+'/host')
 }
 data['waitingGostop/3']={a:{code:'AAAAAA11'},b:{code:'BBBBBB22'},c:{code:'CCCCCC33'},d:{code:'DDDDDD44'},f:{code:'FFFFFF55'},host:{code:'HHHHHH66'}}
 data['rooms/AAAAAA11']={host:'a',mode:'auto',size:3,status:'waiting',created:1}
 data['rooms/BBBBBB22']={host:'b',mode:'auto',size:3,status:'waiting',created:2,guest:{uid:'guest'}}
 data['rooms/CCCCCC33']={host:'c',mode:'auto',size:4,status:'waiting',created:0}
 data['rooms/DDDDDD44']={host:'d',mode:'private',size:3,status:'waiting',created:0}
 data['rooms/FFFFFF55']={host:'f',mode:'auto',size:3,status:'waiting',created:0,guest:{uid:'g1'},guest2:{uid:'g2'}}
 assert.equal((await api.candidates(3)).map(c=>c.code).join(','),'BBBBBB22,AAAAAA11')
 assert.equal((await api.candidates(2)).length,0)
 assert.equal((await api.candidates(4)).length,0)
 await assert.rejects(api.join('CCCCCC33','name',3),/다른 대전 유형/)
 await assert.rejects(api.join('DDDDDD44','name',3),/다른 대전 유형/)
 assert.equal(await api.join('BBBBBB22','name',3),'BBBBBB22')
 assert.equal(writes.at(-1)[0],'rooms/BBBBBB22/guest2')
 // Live rooms accept pending reservations, but older/locked/other-mode rooms do not.
 const code='LIVE1234'
 data['rooms/'+code]={host:'other',mode:'auto',size:4,status:'playing',liveJoin:true,created:4,guest:{uid:'another'}}
 data['waitingGostop/4']={other:{code}}
 assert.equal((await api.candidates(4)).map(c=>c.code).join(','),code)
 assert.equal(await api.join(code,'Late',4),code)
 assert.equal(writes.at(-1)[0],'rooms/'+code+'/guest2')
 assert.equal(writes.at(-1)[1].pending,true)
 data['rooms/'+code].guest2={uid:'host',name:'Late',pending:true}
 assert(await api.leaveWaiting(code))
 assert.equal(calls.at(-1)['rooms/'+code+'/guest2'],null)
 data['rooms/'+code].guest2={uid:'host',name:'Late'}
 assert(await api.requestLeave(code))
 assert.equal(writes.at(-1)[0],'rooms/'+code+'/guest2/leaving')
 assert.equal(writes.at(-1)[1],true)
 data['rooms/'+code].status='advancing'
 await api.activate(code,[{slot:'guest2',uid:'host',name:'Late'}])
 assert.equal(calls.at(-1)['rooms/'+code+'/status'],'playing')
 assert.equal(calls.at(-1)['rooms/'+code+'/guest2'].uid,'host')
 assert(!calls.at(-1)['rooms/'+code+'/guest2'].pending)
 data['rooms/'+code+'/guest2']={uid:'host',name:'Late'}
 assert(!await api.releasePlaying(code,'guest2','old'))
 assert(await api.releasePlaying(code,'guest2','host'))
 assert.equal(calls.at(-1)['views/'+code+'/host'],null)
 assert.equal(calls.at(-1)['commands/'+code+'/host'],null)
 assert.equal(calls.at(-1)['presence/'+code+'/host'],null)
 const raw=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8')).rules
 assert(raw.waitingGostop.$size.$uid['.validate'].includes("$size === '3'"))
 assert(raw.waitingGostop.$size.$uid['.validate'].includes("$size === '4'"))
 assert(raw.waiting.$uid['.validate'].includes("val() === 2"))
 const rules=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8')).rules.rooms.$code
 for(const slot of ['guest','guest2','guest3']){
  assert(rules[slot]['.write'].includes("!newData.exists()"))
  assert(rules[slot]['.write'].includes("data.child('uid').val() === auth.uid"))
  assert(rules[slot]['.write'].includes("!root.child('presence')"))
 }
 console.log('Firebase root reference, cleanup, waiting cancellation and UID-safe absent-slot and separated matchmaking checks passed (mock SDK)')
})().catch(err=>{console.error(err);process.exitCode=1})
