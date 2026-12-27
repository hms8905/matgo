function engine(playerCount=2){
 const three=playerCount===3;playerCount=three?3:2
 const array=(fn)=>Array.from({length:playerCount},(_,i)=>fn(i))
 const others=i=>array(j=>j).filter(j=>j!==i)
 const sets=['광 홍단 피 피','새 홍단 피 피','광 홍단 피 피','새 초단 피 피','열끗 초단 피 피','열끗 청단 피 피','열끗 초단 피 피','광 새 피 피','열끗 청단 피 피','열끗 청단 피 피','광 쌍피 피 피','광 열끗 띠 쌍피']
 const jokers=Array.from({length:4},(_,i)=>({m:0,k:'조커',id:48+i}))
 const cards=sets.flatMap((s,i)=>s.split(' ').map((k,j)=>({m:i+1,k,id:i*4+j}))).concat(jokers)
 const defaults={difficulty:1,target:7,jokerCount:0,jokerPip:2,godori:true,red:true,blue:true,grass:true,goBonus:true,piBak:true,piBakZero:true,gwangBak:true,animalBak:true,goBak:true,ppuk:true,shake:true,bomb:true,jjok:true,ttadak:true,sweep:true,nagari:true,nagariChain:true,totalMode:2,totalPoints:7,threePpuk:true,threePpukPoints:7,firstPpuk:true,firstTtadak:true,gukjin:true,jokerSteal:false,leadMode:0}
 if(three)Object.assign(defaults,{target:3,totalMode:1,totalPoints:5,threePpukPoints:3,goKeepBonus:false,piBakLimit:5})
 function remaining(s,i){return s.hand[i].length+(s.credits?.[i]||0)}
 function options(raw={}){
  const o={...defaults}
  for(const k of Object.keys(defaults))if(typeof defaults[k]==='boolean'&&typeof raw[k]==='boolean')o[k]=raw[k]
  for(const [k,allowed] of Object.entries({difficulty:[0,1,2],target:three?[3,5,7]:[5,7,10],jokerCount:[0,1,2,3,4],jokerPip:[2,3],totalMode:[0,1,2],totalPoints:three?[5,7,10]:[7,10],threePpukPoints:three?[3,5,7]:[7,10],leadMode:[0,1,2,3,4]}))if(allowed.includes(Number(raw[k])))o[k]=Number(raw[k])
  if(three&&[4,5].includes(Number(raw.piBakLimit)))o.piBakLimit=Number(raw.piBakLimit)
  return o
 }
 const count=(a,k)=>a.filter(c=>c.k===k).length
 const pip=c=>['피','쌍피','조커'].includes(c.k)
 function score(a,r=defaults){
  let g=count(a,'광'),b=count(a,'새'),t=b+count(a,'열끗'),p=count(a,'피')+2*count(a,'쌍피')+r.jokerPip*count(a,'조커')
  let ribbons=['홍단','청단','초단'].map(k=>count(a,k)),n=count(a,'띠')+ribbons.reduce((n,x)=>n+x,0)
  let total=[0,0,0,a.some(c=>c.m===12&&c.k==='광')?2:3,4,15][g]+Math.max(0,t-4)+Math.max(0,n-4)+Math.max(0,p-9)+(b===3&&r.godori?5:0)+3*ribbons.filter((x,i)=>x===3&&r[['red','blue','grass'][i]]).length
  return {total,g,t,r:n,p}
 }
 function deal(raw,starter=0,carry=0,prepared=null){
  const rules=options(raw)
  let d=cards.slice(0,48+rules.jokerCount)
  for(let i=d.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[d[i],d[j]]=[d[j],d[i]]}
  let field=[],initial=[]
  while(field.length<(three?6:8)){const c=d.shift();(c.m?field:initial).push(c)}
  let hand=array(()=>d.splice(0,three?7:10))
  if(prepared){if(!three)throw Error("3-seat prepared deal required");({field,initial,hand,d}=prepared)}
  const totals=a=>Array.from({length:12},(_,i)=>i+1).filter(m=>a.filter(c=>c.m===m).length===4)
  const ft=totals(field),ht=hand.map(totals)
  if((three&&(ft.length||ht.filter(a=>a.length).length>1))||!rules.totalMode&&(ft.length||ht.some(a=>a.length))){if(prepared)throw Error("invalid prepared deal");return deal(rules,starter,carry)}
  const s={rules,field,hand,d,won:array(i=>i===starter?initial:[]),go:array(()=>0),last:array(()=>rules.target-1),turn:starter,starter,carry:rules.nagari?carry:0,phase:'play',pending:null,played:null,ppukOwners:{},ppukBonuses:{},shakes:array(()=>[]),bombs:array(()=>[]),credits:array(()=>0),turns:array(()=>0),ppuks:array(()=>0),streak:array(()=>0),bonuses:[],totalMultiplier:array(()=>0),gukjinChosen:false,log:[],events:[],result:''}
  if(rules.ppuk)for(let m=1;m<=12;m++)if(field.filter(c=>c.m===m).length===3)s.ppukOwners[m]=-1
  if(rules.totalMode){
   if(ft.length||ht.every(a=>a.length)){finish(s,null);s.result='총통 나가리';return s}
   const i=ht.findIndex(a=>a.length)
   if(i>=0){s.totalOwner=i;s.totalMonth=ht[i][0];if(rules.totalMode===1)finishFixed(s,i,rules.totalPoints,'총통');else s.phase='total'}
  }
  return s
 }
 const value=c=>({광:6,새:4,열끗:3,피:1,쌍피:2.5,조커:9}[c.k]||3.2)
 function special(s){
  if(s.phase!=='play')return []
  const i=s.turn,result=[],hand=s.hand[i],shakes=s.shakes?.[i]||[]
  for(let m=1;m<=12;m++){
   if(hand.filter(c=>c.m===m).length!==3)continue
   const onField=s.field.filter(c=>c.m===m).length
   if(s.rules.shake&&!onField&&!shakes.includes(m))result.push({type:'shake',month:m})
   if(s.rules.bomb&&onField===1)result.push({type:'bomb',month:m})
  }
  if(s.credits?.[i]>0)result.push({type:'bomb-draw'})
  return result
 }
 function specialForCard(s,c){
  if(!c||!s.hand[s.turn].includes(c))return null
  return special(s).find(a=>a.month===c.m)||null
 }
 // Private engine state -> detached, whitelisted AI observation.
 // No opponent cards, deck/order, logs, or reference to the live state.
 const copyCard=c=>({id:c.id,m:c.m,k:c.k})
 const copyCards=a=>a.map(copyCard)
 function freezeView(x){
  if(x&&typeof x==='object'){for(const v of Object.values(x))freezeView(v);Object.freeze(x)}
  return x
 }
 // Bounded public round history, indexed by stable identity outside the engine.
 // Never record undealt cards, hand cards, deck order, or card IDs.
 const historyKeys=['g','t','r','p','birds','red','blue','grass','go','stop']
 const cleanHistory=a=>Array.isArray(a)?a.slice(-8).map(row=>Object.fromEntries(historyKeys.map(k=>[k,Math.max(0,Math.min(100,Math.floor(Number(row?.[k])||0)))]))):[]
 function setPublicHistory(s,memory={},ids=array(i=>i)){
  s.publicHistory=array(i=>cleanHistory(memory[ids[i]]))
 }
 function rememberPublicRound(s,memory,ids=array(i=>i)){
  if(s.phase!=='end'||s.publicRemembered||s.saleEnded||s.settlement?.label==='기권')return false
  s.publicRemembered=true
  for(let i=0;i<playerCount;i++){
   const {g,t,r,p}=score(s.won[i],s.rules),a=s.won[i]
   memory[ids[i]]=cleanHistory([...(memory[ids[i]]||[]),{g,t,r,p,birds:count(a,'새'),red:count(a,'홍단'),blue:count(a,'청단'),grass:count(a,'초단'),go:s.go[i]||0,stop:s.publicStops?.[i]||0}])
  }
  return true
 }
 function aiView(s){
  const i=s.turn
  return freezeView({
   turn:i,phase:s.phase,rules:Object.fromEntries(Object.keys(defaults).map(k=>[k,s.rules[k]])),
   ownHand:copyCards(s.hand[i]),remaining:array(j=>remaining(s,j)),
   field:copyCards(s.field),won:s.won.map(copyCards),
   actions:special(s).map(a=>({...a})),
   ppukOwners:{...s.ppukOwners},
   ppukBonuses:Object.fromEntries(Object.entries(s.ppukBonuses||{}).map(([m,a])=>[m,copyCards(a)])),
   drawBonuses:copyCards(s.drawBonuses||[]),
   go:s.go.slice(),carry:s.carry,
   shakes:array(j=>(s.shakes?.[j]||[]).slice()),bombs:array(j=>(s.bombs?.[j]||[]).slice()),
   totalMultiplier:array(j=>s.totalMultiplier?.[j]||0),totalMonth:s.totalMonth,history:array(j=>cleanHistory(s.publicHistory?.[j]))
  })
 }
 function middleAI(s){
  const choices=s.actions,bomb=choices.find(x=>x.type==='bomb'),shake=choices.find(x=>x.type==='shake')
  if(bomb)return bomb
  if(shake)return {...shake,cardId:s.ownHand.filter(c=>c.m===shake.month).sort((a,b)=>value(a)-value(b))[0].id}
  if(!s.ownHand.length)return choices.find(x=>x.type==='bomb-draw')

  const rank=c=>{
   if(!c.m)return 100
   let a=s.field.filter(x=>x.m===c.m)
   return a.length?10+value(c)+Math.max(...a.map(value))+(a.length===3?12:0)+(s.ppukOwners?.[c.m]===s.turn?5:0):-value(c)
  }
  return s.ownHand.slice().sort((a,b)=>rank(b)-rank(a))[0]
 }
 // Difficulty changes decisions only. High AI uses public cards and its own hand;
 // the opponent's hidden cards and the draw pile's order are never inspected.
 // Personality does not affect the deal or rules. These are preferences in
 // evaluating *public* cards and the acting player's own hand, not knowledge.
 const styles=Object.freeze({
  yuna:{pip:1.5,ribbon:.7,bright:.15,animal:.2,set:.1,deny:.48,steal:1.15,bomb:1,shake:1,risk:.8,goMatches:2,goCards:4,maxGo:1,join:0},
  kai:{pip:.3,ribbon:.3,bright:.35,animal:.35,set:.5,deny:1.1,steal:1,bomb:.9,shake:.8,risk:.65,goMatches:2,goCards:4,maxGo:1,join:.2},
  mira:{pip:.2,ribbon:.15,bright:.3,animal:.2,set:.2,deny:.25,steal:1.35,bomb:1.45,shake:2.4,risk:1.25,goMatches:1,goCards:3,maxGo:3,join:-.8},
  seorin:{pip:.25,ribbon:.15,bright:1,animal:.1,set:.15,deny:1.65,steal:.9,bomb:.7,shake:.25,risk:.3,goMatches:3,goCards:5,maxGo:0,join:1},
  ren:{pip:.15,ribbon:1.1,bright:.4,animal:1.15,set:2.8,deny:.5,steal:.9,bomb:.9,shake:1.2,risk:.95,goMatches:2,goCards:4,maxGo:2,join:.1},
  leon:{pip:.45,ribbon:.25,bright:.55,animal:.5,set:.4,deny:.3,steal:1.2,bomb:1.25,shake:1.6,risk:2.15,goMatches:1,goCards:1,maxGo:5,join:-1.4},
  luna:{pip:.2,ribbon:.2,bright:6.5,animal:.2,set:.2,deny:.65,steal:.8,bomb:1,shake:.9,risk:.75,goMatches:2,goCards:3,maxGo:2,join:.3,denyBright:3},
  sia:{pip:.5,ribbon:.45,bright:.5,animal:.45,set:.65,deny:.8,steal:1.1,bomb:1,shake:1,risk:.8,goMatches:2,goCards:3,maxGo:1,join:.45,memory:true},
  jet:{pip:.6,ribbon:.5,bright:.55,animal:.4,set:.6,deny:.8,steal:1,bomb:.9,shake:1.2,risk:1.1,goMatches:1,goCards:3,maxGo:2,join:0},
  arin:{pip:.5,ribbon:.5,bright:.55,animal:.45,set:.7,deny:.9,steal:1,bomb:1,shake:1,risk:.9,goMatches:2,goCards:3,maxGo:2,join:.15}
 })
 const strategyFor=id=>Object.hasOwn(styles,id)?styles[id]:null
 // New profiles use only the detached observation. Old five profiles keep
 // their original weights and random-call sequence.
 function decisionStyle(v,id,level,random){
  const base=strategyFor(id)
  if(id==='sia')return {...base,drawWeight:level===2?.76:.52,ppukRisk:level===2?2.5:1.65,recover:level===2?1.9:1.3}
  if(id==='jet'){
   const own=score(v.won[v.turn],v.rules)
   const danger=Math.max(...others(v.turn).map(j=>score(v.won[j],v.rules).total))
   // Pick among plausible priorities, not arbitrary card swaps. High AI
   // switches to denial when trailing; randomness only changes the style.
   const mode=level===2&&danger>own.total+1?2:random?Math.floor(random()*3):(v.remaining[v.turn]+own.total)%3
   return {...base,...([{pip:2.7,steal:1.5,deny:.45},{ribbon:1.65,animal:1.5,set:2.5,deny:.55},{bright:1.5,deny:1.85,shake:.6}][mode])}
  }
  if(id==='arin'){
   const rows=others(v.turn).flatMap(j=>v.history[j]||[])
   if(rows.length<2)return base
   const totals=Object.fromEntries(historyKeys.map(k=>[k,rows.reduce((n,h)=>n+h[k],0)]))
   // Normalize by card-category supply, not the raw count of common pi.
   const norm=[totals.g/5,totals.t/9,totals.r/10,totals.p/(26+v.rules.jokerCount*v.rules.jokerPip)]
   const best=norm.indexOf(Math.max(...norm)),counter=norm.map((_,i)=>i===best?(level===2?5:3):0)
   const goRate=totals.go/Math.max(1,totals.go+totals.stop)
   const setKeys=['birds','red','blue','grass'],enabled=[v.rules.godori,v.rules.red,v.rules.blue,v.rules.grass]
   const counterSets=setKeys.map((k,i)=>enabled[i]&&totals[k]/rows.length>=1.5?(level===2?3:1.8):0)
   return {...base,counter,counterSets,risk:Math.max(.5,1.2-goRate*.7),deny:1.2}
  }
  return base
 }
 function opponentProgress(a,r,style){
  const base=progress(a,r)
  if(!style?.counter&&!style?.denyBright)return base
  const {g,t,r:n,p}=score(a,r),w=style.counter||[0,0,0,0]
  const sets=style.counterSets||[0,0,0,0]
  return base+g*(w[0]+(style.denyBright||0))+t*w[1]+n*w[2]+p*w[3]+['새','홍단','청단','초단'].reduce((v,k,i)=>v+count(a,k)*sets[i],0)
 }

 // Extra utility: pip and ribbon collections, bright/animal progress, named sets.
 // Rules disabled by the player are not scored as possible combinations.
 function strategicProgress(a,r,style){
  const base=progress(a,r)
  if(!style)return base
  const x=score(a,r),combo=n=>[0,.7,2.8,5][Math.min(3,n)]
  let sets=r.godori?combo(count(a,'새')):0
  for(const [k,enabled] of [['홍단',r.red],['청단',r.blue],['초단',r.grass]])if(enabled)sets+=combo(count(a,k))
  return base+x.p*style.pip+x.r*style.ribbon+x.g*style.bright+x.t*style.animal+sets*style.set
 }
 function progress(a,r){
  const x=score(a,r),birds=count(a,'새')
  let n=x.total*4.2+[0,2.5,6,7,10,12][x.g]+x.t*.8+x.r*.7+x.p*.75
  if(r.godori)n+=[0,.8,3.5,4][birds]
  for(const [k,enabled] of [['홍단',r.red],['청단',r.blue],['초단',r.grass]])if(enabled)n+=[0,.65,2.8,3][count(a,k)]
  return n
 }
 function threat(s,i){return others(i).map(j=>s.won[j]).sort((a,b)=>progress(b,s.rules)-progress(a,s.rules))[0]}
 function hardPick(s,a,c,style=null){
  const i=s.turn,r=s.rules,own=s.won[i],opp=three?threat(s,i):s.won[1-i]
  const base=strategicProgress(own,r,style),other=opponentProgress(opp,r,style)
  const rank=x=>strategicProgress([...own,c,x],r,style)-base+(style?.deny??.42)*(opponentProgress([...opp,x],r,style)-other)+value(x)*.25
  return a.slice().sort((x,y)=>rank(y)-rank(x))[0]
 }
 function choosePick(s,a,c,level,random,strategy){
  if(!a?.length)return null
  if(level===0&&random()<.35)return a[Math.floor(random()*a.length)]
  const style=decisionStyle(s,strategy,level,random)
  if(level===2||style&&level!==0)return hardPick(s,a,c,style)
  if(style&&random()<.45)return hardPick(s,a,c,style)
  return a.slice().sort((x,y)=>value(y)-value(x))[0]
 }
 function easyAI(s,random){
  const i=s.turn,hand=s.ownHand,sp=s.actions
  if(!hand.length)return sp.find(x=>x.type==='bomb-draw')
  const joker=hand.find(c=>!c.m);if(joker)return joker
  if(random()<.6){
   const matches=hand.filter(c=>s.field.some(f=>f.m===c.m))
   if(matches.length)return matches[Math.floor(random()*matches.length)]
  }
  if(random()<.3&&sp.length){
   const a=sp[Math.floor(random()*sp.length)]
   return a.type==='shake'?{...a,cardId:hand.find(c=>c.m===a.month).id}:a
  }
  return hand[Math.floor(random()*hand.length)]
 }
 function hardAI(s,style=null,lookahead=true){
  const i=s.turn,r=s.rules,hand=s.ownHand,own=s.won[i],opp=three?threat(s,i):s.won[1-i],sp=s.actions
  const joker=hand.find(c=>!c.m);if(joker)return joker
  if(!hand.length)return sp.find(x=>x.type==='bomb-draw')
  const base=strategicProgress(own,r,style),other=opponentProgress(opp,r,style),deny=style?.deny??.42,drawWeight=style?.drawWeight??.38
  const known=new Set([...hand,...s.field,...s.won.flat(),...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[])].map(c=>c.id))
  const hidden=cards.slice(0,48+r.jokerCount).filter(c=>!known.has(c.id))
  const unknown=m=>hidden.filter(c=>c.m===m).length
  const stealValue=n=>{
   const sorted=opp.filter(pip).slice().sort((a,b)=>value(a)-value(b)).slice(0,n)
   return (strategicProgress([...own,...sorted],r,style)-base+.55*(other-opponentProgress(opp.filter(c=>!sorted.includes(c)),r,style)) + .3*sorted.length)*(style?.steal??1)
  }
  const gain=(got,fieldCards=[])=>strategicProgress([...own,...got],r,style)-base+deny*(opponentProgress([...opp,...fieldCards],r,style)-other)+got.reduce((v,c)=>v+value(c)*.26,0)
  const expectedDraw=field=>{
   if(!lookahead||!hidden.length)return 0
   let total=0
   for(const c of hidden){
    const a=field.filter(f=>f.m===c.m)
    if(a.length){let take=a.length===2?[hardPick(s,a,c,style)]:a;total+=gain([c,...take],take)}
    else if(!c.m)total+=value(c)*.7
   }
   return total/hidden.length
  }
  const evaluate=c=>{
   const a=s.field.filter(f=>f.m===c.m)
   if(!a.length){
    const exposed=opponentProgress([...opp,c],r,style)-other+value(c)*.5
    const ownCopies=hand.filter(x=>x.m===c.m).length-1
    return -exposed*(style?Math.max(.5,deny):1)*(unknown(c.m)>0?.8:.12)/(1+ownCopies)+expectedDraw([...s.field,c])*drawWeight+(style?.memory&&unknown(c.m)===0?2:0)
   }
   const take=a.length===2?[hardPick(s,a,c,style)]:a
   let v=6+gain([c,...take],take)
   if(a.length===3&&r.ppuk&&Object.hasOwn(s.ppukOwners||{},c.m))v+=(5+stealValue(s.ppukOwners[c.m]===i?2:1)+gain(s.ppukBonuses?.[c.m]||[]))*(style?.recover??1)
   if(a.length===1&&r.ppuk&&s.remaining[i]>1)v-=v*unknown(c.m)/Math.max(1,hidden.length)*(style?.ppukRisk??.8)
   if(a.length===2&&r.ttadak)v+=unknown(c.m)/Math.max(1,hidden.length)*stealValue(1)
   const field=s.field.filter(f=>!take.includes(f))
   if(!field.length&&r.sweep)v+=2+stealValue(1)
   return v+expectedDraw(field)*drawWeight
  }
  const candidates=hand.map(c=>({action:c,rank:evaluate(c)}))
  for(const a of sp){
   const group=hand.filter(c=>c.m===a.month)
   if(a.type==='bomb'){
    const field=s.field.filter(c=>c.m===a.month)
    candidates.push({action:a,rank:12*(style?.bomb??1)+gain([...group,...field],field)+stealValue(1)+expectedDraw(s.field.filter(c=>c.m!==a.month))*drawWeight})
   }else if(a.type==='shake'){
    for(const c of group)candidates.push({action:{...a,cardId:c.id},rank:evaluate(c)+3.8*(style?.shake??1)})
   }else candidates.push({action:a,rank:expectedDraw(s.field)*.55-1})
  }
  return candidates.sort((a,b)=>b.rank-a.rank)[0].action
 }
 function choosePlay(s,level,random,strategy){
  const style=decisionStyle(s,strategy,level,random)
  if(style){if(level===0&&random()<.65)return easyAI(s,random);return hardAI(s,style,level===2||(strategy==='sia'&&level===1))}
  return level===0?easyAI(s,random):level===2?hardAI(s):middleAI(s)
 }
 function chooseGo(s,opponentBalance,level,strategy){
  const i=s.turn,r=s.rules,own=score(s.won[i],r),opp=score(three?threat(s,i):s.won[1-i],r) 
  const style=decisionStyle(s,strategy,level)
  if(style){
   const opponents=others(i),danger=Math.max(...opponents.map(j=>score(s.won[j],r).total))
   const matches=s.ownHand.filter(c=>s.field.some(f=>f.m===c.m)).length
   // Leon trades certainty for GO multipliers, but never skips a match-ending
   // win or calls GO with no playable match. Different levels still matter.
   if(strategy==='leon'){
    if(settlement(s,i).points>=opponentBalance||!matches||s.remaining[i]<2||s.go[i]>=([1,3,5][level]??3))return 'stop'
    const dangerLimit=r.target*(level===2?1.35:level===1?1.15:.8)
    return danger<dangerLimit&&opponentBalance>own.total*1.1&&(!opponents.some(j=>s.go[j])||level===2&&matches>=2)?'go':'stop'
   }
   // Never pass up a decisive win, chase against an opponent already on GO,
   // or GO without any matching hand card. The aggressive AI accepts more risk.
   if(settlement(s,i).points>=opponentBalance||opponents.some(j=>s.go[j])||s.remaining[i]<style.goCards||!matches||s.go[i]>=style.maxGo)return 'stop'
   if(level===0&&(strategy!=='mira'||s.go[i]>0))return 'stop'
   const dangerLimit=Math.max(1,r.target*(level===2?.64:.78)*style.risk)
   return danger<dangerLimit&&matches>=style.goMatches&&opponentBalance>own.total*(strategy==='mira'?1.2:2)?'go':'stop'
  }
  if(three){
   const rivals=others(i),danger=Math.max(...rivals.map(j=>score(s.won[j],r).total)),matches=s.ownHand.filter(c=>s.field.some(f=>f.m===c.m)).length
   if(level===0||s.go[i]||rivals.some(j=>s.go[j])||s.remaining[i]<3||danger>=r.target-1)return 'stop'
   return matches>=(level===2?2:1)&&opponentBalance>own.total*2?'go':'stop'
  }
  const matchCount=s.ownHand.filter(c=>s.field.some(f=>f.m===c.m)).length
  if(level===0)return 'stop'
  if(level===1)return s.remaining[i]>=3&&s.go[i]===0&&opp.total<Math.max(3,r.target-2)&&matchCount>0&&opponentBalance>own.total*2?'go':'stop'
  // Secure a win when the opponent could reach the target, or current points end the match.
  if(settlement(s,i).points>=opponentBalance||s.go[i]>0||s.go[1-i]>0||s.remaining[i]<4||s.remaining[1-i]<3||opp.total>=Math.max(2,r.target-4))return 'stop'
  const likely=s.ownHand.filter(c=>s.field.some(f=>f.m===c.m)&&(c.k!=='피'||own.p>=9))
  return matchCount>=3&&likely.length>=2&&own.total>=r.target&&opp.total<=1&&settlement(s,i).points<opponentBalance/2?'go':'stop'
 }
 function chooseGukjin(s,level,strategy){
  const i=s.turn,a=s.won[i],b=a.map(c=>c.id===32?{...c,k:'쌍피'}:c),x=score(a,s.rules),y=score(b,s.rules)
  const style=decisionStyle(s,strategy,level)
  if(style)return strategicProgress(b,s.rules,style)>strategicProgress(a,s.rules,style)?'gukjin-pip':'gukjin-animal'
  if(level===2)return progress(b,s.rules)>progress(a,s.rules)?'gukjin-pip':'gukjin-animal'
  return y.total>x.total||(y.total===x.total&&x.t<4&&y.p>=x.p+2)?'gukjin-pip':'gukjin-animal'
 }
 // The public engine API remains compatible. Only the adapter sees the live
 // state; strategy functions receive copies. Resolve chosen IDs back to live
 // card objects here because act() relies on their object identity.
 function ai(s,level=s.rules.difficulty??1,random=Math.random,strategy=null){
  const x=choosePlay(aiView(s),level,random,strategy)
  return x?.type?x:s.hand[s.turn].find(c=>c.id===x?.id)
 }
 function aiPick(s,a=s.pending?.a,c=s.pending?.c,level=s.rules.difficulty??1,random=Math.random,strategy=null){
  if(!a?.length)return null
  const x=choosePick(aiView(s),freezeView(copyCards(a)),c?freezeView(copyCard(c)):c,level,random,strategy)
  return a.find(c=>c.id===x?.id)
 }
 function aiGo(s,opponentBalance=100,level=s.rules.difficulty??1,strategy=null){
  return chooseGo(aiView(s),opponentBalance,level,strategy)
 }
 function aiGukjin(s,level=s.rules.difficulty??1,strategy=null){
  return chooseGukjin(aiView(s),level,strategy)
 }
 // Achievement counters are public events, kept separate from scoring and AI.
 // Record only actual resolved events, not UI animation text or bonus duplicates.
 function achievementEvent(s,label){
  const tag=/^\d+월 폭탄 ·/.test(label)?'bomb':/^\d+월 흔들기 ·/.test(label)?'shake':label==='자뻑 회수'?'selfRecover':label==='뻑 회수'?'recover':label==='쪽'?'jjok':label==='따닥'?'ttadak':label==='쓸'?'sweep':label.startsWith('뻑 ·')?'ppuk':null
  if(tag){const a=(s.achievementEvents??=array(()=>({})))[s.turn];a[tag]=(a[tag]||0)+1}
 }
 // Only an ended round can yield a receipt. No hands, deck or hidden IDs.
 function achievementSummary(s,i){
  if(s.phase!=='end'||s.saleEnded||s.settlement?.label==='기권'||s.result==='대결 종료'||!Number.isInteger(i)||i<0||i>=playerCount)return null
  const a=s.won[i],r=s.rules,v=score(a,r),won=s.winner===i
  const ev=s.achievementEvents?.[i]||{}
  const n=k=>Math.max(0,Math.min(48,Math.floor(Number(ev[k])||0)))
  return {result:won?'win':s.winner==null?'draw':'loss',points:won?Math.max(0,Number(s.settlement?.points)||0):0,go:s.go[i]||0,bright:v.g,
   godori:!!r.godori&&count(a,'새')===3,red:!!r.red&&count(a,'홍단')===3,blue:!!r.blue&&count(a,'청단')===3,grass:!!r.grass&&count(a,'초단')===3,
   total:won&&s.settlement?.label==='총통',threePpuk:won&&s.settlement?.label==='삼뻑',joker:count(a,'조커'),
   bomb:n('bomb'),shake:n('shake'),recover:n('recover')+n('selfRecover'),selfRecover:n('selfRecover'),jjok:n('jjok'),ttadak:n('ttadak'),sweep:n('sweep'),ppuk:n('ppuk')}
 }
 function event(s,label,steal=0){
  achievementEvent(s,label)
  let got=0
  for(const j of others(s.turn)){
   const from=s.won[j]
   for(let n=0;n<Number(steal);n++){
    let k=from.findIndex(c=>c.k==='피')
    if(k<0)k=from.findIndex(pip)
    if(k<0)break
    s.won[s.turn].push(from.splice(k,1)[0]);got++
   }
  }
  const message=label+(steal?' · 상대 피 카드 '+got+'장 획득':'')
  s.events.push(message);s.log.push(message)
 }
 function joker(s,c){s.won[s.turn].push(c);event(s,'조커 · 피 '+s.rules.jokerPip+'장',s.rules.jokerSteal?1:0)}
 function bonus(s,label,points){(s.bonuses??=[]).push({i:s.turn,label,points});event(s,label+' · '+points+'P')}
 function finishFixed(s,i,base,label){
  s.phase='end';s.winner=i
  const multipliers=Array.from({length:s.rules.nagari?(s.carry||0):0},()=> '나가리')
  s.settlement={base,points:base*2**multipliers.length,multipliers,label}
  if(three)s.settlement=threePayments(s,i,s.settlement,true)
  s.result=(i?(three?'상대 '+i+' 승리':'유나 승리'):'내 승리')+' · '+label+' '+s.settlement.points+'점'
 }
 function endTurn(s){
  const i=s.turn
  if(s.rules.gukjin&&!s.gukjinChosen&&s.won[i].some(c=>c.id===32&&c.k==='열끗')){s.phase='gukjin';return}
  decide(s)
 }
 function decide(s){
  const i=s.turn
  s.turns??=array(()=>0);s.turns[i]++
  const n=score(s.won[i],s.rules).total
  if(n>s.last[i]){if(remaining(s,i)&&s.d.length)s.phase='go';else finish(s,i)}
  else advance(s)
 }
 function resolveDrawBonuses(s,month){
  const extras=s.drawBonuses||[];s.drawBonuses=[]
  if(month){(s.ppukBonuses??={})[month]=extras}
  else for(const c of extras)joker(s,c)
 }
 function match(s,c,step,pick){
  const a=s.field.filter(x=>x.m===c.m),p=s.played
  if(a.length===2&&(!s.turn||s.online)&&!pick){
   s.pending={c,step,a};s.phase='pick';return
  }
  s.pending=null
  const take=a.length===2?[pick||aiPick(s,a,c)]:a
  s.log.push((step==='hand'?'낸 패 ':'뒤집기 ')+c.m+'월 '+c.k+(take.length?' · '+(take.length+1)+'장 획득':' · 바닥에 놓음'))
  if(take.length){
   s.field=s.field.filter(x=>!take.includes(x));s.won[s.turn].push(c,...take)
   if(take.length===3&&s.rules.ppuk&&Object.hasOwn(s.ppukOwners||{},c.m)){
    const own=s.ppukOwners[c.m]===s.turn
    delete s.ppukOwners[c.m];s.won[s.turn].push(...(s.ppukBonuses?.[c.m]||[]));if(s.ppukBonuses)delete s.ppukBonuses[c.m];event(s,own?'자뻑 회수':'뻑 회수',own?2:1)
   }
  }
  else s.field.push(c)
  if(step==='hand'){
   s.played={c,count:a.length,take};s.phase='draw';return
  }
  const finalTurn=(three?!s.hand.some((_,j)=>remaining(s,j)>0):!remaining(s,s.turn))||!s.d.some(x=>x.m),i=s.turn
  let ppuk=false
  if(p&&p.c.m===c.m){
   if(s.rules.ppuk&&!finalTurn&&p.count===1&&a.length===0){
    const returned=[p.c,...p.take];s.won[i]=s.won[i].filter(x=>!returned.includes(x));s.field.push(...returned);(s.ppukOwners??={})[c.m]=i;event(s,'뻑 · 세 장을 바닥에');ppuk=true
    s.ppuks??=array(()=>0);s.streak??=array(()=>0);s.ppuks[i]++;s.streak[i]++
    if(s.rules.firstPpuk&&s.streak[i]===(s.turns?.[i]||0)+1&&s.streak[i]<=3)bonus(s,['','첫뻑','2연뻑','3연뻑'][s.streak[i]],(three?3:7)*s.streak[i])
   }else if(s.rules.ppuk&&finalTurn&&p.count===1&&a.length===0){s.field=s.field.filter(x=>x!==c);s.won[i].push(c);event(s,'막판 · 세 장 획득')}
   else if(s.rules.jjok&&!finalTurn&&p.count===0&&take.includes(p.c))event(s,'쪽',1)
   else if(s.rules.ttadak&&(!three||!finalTurn)&&p.count===2&&take.length===1){event(s,'따닥',1);if(s.rules.firstTtadak&&!(s.turns?.[i]||0))bonus(s,'첫따닥',three?3:7)}
  }
  if(!ppuk&&s.streak)s.streak[i]=0
  resolveDrawBonuses(s,ppuk?c.m:null)
  if(s.rules.sweep&&!finalTurn&&!s.field.length)event(s,'쓸',1)
  if(s.d.length&&s.d.every(x=>!x.m))while(s.d.length)joker(s,s.d.pop())
  if(ppuk&&s.rules.threePpuk&&s.ppuks[i]>=3){finishFixed(s,i,s.rules.threePpukPoints,'삼뻑');return}
  endTurn(s)
 }
 function threePayments(s,i,common,fixed=false){
  const r=s.rules,win=score(s.won[i],r),losers=others(i),charges=losers.map(j=>{
   const lose=score(s.won[j],r),factors=[]
   if(!fixed&&r.piBak&&win.p>=10&&(lose.p>=1||r.piBakZero)&&lose.p<=(r.piBakLimit??5))factors.push('피박')
   if(!fixed&&r.gwangBak&&win.g>=3&&lose.g===0)factors.push('광박')
   return {seat:j,points:common.points*2**factors.length,factors}
  })
  const declared=losers.filter(j=>s.go[j]>0),dokbak=r.goBak&&declared.length===1?declared[0]:null
  const payments=charges.map(c=>({...c,payer:dokbak??c.seat}))
  return {...common,charges,payments,dokbak,total:payments.reduce((n,p)=>n+p.points,0)}
 }
 function settlement(s,i){
  const a=score(s.won[i],s.rules),b=score(s.won[three?others(i)[0]:1-i],s.rules),n=s.go[i],r=s.rules
  let points=a.total,multipliers=[]
  if(r.nagari)for(let j=0;j<(s.carry||0);j++)multipliers.push('나가리')
  for(let j=0;j<(s.totalMultiplier?.[i]||0);j++)multipliers.push('총통 계속')
  if(r.goBonus){points+=three&&n>=3&&!r.goKeepBonus?0:Math.min(n,2);for(let j=3;j<=n;j++)multipliers.push(j+'고')}
  for(const m of s.shakes?.[i]||[])if(!(s.totalMultiplier?.[i]&&s.totalMonth===m))multipliers.push(m+'월 '+(s.bombs?.[i]?.includes(m)?'폭탄':'흔들기'))
  if(three){if(r.animalBak&&a.t>=7)multipliers.push('멍박');return threePayments(s,i,{base:a.total,points:points*2**multipliers.length,multipliers})}
  if(r.piBak&&a.p>=10&&(b.p>=1||r.piBakZero)&&b.p<=7)multipliers.push('피박')
  if(r.gwangBak&&a.g>=3&&b.g===0)multipliers.push('광박')
  if(r.animalBak&&a.t>=7)multipliers.push('멍박')
  if(r.goBak&&s.go[1-i]>0)multipliers.push('고박')
  return {base:a.total,points:points*2**multipliers.length,multipliers}
 }
 function finish(s,i){
  s.phase='end';s.winner=i
  if(i===null){s.result='나가리 · 무승부';return}
  s.settlement=settlement(s,i)
  s.result=(i?(three?'상대 '+i+' 승리':'유나 승리'):'내 승리')+' · '+s.settlement.points+'점'+(s.settlement.multipliers.length?' · '+s.settlement.multipliers.join('·'):'')
 }
 function advance(s){
  if(!s.d.length||!s.hand.some((_,i)=>remaining(s,i)>0))return finish(s,null)
  do{s.turn=(s.turn+1)%playerCount}while(!remaining(s,s.turn));s.phase='play';s.played=null
 }
 function act(s,x){
  let i=s.turn
  switch(s.phase){
   case 'total':{
    const owner=s.totalOwner
    if(x==='total-stop')finishFixed(s,owner,s.rules.totalPoints,'총통')
    else if(x==='total-continue'){s.totalMultiplier[owner]=2;s.phase='play';s.turn=s.totalResume??s.starter;event(s,'총통 계속 · 승리 시 ×4')}
    break
   }
   case 'gukjin':{
    if(x!=='gukjin-pip'&&x!=='gukjin-animal')return
    s.gukjinChosen=true
    if(x==='gukjin-pip'){s.won[i]=s.won[i].map(c=>c.id===32?{...c,k:'쌍피'}:c);event(s,'국진 · 쌍피로 전환')}
    else event(s,'국진 · 열끗 유지')
    decide(s);break
   }
   case 'play':
    if(x?.type){
     if(!special(s).some(a=>a.type===x.type&&a.month===x.month))return
     s.log=[];s.events=[]
     s.shakes??=array(()=>[]);s.credits??=array(()=>0)
     if(x.type==='shake'){
      const group=s.hand[i].filter(c=>c.m===x.month)
      const chosen=x.cardId===undefined?group.slice().sort((a,b)=>value(a)-value(b))[0]:group.find(c=>c.id===x.cardId)
      if(!chosen)return
      s.shakes[i].push(x.month)
      event(s,x.month+'월 흔들기 · '+group.map(c=>c.k).join('·')+' 공개 · 승리 시 ×2')
      // Declaring a shake commits the selected card in this very turn.
      s.hand[i].splice(s.hand[i].indexOf(chosen),1)
      match(s,chosen,'hand');return
     }
     if(x.type==='bomb'){
      const taken=s.hand[i].filter(c=>c.m===x.month),field=s.field.filter(c=>c.m===x.month)
      s.hand[i]=s.hand[i].filter(c=>c.m!==x.month);s.field=s.field.filter(c=>c.m!==x.month)
      s.won[i].push(...taken,...field);s.credits[i]+=2;(s.bombs??=array(()=>[]))[i].push(x.month)
      if(!s.shakes[i].includes(x.month))s.shakes[i].push(x.month)
      event(s,x.month+'월 폭탄 · 승리 시 ×2',1)
     }else{s.credits[i]--;event(s,'폭탄패 · 덱에서 한 장 뒤집기')}
     s.played=null;s.phase='draw';return
    }
    if(!s.hand[i].includes(x))return
    s.hand[i].splice(s.hand[i].indexOf(x),1);s.log=[];s.events=[]
    if(!x.m){
     joker(s,x);if(s.d.length)s.hand[i].push(s.d.pop())
     if(s.rules.totalMode&&!(s.turns?.[i]||0)&&!s.totalMultiplier?.[i]&&s.totalOwner===undefined){
      const m=s.hand[i].find(c=>c.m&&s.hand[i].filter(v=>v.m===c.m).length===4)?.m
      if(m){s.totalOwner=i;s.totalMonth=m;s.totalResume=i;if(s.rules.totalMode===1)finishFixed(s,i,s.rules.totalPoints,'총통');else s.phase='total'}
     }
     return
    }
    match(s,x,'hand');break
   case 'draw':{
    let c=s.d.pop();s.drawBonuses=[]
    while(c&&!c.m){s.drawBonuses.push(c);c=s.d.pop()}
    if(c)match(s,c,'draw');else{resolveDrawBonuses(s,null);endTurn(s)}
    break}
   case 'pick':if(s.pending.a.includes(x))match(s,s.pending.c,s.pending.step,x);break
   case 'go':
    if(x==='stop'){(s.publicStops??=array(()=>0))[i]++;finish(s,i)}
    else if(x==='go'){s.last[i]=score(s.won[i],s.rules).total;s.go[i]++;s.log.push('고!');advance(s)}
  }
 }
 return {deal,act,ai,aiPick,aiGo,aiGukjin,aiView,achievementSummary,strategyFor,setPublicHistory,rememberPublicRound,score,cards,defaults,options,settlement,special,specialForCard,remaining}
}
