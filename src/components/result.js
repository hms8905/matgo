// Shared, perspective-aware outcome UI: never classify a spectator as a loser.
function roundResult({winner=null,me=0,names=[],spectator=false,delta=null,saleEnded=false,round=null,final=false}={}){
 const drawn=winner==null
 const type=saleEnded?'ended':spectator?'watch':drawn?'draw':winner===me?'win':'loss'
 const title={ended:'판 종료',watch:'관전 종료',draw:'무승부',win:'승리!',loss:'패배'}[type]
 const winnerName=drawn?'':winner===me&&!spectator?'나':names[winner]||'상대'
 const subtitle=saleEnded?'광팔기로 포인트 소진':drawn?'나가리 · 이번 판 무승부':winnerName+' 승리'
 return {type,title,subtitle,delta:Number.isFinite(delta)?delta:null,round,final}
}
function resultCard(notice,report=false){
 const panel=document.createElement('div');panel.className='result-panel result-'+notice.type+(report?' report-result':'')
 const add=(tag,cls,value)=>{const e=document.createElement(tag);e.className=cls;e.textContent=value;panel.append(e)}
 if(notice.round!=null)add('span','result-round',notice.round+'판 결과'+(notice.final?' · 대결 종료':''))
 add(report?'h2':'strong','result-title',notice.title)
 if(notice.type!=='win')add('span','result-winner',notice.subtitle)
 else if(notice.final)add('span','result-winner','대결 종료')
 if(notice.delta!==null)add('span','result-points','정산 '+(notice.delta>0?'+':'')+notice.delta+'P')
 return panel
}
function renderRoundResult(element,notice){
 if(!element)return
 const key=notice?JSON.stringify(notice):''
 if(element.dataset.resultKey===key)return
 element.dataset.resultKey=key
 element.replaceChildren(...(notice?[resultCard(notice)]:[]));element.hidden=!notice
}
if(typeof module!=='undefined')module.exports={roundResult,resultCard,renderRoundResult}
