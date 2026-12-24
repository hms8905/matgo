function createLedger(storage){
 const key='moonlit-ledger-v7',fresh=()=>({mine:100,count:[0,0,0],rows:[],carry:0,leader:null,starter:null})
 let data=fresh(),saved=true
 const processed=new WeakSet(),bonusProcessed=new WeakMap()
 const valid=n=>Number.isSafeInteger(n)&&n>=0
 try{
  const raw=storage.getItem(key)
  if(raw){
   const a=JSON.parse(raw)
   if(!valid(a.mine)||a.mine>200||a.count.length!==3||!a.count.every(valid)||!Array.isArray(a.rows))throw Error()
   data={...fresh(),...a};if(!valid(data.carry))data.carry=0
  }
 }catch{saved=false}
 function save(){try{storage.setItem(key,JSON.stringify(data));saved=true}catch{saved=false}}
 function over(){return data.mine===0||data.mine===200}
 function sync(s){
  const bonuses=s.bonuses||[],start=bonusProcessed.get(s)||0
  for(let i=start;i<bonuses.length&&!over();i++){
   const b=bonuses[i],before=data.mine,delta=b.i===0?Math.min(200-before,b.points):-Math.min(before,b.points)
   data.mine+=delta
   data.rows.unshift({n:data.count.reduce((a,b)=>a+b)+1,winner:b.i,before,after:data.mine,delta,line:(b.i?'유나':'나')+' · '+b.label+' '+b.points+'P (즉시 지급)',kind:'bonus',capped:Math.abs(delta)<b.points})
   data.rows.splice(30);save()
  }
  bonusProcessed.set(s,bonuses.length)
 }
 function record(s){
  if(s.phase!=='end'||processed.has(s))return
  sync(s)
  const winner=s.winner??2,a=s.settlement,points=a?.points??0
  const before=data.mine,delta=winner===0?Math.min(200-before,points):winner===1?-Math.min(before,points):0
  const factors=a?.multipliers??[],bonus=points/2**factors.length-(a?.base??0)
  const line=a?(winner?'유나':'나')+' · '+(a.label||'기본')+' '+a.base+'점'+(bonus?' + 고 '+bonus+'점':'')+(factors.length?' · '+factors.map(f=>f+' ×2').join(' · '):'')+' → '+points+'점':winner===2?'나가리 · 다음 판 '+(s.rules?.nagari?'×'+2**(s.rules.nagariChain?Math.min(30,(s.carry||0)+1):1):'×1'):'포인트 소진 · 추가 정산 없음'
  processed.add(s)
  data.count[winner]++;data.mine+=delta;data.starter=s.starter??data.starter;data.leader=winner===2?data.starter:winner;data.carry=winner===2&&s.rules?.nagari?(s.rules.nagariChain?Math.min(30,(s.carry||0)+1):1):0
  const row={n:data.count.reduce((a,b)=>a+b),winner,delta,before,after:data.mine,line,capped:Math.abs(delta)<points}
  data.rows.unshift(row);data.rows.splice(30);save()
  return row
 }
 return {record,sync,over,get data(){return data},get saved(){return saved},
  restart(){if(over()){data.mine=100;data.carry=0;data.leader=null;data.starter=null;save()}},reset(){data=fresh();save()}}
}
