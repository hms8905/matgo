// A declaration is only shown for an actual GO/STOP decision, not an ordinary win.
function decisionNotice(type,actor,seat,names,go,points){
 if(!['go','stop'].includes(type)||!Number.isInteger(actor)||actor<0||actor>=names.length)return null
 return {type,who:actor===seat?'나':names[actor]||'상대',count:type==='go'?Number(go[actor])||1:0,points:Number(points)||0,own:actor===seat}
}
function createDecisionEffect(element,duration=1450){
 let timer=null,finish=null
 function cancel(){clearTimeout(timer);timer=null;element.hidden=true;element.replaceChildren();const done=finish;finish=null;done?.()}
 function show(notice){
  cancel()
  if(!notice)return Promise.resolve()
  const wrap=document.createElement('div');wrap.className='decision-panel '+notice.type+'-panel'
  const actor=document.createElement('span');actor.className='decision-actor';actor.textContent=notice.who+'의 선언'
  const title=document.createElement('strong');title.className='decision-title';title.textContent=notice.type==='go'?notice.count+' GO!':'STOP!'
  const info=document.createElement('span');info.className='decision-info';info.textContent=notice.type==='go'?notice.count+'고 · 게임 계속':'스톱 · 이번 판 종료'
  wrap.append(actor,title,info)
  element.replaceChildren(wrap);element.hidden=false
  return new Promise(resolve=>{finish=resolve;timer=setTimeout(cancel,duration)})
 }
 return {show,cancel}
}
if(typeof module!=='undefined')module.exports={decisionNotice,createDecisionEffect}
