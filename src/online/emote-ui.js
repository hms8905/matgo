import {STICKERS,emoteImage,createEmoteChannel} from './emotes.js?v=38'
export function createEmoteUI({button,panel,grid,mute,bubbles,status,storage}){
 const timers=new Map(),buttons=[],pref='moonlit-emotes-muted'
 let muted=false,tick=null
 try{muted=storage?.getItem(pref)==='1'}catch{}
 function clearBubble(slot){
  const old=timers.get(slot)
  if(old){clearTimeout(old.timer);old.el.remove();timers.delete(slot)}
 }
 function clearAll(){for(const slot of timers.keys())clearBubble(slot)}
 const close=focus=>{panel.hidden=true;button.setAttribute('aria-expanded','false');if(focus&&!button.hidden&&!button.disabled)button.focus()}
 function place(){
  if(panel.hidden)return
  const r=button.getBoundingClientRect(),w=panel.offsetWidth,h=panel.offsetHeight,pad=8
  const left=Math.max(pad,Math.min(r.left,window.innerWidth-w-pad))
  const top=r.bottom+h+pad<=window.innerHeight?r.bottom+5:Math.max(pad,r.top-h-5)
  panel.style.left=left+'px';panel.style.top=top+'px'
 }
 function showSticker({slot,name,id,own}){
  if(muted&&!own)return
  clearBubble(slot)
  const el=document.createElement('div');el.className='emote-bubble'+(own?' own':'')
  const img=document.createElement('img');img.src=emoteImage(id);img.alt=STICKERS[id]
  const caption=document.createElement('span');caption.textContent=own?'나':name
  el.append(img,caption);bubbles.append(el)
  timers.set(slot,{el,own,timer:setTimeout(()=>clearBubble(slot),2100)})
 }
 function update(s){
  button.hidden=!s.visible;button.disabled=!s.ready
  button.title=s.failed?'Firebase 이모티콘 규칙 게시 후 사용할 수 있습니다.':s.ready?'캐릭터 이모티콘 보내기':'이모티콘 연결 중'
  if(!s.visible||!s.ready){close(false);clearAll()}
  for(const b of buttons)b.disabled=!s.ready||s.sending||s.remaining>0
  if(tick){clearTimeout(tick);tick=null}
  if(s.ready&&!s.sending&&s.remaining>0)tick=setTimeout(()=>update(channel.state()),s.remaining+5)
  status.textContent=s.sending?'전송 중…':s.remaining>0?'잠시 후 다시 보낼 수 있어요.':'이모티콘을 선택하면 바로 전송됩니다.'
 }
 const channel=createEmoteChannel({onSticker:showSticker,onState:update})
 for(const [id,label] of Object.entries(STICKERS)){
  const b=document.createElement('button');b.type='button';b.title=label
  const img=document.createElement('img');img.src=emoteImage(id);img.alt='';img.draggable=false
  const t=document.createElement('span');t.textContent=label
  b.append(img,t);b.addEventListener('click',async()=>{
   close(true)
   if(!await channel.send(id)&&channel.state().ready)button.title='전송하지 못했어요. 잠시 후 다시 시도해 주세요.'
  });grid.append(b);buttons.push(b)
 }
 const setMute=()=>{mute.setAttribute('aria-pressed',String(muted));mute.textContent=muted?'상대 이모티콘 꺼짐':'상대 이모티콘 켜짐'}
 mute.addEventListener('click',()=>{muted=!muted;try{storage?.setItem(pref,muted?'1':'0')}catch{}setMute();if(muted)for(const [slot,x] of timers)if(!x.own)clearBubble(slot)})
 setMute()
 button.addEventListener('click',()=>{
  if(!panel.hidden){close(false);return}
  panel.hidden=false;button.setAttribute('aria-expanded','true');update(channel.state());place()
  ;(buttons.find(b=>!b.disabled)||mute).focus()
 })
 document.addEventListener('pointerdown',ev=>{if(!panel.hidden&&!panel.contains(ev.target)&&!button.contains(ev.target))close(false)})
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!panel.hidden){ev.preventDefault();close(true)}})
 window.addEventListener('resize',place)
 return {sync:channel.sync,reset(){channel.reset();clearAll()}}
}
