// Three-seat virtual point ledger. Every payer is capped independently.
function createGostopLedger(storage,names=['나','유나','카이']){
 const key='moonlit-gostop-ledger-v18',policy=(typeof pointPolicy==='function'?pointPolicy:require('./settlement.js'))()
 const fresh=()=>({balance:[100,100,100],count:[0,0,0],rows:[],carry:0,leader:null,starter:null})
 let data=fresh(),saved=true
 const processed=new WeakSet(),bonusProcessed=new WeakMap()
 try{const raw=storage.getItem(key);if(raw){const d=JSON.parse(raw);if(!Array.isArray(d.balance)||d.balance.length!==3||!d.balance.every(n=>Number.isSafeInteger(n)&&n>=0)||d.balance.reduce((a,b)=>a+b)!==300||!Array.isArray(d.rows)||!Array.isArray(d.count)||d.count.length!==3||!d.count.every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('invalid ledger');data={...fresh(),...d}}}catch{saved=false}
 function save(){try{storage.setItem(key,JSON.stringify(data));saved=true}catch{saved=false}}
 const over=()=>data.balance.includes(0)
 const number=()=>data.count.reduce((a,b)=>a+b,0)+1
 function apply(winner,payments,label,kind='round',settlement=null){
  const before=data.balance.slice(),after=before.slice(),details=[]
  if(winner!==null)for(const p of payments){
   const amount=Math.min(after[p.payer],Math.max(0,p.points))
   after[p.payer]-=amount;after[winner]+=amount;details.push({...p,amount})
  }
  const line=winner===null?(label||'나가리'):(names[winner]+' · '+label+(settlement?.multipliers?.length?' · '+settlement.multipliers.join(' ×2 · ')+' ×2':'')+(settlement?.dokbak!=null?' · '+names[settlement.dokbak]+' 독박':''))
  const row={n:number(),winner,kind,line,before,after,delta:after[0]-before[0],details,capped:details.some(p=>p.amount<p.points)}
  data.balance=after;data.rows.unshift(row);data.rows.splice(30);save();return row
 }
 function sync(s){
  const list=s.bonuses||[],start=bonusProcessed.get(s)||0
  for(let k=start;k<list.length&&!over();k++){
   const b=list[k]
   apply(b.i,[0,1,2].filter(i=>i!==b.i).map(i=>({seat:i,payer:i,points:b.points,factors:[]})),b.label+' '+b.points+'P씩','bonus')
   if(over()){s.phase='end';s.winner=b.i;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  }
  bonusProcessed.set(s,list.length)
 }
 function record(s){
  if(s.phase!=='end'||processed.has(s))return
  sync(s);processed.add(s)
  const winner=s.winner??null,settle=s.settlement
  const row=apply(winner,settle?.payments||[],winner===null?'나가리 · 다음 판 ×'+2**policy.carry(s):settle?(settle.label||'기본')+' '+settle.points+'점':'포인트 소진', 'round',settle)
  data.count[winner===null?2:winner===0?0:1]++;data.starter=s.starter??data.starter;data.leader=winner??data.starter;data.carry=policy.carry(s);save();return row
 }
 return {get data(){return data},get saved(){return saved},over,sync,record,restart(){if(over()){data.balance=[100,100,100];data.starter=null;data.leader=null;data.carry=0;save()}},reset(){data=fresh();save()}}
}
if(typeof module!=='undefined')module.exports=createGostopLedger
