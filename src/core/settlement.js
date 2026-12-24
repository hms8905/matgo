// Pure settlement policy shared by the persistent single-player ledger and online rooms.
function pointPolicy(){
 const transfer=(balances,winner,points)=>{
  const before=balances.slice(),after=balances.slice()
  points=Number.isFinite(points)?Math.max(0,Math.floor(points)):0
  const amount=winner===0||winner===1?Math.min(before[1-winner],points):0
  if(winner===0||winner===1){after[winner]+=amount;after[1-winner]-=amount}
  return {before,after,amount,points,capped:amount<points}
 }
 const carry=s=>s.winner==null&&s.rules?.nagari?(s.rules.nagariChain?Math.min(30,(s.carry||0)+1):1):0
 function entry(s,balances,winner,n,kind='round',bonus=null){
  const value=kind==='bonus'?bonus?.points:s.settlement?.points??0
  const moved=transfer(balances,winner??2,value)
  return {n,winner:winner??2,kind,...moved,label:kind==='bonus'?bonus?.label:s.settlement?.label||null,base:s.settlement?.base??0,factors:s.settlement?.multipliers||[],carry:carry(s),settlement:!!s.settlement}
 }
 function perspective(row,seat=0,other='상대'){
  const winner=row.winner===2?2:row.winner===seat?0:1
  const name=winner===0?'나':other
  const base=row.base||0,factors=row.factors||[],extra=row.points/2**factors.length-base
  const line=row.kind==='bonus'?name+' · '+row.label+' '+row.points+'P (즉시 지급)':row.settlement?name+' · '+(row.label||'기본')+' '+base+'점'+(extra?' + 고 '+extra+'점':'')+(factors.length?' · '+factors.map(f=>f+' ×2').join(' · '):'')+' → '+row.points+'점':winner===2?'나가리 · 다음 판 '+(row.carry?'×'+2**row.carry:'×1'):'포인트 소진 또는 기권 · 추가 정산 없음'
  return {n:row.n,winner,before:row.before[seat],after:row.after[seat],delta:row.after[seat]-row.before[seat],line,capped:row.capped,kind:row.kind}
 }
 return {transfer,carry,entry,perspective}
}
if(typeof module!=='undefined')module.exports=pointPolicy
