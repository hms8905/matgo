const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../src/online/emotes.js','utf8').replace(/^export /gm,'')
const seat=vm.runInNewContext(src+'\nemoteSeat'),slots=['host','guest','guest2','guest3']
for(const n of [2,3])for(let self=0;self<n;self++){
 const v={seat:self,handCounts:Array(n).fill(7),phase:'play'}
 for(let id=0;id<n;id++){
  const rel=(id-self+n)%n,r=seat(slots[id],v,id===self)
  assert.equal(r.anchor,['me','ai','ai2'][rel])
  assert.equal(r.side,['own','left','right'][rel])
 }
}
// Verify exact actual fourTable.settle ordering for all dealer rotations and sitters.
// Duplicate nicknames cannot affect placement because room identities are used.
const engine=vm.runInNewContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8')+'\nengine(3)')
const make=require('../src/core/four-table.js')(engine)
for(let dealer=0;dealer<4;dealer++){
 const pre=make.prepare(engine.defaults,dealer,[0,1,2,3])
 for(const sitter of pre.order.filter(x=>x!==dealer)){
  const round=make.settle(pre,sitter,false,{brightPrice:1,sellDouble:true})
  for(let self=0;self<4;self++){
   const spectator=self===sitter,local=spectator?0:round.seats.indexOf(self)
   const v={seat:local,spectator,handCounts:[7,7,7],phase:'play',table:{sitter,order:pre.order}}
   for(let id=0;id<4;id++){
    const rel=(round.seats.indexOf(id)-local+3)%3,r=seat(slots[id],v,id===self)
    assert.equal(r.anchor,id===sitter?'match-round':['me','ai','ai2'][rel])
    if(spectator&&id===self)assert.equal(r.role,'나 · 관전')
    if(spectator&&id===round.seats[0])assert.equal(r.role,'하단 플레이어')
   }
  }
 }
}
console.log('All 2/3/4-player sender placements, clockwise ordering, rotated seats and spectator identity passed')
