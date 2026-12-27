// A declaration is only shown for an actual GO/STOP decision, not an ordinary win.
function decisionNotice(type,actor,seat,names,go,points,rules=null){
 if(!['go','stop'].includes(type)||!Number.isInteger(actor)||actor<0||actor>=names.length)return null
 const count=type==='go'?Number(go[actor])||1:0
 let benefit=''
 if(type==='go'&&rules?.goBonus){
  const extra=go.length===3&&count>=3&&!rules.goKeepBonus?0:Math.min(count,2)
  benefit='승리 시 '+[extra?'+'+extra+'점':'',count>=3?'×'+2**(count-2):''].filter(Boolean).join(' · ')
 }
 return {type,who:actor===seat?'나':names[actor]||'상대',count,points:Number(points)||0,own:actor===seat,benefit}
}
function decisionBadge(actor,seat,count,element){
 const offset=(actor-seat+count)%count,side=offset===0?'me':offset===1?'ai':'ai2'
 return element(side)?.querySelector?.('.go-badge')||null
}
function createDecisionEffect(element,duration=null){
 let timer=null,finish=null,activeBadge=null
 function cancel(){activeBadge?.classList?.remove('go-count-impact');activeBadge=null;clearTimeout(timer);timer=null;element.hidden=true;element.replaceChildren();const done=finish;finish=null;done?.()}
 function show(notice,{badge=null}={}){
  cancel()
  if(!notice)return Promise.resolve()
  const tier=Math.max(1,Math.min(5,notice.count||1))
  const wrap=document.createElement('div');wrap.className='decision-panel '+notice.type+'-panel'+(notice.type==='go'?' go-tier-'+tier:'')
  const actor=document.createElement('span');actor.className='decision-actor';actor.textContent=notice.who+'의 선언'
  const title=document.createElement('strong');title.className='decision-title';title.textContent=notice.type==='go'?notice.count+' GO!':'STOP!'
  const info=document.createElement('span');info.className='decision-info';info.textContent=notice.type==='go'?notice.count+'고 · 게임 계속'+(notice.benefit?' · '+notice.benefit:''):'스톱 · 이번 판 종료'
  wrap.append(actor,title,info)
  element.replaceChildren(wrap);element.hidden=false
  if(notice.type==='go'){activeBadge=badge;badge?.classList?.add('go-count-impact')}
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  const ms=duration??(notice.type==='go'?(reduced?650:820+tier*65):(reduced?650:1050))
  return new Promise(resolve=>{finish=resolve;timer=setTimeout(cancel,ms)})
 }
 return {show,cancel}
}
if(typeof module!=='undefined')module.exports={decisionNotice,createDecisionEffect,decisionBadge}
