const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/effects/sound.js'),'utf8')
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve()}
function rig({legacy=false}={}){
 let now=1000,initial='running',resumeMode='resolve'
 const contexts=[],hits=[]
 function target(){const listeners=new Map();return{
  addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn)},
  emit(type,props={}){for(const handler of listeners.get(type)||[])handler({type,isTrusted:true,...props})}
 }}
 const doc=Object.assign(target(),{hidden:false}),win=target()
 class Context{
  constructor(){Object.assign(this,target());this.state=initial;this.sampleRate=8000;this.currentTime=10;this.destination={};this.resumes=0;this.closed=0;this.pending=[];contexts.push(this)}
  change(state){this.state=state;this.emit('statechange')}
  resume(){
   this.resumes++
   if(resumeMode==='reject')return Promise.reject(Error('autoplay blocked'))
   if(resumeMode==='pending')return new Promise(resolve=>this.pending.push(resolve))
   this.state='running';return Promise.resolve()
  }
  finish(){this.state='running';for(const resolve of this.pending.splice(0))resolve();this.emit('statechange')}
  close(){this.closed++;this.state='closed';return Promise.resolve()}
  createBuffer(){return {getChannelData:()=>new Float32Array(1000)}}
  createBiquadFilter(){return {frequency:{},Q:{},connect(){}}}
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}
  createBufferSource(){return {connect(){},start:()=>hits.push(this)}}
  createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start:()=>hits.push(this),stop(){}}}
 }
 win[legacy?'webkitAudioContext':'AudioContext']=Context
 const sound=vm.runInNewContext(source+'\ncreateGameSound()',{window:win,document:doc,Date:{now:()=>now}})
 return {sound,contexts,hits,doc,win,gesture:(type='touchend',props)=>doc.emit(type,props),
  hide(){doc.hidden=true;doc.emit('visibilitychange')},
  show(){doc.hidden=false;doc.emit('visibilitychange')},
  tick(ms){now+=ms},setInitial(v){initial=v},setResume(v){resumeMode=v}}
}
;(async()=>{
 // Foreground notifications cannot bypass autoplay or construct an audio context.
 const r=rig();r.win.emit('pageshow');r.win.emit('focus');r.show();r.sound.sound();r.gesture('click',{isTrusted:false})
 assert.equal(r.contexts.length,0);assert.equal(r.hits.length,0)
 r.gesture();const a=r.contexts[0];r.sound.impactSound('match');assert.equal(r.contexts.length,1);assert.equal(r.hits.length,2)
 // OS suspends the context while the browser is backgrounded.
 r.hide();a.change('suspended');r.sound.sound();r.gesture();assert.equal(a.resumes,0);assert.equal(r.hits.length,2)
 r.show();await flush();assert.equal(a.state,'running');assert.equal(a.resumes,1);r.sound.sound();assert.equal(r.hits.length,3)
 // Safari interrupted, BFCache restoration and focus-only return.
 r.win.emit('pagehide');a.change('interrupted');assert.equal(a.resumes,1);r.win.emit('pageshow');await flush();assert.equal(a.resumes,2)
 r.sound.eventSound('sale');assert.equal(r.hits.length,4)
 r.hide();a.change('suspended');r.doc.hidden=false;r.win.emit('focus');await flush();assert.equal(a.resumes,3)
 r.doc.emit('freeze');a.change('interrupted');r.doc.emit('resume');await flush();assert.equal(a.resumes,4)
 // A closed context cannot be resumed; the first gesture recreates it.
 r.hide();a.change('closed');r.show();assert.equal(r.contexts.length,1);r.gesture('click');r.sound.sound();assert.equal(r.contexts.length,2);assert.equal(r.hits.at(-1),r.contexts[1])
 // No automatic recovery or context creation while explicitly muted.
 const button={setAttribute(k,v){this[k]=v}};r.sound.toggle(button);const b=r.contexts[1]
 assert.equal(button['aria-pressed'],'false');r.hide();b.change('suspended');r.show();r.gesture();r.sound.sound();assert.equal(b.resumes,0)
 r.sound.toggle(button);await flush();assert.equal(button['aria-pressed'],'true');assert.equal(b.resumes,1);assert.equal(r.hits.at(-1),b)
 // A pending lifecycle resume must never block a trusted gesture retry.
 const p=rig({legacy:true});p.gesture();const c=p.contexts[0];p.hide();c.change('interrupted');p.setResume('pending');p.show();assert.equal(c.resumes,1)
 p.gesture('pointerup');assert.equal(c.resumes,2)
 p.sound.sound();p.sound.impactSound('ttadak');assert.equal(p.hits.length,0);p.tick(30);c.finish();await flush();assert.equal(p.hits.length,4,'only the newest brief cue may wait')
 // No stale replay on mute, repeated background, or a long pending promise.
 p.hide();c.change('suspended');p.show();p.sound.sound();p.sound.toggle(button);c.finish();await flush();assert.equal(p.hits.length,4)
 p.sound.toggle(button);assert.equal(p.hits.length,5)
 p.hide();c.change('suspended');p.show();p.sound.sound();p.tick(300);c.finish();await flush();assert.equal(p.hits.length,5)
 p.hide();c.change('suspended');p.show();p.sound.sound();p.hide();p.show();c.finish();await flush();assert.equal(p.hits.length,5)
 // A rejected or stalled gesture resume is recoverable without infinite
 // background retries or repeatedly creating contexts.
 const q=rig();q.gesture();const d=q.contexts[0]
 q.hide();d.change('suspended');q.setResume('reject');q.show();await flush();q.gesture();await flush()
 q.tick(300);q.setResume('resolve');q.gesture();assert.equal(d.closed,1);assert.equal(q.contexts.length,2);q.sound.sound();assert.equal(q.hits.length,1)
 const stalled=rig();stalled.setInitial('suspended');stalled.setResume('pending');stalled.gesture()
 stalled.tick(1100);stalled.gesture();assert.equal(stalled.contexts.length,2);assert.equal(stalled.contexts[0].closed,1)
 stalled.tick(3000);stalled.gesture();assert.equal(stalled.contexts.length,2,'bounded context replacement')
 // A mobile context may report running even though its clock is frozen.
 const frozen=rig();frozen.gesture();const old=frozen.contexts[0]
 frozen.hide();frozen.show();frozen.tick(700);frozen.gesture()
 assert.equal(old.closed,1);assert.equal(frozen.contexts.length,2)
 const healthy=rig();healthy.gesture();healthy.hide();healthy.show();healthy.tick(700)
 healthy.contexts[0].currentTime+=.7;healthy.gesture()
 assert.equal(healthy.contexts.length,1,'healthy running context must not be replaced')
 // Both entry points load the same versioned recovery module.
 for(const html of ['index.html','online.html'])assert.match(fs.readFileSync(require('node:path').join(__dirname,'..',html),'utf8'),/src\/effects\/sound\.js\?v=48/)
 console.log('Mobile audio: autoplay gating, visibility/focus/page restore, interrupted/closed, mute, retry/rebuild, stale cue suppression, both modes passed')
})().catch(err=>{console.error(err);process.exitCode=1})
