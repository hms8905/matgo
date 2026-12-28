// Existing card and special effects shared by both modes.
function createGameSound(){
 let muted=false,audio=null,resumeJob=null,gestureAttempt=null,clockProbe=null,rebuilt=false,cueId=0,epoch=0
 const doc=typeof document==='undefined'?null:document
 let backgrounded=!!doc?.hidden
 const visible=()=>!backgrounded&&!doc?.hidden
 // Do not create an AudioContext just because a tab becomes visible. A
 // trusted interaction may still be required by the browser's autoplay policy.
 function discardAudio(){
  const old=audio;audio=null;resumeJob=null;gestureAttempt=null;clockProbe=null;rebuilt=true;epoch++
  try{Promise.resolve(old.close?.()).catch(()=>{})}catch{}
 }
 function resumeAudio(gesture=false){
  if(muted||!visible())return null
  try{
   // Some mobile audio implementations still report "running" after an
   // interruption. If their audio clock is frozen well after foregrounding,
   // refresh the context on a real gesture rather than on a timer.
   if(clockProbe){
    if(audio!==clockProbe.context||audio.state!=='running'||audio.currentTime>clockProbe.time+.005)clockProbe=null
    else if(gesture&&!rebuilt&&Date.now()-clockProbe.at>=500)discardAudio()
   }
   // If a gesture-based resume repeatedly stalls or rejects, treat the
   // existing context as unusable. Replace it only during a later gesture
   // and at most once per interruption, never in a background loop.
   if(gesture&&audio&&audio.state!=='running'&&audio.state!=='closed'&&!rebuilt&&gestureAttempt?.context===audio){
    const elapsed=Date.now()-gestureAttempt.at
    if(elapsed>=1000||(gestureAttempt.failed&&elapsed>=250)){
     discardAudio()
    }
   }
   if(!audio||audio.state==='closed'){
    if(!gesture)return null
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return null
    audio=new Context();resumeJob=null;gestureAttempt=null;epoch++
    const context=audio
    context.addEventListener?.('statechange',()=>{
     if(context!==audio)return
     if(context.state==='running'){gestureAttempt=null;rebuilt=false}
     else if(context.state!=='closed')resumeAudio()
    })
   }
   if(audio.state==='running'){gestureAttempt=null;rebuilt=false;return null}
   const context=audio
   // A resume from focus/pageshow can remain pending under autoplay policy.
   // Never let that pending request block a new trusted touch or click.
   if(!gesture&&resumeJob?.context===context&&Date.now()-resumeJob.at<500)return resumeJob.promise
   if(gesture&&!gestureAttempt)gestureAttempt={context,at:Date.now(),failed:false}
   const attempt=gesture?gestureAttempt:null,job={context,at:Date.now(),promise:null}
   job.promise=Promise.resolve(context.resume()).catch(()=>{if(attempt)attempt.failed=true}).finally(()=>{if(resumeJob===job)resumeJob=null})
   resumeJob=job
   return job.promise
  }catch{return null}
 }
 function unlockAudio(){resumeAudio(true)}
 function hideAudio(){backgrounded=true;epoch++;resumeJob=null;gestureAttempt=null;clockProbe=null;rebuilt=false}
 function restoreAudio(){
  if(doc?.hidden)return
  if(backgrounded&&!muted&&audio?.state==='running')clockProbe={context:audio,time:audio.currentTime,at:Date.now()}
  backgrounded=false;resumeAudio()
 }
 doc?.addEventListener('visibilitychange',()=>doc.hidden?hideAudio():restoreAudio())
 doc?.addEventListener('freeze',hideAudio)
 doc?.addEventListener('resume',restoreAudio)
 window.addEventListener?.('pagehide',hideAudio)
 window.addEventListener?.('pageshow',restoreAudio)
 window.addEventListener?.('focus',restoreAudio)
 // Capture before game handlers, even when the first tap is on a dialog,
 // GO/STOP, navigation, or an online lobby. Touch activation is often on
 // release, so click and touchend/pointerup are deliberate fallbacks.
 const onGesture=event=>{if(event.isTrusted!==false)unlockAudio()}
 for(const type of ['pointerdown','pointerup','touchend','click','keydown'])doc?.addEventListener(type,onGesture,{capture:true,passive:true})
 // At most the newest cue may wait briefly for a resuming context. Never
 // replay a pile of effects after the tab returns or the user mutes it.
 function play(effect,...args){
  if(muted||!visible()||!audio)return
  const id=++cueId,context=audio,token=epoch,at=Date.now()
  if(context.state==='running'){effect(...args);return}
  const pending=resumeAudio()
  if(context.state==='running'){effect(...args);return}
  pending?.then(()=>{
   if(!muted&&visible()&&context===audio&&context.state==='running'&&epoch===token&&cueId===id&&Date.now()-at<=180)effect(...args)
  })
 }
 function sound(capture=false){
  if(muted||!audio||audio.state!=='running')return
  const duration=.075,buffer=audio.createBuffer(1,Math.round(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(audio.sampleRate*.012))
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
  filter.type='bandpass';filter.frequency.value=capture?1200:1900;filter.Q.value=.85
  gain.gain.value=.15;src.buffer=buffer;src.connect(filter);filter.connect(gain);gain.connect(audio.destination);src.start()
 }
 // A short plastic-on-plastic attack plus a dry low-mid body. Each hit
 // is scheduled on contact, not when the deck first starts moving.
 function impactSound(kind='match',origin='deck'){
  if(muted||!audio||audio.state!=='running')return
  const profiles={miss:[.105,1700,260,1],match:[.28,3200,430,1],hand:[.31,3600,360,1],jjok:[.30,3700,570,1],ttadak:[.23,3100,450,2],ppuk:[.36,2350,170,2],recover:[.29,2450,300,2],self:[.29,2700,340,2],last:[.27,2500,290,1],bomb:[.32,1850,130,3]}
  const [volume,frequency,body,hits]=profiles[kind==='match'&&origin==='hand'?'hand':kind]||profiles.match,now=audio.currentTime,ppuk=kind==='ppuk'
  const sr=audio.sampleRate,duration=.055,b=audio.createBuffer(1,Math.ceil(sr*duration),sr),v=b.getChannelData(0)
  for(let i=0;i<v.length;i++){
   const t=i/sr
   v[i]=(Math.random()*2-1)*(Math.exp(-t/.0045)*.75+Math.exp(-t/.015)*.25)
  }
  for(let n=0;n<hits;n++){
   const start=now+n*(ppuk?.025:kind==='bomb'?.049:.064),amp=volume*(n===0?1:ppuk?.58:.75)
   const base=ppuk&&n?body*.66:body,decay=ppuk?.073:.041
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),g=audio.createGain()
   filter.type='bandpass';filter.frequency.value=ppuk&&n?1000:frequency;filter.Q.value=.9;src.buffer=b
   g.gain.setValueAtTime(amp,start);src.connect(filter);filter.connect(g);g.connect(audio.destination);src.start(start)
   const osc=audio.createOscillator(),bodyGain=audio.createGain()
   osc.type='triangle';osc.frequency.setValueAtTime(base,start);osc.frequency.exponentialRampToValueAtTime(base*.53,start+decay*.8)
   bodyGain.gain.setValueAtTime(.0001,start);bodyGain.gain.exponentialRampToValueAtTime(amp*(ppuk?.64:.48),start+.0015);bodyGain.gain.exponentialRampToValueAtTime(.0001,start+decay)
   osc.connect(bodyGain);bodyGain.connect(audio.destination);osc.start(start);osc.stop(start+decay+.003)
  }
 }
 function specialSound(bomb){
  if(bomb){impactSound('bomb');return}
  if(muted||!audio||audio.state!=='running')return
  const now=audio.currentTime
  // Distinct short, synthetic game effects, no external audio assets.
  for(const [index,freq] of (bomb?[110,175,68]:[420,620,820]).entries()){
   const osc=audio.createOscillator(),gain=audio.createGain(),start=now+index*(bomb?.025:.055)
   osc.type=bomb?'triangle':'sine';osc.frequency.setValueAtTime(freq,start);osc.frequency.exponentialRampToValueAtTime(bomb?freq*.45:freq*1.12,start+.13)
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(bomb?.12:.07,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+.18)
   osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+.19)
  }
 }
 // Percussive cues, not music: a falling thud, double click, rising sweep,
 // and short bright accents. They obey the existing mute/unlock setting.
 function eventSound(kind){
  if(kind==='bomb'||kind==='shake'){specialSound(kind==='bomb');return}
  if(muted||!audio||audio.state!=='running')return
  const profiles={
   ppuk:[[0,130,55,.14,.12,'triangle']],recover:[[0,290,520,.10,.07,'sine'],[.08,530,800,.11,.055,'sine']],
   self:[[0,230,480,.12,.08,'triangle'],[.08,460,880,.15,.07,'sine']],
   jjok:[[0,1050,430,.065,.065,'triangle']],ttadak:[[0,780,360,.06,.08,'triangle'],[.085,1100,500,.09,.08,'triangle']],
   sweep:[[0,200,1000,.24,.07,'triangle']],joker:[[0,760,1040,.15,.065,'sine']],
   total:[[0,240,90,.14,.09,'triangle'],[.09,420,920,.20,.07,'sine']],triple:[[0,150,65,.12,.11,'triangle'],[.08,180,75,.12,.09,'triangle'],[.16,240,100,.16,.09,'triangle']],
   steal:[[0,640,250,.09,.065,'triangle'],[.055,800,420,.075,.05,'triangle']],combo:[[0,510,1000,.17,.07,'sine'],[.09,900,1540,.18,.065,'triangle']],progress:[[0,680,950,.11,.05,'sine']],stop:[[0,290,90,.18,.13,'triangle']],
   sale:[[0,900,1200,.12,.06,'sine']],last:[[0,480,780,.11,.07,'sine']],gukjin:[[0,460,710,.10,.055,'sine']],bombdraw:[[0,450,210,.09,.06,'triangle']]
  }
  const now=audio.currentTime
  for(const [offset,startHz,endHz,dur,amp,type] of profiles[kind]||[]){
   const t=now+offset,osc=audio.createOscillator(),gain=audio.createGain()
   osc.type=type;osc.frequency.setValueAtTime(startHz,t);osc.frequency.exponentialRampToValueAtTime(endHz,t+dur)
   gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(amp,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+dur)
   osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+dur+.01)
  }
 }
 // Non-musical compressed thud and pitch sweep; higher GO counts carry
 // greater weight without increasing peak output beyond the card hit.
 function decisionSound(count=1){
  if(muted||!audio||audio.state!=='running')return
  const tier=Math.max(1,Math.min(5,Number(count)||1)),now=audio.currentTime
  const cues=[[0,190+tier*18,70,.12+tier*.012,.11+tier*.012,'triangle'],[.025,430+tier*60,850+tier*110,.12+tier*.016,.065+tier*.006,'sine']]
  if(tier>=3)cues.push([.10,165+tier*10,60,.11,.09,'triangle'])
  for(const [offset,startHz,endHz,dur,amp,type] of cues){
   const t=now+offset,osc=audio.createOscillator(),gain=audio.createGain()
   osc.type=type;osc.frequency.setValueAtTime(startHz,t);osc.frequency.exponentialRampToValueAtTime(endHz,t+dur)
   gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(amp,t+.006);gain.gain.exponentialRampToValueAtTime(.0001,t+dur)
   osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+dur+.01)
  }
 }
 function toggle(button){
  muted=!muted;epoch++;cueId++;resumeJob=null;gestureAttempt=null;clockProbe=null;rebuilt=false
  button.textContent=muted?'효과음 꺼짐':'효과음 켜짐';button.setAttribute('aria-pressed',String(!muted))
  if(!muted){unlockAudio();play(sound)}
 }
 return {sound:(...args)=>play(sound,...args),impactSound:(...args)=>play(impactSound,...args),specialSound:(...args)=>play(specialSound,...args),eventSound:(...args)=>play(eventSound,...args),decisionSound:(...args)=>play(decisionSound,...args),unlockAudio,toggle}
}
