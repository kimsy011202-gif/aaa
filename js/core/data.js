/* 시나리오 데이터: 설문, 문제 행동 4종의 관찰 카메라 장면·현관 돌발 상황·현장 실습·숙제·최종 점검 대본.
   문장 안의 {name}, {name:이/가} 같은 자리는 HG.fill이 강아지 이름과 조사로 바꾼다.
   대사 한 줄 = { who: 'trainer'|'me'|'sys'|'dog', mood?, text }
   관찰 카메라 장면의 act는 js/director.js의 3D 연출 이름이다. */
(function () {
  const HG = (window.HG = window.HG || {})

  const TRAINER = { name: '한결 훈련사', short: '한결' }
  // 우리 집과 산책 거리: js/core/soha.js (OpenStreetMap 실제 지도 데이터: 경기도 광명시 소하동)
  const SOHA = HG.soha || { street: '소하로', home: { name: '소하휴먼시아 3단지아파트' } }
  const HOME = SOHA.home.name.replace(/아파트$/, '')
  const STREET = SOHA.street

  const PHASES = [
    { id: 'survey', n: 1, label: '클리닉 접수', icon: '📝' },
    { id: 'cctv', n: 2, label: '관찰 카메라', icon: '📹' },
    { id: 'visit', n: 3, label: '방문 솔루션', icon: '🚪' },
    { id: 'homework', n: 4, label: '훈련 숙제', icon: '📅' },
    { id: 'final', n: 5, label: '최종 점검', icon: '🏅' },
  ]

  // 3D 강아지 견종: 털색 3단계, 귀 모양, 꼬리 모양, 크기, 주둥이 길이
  const BREEDS = {
    golden: { label: '골든리트리버', fur: 0xe8a552, light: 0xf8d699, dark: 0xc07a30, ears: 'flop', tail: 'plume', size: 1.15, snout: 1.1, energy: 1.2, sens: 0.9, alone: 1.1, trait: '활동량이 많고 사람을 좋아해요. 놀이·산책을 넉넉히!' },
    maltese: { label: '말티즈', fur: 0xf7f2ea, light: 0xffffff, dark: 0xdcd2c2, ears: 'flop', tail: 'plume', size: 0.72, snout: 0.8, energy: 0.9, sens: 1.1, alone: 1.2, trait: '보호자 곁을 좋아하는 편이라 혼자 있기 연습을 천천히 해요.' },
    poodle: { label: '푸들', fur: 0xb5733f, light: 0xd8a06c, dark: 0x82502a, ears: 'flop', tail: 'pom', size: 0.8, snout: 1, energy: 1.1, sens: 1.0, alone: 1.1, trait: '영리하고 배우기를 좋아해요. 머리 쓰는 놀이가 잘 맞아요.' },
    jindo: { label: '진돗개', fur: 0xf2e4c8, light: 0xfff8ea, dark: 0xd3bc96, ears: 'prick', tail: 'curl', size: 1.05, snout: 1.05, energy: 1.2, sens: 1.2, alone: 0.9, trait: '독립적이고 경계심이 있는 편이에요. 낯선 자극엔 거리를 넉넉히.' },
    shiba: { label: '시바견', fur: 0xdc8a3e, light: 0xfbecd8, dark: 0xa85d20, ears: 'prick', tail: 'curl', size: 0.9, snout: 0.95, energy: 1.1, sens: 1.2, alone: 0.9, trait: '독립적이고 몸 만지는 걸 싫어할 수 있어요. 신호를 잘 읽어 주세요.' },
    corgi: { label: '웰시코기', fur: 0xe38d3d, light: 0xfff4e6, dark: 0xb4651f, ears: 'prick', tail: 'stub', size: 0.85, snout: 0.95, short: true, energy: 1.3, sens: 1.0, alone: 1.0, trait: '에너지가 넘치는 목양견이에요. 발뒤꿈치 쫓기를 놀이로 풀어 줘요.' },
    mix: { label: '믹스견', fur: 0xc99c6c, light: 0xf1dcc0, dark: 0x946a40, ears: 'flop', tail: 'plume', size: 0.95, snout: 1, energy: 1.0, sens: 1.0, alone: 1.0, trait: '성향은 아이마다 달라요. 우리 아이를 관찰하는 게 먼저예요.' },
    schnauzer: { label: '슈나우저', fur: 0x8d929c, light: 0xe4e6ea, dark: 0x5f646e, ears: 'flop', tail: 'stub', size: 0.82, snout: 1.15, energy: 1.1, sens: 1.1, alone: 1.0, trait: '호기심이 많고 소리에 잘 반응해요.' },
  }

  /* ---------- 자유 교감: 훈련사 Q&A (일반적인 조언, 개체 차이가 있어요) ---------- */
  const FAQ = [
    { q: '산책은 하루에 얼마나 해야 하나요?', a: '나이·견종·건강에 따라 달라서 정답은 없어요. 다만 짧더라도 매일, 냄새를 충분히 맡게 해 주는 "질 좋은 산책"이 길게 끌려다니는 산책보다 나아요. 무리하지 않는 선에서 {name}의 반응을 보며 정해 주세요.', g: 'nosework' },
    { q: '간식은 얼마나 줘도 되나요?', a: '훈련용 간식은 손톱만 하게 잘라 주세요. 하루 간식이 식사량을 넘지 않게, 많이 쓴 날은 밥에서 조금 덜어 주는 것도 방법이에요. 건강이 걱정되면 수의사와 상의해 주세요.', g: 'reward-schedule' },
    { q: '혼내면 안 되나요?', a: '소리치거나 때리는 벌은 이유를 모른 채 무서움만 남기기 쉬워요. 원하지 않는 행동은 할 기회를 줄이고, 대신 할 행동을 알려 준 뒤 그걸 했을 때 칭찬하는 게 훨씬 빨라요.', g: 'clicker-training' },
    { q: '이름을 불러도 안 와요', a: '이름이 "혼나는 신호"가 되지 않게, 이름을 부를 땐 늘 좋은 일이 생기게 해 주세요. 집 안 가까운 거리에서 부르고 오면 크게 칭찬하는 연습부터 차근차근 늘려 가요.', g: 'recall' },
    { q: '하루에 훈련은 몇 분이 좋아요?', a: '짧게 자주가 좋아요. 한 번에 3~5분, 성공으로 끝내고 쉬는 게 집중력도 좋고 즐거운 기억으로 남아요.', g: 'basic-cues' },
    { q: '강아지가 하품을 자주 해요', a: '졸려서일 수도 있지만, 낯설거나 긴장되는 상황에서 하는 하품은 스스로 진정하려는 신호일 때가 많아요. 그 순간 무엇이 있었는지 살펴봐 주세요.', g: 'calming-signals' },
    { q: '꼬리를 흔들면 기분이 좋은 거죠?', a: '꼭 그렇진 않아요. 엉덩이까지 같이 흔드는 부드러운 꼬리는 반가움이지만, 높이 뻣뻣하게 빠르게 흔드는 꼬리는 흥분·경계일 수 있어요. 몸 전체를 함께 봐 주세요.', g: 'calming-signals' },
    { q: '켄넬(하우스)에 넣는 건 가두는 거 아닌가요?', a: '억지로 가두면 그렇게 느껴요. 문을 열어 두고 간식·담요로 "가장 편한 내 방"이 되게 하면, 쉬고 싶을 때 스스로 들어가는 안전한 공간이 돼요.', g: 'crate-training' },
    { q: '다른 강아지랑 꼭 인사시켜야 하나요?', a: '꼭 그럴 필요는 없어요. 모든 개가 낯선 개를 반기진 않아요. 서로 편안해 보이고 보호자끼리 동의했을 때만, 옆으로 짧게 인사하고 헤어지는 게 좋아요.', g: 'puppy-socialization' },
    { q: '사람 손을 자꾸 물어요 (어린 강아지)', a: '이갈이 시기의 무는 놀이는 자연스러워요. 손을 물면 놀이를 잠깐 멈추고, 물어도 되는 장난감으로 바꿔 주세요. 손으로 거칠게 노는 놀이는 줄이는 게 좋아요.', g: 'play-biting' },
    { q: '외출할 때 인사를 해야 하나요?', a: '나가기 직전의 길고 애틋한 인사는 오히려 불안을 키울 수 있어요. 평소처럼 조용히 나가고, 돌아와서도 강아지가 진정된 뒤 차분히 인사해 주세요.', g: 'separation-anxiety' },
    { q: '밥 먹을 때 옆에 가면 으르렁거려요', a: '그릇을 억지로 빼앗거나 손을 넣는 연습은 오히려 지키려는 마음을 키워요. 멀리서 지나가며 맛있는 걸 그릇에 더해 주는 식으로 "사람이 오면 좋은 일"을 쌓아 주세요. 입질이 있다면 전문가와 상담해 주세요.', g: 'resource-guarding' },
    { q: '노즈워크가 왜 좋아요?', a: '냄새로 찾는 놀이는 머리를 많이 써서, 짧게 해도 꽤 지쳐요. 비 오는 날이나 실내에서 에너지와 스트레스를 풀기 좋은 놀이예요.', g: 'nosework' },
    { q: '아파트에서 짖음이 걱정돼요', a: '짖은 다음에 대처하기보다, 짖기 전 신호(귀 쫑긋, 벌떡 일어남)에서 이름을 불러 다른 행동을 시키고 칭찬하는 게 효과적이에요. 소리에 조금씩 익숙해지게 하는 연습도 함께 해요.', g: 'noise-barking' },
    { q: '훈련은 언제 끝나요?', a: '교정은 끝이 아니라 습관이에요. 문제가 줄었어도 평생 숙제를 하루 5분씩 이어 가면, 다시 나빠지는 걸 막을 수 있어요.', g: 'family-rules' },
    { q: '언제 전문가를 찾아야 하나요?', a: '입질로 다친 적이 있거나, 갑자기 행동이 변했거나, 혼자 두면 다칠 만큼 불안해한다면 꼭 수의사·전문 훈련사와 상담해 주세요. 통증이나 질병이 원인일 수도 있어요.', g: 'vet-handling' },
  ]

  /* ---------- 문제 행동 → 가이드 글 (/guide/SLUG.html). 직접 적은 고민('custom')은 고른 유형(S.dog.problem)으로 바뀌어 있다 ---------- */
  const GUIDE = { visitor: 'barking', leash: 'leash-pulling', alone: 'separation-anxiety', guard: 'resource-guarding', jump: 'jumping', noise: 'noise-barking', mouthing: 'play-biting', potty: 'potty-training' }
  // 📚 가이드 책장: /guide/index.html과 같은 4묶음 · 32편 (slug, 짧은 제목). 글을 더하면 여기도 함께 더한다
  const GUIDE_SHELF = [
    { id: 'problem', label: '🐶 문제 행동별 가이드', list: [
      ['barking', '초인종만 울리면 짖어요'], ['leash-pulling', '산책할 때 줄을 끌어요'], ['separation-anxiety', '혼자 두면 울어요 (분리불안)'],
      ['resource-guarding', '밥그릇·장난감을 지켜요'], ['jumping', '사람만 보면 뛰어올라요'], ['noise-barking', '복도 발소리에 짖어요'],
      ['play-biting', '놀다가 손발을 물어요'], ['potty-training', '배변 실수와 마킹'], ['fear-reactivity', '낯선 사람·개를 무서워해요'],
      ['scavenging', '산책 중 아무거나 주워 먹어요'], ['chewing', '가구와 전선을 씹어요'],
    ] },
    { id: 'basics', label: '📚 훈련 기초', list: [
      ['calming-signals', '몸짓 읽기: 카밍 시그널'], ['clicker-training', '클리커 훈련 기초'], ['reward-schedule', '간식은 언제까지? 보상 스케줄'],
      ['basic-cues', '앉아·엎드려·기다려'], ['recall', '"이리와" 리콜 훈련'], ['family-rules', '가족 모두 같은 규칙'],
      ['nosework', '노즈워크와 냄새 산책'],
    ] },
    { id: 'life', label: '🏡 함께 사는 법', list: [
      ['new-puppy', '입양 첫 일주일 준비'], ['puppy-socialization', '아기 강아지 사회화'], ['crate-training', '켄넬·이동장 적응'],
      ['multi-dog', '두 마리 이상 함께 키우기'], ['kids-and-dogs', '아이와 강아지 안전하게'], ['petiquette', '펫티켓과 기본 법규'],
      ['car-travel', '차 타기·멀미 적응'], ['dog-greetings', '다른 개와 안전하게 인사하기'],
    ] },
    { id: 'health', label: '🩺 건강과 안전', list: [
      ['vet-handling', '병원·발톱 깎기를 싫어해요'], ['grooming-care', '빗질·목욕·양치 연습'], ['toxic-foods', '먹으면 위험한 음식'],
      ['seasonal-walks', '여름·겨울 계절별 산책'], ['senior-dog', '노견과 함께 사는 법'], ['weight-management', '비만 확인과 체중 관리'],
    ] },
  ]

  /* ---------- 🍫 위험한 음식 치우기 (ASPCA 등 일반 안내 · 양은 적지 않는다) ---------- */
  const HAZARD = [
    { id: 'choco', icon: '🍫', label: '초콜릿 상자', ok: 'away', why: '초콜릿의 테오브로민·카페인은 구토·떨림·심장 이상을 일으킬 수 있어요. 진한 초콜릿일수록 더 위험해요.' },
    { id: 'chicken', icon: '🍗', label: '삶은 닭가슴살 (소금 없이)', ok: 'give', why: '양념 없이 삶아 뼈·껍질을 뺀 닭가슴살은 잘게 잘라 간식으로 줄 수 있어요.' },
    { id: 'grape', icon: '🍇', label: '포도 한 송이', ok: 'away', why: '포도·건포도는 콩팥을 갑자기 망가뜨릴 수 있어요. 개마다 달라서 "조금은 괜찮다"는 양이 없어요.' },
    { id: 'xylitol', icon: '🍬', label: '자일리톨 껌', ok: 'away', why: '자일리톨은 혈당을 뚝 떨어뜨리고 간을 다치게 할 수 있어요. 무설탕 껌·사탕·일부 땅콩버터도 성분표를 봐요.' },
    { id: 'apple', icon: '🍎', label: '사과 조각 (씨 제거)', ok: 'give', why: '씨와 심을 뺀 사과는 조금 줘도 돼요. 씨는 꼭 빼 주세요.' },
    { id: 'onion', icon: '🥩', label: '양파 들어간 불고기', ok: 'away', why: '양파·마늘·파는 익혀도 적혈구를 망가뜨려 빈혈을 일으킬 수 있어요. 양념한 사람 음식은 주지 않아요.' },
    { id: 'bone', icon: '🦴', label: '익힌 닭뼈', ok: 'away', why: '익힌 뼈는 날카롭게 쪼개져 목·위·장을 다치게 할 수 있어요.' },
    { id: 'berry', icon: '🫐', label: '블루베리', ok: 'give', why: '블루베리는 작고 부드러워 간식으로 몇 알 줄 수 있어요. 처음엔 조금만!' },
  ]

  /* ---------- 📣 이리와 리콜 게임: 성공할 때 부르고, 신호는 한 번, 오면 크게 보상, 싫은 일에는 부르지 않기 ---------- */
  const RECALL_CHOICES = [
    { id: 'now', label: '📣 지금 부른다', wrong: '지금은 다른 데 푹 빠져 있어서 못 올 가능성이 커요. 실패가 쌓이면 "이리 와"가 힘을 잃어요.' },
    { id: 'wait', label: '⏳ 조금 기다렸다가 이름 → "이리 와" 한 번', wrong: '이미 나를 보고 있어요! 지금이 가장 성공하기 쉬운 순간이에요.' },
    { id: 'fetch', label: '🚶 다가가서 조용히 데려온다', wrong: '지금은 부르면 올 수 있는 상황이에요. 불러서 성공 경험을 쌓아 주세요.' },
    { id: 'repeat', label: '🔁 올 때까지 크게 반복해서 부른다', wrong: '"이리 와, 이리 와!" 반복하면 신호가 배경 소음이 돼요. 신호는 한 번만!' },
  ]
  const RECALL = [
    { id: 'look', text: '{name:이/가} 놀다가 고개를 들어 나를 쳐다보고 있어요', pose: 'stand', mood: 'happy', ok: 'now', why: '나를 보는 순간이 부르기 가장 좋은 때예요. 달려오면 크게 칭찬하고 맛있는 간식!' },
    { id: 'sniff', text: '{name:이/가} 잔디에 코를 박고 열심히 냄새를 맡고 있어요', pose: 'sniff', mood: 'curious', ok: 'wait', no: { fetch: '조금만 기다리면 스스로 고개를 들어요. 그때 부르면 성공 경험이 쌓여요.' }, why: '코를 박고 있을 땐 잘 안 들려요. 다 맡고 고개를 들 때 이름 → "이리 와" 한 번이면 성공하기 쉬워요.' },
    { id: 'play', text: '{name:이/가} 다른 강아지와 신나게 뛰어놀고 있어요', pose: 'bow', mood: 'excited', ok: 'wait', pal: true, no: { fetch: '놀이 중에 쫓아가면 술래잡기 놀이가 되기 쉬워요. 놀이가 잠깐 멈출 때를 기다려요.' }, why: '놀이가 잠깐 멈출 때 불러요. 오면 보상하고 "가서 놀아!"로 다시 보내 주면 "부르면 놀이가 끝난다"가 되지 않아요.' },
    { id: 'squirrel', text: '{name:이/가} 울타리 밖 다람쥐를 보고 온몸이 굳었어요', pose: 'alert', mood: 'excited', ok: 'fetch', no: { wait: '기다려도 다람쥐에서 눈을 못 떼요. 큰 유혹 앞에서는 신호를 아껴 두고 데려와요.' }, why: '아직 연습이 덜 된 큰 유혹 앞에서는 부르면 실패하기 쉬워요. 조용히 다가가 데려오고, 신호는 성공할 수 있을 때 써요.' },
    { id: 'tired', text: '실컷 놀고 지쳐서 쉬는 {name}, 이제 집에 갈 시간이에요', pose: 'down', mood: 'sleepy', ok: 'fetch', no: { now: '집에 가는 아쉬운 일 앞에서 부르면 "이리 와 = 놀이 끝"으로 배워요.', wait: '기다렸다 불러도 그다음이 "놀이 끝"이면 신호가 싫은 일이 돼요.' }, why: '"이리 와" 다음에 늘 놀이가 끝나면 신호가 싫은 일이 돼요. 이럴 땐 다가가서 줄을 채우고, 부를 때는 늘 좋은 일이 생기게 해요.' },
  ]

  /* ---------- 자유 교감: 다시 보는 관찰 카메라 (교정이 잘 유지된 장면) ---------- */
  const RECHECK = {
    visitor: { cam: 'entry', cue: 'bell', cap: '딩동—. 초인종이 울려도 {name:은/는} 귀만 쫑긋하고 그대로 앉아 기다려요.' },
    leash: { cam: 'entry', cue: 'leash', cap: '리드줄을 꺼내자 {name:이/가} 현관에 차분히 앉아 줄을 기다려요.' },
    alone: { cam: 'living', cue: 'latch', cap: '보호자가 나간 뒤, {name:은/는} 노즈워크 장난감을 갖고 놀다 러그에서 잠들어요.' },
    guard: { cam: 'living', cue: 'bowl', cap: '보호자가 밥그릇 옆을 지나가도 {name:은/는} 편안하게 계속 먹어요.' },
    jump: { cam: 'entry', cue: 'latch', cap: '보호자가 들어오자 {name:이/가} 꼬리를 흔들며 다가와 스스로 앉아요.' },
    noise: { cam: 'living', cue: 'hall', cap: '복도에서 발소리가 나도 {name:은/는} 고개만 들었다가 다시 엎드려요.' },
    mouthing: { cam: 'living', cue: 'play', cap: '놀다가 신이 나도 {name:은/는} 손 대신 장난감을 물어요.' },
    potty: { cam: 'entry', cue: 'latch', cap: '보호자가 돌아와도 {name:은/는} 차분히 다가와 앉아요. 바닥엔 실수 자국이 하나도 없고, 패드만 쓴 흔적이 있어요.' },
  }

  /* ---------- 4단계: 숙제 기간 "오늘의 변수" (같은 숙제도 날마다 상황이 달라진다) ----------
     only: 이 문제에서만 나오는 변수 (없으면 모든 문제) */
  const HW_TWISTS = [
    { id: 'rain', icon: '🌧', title: '비 오는 날', text: '하루 종일 비가 와서 산책을 짧게 했어요.', tip: '실내 노즈워크로 머리를 쓰게 해 주세요. 냄새 찾기 10분은 산책 20분만큼 지쳐요.' },
    { id: 'guest', icon: '🧑‍🤝‍🧑', title: '손님 방문', text: '오후에 친척이 잠깐 들렀어요.', tip: '연습한 규칙을 손님에게도 미리 알려 주세요. "인사는 강아지가 차분해진 다음에" 한 가지면 충분해요.' },
    { id: 'late', icon: '🌙', title: '늦은 퇴근', text: '보호자님이 야근으로 늦게 들어왔어요.', tip: '피곤한 날엔 숙제를 3분씩만 해도 괜찮아요. 매일 이어 가는 게 길게 하는 것보다 중요해요.' },
    { id: 'sunny', icon: '☀️', title: '맑고 선선한 날', text: '산책하기 딱 좋은 날씨예요.', tip: '컨디션 좋은 날엔 조금 더 어려운 단계(거리를 좁히거나 시간을 늘리기)에 도전해 봐요. 단, 성공으로 끝내기!' },
    { id: 'noisy', icon: '🔨', title: '공사 소리', text: '아랫집 인테리어 공사로 하루 종일 쿵쿵 소리가 났어요.', tip: '예민해진 날엔 새 단계 대신 이미 잘하는 것만 연습하며 성공 경험을 쌓아 주세요.' },
    { id: 'family', icon: '👨‍👩‍👧', title: '가족과 함께', text: '오늘은 가족 모두 집에 있어요.', tip: '가족이 같은 말·같은 손짓을 쓰는지 확인해 보세요. 사람마다 다르면 강아지는 헷갈려요.' },
    { id: 'vet', icon: '🏥', title: '동물병원 다녀온 날', text: '예방접종을 맞고 와서 조금 기운이 없어요.', tip: '몸이 불편한 날은 쉬어도 돼요. 숙제보다 휴식이 먼저예요. 이상하면 병원에 연락해요.' },
    { id: 'pad', icon: '🧻', title: '패드 바꾸는 날', text: '새 배변 패드로 갈아 끼웠어요.', tip: '새 패드 위에 예전 패드를 작게 잘라 올려 두면 냄새로 화장실을 찾기 쉬워요.', only: 'potty' },
    { id: 'bell', icon: '📦', title: '택배 폭주', text: '하루에 택배가 세 번이나 왔어요.', tip: '초인종 연습 기회예요! 벨이 울리면 짖기 전에 이름 → 앉으면 간식.', only: 'visitor' },
    { id: 'alone4', icon: '🕓', title: '긴 외출', text: '볼일이 있어 4시간 집을 비웠어요.', tip: '나가기 전 냄새 산책 + 노즈워크 장난감. 돌아와서는 차분해질 때까지 인사를 미뤄요.', only: 'alone' },
  ]

  /* ---------- 1단계: 설문 ---------- */
  const AGES = [
    { id: 'puppy', label: '아기 (1살 미만)', sev: -4 },
    { id: 'adult', label: '성견 (1~7살)', sev: 0 },
    { id: 'senior', label: '노견 (8살 이상)', sev: 4 },
  ]

  const QUESTIONS = [
    {
      id: 'freq', q: '문제 행동은 얼마나 자주 나오나요?',
      options: [
        { id: 'rare', label: '가끔 (일주일에 1~2번)', sev: 0 },
        { id: 'often', label: '자주 (일주일에 3~5번)', sev: 10 },
        { id: 'daily', label: '거의 매일', sev: 20 },
      ],
    },
    {
      id: 'since', q: '언제부터 그랬나요?',
      options: [
        { id: 'new', label: '3개월이 안 됐어요', sev: 0 },
        { id: 'year', label: '1년 정도 됐어요', sev: 6 },
        { id: 'long', label: '1년도 훨씬 넘었어요', sev: 12 },
      ],
    },
    {
      id: 'response', q: '문제 행동이 나오면 나는 주로…',
      options: [
        { id: 'scold', label: '"안 돼!" 하고 크게 혼내요', sev: 8 },
        { id: 'soothe', label: '안아 주고 달래요', sev: 6 },
        { id: 'ignore', label: '못 본 척해요', sev: 2 },
        { id: 'mixed', label: '그때그때 달라요', sev: 6 },
      ],
    },
    {
      id: 'walk', q: '하루 산책 시간은요?',
      options: [
        { id: 'none', label: '거의 못 나가요', sev: 10 },
        { id: 'short', label: '20분 이하', sev: 5 },
        { id: 'enough', label: '30분 이상', sev: 0 },
      ],
    },
  ]

  /* ---------- 2단계: 관찰 카메라 ---------- */
  const CAMS = [
    { id: 'living', name: 'CAM 01 · 거실 천장' },
    { id: 'entry', name: 'CAM 02 · 현관 다용도실' },
    { id: 'park', name: `CAM 03 · ${STREET} 길거리` },
  ]

  // 대처 방식별 해설 (문제마다 자막만 다르다)
  const RESPONSE = {
    scold: { cause: '혼내는 대처가 오히려 불안과 흥분을 키웠어요', tone: 'bad', say: '큰 소리로 혼나면 {name:은/는} 이유를 모른 채 그 상황을 더 무서운 일로 기억해요. 좋지 않아요.' },
    soothe: { cause: '흥분한 순간의 달래기가 칭찬처럼 전달됐어요', tone: 'warn', say: '달래 주는 마음은 알아요. 그런데 흥분한 순간의 쓰다듬기는 "지금 그대로 해도 돼"라는 칭찬으로 들려요.' },
    ignore: { cause: null, tone: 'ok', say: '흥분한 순간에 반응하지 않는 건 좋은 출발이에요. 다만 그다음에 무엇을 해야 하는지 알려 주는 단계가 빠져 있어요.' },
    mixed: { cause: '매번 다른 대처 때문에 {name:이/가} 혼란스러워해요', tone: 'warn', say: '어떤 날은 혼나고 어떤 날은 안기면, {name:은/는} 무엇을 기대해야 할지 몰라요. 일관성이 가장 중요해요.' },
  }

  // 유대감 부족 장면: 산책이 부족하거나 혼내는 집에서 나온다
  const BOND_BEAT = {
    cam: 'living', t: '21:10', tone: 'warn', act: 'bondIgnore',
    cap: '{name:이/가} 장난감을 물고 왔지만, 보호자는 소파에서 휴대폰만 보고 있어요.',
    say: '문제 행동만 보시면 안 돼요. 오늘 {name:이/가} 보호자님과 즐겁게 보낸 시간이 몇 분이나 될까요?',
    signal: '교감 요청 무시',
  }

  /* ---------- 문제 행동 8종 ----------
     keys: 설문에 보호자가 직접 적은 고민을 이 유형으로 분류할 때 쓰는 낱말 (rules.classify)
     door.react: 현관문이 열리는 순간의 3D 돌발 행동 (director.doorReact)
     lessons: 선택 1개 + 실습 2개. 실습 game = block | palm | leash | clicker */
  const PROBLEMS = {
    visitor: {
      label: '외부인 방문 시 현관 돌진·심한 짖음',
      short: '현관 돌진', icon: '🚪', base: 40,
      keys: ['손님', '초인종', '택배', '방문', '낯선 사람', '배달', '현관', '사람이 오면', '사람만 보면'],
      desc: '초인종이 울리거나 손님이 오면 현관으로 돌진해 크게 짖어요.',
      preview: 'barkRear',
      cctv: [
        { cam: 'living', t: '14:02', tone: 'ok', act: 'napRug', cap: '{name:이/가} 거실 러그 위에서 낮잠을 자고 있어요.', say: '평소엔 이렇게 얌전하죠. 문제는 지금부터예요.' },
        { cam: 'entry', t: '14:05', tone: 'bad', act: 'bellRush', cap: '딩동—. 택배 기사님이 초인종을 눌렀어요.', say: '초인종 한 번에 현관까지 전력 질주해요. 집을 지키는 일을 {name:이/가} 혼자 떠안고 있는 거예요.', signal: '초인종에 즉시 돌진', secondary: true },
        { response: true, cam: 'entry', t: '14:06', caps: { scold: '보호자가 "조용히 해!" 하고 소리치지만 짖음은 더 커져요.', soothe: '보호자가 {name:을/를} 안아 올려 "괜찮아, 괜찮아" 하고 쓰다듬어요.', ignore: '보호자가 짖는 {name:을/를} 못 본 척하고 택배만 받아요.', mixed: '보호자가 처음엔 달래다가 결국 소리를 질러요.' } },
        { cam: 'entry', t: '19:30', tone: 'bad', act: 'guestLunge', cap: '저녁에 친구가 놀러 왔어요. {name:이/가} 손님 바짓단을 향해 달려들어요.', say: '이건 위험해요. 짖음이 입질로 넘어가고 있어요. 손님 맞이를 {name}에게 맡겨 버린 결과예요.', signal: '손님에게 입질 시도' },
        { cam: 'living', t: '19:45', tone: 'warn', act: 'stareGuest', cap: '손님이 소파에 앉은 뒤에도 {name:은/는} 꼼짝 않고 손님을 노려봐요.', say: '꼬리가 뻣뻣하게 굳어 있죠? 쉬고 있는 게 아니라 아직 경계 중이에요.', signal: '굳은 꼬리와 응시' },
      ],
      causes: ['초인종 = 침입자라는 공식이 굳어졌어요', '손님 맞이를 보호자가 아닌 {name:이/가} 맡고 있어요', '현관이 {name}의 경비 초소가 됐어요'],
      door: {
        react: 'barkCharge', technique: '보디블로킹',
        cap: '문이 열리자마자 {name:이/가} 훈련사에게 달려들며 짖어요!',
        block: [
          { who: 'trainer', mood: 'serious', text: '쉿. 보호자님, 잠깐 그대로 계세요.' },
          { who: 'sys', text: '훈련사가 미끄러지듯 한 걸음 들어서며 {name}의 앞을 몸으로 막아섭니다.', act: 'trainerBlock' },
          { who: 'trainer', mood: 'normal', text: '보셨어요? 소리를 지르지도, 눈을 마주치지도 않았어요. 제 공간으로 못 들어오게 몸으로 막았을 뿐이에요.' },
          { who: 'trainer', mood: 'warm', text: '이걸 보디블로킹이라고 해요. "손님은 내가 맞을게, 너는 쉬어도 돼"라는 뜻이에요. 이제 보호자님 차례예요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry',
          ask: '{name:이/가} 다시 현관으로 달려오려 해요. 무엇이 가장 중요할까요?',
          options: [
            { id: 'a', text: '"조용히 해!" 하고 큰 소리로 제압한다', fb: '보호자님 목소리가 커지면 {name}에겐 같이 짖는 걸로 들려요.' },
            { id: 'b', text: '{name:과/와} 문 사이에 서서 몸으로 공간을 막는다', ok: true, fb: '정확해요! 문 앞은 보호자님 자리예요.' },
            { id: 'c', text: '안아 올려서 진정될 때까지 달랜다', fb: '안아 주면 "짖으니까 안아 주네?"로 배워요.' },
          ],
        },
        {
          type: 'skill', game: 'block', scene: 'entry',
          ask: '실습 · 보디블로킹 스텝! {name:이/가} 달려오는 쪽으로 A/D(←/→)로 옮겨 서고, 파란 원에 들어오는 순간 Space로 한 발 나서세요.',
          success: '{name:이/가} 멈춰서 뒷걸음질 치더니 앉았어요.',
        },
        {
          type: 'skill', game: 'clicker', scene: 'entry', target: 'sit',
          ask: '실습 · 클리커 보상! {name:이/가} 짖지 않고 엉덩이를 붙이는 순간 C(또는 클릭)로 "딸깍!" 하세요.',
          success: '"딸깍!" 조용히 앉으면 좋은 일이 생긴다는 걸 배웠어요.',
        },
      ],
      homework: {
        tasks: ['초인종 녹음을 작게 틀고, 차분하면 간식 주기', '현관 앞 보디블로킹·"기다려" 연습 5분', '하루 30분 산책으로 에너지 풀어 주기'],
        anim: ['sit', 'block', 'walk'],
        diary: {
          early: '초인종 소리에 아직 귀가 번쩍 서요. 그래도 짖는 시간이 조금 짧아졌어요.',
          mid: '초인종이 울리자 {name:이/가} 짖기 전에 보호자님을 먼저 쳐다봤어요!',
          late: '택배가 와도 {name:은/는} 켄넬 앞에서 하품만 했어요.',
        },
        event: {
          text: '오늘 택배가 세 번이나 왔어요. 세 번째엔 {name:이/가} 다시 현관으로 달려 나갔어요!',
          options: [
            { id: 'a', text: '몸으로 문 앞을 막고, 조용해지면 클리커와 간식', ok: true, fb: '피곤한 날에도 같은 규칙! 그게 일관성이에요.' },
            { id: 'b', text: '지쳐서 "조용히 해!" 하고 소리쳤다', fb: '하루쯤 그럴 수 있어요. 다만 오늘 쌓은 걸 조금 잃었어요.' },
          ],
        },
      },
      final: {
        scene: 'entry',
        pass: '딩동—. 초인종이 울렸지만 {name:은/는} 보호자님을 올려다보며 제자리에 차분히 앉아 있어요.',
        partial: '{name:이/가} 처음보다는 덜 짖지만, 아직 문 앞으로 몇 걸음 튀어 나와요.',
      },
    },

    leash: {
      label: '산책 시 리드줄 당김·타견 흥분/공격성',
      short: '리드줄 당김', icon: '🦮', base: 35,
      keys: ['산책', '리드줄', '목줄', '줄을', '당겨', '끌고', '다른 개', '다른 강아지', '자전거', '오토바이', '밖에 나가'],
      desc: '산책만 나가면 줄을 끌고, 다른 강아지를 보면 짖으며 달려들어요.',
      preview: 'hop',
      cctv: [
        { cam: 'entry', t: '07:30', tone: 'warn', act: 'leashExcite', cap: '리드줄을 꺼내자마자 {name:이/가} 현관에서 펄쩍펄쩍 뛰어요.', say: '산책 시작부터 흥분이 최고치예요. 이 상태로 나가면 이미 진 게임이에요.', signal: '출발 전 과흥분' },
        { cam: 'park', t: '07:35', tone: 'warn', act: 'walkPull', cap: '{name:이/가} 앞장서서 줄을 팽팽하게 끌고 가요. 보호자가 끌려가요.', say: '줄이 빨갛게 팽팽하죠? 산책의 주도권이 {name}에게 넘어가 있어요.', signal: '팽팽한 리드줄', secondary: true },
        { cam: 'park', t: '07:41', tone: 'warn', act: 'otherFar', cap: `저 앞 ${STREET} 인도로 다른 강아지가 걸어와요.`, say: '벌써 몸이 굳었어요. 지금이 바로 거리를 벌려야 할 타이밍이에요.', signal: '다른 개를 응시하며 굳음' },
        { cam: 'park', t: '07:42', tone: 'bad', act: 'otherLunge', cap: '{name:이/가} 다른 강아지를 향해 짖으며 달려들어요.', say: '통제가 안 되는 상황이에요. 좋지 않아요. 저 상태에선 간식도, 이름도 안 들려요.' },
        { response: true, cam: 'park', t: '07:43', caps: { scold: '보호자가 줄을 홱 잡아당기며 "안 돼!" 하고 소리쳐요.', soothe: '보호자가 {name:을/를} 번쩍 안아 올려 달래요.', ignore: '보호자가 짖는 {name:을/를} 끌고 그냥 지나가요.', mixed: '보호자가 달랬다가, 줄을 당겼다가 허둥대요.' } },
      ],
      causes: ['산책 전부터 흥분이 너무 높아요', '줄이 팽팽해도 앞으로 갈 수 있다고 배웠어요', '다른 개와의 거리가 너무 가까워요'],
      door: {
        react: 'dashOut', technique: '출입 통제',
        cap: '문이 열리자 {name:이/가} 틈으로 튀어 나가려고 돌진해요!',
        block: [
          { who: 'trainer', mood: 'serious', text: '나가는 거 아니야. 기다려.' },
          { who: 'sys', text: '훈련사가 열린 문틈을 몸으로 채우듯 들어서며 {name}의 앞길을 막아요.', act: 'trainerBlock' },
          { who: 'trainer', mood: 'normal', text: '문이 열리면 나가는 게 당연하다고 배운 거예요. 현관에서 흥분하면 산책 내내 흥분해요.' },
          { who: 'trainer', mood: 'warm', text: `차분해야 문이 열린다. 이게 산책 교육의 첫 단추예요. 같이 ${STREET} 거리로 나가 볼까요?` },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry',
          ask: '산책 준비. {name:이/가} 리드줄을 보고 펄쩍펄쩍 뛰어요.',
          options: [
            { id: 'a', text: '빨리 줄을 매고 나간다', fb: '흥분한 채로 나가면 그 흥분이 그대로 산책이 돼요.' },
            { id: 'b', text: '"가자 가자!" 하며 같이 신나 한다', fb: '보호자님이 들뜨면 {name}의 흥분은 두 배가 돼요.' },
            { id: 'c', text: '흥분이 가라앉을 때까지 기다렸다가 줄을 맨다', ok: true, fb: '정확해요! 기다림이 곧 산책 교육이에요.' },
          ],
        },
        {
          type: 'skill', game: 'leash', scene: 'park',
          ask: '실습 · 리드줄 텐션 조절! 걷다가 줄이 붉게 팽팽해지기 전에 Space(또는 마우스)를 눌러 멈춰 서세요. 초록색 J자 줄을 지키는 게 목표예요.',
          success: '{name:이/가} 뒤를 돌아보고 보호자님 옆으로 돌아왔어요. 줄이 내내 J자예요!',
        },
        {
          type: 'skill', game: 'clicker', scene: 'park', target: 'look',
          ask: '실습 · 클리커 보상! 다른 강아지가 지나갈 때 {name:이/가} 보호자님을 쳐다보는 순간 C(또는 클릭)로 "딸깍!" 하세요.',
          success: '"딸깍!" 다른 개 대신 보호자를 보면 좋은 일이 생긴다는 걸 배웠어요.',
        },
      ],
      homework: {
        tasks: ['출발 전 차분해질 때까지 현관에서 기다리기', '줄이 당겨지면 멈추는 "나무 되기" 10분', '다른 개가 보이면 거리 두고 눈 맞춤 보상'],
        anim: ['sit', 'walk', 'look'],
        diary: {
          early: '아직 줄이 자주 팽팽해져요. 그래도 멈추면 {name:이/가} 뒤를 돌아봐요.',
          mid: '산책 앞부분 10분은 줄이 느슨했어요! 다른 개를 보고도 한 번만 짖었어요.',
          late: '{name:이/가} 다른 강아지 옆을 냄새 맡으며 지나갔어요. 줄은 내내 J자였어요.',
        },
        event: {
          text: '산책 중 갑자기 목줄 없는 강아지가 달려왔어요!',
          options: [
            { id: 'a', text: '{name:을/를} 번쩍 들어 올리고 소리친다', fb: '놀라셨죠. 다만 들어 올리면 {name:이/가} 더 높은 곳에서 더 크게 짖게 돼요.' },
            { id: 'b', text: '침착하게 방향을 틀어 거리를 벌린다', ok: true, fb: '위기 상황에서 배운 대로! 정말 잘하셨어요.' },
          ],
        },
      },
      final: {
        scene: 'park',
        pass: '다른 강아지가 지나가도 {name:은/는} 보호자님 옆에서 초록색 J자 줄로 걸어요.',
        partial: '{name:이/가} 줄을 당기는 횟수는 줄었지만, 다른 개를 보면 아직 몸이 굳어요.',
      },
    },

    alone: {
      label: '분리불안·하울링 (켄넬/하우스 거부)',
      short: '분리불안', icon: '🏠', base: 42,
      keys: ['혼자', '분리', '외출', '출근', '하울링', '울어', '낑낑', '켄넬', '하우스', '나가면', '집에 없'],
      desc: '보호자가 나가면 울부짖고, 켄넬에 들어가려 하지 않아요.',
      preview: 'whine',
      cctv: [
        { cam: 'living', t: '08:20', tone: 'warn', act: 'followGuardian', cap: '출근 준비를 시작하자 {name:이/가} 보호자를 졸졸 따라다녀요.', say: '벌써 시작됐어요. 외출 준비 소리만으로 긴장이 올라가는 거예요.', signal: '보호자를 졸졸 따라다님' },
        { cam: 'entry', t: '08:29', tone: 'warn', act: 'bigGoodbye', cap: '보호자가 "금방 올게, 미안해~" 하며 한참 안아 주고 나가요.', say: '보호자님에겐 사랑이지만, {name}에게는 "이제 큰일이 생긴다"는 예고예요.' },
        { cam: 'entry', t: '08:40', tone: 'bad', act: 'howlDoor', cap: '문이 닫히자 {name:이/가} 고개를 들고 길게 울기 시작해요.', say: '분리불안 증세예요. 좋지 않아요. 이 울음은 떼쓰는 게 아니라 패닉에 가까워요.', signal: '하울링', secondary: true },
        { cam: 'living', t: '10:15', tone: 'bad', act: 'kennelRefuse', cap: '{name:은/는} 켄넬엔 들어가지 않고, 소파 쿠션을 물어뜯어요.', say: '켄넬이 편한 곳이 아니라 갇히는 곳으로 기억돼 있어요. 물어뜯기는 불안을 혼자 달래려는 행동이에요.', signal: '켄넬 거부·물건 파손' },
        { response: true, cam: 'entry', t: '18:40', caps: { scold: '귀가한 보호자가 어질러진 쿠션을 보고 크게 혼내요.', soothe: '귀가한 보호자가 "많이 무서웠지~" 하며 한참 안아 줘요.', ignore: '보호자가 귀가 후 아무 말 없이 어질러진 것만 치워요.', mixed: '보호자가 반가워하다가, 어질러진 걸 보고 혼내요.' } },
      ],
      causes: ['외출과 귀가가 너무 큰 이벤트가 됐어요', '켄넬이 "안전한 내 방"이 아니에요', '에너지를 풀 곳이 물어뜯기밖에 없어요'],
      door: {
        react: 'jumpGreet', technique: '무관심 인사 · 손바닥 거절',
        cap: '{name:이/가} 보호자님 다리에 매달리더니, 낯선 손님에게도 펄쩍펄쩍 뛰어올라요.',
        block: [
          { who: 'sys', text: '훈련사가 한 걸음 들어서며 몸을 옆으로 돌리고, 손바닥을 낮게 펴 보여요.', act: 'trainerBlock' },
          { who: 'trainer', mood: 'normal', text: '……' },
          { who: 'sys', text: '반응이 없자 {name:이/가} 네 발을 바닥에 내리고 앉았어요.' },
          { who: 'trainer', mood: 'normal', text: '현관에서 반가움이 폭발하는 아이들은 이별의 순간에도 똑같이 폭발해요.' },
          { who: 'trainer', mood: 'warm', text: '만남도 이별도 "별일 아닌 일"로 만들어 주는 것. 그리고 켄넬을 가장 편한 방으로 만드는 것. 그게 오늘 할 일이에요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry',
          ask: '외출 준비를 해요. {name:이/가} 현관까지 따라왔어요. 인사는 어떻게 할까요?',
          options: [
            { id: 'a', text: '"금방 올게~" 하고 꼭 안아 준다', fb: '긴 인사가 "큰일 났다"는 신호가 돼요.' },
            { id: 'b', text: '{name:이/가} 안 볼 때 몰래 나간다', fb: '몰래 나가면 보호자가 언제 사라질지 몰라서 더 감시하게 돼요.' },
            { id: 'c', text: '평소처럼 담담하게, 짧게 나간다', ok: true, fb: '맞아요! 외출은 별일 아니라는 걸 태도로 보여 주세요.' },
          ],
        },
        {
          type: 'skill', game: 'palm', scene: 'living',
          ask: '실습 · 손바닥 거절 시그널! {name:이/가} 매달리려고 보호자님을 쳐다볼 때(👀) Space(또는 마우스)를 누른 채로 손바닥을 펴서, 앉을 때까지 버텨 주세요.',
          success: '{name:이/가} 매달리지 않고 스스로 앉았어요.',
        },
        {
          type: 'skill', game: 'clicker', scene: 'living', target: 'kennel',
          ask: '실습 · 클리커 보상! {name:이/가} 스스로 켄넬에 들어가 엎드리는 순간 C(또는 클릭)로 "딸깍!" 하세요.',
          success: '"딸깍!" 켄넬은 좋은 일이 생기는 내 방이 됐어요.',
        },
      ],
      homework: {
        tasks: ['인사 없이 1분 → 5분 → 10분 나갔다 오기', '켄넬(하우스) 교육 10분', '노즈워크 장난감으로 혼자 노는 시간 만들기'],
        anim: ['sit', 'kennel', 'sniff'],
        diary: {
          early: '5분 외출에도 아직 문 앞에서 낑낑거려요. 그래도 하울링은 안 했어요.',
          mid: '20분 외출 영상을 봤더니 {name:이/가} 노즈워크를 하다가 켄넬에서 잠들었어요!',
          late: '반나절을 비웠는데 물어뜯은 물건이 하나도 없어요. 귀가 인사도 차분해요.',
        },
        event: {
          text: '급한 일로 4시간이나 집을 비워야 해요.',
          options: [
            { id: 'a', text: '산책으로 에너지를 빼고, 켄넬에 노즈워크를 넣어 둔 뒤 담담하게 나간다', ok: true, fb: '완벽한 준비예요. {name:이/가} 잘 버텼어요.' },
            { id: 'b', text: '미안한 마음에 한참 안아 주고 나간다', fb: '마음은 알아요. 하지만 그날 {name}의 불안은 다시 올라갔어요.' },
          ],
        },
      },
      final: {
        scene: 'living',
        act: 'kennel',
        pass: '훈련사와 함께 현관을 나섰다 돌아왔더니, {name:은/는} 켄넬 안에서 편하게 엎드려 기다리고 있어요.',
        partial: '{name:이/가} 하울링은 멈췄지만, 아직 켄넬 앞을 한참 서성여요.',
      },
    },

    guard: {
      label: '밥그릇/장난감 집착·입질 (리소스 가딩)',
      short: '리소스 가딩', icon: '🦴', base: 45,
      keys: ['밥그릇', '그릇', '사료', '밥 먹', '간식', '장난감', '뼈', '으르렁', '뺏', '지켜', '못 만지'],
      desc: '밥그릇이나 장난감 근처에 가면 으르렁거리고 물어요.',
      preview: 'growl',
      cctv: [
        { cam: 'living', t: '18:00', tone: 'warn', act: 'eatGuard', cap: '보호자가 밥그릇 옆을 지나가자 {name:이/가} 몸을 낮추고 그릇을 감싸요.', say: '고개를 숙이고 몸이 굳었죠? "가까이 오지 마"라는 경고예요.', signal: '몸을 낮추고 그릇 감싸기' },
        { cam: 'living', t: '18:01', tone: 'bad', act: 'growlReach', cap: '보호자가 손을 뻗자 {name:이/가} 낮게 으르렁거려요.', say: '경고가 한 단계 올라갔어요. 이 소리를 무시하면 다음은 입이에요.', signal: '으르렁 경고', secondary: true },
        { cam: 'living', t: '20:10', tone: 'bad', act: 'snapToy', cap: '장난감을 치우려는 손을 {name:이/가} 덥석 물었어요.', say: '입질까지 나왔어요. 경고를 무시당하는 경험이 쌓이면, 경고 없이 바로 물게 돼요.', signal: '입질' },
        { response: true, cam: 'living', t: '20:12', caps: { scold: '보호자가 "어디서 으르렁거려!" 하며 밥그릇을 확 빼앗아요.', soothe: '보호자가 놀라 물러나며 "알았어, 알았어" 하고 달래요.', ignore: '보호자가 그냥 피해서 지나가요.', mixed: '보호자가 빼앗았다가, 다음엔 피했다가 해요.' }, says: { scold: '빼앗기는 경험이 쌓일수록 지키려는 마음은 더 커져요. 가장 위험한 대처예요.' } },
      ],
      causes: ['다가오는 손 = 빼앗기는 신호가 됐어요', '경고(으르렁)가 무시당한 경험이 있어요', '혼자 지켜야 한다는 불안이 커요'],
      door: {
        react: 'guardSlipper', technique: '교환하기',
        cap: '{name:이/가} 현관의 실내화를 물고, 몸을 낮춘 채 으르렁거려요.',
        block: [
          { who: 'trainer', mood: 'serious', text: '보호자님, 절대 손부터 뻗으시면 안 돼요.' },
          { who: 'sys', text: '훈련사가 무릎을 굽혀 눈높이를 낮추고, {name} 옆으로 간식 하나를 툭 굴려요.', act: 'trainerKneel' },
          { who: 'sys', text: '{name:이/가} 실내화를 내려놓고 간식 쪽으로 갔어요.' },
          { who: 'trainer', mood: 'normal', text: '빼앗으려는 손이 바로 입질을 부르는 거예요. 더 좋은 걸 주면 스스로 내려놓아요.' },
          { who: 'trainer', mood: 'warm', text: '이걸 "교환"이라고 해요. 손이 다가오면 좋은 일이 생긴다고 다시 가르쳐 줄 거예요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'living',
          ask: '{name:이/가} 밥을 먹고 있어요. 어떻게 할까요?',
          options: [
            { id: 'a', text: '그릇에 손을 넣어 누가 주인인지 보여 준다', fb: '이건 오래된 오해예요. 손이 들어올수록 지키려는 마음만 커져요.' },
            { id: 'b', text: '멀리서 지나가며 그릇에 맛있는 걸 툭 넣어 준다', ok: true, fb: '바로 그거예요! "사람이 오면 더 좋은 게 생긴다."' },
            { id: 'c', text: '먹는 동안 옆에서 계속 지켜본다', fb: '빤히 보는 시선도 {name}에겐 압박이에요.' },
          ],
        },
        {
          type: 'skill', game: 'palm', scene: 'living',
          ask: '실습 · 손바닥 "기다려" 시그널! 밥그릇을 내려놓기 전, {name:이/가} 보호자님을 쳐다볼 때(👀) Space(또는 마우스)를 누른 채 손바닥을 펴고 앉을 때까지 기다리세요.',
          success: '{name:이/가} 그릇 앞에서 달려들지 않고 앉아 기다렸어요.',
        },
        {
          type: 'skill', game: 'clicker', scene: 'living', target: 'drop',
          ask: '실습 · 교환 클리커! "놔" 하고 간식을 보여 주면, {name:이/가} 장난감을 내려놓는 순간 C(또는 클릭)로 "딸깍!" 하세요.',
          success: '"딸깍!" 장난감을 내려놓으면 더 좋은 게 생긴다는 걸 배웠어요.',
        },
      ],
      homework: {
        tasks: ['밥그릇 옆을 지나가며 간식 던져 주기', '"놔" 교환 놀이 5회', '손으로 조금씩 밥을 주며 손에 대한 좋은 기억 쌓기'],
        anim: ['eat', 'drop', 'treat'],
        diary: {
          early: '아직 그릇 옆을 지나가면 몸이 굳어요. 그래도 으르렁거리지는 않았어요.',
          mid: '보호자님이 다가오자 {name:이/가} 꼬리를 흔들며 그릇에서 고개를 들었어요!',
          late: '{name:이/가} 장난감을 물고 와서 보호자님 손에 스스로 내려놓았어요.',
        },
        event: {
          text: '{name:이/가} 산책 중에 주운 닭뼈를 물고 놓지 않아요!',
          options: [
            { id: 'a', text: '입에 손을 넣어 억지로 꺼낸다', fb: '급한 상황인 건 알아요. 하지만 그 순간 쌓은 신뢰가 많이 흔들렸어요.' },
            { id: 'b', text: '더 맛있는 간식으로 "놔" 교환을 한다', ok: true, fb: '연습한 그대로예요. 위험한 순간에도 교환이 통했어요!' },
          ],
        },
      },
      final: {
        scene: 'living',
        act: 'bowl',
        pass: '밥을 먹는 {name} 옆을 훈련사가 지나가요. {name:은/는} 꼬리를 살랑거리며 고개를 들어 보호자님을 봐요.',
        partial: '{name:이/가} 으르렁거리지는 않지만, 아직 그릇 옆에서 몸이 조금 굳어요.',
      },
    },

    jump: {
      label: '사람에게 뛰어오르기·과하게 반기기 (점핑)',
      short: '점핑', icon: '🦘', base: 34,
      desc: '보호자가 귀가하거나 손님이 오면 펄쩍펄쩍 뛰어올라 매달려요.',
      keys: ['뛰어', '점프', '점핑', '매달', '올라타', '반겨', '반가워', '덮쳐', '앞발'],
      preview: 'hop',
      cctv: [
        { cam: 'living', t: '17:50', tone: 'ok', act: 'napRug', cap: '{name:이/가} 거실에서 보호자를 기다리며 졸고 있어요.', say: '혼자서도 잘 쉬고 있네요. 문제는 문이 열리는 순간이에요.' },
        { cam: 'entry', t: '18:30', tone: 'warn', act: 'homeJump', cap: '도어락 소리가 나고 보호자가 들어오자 {name:이/가} 펄쩍펄쩍 뛰어올라요.', say: '반가운 마음은 예뻐요. 그런데 뛰어오를 때마다 반겨 주면 "뛰면 관심을 받는다"로 배워요.', signal: '귀가하자마자 점핑', secondary: true },
        { response: true, cam: 'entry', t: '18:31', caps: { scold: '보호자가 "내려가!" 하고 소리치며 {name:을/를} 밀어내요.', soothe: '보호자가 뛰어오르는 {name:을/를} 안아 올려 "나도 보고 싶었어~" 하고 달래요.', ignore: '보호자가 {name:을/를} 못 본 척하지만, 결국 매달리자 쓰다듬어 줘요.', mixed: '보호자가 반겨 줬다가, 옷이 더러워지자 혼내요.' } },
        { cam: 'living', t: '19:40', tone: 'bad', act: 'jumpGuest', cap: '놀러 온 친구가 소파에 앉자 {name:이/가} 무릎 위로 계속 뛰어올라요.', say: '손님에게는 위험할 수 있어요. 아이나 어르신이라면 넘어질 수도 있어요.', signal: '손님에게 매달리기' },
      ],
      causes: ['뛰어오르면 관심(눈 맞춤·말·손길)을 받는다고 배웠어요', '인사가 너무 길고 흥분돼 있어요', '네 발로 서 있을 때는 아무 일도 안 생겨요'],
      door: {
        react: 'jumpGreet', technique: '무관심 인사',
        cap: '문이 열리자 {name:이/가} 훈련사에게 달려가 펄쩍 뛰어오르려 해요!',
        block: [
          { who: 'trainer', mood: 'normal', text: '보호자님, 저는 지금부터 말도 안 걸고, 눈도 안 마주치고, 손도 안 댈 거예요.' },
          { who: 'sys', text: '훈련사가 한 걸음 들어선 뒤 몸을 옆으로 돌리고 시선을 거둔 채 가만히 서 있어요.', act: 'trainerTurn' },
          { who: 'trainer', mood: 'normal', text: '뛰어도 아무 일이 안 생기니까 {name:이/가} 스스로 앉았죠? 그 순간에 차분하게 인사하는 거예요.' },
          { who: 'trainer', mood: 'warm', text: '이걸 "무관심 인사"라고 해요. 네 발이 바닥에 있을 때만 좋은 일이 생긴다고 알려 주는 거예요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry',
          ask: '집에 돌아왔더니 {name:이/가} 펄쩍 뛰어올라요. 어떻게 할까요?',
          options: [
            { id: 'a', text: '"나도 반가워!" 하고 바로 안아 준다', fb: '안아 주면 "뛰면 안아 주네?"로 배워요.' },
            { id: 'b', text: '무릎으로 가슴을 밀어 떨어뜨린다', fb: '아프게 하면 사람 손을 무서워하게 될 수 있어요.' },
            { id: 'c', text: '몸을 옆으로 돌리고, 네 발이 바닥에 닿을 때까지 기다린다', ok: true, fb: '정확해요! 바닥에 발이 닿는 순간이 인사할 타이밍이에요.' },
          ],
        },
        {
          type: 'skill', game: 'palm', scene: 'entry',
          ask: '실습 · 손바닥 시그널! {name:이/가} 매달리려다 보호자님을 쳐다볼 때(👀) Space(또는 마우스)를 누른 채 손바닥을 펴고, 스스로 앉을 때까지 기다리세요.',
          success: '{name:이/가} 뛰어오르지 않고 엉덩이를 바닥에 붙였어요.',
        },
        {
          type: 'skill', game: 'clicker', scene: 'entry', target: 'sit',
          ask: '실습 · 클리커 보상! {name:이/가} 뛰지 않고 앉는 순간 C(또는 클릭)로 "딸깍!" 하세요.',
          success: '"딸깍!" 앉아서 기다리면 인사를 받는다는 걸 배웠어요.',
        },
      ],
      homework: {
        tasks: ['귀가 후 3분은 말·눈 맞춤·손길 없이 무관심 인사', '네 발이 바닥에 있을 때만 쓰다듬기', '가족이 손님 역할: 앉으면 간식'],
        anim: ['walk', 'sit', 'treat'],
        diary: {
          early: '아직 문이 열리면 두세 번은 뛰어올라요. 그래도 금방 내려와요.',
          mid: '보호자님이 몸을 돌리자 {name:이/가} 뛰다 말고 스스로 앉았어요!',
          late: '현관문이 열려도 {name:은/는} 앉아서 꼬리만 살랑살랑 흔들었어요.',
        },
        event: {
          pose: 'rear', mood: 'excited', emo: 'alert',
          text: '택배 기사님이 오시자 {name:이/가} 기사님 다리에 매달렸어요!',
          options: [
            { id: 'a', text: '"안 돼!" 하며 {name:을/를} 확 잡아끈다', fb: '놀라셨죠. 하지만 잡아끄는 손길도 {name}에겐 관심이에요.' },
            { id: 'b', text: '기사님께 잠깐 멈춰 달라고 하고, 앉으면 간식을 준다', ok: true, fb: '바로 그거예요! 손님이 와도 같은 규칙이에요.' },
          ],
        },
      },
      final: {
        scene: 'entry',
        pass: '현관문이 열려도 {name:은/는} 네 발을 바닥에 붙인 채 꼬리만 살랑거려요.',
        partial: '{name:이/가} 두어 번 뛰어오르다가 스스로 앉아요. 조금만 더 연습해요.',
      },
    },

    noise: {
      label: '복도 소리·층간 소음에 짖기 (경계성 짖음)',
      short: '소리 경계 짖음', icon: '🔔', base: 38,
      desc: '엘리베이터 소리, 복도 발소리, 윗집 소리만 나도 현관으로 달려가 짖어요.',
      keys: ['소리', '소음', '복도', '엘리베이터', '발소리', '층간', '윗집', '옆집', '밤에', '새벽', '시끄', '민원', '창밖'],
      preview: 'listen',
      cctv: [
        { cam: 'living', t: '22:30', tone: 'ok', act: 'napRug', cap: '늦은 저녁, {name:이/가} 러그 위에서 쉬고 있어요.', say: '편안해 보이죠. 그런데 귀는 계속 바깥을 향해 있어요.' },
        { cam: 'living', t: '23:10', tone: 'warn', act: 'hallNoise', cap: '복도에서 발소리와 엘리베이터 도착음이 들리자 {name:이/가} 벌떡 일어나 현관으로 달려가요.', say: '우리 집과 상관없는 소리인데도 "누가 온다!"로 받아들이고 있어요.', signal: '작은 소리에 벌떡', secondary: true },
        { cam: 'entry', t: '23:12', tone: 'bad', act: 'doorBark', cap: '현관 앞에서 짖음이 멈추지 않아요. 결국 경비실에서 인터폰이 왔어요.', say: '아파트에선 이웃에게도 부담이 돼요. 짖을수록 "내가 짖어서 소리가 사라졌다"고 배워요.', signal: '현관 앞 연속 짖음' },
        { response: true, cam: 'entry', t: '23:13', caps: { scold: '보호자가 "조용히 해!" 하고 더 큰 소리로 혼내요.', soothe: '보호자가 이웃이 깰까 봐 {name:을/를} 안아 올려 "쉿, 괜찮아" 하고 달래요.', ignore: '보호자가 짖는 {name:을/를} 그냥 둬요. 짖음이 한참 이어져요.', mixed: '보호자가 달래다가, 인터폰이 울리자 크게 혼내요.' } },
      ],
      causes: ['바깥 소리 = 침입자라는 공식이 굳었어요', '짖으면 소리가 멀어지니까 짖는 게 효과 있다고 배웠어요', '현관이 {name}의 경비 초소가 됐어요'],
      door: {
        react: 'barkCharge', technique: '보디블로킹 + 소리 둔감화',
        cap: '문이 열리자 {name:이/가} 훈련사를 향해 짖으며 달려 나와요!',
        block: [
          { who: 'trainer', mood: 'serious', text: '보호자님, 저는 짖는 {name}에게 말을 걸지 않을게요.' },
          { who: 'sys', text: '훈련사가 문턱에서 {name}의 정면에 서서 몸으로 앞을 막아요.', act: 'trainerBlock' },
          { who: 'trainer', mood: 'normal', text: '현관은 보호자님이 지키는 곳이에요. {name:은/는} 소리가 나도 쉬어도 된다는 걸 알려 줘야 해요.' },
          { who: 'trainer', mood: 'warm', text: '그리고 소리는 아주 작게부터 들려주면서, 조용할 때마다 칭찬할 거예요. 이걸 "소리 둔감화"라고 해요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'living',
          ask: '복도에서 발소리가 나요. {name:이/가} 귀를 쫑긋 세웠어요. 지금 할 일은?',
          options: [
            { id: 'a', text: '"시끄러워!" 하고 먼저 소리친다', fb: '보호자님 목소리가 커지면 {name}에겐 같이 짖는 걸로 들려요.' },
            { id: 'b', text: '짖기 전에 조용히 이름을 부르고, 쳐다보면 간식을 준다', ok: true, fb: '정확해요! 짖기 전, 귀만 선 순간이 칭찬할 타이밍이에요.' },
            { id: 'c', text: '현관문을 열어 아무도 없다는 걸 보여 준다', fb: '문을 열어 확인시키면 "역시 확인해야 해"로 배워요.' },
          ],
        },
        {
          type: 'skill', game: 'block', scene: 'entry',
          ask: '실습 · 보디블로킹 스텝! 소리에 놀란 {name:이/가} 현관으로 달려오면 A/D(←/→)로 옮겨 서고, 파란 원에 들어오는 순간 Space로 한 발 나서세요.',
          success: '{name:이/가} 현관 앞에서 멈추더니 뒤돌아 앉았어요.',
        },
        {
          type: 'skill', game: 'clicker', scene: 'entry', target: 'sit',
          ask: '실습 · 클리커 보상! 소리가 난 뒤 {name:이/가} 짖지 않고 앉는 순간 C(또는 클릭)로 "딸깍!" 하세요.',
          success: '"딸깍!" 소리가 나도 조용히 있으면 좋은 일이 생긴다는 걸 배웠어요.',
        },
      ],
      homework: {
        tasks: ['엘리베이터·발소리 녹음을 작게 틀고, 차분하면 간식', '짖으면 말없이 현관 앞을 몸으로 막기', '저녁 산책 30분으로 에너지 풀어 주기'],
        anim: ['sit', 'block', 'walk'],
        diary: {
          early: '아직 엘리베이터 소리에 귀가 번쩍 서요. 그래도 짖는 시간이 짧아졌어요.',
          mid: '복도 발소리가 나자 {name:이/가} 짖기 전에 보호자님을 먼저 쳐다봤어요!',
          late: '밤에 윗집에서 쿵 소리가 났는데, {name:은/는} 고개만 들었다가 다시 잤어요.',
        },
        event: {
          text: '밤 11시, 윗집에서 쿵 소리가 나자 {name:이/가} 현관으로 달려가 짖기 시작했어요!',
          options: [
            { id: 'a', text: '이웃에게 미안해서 "쉿! 쉿!" 하며 안아 든다', fb: '마음은 알아요. 하지만 짖을 때 안기면 짖음이 칭찬이 돼요.' },
            { id: 'b', text: '조용히 현관 앞을 막고, 조용해지면 간식을 준다', ok: true, fb: '밤에도 같은 규칙! 그게 일관성이에요.' },
          ],
        },
      },
      final: {
        scene: 'entry',
        pass: '엘리베이터 도착음과 발소리가 나도 {name:은/는} 귀만 쫑긋하고 보호자님을 바라봐요.',
        partial: '{name:이/가} 짖지는 않지만, 아직 소리가 나면 현관 쪽으로 몇 걸음 걸어가요.',
      },
    },

    mouthing: {
      label: '놀다가 손·발 깨물기 (입질 놀이)',
      short: '입질 놀이', icon: '🦷', base: 40,
      desc: '신나게 놀다 보면 손을 물고, 걸어가는 발 뒤꿈치를 쫓아와 깨물어요.',
      keys: ['물어', '물고', '깨물', '입질', '손을 물', '발을 물', '발목', '뒤꿈치', '이갈이', '씹', '뜯어', '옷을 물'],
      preview: 'nip',
      cctv: [
        { cam: 'living', t: '15:00', tone: 'ok', act: 'napRug', cap: '{name:이/가} 거실 러그 위에서 쉬고 있어요.', say: '평소엔 순하죠. 놀이가 시작되면 달라져요.' },
        { cam: 'living', t: '15:20', tone: 'warn', act: 'playBite', cap: '보호자가 쓰다듬어 주자 {name:이/가} 손을 장난감처럼 앙앙 물어요.', say: '손이 장난감이 돼 버렸어요. 지금은 귀엽지만, 다 크면 정말 아파요.', signal: '손을 장난감처럼 물기', secondary: true },
        { cam: 'living', t: '15:30', tone: 'bad', act: 'chaseFeet', cap: '보호자가 걸어가자 {name:이/가} 발 뒤꿈치를 쫓아가며 깨물어요.', say: '움직이는 발이 사냥감처럼 보이는 거예요. 피할수록 더 신나서 쫓아와요.', signal: '발 뒤꿈치 쫓아 물기' },
        { response: true, cam: 'living', t: '15:31', caps: { scold: '보호자가 "아야! 안 돼!" 하고 소리치며 손을 휙 빼요.', soothe: '보호자가 흥분한 {name:을/를} 안아 올려 "아이고 우리 애기~" 하며 달래요.', ignore: '보호자가 물려도 참고 그냥 계속 놀아 줘요.', mixed: '보호자가 웃으며 놀아 주다가, 세게 물리자 혼내요.' } },
      ],
      causes: ['손과 발이 장난감이 됐어요', '물면 놀이가 더 신나진다고 배웠어요', '물어도 되는 장난감이 없어요'],
      door: {
        react: 'nipPants', technique: '놀이 중단 + 장난감 바꿔 주기',
        cap: '문이 열리자 {name:이/가} 훈련사의 바짓단에 달려들어 앙앙 물어요!',
        block: [
          { who: 'trainer', mood: 'serious', text: '보호자님, 물릴 때 손이나 발을 휙 빼시면 안 돼요.' },
          { who: 'sys', text: '훈련사가 움직임을 멈추고 가만히 섰다가, 무릎을 굽혀 {name} 앞에 장난감을 굴려 줘요.', act: 'trainerToy' },
          { who: 'trainer', mood: 'normal', text: '움직임을 멈추니까 재미가 없어졌죠? 그 순간 물어도 되는 장난감을 주는 거예요.' },
          { who: 'trainer', mood: 'warm', text: '사람 손은 쓰다듬는 손, 장난감은 무는 것. 이 둘을 확실히 나눠 줄 거예요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'living',
          ask: '놀다가 {name:이/가} 보호자님 손을 앙 물었어요!',
          options: [
            { id: 'a', text: '"아야!" 하고 크게 소리치며 손을 휙 뺀다', fb: '휙 빠지는 손은 도망가는 사냥감처럼 보여서 더 흥분해요.' },
            { id: 'b', text: '손을 멈추고, 10초 동안 조용히 놀이를 중단한다', ok: true, fb: '정확해요! 물면 재미있는 일이 끝난다는 걸 배워요.' },
            { id: 'c', text: '주둥이를 잡고 "안 돼" 한다', fb: '주둥이를 잡으면 손을 더 무서워하거나, 더 세게 물 수 있어요.' },
          ],
        },
        {
          type: 'skill', game: 'palm', scene: 'living',
          ask: '실습 · 손바닥 시그널! {name:이/가} 손을 물려다 멈칫하고 보호자님을 쳐다볼 때(👀) Space(또는 마우스)를 누른 채 손바닥을 펴고 앉을 때까지 기다리세요.',
          success: '{name:이/가} 손을 물지 않고 앉아서 기다렸어요.',
        },
        {
          type: 'skill', game: 'clicker', scene: 'living', target: 'drop',
          ask: '실습 · 교환 클리커! "놔" 하고 간식을 보여 주면, {name:이/가} 물고 있던 장난감을 내려놓는 순간 C(또는 클릭)로 "딸깍!" 하세요.',
          success: '"딸깍!" 놓으라고 하면 놓아도 좋은 일이 생긴다는 걸 배웠어요.',
        },
      ],
      homework: {
        tasks: ['물면 소리치지 말고 손을 멈춘 채 10초 놀이 중단', '손 대신 터그 장난감으로만 놀아 주기', '"놔" 교환 놀이 5회'],
        anim: ['sit', 'drop', 'treat'],
        diary: {
          early: '아직 신나면 손을 물어요. 그래도 놀이를 멈추면 금방 입을 떼요.',
          mid: '손을 내밀자 {name:이/가} 손 대신 터그 장난감을 물고 왔어요!',
          late: '한참 놀아도 {name:은/는} 장난감만 물고, 손은 핥기만 했어요.',
        },
        event: {
          pose: 'lunge', mood: 'excited', emo: 'alert',
          text: '조카가 놀러 와서 뛰어다니자 {name:이/가} 발목을 쫓아가 물려고 해요!',
          options: [
            { id: 'a', text: '모두 멈춰 서게 하고, 터그 장난감으로 관심을 돌린다', ok: true, fb: '움직임을 멈추고 장난감으로! 배운 그대로예요.' },
            { id: 'b', text: '{name:을/를} 방에 가두고 문을 닫는다', fb: '급한 순간엔 그럴 수 있어요. 다만 그날 배울 기회를 놓쳤어요.' },
          ],
        },
      },
      final: {
        scene: 'living', act: 'play',
        pass: '훈련사가 손을 내밀며 놀아 줘도 {name:은/는} 손 대신 장난감을 물고 꼬리를 흔들어요.',
        partial: '{name:이/가} 한두 번 손을 물려다가 스스로 멈춰요. 조금만 더 연습해요.',
      },
    },

    // 2026년 지자체 행동교정 교육(강남구·광진구)이 짖음·공격성·분리불안과 함께 꼽은 대표 고민
    potty: {
      label: '배변 실수·영역 표시 (마킹)',
      short: '배변 실수', icon: '🧻', base: 38,
      desc: '패드 옆이나 현관 신발 근처에 실수하고, 손님이 오면 반가워서 오줌을 지려요.',
      keys: ['배변', '소변', '대변', '오줌', '똥', '쉬를', '쉬야', '마킹', '영역 표시', '신발', '패드', '다리를 들', '아무 데나', '아무데나', '지려', '지림', '화장실'],
      preview: 'potty',
      cctv: [
        { cam: 'living', t: '07:10', tone: 'warn', act: 'sniffCircle', cap: '아침밥을 먹은 {name:이/가} 바닥 냄새를 맡으며 빙빙 돌아요. 보호자는 휴대폰을 보고 있어요.', say: '이게 "화장실 가고 싶어요" 신호예요. 냄새 맡으며 빙빙 돌기. 지금 패드로 데려가면 성공이었어요.', signal: '냄새 맡으며 빙빙 돌기' },
        { cam: 'entry', t: '07:12', tone: 'bad', act: 'pottyMiss', cap: '{name:이/가} 패드 울타리 바로 옆 바닥에 실수하고, 슬그머니 거실로 돌아가요.', say: '아깝죠. 패드는 알지만 "패드 위에서 하면 좋은 일이 생긴다"는 기억이 아직 약해요.', signal: '패드 옆 실수', secondary: true },
        { cam: 'entry', t: '14:30', tone: 'bad', act: 'markShoes', cap: '손님이 다녀간 뒤, {name:이/가} 신발 냄새를 한참 맡더니 신발장 앞에 쉬를 해요.', say: '낯선 냄새 위에 내 냄새를 덮는 "마킹"이에요. 냄새가 남은 자리는 또 화장실이 돼요.', signal: '현관 마킹' },
        { response: true, cam: 'entry', t: '18:40', caps: { scold: '귀가한 보호자가 실수한 자리에 {name}의 코를 대고 "안 돼!" 하고 혼내요.', soothe: '보호자가 "괜찮아, 괜찮아~" 하며 실수한 {name:을/를} 안아 올려 달래요.', ignore: '보호자가 한숨을 쉬며 물티슈로 대충 닦고 지나가요.', mixed: '보호자가 어제는 웃어넘기고, 오늘은 크게 혼내요.' }, says: { scold: '혼나면 "보호자 앞에서 싸면 혼난다"로 배워요. 그다음부턴 숨어서, 참았다가 실수하게 돼요.', ignore: '냄새가 남으면 그 자리가 화장실로 기억돼요. 반려동물용 효소 세정제로 냄새까지 지워 주세요.' } },
      ],
      causes: ['볼일 신호(냄새 맡기·빙빙 돌기)를 놓치고 있어요', '패드에서 성공해도 칭찬받은 기억이 없어요', '실수한 자리에 냄새가 남아 다시 화장실이 돼요'],
      door: {
        react: 'excitePee', technique: '무관심 인사 · 차분한 맞이',
        cap: '문이 열리자 {name:이/가} 반가워서 몸을 낮추더니 현관 매트에 오줌을 지려요!',
        block: [
          { who: 'trainer', mood: 'normal', text: '괜찮아요. 아무 말도, 눈 맞춤도 하지 말고 그대로 계세요.' },
          { who: 'sys', text: '훈련사가 들어서며 몸을 옆으로 돌리고, 시선을 거둔 채 조용히 서 있어요.', act: 'trainerTurn' },
          { who: 'trainer', mood: 'normal', text: '너무 반갑거나 긴장되면 오줌을 지리는 아이들이 있어요. 혼내면 더 지려요.' },
          { who: 'trainer', mood: 'warm', text: '인사는 차분해진 다음에, 몸을 낮추고 옆에서 짧게. 그리고 실수는 말없이 치우고, 성공은 그 자리에서 크게 칭찬할 거예요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry',
          ask: '외출에서 돌아와 보니 {name:이/가} 패드 옆에 실수를 해 놓았어요.',
          options: [
            { id: 'a', text: '{name}의 코를 실수한 자리에 대고 "안 돼!" 하고 혼낸다', fb: '지난 일로 혼나면 이유를 몰라요. 보호자 앞에서 싸는 걸 무서워하게 돼서 숨어서 싸게 돼요.' },
            { id: 'b', text: '말없이 치우고, 효소 세정제로 냄새까지 지운다', ok: true, fb: '정확해요! 반응 없이 치우고 냄새를 없애는 게 실수를 줄이는 지름길이에요.' },
            { id: 'c', text: '패드를 실수한 자리로 옮긴다', fb: '실수할 때마다 패드가 옮겨 다니면 {name:은/는} 화장실이 어디인지 더 헷갈려요.' },
          ],
        },
        {
          type: 'skill', game: 'leash', scene: 'park',
          ask: `실습 · 식후 배변 산책! 밥을 먹고 10~20분 뒤는 볼일 보기 좋은 때예요. ${STREET} 화단까지 줄이 붉게 팽팽해지기 전에 Space(또는 마우스)로 멈춰 서며 느슨한 J자 줄로 걸어가 주세요.`,
          success: '{name:이/가} 차분히 냄새를 맡더니 화단에서 볼일을 봤어요. 배변 봉투로 바로 치웠어요!',
        },
        {
          type: 'skill', game: 'clicker', scene: 'living', target: 'sit',
          ask: '실습 · 성공 클리커! 패드에서 볼일을 마친 {name:이/가} 보호자님 앞에 와서 앉는 순간 C(또는 클릭)로 "딸깍!" 하세요. 성공 직후에 보상해야 "패드 = 좋은 일"로 이어져요.',
          success: '"딸깍!" 패드에서 하면 바로 좋은 일이 생긴다는 걸 배웠어요.',
        },
      ],
      homework: {
        tasks: ['자고 일어난 뒤·식후·놀이 후에 패드(또는 산책)로 데려가기', '성공하면 3초 안에 칭찬과 간식', '실수는 말없이 치우고 효소 세정제로 냄새 지우기'],
        anim: ['walk', 'treat', 'sniff'],
        diary: {
          early: '아직 하루에 한두 번 패드 옆에 실수해요. 그래도 빙빙 도는 신호를 보고 두 번이나 패드로 데려갔어요!',
          mid: '{name:이/가} 볼일이 마려우면 스스로 패드 울타리로 걸어가요. 성공하고 저를 쳐다봐요!',
          late: '일주일 동안 실수가 한 번도 없었어요. 손님이 와도 차분히 냄새만 맡아요.',
        },
        event: {
          text: '{name:이/가} 거실 러그 위에서 냄새를 맡으며 빙빙 돌기 시작했어요!',
          options: [
            { id: 'a', text: '"안 돼!" 하고 소리친다', fb: '깜짝 놀라 참았다가, 보호자님이 안 볼 때 다른 곳에 실수했어요.' },
            { id: 'b', text: '조용히 이름을 부르며 패드로 데려가고, 성공하면 바로 칭찬한다', ok: true, fb: '신호를 읽고 기회를 준 완벽한 대처예요. 성공!' },
          ],
        },
      },
      final: {
        scene: 'living', act: 'potty',
        pass: '{name:이/가} 냄새를 맡으며 빙글 돌더니, 스스로 패드 울타리로 걸어가 볼일을 보고 보호자님을 바라봐요.',
        partial: '{name:이/가} 패드 쪽으로 가긴 했지만, 아직 울타리 바로 앞에서 실수했어요. 조금만 더 연습해요.',
      },
    },
  }

  const LINES = {
    surveyIntro: [
      { who: 'sys', text: `따뜻한 오후, 광명시 소하동 ${HOME} 우리 집 거실.` },
      { who: 'me', text: '(우리 강아지, 이대로 괜찮을까…? 행동교정 클리닉에 사연을 보내 보자.)' },
    ],
    cctvIntro: [
      { who: 'trainer', mood: 'normal', text: '안녕하세요, 보호자님. 반려견 행동 교정 훈련사 한결입니다.' },
      { who: 'trainer', mood: 'thinking', text: `사연 잘 읽었어요. 말로 듣는 것보다 직접 보는 게 정확해요. 집 안과 산책하는 ${STREET} 길에 관찰 카메라 세 대를 설치해 두었어요.` },
      { who: 'trainer', mood: 'normal', text: '{name}의 하루를 같이 보면서, 문제가 보이면 [📌 문제 포착] 버튼을 눌러 주세요.' },
    ],
    cctvOutro: [{ who: 'trainer', mood: 'thinking', text: '영상 잘 봤어요. 정리해 볼게요.' }],
    cctvVisit: [
      { who: 'trainer', mood: 'warm', text: '{name:은/는} 나쁜 개가 아니에요. 어떻게 해야 하는지 몰랐을 뿐이에요.' },
      { who: 'trainer', mood: 'serious', text: '그리고 이건 보호자님이 함께 바뀌어야 풀려요. 제가 직접 찾아갈게요.' },
    ],
    homeworkGive: [{ who: 'trainer', mood: 'normal', text: '오늘 정말 잘하셨어요. 그런데 한 번 했다고 바로 바뀌진 않아요.' }],
    homeworkStart: [{ who: 'trainer', mood: 'warm', text: '완벽하지 않아도 괜찮아요. 매일 조금씩, 꾸준히가 제일 중요해요. 그날 다시 올게요!' }],
    ending: [
      { who: 'trainer', mood: 'warm', text: '{name:은/는} 처음부터 나쁜 개가 아니었어요. 원하는 걸 알려 주는 사람이 필요했을 뿐이에요.' },
      { who: 'trainer', mood: 'warm', text: '이제 보호자님이 알려 주는 법을 아시잖아요. {name:과/와} 행복한 시간 보내세요!' },
    ],
  }

  const MESSAGES = {
    first: '숙제 첫날이에요! 완벽하지 않아도 돼요. 매일 조금씩이요. 🐾',
    mid: '벌써 절반 왔어요. {name:이/가} 달라지는 게 느껴지시죠? 지금이 제일 중요한 고비예요.',
    last: '내일 점검하러 갈게요. 그동안 정말 고생 많으셨어요!',
    zero: '오늘은 숙제를 못 했어요. {name:이/가} 심심한지 현관 앞을 자꾸 서성여요.',
  }

  HG.data = { FAQ, GUIDE, GUIDE_SHELF, HAZARD, RECALL, RECALL_CHOICES, RECHECK, HW_TWISTS, TRAINER, PHASES, BREEDS, AGES, QUESTIONS, CAMS, RESPONSE, BOND_BEAT, PROBLEMS, LINES, MESSAGES }
})()
