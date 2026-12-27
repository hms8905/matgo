const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const source=fs.readFileSync(__dirname+'/../src/online/emotes.js','utf8').replace(/^export /gm,'')
const {createEmoteChannel,STICKERS,EMOTE_COOLDOWN}=vm.runInNewContext(source+'\n;({createEmoteChannel,STICKERS,EMOTE_COOLDOWN})')
const ids=Object.keys(STICKERS);assert.equal(ids.length,12)
for(const id of ids){const buf=fs.readFileSync(path.join(__dirname,'../assets/emotes/yuna-'+id+'.webp'));assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.toString('ascii',8,12),'WEBP')}
let t=10000,subscription=null,writes=[],shown=[],states=[],stops=0,failSend=false,delayedSend=null
const api={uid:'h',listen:(p,receive,error)=>{assert.equal(p,'emotes/TESTCODE');subscription={receive,error};return()=>{stops++}},sendEmote:async(...args)=>{writes.push(args);if(failSend)throw Error('denied');if(delayedSend)await delayedSend}}
const room={created:1,status:'playing',size:4,host:'h',name:'Host',guest:{uid:'g',name:'Guest'},guest2:{uid:'n',name:'New',pending:true},guest3:{uid:'x',name:'Leaving',leaving:true}}
const ctx={api,code:'TESTCODE',room,seat:0,active:true,connected:true}
const ch=createEmoteChannel({clock:()=>t,onSticker:x=>shown.push(x),onState:x=>states.push(x)})
const ev=(uid,sticker,at)=>({uid,sticker,at})
;(async()=>{
 ch.sync(ctx);assert(!ch.state().ready)
 subscription.receive({guest:ev('g','wave',1)});assert(ch.state().ready);assert.equal(shown.length,0)
 subscription.receive({guest:ev('wrong','smug',3),guest2:ev('n','cry',4),guest3:ev('x','cry',5)})
 assert.equal(shown.length,0)
 subscription.receive({guest:ev('g','tongue',10)});assert.equal(shown.at(-1).id,'tongue');assert.equal(shown.at(-1).name,'Guest')
 subscription.receive({guest:ev('g','tongue',10)});subscription.receive({guest:ev('g','wave',1)});assert.equal(shown.length,1)
 assert(await ch.send('smug'));assert.deepEqual(writes[0],['TESTCODE','host','smug']);assert(shown.at(-1).own)
 assert(!await ch.send('good'));assert(!await ch.send('not-allowed'));assert.equal(writes.length,1)
 subscription.receive({host:ev('h','smug',t),guest:ev('g','tongue',10)});assert.equal(shown.length,2)
 t+=EMOTE_COOLDOWN;failSend=true;assert(!await ch.send('challenge'));assert.equal(shown.length,2);failSend=false
 const previous=subscription;ch.sync({...ctx,connected:false});assert(!ch.state().ready);assert.equal(stops,1)
 previous.receive({guest:ev('g','cry',300)});assert.equal(shown.length,2)
 ch.sync(ctx);subscription.receive({guest:ev('g','cry',300)});assert.equal(shown.length,2)
 subscription.receive({guest:ev('g','smug',302)});assert.equal(shown.length,3)
 ch.sync({...ctx,room:{...room,guest2:{uid:'n',name:'New'}}})
 subscription.receive({guest2:ev('n','challenge',400)});assert.equal(shown.at(-1).name,'New')
 // An in-flight send must never appear in a room opened later.
 t+=EMOTE_COOLDOWN;let resolve;delayedSend=new Promise(r=>resolve=r)
 const sending=ch.send('wink');ch.reset();ch.sync(ctx);subscription.receive(null);resolve();assert(!await sending);assert.equal(shown.length,4)
 subscription.error();assert(ch.state().failed);assert(!ch.state().ready);assert(!await ch.send('wink'))
 ch.reset();ch.sync({...ctx,seat:2,api:{...api,uid:'n'}});assert(!ch.state().visible)
 console.log('12 WebP assets; initial baseline, room identity, pending/leaving rejection, reaction dedup, cooldown, reconnect, in-flight isolation and permission fallback passed')
})().catch(e=>{console.error(e);process.exitCode=1})
// Evaluate the new rule expressions against local snapshots (not the Firebase emulator).
String.prototype.matches=function(re){return re.test(this)}
const raw=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8')).rules
const r=raw.emotes.$code,s=r.$slot,code='TESTCODE',now=12000
class Snap{
 constructor(v){this.v=v??null}
 val(){return this.v}
 child(k){return new Snap(this.v?.[k])}
 exists(){return this.v!==null}
 isString(){return typeof this.v==='string'}
 isNumber(){return typeof this.v==='number'}
 hasChildren(ks){return ks.every(k=>this.child(k).exists())}
}
function evaluate(expr,{user='h',slot='host',current=null,next=ev(user,'smug',now),roster=room}={}){
 if(typeof expr==='boolean')return expr
 return new Function('auth','data','newData','root','$code','$slot','now','return ('+expr+')')(user?{uid:user}:null,new Snap(current),new Snap(next),new Snap({rooms:{[code]:roster}}),code,slot,now)
}
for(const k of ['host','guest','guest2','guest3']){
 const uid=k==='host'?'h':k==='guest'?'g':k==='guest2'?'n':'x'
 const roster={...room,guest2:{uid:'n',name:'N'},guest3:{uid:'x',name:'X'}}
 assert(evaluate(r['.read'],{user:uid,roster}))
 assert(evaluate(s['.write'],{user:uid,slot:k,roster}))
 assert(!evaluate(s['.write'],{user:'other',slot:k,roster}))
}
assert(!evaluate(r['.read'],{user:'other'}))
assert(!evaluate(r['.read'],{user:null}))
assert(!evaluate(r['.read'],{user:'n'}))
assert(!evaluate(r['.read'],{user:'x'}))
assert(!evaluate(s['.write'],{user:'g',slot:'host'}))
assert(!evaluate(s['.write'],{user:'h',slot:'other'}))
assert(!evaluate(s['.write'],{current:ev('h','wave',now-1999)}))
assert(evaluate(s['.write'],{current:ev('h','wave',now-2000)}))
assert(evaluate(s['.write'],{current:ev('old','wave',now)}))
assert(!evaluate(s['.write'],{next:ev('someone','smug',now)}))
assert(!evaluate(s['.write'],{next:null}))
assert(!evaluate(r['.write'],{next:null}))
assert(evaluate(r['.write'],{next:null,roster:{...room,status:'ended'}}))
assert(!evaluate(r['.write'],{user:'g',next:null,roster:{...room,status:'ended'}}))
for(const id of ids)assert(evaluate(s.sticker['.validate'],{next:id}))
assert(!evaluate(s.sticker['.validate'],{next:'bad'}))
assert(!evaluate(s.at['.validate'],{next:now+1}))
assert(!evaluate(s.at['.validate'],{next:now-5001}))
assert(evaluate(s.at['.validate'],{next:now}))
assert.equal(s.$other['.validate'],false)
console.log('Rule-expression checks: all active seats, pending/leaving/foreign denial, server cooldown, allowed IDs, timestamps and cleanup passed')
