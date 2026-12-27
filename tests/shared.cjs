const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path')
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8')
const e=vm.runInNewContext(read('src/engine.js')+'\nengine()'),contract=require('../src/core/match-view.js')(e)
const policy=require('../src/core/settlement.js')(),ledger=require('../src/ledger.js'),model=require('../src/online/model.js')(e)
for(let n=0;n<300;n++){
 const s=e.deal({...e.defaults,difficulty:n%3,jokerCount:n%5})
 for(let step=0;s.phase!=='end';step++){
  assert(step<150,'common action resolver stalled')
  const i=contract.actor(s),view=contract.board(s,i)
  assert.equal(view.hand,s.hand[i]);assert(!('d' in view));assert(!('hands' in view))
  const x=s.phase==='total'?'total-stop':s.phase==='gukjin'?e.aiGukjin(s):s.phase==='play'?e.ai(s):s.phase==='pick'?s.pending.a[0]:s.phase==='go'?e.aiGo(s):null
  const a=contract.action(s,x),r=contract.resolve(s,i,a)
  assert(r.ok,JSON.stringify({phase:s.phase,a}));assert(!contract.resolve(s,1-i,a).ok)
  e.act(s,r.x)
 }
 const l=ledger({getItem(){return null},setItem(){}})
 l.sync(s)
 if(l.over()&&s.bonuses?.length){s.phase='end';s.winner=l.data.mine?0:1;delete s.settlement}
 let balance=[100,100]
 for(const b of s.bonuses||[]){if(balance.includes(0))break;balance=policy.entry(s,balance,b.i,1,'bonus',b).after}
 const row=policy.entry(s,balance,s.winner??2,1)
 const offline=l.record(s)
 assert.equal(offline.after,row.after[0]);assert.equal(offline.delta,policy.perspective(row,0,'유나').delta)
 assert.equal(policy.perspective(row,1).delta+offline.delta,0)
 assert.equal(row.after[0]+row.after[1],200)
}
const m=model.create(e.defaults,0)
if(m.s.phase!=='end'){assert(model.apply(m,0,{type:'leave'},0));assert.equal(m.balance[0],0);assert.equal(model.snapshot(m,1).rows[0].label,'기권')}
const files=['core/match-view.js','core/settlement.js','components/board.js','components/special.js','components/settings.js','components/report.js','components/gallery.js','effects/motion.js','effects/sound.js']
for(const f of ['index.html','online.html']){
 const html=read(f)
 for(const name of files){assert(html.includes('src/'+name),f+' missing '+name);assert(fs.existsSync(path.join(root,'src',name)))}
 const fields=read('src/components/settings.js')
 for(const k of Object.keys(e.defaults).filter(k=>k!=='difficulty'))assert(fields.includes('name="'+k+'"'),k+' missing shared control')
}
const nodes={}
const el=id=>nodes[id]??={innerHTML:'',dataset:{},clientWidth:800,clientHeight:130,style:{removeProperty(){},setProperty(){}},querySelector(){return {}},querySelectorAll(){return []},classList:{toggle(){}}}
const sandbox={document:{getElementById:el},window:{matchMedia:()=>({matches:false})},getComputedStyle:()=>({paddingLeft:'0',paddingRight:'0',paddingTop:'0',paddingBottom:'0',columnGap:'6',rowGap:'6'}),e}
const make=vm.runInNewContext(read('src/components/board.js')+'\ncreateBoardUI',sandbox)
const b=make({e,art:()=>'/card.webp',getSkin:()=> 'classic',getRules:()=>e.defaults})
const s=e.deal(e.defaults,0)
s.phase='play';s.turn=0
const v={...contract.board(s,0),balance:[100,100]}
b.render(v,{names:['<img onerror=alert(1)>','상대']})
assert(!el('me').innerHTML.includes('<img onerror'));assert(el('me').innerHTML.includes('&lt;img'))
assert.equal(el('deck-count').textContent,v.deckCount+'장')
assert.equal((el('hand').innerHTML.match(/<button class="card/g)||[]).length,v.hand.length)
b.render(v,{locked:true})
assert(!el('hand').innerHTML.includes('<button class="card'))
b.render({...v,seat:1,hand:s.hand[1],actions:[]},{names:['방장','참가자']})
assert(el('me').innerHTML.includes('참가자'));assert(el('ai').innerHTML.includes('방장'))
console.log('300 common action/settlement rounds, seat privacy, common settings/scripts, escaped nickname and locked board checks passed')

