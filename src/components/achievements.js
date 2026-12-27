function createAchievementUI({storage,onOpen=()=>true,onClose=()=>{}}={}){
 const store=createAchievements(storage),openButton=document.getElementById('achievements-open')
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
 const button=(text,fn)=>{const b=el('button','',text);b.type='button';b.onclick=fn;return b}
 const dlg=el('dialog','achievement-dialog');dlg.id='achievement-dialog';dlg.setAttribute('aria-labelledby','achievement-title')
 const head=el('div','ach-head'),heading=el('h2','','도전과제');heading.id='achievement-title'
 const total=el('p','ach-total'),headingGroup=el('div');headingGroup.append(heading,total)
 head.append(headingGroup,button('닫기',()=>dlg.close()))
 const tabs=el('div','ach-tabs'),content=el('div','ach-content'),notice=el('p','ach-notice')
 const achievementTab=button('도전과제',()=>{tab='achievements';render()})
 const rewardTab=button('꾸미기',()=>{tab='rewards';render()});tabs.append(achievementTab,rewardTab)
 dlg.append(head,tabs,content,notice);document.body.append(dlg)
 const toast=el('div','ach-toast');toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');document.body.append(toast)
 let tab='achievements',group='전체',pending=[],latest=[],toastTimer,serial=0
 const session=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.floor(performance.now()*1000)
 const apply=s=>{document.body.dataset.hwatuTheme=s.appearance.card;document.body.dataset.tableTheme=s.appearance.table;document.body.dataset.bgTheme=s.appearance.background;openButton.textContent='도전과제 '+Object.keys(s.unlocked).length+'/'+ACHIEVEMENTS.length}
 function render(){
  const s=store.snapshot();apply(s)
  total.textContent=Object.keys(s.unlocked).length+' / '+ACHIEVEMENTS.length+' 달성 · 꾸미기 '+ACHIEVEMENTS.filter(a=>a.reward&&s.unlocked[a.id]).length+'/'+ACHIEVEMENT_REWARDS.length+' 해금'
  achievementTab.setAttribute('aria-pressed',String(tab==='achievements'));rewardTab.setAttribute('aria-pressed',String(tab==='rewards'))
  content.replaceChildren();content.scrollTop=0;notice.textContent=s.saved?'이 브라우저에 저장 · 싱글과 온라인 공통':'저장 불가 · 이 페이지에서만 유지됩니다.'
  if(tab==='achievements'){
   const filters=el('div','ach-filters')
   for(const g of ['전체',...ACHIEVEMENT_GROUPS]){const b=button(g,()=>{group=g;render();content.querySelector('.ach-filters [aria-pressed="true"]')?.focus()});b.setAttribute('aria-pressed',String(g===group));filters.append(b)}
   content.append(filters)
   const list=el('div','ach-grid')
   for(const a of ACHIEVEMENTS.filter(a=>group==='전체'||a.group===group)){
    const unlocked=!!s.unlocked[a.id],n=Math.min(a.target,s.stats[a.metric]||0),item=el('section','ach-item'+(unlocked?' achieved':''))
    const row=el('div','ach-item-head');row.append(el('strong','',a.title),el('span','ach-status',unlocked?'달성':'진행 중'))
    item.append(row,el('p','',a.description))
    const progress=el('progress');progress.max=a.target;progress.value=n;progress.setAttribute('aria-label',a.title+' 진행도 '+n+'/'+a.target)
    const pr=el('div','ach-progress');pr.append(progress,el('span','',n+'/'+a.target));item.append(pr)
    if(a.reward)item.append(el('p','ach-reward-label','보상 · '+ACHIEVEMENT_REWARDS.find(r=>r.id===a.reward).label))
    list.append(item)
   }
   content.append(list)
  }else{
   for(const [kind,title] of [['card','화투패'],['table','게임판'],['background','배경']]){
    const section=el('section','ach-reward-section');section.append(el('h3','',title))
    const row=el('div','ach-rewards')
    for(const r of [{id:'default',kind,label:'기본',detail:'기존 디자인'},...ACHIEVEMENT_REWARDS.filter(r=>r.kind===kind)]){
     const a=ACHIEVEMENTS.find(a=>a.reward===r.id),unlocked=!a||!!s.unlocked[a.id],equipped=s.appearance[kind]===r.id
     const b=button('',()=>{if(store.equip(kind,r.id)){render();content.querySelector('[data-reward="'+kind+'-'+r.id+'"]')?.focus()}});b.className='ach-theme';b.dataset.reward=kind+'-'+r.id;b.disabled=!unlocked;b.setAttribute('aria-pressed',String(equipped))
     const preview=el('span','ach-preview');preview.dataset.kind=kind;preview.dataset.theme=r.id;preview.setAttribute('aria-hidden','true')
     b.append(preview,el('strong','',r.label),el('small','',equipped?'사용 중':unlocked?'선택 가능':'잠금 · '+a.title),el('span','ach-theme-detail',r.detail))
     row.append(b)
    }
    section.append(row);content.append(section)
   }
  }
 }
 openButton.onclick=()=>{if(onOpen()===false)return;tab='achievements';render();dlg.showModal()}
 dlg.addEventListener('close',()=>{onClose();if(!openButton.disabled)openButton.focus()})
 window.addEventListener('storage',ev=>{if(ev.key===ACHIEVEMENT_KEY){if(dlg.open)render();else apply(store.snapshot())}})
 apply(store.snapshot())
 return {dialog:dlg,nextToken:()=> 'single:'+session+':'+(++serial),close:()=>{if(dlg.open)dlg.close()},
  record(r,token){const items=store.record(r,token);pending.push(...items);apply(store.snapshot());return items},
  recordTournament(level,token){const items=store.recordTournament(level,token);pending.push(...items);apply(store.snapshot());return items},
  beginRound(){latest=[]},
  reportNotice(panel){
   if(!latest.length||!panel)return
   const n=el('div','ach-settlement');n.append(el('strong','','도전과제 달성 · '+latest.map(a=>a.title).join(' · ')))
   const rewards=latest.filter(a=>a.reward).map(a=>ACHIEVEMENT_REWARDS.find(r=>r.id===a.reward).label);if(rewards.length)n.append(el('p','','꾸미기 해금 · '+rewards.join(' · ')))
   panel.insertBefore(n,panel.children[1]||null)
  },
  flush(){if(!pending.length)return;const items=pending.splice(0);latest=items;clearTimeout(toastTimer);toast.replaceChildren(el('strong','',items.length===1?'도전과제 달성!':'도전과제 '+items.length+'개 달성!'),el('span','',items.map(a=>a.title).join(' · ')))
   const rewards=items.filter(a=>a.reward).map(a=>ACHIEVEMENT_REWARDS.find(r=>r.id===a.reward).label);if(rewards.length)toast.append(el('small','','새 꾸미기 해금 · '+rewards.join(' · ')))
   toast.classList.add('visible');toastTimer=setTimeout(()=>toast.classList.remove('visible'),5000)
  }}
}
