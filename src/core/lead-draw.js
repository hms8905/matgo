// 낮장밤일: each player draws one of the 48 base cards to decide the first player.
// Day (06:00-17:59 on the deciding device): highest month leads. Night: lowest month leads.
// Same month: 광 > 열끗 > 띠 > 쌍피 > 피. A remaining exact tie draws again.
const leadKindRank={'광':4,'열끗':3,'새':3,'홍단':2,'청단':2,'초단':2,'띠':2,'쌍피':1,'피':0}
function isLeadDay(date=new Date()){const h=date.getHours();return h>=6&&h<18}
// Mode 3 draws when a fresh table starts; mode 4 draws every round.
function shouldDrawLead(mode,fresh){return Number(mode)===4||(Number(mode)===3&&fresh===true)}
function leadValue(card,day){return (day?card.m:13-card.m)*10+(leadKindRank[card.k]??0)}
function leadDraw(cards,count,{random=Math.random,date=new Date()}={}){
 const base=cards.filter(c=>c.m>=1&&c.m<=12),day=isLeadDay(date)
 if(!Number.isInteger(count)||count<2||count>base.length)throw new Error('invalid lead draw count')
 for(let attempt=0;attempt<100;attempt++){
  const pool=base.slice(),picks=[]
  for(let i=0;i<count;i++)picks.push(pool.splice(Math.floor(random()*pool.length),1)[0])
  const values=picks.map(c=>leadValue(c,day)),best=Math.max(...values)
  if(values.filter(v=>v===best).length===1)return {day,picks:picks.map(c=>c.id),starter:values.indexOf(best)}
 }
 throw new Error('lead draw did not resolve')
}
if(typeof module!=='undefined')module.exports={leadDraw,leadValue,isLeadDay,leadKindRank,shouldDrawLead}
