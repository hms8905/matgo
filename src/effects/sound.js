// Existing card and special effects shared by both modes.
function createGameSound(){
 let muted=false,audio=null
 function sound(capture=false){
  if(muted||!audio||audio.state!=='running')return
  const duration=.075,buffer=audio.createBuffer(1,Math.round(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(audio.sampleRate*.012))
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
  filter.type='bandpass';filter.frequency.value=capture?1200:1900;filter.Q.value=.85
  gain.gain.value=.15;src.buffer=buffer;src.connect(filter);filter.connect(gain);gain.connect(audio.destination);src.start()
 }
 function specialSound(bomb){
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
 function unlockAudio(){
  if(muted)return
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
 }
 function toggle(button){muted=!muted;button.textContent=muted?'효과음 꺼짐':'효과음 켜짐';button.setAttribute('aria-pressed',String(!muted));if(!muted){unlockAudio();sound()}}
 return {sound,specialSound,eventSound,unlockAudio,toggle}
}
