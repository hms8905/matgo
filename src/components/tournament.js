function createTournamentUI(tour,catalog,{onPlay,onCreate,onAbandon,onClose,onModeSelect,onOpen=()=>true}={}){
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
 const button=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b}
 const name=id=>id===TOURNAMENT_HUMAN?'나':catalog[id]?.short||'미정'
 const dlg=el('dialog','tournament-dialog');dlg.id='tournament-dialog';dlg.setAttribute('aria-labelledby','tournament-title')
 const head=el('div','tour-head'),label=el('div'),title=el('h2','','달빛 토너먼트');title.id='tournament-title'
 const sub=el('p','tour-sub');label.append(title,sub)
 const close=button('닫기',()=>dlg.close());head.append(label,close)
 const content=el('div','tour-content'),foot=el('div','tour-footer');dlg.append(head,content,foot);document.body.append(dlg)
 let mandatory=false,playing=false
 const openButton=document.getElementById('tournament-open')
 function render(){
  const state=tour.state,active=tour.active,champion=tour.champion,level=state?.rules.difficulty??1
  close.hidden=mandatory;content.replaceChildren();foot.replaceChildren()
  sub.textContent=state?['하수','중수','고수'][level]+' · '+state.rules.target+'점부터 고/스톱 · 조커 '+state.rules.jokerCount+'장':'8인 맞고 · 8강부터 결승까지'
  const help=el('p','tour-help','대결마다 100P로 시작 · 2승 선취 또는 상대 0P 시 진출 · 나가리는 재경기')
  if(!state||champion){
   if(champion){
    const summary=el('div','tour-finale'+(champion===TOURNAMENT_HUMAN?' champion':''))
    summary.append(el('span','tour-trophy',champion===TOURNAMENT_HUMAN?'🏆':'☾'),el('strong','',champion===TOURNAMENT_HUMAN?'토너먼트 우승!':name(champion)+' 우승'))
    if(champion!==TOURNAMENT_HUMAN){
     const loss=state.rounds.flat().find(m=>m.players.includes(TOURNAMENT_HUMAN)&&m.winner&&m.winner!==TOURNAMENT_HUMAN)
     summary.append(el('span','',loss?TOURNAMENT_STAGES[loss.stage]+'에서 아쉽게 탈락했어요.':'대회 종료'))
    }else summary.append(el('span','','8강부터 결승까지 모든 대결에서 승리했어요.'))
    content.append(summary)
   }else{
    const intro=el('div','tour-intro');intro.append(el('strong','','달빛의 최강자에 도전하세요'),el('p','','10명의 라이벌 중 7명이 무작위 참가합니다. 대회는 일반 맞고의 현재 규칙으로 진행하며, 완료한 판까지 저장됩니다.'))
    content.append(intro)
   }
  }else if(active){
   const p=active.players.indexOf(TOURNAMENT_HUMAN),opponent=active.players[1-p]
   const summary=el('div','tour-next')
   const img=el('img');img.src=catalog[opponent].art.neutral;img.alt=''
   const info=el('div');info.append(el('span','tour-stage',TOURNAMENT_STAGES[active.stage]+' · 내 대결'),el('strong','',name(opponent)),el('small','',catalog[opponent].strategyLabel+' · '+active.score[p]+' : '+active.score[1-p]+' · 나 '+active.balance[p]+'P'))
   summary.append(img,info);content.append(summary)
  }
  content.append(help)
  if(state){
   const bracket=el('div','tour-bracket')
   for(let k=0;k<3;k++){
    const col=el('section','tour-column tour-column-'+k)
    col.append(el('h3','',TOURNAMENT_STAGES[k]))
    const matches=el('div','tour-matches')
    for(const m of state.rounds[k]){
     const human=m.players.includes(TOURNAMENT_HUMAN),ready=m.players.every(Boolean)
     const card=el('div','tour-match'+(active?.id===m.id?' current':'')+(human?' player-match':''))
     card.setAttribute('aria-label',TOURNAMENT_STAGES[k]+' '+(m.index+1)+'경기')
     m.players.forEach((p,i)=>{
      const row=el('div','tour-player'+(p&&p===m.winner?' winner':'')+(p===TOURNAMENT_HUMAN?' you':''))
      const avatar=el(p&&p!==TOURNAMENT_HUMAN?'img':'span','tour-avatar')
      if(p&&p!==TOURNAMENT_HUMAN){avatar.src=catalog[p].art.neutral;avatar.alt='';avatar.loading='lazy'}
      else avatar.textContent=p?'나':'—'
      row.append(avatar,el('span','tour-name',name(p)),el('b','tour-score',ready?String(m.score[i]):'–'))
      if(p&&m.winner===p)row.append(el('span','tour-win','승'))
      card.append(row)
     })
     const status=m.winner?(m.reason==='points'?'포인트 승리':'2승 선취')+(m.draws?' · 무승부 '+m.draws:''):active?.id===m.id?'내 대결':ready?'대기 중':'진출자 대기'
     card.append(el('small','tour-match-note',status));matches.append(card)
    }
    col.append(matches);bracket.append(col)
   }
   content.append(bracket)
  }
  if(tour.error){const note=el('p','tour-error',tour.error);note.setAttribute('role','alert');content.append(note)}
  if(!tour.saved&&state)content.append(el('p','tour-error','브라우저 저장 불가 · 창을 닫으면 대회 진행이 사라집니다.'))
  const abandon=()=>{if(confirm('진행 중인 대회를 포기할까요? 완료한 기존 도전과제는 유지됩니다.')){onAbandon();playing=false;mandatory=true;render()}}
  if(active){
   const b=button(playing?'경기로 돌아가기':TOURNAMENT_STAGES[active.stage]+' 경기 시작',()=>{dlg.close();onPlay(active.id)},'tour-primary')
   foot.append(b)
   foot.append(button('대회 포기',abandon,'tour-secondary'))
  }else if(state&&!champion){
   foot.append(button('AI 대결 계속',()=>{tour.progress();render()},'tour-primary'),button('대회 포기',abandon,'tour-secondary'))
  }else{
   const select=el('select','tour-difficulty');select.id='tournament-level'
   for(const [i,t] of ['하수','중수','고수'].entries())select.add(new Option(t,String(i)))
   select.value=String(level)
   const l=el('label','tour-level','난이도 ');l.htmlFor=select.id;l.append(select)
   foot.append(l,button(champion?'새 토너먼트':'대진표 추첨',()=>createNew(Number(select.value)),'tour-primary'))
  }
  const modeButton=button('싱글 모드 선택',onModeSelect,'tour-exit');modeButton.setAttribute('aria-haspopup','dialog');modeButton.setAttribute('aria-controls','single-mode-dialog');foot.append(modeButton)
  const online=el('a','online-link tour-online','온라인 대전');online.href='online.html?v=48';foot.append(online)
 }
 function createNew(level){onCreate(level);playing=false;mandatory=true;render()}
 function open({required=false,inPlay=false}={}){
  if(!required&&onOpen()===false)return false
  mandatory=required;playing=inPlay;render();if(!dlg.open)dlg.showModal();return true
 }
 dlg.addEventListener('cancel',e=>{if(mandatory)e.preventDefault()})
 dlg.addEventListener('close',()=>onClose?.())
 openButton.onclick=()=>open({inPlay:true})
 return {dialog:dlg,open,render}
}

