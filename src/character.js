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
// Each AI opponent owns its presentation and personality presets, not game difficulty.
Object.assign(characterProfiles,{
 calm:{label:'차분한 전략가',lines:{
 start:['서두르지 말고, 좋은 승부를 해 보자.','오늘은 어떤 수를 보여 줄지 기대되네.'],
 think:['남은 패부터 살펴보자.','흐름을 읽는 게 중요하지.'],
 lead:['조금 유리해졌어. 아직 방심은 금물이지.','흐름은 이쪽으로 오고 있네.'],
 behind:['괜찮아. 아직 역전할 시간이 있어.','지금은 작은 패부터 모아야겠어.'],
 ownGain:['예상대로 맞았군.','좋아, 필요한 패였어.'],
 otherGain:['좋은 선택이었어.','그 패는 네가 먼저 챙겼네.'],
 ownGo:['계산은 끝났어. 고.','한 번 더 이어가도 되겠어. 고!'],
 otherGo:['고라… 그 자신감, 기억해 둘게.','그럼 나는 다음 수를 생각해야겠군.'],
 ownBomb:['네 장이 한 번에 들어왔네. 폭탄.','기다리던 조합이야.'],
 otherBomb:['이런 수가 있었군.','폭탄이라니, 꽤 대담하네.'],
 ownShake:['세 장을 보여 줄게. 흔들기.','이 정도면 공개해도 괜찮겠군.'],
 otherShake:['흔들기라… 조심해야겠어.','그 월을 전부 모았구나.'],
 ownPpuk:['계산에서 벗어났네.','뻑이라니, 다음 기회를 노리자.'],
 otherPpuk:['바닥에 기회가 생겼군.','그 패가 어디로 갈지 궁금하네.'],
 ownRecover:['기다린 보람이 있었어.','드디어 회수했군.'],
 otherRecover:['아쉽지만 좋은 수였어.','피까지 가져가게 됐군.'],
 ownTrick:['정확한 타이밍이었어.','운도 가끔은 내 편이네.'],
 otherTrick:['그렇게 이어질 줄은 몰랐군.','좋은 흐름이야. 인정하지.'],
 ownJoker:['유용한 보너스군.','이 패는 감사히 받을게.'],
 otherJoker:['좋은 조커였어.','다음엔 내 쪽에도 오겠지.'],
 ownTotal:['총통이라니, 보기 드문 시작이군.','네 장이 다 모였어. 운이 좋았네.'],
 otherTotal:['총통인가. 훌륭한 패군.','처음부터 쉽지 않겠네.'],
 decision:['지금이 중요한 선택이야.','위험과 보상을 다시 비교해 보자.'],
 win:['좋은 승부였어. 다음에도 부탁해.','이번 판은 내가 가져갈게.'],
 lose:['멋진 승부였어. 한 수 배웠군.','네 판단이 더 좋았어. 다음엔 갚아 줄게.'],
 draw:['비겼네. 다음 판에서 이어가자.','서로 쉽게 물러서지 않는군.'],
 close:['마지막 한 장까지 집중하자.','이런 접전은 오랜만이야.']
 }},
 bold:{label:'승부욕 강한 라이벌',lines:{
 start:['오늘은 제대로 승부 보자!','준비됐지? 이번엔 내가 이긴다.'],
 think:['다음 수를 어디에 걸까?','좋아, 제대로 계산해 보자.'],
 lead:['좋아! 이 기세로 끝까지 간다.','이 흐름은 내가 잡았어.'],
 behind:['아직 끝난 거 아니야!','역전은 지금부터지.'],
 ownGain:['좋았어! 딱 원하던 패야.','이런 패를 기다렸다고!'],
 otherGain:['오, 제법 하는데?','그 패는 좀 아깝네.'],
 ownGo:['여기서 멈추면 아쉽지. 고!','승부는 크게! 한 번 더!'],
 otherGo:['고라고? 좋아, 받아 주지!','그 자신감 끝까지 지켜 봐.'],
 ownBomb:['폭탄! 제대로 터졌지?','네 장 한꺼번에 가져간다!'],
 otherBomb:['잠깐, 폭탄이라니!','와, 그걸 숨기고 있었다고?'],
 ownShake:['세 장 공개! 흔들기 간다.','이 패를 보고도 덤빌 거야?'],
 otherShake:['세 장? 긴장되게 만드네.','좋아, 그 정도는 감수하지.'],
 ownPpuk:['크윽, 하필 뻑이라니!','운이 좀 심술을 부리네.'],
 otherPpuk:['오, 기회가 왔네!','세 장이라… 나도 노려 볼까?'],
 ownRecover:['회수 성공! 이 맛이지.','기다렸던 패야. 드디어!'],
 otherRecover:['내 피까지 챙기면 어떡해!','와, 회수까지 완벽하네.'],
 ownTrick:['좋았어! 이 타이밍이야.','오늘 감이 살아 있네.'],
 otherTrick:['그게 맞는다고? 대단하잖아.','이번 건 인정한다!'],
 ownJoker:['조커! 운도 내 편이군.','보너스패는 언제나 좋지.'],
 otherJoker:['아, 그 조커는 내 거였어야지!','다음 건 내 차례다.'],
 ownTotal:['총통! 오늘 운 제대로 왔다.','시작부터 네 장이라니!'],
 otherTotal:['총통이라고?! 시작부터 강하네.','이런 패를 받다니, 부럽군.'],
 decision:['이제 승부를 걸 때야.','여기서 제대로 선택해야지.'],
 win:['좋아! 이번 판은 내 승리!','멋진 승부였다. 다시 붙자!'],
 lose:['졌네. 다음 판은 반드시 갚아 줄게.','네가 이겼어. 인정!'],
 draw:['비겼다고? 한 판 더 가자!','승부는 다음 판으로 미루지.'],
 close:['마지막까지 전력으로 간다!','심장이 좀 뛰는데, 재밌어.']
 }},
 witty:{label:'능글맞은 여유파',lines:{
 start:['어이, 오늘도 내 운을 시험해 볼까?','차라도 한 잔 하고 천천히 붙자.'],
 think:['음, 이 패가 나한테 뭐라고 말하는데?','생각하는 척 좀 해 볼까.'],
 lead:['어라, 내가 앞서고 있잖아.','오늘 달빛이 내 편인가 보네.'],
 behind:['흐음, 이럴 땐 커피가 한 잔 필요해.','나 아직 퇴장할 생각은 없는데?'],
 ownGain:['고맙다, 좋은 패야.','이 정도면 기분 좋은 거래네.'],
 otherGain:['오호, 그거 내가 찜해 뒀는데.','좋은 패를 알아보는구나.'],
 ownGo:['조금 더 욕심내도 되겠지? 고!','여기서 끝내기엔 밤이 길잖아. 고!'],
 otherGo:['이야, 고까지? 패기가 멋진데.','그럼 나도 따라가야겠네.'],
 ownBomb:['깜짝 선물이다. 폭탄!','네 장이 나한테 인사하네.'],
 otherBomb:['어이쿠, 폭탄이라니 반갑지는 않군.','네 장을 그렇게 숨겨 뒀어?'],
 ownShake:['자, 내 비장의 패를 보여 주지.','흔들기 한 번 해 볼까?'],
 otherShake:['오, 그 정도면 흔들 만하지.','이거 슬슬 긴장되는데.'],
 ownPpuk:['이런, 패가 나를 놀리네.','오늘 뻑이랑 친해지긴 싫었는데.'],
 otherPpuk:['바닥에 선물 놓고 갔구나.','세 장짜리 작은 탑이네.'],
 ownRecover:['드디어 돌아왔구나, 기다렸어.','회수 성공. 잘 먹겠습니다.'],
 otherRecover:['아이고, 내 피까지 데려가네.','그거 꽤 아끼던 패였는데.'],
 ownTrick:['오, 내가 봐도 멋졌어.','이런 행운은 환영이지.'],
 otherTrick:['와, 그건 박수 쳐 줘야겠네.','그렇게 딱 맞을 줄이야.'],
 ownJoker:['조커님, 어서 오세요.','오늘의 작은 보너스군.'],
 otherJoker:['조커야, 다음엔 이쪽으로 와 줘.','행운이 네 쪽에 먼저 갔네.'],
 ownTotal:['오늘 시작부터 운이 과하게 좋군.','총통이라, 이런 날도 있네.'],
 otherTotal:['네 장이라고? 시작부터 쇼를 하네.','총통은 좀 부러운데?'],
 decision:['자, 욕심을 낼지 참을지 골라 볼까.','이럴 때는 고민하는 맛이 있지.'],
 win:['후후, 오늘 커피는 내가 살게.','이겼네. 그래도 네 덕에 즐거웠어.'],
 lose:['이런, 오늘은 네가 주인공이었군.','좋은 승부였어. 다음엔 내 차례야.'],
 draw:['비겼네. 한 판 더 할 핑계가 생겼군.','오늘은 둘 다 양보를 안 하는구나.'],
 close:['마지막까지 재밌게 가 보자.','이 정도 접전이면 밤이 짧겠네.']
 }}
})

// Mira is a youthful adult original character with her own dialogue.
characterProfiles.bubbly={label:'발랄하고 순수한',lines:Object.fromEntries(Object.keys(reactionMoods).map(k=>[k,({
start:['안녕하세요! 오늘은 다 같이 즐겨요!','저도 한 판 끼워 주세요!'],
think:['으음, 어떤 패가 좋을까요?','잠깐만요! 생각하고 있어요.'],
ownGo:['한 번 더 해볼래요! 고!','저도 용기 내서 고!'],
otherGo:['우와, 고라니! 멋져요.','앗, 저도 분발할게요!'],
ownBomb:['와아! 폭탄 성공이에요!','네 장이나 얻었어요!'],
ownPpuk:['앗… 뻑이라니요!','아이고, 다음엔 꼭!'],
win:['우와! 제가 이겼어요!','헤헤, 오늘은 제 날인가 봐요!'],
lose:['으앙, 다음엔 이기고 말 거예요!','축하해요! 한 판 더 해요.'],
draw:['다음 판에 다시 만나요!','이번엔 무승부네요!']
}[k]||characterProfiles.gentle.lines[k])]))}

// Two more original rivals, with distinct dialogue across every reaction.
const rivalProfile=(label,lines)=>({label,lines:Object.fromEntries(Object.keys(reactionMoods).map(k=>[k,lines[k].split('|')]))})
characterProfiles.reserved=rivalProfile('침착하고 신중한',{
 start:'서두르지 말고 시작하죠.|오늘도 차분하게 한 판 부탁해요.',
 think:'보이는 패부터 확인할게요.|빈틈을 남기지 않는 게 중요해요.',
 lead:'흐름이 좋네요. 방심하지 않을게요.|이 정도면 한 발 앞섰군요.',
 behind:'아직 막을 수 있어요.|지금은 위험을 줄이는 게 먼저예요.',
 ownGain:'필요한 패를 챙겼어요.|좋아요. 계획대로예요.',
 otherGain:'그 패는 경계하고 있었는데.|상대가 좋은 수를 두셨네요.',
 ownGo:'기회가 충분하다면… 고.|이번엔 조심스럽게 한 번 더.',
 otherGo:'고군요. 이제 방어에 집중할게요.|그 선택, 잘 기억해 둘게요.',
 ownBomb:'한 번에 정리됐네요.|깔끔하게 가져갈게요.',
 otherBomb:'예상보다 위험한 수네요.|이제 남은 패를 다시 세어야겠어요.',
 ownShake:'이 정도는 보여드려도 괜찮겠죠.|흔들기, 확실한 선택이에요.',
 otherShake:'공개해 주셨군요. 참고할게요.|좋은 패를 가지고 계셨네요.',
 ownPpuk:'아쉽군요. 다음 수를 준비하죠.|계획이 조금 틀어졌어요.',
 otherPpuk:'바닥에 세 장이 남았네요.|다음 차례를 잘 살펴야겠어요.',
 ownRecover:'기다렸던 기회예요.|회수했어요. 이제 안정적이네요.',
 otherRecover:'그 패를 놓친 게 아쉽네요.|다음엔 미리 대비할게요.',
 ownTrick:'좋은 흐름을 살렸어요.|작지만 확실한 이득이에요.',
 otherTrick:'그건 예상하지 못했어요.|조심해야 할 이유가 늘었네요.',
 ownJoker:'보너스패군요. 소중히 쓸게요.|이건 든든하네요.',
 otherJoker:'또 하나의 변수가 생겼네요.|상대에게 좋은 패가 갔군요.',
 ownTotal:'이런 기회는 놓치지 않겠어요.|네 장이라니, 놀랍네요.',
 otherTotal:'총통이군요. 축하해요.|오늘은 운까지 따르시는군요.',
 decision:'확실한 점수라면 지켜야죠.|위험과 이득을 따져볼게요.',
 win:'마지막까지 집중한 보람이 있네요.|좋은 승부였어요. 고마워요.',
 lose:'이번 판은 제 판단이 부족했네요.|다음 판엔 더 치밀하게 해볼게요.',
 draw:'서로 쉽게 빈틈을 주지 않았네요.|다음 판에서 결판 내죠.',
 close:'한 장까지 신중하게.|아직 결과를 단정할 수 없어요.'
})
characterProfiles.collector=rivalProfile('수집을 좋아하는 재치파',{
 start:'오늘은 어떤 족보를 완성해 볼까?|내 수집품을 늘릴 시간이군.',
 think:'이 패가 마지막 조각일지도.|색깔과 그림부터 봐야지.',
 lead:'그림이 제법 아름답게 모였네.|슬슬 내 컬렉션이 완성되겠어.',
 behind:'아직 빈칸이 남았잖아.|미완성이 더 재미있는 법이지.',
 ownGain:'좋아, 컬렉션에 추가!|바로 이 패를 기다렸다고.',
 otherGain:'그 조각은 내가 노렸는데!|오, 수집 감각이 꽤 좋네.',
 ownGo:'완성까지 한 장 더. 고!|아깝잖아, 조금 더 모아보자.',
 otherGo:'좋아, 나도 작품 하나 완성해 보지.|멋진 선언인데? 따라잡아 볼까.',
 ownBomb:'네 장 한 세트, 마음에 들어!|한꺼번에 모으니 속이 시원하네.',
 otherBomb:'그 세트 통째로 가져가는 거야?|와, 꽤 화려한 수인데.',
 ownShake:'세 장 모았으니 자랑해야지!|내 컬렉션 일부를 보여 줄게.',
 otherShake:'좋은 세트네. 눈여겨볼게.|세 장이나 갖고 있었다니!',
 ownPpuk:'전시할 자리가 바닥이라니.|앗, 조각이 흩어졌네.',
 otherPpuk:'세 장짜리 전시품 발견!|저 묶음, 아주 탐나는데.',
 ownRecover:'드디어 세트 회수!|좋아, 잃어버린 조각을 찾았어.',
 otherRecover:'내가 찜한 전시품인데!|훌륭한 수집이군, 인정.',
 ownTrick:'뜻밖의 보너스 수집 완료!|오, 이건 작품이네.',
 otherTrick:'그런 연출도 있었나?|꽤 근사하게 가져가네.',
 ownJoker:'특별판 카드 득템!|조커까지 컬렉션에 추가.',
 otherJoker:'나도 한 장 갖고 싶군.|희귀한 손님이 그쪽에 갔네.',
 ownTotal:'완벽한 네 장 세트다!|이보다 깔끔한 수집은 없겠어.',
 otherTotal:'벌써 완성품을 가지고 있었어?|완벽한 세트라니, 부럽군.',
 decision:'마지막 조각을 노려볼까?|좋은 작품은 여기서 끝낼 수도 있지.',
 win:'짜잔, 오늘의 완성작!|수집의 즐거움을 보여 줬지?',
 lose:'오늘은 네 컬렉션이 더 멋지네.|다음엔 내가 작품을 완성할게.',
 draw:'두 컬렉션이 나란히 걸렸네.|전시회를 한 번 더 열자.',
 close:'한 조각이 결과를 바꿀 거야.|마지막 패까지 눈을 떼지 마.'
})
// Five new personalities. Dialogue never receives hidden game information.
const themedProfile=(label,base,lines)=>({label,lines:{...characterProfiles[base].lines,...Object.fromEntries(Object.entries(lines).map(([k,v])=>[k,v.split('|')]))}})
characterProfiles.gambler=themedProfile('대담한 승부사','bold',{
 start:'한 판 크게 가볼까? 준비됐지?|작은 승리로는 재미없잖아.',
 think:'승부를 걸 타이밍을 재는 중이야.|흐름이 좋다면 더 밀어붙여야지.',
 lead:'이 정도로 끝낼 생각은 없어.|아직 판돈을 키울 기회가 있군.',
 behind:'역전은 지금부터 시작이지.|밀릴 때일수록 배짱이 필요한 법.',
 ownGain:'좋아, 흐름이 내 쪽이야.|이 패면 좀 더 달려볼 만해.',
 otherGain:'괜찮아, 끝나기 전엔 모르는 거니까.|제법인데? 더 재미있어졌어.',
 ownGo:'여기서 끝내긴 아쉽지. 고!|한 번 더 승부! 고다.',
 otherGo:'배짱 좋군. 나도 물러서지 않아.|좋아, 큰 승부가 되겠는데?',
 ownPpuk:'이런, 승부가 꼬였군.|실패 한 번이 전부는 아니지.',
 otherPpuk:'좋아, 판이 흔들리기 시작했어.|저 패를 가져오면 기회가 생기겠군.',
 decision:'안전하게 갈까, 한 번 더 걸까?|남은 기회를 냉정하게 계산해 보자.',
 win:'과감한 선택이 통했군!|이 정도 승부면 꽤 즐거웠어.',
 lose:'이번엔 내가 무리했네. 인정하지.|좋은 승부였어. 다음 판은 다를걸.',
 draw:'승부가 안 났군. 다시 붙자.|이대로 끝낼 수는 없지.',
 close:'마지막 한 수까지 계산해야지.|아직 기회가 남았어.'
})
characterProfiles.starlight=themedProfile('우아한 광 수집가','gentle',{
 start:'오늘은 반짝이는 광을 모아 볼까요?|달빛처럼 아름다운 패가 왔으면 좋겠어요.',
 think:'광을 놓치지 않도록 살펴볼게요.|조금 더 반짝이는 선택이 있을까요?',
 lead:'빛나는 패들이 제게 모이고 있어요.|이 흐름을 예쁘게 완성하고 싶어요.',
 behind:'아직 빛을 모을 기회가 있겠죠?|조급해하지 않을래요.',
 ownGain:'예쁜 패를 손에 넣었어요.|하나씩 모이는 게 즐겁네요.',
 otherGain:'그 패도 정말 아름답네요.|앗, 제가 갖고 싶었던 패였는데.',
 ownGo:'조금만 더 빛을 모아 볼게요. 고!|아직 완성되지 않았어요. 고!',
 otherGo:'그러면 저도 별을 더 모아야겠네요.|좋아요, 끝까지 지켜볼게요.',
 ownPpuk:'빛이 잠시 가려졌네요.|한 번만 더 기회가 왔으면 좋겠어요.',
 otherPpuk:'바닥에 모인 패가 눈에 띄네요.|저 패는 누가 가져갈까요?',
 decision:'지금 멈추면 더 아름다운 결과일까요?|광과 점수를 함께 생각해 봐요.',
 win:'오늘의 달빛은 제 편이었어요!|반짝이는 승리라니 기쁘네요.',
 lose:'오늘은 당신의 빛이 더 밝았어요.|축하해요. 다음엔 제 차례겠죠?',
 draw:'달빛 아래 나란히 비겼네요.|다음 판도 함께해요.',
 close:'마지막까지 빛을 놓치지 않을게요.|아직 한 장이 남아 있네요.'
})
characterProfiles.memory=themedProfile('냉정한 기억력의 분석가','calm',{
 start:'보이는 패부터 차근히 기억해 둘게요.|이번 판도 공개된 정보로 판단하겠습니다.',
 think:'나온 월과 남은 가능성을 계산 중입니다.|같은 월의 패가 얼마나 공개됐는지 볼까요.',
 lead:'지금까지의 계산은 순조롭네요.|확률이 좋은 선택을 이어가죠.',
 behind:'오차가 발생했군요. 다시 계산하겠습니다.|아직 가능한 경우의 수가 남아 있습니다.',
 ownGain:'좋은 선택이었네요. 기록해 두죠.|예상 범위에 들어온 패입니다.',
 otherGain:'그 선택으로 공개 정보가 늘었네요.|다음 수를 다시 계산해야겠어요.',
 ownGo:'남은 기회를 따져 봤습니다. 고.|충분한 가능성이 보이네요. 고!',
 otherGo:'상대의 고 선언도 계산에 넣겠습니다.|위험도가 높아졌네요.',
 ownPpuk:'가능한 경우 중 하나였지만 아쉽군요.|다음엔 회수 가능성부터 검토하죠.',
 otherPpuk:'바닥에 남은 월을 기억해 두겠습니다.|공개패가 세 장이 됐군요.',
 decision:'확률과 현재 점수를 함께 비교하겠습니다.|손해를 줄이는 선택이 중요하겠네요.',
 win:'공개 정보만으로도 충분했군요.|계산과 운이 잘 맞아떨어졌습니다.',
 lose:'이번 판은 변수가 많았네요.|결과를 복기해 보겠습니다.',
 draw:'균형이 맞았군요. 다시 계산해 보죠.|다음 판은 새로운 경우의 수입니다.',
 close:'남은 패의 분포를 한번 더 확인하죠.|마지막 선택이 중요합니다.'
})
characterProfiles.trickster=themedProfile('능청스러운 변칙가','witty',{
 start:'내 작전을 맞혀 봐. 쉽지 않을걸?|오늘은 어떤 방식으로 이겨 볼까?',
 think:'작전 A? 아니, B로 가볼까?|방금 생각을 바꿨어. 재밌겠지?',
 lead:'오, 이 작전이 통하네?|예상하지 못했지? 나도 조금 놀랐어.',
 behind:'이럴 땐 작전을 바꾸는 거야!|아직 내 비장의 수가 남아 있다고.',
 ownGain:'짜잔, 이번엔 이 패가 정답!|계획 변경이 통했네.',
 otherGain:'그럼 다른 길로 돌아가면 되지.|오호, 좋은 변수인데?',
 ownGo:'갑자기 마음이 바뀌었어. 고!|이대로 가면 재미없지. 고!',
 otherGo:'좋아, 판이 더 복잡해졌네!|그럼 나도 전략을 바꿔야지.',
 ownPpuk:'이건 계산에 없었는데!|앗, 트릭이 나한테 돌아왔어.',
 otherPpuk:'저 묶음, 다음 작전으로 딱인데?|예상 밖의 전개가 마음에 들어.',
 decision:'지금은 어떤 작전이 더 재밌을까?|살짝 변화를 줘볼까?',
 win:'내 작전, 눈치챘어? 하하!|오늘은 변칙의 승리네!',
 lose:'이번엔 네가 내 수를 읽었네.|좋아, 다음엔 다른 작전이야.',
 draw:'예측 못 한 결말이군! 다시 하자.|이렇게 균형이 맞을 줄이야.',
 close:'마지막엔 또 뭐가 나올까?|작전은 끝까지 비밀이야.'
})
characterProfiles.adaptive=themedProfile('차분한 적응형 전략가','reserved',{
 start:'이번 판도 당신의 선택을 지켜볼게요.|지난 판의 공개 기록이 있다면 참고하겠습니다.',
 think:'지금까지의 공개된 흐름을 생각해 볼까요.|상대의 수집 경향에 맞춰 판단하죠.',
 lead:'대응 전략이 잘 맞고 있네요.|아직 흐름이 바뀔 수 있으니 조심하죠.',
 behind:'관찰한 흐름에 맞춰 전략을 수정하겠습니다.|다른 대응 방법도 고려해야겠네요.',
 ownGain:'지금의 상대 전략에는 이 패가 적절해요.|대응할 수 있는 선택지가 늘었네요.',
 otherGain:'그 선택도 기억해 두겠습니다.|수집 경향이 조금 더 분명해졌네요.',
 ownGo:'상대의 공개 점수를 고려했어요. 고.|지금이라면 한 번 더 진행해도 좋겠네요. 고!',
 otherGo:'고 선언을 기억해 두겠습니다.|이번 판의 위험도를 다시 평가하죠.',
 ownPpuk:'상황이 바뀌었네요. 대응하겠습니다.|그 결과도 새로운 관찰입니다.',
 otherPpuk:'바닥에 드러난 정보가 늘었네요.|회수 기회를 놓치지 않겠습니다.',
 decision:'공개된 성향과 현재 점수를 함께 보죠.|이번 선택에는 다른 기준이 필요하겠어요.',
 win:'잘 관찰한 덕분이네요. 좋은 승부였어요.|이번 판의 공개 결과도 기억해 둘게요.',
 lose:'좋은 전략이었네요. 다음 판에 참고할게요.|이번에는 상대의 대응이 더 좋았습니다.',
 draw:'비슷한 선택을 했군요. 다음 판도 기대돼요.|새로운 기록이 하나 더 생겼네요.',
 close:'마지막까지 상대의 공개 점수를 살피죠.|변화에 맞춰 신중하게 마무리하겠습니다.'
})
const characterOrder=['yuna','kai','mira','seorin','ren','leon','luna','sia','jet','arin']
const characterCatalog={
 mira:{name:'미라',short:'미라',strategy:'mira',strategyLabel:'공격·폭탄형',strategyNote:'폭탄·흔들기와 연속 고를 적극 노림',defaultProfile:'bubbly',profiles:['bubbly','gentle','playful'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/mira/'+k+'.webp']))},
 yuna:{name:'유나',short:'유나',strategy:'yuna',strategyLabel:'안정·피 수집형',strategyNote:'피와 띠 확보, 안정적인 점수와 고 판단',defaultProfile:'playful',profiles:['playful','gentle','tsundere'],art:{neutral:'assets/expressions/neutral.webp',focus:'assets/expressions/focus.webp',smug:'assets/expressions/smug.webp',happy:'assets/expressions/happy.webp',surprise:'assets/expressions/surprise.webp',worried:'assets/expressions/worried.webp',pout:'assets/expressions/pout.webp'}},
 kai:{name:'카이',short:'카이',strategy:'kai',strategyLabel:'분석·견제형',strategyNote:'상대의 공개 족보와 위험도를 분석해 견제',defaultProfile:'calm',profiles:['calm','bold','witty'],art:{neutral:'assets/characters/kai/neutral.webp',focus:'assets/characters/kai/focus.webp',smug:'assets/characters/kai/smug.webp',happy:'assets/characters/kai/happy.webp',surprise:'assets/characters/kai/surprise.webp',worried:'assets/characters/kai/worried.webp',pout:'assets/characters/kai/pout.webp'}}
,
 seorin:{name:'서린',short:'서린',strategy:'seorin',strategyLabel:'철벽·방어형',strategyNote:'위험한 패를 막고 스톱으로 확실한 승리 확보',defaultProfile:'reserved',profiles:['reserved','gentle','calm'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/seorin/'+k+'.webp']))},
 ren:{name:'렌',short:'렌',strategy:'ren',strategyLabel:'족보·수집형',strategyNote:'고도리·홍단·청단·초단 등 조합 완성 우선',defaultProfile:'collector',profiles:['collector','witty','bold'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/ren/'+k+'.webp']))},
 leon:{name:'레온',short:'레온',strategy:'leon',strategyLabel:'승부사형',strategyNote:'고 배수를 노리는 대담한 승부',defaultProfile:'gambler',profiles:['gambler','bold','witty'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/leon/'+k+'.webp']))},
 luna:{name:'루나',short:'루나',strategy:'luna',strategyLabel:'광 수집형',strategyNote:'삼광·오광과 광 획득 차단 우선',defaultProfile:'starlight',profiles:['starlight','gentle','reserved'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/luna/'+k+'.webp']))},
 sia:{name:'시아',short:'시아',strategy:'sia',strategyLabel:'기억·추론형',strategyNote:'공개패와 남은 월의 확률로 뻑 위험 및 회수 판단',defaultProfile:'memory',profiles:['memory','calm','reserved'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/sia/'+k+'.webp']))},
 jet:{name:'제트',short:'제트',strategy:'jet',strategyLabel:'변칙형',strategyNote:'공개 상황에 따라 피·족보·견제 전략 전환',defaultProfile:'trickster',profiles:['trickster','witty','playful'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/jet/'+k+'.webp']))},
 arin:{name:'아린',short:'아린',strategy:'arin',strategyLabel:'적응형',strategyNote:'최근 8판 공개 획득패와 고·스톱 성향으로 대응',defaultProfile:'adaptive',profiles:['adaptive','reserved','calm'],art:Object.fromEntries(Object.keys(characterMoods).map(k=>[k,'assets/characters/arin/'+k+'.webp']))}
}
function normalizeCharacter(id){return Object.hasOwn(characterCatalog,id)?id:'yuna'}
function characterProfile(id,profile){const c=characterCatalog[normalizeCharacter(id)];return c.profiles.includes(profile)?profile:c.defaultProfile}
function createCharacter(profile='playful',random=Math.random,id='yuna'){
 id=normalizeCharacter(id)
 let key=characterProfile(id,profile),last=new Map()
 return {
  get profile(){return key},
  setProfile(next){if(characterCatalog[id].profiles.includes(next)){key=next;last.clear()}},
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
if(typeof module!=='undefined'&&module.exports)module.exports={characterMoods,characterProfiles,reactionMoods,characterCatalog,characterOrder,normalizeCharacter,characterProfile,createCharacter,characterReaction}
