const assert=require('node:assert/strict')
const {characterMoods,characterProfiles,reactionMoods,createCharacter,characterReaction:r}=require('../src/character.js')
let count=0
for(const key of Object.keys(characterProfiles)){
 const c=createCharacter(key,()=>0)
 for(const event of Object.keys(reactionMoods)){
  const a=c.speak(event),b=c.speak(event)
  assert(a.line&&a.line!==b.line);assert(characterMoods[a.mood]);count+=characterProfiles[key].lines[event].length
 }
}
assert.equal(r({actor:1,action:{type:'bomb'}}),'ownBomb')
assert.equal(r({actor:0,action:{type:'bomb'}}),'otherBomb')
assert.equal(r({actor:0,action:{type:'shake'}}),'otherShake')
assert.equal(r({actor:1,events:['뻑 · 세 장을 바닥에']}),'ownPpuk')
assert.equal(r({actor:0,events:['자뻑 회수 · 상대 피']}),'otherRecover')
assert.equal(r({actor:1,events:['따닥']}),'ownTrick')
assert.equal(r({actor:0,action:'go'}),'otherGo')
assert.equal(r({actor:1,nextPhase:'end',winner:0}),'lose')
assert.equal(r({actor:0,nextPhase:'end',winner:1}),'win')
assert.equal(r({nextPhase:'end',winner:null}),'draw')
assert.equal(r({ownScore:5,otherScore:1}),'lead')
assert.equal(r({ownScore:0,otherScore:5}),'behind')
assert.equal(r({nextPhase:'gukjin'}),'decision')
const c=createCharacter('not-valid');assert.equal(c.profile,'playful')
c.setProfile('gentle');assert.equal(c.profile,'gentle')
console.log('Character profiles, '+count+' original dialogue lines, seven moods and event priority passed')
