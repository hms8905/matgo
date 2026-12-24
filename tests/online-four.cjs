const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const model=require('../src/online/model.js')(e)
const cardsOf=s=>[...s.field,...s.hand.flat(),...s.won.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[]),...(s.pending?[s.pending.c]:[])]
const hidden=(text,ids)=>ids.filter(id=>new RegExp('"id":'+id+'(?:[,}])').test(text))
function verifyJoin(m){
 const pre=m.join.pre
 assert.equal(m.balance.reduce((a,b)=>a+b),400)
 for(const id of [0,1,2,3]){
  const v=model.snapshot(m,id),text=JSON.stringify(v)
  assert.equal(v.phase,'join');assert.equal(v.me,id);assert.equal(JSON.stringify(v.join.hand),JSON.stringify(pre.hands[id]))
  // Only my own seven cards and the first field card are visible while players decide.
  const others=[...pre.hands.filter((_,k)=>k!==id).flat(),...pre.field.slice(1),...pre.d].map(c=>c.id).filter(x=>!pre.hands[id].some(c=>c.id===x)&&x!==pre.field[0].id)
  assert.deepEqual(hidden(text,others),[],'join snapshot leaks cards to '+id)
  assert(text.length<40000)
 }
}
function verifyPlay(m){
 const s=m.s,all=cardsOf(s)
 assert.equal(all.length,48+s.rules.jokerCount);assert.equal(new Set(all.map(c=>c.id)).size,all.length)
 assert.equal(m.balance.reduce((a,b)=>a+b),400);assert(m.balance.every(n=>n>=0))
 assert.equal(s.seats.length,3);assert.equal(new Set(s.seats).size,3)
 for(const id of [0,1,2,3]){
  const v=model.snapshot(m,id),text=JSON.stringify(v),k=s.seats.indexOf(id)
  assert.equal(v.me,id);assert.equal(v.players.length,3);assert.equal(v.balance.length,3);assert.equal(v.table.balance.length,4)
  const known=new Set([...(k>=0?s.hand[k]:[]),...s.field,...s.won.flat(),...Object.values(s.ppukBonuses||{}).flat(),...(s.pending?[s.pending.c]:[]),...(v.motion?.frames||[]).flatMap(f=>f.reveal)].map(c=>c.id))
  const secret=[...s.hand.filter((_,j)=>j!==k).flat(),...s.d].map(c=>c.id).filter(x=>!known.has(x))
  assert.deepEqual(hidden(text,secret),[],'play snapshot leaks cards to '+id)
  if(k<0){assert.equal(v.spectator,true);assert.deepEqual(v.hand,[]);assert.deepEqual(v.actions,[]);for(const f of v.motion?.frames||[])assert(f.moves.every(x=>!x.to.startsWith('hand')))}
  else{assert(!v.spectator);assert.deepEqual(v.hand,s.hand[k]);assert.equal(v.seat,k)}
 }
}
const play=(s,k)=>{
 if(s.phase==='total')return {type:'total-stop'}
 if(s.phase==='gukjin')return {type:e.aiGukjin(s)}
 if(s.phase==='pick')return {type:'pick',id:s.pending.a[0].id}
 if(s.phase==='go')return {type:e.aiGo(s,100,1)}
 const x=e.ai(s,1);return x.type?x:{type:'card',id:x.id}
}
let rounds=0,sits=0,forced=0,musts=0,sells=0,leaves=0,spectatorViews=0
const layouts=[[false,false,true,true],[false,true,true,true],[false,false,false,false],[false,true,false,true]]
for(let g=0;g<40;g++){
 const ai=layouts[g%4],players=ai.map((x,i)=>({name:'P'+i,ai:x}))
 let now=0,m=model.create({...e.defaults,difficulty:g%3,jokerCount:g%2,leadMode:g%4},now,players,{sale:{brightPrice:1+g%3,sellDouble:g%2===0}})
 assert(m.four);assert.equal(m.balance.length,4);assert.equal(m.count.length,5);assert.equal(m.ready.length,4)
 for(let r=0;r<4;r++){
  // Join phase: the two players after the dealer decide in order.
  for(let step=0;m.join;step++){
   assert(step<10);verifyJoin(m);now+=1500
   const id=model.asking(m),order=m.join.pre.order
   assert([order[1],order[2]].includes(id))
   for(const k of [0,1,2,3])if(k!==id)assert(!model.apply(m,k,{type:'join'},now),'only the asked player decides')
   if(m.players[id].ai){assert(!model.aiStep(m,m.aiAt-1));assert(model.aiStep(m,Math.max(now,m.aiAt)))}
   else assert(model.apply(m,id,{type:(g+r+step)%3===0?'sit':'join'},now))
   if(step%2===0)m=model.restore(m)
  }
  const t=m.table;sits+=t.forced?0:1;forced+=t.forced?1:0;if(t.price)sells++;musts+=Object.values(t.choices).filter(c=>c==='must').length
  assert(!m.s.seats.includes(t.sitter));assert.equal(m.spectated.reduce((a,b)=>a+b),m.count.reduce((a,b)=>a+b,0))
  if(m.voluntary!=null)assert.equal(m.voluntary,t.sitter)
  const sitterBefore=m.balance[t.sitter]
  verifyPlay(m)
  for(let step=0;m.s.phase!=='end';step++){
   assert(step<400,'stalled');now+=1200
   const k=model.actor(m.s),id=m.s.seats[k]
   assert(!model.apply(m,t.sitter,{type:'card',id:m.s.hand[k][0]?.id},now),'spectator cannot act')
   if(m.players[id].ai)assert(model.aiStep(m,Math.max(now,m.aiAt)))
   else{for(const j of m.s.seats)if(j!==id){const rev=m.rev;assert(!model.apply(m,j,{type:'card',id:m.s.hand[m.s.seats.indexOf(j)][0]?.id},now));assert.equal(m.rev,rev)}assert(model.apply(m,id,play(m.s,k),now))}
   if(g%9===4&&r===1&&step===3&&!m.players[1].ai){assert(model.apply(m,1,{type:'leave'},now));assert(m.players[1].ai);leaves++}
   if(step%6===0){m=model.restore(m);verifyPlay(m);spectatorViews++}
  }
  verifyPlay(m);assert(m.settled);rounds++
  const completed=m.count.reduce((a,b)=>a+b,0)
  for(let id=0;id<4;id++){assert.equal(m.records[id].reduce((a,b)=>a+b,0),completed);assert.equal(m.records[id][0],m.count[id]);assert.equal(m.records[id][3],m.spectated[id]);assert.deepEqual(model.snapshot(m,id).table.records,m.records)}
  assert.equal(m.spectated.reduce((a,b)=>a+b,0),completed)
  if(!m.s.saleEnded)assert.equal(m.balance[t.sitter],sitterBefore,'the player sitting out neither pays nor collects')
  m.players.forEach((p,i)=>assert.equal(m.ready[i],!!p.ai))
  const humans=m.players.map((p,i)=>p.ai?null:i).filter(i=>i!==null),round=m.round
  for(const i of humans){assert(model.apply(m,i,{type:'ready'},now))}
  assert(m.join||m.round===1,'next round starts with the join phase');assert(m.round===round+1||m.round===1)
 }
}
assert(sits>0&&forced>0&&musts>0&&sells>0&&leaves>0)

// The player who sat out voluntarily cannot sit out the very next round.
{
 let m=model.create(e.defaults,0,[{name:'A'},{name:'B'},{name:'C'},{name:'D'}]),now=0
 const first=model.asking(m);assert(model.apply(m,first,{type:'sit'},now));assert.equal(m.voluntary,first)
 while(m.s.phase!=='end'){const k=model.actor(m.s);model.apply(m,m.s.seats[k],play(m.s,k),now+=1)}
 for(const i of [0,1,2,3])model.apply(m,i,{type:'ready'},now)
 assert(m.join);if([m.join.pre.order[1],m.join.pre.order[2]].includes(first))assert.notEqual(model.asking(m),first)
}
// Timeouts decide for a silent human (join phase and play phase).
{
 const m=model.create(e.defaults,0,[{name:'A'},{name:'B'},{name:'C'},{name:'D'}]);const rev=m.rev
 assert(!model.timeout(m,m.deadline-1));assert(model.timeout(m,m.deadline));assert.equal(m.rev,rev+1)
}
console.log(rounds,'online 4-player rounds:',{sits,forced,musts,sells,leaves,spectatorViews},'— join order, must-join rule, private join/spectator snapshots, bright selling, 400P conservation, leave→AI and restore passed')
