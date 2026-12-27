// Single-player 8-seat elimination bracket. Only completed human rounds are durable.
// AI-only duels run through the same engine and point ledger, not random winners.
const TOURNAMENT_KEY='moonlit-tournament-v37'
const TOURNAMENT_STAGES=['8강','4강','결승']
const TOURNAMENT_HUMAN='human'
function tournamentWinner(data){
 if(data.mine===200)return 0
 if(data.mine===0)return 1
 if(data.count[0]>=2)return 0
 if(data.count[1]>=2)return 1
 return null
}
function tournamentLedger(e,opponent,previous=null){
 const make=typeof createLedger==='function'?createLedger:require('../ledger.js')
 let json=previous?JSON.stringify(previous):null
 // Temporary bonus transfers are committed together with the completed round.
 return make({getItem:()=>json,setItem:(_,v)=>{json=v}},opponent,'tournament-local')
}
function simulateTournamentMatch(e,players,rules,catalog,random=Math.random){
 const lead=typeof leadDraw==='function'?{leadDraw,shouldDrawLead}:require('./lead-draw.js')
 const ledger=tournamentLedger(e,catalog[players[1]].short),memory=Object.create(null)
 const level=rules.difficulty
 for(let round=0;round<100;round++){
  const data=ledger.data
  let starter=rules.leadMode===2?Math.floor(random()*2):rules.leadMode===1?(data.starter===null?Math.floor(random()*2):1-data.starter):(data.leader??Math.floor(random()*2))
  if(lead.shouldDrawLead(rules.leadMode,round===0))starter=lead.leadDraw(e.cards,2,{random}).starter
  const s=e.deal(rules,starter,data.carry)
  e.setPublicHistory(s,memory,players)
  for(let action=0;s.phase!=='end';action++){
   if(action>=256)throw Error('AI 대결 진행 한도를 초과했습니다.')
   const i=s.turn,style=catalog[players[i]].strategy
   let x
   switch(s.phase){
    case 'play':x=e.ai(s,level,random,style);break
    case 'pick':x=e.aiPick(s,undefined,undefined,level,random,style);break
    case 'draw':x=null;break
    case 'total':x='total-stop';break
    case 'gukjin':x=e.aiGukjin(s,level,style);break
    case 'go':x=e.aiGo(s,i===0?200-data.mine:data.mine,level,style);break
    default:throw Error('알 수 없는 대결 단계')
   }
   e.act(s,x);ledger.sync(s)
   if(ledger.over()&&s.bonuses?.length){s.phase='end';s.winner=ledger.data.mine?0:1;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  }
  // Match the single-player controller when an instant bonus consumes a balance.
  ledger.sync(s)
  if(ledger.over()&&s.bonuses?.length){s.phase='end';s.winner=ledger.data.mine?0:1;s.result='특수 보상으로 포인트 소진';delete s.settlement}
  e.rememberPublicRound(s,memory,players)
  ledger.record(s)
  const winner=tournamentWinner(ledger.data)
  if(winner!==null)return {winner:players[winner],score:ledger.data.count.slice(0,2),draws:ledger.data.count[2],balance:[ledger.data.mine,200-ledger.data.mine],reason:ledger.over()?'points':'wins'}
 }
 // Do not assign a random winner if an extraordinary series of draws fails the guard.
 throw Error('AI 대결이 너무 길어졌습니다. 대진표에서 다시 진행해 주세요.')
}
function createTournament(storage,e,catalog,{random=Math.random,clock=Date.now,simulate=simulateTournamentMatch}={}){
 const known=Object.keys(catalog),copy=v=>JSON.parse(JSON.stringify(v)),validId=id=>id===TOURNAMENT_HUMAN||known.includes(id)
 const freshMatch=(stage,index,players=[null,null])=>({id:stage+'-'+index,stage,index,players,winner:null,score:[0,0],draws:0,balance:[100,100],reason:null,ledger:null})
 let state=null,saved=!!storage,error=''
 const matchList=()=>state?.rounds.flat()||[]
 const active=()=>matchList().find(m=>!m.winner&&m.players.every(Boolean)&&m.players.includes(TOURNAMENT_HUMAN))||null
 const complete=()=>state?.rounds[2][0].winner||null
 const isCount=n=>Number.isSafeInteger(n)&&n>=0
 function validLedger(d){
  return d&&isCount(d.mine)&&d.mine<=200&&Array.isArray(d.count)&&d.count.length===3&&d.count.every(isCount)&&Array.isArray(d.rows)&&d.rows.length<=30&&d.rows.every(r=>r&&typeof r.line==='string'&&Number.isFinite(r.delta))&&isCount(d.carry)&&d.carry<=30&&[null,0,1].includes(d.starter)&&[null,0,1].includes(d.leader)
 }
 function valid(s){
  if(!s||s.version!==1||typeof s.id!=='string'||s.id.length>100||!Number.isFinite(s.created)||![0,1,2].includes(s.rules?.difficulty)||!Array.isArray(s.rounds)||s.rounds.length!==3)return false
  if(!s.rounds.every((r,k)=>Array.isArray(r)&&r.length===[4,2,1][k]))return false
  const entrants=s.rounds[0].flatMap(m=>m?.players||[])
  if(entrants.length!==8||new Set(entrants).size!==8||!entrants.every(validId)||!entrants.includes(TOURNAMENT_HUMAN))return false
  for(let k=0;k<3;k++)for(let j=0;j<s.rounds[k].length;j++){
   const m=s.rounds[k][j]
   if(!m||m.id!==k+'-'+j||m.stage!==k||m.index!==j||!Array.isArray(m.players)||m.players.length!==2||!m.players.every(p=>p===null||validId(p))||!Array.isArray(m.score)||m.score.length!==2||!m.score.every(n=>isCount(n)&&n<=2)||!isCount(m.draws)||!Array.isArray(m.balance)||m.balance.length!==2||!m.balance.every(isCount)||m.balance[0]+m.balance[1]!==200)return false
   if(k>0&&m.players.some((p,i)=>p!==s.rounds[k-1][2*j+i].winner))return false
   if(m.winner!==null&&(!m.players.every(Boolean)||!m.players.includes(m.winner)||!['points','wins'].includes(m.reason)))return false
   if(m.winner===null&&m.reason!==null)return false
   if(m.ledger!==null&&(!m.players.includes(TOURNAMENT_HUMAN)||!validLedger(m.ledger)))return false
   if(m.ledger){
    const i=m.players.indexOf(TOURNAMENT_HUMAN),d=m.ledger,w=tournamentWinner(d)
    if(m.score[i]!==d.count[0]||m.score[1-i]!==d.count[1]||m.draws!==d.count[2]||m.balance[i]!==d.mine||m.winner!==(w===null?null:m.players[w===0?i:1-i]))return false
   }else if(m.players.includes(TOURNAMENT_HUMAN)&&m.winner!==null)return false
   if(m.winner!==null){const p=m.players.indexOf(m.winner);if(m.reason==='wins'&&m.score[p]<2||m.reason==='points'&&m.balance[p]!==200)return false}
  }
  return true
 }
 try{if(storage){const raw=storage.getItem(TOURNAMENT_KEY);if(raw){const parsed=JSON.parse(raw);if(!valid(parsed))throw Error('저장된 대진표가 올바르지 않습니다.');state=parsed;state.rules=e.options(state.rules)}}}catch(err){error='저장된 대회를 복구하지 못했습니다. 새 대회를 시작할 수 있습니다.';state=null}
 function save(){if(!storage){saved=false;return}try{storage.setItem(TOURNAMENT_KEY,state?JSON.stringify(state):'');saved=true}catch{saved=false}}
 function progress(){
  if(!state)return false
  error=''
  try{
   for(let k=0;k<3;k++)for(const m of state.rounds[k]){
    if(k>0)m.players=[state.rounds[k-1][2*m.index].winner,state.rounds[k-1][2*m.index+1].winner]
    if(!m.winner&&m.players.every(Boolean)&&!m.players.includes(TOURNAMENT_HUMAN)){
     Object.assign(m,simulate(e,m.players,state.rules,catalog,random))
    }
    // Maintain bracket links after each completed match, including matches still waiting.
    if(m.winner&&k<2)state.rounds[k+1][Math.floor(m.index/2)].players[m.index%2]=m.winner
   }
  }catch(err){error=String(err.message||err)}
  save();return !error
 }
 function create(level,rawRules){
  if(![0,1,2].includes(level)||known.length<7)return false
  const pool=known.slice(),entrants=[TOURNAMENT_HUMAN]
  while(entrants.length<8)entrants.push(pool.splice(Math.floor(random()*pool.length),1)[0])
  for(let i=entrants.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[entrants[i],entrants[j]]=[entrants[j],entrants[i]]}
  const id=globalThis.crypto?.randomUUID?.()||clock().toString(36)+'-'+Math.floor(random()*1e12).toString(36)
  state={version:1,id,created:clock(),rules:e.options({...rawRules,difficulty:level}),rounds:[Array.from({length:4},(_,i)=>freshMatch(0,i,entrants.slice(i*2,i*2+2))),Array.from({length:2},(_,i)=>freshMatch(1,i)),[freshMatch(2,0)]]}
  return progress()
 }
 function record(id,data){
  const m=active()
  if(!m||m.id!==id||!validLedger(data))return false
  const old=m.ledger?.count||[0,0,0],delta=data.count.map((n,i)=>n-old[i])
  if(delta.some(n=>n<0||n>1)||delta.reduce((a,b)=>a+b,0)!==1)return false
  const i=m.players.indexOf(TOURNAMENT_HUMAN),w=tournamentWinner(data)
  m.ledger=copy(data);m.score=i===0?data.count.slice(0,2):[data.count[1],data.count[0]];m.draws=data.count[2];m.balance=i===0?[data.mine,200-data.mine]:[200-data.mine,data.mine]
  if(w!==null){m.winner=m.players[w===0?i:1-i];m.reason=data.mine===0||data.mine===200?'points':'wins';if(m.stage<2)state.rounds[m.stage+1][Math.floor(m.index/2)].players[m.index%2]=m.winner}
  save()
  if(w!==null)progress()
  return true
 }
 return {create,record,progress,abandon(){state=null;error='';save()},get saved(){return saved},get error(){return error},get state(){return state?copy(state):null},get champion(){return complete()},get active(){const m=active();return m?copy(m):null},match(id){const m=matchList().find(m=>m.id===id);return m?copy(m):null}}
}
if(typeof module!=='undefined')module.exports={createTournament,tournamentLedger,tournamentWinner,simulateTournamentMatch,TOURNAMENT_KEY,TOURNAMENT_STAGES,TOURNAMENT_HUMAN}
