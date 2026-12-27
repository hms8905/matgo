const assert=require('node:assert/strict')
const {characterMoods,characterProfiles,reactionMoods,characterCatalog,characterProfile,normalizeCharacter,createCharacter,characterReaction:r}=require('../src/character.js')
assert.deepEqual(Object.fromEntries(Object.entries(characterCatalog).map(([id,c])=>[id,c.name])),{mira:'미라',yuna:'유나',kai:'카이',seorin:'서린',ren:'렌',leon:'레온',luna:'루나',sia:'시아',jet:'제트',arin:'아린'})
for(const c of Object.values(characterCatalog))assert.equal(c.name,c.short)
let count=0
for(const [id,opponent] of Object.entries(characterCatalog))for(const key of opponent.profiles){
 const c=createCharacter(key,()=>0,id);assert.equal(c.profile,key)
 for(const event of Object.keys(reactionMoods)){
  const a=c.speak(event),b=c.speak(event)
  assert(a.line&&a.line!==b.line);assert(characterMoods[a.mood]);assert(characterProfiles[key].lines[event].includes(a.line));count+=characterProfiles[key].lines[event].length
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

const fs=require('node:fs'),path=require('node:path')
for(const [id,opponent] of Object.entries(characterCatalog)){
 assert.equal(Object.keys(opponent.art).length,7)
 for(const file of Object.values(opponent.art))assert(fs.statSync(path.join(__dirname,'..',file)).size>1000,file)
}
assert.equal(characterProfile('kai','playful'),'calm')
assert.equal(normalizeCharacter('unknown'),'yuna')
const kai=createCharacter('bold',()=>0,'kai');kai.setProfile('gentle');assert.equal(kai.profile,'bold')
assert.equal(createCharacter(undefined,()=>0,'kai').profile,'calm')
const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
const ledger=require('../src/ledger.js')
let y=ledger(storage),k=ledger(storage,'카이','kai')
const round=()=>({phase:'end',winner:1,settlement:{base:7,points:7,multipliers:[]}})
y.record(round());assert.equal(y.data.mine,93);assert.equal(k.data.mine,100)
const result=k.record(round());assert(result.line.includes('카이'));assert.equal(k.data.mine,93)
assert.equal(ledger(storage).data.mine,93);assert.equal(ledger(storage,'카이','kai').data.mine,93)
k.reset();assert.equal(ledger(storage).data.mine,93);assert.equal(ledger(storage,'카이','kai').data.mine,100)
console.log('Independent AI opponents, all portrait paths and per-opponent saved records verified')
