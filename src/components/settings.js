// Game rules are shared; character and difficulty remain single-player settings.
function mountRuleSettings(root,three=false){root.innerHTML=`   <fieldset><legend>기본 설정</legend>
    <label class="setting-select">선공 결정<select name="leadMode"><option value="0">승자 먼저 (첫판 무작위)</option><option value="1">교대로</option><option value="2">매판 무작위</option><option value="3">승자 먼저 (첫판 낮장밤일)</option><option value="4">매판 낮장밤일</option></select></label>
    <p class="rule-note">낮장밤일: 낮(06~18시)은 높은 월, 밤(18~06시)은 낮은 월의 패가 선입니다. 첫판 방식은 새 대결·설정 적용 시 적용됩니다.</p>
    <label class="setting-select">고/스톱 기준 점수<select name="target"><option value="5">5점</option><option value="7">7점</option><option value="10">10점</option></select></label>
    <label class="setting-select">조커 카드 수<select name="jokerCount"><option value="0">0장</option><option value="1">1장</option><option value="2">2장</option><option value="3">3장</option><option value="4">4장</option></select></label>
    <label class="setting-select">조커 한 장의 피 가치<select name="jokerPip"><option value="2">쌍피 (2피)</option><option value="3">삼피 (3피)</option></select></label>
    <p class="rule-note">손패 조커 사용 시 한 장을 보충하고, 바닥 조커는 선에게 지급합니다. 뒤집은 조커는 뻑이 나면 뻑에 포함됩니다.</p>
    <label class="rule"><span>조커 피 뺏기<small>조커 획득 시 상대 피 1장</small></span><input name="jokerSteal" type="checkbox"></label>
    <label class="rule"><span>국진 전환<small>9월 술잔패 획득 시 열끗/쌍피 선택</small></span><input name="gukjin" type="checkbox"></label>
   </fieldset>
   <fieldset><legend>족보 추가 점수</legend>
    <label class="rule"><span>고도리<small>새 3장 · +5점</small></span><input name="godori" type="checkbox"></label>
    <label class="rule"><span>홍단<small>홍단 3장 · +3점</small></span><input name="red" type="checkbox"></label>
    <label class="rule"><span>청단<small>청단 3장 · +3점</small></span><input name="blue" type="checkbox"></label>
    <label class="rule"><span>초단<small>초단 3장 · +3점</small></span><input name="grass" type="checkbox"></label>
   </fieldset>
   <fieldset><legend>고 및 배수</legend>
    <label class="rule"><span>고 보너스<small>1·2고 각 +1점, 3고부터 매번 ×2</small></span><input name="goBonus" type="checkbox"></label>
    <label class="rule"><span>피박<small>승자 10피 이상, 패자 7피 이하 · ×2</small></span><input name="piBak" type="checkbox"></label>
    <label class="rule"><span>피 0장도 피박<small>피박 활성화 시 적용</small></span><input name="piBakZero" type="checkbox"></label>
    <label class="rule"><span>광박<small>승자 3광 이상, 패자 0광 · ×2</small></span><input name="gwangBak" type="checkbox"></label>
    <label class="rule"><span>멍박<small>승자 열끗 7장 이상 · ×2</small></span><input name="animalBak" type="checkbox"></label>
    <label class="rule"><span>나가리 배수<small>다음 판 ×2</small></span><input name="nagari" type="checkbox"></label>
    <label class="rule"><span>연속 나가리 배수 누적<small>×2, ×4, ×8 …</small></span><input name="nagariChain" type="checkbox"></label>
    <label class="rule"><span>고박<small>상대가 고를 부른 뒤 패배 · ×2</small></span><input name="goBak" type="checkbox"></label>
   </fieldset>
   <fieldset><legend>특수 상황</legend>
    <label class="setting-select">총통 규칙<select name="totalMode"><option value="0">끄기 (다시 섞기)</option><option value="1">즉시 승리</option><option value="2">승리/계속 ×4 선택</option></select></label>
    <label class="setting-select">총통 승리 점수<select name="totalPoints"><option value="7">7점</option><option value="10">10점</option></select></label>
    <label class="rule"><span>삼뻑<small>한 판에 뻑 3회 발생 시 즉시 승리</small></span><input name="threePpuk" type="checkbox"></label>
    <label class="setting-select">삼뻑 승리 점수<select name="threePpukPoints"><option value="7">7점</option><option value="10">10점</option></select></label>
    <label class="rule"><span>첫뻑·연뻑 보상<small>첫 1~3턴 연속 뻑: 7 / 14 / 21P 즉시 지급</small></span><input name="firstPpuk" type="checkbox"></label>
    <label class="rule"><span>첫따닥 보상<small>첫 턴 따닥 시 7P 즉시 지급</small></span><input name="firstTtadak" type="checkbox"></label>
    <label class="rule"><span>뻑<small>세 장이 겹쳐 남음 · 상대 뻑 회수 피 1장, 자뻑 회수 피 2장 획득</small></span><input name="ppuk" type="checkbox"></label>
    <label class="rule"><span>흔들기<small>손에 같은 월 3장, 바닥에 해당 월 없음 · 세 장 공개 후 선택한 패를 내고 승리 시 ×2</small></span><input name="shake" type="checkbox"></label>
    <label class="rule"><span>폭탄<small>손에 같은 월 3장, 바닥 1장 · 네 장 획득, 피 1장, 폭탄패 2장, 승리 시 ×2</small></span><input name="bomb" type="checkbox"></label>
    <p class="rule-note">폭탄패는 이후 손패를 내지 않고 덱만 한 번 뒤집습니다. 같은 월의 흔들기와 폭탄 배수는 중복하지 않습니다. 피를 가져올 때는 상대가 가진 피 카드 수까지만 가져옵니다.</p>
    <label class="rule"><span>쪽<small>방금 낸 패를 뒤집은 패로 맞추면 상대 피 1장 획득</small></span><input name="jjok" type="checkbox"></label>
    <label class="rule"><span>따닥<small>바닥 두 장에 같은 월 두 장을 연달아 맞추면 피 1장 획득</small></span><input name="ttadak" type="checkbox"></label>
    <label class="rule"><span>쓸<small>마지막 턴 외에 바닥패를 모두 획득하면 피 1장 획득</small></span><input name="sweep" type="checkbox"></label>
   </fieldset>
`
 if(three){
  const options=(k,values)=>{const el=root.querySelector('[name="'+k+'"]');el.replaceChildren(...values.map(v=>new Option(v+'점',String(v))))}
  options('target',[3,5,7]);options('totalPoints',[5,7,10]);options('threePpukPoints',[3,5,7])
  const explain=(k,value)=>{root.querySelector('[name="'+k+'"]').closest('label').querySelector('small').textContent=value}
  explain('piBak','승자 10피 이상, 각 패자 피박 기준 이하 · ×2')
  const limit=document.createElement('label');limit.className='setting-select';limit.innerHTML='<span>고스톱 피박 기준</span><select name="piBakLimit"><option value="5">5피 이하</option><option value="4">4피 이하</option></select>'
  root.querySelector('[name="piBak"]').closest('label').after(limit)
  explain('goBak','한 패자만 고를 선언했다면 다른 패자의 몫까지 부담 · 두 패자 모두 고이면 각각 정산')
  explain('firstPpuk','첫 1~3턴 연속 뻑: 상대 각각 3 / 6 / 9P 즉시 지급')
  explain('firstTtadak','첫 턴 따닥 시 상대 각각 3P 즉시 지급')
  explain('ppuk','뻑 회수 시 상대 각각 피 1장, 자뻑은 각각 2장')
  explain('bomb','같은 월 4장 획득, 상대 각각 피 1장, 폭탄패 2장, 승리 시 ×2')
  explain('jjok','방금 낸 패를 뒤집은 패로 맞추면 상대 각각 피 1장')
  explain('ttadak','바닥 두 장에 같은 월 두 장을 연달아 맞추면 상대 각각 피 1장')
  explain('sweep','마지막 턴 외에 바닥패를 모두 획득하면 상대 각각 피 1장')
  explain('jokerSteal','조커 획득 시 상대 각각 피 1장')
  const label=document.createElement('label');label.className='rule';label.innerHTML='<span>3고 이후 1·2고 가산 유지<small>끄면 3고부터 기본 점수에 배수만 적용</small></span><input name="goKeepBonus" type="checkbox">'
  root.querySelector('[name="goBonus"]').closest('label').after(label)
 }
}
function fillRuleSettings(root,values){for(const el of root.querySelectorAll('[name]'))if(Object.hasOwn(values,el.name)){if(el.type==='checkbox')el.checked=values[el.name];else el.value=String(values[el.name])}}
function readRuleSettings(root,defaults){const values={...defaults};for(const el of root.querySelectorAll('[name]'))if(Object.hasOwn(defaults,el.name))values[el.name]=el.type==='checkbox'?el.checked:Number(el.value);return values}
