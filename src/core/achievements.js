// Browser-local collection. No game points, rule settings or Firebase writes.
const ACHIEVEMENT_KEY='moonlit-achievements-v36'
const ACHIEVEMENT_GROUPS=['기록','대전','화투','특수 상황']
const ACHIEVEMENT_REWARDS=[
 {id:'gold',kind:'card',label:'금빛 화투',detail:'금색 테두리와 밤색 문양 뒷면'},
 {id:'jade',kind:'card',label:'비취 화투',detail:'비취색 테두리와 격자 문양 뒷면'},
 {id:'obsidian',kind:'card',label:'흑요석 화투',detail:'은빛 테두리와 검푸른 뒷면'},
 {id:'plum',kind:'table',label:'자색 매화판',detail:'자주색 직물과 황동 테두리'},
 {id:'blue',kind:'table',label:'청람 유리판',detail:'차분한 남색과 은빛 테두리'},
 {id:'royal',kind:'table',label:'황실 자단판',detail:'짙은 적갈색과 금빛 테두리'},
 {id:'champion',kind:'table',label:'월계관 우승판',detail:'녹금색 벨벳과 월계관을 연상시키는 테두리'},
 {id:'dawn',kind:'background',label:'새벽 안개',detail:'푸른 새벽빛 그라데이션'},
 {id:'moon',kind:'background',label:'달빛 정원',detail:'보라색 달빛과 은은한 별빛'},
 {id:'stars',kind:'background',label:'별이 내리는 밤',detail:'남색 밤하늘과 작은 별들'}
]
const ACHIEVEMENTS=[
 ['first','기록','달빛에 첫발','첫 정상 판 종료','played',1],
 ['ten','기록','화투에 익숙해지다','정상 판 10회 종료','played',10],
 ['fifty','기록','달빛의 단골','정상 판 50회 종료','played',50],
 ['win','기록','첫 승리','첫 승리','wins',1,'gold'],
 ['wins10','기록','승부사','10회 승리','wins',10,'obsidian'],
 ['wins50','기록','달빛의 고수','50회 승리','wins',50],
 ['streak','기록','연승 가도','3연승 기록','bestStreak',3,'plum'],
 ['score20','기록','한 방의 미학','한 판 20점 이상 승리','bestPoints',20,'royal'],
 ['score50','기록','전설의 한 판','한 판 50점 이상 승리','bestPoints',50],
 ['hard','대전','고수 사냥꾼','고수 AI 상대 승리','hardWins',1],
 ['rivals','대전','오랜 인연','서로 다른 AI 5명에게 승리','rivalCount',5,'dawn'],
 ['gostop','대전','삼인삼색','3인 고스톱 첫 승리','threeWins',1,'blue'],
 ['four','대전','네 명의 달밤','4인 고스톱 첫 승리','fourWins',1,'moon'],
 ['online','대전','달빛 너머','온라인 첫 승리','onlineWins',1,'stars'],
 ['online10','대전','실전 승부사','온라인 10회 승리','onlineWins',10],
 ['tournament','대전','달빛 챔피언','토너먼트 첫 우승','tournamentWins',1,'champion'],
 ['tournament3','대전','왕좌의 주인','토너먼트 3회 우승','tournamentWins',3],
 ['tournamentHard','대전','최정상의 승부','고수 난이도 토너먼트 우승','tournamentHardWins',1],
 ['spectate','대전','한 판 쉬어가기','4인 고스톱 관전 완료','spectated',1],
 ['sale','대전','빛나는 거래','광팔기로 빠진 판 관전 완료','sold',1],
 ['go','화투','한 번 더!','고를 선언한 판 종료','goRounds',1],
 ['go3','화투','끝없는 도전','3고 이상 선언하고 승리','bestGoWin',3],
 ['bright3','화투','빛을 모으는 자','광 3장 이상 획득','bestBright',3],
 ['bright5','화투','오광의 주인','한 판에 오광 완성','bestBright',5],
 ['godori','화투','삼조의 노래','고도리 완성','godori',1],
 ['red','화투','홍빛 띠','홍단 완성','red',1],
 ['blue','화투','푸른 띠','청단 완성','blue',1],
 ['grass','화투','풀빛 띠','초단 완성','grass',1],
 ['joker','화투','행운의 조커','조커 카드 획득 10장 누적','joker',10],
 ['bomb','특수 상황','폭탄 전문가','폭탄 5회 사용','bomb',5,'jade'],
 ['shake','특수 상황','흔들어 봐','흔들기 3회 사용','shake',3],
 ['ppuk','특수 상황','뻑의 아픔','뻑 5회 경험','ppuk',5],
 ['recover','특수 상황','복수의 한 수','뻑 회수 3회 성공','recover',3],
 ['self','특수 상황','전화위복','자뻑 회수 성공','selfRecover',1],
 ['jjok','특수 상황','쪽!','쪽 5회 성공','jjok',5],
 ['ttadak','특수 상황','따닥!','따닥 3회 성공','ttadak',3],
 ['sweep','특수 상황','싹쓸이','쓸 3회 성공','sweep',3],
 ['total','특수 상황','총통의 위엄','총통 승리','total',1],
 ['threePpuk','특수 상황','기적의 삼뻑','삼뻑 승리','threePpuk',1]
].map(([id,group,title,description,metric,target,reward])=>({id,group,title,description,metric,target,reward}))
function createAchievements(storage,clock=Date.now){
 const kinds=['card','table','background'],metrics=[...new Set(ACHIEVEMENTS.map(a=>a.metric)), 'streak']
 const int=(n,max=1e8)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0
 const fresh=()=>({version:1,stats:{},unlocked:{},rivals:{},seen:[],tournamentSeen:[],appearance:{card:'default',table:'default',background:'default'}})
 const reward=id=>ACHIEVEMENT_REWARDS.find(r=>r.id===id)
 const owns=(s,id)=>id==='default'||ACHIEVEMENTS.some(a=>a.reward===id&&s.unlocked[a.id])
 function clean(raw){
  const s=fresh()
  if(raw?.version!==1)return s
  for(const k of metrics)s.stats[k]=int(raw.stats?.[k])
  for(const a of ACHIEVEMENTS)if(Number.isFinite(raw.unlocked?.[a.id])&&raw.unlocked[a.id]>0)s.unlocked[a.id]=raw.unlocked[a.id]
  for(const [id,val] of Object.entries(raw.rivals||{}).slice(0,128))if(/^[a-z][a-z0-9-]{0,39}$/.test(id)&&val===true)s.rivals[id]=true
  s.stats.rivalCount=Object.keys(s.rivals).length
  if(Array.isArray(raw.seen))s.seen=raw.seen.filter(t=>typeof t==='string'&&t.length<=180).slice(-512)
  if(Array.isArray(raw.tournamentSeen))s.tournamentSeen=raw.tournamentSeen.filter(t=>typeof t==='string'&&t.startsWith('tournament:')&&t.length<=180).slice(-128)
  for(const k of kinds){const id=raw.appearance?.[k];if(reward(id)?.kind===k&&owns(s,id))s.appearance[k]=id}
  return s
 }
 let saved=!!storage,state=fresh()
 function load(){if(!storage||!saved)return;try{state=clean(JSON.parse(storage.getItem(ACHIEVEMENT_KEY)||'null'))}catch{saved=false}}
 function save(){if(!storage||!saved)return;try{storage.setItem(ACHIEVEMENT_KEY,JSON.stringify(state))}catch{saved=false}}
 function snapshot(){load();return {stats:{...state.stats},unlocked:{...state.unlocked},appearance:{...state.appearance},saved}}
 function record(r,token){
  if(!r||![2,3,4].includes(r.mode)||!['win','loss','draw','spectate'].includes(r.result)||typeof token!=='string'||!token||token.length>180||r.result==='spectate'&&r.mode!==4)return []
  load();if(state.seen.includes(token))return []
  const x=state.stats,add=(k,n=1)=>{x[k]=int((x[k]||0)+n)},max=(k,n)=>{x[k]=Math.max(x[k]||0,n)}
  if(r.result==='spectate'){add('spectated');if(r.sale)add('sold')}
  else{
   add('played')
   if(r.result==='win'){
    add('wins');add('streak');max('bestStreak',x.streak);max('bestPoints',int(r.points));max('bestGoWin',int(r.go,48))
    if(r.mode===3)add('threeWins');if(r.mode===4)add('fourWins')
    if(r.online)add('onlineWins')
    else{
     if(r.hard)add('hardWins')
     for(const id of Array.isArray(r.rivals)?r.rivals.slice(0,3):[])if(typeof id==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(id))state.rivals[id]=true
     x.rivalCount=Object.keys(state.rivals).length
    }
   }else x.streak=0
   if(int(r.go,48))add('goRounds')
   max('bestBright',int(r.bright,5))
   for(const k of ['godori','red','blue','grass','total','threePpuk'])if(r[k]===true)add(k)
   for(const k of ['joker','bomb','shake','ppuk','recover','selfRecover','jjok','ttadak','sweep'])add(k,int(r[k],48))
  }
  return unlock(token)
 }
 function unlock(token){
  state.seen.push(token);state.seen=state.seen.slice(-512)
  const unlocked=ACHIEVEMENTS.filter(a=>!state.unlocked[a.id]&&(state.stats[a.metric]||0)>=a.target)
  for(const a of unlocked)state.unlocked[a.id]=Math.max(1,clock())
  save();return unlocked
 }
 function recordTournament(level,token){
  if(![0,1,2].includes(level)||typeof token!=='string'||!token.startsWith('tournament:')||token.length>180)return []
  load();if(state.seen.includes(token)||state.tournamentSeen.includes(token))return []
  state.tournamentSeen.push(token);state.tournamentSeen=state.tournamentSeen.slice(-128)
  const x=state.stats;x.tournamentWins=int((x.tournamentWins||0)+1)
  if(level===2)x.tournamentHardWins=int((x.tournamentHardWins||0)+1)
  return unlock(token)
 }
 function equip(kind,id){
  load()
  if(!kinds.includes(kind)||id!=='default'&&(reward(id)?.kind!==kind||!owns(state,id)))return false
  state.appearance[kind]=id;save();return true
 }
 load()
 return {snapshot,record,recordTournament,equip}
}
if(typeof module!=='undefined')module.exports={createAchievements,ACHIEVEMENTS,ACHIEVEMENT_REWARDS,ACHIEVEMENT_KEY}
