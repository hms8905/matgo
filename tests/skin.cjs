const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const {createSkinArt,hasClassicCardSet,normalizeCardSkin,readCardSkin,updateCardSkinSelect,createClassicJokerArt}=require('../src/cards')
const {createDealMotion}=require('../src/effects/deal')
const {createCardFlight}=require('../src/effects/motion')
const e=vm.runInNewContext(read('src/engine.js')+'\nengine(3)')
const classic=Array.from({length:48},(_,i)=>'classic-'+i),legacy=c=>'anime-'+c.id
let skin='classic',canvasCount=0
const previousDocument=global.document,previousStorage=global.localStorage
global.document={createElement(tag){
 assert.equal(tag,'canvas');canvasCount++
 const commands=[],ctx=new Proxy({},{get(target,key){return (...args)=>commands.push([key,...args])},set(target,key,value){commands.push([key,value]);return true}})
 return {getContext:()=>ctx,toDataURL:()=> 'data:image/mock;base64,'+Buffer.from(JSON.stringify(commands)).toString('base64')}
}}
try{
 assert(hasClassicCardSet(classic));assert(!hasClassicCardSet(classic.slice(0,47)))
 const missing=classic.slice();delete missing[10];assert(!hasClassicCardSet(missing))
 const art=createSkinArt(legacy,classic,()=>skin)
 for(const c of e.cards.slice(0,48))assert.equal(art(c),classic[c.id])
 const bonuses=Array.from(e.cards.slice(48),c=>art(c))
 assert.equal(bonuses.length,4);assert.equal(new Set(bonuses).size,4);assert.equal(canvasCount,4)
 for(const c of e.cards.slice(48)){assert.notEqual(art(c),legacy(c));assert.equal(art(c),bonuses[c.id-48])}
 assert.equal(canvasCount,4,'each classic joker should be rendered once')
 skin='anime';for(const c of e.cards)assert.equal(art(c),legacy(c))
 skin='classic';assert.equal(art(e.cards[48]),bonuses[0])
 assert.equal(art({...e.cards[32],k:'쌍피'}),classic[32],'gukjin ID must never change artwork')
 for(const incomplete of [[],missing]){const broken=createSkinArt(legacy,incomplete,()=>skin);for(const c of e.cards)assert.equal(broken(c),legacy(c))}
 assert.equal(normalizeCardSkin('classic',false),'anime')
 global.localStorage={getItem:()=> 'anime'};assert.equal(readCardSkin('classic',true),'anime')
 global.localStorage={getItem:()=> 'classic'};assert.equal(readCardSkin('classic',false),'anime')
 global.localStorage={getItem(){throw Error('blocked')}};assert.equal(readCardSkin('classic',true),'classic')
 const option={},select={querySelector:()=>option};updateCardSkinSelect(select,'anime',false);assert(option.disabled);assert.equal(select.value,'anime')
 const make=vm.runInNewContext(read('src/components/board.js')+'\ncreateBoardUI')
 const board=make({e,art,getSkin:()=>skin,getRules:()=>e.defaults})
 for(const mode of ['classic','anime']){
  skin=mode
  for(const c of e.cards){
   const html=board.card(c);assert(html.includes('src="'+art(c)+'"'));assert.equal(html.includes('classic-card'),mode==='classic')
  }
 }
 const element=html=>{
  const classes=new Set(html.includes('classic-card')?['classic-card']:[]),src=html.match(/src="([^"]+)"/)?.[1]
  return {classes,classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},querySelector:()=>src?{src}:null}
 }
 const run=async()=>{
  const source={getBoundingClientRect:()=>({left:0,top:0,width:25,height:40})}
  for(const count of [2,3,4])for(const mode of ['classic','anime']){
   skin=mode
   const hand=Array.from(e.cards.slice(45,52),c=>({element:element(board.card(c)),faceUp:true}))
   // Opponents have no revealed artwork even if a target happens to contain an image.
   const back={element:element(board.card(e.cards[0])),faceUp:false}
   const field=Array.from(e.cards.slice(0,6),c=>({element:element(board.card(c)),faceUp:true}))
   const events=[],flight={cancel(){},fly(options){events.push(options);return Promise.resolve()}}
   const deal=createDealMotion({animate(){}},{flight,reduced:()=>false})
   const playing=deal.play({source,hands:[hand,...Array.from({length:count-1},()=>[back])],field})
   skin=mode==='classic'?'anime':'classic' // a preference change cannot replace already rendered targets
   await playing
   for(const item of events){
    if(item.backOnly){assert.equal(item.src,null);assert.equal(item.skin,null)}
    else{assert.equal(item.skin,mode);assert.equal(item.src,item.target.querySelector('img').src)}
   }
  }
  // Real card flight tags the face CSS identically and never creates hidden face images.
  const rect={left:0,top:0,width:25,height:40}
  const makeNode=tag=>({tag,style:{},children:[],className:'',append(...x){this.children.push(...x)},remove(){},animate(){return {finished:Promise.resolve(),cancel(){}}}})
  global.document={createElement:makeNode,querySelectorAll:()=>[]}
  const oldMatch=global.matchMedia;global.matchMedia=()=>({matches:false})
  try{
   const rendered=[],layer=makeNode('div');layer.append=n=>rendered.push(n);layer.replaceChildren=()=>{}
   const flight=createCardFlight(layer)
   await flight.fly({src:'classic-face',skin:'classic',from:rect,to:rect,flip:true})
   await flight.fly({src:'anime-face',skin:'anime',from:rect,to:rect,flip:true})
   await flight.fly({src:'private-face',skin:'classic',from:rect,to:rect,backOnly:true})
   assert.equal(rendered[0].className,'card-flight flight-classic')
   assert.equal(rendered[1].className,'card-flight flight-anime')
   assert.equal(rendered[2].className,'card-flight')
   assert(rendered[2].children.every(c=>c.tag!=='img'))
  }finally{global.matchMedia=oldMatch}
  const online=read('src/online/main.js'),a=online.indexOf('function applyQueuedSkin('),b=online.indexOf('async function drainPresentation(',a)
  const scope={skin:'classic',classicAvailable:true,pendingSkin:null,view:{round:1},motionBusy:true,$:()=>select,normalizeCardSkin,updateCardSkinSelect}
  vm.runInNewContext(online.slice(a,b)+'\nqueueSkin("anime");applyQueuedSkin({round:1,phase:"join"},{round:1,phase:"play"})',scope)
  assert.equal(scope.skin,'classic');assert.equal(scope.pendingSkin,'anime')
  vm.runInNewContext('applyQueuedSkin({round:1,phase:"end"},{round:2,phase:"join"})',scope)
  assert.equal(scope.skin,'anime');assert.equal(scope.pendingSkin,null)
  scope.view=null;scope.motionBusy=false;vm.runInNewContext('queueSkin("classic")',scope);assert.equal(scope.skin,'classic')
  const game=read('src/game.js'),css=read('src/style.css')
  assert.match(game,/if\(pendingCardSkin!==null\)\{cardSkin=pendingCardSkin;/)
  assert.match(css,/\.card-flight\.flight-classic img\{background:#e60012;object-fit:contain\}/)
  assert.match(css,/\.card-flight\.flight-anime img\{background:#f9eed1;object-fit:cover\}/)
  console.log('52 cards in both skins; four original cached classic jokers; partial asset fallback; public 2/3/4-seat deal images/style; private backs and safe round-boundary skin changes verified')
 }
 run().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>{global.document=previousDocument;global.localStorage=previousStorage})
}catch(err){global.document=previousDocument;global.localStorage=previousStorage;throw err}
