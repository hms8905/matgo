// Uniform action and private board-view contract. UI never receives opponent hand/deck.
function matchContract(e){
 const actor=s=>s.phase==='total'?s.totalOwner:s.turn
 function board(s,seat){
  return {phase:s.phase,actor:actor(s),starter:s.starter,seat,hand:s.hand[seat],field:s.field,won:s.won,handCounts:s.hand.map(a=>a.length),credits:s.credits||[0,0],deckCount:s.d.length,go:s.go,shakes:s.shakes||[[],[]],rules:s.rules,carry:s.carry,ppukOwners:s.ppukOwners||{},ppukBonuses:s.ppukBonuses||{},pending:s.phase==='pick'?{c:s.pending.c,a:s.pending.a}:null,actions:s.phase==='play'&&actor(s)===seat?e.special(s):[],event:(s.events||[]).at(-1)||''}
 }
 function resolve(s,seat,a){
  if(!a||actor(s)!==seat||s.phase==='end')return {ok:false}
  let x
  if(s.phase==='play'){
   if(a.type==='card')x=s.hand[seat].find(c=>c.id===a.id)
   else if(['bomb','shake','bomb-draw'].includes(a.type)){
    if(!e.special(s).some(v=>v.type===a.type&&v.month===a.month))return {ok:false}
    if(a.type==='shake'&&!s.hand[seat].some(c=>c.id===a.cardId&&c.m===a.month))return {ok:false}
    x={type:a.type,month:a.month,cardId:a.cardId}
   }
  }else if(s.phase==='pick'&&a.type==='pick')x=s.pending.a.find(c=>c.id===a.id)
  else if(s.phase==='go'&&['go','stop'].includes(a.type))x=a.type
  else if(s.phase==='total'&&['total-stop','total-continue'].includes(a.type))x=a.type
  else if(s.phase==='gukjin'&&['gukjin-pip','gukjin-animal'].includes(a.type))x=a.type
  else if(s.phase==='draw'&&a.type==='draw')return {ok:true,x:null}
  return x===undefined?{ok:false}:{ok:true,x}
 }
 function action(s,x){
  if(x===null)return {type:'draw'}
  if(typeof x==='string')return {type:x}
  if(x?.type)return x
  return {type:s.phase==='pick'?'pick':'card',id:x?.id}
 }
 return {actor,board,resolve,action}
}
if(typeof module!=='undefined')module.exports=matchContract
