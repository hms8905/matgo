function createLedger(storage,opponent='유나',id='yuna'){
 const policy=(typeof pointPolicy==='function'?pointPolicy:require('./core/settlement.js'))()
 const key=id==='yuna'?'moonlit-ledger-v7':'moonlit-ledger-v7-'+id,fresh=()=>({mine:100,count:[0,0,0],rows:[],carry:0,leader:null,starter:null})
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
   const b=bonuses[i],entry=policy.entry(s,[data.mine,200-data.mine],b.i,data.count.reduce((a,b)=>a+b)+1,'bonus',b)
   data.mine=entry.after[0];data.rows.unshift(policy.perspective(entry,0,opponent))
   data.rows.splice(30);save()
  }
  bonusProcessed.set(s,bonuses.length)
 }
 function record(s){
  if(s.phase!=='end'||processed.has(s))return
  sync(s)
  const winner=s.winner??2,entry=policy.entry(s,[data.mine,200-data.mine],winner,data.count.reduce((a,b)=>a+b)+1)
  processed.add(s)
  data.count[winner]++;data.mine=entry.after[0];data.starter=s.starter??data.starter;data.leader=winner===2?data.starter:winner;data.carry=policy.carry(s)
  const row=policy.perspective(entry,0,opponent)
  data.rows.unshift(row);data.rows.splice(30);save()
  return row
 }
 return {record,sync,over,get data(){return data},get saved(){return saved},
  restart(){if(over()){data.mine=100;data.carry=0;data.leader=null;data.starter=null;save()}},reset(){data=fresh();save()}}
}
if(typeof module!=='undefined')module.exports=createLedger
