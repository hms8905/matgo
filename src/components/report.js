function pointReport(){
 const $=id=>document.getElementById(id)
 const signed=n=>(n>0?'+':'')+n+'P'
 function showPointReport({row=null,mine,count,rows,other="상대",saved=true,next=null,nextLabel="다음 판",reset=null,message=null}){
  const panel=$('history'),box=$('box')
  panel.replaceChildren();panel.classList.add('statement')
  function add(tag,str,cls=''){
   const el=document.createElement(tag);el.className=cls;el.textContent=str;panel.append(el);return el
  }
  function showBalances(before,after){
   const bal=add('div','','settlement-balances')
   for(const [label,prev,next] of [['나',before,after],[other,before===null?null:200-before,200-after]]){
    const item=document.createElement('div'),name=document.createElement('span'),value=document.createElement('strong')
    name.textContent=label+' 보유 포인트';value.textContent=next+'P'
    item.append(name,value)
    if(prev!==null){const diff=document.createElement('small');diff.textContent=prev+'P → '+next+'P';item.append(diff)}
    bal.append(item)
   }
  }
  const names=['승리','패배','무승부']
  if(row){
   panel.append(resultCard(roundResult({winner:row.winner===2?null:row.winner,me:0,names:['나',other],delta:row.delta,round:row.n,final:mine===0||mine===200}),true))
   add('p',row.line)
   if(row.capped)add('p','남은 포인트까지만 정산했어요.')
   showBalances(row.before,row.after)
  }else{
   add('h2','포인트 내역')
   showBalances(null,mine)
  }
  if((mine===0||mine===200))add('h3',(mine?'내가':other+'가')+' 200P를 모아 최종 승리!')
  add('p',count[0]+'승 '+count[1]+'패 '+count[2]+'무'+' · 최종 점수 1점당 1P')
  if(!saved)add('p','현재 창에서만 기록됩니다.')
  if(message)add('p',message,'report-notice')
  if(next)add('button',nextLabel,'continue').onclick=()=>{box.close();next()}
  add('h3','최근 결산 30건')
  if(!rows.length)add('p','첫 판을 마치면 결과가 여기에 남아요.')
  for(const r of rows){
   const d=add('details',''),label=document.createElement('summary')
   label.textContent=r.n+'판  '+(r.kind==='sell'?'광팔기':r.kind==='bonus'?'특수 보상':names[r.winner])+'  '+signed(r.delta)+'   ·   내 잔액 '+r.after+'P'
   const info=document.createElement('p');info.textContent=r.line+(r.capped?' · 잔액 한도 적용':'')
   d.append(label,info)
  }
  if(reset&&!row&&rows.length)add('button','이 상대의 전적과 포인트 초기화','reset').onclick=()=>{
   if(confirm('이 상대와의 전적을 지우고 양쪽 모두 100P로 초기화할까요?')){reset()}
  }
  if(!box.open)box.showModal()
  box.scrollTop=0
 }

 return showPointReport
}

// Three-person statement: show each actual payer and each seat's balance.
// seats: players at the table (3-player single lists 4 balances but seats 3).
function gostopPointReport({row=null,data,names,saved,next,reset,seats=names.length,nextLabel=null,message=null,activeIds=null}){
 const panel=document.getElementById('history'),box=document.getElementById('box')
 panel.replaceChildren();panel.classList.add('statement')
 const add=(tag,text,cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;panel.append(el);return el}
 const signed=n=>(n>0?'+':'')+n+'P'
 const watching=r=>r.spectator===true||r.sitter===0
 if(row){panel.append(resultCard(roundResult({winner:row.winner,me:0,names,spectator:watching(row),delta:row.delta,round:row.n,final:data.balance.includes(0),saleEnded:row.line==='광팔기 · 포인트 소진'}),true));add('p',row.line)}
 else add('h2',seats+'인 포인트 내역')
 const ids=activeIds||names.map((_,i)=>i),balance=add('div','','settlement-balances '+(ids.length===4?'four-balances':'three-balances'))
 for(const i of ids){const name=names[i]
  const item=document.createElement('div'),label=document.createElement('span'),value=document.createElement('strong')
  label.textContent=name;value.textContent=data.balance[i]+'P';item.append(label,value)
  if(row){const diff=document.createElement('small');diff.textContent=row.before[i]+'P → '+row.after[i]+'P';item.append(diff)}
  balance.append(item)
 }
 if(activeIds){const bench=names.map((name,i)=>ids.includes(i)?null:name+' '+data.balance[i]+'P').filter(Boolean);if(bench.length)add('p','대기 AI · '+bench.join(' · '))}
 const describe=(p,labels=names)=>labels[p.payer]+' → '+p.amount+'P'+(p.payer!==p.seat?' ('+labels[p.seat]+' 몫)':'')+(p.factors?.length?' · '+p.factors.join('·'):'')+(p.amount<p.points?' · 잔액 한도':'')
 if(row?.details.length){const ul=add('ul','','payment-list');for(const p of row.details){const li=document.createElement('li');li.textContent=describe(p);ul.append(li)}}
 if(data.balance.includes(0)){const high=Math.max(...ids.map(i=>data.balance[i]));add('h3',ids.filter(i=>data.balance[i]===high).map(i=>names[i]).join('·')+' 최종 승리 · '+high+'P')}
 add('p',data.count[0]+'승 '+data.count[1]+'패 '+data.count[2]+'무'+(seats===4?' · 관전 '+(data.spectated||0):'')+' · 참가자 합계 '+ids.reduce((sum,i)=>sum+data.balance[i],0)+'P')
 if(!saved)add('p','현재 창에서만 기록됩니다.')
 if(message)add('p',message,'report-notice')
 if(next)add('button',nextLabel||(data.balance.includes(0)?'각 100P로 다시 대결':'다음 판'),'continue').onclick=()=>{box.close();next()}
 add('h3','최근 결산 30건')
 for(const r of data.rows){const labels=r.names||names,d=add('details',''),l=document.createElement('summary'),p=document.createElement('p');l.textContent=r.n+'판 · '+(r.kind==='round'&&watching(r)?'관전 · ':'')+(r.kind==='sell'?'광팔기':r.kind==='bonus'?'특수 보상':r.winner===null?'나가리':labels[r.winner]+' 승리')+' · '+signed(r.delta);p.textContent=r.line+(r.details.length?' / '+r.details.map(x=>describe(x,labels)).join(' / '):'');d.append(l,p)}
 if(!row&&data.rows.length&&reset)add('button','고스톱 전적과 포인트 초기화','reset').onclick=()=>{if(confirm('고스톱 기록을 지우고 각각 100P로 초기화할까요?'))reset()}
 if(!box.open)box.showModal();box.scrollTop=0
}
