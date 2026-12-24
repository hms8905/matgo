const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const e=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine()');
const c=id=>e.cards[id];
const flags=Object.keys(e.defaults).filter(k=>typeof e.defaults[k]==='boolean');
for(let n=0;n<2500;n++){
 const rules={...e.defaults,jokerCount:n%5,jokerPip:2+n%2,target:[5,7,10][n%3]};
 for(const k of flags)rules[k]=Math.random()<.5;
 const s=e.deal(rules);
 for(let step=0;s.phase!=='end';step++){
  assert(step<150,JSON.stringify(s));
  const x=s.phase==='total'?(Math.random()<.5?'total-stop':'total-continue'):s.phase==='gukjin'?(Math.random()<.5?'gukjin-pip':'gukjin-animal'):s.phase==='play'?e.ai(s):s.phase==='pick'?s.pending.a[0]:s.phase==='go'?(s.go[s.turn]>0||Math.random()<.45?'stop':'go'):null;
  if(s.phase==='play')assert(x,'missing hand card');
  e.act(s,x);
  const cards=[...s.field,...s.hand.flat(),...s.won.flat(),...s.d,...Object.values(s.ppukBonuses||{}).flat(),...(s.drawBonuses||[])];
  if(s.pending)cards.push(s.pending.c);
  assert.equal(cards.length,48+rules.jokerCount);
  assert.equal(new Set(cards.map(c=>c.id)).size,48+rules.jokerCount);
  assert(s.field.every(c=>c.m>0));
  assert(Number.isFinite(e.score(s.won[0],s.rules).total));
  assert(Number.isFinite(e.score(s.won[1],s.rules).total));
 }
}
const enabled={...e.defaults,ppuk:true,jjok:true,ttadak:true,sweep:true};
function fixture(field,hand,draw,rules=enabled){
 return {rules,field:field.map(c),hand:[hand.map(c),[c(16)]],d:[c(28),c(draw)],won:[[],[c(14),c(15),c(18)]],go:[0,0],last:[99,99],turn:0,phase:'play',pending:null,played:null,log:[],events:[],result:''};
}
function play(s){e.act(s,s.hand[0][0]);if(s.phase==='pick')e.act(s,s.pending.a[0]);e.act(s,null);if(s.phase==='pick')e.act(s,s.pending.a[0]);return s}
let s=play(fixture([1],[0,4],2));assert(s.events.some(x=>x.startsWith('뻑')));assert.equal(s.field.length,3);
s=play(fixture([1],[0,4],2,{...enabled,ppuk:false}));assert.equal(s.won[0].length,2);
s=play(fixture([5],[0,4],2));assert(s.events.some(x=>x.startsWith('쪽')));assert.equal(s.won[0].length,3);
s=play(fixture([5],[0,4],2,{...enabled,jjok:false}));assert.equal(s.won[0].length,2);
s=play(fixture([1,2,5],[0,4],3));assert(s.events.some(x=>x.startsWith('따닥')));assert.equal(s.won[0].length,5);
s=play(fixture([1,2,5],[0,4],3,{...enabled,ttadak:false}));assert.equal(s.won[0].length,4);
s=play(fixture([1,5],[0,8],4));assert(s.events.some(x=>x.startsWith('쓸')));assert.equal(s.won[0].length,5);
s=play(fixture([1,5],[0,8],4,{...enabled,sweep:false}));assert.equal(s.won[0].length,4);
assert.equal(e.score([c(48)],{...e.defaults,jokerPip:3}).p,3);
assert.equal(e.score([c(48)],{...e.defaults,jokerPip:2}).p,2);
for(const [key,kind,bonus] of [['godori','새',5],['red','홍단',3],['blue','청단',3],['grass','초단',3]]){
 const a=e.cards.filter(c=>c.k===kind);
 assert.equal(e.score(a,e.defaults).total-e.score(a,{...e.defaults,[key]:false}).total,bonus);
}
const won=e.cards.filter(c=>c.k==='광'||c.k==='피'||c.k==='열끗'||c.k==='새').slice();
s={rules:{...e.defaults,goBonus:false,piBak:false,gwangBak:false,animalBak:false,goBak:false},won:[won,[c(1),c(2)]],go:[3,1]};
let base=e.settlement(s,0).points;
for(const k of ['gwangBak','animalBak','piBak','goBak']){
 s.rules[k]=true;assert.equal(e.settlement(s,0).points,2*base,k);s.rules[k]=false;
}
s.rules.goBonus=true;assert.equal(e.settlement(s,0).points,(base+2)*2);
console.log('2500 mixed-rule rounds and targeted rule checks passed');
// Ppuk identity, capture direction, lack of pip, and independent options.
const all={...e.defaults,ppuk:true,shake:true,bomb:true,sweep:false,jjok:false,ttadak:false};
for(const owner of [0,1]){
 const f=fixture([0,1,2],[3,4],8,all);f.ppukOwners={1:owner};
 e.act(f,c(3));
 assert.equal(f.field.filter(x=>x.m===1).length,0);
 assert.equal(Object.hasOwn(f.ppukOwners,1),false);
 assert.equal(f.won[0].length,4+(owner===0?2:1));
 assert.equal(f.won[1].length,3-(owner===0?2:1));
 assert(f.events.some(x=>x.startsWith(owner===0?'자뻑':'뻑 회수')));
}
let f=fixture([0,1,2],[4,8],3,all);f.ppukOwners={1:0};f.won[1]=[c(14)];
e.act(f,c(4));e.act(f,null);assert(f.events.some(x=>x.startsWith('자뻑')&&x.includes('1장')));
f=fixture([1],[0,4],2,all);play(f);assert.equal(f.ppukOwners[1],0);
f=fixture([5],[0,1,2,4],8,all);
assert(e.special(f).some(x=>x.type==='shake'&&x.month===1));
e.act(f,{type:'shake',month:1,cardId:2});assert.equal(f.phase,'draw');assert.equal(f.hand[0].length,3);assert.equal(f.played.c.id,2);assert(f.field.includes(c(2)));
assert(!e.special(f).some(x=>x.type==='shake'));assert(e.settlement(f,0).multipliers.includes('1월 흔들기'));
f.rules={...all,shake:false};assert(!e.special(f).some(x=>x.type==='shake'));
f=fixture([3,5],[0,1,2,4],8,all);
assert(e.special(f).some(x=>x.type==='bomb'&&x.month===1));
e.act(f,{type:'bomb',month:1});assert.equal(f.phase,'draw');assert.equal(f.credits[0],2);assert.equal(f.hand[0].length,1);assert.equal(f.won[0].length,5);
assert.equal(e.remaining(f,0),3);assert.deepEqual(Array.from(e.settlement(f,0).multipliers),['1월 폭탄']);
e.act(f,null);f.turn=0;f.phase='play';e.act(f,{type:'bomb-draw'});assert.equal(f.credits[0],1);assert.equal(f.phase,'draw');
f=fixture([3],[0,1,2,4],8,{...all,bomb:false});assert(!e.special(f).some(x=>x.type==='bomb'));
console.log('Ppuk, self-ppuk, shake, bomb and bonus draw checks passed');
// V10 deterministic tests: controlled deck draws and exact payouts.
const v10={...e.defaults,firstPpuk:true,firstTtadak:true,threePpuk:true,jokerCount:2,gukjin:true};
f=fixture([1],[0,4],2,v10);f.d=[c(28),c(2),c(48)];play(f);
assert.equal(f.ppukBonuses[1][0].id,48);assert(!f.won[0].some(x=>x.id===48));
assert.equal(f.bonuses[0].points,7);assert.equal(f.ppuks[0],1);
f.turn=0;f.phase='play';f.hand[0].push(c(3));e.act(f,c(3));assert(f.won[0].some(x=>x.id===48));assert(!f.ppukBonuses[1]);
f=fixture([1],[0],2,v10);play(f);assert.equal(f.won[0].length,3);assert(!f.ppukOwners?.[1]);
f=fixture([1],[0,4],2,v10);f.ppuks=[2,0];f.streak=[2,0];f.turns=[2,2];play(f);assert.equal(f.phase,'end');assert.equal(f.settlement.label,'삼뻑');assert.equal(f.bonuses[0].points,21);
f=fixture([33],[32,4],8,v10);play(f);assert.equal(f.phase,'gukjin');e.act(f,'gukjin-pip');assert(f.won[0].some(x=>x.id===32&&x.k==='쌍피'));assert.equal(e.score(f.won[0],v10).p,2);
f=fixture([0,1,2],[3,4],8,v10);f.ppukOwners={1:-1};e.act(f,c(3));assert(f.events.some(x=>x.startsWith('뻑 회수')));
f=fixture([1,2,5],[0,4],3,v10);play(f);assert.equal(f.bonuses[0].label,'첫따닥');
f={rules:v10,phase:'total',totalOwner:0,totalMonth:1,turn:1,starter:1,carry:2,totalMultiplier:[0,0],events:[],log:[]};e.act(f,'total-stop');assert.equal(f.settlement.points,28);
f={rules:v10,phase:'total',totalOwner:0,totalMonth:1,turn:1,starter:1,carry:1,totalMultiplier:[0,0],events:[],log:[],won:[[],[]],go:[0,0],shakes:[[1],[]]};e.act(f,'total-continue');assert.equal(f.turn,1);assert.equal(e.settlement(f,0).multipliers.length,3);
// Score basics and choice toggle.
for(const [n,want] of [[3,3],[4,4],[5,15]])assert.equal(e.score(e.cards.filter(c=>c.k==='광').slice(0,n)).total,want);
assert.equal(e.score([c(0),c(8),c(44)]).total,2);
f={rules:{...v10,piBak:true,piBakZero:true},won:[e.cards.filter(c=>c.k==='피').slice(0,10),[]],go:[0,0]};assert(e.settlement(f,0).multipliers.includes('피박'));f.rules.piBakZero=false;assert(!e.settlement(f,0).multipliers.includes('피박'));
console.log('V10 total, nagari, bonus, gukjin, final-turn and joker-ppuk checks passed');

// V11: direct-card opportunities, voluntary normal play and atomic shake declaration.
f=fixture([5],[0,1,2,4],8,all);
assert.equal(e.specialForCard(f,c(0)).type,'shake');assert.equal(e.specialForCard(f,c(4)),null);
assert.equal(e.specialForCard(f,c(5)),null);
e.act(f,{type:'shake',month:1,cardId:4});assert.equal(f.phase,'play');assert.equal(f.hand[0].length,4);assert(!f.shakes[0].length);
e.act(f,c(0));assert.equal(f.phase,'draw');assert.equal(f.shakes[0].length,0);
f=fixture([5],[0,1,2,4],8,{...all,shake:false});assert.equal(e.specialForCard(f,c(0)),null);
f=fixture([3,5],[0,1,2,4],8,all);assert.equal(e.specialForCard(f,c(1)).type,'bomb');
e.act(f,c(1));assert.equal(f.credits?.[0]||0,0);assert.equal(f.field.some(x=>x.id===3),false);assert(!f.bombs?.[0]?.length);
f=fixture([3,5],[0,1,2,4],8,{...all,bomb:false});assert.equal(e.specialForCard(f,c(0)),null);
f=fixture([5],[0,1,2,4],8,all);f.hand.reverse();f.won.reverse();f.turn=1;const aiShake=e.ai(f);assert.equal(aiShake.type,'shake');assert.equal(aiShake.cardId,2);e.act(f,aiShake);assert.equal(f.played.c.id,2);assert.equal(f.hand[1].length,3);assert.equal(f.phase,'draw');assert(e.settlement(f,1).multipliers.includes('1월 흔들기'));assert(!e.settlement(f,0).multipliers.some(x=>x.includes('흔들기')));
console.log('V11 direct-card opportunities, normal play, selected-card shake and AI checks passed');
