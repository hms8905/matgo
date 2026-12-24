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
 function unlockAudio(){
  if(muted)return
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
 }
 function toggle(button){muted=!muted;button.textContent=muted?'효과음 꺼짐':'효과음 켜짐';button.setAttribute('aria-pressed',String(!muted));if(!muted){unlockAudio();sound()}}
 return {sound,specialSound,unlockAudio,toggle}
}
