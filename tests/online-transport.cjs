const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../src/online/firebase.js','utf8').replace(/^import .*$/gm,'').replace('export async function connect','async function connect')
const calls=[],db={},auth={currentUser:{uid:'host'},authStateReady:async()=>{}},data={}
let conflicting=false
const sandbox={firebaseConfig:{},initializeApp:()=>({}),getAuth:()=>auth,setPersistence:async()=>{},browserSessionPersistence:{},getDatabase:()=>db,ref:(...args)=>{
 assert.equal(args[0],db)
 if(args.length>1)assert(args[1], 'SDK rejects empty path; omit the path argument for root')
 return {isRoot:args.length===1,path:args[1]}
},get:async r=>({val:()=>data[r.path]??null}),
update:async(r,v)=>{assert(r.isRoot,'fan-out updates must use root ref');calls.push(v);if(conflicting)throw Error('PERMISSION_DENIED')},
runTransaction:async(r,fn,options)=>{
 assert.equal(options.applyLocally,false)
 const result=fn(data[r.path])
 return {committed:result===null}
}}
;(async()=>{
 const api=await vm.runInNewContext(src+'\nconnect()',sandbox)
 const views={'views/TESTCODE/host':{rev:0,payload:'{}'},'views/TESTCODE/guest':{rev:0,payload:'{}'}}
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
 const rules=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8')).rules.rooms.$code
 for(const slot of ['guest','guest2','guest3']){
  assert(rules[slot]['.write'].includes("!newData.exists()"))
  assert(rules[slot]['.write'].includes("data.child('uid').val() === auth.uid"))
  assert(rules[slot]['.write'].includes("!root.child('presence')"))
 }
 console.log('Firebase root reference, cleanup, waiting cancellation and UID-safe absent-slot checks passed (mock SDK)')
})().catch(err=>{console.error(err);process.exitCode=1})
