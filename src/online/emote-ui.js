import {STICKERS,emoteImage,createEmoteChannel,emoteSeat} from './emotes.js?v=39'
export function createEmoteUI({button,panel,grid,mute,bubbles,status,storage}){
 const timers=new Map(),buttons=[],pref='moonlit-emotes-muted'
 let muted=false,tick=null,boardView=null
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
 function positionBubble(item){
  const {el,slot,name,own,caption,role}=item,where=emoteSeat(slot,boardView,own)
  const base=document.getElementById(where.anchor),label=base?.querySelector('strong')||base
  const anchor=label?.getBoundingClientRect(),seat=base?.getBoundingClientRect()
  el.dataset.side=where.side;el.dataset.anchor=where.anchor
  role.textContent=where.role;caption.textContent=name
  const w=el.offsetWidth,h=el.offsetHeight,pad=5
  if(!anchor?.width||!seat?.width||!w||!h){el.hidden=true;return}
  el.hidden=false
  // Attach to the sender's name, not the timing/order of received messages.
  // Clamp within the seat and viewport. The lower seat pops upward.
  const min=Math.max(pad,seat.left),max=Math.min(window.innerWidth-w-pad,seat.right-w)
  const x=Math.max(pad,Math.min(Math.max(min,anchor.left),Math.max(min,max),window.innerWidth-w-pad))
  const top=where.anchor==='me'?anchor.top-h-6:anchor.bottom+4
  const y=Math.max(pad,Math.min(top,window.innerHeight-h-pad))
  el.style.left=x+'px';el.style.top=y+'px'
 }
 function layout(v=boardView){
  if(boardView&&v?.round!==boardView.round)clearAll()
  boardView=v
  for(const item of timers.values()){item.el.hidden=false;positionBubble(item)}
 }
 function showSticker({slot,name,id,own}){
  if(muted&&!own)return
  clearBubble(slot)
  const el=document.createElement('div');el.className='emote-bubble'+(own?' own':'')
  const role=document.createElement('span');role.className='emote-role'
  const caption=document.createElement('strong');caption.className='emote-sender';caption.title=name
  const img=document.createElement('img');img.src=emoteImage(id);img.alt=STICKERS[id]
  el.append(role,caption,img);bubbles.append(el)
  const item={el,slot,name,own,caption,role,timer:setTimeout(()=>clearBubble(slot),2900)}
  timers.set(slot,item);positionBubble(item)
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
 window.addEventListener('resize',()=>{place();layout()})
 return {sync:channel.sync,layout,reset(){channel.reset();clearAll();boardView=null}}
}
