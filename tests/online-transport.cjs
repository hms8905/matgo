const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../src/online/firebase.js','utf8').replace(/^import .*$/gm,'').replace('export async function connect','async function connect')
const calls=[],db={},auth={currentUser:{uid:'host'},authStateReady:async()=>{}}
const sandbox={firebaseConfig:{},initializeApp:()=>({}),getAuth:()=>auth,setPersistence:async()=>{},browserSessionPersistence:{},getDatabase:()=>db,ref:(...args)=>{
 assert.equal(args[0],db)
 if(args.length>1)assert(args[1], 'SDK rejects empty path; omit the path argument for root')
 return {isRoot:args.length===1,path:args[1]}
},update:async(r,v)=>{assert(r.isRoot,'fan-out updates must use root ref');calls.push(v)}}
;(async()=>{
 const api=await vm.runInNewContext(src+'\nconnect()',sandbox)
 const views={'views/TESTCODE/host':{rev:0,payload:'{}'},'views/TESTCODE/guest':{rev:0,payload:'{}'}}
 await api.patch(views)
 assert.equal(calls[0],views)
 await api.cleanup('TESTCODE',{guest:{uid:'guest'}})
 assert.equal(Object.keys(calls[1]).length,6)
 assert.equal(calls[1]['rooms/TESTCODE'],null)
 console.log('Firebase root-reference contract: first snapshot fan-out and room cleanup passed')
})().catch(err=>{console.error(err);process.exitCode=1})
