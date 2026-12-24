// Three-seat virtual point ledger. Every payer is capped independently.
// opts.key overrides the storage key; opts.legacy names an older ledger with fewer
// identities whose balances, record and history carry over (new identities start at 100P).
// 3-player single uses 4 identities (나·유나·카이·미라) so any two AIs can sit in.
function createGostopLedger(storage,names=['나','유나','카이'],opts={}){
 const size=names.length,total=size*100,ids=names.map((_,i)=>i),key=opts.key||(size===4?'moonlit-four-ledger-v19':'moonlit-gostop-ledger-v18'),policy=(typeof pointPolicy==='function'?pointPolicy:require('./settlement.js'))()
 const fresh=()=>({balance:ids.map(()=>100),count:[0,0,0],spectated:0,sitter:null,voluntary:null,rows:[],carry:0,leader:null,starter:null})
 let data=fresh(),saved=true
 const processed=new WeakSet(),bonusProcessed=new WeakMap()
 const valid=(d,n)=>Array.isArray(d?.balance)&&d.balance.length===n&&d.balance.every(v=>Number.isSafeInteger(v)&&v>=0)&&d.balance.reduce((a,b)=>a+b)===n*100&&Array.isArray(d.rows)&&Array.isArray(d.count)&&d.count.length===3&&d.count.every(v=>Number.isSafeInteger(v)&&v>=0)
 try{
  if(opts.legacy&&!storage.getItem(key)){const old=JSON.parse(storage.getItem(opts.legacy.key)||'null');if(valid(old,opts.legacy.size)){storage.setItem(key,JSON.stringify({...old,balance:[...old.balance,...Array(size-opts.legacy.size).fill(100)]}))}}
 }catch{}
 try{const raw=storage.getItem(key);if(raw){const d=JSON.parse(raw);if(!Array.isArray(d.balance)||d.balance.length!==size||!d.balance.every(n=>Number.isSafeInteger(n)&&n>=0)||d.balance.reduce((a,b)=>a+b)!==total||!Array.isArray(d.rows)||!Array.isArray(d.count)||d.count.length!==3||!d.count.every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('invalid ledger');data={...fresh(),...d}}}catch{saved=false}
 function save(){try{storage.setItem(key,JSON.stringify(data));saved=true}catch{saved=false}}
 const over=()=>data.balance.includes(0)
 const number=()=>data.count.reduce((a,b)=>a+b,0)+(data.spectated||0)+1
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
  const seats=s.seats||ids,list=s.bonuses||[],start=bonusProcessed.get(s)||0
  for(let k=start;k<list.length&&!over();k++){
   const b=list[k]
   apply(seats[b.i],seats.filter(i=>i!==seats[b.i]).map(i=>({seat:i,payer:i,points:b.points,factors:[]})),b.label+' '+b.points+'P씩','bonus')
   if(over()){s.phase='end';s.winner=b.i;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  }
  bonusProcessed.set(s,list.length)
 }
 function record(s){
  if(s.phase!=='end'||processed.has(s))return
  sync(s);processed.add(s)
  const seats=s.seats||ids,winner=s.winner==null?null:seats[s.winner],settle=s.settlement?{...s.settlement,dokbak:s.settlement.dokbak==null?null:seats[s.settlement.dokbak],payments:(s.settlement.payments||[]).map(p=>({...p,seat:seats[p.seat],payer:seats[p.payer]}))}:null
  const row=apply(winner,settle?.payments||[],s.saleEnded?'광팔기 · 포인트 소진':winner===null?'나가리 · 다음 판 ×'+2**policy.carry(s):settle?(settle.label||'기본')+' '+settle.points+'점':'포인트 소진', 'round',settle)
  if(size===4&&!seats.includes(0))row.spectator=true
  if(!s.saleEnded&&!seats.includes(0))data.spectated++;else if(!s.saleEnded)data.count[winner===null?2:winner===0?0:1]++;data.starter=seats[s.starter]??data.starter;data.leader=winner??data.starter;data.carry=s.saleEnded?0:policy.carry(s);save();return row
 }
 function sell(round){
  data.sitter=round.sitter;data.voluntary=round.forced?null:round.sitter
  if(round.price)apply(round.sitter,round.payers.map(i=>({seat:i,payer:i,points:round.price,factors:[]})),'광팔기 '+round.price+'P씩','sell')
  save()
 }
 return {sell,get data(){return data},get saved(){return saved},over,sync,record,restart(){if(over()){data.balance=ids.map(()=>100);data.sitter=null;data.voluntary=null;data.starter=null;data.leader=null;data.carry=0;save()}},reset(){data=fresh();save()}}
}
if(typeof module!=='undefined')module.exports=createGostopLedger
