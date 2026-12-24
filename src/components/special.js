function createSpecialPicker({art,describe,getView,getToken,onChoose}){
 const $=id=>document.getElementById(id),dialog=$('special-choice')
 dialog.innerHTML=`
 <div class="special-head"><h2 id="special-title"></h2><button id="special-cancel" type="button" aria-label="특수 규칙 선택 취소">닫기</button></div>
 <p id="special-desc"></p>
 <div id="special-cards" class="special-cards" aria-label="같은 월의 화투패"></div>
 <div id="special-benefits" class="special-benefits"></div>
 <div class="special-options"><button id="special-use" type="button"></button><button id="special-normal" type="button">그냥 내기</button></div>
`
 let choice=null
 function cancel(){choice=null;if(dialog.open)dialog.close()}
 function open(action,selected){
  const v=getView();if(!v||v.phase!=='play'||v.actor!==v.seat||!v.actions.some(a=>a.type===action.type&&a.month===action.month))return
  const group=v.hand.filter(c=>c.m===action.month),bomb=action.type==='bomb'
  if(group.length!==3)return
  choice={action,selected:group.find(c=>c.id===selected?.id)||group.find(c=>c.k==='피')||group[0],token:getToken()}
  $('special-title').textContent=action.month+'월 '+(bomb?'폭탄':'흔들기')
  $('special-desc').textContent=bomb?'같은 월 4장을 한꺼번에 가져올까요?':'같은 월 3장을 공개하고 선택한 패를 낼까요?'
  $('special-benefits').textContent=bomb?(v.won.length===3?'상대 각각 피 1장':'상대 피 1장')+' · 폭탄패 2장 · 승리 시 ×2':'손패 3장 공개 · 승리 시 ×2'
  $('special-use').textContent=bomb?'폭탄 사용':'흔들고 내기'
  const list=$('special-cards')
  function draw(){
   list.replaceChildren()
   for(const c of group){
    const b=document.createElement('button');b.type='button';b.className='choice-card';b.setAttribute('aria-pressed',String(choice.selected===c));b.setAttribute('aria-label',describe(c)+' 선택')
    const im=document.createElement('img');im.src=art(c);im.alt=describe(c);const label=document.createElement('span');label.textContent=choice.selected===c?'선택한 패':'손패'
    b.append(im,label);b.onclick=()=>{choice.selected=c;draw();list.querySelector('[aria-pressed="true"]').focus()};list.append(b)
   }
   if(bomb){const c=v.field.find(c=>c.m===action.month);if(c){const el=document.createElement('div');el.className='choice-card field-choice';const im=document.createElement('img');im.src=art(c);im.alt=describe(c);const label=document.createElement('span');label.textContent='바닥패';el.append(im,label);list.append(el)}}
  }
  draw();if(!dialog.open)dialog.showModal()
 }
 function select(use){const pending=choice;cancel();if(!pending||getToken()!==pending.token)return;onChoose(use?{...pending.action,cardId:pending.selected.id}:{type:'card',id:pending.selected.id})}
 $('special-use').onclick=()=>select(true);$('special-normal').onclick=()=>select(false);$('special-cancel').onclick=cancel;dialog.addEventListener('cancel',()=>{choice=null})
 return {open,cancel}
}
