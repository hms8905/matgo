const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const html=read('index.html'),game=read('src/game.js'),css=read('src/style.css'),tourCss=read('src/tournament.css'),tour=read('src/components/tournament.js')
const nav=html.match(/<nav\b[^>]*>(.*?)<\/nav>/s)[1]
assert.deepEqual([...nav.matchAll(/id="([^"]+)"/g)].map(x=>x[1]),['single-mode-open','online-link','sound','new','settings-open','achievements-open','tournament-open'])
assert.match(nav,/<a id="online-link"[^>]*href="online.html\?v=46"/)
assert.match(nav,/id="single-mode-open" aria-haspopup="dialog" aria-controls="single-mode-dialog"/)
const modes=[...html.matchAll(/data-single-mode="([^"]+)" href="([^"]+)"/g)].map(([,mode,href])=>({mode,href:href.replaceAll('&amp;','&')}))
assert.deepEqual(modes.map(x=>x.mode),['matgo','gostop','four','tournament'])
for(const {mode,href} of modes){const p=new URL(href,'https://example.test/index.html').searchParams;assert.equal(p.get('mode')||'matgo',mode);assert.equal(p.get('v'),'46')}
const display=html.match(/<fieldset id="display-settings">([\s\S]*?)<\/fieldset>/)[1]
assert.match(display,/<button type="button" id="guide" aria-pressed="false"/)
assert.match(display,/<button type="button" id="rules-open" aria-haspopup="dialog" aria-controls="box"/)
assert.match(css,/#settings\.display-only \.settings-body>:not\(#display-settings\)/)
assert(!tourCss.includes('.tournament-mode #settings-open'))
assert(!tourCss.includes('.tournament-mode #online-link'))
assert.match(tour,/button\('싱글 모드 선택',onModeSelect/)
assert.match(tour,/online\.href='online.html\?v=46'/)
const block=game.slice(game.indexOf(" const modeDialog="),game.indexOf(" $('sound').onclick="))
assert(block.includes("modeDialog.addEventListener('close'"))
for(const {mode:singleMode} of modes){
 let renders=0,clears=0,toggled=false,closed=0
 const links=modes.map(({mode})=>({dataset:{singleMode:mode},attrs:{},setAttribute(k,v){this.attrs[k]=v}}))
 const modal={open:false,showModal(){this.open=true},close(){this.open=false;closed++;this.onclose()},querySelectorAll(){return links},addEventListener(k,fn){this['on'+k]=fn}}
 const nodes={'single-mode-dialog':modal}
 const $=id=>nodes[id]??={setAttribute(k,v){this[k]=v}}
 const context={$,singleMode,labels:false,starting:false,dealing:false,decisionBusy:false,showingOutcome:()=>false,timer:1,clearTimeout(){clears++},render(){renders++},achievementUI:{dialog:{open:false}},tourUI:null,document:{body:{classList:{toggle(k,v){assert.equal(k,'show-labels');toggled=v}}}}}
 vm.runInNewContext(block,context)
 assert.equal(links.filter(l=>l.attrs['aria-current']==='page').length,1)
 const active=links.find(l=>l.attrs['aria-current']==='page')
 assert.equal(active.dataset.singleMode,singleMode)
 assert.equal(links.filter(l=>l.onclick).length,1)
 $('single-mode-open').onclick();assert(modal.open);assert.equal(clears,1);assert(vm.runInNewContext('dialogOpen()',context))
 let prevented=false;active.onclick({preventDefault(){prevented=true}});assert(prevented);assert.equal(closed,1);assert.equal(renders,1);assert(!modal.open)
 $('single-mode-open').onclick();$('single-mode-close').onclick();assert.equal(renders,2)
 context.decisionBusy=true;$('single-mode-open').onclick();assert(!modal.open)
 $('guide').onclick();assert(toggled);assert.equal($('guide')['aria-pressed'],'true');assert.equal($('guide-state').textContent,'켜짐')
 $('guide').onclick();assert(!toggled);assert.equal($('guide')['aria-pressed'],'false');assert.equal($('guide-state').textContent,'꺼짐')
 $('settings').open=true;assert(vm.runInNewContext('dialogOpen()',context))
 $('settings').open=false;$('box').open=true;assert(vm.runInNewContext('dialogOpen()',context))
}
assert.match(game,/if\(dialogOpen\(\)\)return\s*if\(s\.phase==='draw'/)
assert.match(game,/if\(tournamentMode\)\{clearTimeout\(timer\);settings\.showModal\(\);return\}/)
assert.match(game,/e\.preventDefault\(\);if\(tournamentMode\)return/)
assert.match(game,/onModeSelect:openSingleMode/)
console.log('Single menu navigation, current selection, modal pause/resume, instant labels and tournament display-only settings checks passed')
