// Original fictional character dialogue; no game-rule state is modified here.
const characterMoods={
 neutral:{label:'평상시',path:null},
 focus:{label:'집중',path:'assets/expressions/focus.webp'},
 smug:{label:'자신감',path:'assets/expressions/smug.webp'},
 happy:{label:'기쁨',path:'assets/expressions/happy.webp'},
 surprise:{label:'놀람',path:'assets/expressions/surprise.webp'},
 worried:{label:'당황',path:'assets/expressions/worried.webp'},
 pout:{label:'아쉬움',path:'assets/expressions/pout.webp'}
}
const reactionMoods={
 start:'neutral',think:'focus',lead:'smug',behind:'worried',ownGain:'happy',otherGain:'focus',
 ownGo:'smug',otherGo:'surprise',ownBomb:'happy',otherBomb:'surprise',
 ownShake:'smug',otherShake:'worried',ownPpuk:'pout',otherPpuk:'smug',
 ownRecover:'happy',otherRecover:'worried',ownTrick:'happy',otherTrick:'surprise',
 ownJoker:'happy',otherJoker:'pout',ownTotal:'happy',otherTotal:'surprise',
 decision:'focus',win:'happy',lose:'pout',draw:'neutral',close:'worried'
}
const characterProfiles={
 gentle:{label:'다정하고 청순한',lines:{
 start:['오늘도 같이 한 판 즐겨요.','천천히 해요. 좋은 패가 오겠죠?','이번엔 제가 선물 같은 패를 받고 싶네요.'],
 think:['음… 어떤 패가 좋을까요?','조금만 생각해 볼게요.','아직 끝까지는 모르겠어요.'],
 lead:['후후, 오늘은 운이 좋은가 봐요.','제가 조금 앞서고 있네요.','이 흐름을 놓치면 아쉽겠어요.'],
 behind:['아직 뒤집을 기회가 있겠죠?','조금 긴장되네요…','침착하게 다시 모아볼게요.'],
 ownGain:['좋은 패가 들어왔어요!','앗, 이건 기분 좋네요.','조금씩 모이고 있어요.'],
 otherGain:['예쁜 패를 가져가셨네요.','아, 그 패를 노리고 있었는데.','잘 고르셨어요.'],
 ownGo:['조금만 더 욕심내도 될까요? 고!','이번엔 용기를 내볼게요. 고!'],
 otherGo:['고라니… 저는 조금 떨려요.','그러면 저도 열심히 따라갈게요.'],
 ownBomb:['와, 네 장이 한꺼번에!','이렇게 딱 맞다니, 기뻐요.'],
 otherBomb:['앗! 폭탄은 너무하잖아요…','와, 그 패를 전부 가지고 계셨군요.'],
 ownShake:['제 패를 보여드릴게요. 살짝 흔들기!','이번엔 용기를 내서 흔들게요.'],
 otherShake:['세 장이나요? 긴장되네요.','그렇게 자신이 있으셨군요.'],
 ownPpuk:['아… 뻑이라니. 아쉬워요.','기껏 모은 패가 바닥에 남았네요.'],
 otherPpuk:['앗, 바닥에 세 장이 남았어요.','다음에 누가 가져갈까요?'],
 ownRecover:['드디어 그 패를 가져왔어요!','기다린 보람이 있네요.'],
 otherRecover:['아… 아껴둔 피까지 가져가시네요.','그 뻑을 가져가셨군요.'],
 ownTrick:['이런 행운이 다 있네요!','잘 맞았어요. 기분 좋아요.'],
 otherTrick:['어머, 그런 패가 나오다니!','이번엔 정말 운이 좋으시네요.'],
 ownJoker:['조커! 작은 선물을 받은 것 같아요.','보너스패라니, 좋아요.'],
 otherJoker:['조커는 제 쪽으로도 와주면 좋겠네요.','오, 좋은 보너스패예요.'],
 ownTotal:['같은 월이 전부 제 손에 왔어요!','이런 패를 받을 줄은 몰랐어요.'],
 otherTotal:['총통이라니! 정말 운이 좋으시네요.','벌써 네 장이 다 모였다고요?'],
 decision:['점수를 잘 살펴보고 결정해요.','지금이 중요한 순간이네요.'],
 win:['제가 이겼어요! 함께해서 즐거웠어요.','후후, 이번 판은 제 승리네요.','좋은 승부였어요.'],
 lose:['졌네요… 그래도 정말 재미있었어요.','오늘은 제가 한 수 배웠어요.','축하해요! 다음엔 조금 더 잘해볼게요.'],
 draw:['비겼네요. 고생했어요!','다음 판에는 승부가 나겠죠?'],
 close:['끝까지 방심하면 안 되겠어요.','마지막까지 조심해야겠네요.']
 }},
 playful:{label:'장난기 많은',lines:{
 start:['자, 오늘의 하이라이트는 누가 가져갈까?','한 판 가볍게 붙어볼까?','오늘도 내 운 좀 보여줄게♪'],
 think:['흐음, 여기서 어떤 패를 낼까?','작전 회의 중… 혼자서!','이 패는 조금 더 숨겨둘까?'],
 lead:['어라? 벌써 내가 앞서는데?','좋아, 흐름 아주 예쁘고~','후후, 슬슬 내 차례지!'],
 behind:['잠깐, 나 아직 안 끝났거든?','이거 분위기가 심상치 않은데…','작전 변경! 역전 가자!'],
 ownGain:['럭키! 이거 내 거야~','좋았어, 한 장 더 챙길게!','이 맛에 맞고 하지♪'],
 otherGain:['오호, 제법인데?','앗, 그거 내가 찜했는데!','이번엔 네가 한 건 했네.'],
 ownGo:['여기서 멈추면 재미없지. 고!','한 번 더! 하이라이트 가자!'],
 otherGo:['고? 와, 자신감 대박인데!','이야, 승부욕 제대로네?'],
 ownBomb:['짜잔! 폭탄 배달 왔습니다!','네 장 한 번에! 깔끔하지?'],
 otherBomb:['아니 잠깐, 폭탄 반칙 아니야?!','으악! 내 피 돌려줘~'],
 ownShake:['자, 공개합니다! 흔들~ 흔들!','이 정도 패면 흔들어줘야지.'],
 otherShake:['오? 그렇게 자신 있다고?','세 장이나?! 설마…'],
 ownPpuk:['아앗! 이건 내 클립에 넣지 마!','뻑이라니, 배신당했어…'],
 otherPpuk:['어라? 바닥에 선물을 놓고 갔네?','앗, 세 장짜리 탑이다!'],
 ownRecover:['반가워, 기다리고 있었다구!','회수 성공! 기분 최고.'],
 otherRecover:['잠깐만, 내 피까지 가져가면 어떡해!','우와, 그 뻑을 챙겨가네.'],
 ownTrick:['잭팟! 타이밍 완벽했어.','오늘 운이 나 좋아하나 봐!'],
 otherTrick:['엥?! 그게 맞는다고?','와, 이건 인정해야겠네.'],
 ownJoker:['조커 등장! 감사합니다~','보너스는 언제나 환영이지.'],
 otherJoker:['조커야, 내 쪽에도 좀 와줘!','아, 내 몫의 행운이 저기 갔네.'],
 ownTotal:['대박! 오늘 썸네일 각이잖아!','총통! 이걸 내가 받네?!'],
 otherTotal:['뭐야, 시작부터 최종 보스야?','네 장 전부라고? 말도 안 돼!'],
 decision:['멈출까, 한 번 더 달릴까?','이런 순간이 제일 재밌다니까.'],
 win:['승리! 오늘의 MVP는 나야~','이겼다! 박수 주세요♪','후후, 다음 판도 잘 부탁해!'],
 lose:['으으… 리벤지 신청할래!','졌어! 그래도 재밌었으니 인정.','이번 하이라이트는 네 걸로 해!'],
 draw:['비겼네? 우리 둘 다 욕심쟁이야.','이번엔 무승부! 다음 판 가자.'],
 close:['으악, 마지막까지 접전이네!','여기서 실수하면 큰일이야.']
 }},
 tsundere:{label:'새침한 승부사',lines:{
 start:['봐주진 않을 거야. 준비됐지?','흥, 이번엔 진짜로 할 거니까.','딱 한 판만…이라고는 안 했어.'],
 think:['방해하지 마. 생각 중이니까.','패는 끝까지 모르는 법이야.','…계산하고 있는 거야.'],
 lead:['이 정도는 당연하지.','흥, 아직 놀라기는 이르지 않아?','내가 앞서는 건 예상했잖아.'],
 behind:['…아직 승부는 안 끝났어.','흥, 잠깐 운이 좋았을 뿐이야.','지금부터 집중하면 돼.'],
 ownGain:['계획대로야.','이 정도는 쉽게 가져가지.','좋아. 나쁘지 않네.'],
 otherGain:['…그 패는 좀 아깝네.','잘했네. 딱 이번만 인정할게.','흥, 어디까지 가나 보자.'],
 ownGo:['여기서 멈추긴 싫어. 고!','한 번 더 가겠어. 각오해.'],
 otherGo:['고를 한다고? 자신 있나 봐?','흥, 나중에 후회하지 마.'],
 ownBomb:['한꺼번에 가져갈게. 불만 없지?','폭탄이야. 제대로 봤지?'],
 otherBomb:['뭐… 그걸 전부 갖고 있었다고?!','흥! 갑자기 폭탄이라니…'],
 ownShake:['세 장이야. 잘 봐 둬.','숨길 이유 없어. 흔들게.'],
 otherShake:['대담하네. 괜히 무리하지 마.','…세 장이라고?'],
 ownPpuk:['…이건 계산 밖이었어.','뻑이라니. 정말 얄궂네.'],
 otherPpuk:['방심한 거 아니야?','그 패는 내가 챙겨볼까.'],
 ownRecover:['당연히 가져갈 생각이었어.','기다렸던 패야.'],
 otherRecover:['…그걸 가져가다니.','흥, 피까지 가져가는 건 좀 그렇잖아.'],
 ownTrick:['실력이지. …운도 조금.','딱 맞았네. 좋았어.'],
 otherTrick:['우연이겠지! …아마도.','이번엔 좀 놀랐어.'],
 ownJoker:['보너스패군. 나쁘지 않아.','이건 감사히 가져갈게.'],
 otherJoker:['흥, 운도 실력이라지만…','나도 조커 좀 받고 싶다고.'],
 ownTotal:['총통이야. 놀랐어?','이걸 놓칠 순 없지.'],
 otherTotal:['…시작부터 총통이라고?','정말이지 오늘 운이 좋구나.'],
 decision:['여기서는 신중하게 결정해.','계산부터 해야겠어.'],
 win:['당연한 결과야. …재밌긴 했어.','이겼어. 다음에도 도전해 봐.','흥, 꽤 좋은 승부였네.'],
 lose:['…졌어. 한 판 더 해도 되지?','이번엔 네가 잘했어. 진짜로.','흥, 오늘만 인정할게.'],
 draw:['승부는 다음 판으로 미루지.','비겼네. 아직 끝난 건 아니야.'],
 close:['…마지막까지 집중해.','이런 접전은 좀 긴장되네.']
 }}
}
function createCharacter(profile='playful',random=Math.random){
 let key=Object.hasOwn(characterProfiles,profile)?profile:'playful',last=new Map()
 return {
  get profile(){return key},
  setProfile(next){if(Object.hasOwn(characterProfiles,next)){key=next;last.clear()}},
  speak(event){
   if(!Object.hasOwn(reactionMoods,event))event='think'
   const lines=characterProfiles[key].lines[event],prev=last.get(event)
   const choices=lines.filter(t=>t!==prev),line=choices[Math.floor(random()*choices.length)]||lines[0]
   last.set(event,line);return {event,mood:reactionMoods[event],line}
  }
 }
}
// Actor 0 = player, 1 = character. Only new events go into this classifier.
function characterReaction({actor=1,phase='',nextPhase='',action,events=[],gained=0,ownScore=0,otherScore=0,target=7,remaining=10,winner}={}){
 if(nextPhase==='end')return winner===1?'win':winner===0?'lose':'draw'
 const own=actor===1,side=(event)=> (own?'own':'other')+event
 if(nextPhase==='total')return side('Total')
 if(action==='go')return side('Go')
 if(action?.type==='bomb')return side('Bomb')
 if(action?.type==='shake')return side('Shake')
 if(events.some(t=>t.startsWith('자뻑 회수')||t.startsWith('뻑 회수')))return side('Recover')
 if(events.some(t=>/^뻑 ·|^첫뻑|^2연뻑|^3연뻑/.test(t)))return side('Ppuk')
 if(events.some(t=>/^쪽|^따닥|^첫따닥|^쓸/.test(t)))return side('Trick')
 if(events.some(t=>t.startsWith('조커')))return side('Joker')
 if(nextPhase==='go'||nextPhase==='gukjin')return 'decision'
 if(ownScore>=target-2&&otherScore>=target-2&&remaining<=4)return 'close'
 if(ownScore-otherScore>=4)return 'lead'
 if(otherScore-ownScore>=4)return 'behind'
 if(gained>=2)return side('Gain')
 return 'think'
}
if(typeof module!=='undefined'&&module.exports)module.exports={characterMoods,characterProfiles,reactionMoods,createCharacter,characterReaction}
