const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const {createSkinArt}=require('../src/cards')
const original=Array.from({length:48},(_,id)=>'classic:'+id),legacy=c=>'legacy:'+c.id
let skin='classic'
const art=createSkinArt(legacy,original,()=>skin)
for(let id=0;id<52;id++)assert.equal(art({id}),id<48?original[id]:legacy({id}))
skin='anime'
for(let id=0;id<52;id++)assert.equal(art({id}),legacy({id}))
const css=read('src/style.css'),themes=read('src/achievements.css'),online=read('src/online/style.css')
for(const selector of ['.backrow i,.deck','.card-flight-back','#four-deal-source','.deal-back','.lead-pick-back']){
 const rule=css.split('}').find(r=>r.trim().startsWith(selector+'{'))
 assert(rule?.includes('background:var(--hwatu-back)'),selector)
 assert(rule?.includes('var(--hwatu-back-frame)'),selector)
}
for(const theme of ['gold','jade','obsidian'])assert(themes.includes('body[data-hwatu-theme="'+theme+'"]'))
assert(!online.includes('.four-join-cards .deal-back{background:'))
console.log('Original face and joker selection + shared back-theme CSS verified')
if(process.argv.includes('--browser'))(async()=>{
 const {chromium}=require('playwright')
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
  for(const mode of ['single','online'])for(const viewport of [{width:360,height:800},{width:1100,height:800}]){
   const page=await browser.newPage({viewport})
   await page.route('**/*',r=>r.abort())
   await page.setContent('<style>'+css+'\n'+(mode==='online'?online:'')+'\n'+themes+'</style><main><div id="deck" class="deck"></div><div class="backrow"><i id="opponent"></i></div><div id="normal-motion"></div><dialog id="four-choice"><div id="four-deal-source"></div><div class="four-join-cards"><span class="card deal-back" id="dealt"></span></div><span id="lead" class="lead-pick-back"></span><div id="four-deal-motion"></div></dialog></main>')
   await page.addScriptTag({content:read('src/effects/motion.js')})
   await page.evaluate(()=>{
    document.querySelector('dialog').showModal()
    window.flights=[createCardFlight(document.querySelector('#normal-motion')),createCardFlight(document.querySelector('#four-deal-motion'))]
   })
   const expected={default:'rgb(138, 48, 61)',gold:'rgb(99, 62, 37)',jade:'rgb(32, 89, 84)',obsidian:'rgb(32, 40, 60)'}
   for(const [theme,color] of Object.entries(expected)){
    const result=await page.evaluate(theme=>{
     for(const f of flights)f.cancel()
     document.body.dataset.hwatuTheme=theme
     for(const f of flights) f.fly({from:{left:50,top:50,width:30,height:45},to:{left:120,top:120,width:30,height:45},duration:4000,backOnly:true})
     const readStyle=el=>{const c=getComputedStyle(el);return [c.backgroundImage,c.borderTopColor]}
     return [...document.querySelectorAll('#deck,#opponent,#four-deal-source,#dealt,#lead,.card-flight-back')].map(readStyle)
    },theme)
    assert.equal(result.length,7)
    assert(result[0][0].includes(color),theme+': '+result[0][0])
    for(const value of result)assert.deepEqual(value,result[0],mode+' '+theme+' '+viewport.width)
   }
   console.log(mode,viewport.width+': 4 themes × 7 actual card surfaces matched')
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
