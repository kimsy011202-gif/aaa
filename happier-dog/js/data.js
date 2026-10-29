/* 게임 콘텐츠: 문제 유형, 상담 질문, 훈련 전략, 실전 시나리오, 숙제.
   문장 속 {name:이/가} 같은 토큰은 HG.fill()이 받침에 맞춰 채운다.
   fx = 상태값 변화, types = 행동 유형 점수, flags = 안전·분석용 표시. */
(function () {
  const HG = (window.HG = window.HG || {})

  const TRAINER = '한결 훈련사'

  const AGES = [
    { id: 'puppy', label: '1살 미만' },
    { id: 'young', label: '1~3살' },
    { id: 'adult', label: '4~7살' },
    { id: 'senior', label: '8살 이상' },
  ]

  const TYPES = {
    misunderstood: { label: '오해받은 순둥이형', desc: '특정 상황·환경에서만 문제가 드러나요.' },
    anxious: { label: '불안·방어형', desc: '두려움이나 위협을 느껴 먼저 방어해요.' },
    impulsive: { label: '충동·흥분형', desc: '흥분을 스스로 가라앉히기 어려워해요.' },
    energy: { label: '에너지·환경 관리형', desc: '활동·휴식·생활 패턴 점검이 필요해요.' },
    resource: { label: '자원 보호형', desc: '음식·물건·공간을 잃을까 봐 지키려 해요.' },
  }

  const STAT_INFO = {
    excite: { label: '흥분도', color: '#f4a04a', lowerIsBetter: true },
    anxiety: { label: '불안도', color: '#a58be0', lowerIsBetter: true },
    trust: { label: '보호자 신뢰도', color: '#5fb0e8', lowerIsBetter: false },
    sensitivity: { label: '자극 민감도', color: '#f08a9a', lowerIsBetter: true },
    progress: { label: '훈련 진척도', color: '#6cc489', lowerIsBetter: false },
  }

  /* ---------- 문제 행동 ---------- */
  const PROBLEMS = {
    reactive: {
      label: '산책 중 다른 개를 보면 짖고 달려들어요',
      short: '산책 중 짖음·돌진',
      scene: 'park', place: '산책로', stim: '다른 강아지', stimSoft: '멀리 보이는 다른 강아지',
      base: { excite: 55, anxiety: 45, trust: 50, sensitivity: 60 },
      types: {},
      keys: [/산책/, /다른\s*(개|강아지|애)/, /달려들/, /짖/, /리드줄|목줄/],
    },
    doorbell: {
      label: '초인종·현관 소리에 심하게 짖어요',
      short: '초인종 짖음',
      scene: 'entry', place: '현관', stim: '초인종 소리', stimSoft: '아주 작게 튼 초인종 소리',
      base: { excite: 60, anxiety: 40, trust: 50, sensitivity: 65 },
      types: {},
      keys: [/초인종|벨\s*소리|딩동/, /택배|배달/, /현관|문\s*소리|노크/, /손님.*짖/],
    },
    jumping: {
      label: '사람을 보면 너무 흥분해서 뛰어올라요',
      short: '과한 흥분·뛰어오르기',
      scene: 'living', place: '거실', stim: '반가운 사람', stimSoft: '차분하고 짧은 인사',
      base: { excite: 70, anxiety: 20, trust: 55, sensitivity: 45 },
      types: { impulsive: 2 },
      keys: [/뛰어\s*오르|뛰어올|점프|매달/, /흥분/, /반가/, /사람을\s*보면/],
    },
    resource: {
      label: '밥그릇·간식·장난감 근처에서 으르렁거려요',
      short: '자원 지키기',
      scene: 'kitchen', place: '부엌', stim: '다가오는 사람', stimSoft: '멀찍이 지나가는 사람',
      base: { excite: 35, anxiety: 50, trust: 45, sensitivity: 55 },
      types: { resource: 3 },
      keys: [/밥그릇|사료|그릇/, /간식|껌|뼈/, /장난감|인형/, /으르렁/, /지키/],
    },
  }

  PROBLEMS.alone = {
    label: '혼자 있으면 울고 짖거나 물건을 망가뜨려요',
    short: '분리불안',
    scene: 'living', place: '집', stim: '보호자의 외출', stimSoft: '현관 밖으로 10초 나갔다 오기',
    base: { excite: 45, anxiety: 65, trust: 55, sensitivity: 60 },
    types: { anxious: 2 },
    keys: [/혼자/, /분리/, /외출|출근|나가면/, /하울링|낑낑|울어|울고/, /물어\s*뜯|망가/],
  }

  /* ---------- 상담 질문 (라운드 1: 상황, 2: 생활, 3: 대처·건강) ---------- */
  const unsureOpt = (verify) => ({ id: 'unsure', t: '순식간이라 잘 모르겠어요', verify })

  const QUESTIONS = [
    // 산책 반응
    {
      id: 'r_body', round: 1, problems: ['reactive'],
      ask: '다른 강아지를 처음 발견했을 때 {name:이/가} 어떤 모습인지가 가장 중요한 단서예요. 가장 가까운 걸 골라 주세요.',
      why: '같은 짖음도 반가움인지 두려움인지에 따라 훈련이 완전히 달라져요.',
      options: [
        { id: 'approach', t: '꼬리를 높이 흔들며 다가가려고 줄을 끌어요', fx: { excite: 10 }, types: { impulsive: 3 }, fact: '다른 개를 보면 꼬리를 높이 흔들며 다가가려 함', dog: 'excited', ack: '반가워서 흥분하는 쪽에 가까워 보이네요. 다만 상대 개는 그걸 위협으로 받아들일 수 있어요.' },
        { id: 'fear', t: '몸을 낮추고 귀를 뒤로 젖힌 채 짖어요', fx: { anxiety: 12 }, types: { anxious: 3 }, fact: '몸을 낮추고 귀를 젖힌 채 짖음', dog: 'anxious', ack: '그건 "무서우니까 오지 마"에 가까운 신호예요. 혼낼 일이 아니라 지켜 줘야 할 일이에요.' },
        { id: 'distance', t: '멀리선 괜찮은데 가까워지면 갑자기 짖어요', fx: { sensitivity: 10 }, types: { misunderstood: 2, anxious: 1 }, fact: '일정 거리 안으로 가까워질 때부터 짖음', dog: 'alert', ack: '좋은 관찰이에요. {name:이/가} 버틸 수 있는 거리가 따로 있다는 뜻이에요.' },
        unsureOpt('다른 개를 처음 봤을 때 귀·꼬리·몸 높이를 관찰하기'),
      ],
      detect: [[/꼬리.*(흔들|치)|반가워|놀고\s*싶/, 'approach'], [/무서|겁|떨|숨|피하|꼬리.*내/, 'fear'], [/가까(이|워)|거리/, 'distance']],
    },
    {
      id: 'r_history', round: 1, problems: ['reactive'],
      ask: '혹시 예전에 다른 강아지에게 물리거나 크게 놀란 적이 있나요?',
      why: '나쁜 기억이 있으면 같은 자극에도 훨씬 크게 반응해요.',
      options: [
        { id: 'attacked', t: '네, 물리거나 공격받은 적이 있어요', fx: { anxiety: 8, sensitivity: 5 }, types: { anxious: 2 }, fact: '과거 다른 개에게 공격받은 경험이 있음', dog: 'anxious', ack: '그랬군요. 그 기억 때문에 먼저 짖어서 거리를 벌리려는 걸 수도 있어요.' },
        { id: 'none', t: '그런 적은 없어요', types: { misunderstood: 1 }, fact: '다른 개와의 나쁜 경험은 확인되지 않음' },
        { id: 'unknown', t: '입양 전 일이라 모르겠어요', verify: '입양 전 사회화 경험은 확인할 수 없음 — 지금의 반응을 기준으로 관찰하기' },
      ],
      detect: [[/물린\s*적|공격\s*(당|받)|싸운\s*적|물려서/, 'attacked']],
    },
    // 초인종
    {
      id: 'd_react', round: 1, problems: ['doorbell'],
      ask: '초인종이 울리고 손님이 들어오면 {name:이/가} 어떻게 하나요?',
      why: '반가움에 흥분하는지, 낯선 사람이 무서운지에 따라 접근이 달라요.',
      options: [
        { id: 'greet', t: '꼬리 치며 현관으로 달려가 반갑게 짖어요', fx: { excite: 10 }, types: { impulsive: 3 }, fact: '초인종이 울리면 꼬리 치며 현관으로 달려감', dog: 'excited' },
        { id: 'fear', t: '뒤로 물러나거나 숨으면서 짖어요', fx: { anxiety: 12 }, types: { anxious: 3 }, fact: '초인종 후 뒤로 물러나거나 숨으며 짖음', dog: 'anxious', ack: '"누가 오는 거야, 무서워"에 가까워요. 그럼 짖는 걸 멈추게 하는 것보다 안심시키는 게 먼저예요.' },
        { id: 'follow', t: '손님이 앉은 뒤에도 계속 따라다니며 짖어요', fx: { sensitivity: 8, anxiety: 4 }, types: { anxious: 1, impulsive: 1 }, fact: '손님이 머무는 동안 계속 따라다니며 짖음', dog: 'bark' },
        unsureOpt('초인종 직후 {name}의 첫 반응(달려감/물러남)을 관찰하기'),
      ],
      detect: [[/반가|달려\s*나가|달려가/, 'greet'], [/숨|무서|겁|물러/, 'fear'], [/따라\s*다니|계속\s*짖/, 'follow']],
    },
    {
      id: 'd_freq', round: 1, problems: ['doorbell'],
      ask: '초인종이나 택배 소리는 하루에 얼마나 자주 나나요?',
      why: '자극이 얼마나 자주 반복되는지 알아야 환경부터 조절할 수 있어요.',
      options: [
        { id: 'often', t: '택배·배달이 잦아서 하루에도 여러 번이에요', fx: { sensitivity: 6 }, types: { misunderstood: 1, energy: 1 }, fact: '하루 여러 번 초인종 자극에 노출됨', ack: '하루에도 여러 번 경계하느라 쉴 틈이 없었을 수 있겠네요.' },
        { id: 'sometimes', t: '하루 한두 번 정도예요', fact: '초인종 자극은 하루 한두 번 수준' },
        { id: 'rare', t: '손님이 거의 없어서 가끔이에요', fx: { anxiety: 4 }, types: { anxious: 1 }, fact: '방문 자극이 드물어 낯선 소리에 익숙하지 않음' },
      ],
      detect: [[/(택배|배달).*(자주|매일|많|여러)/, 'often'], [/손님.*(거의\s*없|드물)/, 'rare']],
    },
    // 과흥분
    {
      id: 'j_when', round: 1, problems: ['jumping'],
      ask: '뛰어오르는 행동은 주로 언제 가장 심한가요?',
      why: '흥분이 터지는 순간을 알아야 그 직전에 미리 대비할 수 있어요.',
      options: [
        { id: 'home', t: '외출했다가 집에 돌아왔을 때요', fx: { excite: 6 }, types: { impulsive: 2, energy: 1 }, fact: '보호자가 귀가할 때 가장 심하게 뛰어오름', dog: 'excited' },
        { id: 'guest', t: '손님이 왔을 때요', fx: { excite: 6, sensitivity: 4 }, types: { impulsive: 2, misunderstood: 1 }, fact: '손님 방문 시 가장 심하게 뛰어오름', dog: 'excited' },
        { id: 'play', t: '놀아 줄 때 흥분해서 멈추지 못해요', fx: { excite: 8 }, types: { impulsive: 2, energy: 2 }, fact: '놀이 중 흥분이 올라가면 멈추지 못함', dog: 'excited' },
      ],
      detect: [[/귀가|퇴근|돌아오|들어오면/, 'home'], [/손님|방문/, 'guest'], [/놀(아|이)/, 'play']],
    },
    {
      id: 'j_people', round: 1, problems: ['jumping'],
      ask: '{name:이/가} 뛰어오를 때 가족이나 손님은 보통 어떻게 반응하나요?',
      why: '사람의 반응이 그 행동을 계속하게 만드는 보상이 되기도 해요.',
      options: [
        { id: 'accept', t: '귀엽다고 안아 주거나 받아 줘요', fx: { excite: 8 }, types: { misunderstood: 2 }, flags: ['reinforced'], fact: '뛰어오르면 사람들이 안아 주며 반응함', ack: '그럼 {name} 입장에선 "뛰어오르면 안아 준다"를 배운 거예요. {name:이/가} 잘못 배운 게 아니라, 그렇게 배운 거죠.' },
        { id: 'push', t: '밀어내면서 "안 돼!"라고 해요', fx: { excite: 5, trust: -3 }, types: { impulsive: 1 }, fact: '밀어내며 말로 제지함', ack: '밀어내는 손길도 {name}에게는 관심이나 놀이처럼 느껴질 수 있어요.' },
        { id: 'mixed', t: '사람마다 반응이 달라요', fx: { excite: 5 }, types: { misunderstood: 1 }, flags: ['inconsistent'], fact: '사람마다 반응이 달라 규칙이 일관되지 않음' },
      ],
      detect: [[/안아\s*(줘|주)|받아\s*(줘|주)/, 'accept'], [/밀어/, 'push']],
    },
    // 자원 보호
    {
      id: 'g_what', round: 1, problems: ['resource'],
      ask: '{name:이/가} 특히 지키려는 건 무엇인가요?',
      why: '지키는 대상에 따라 관리 방법과 위험도가 달라요.',
      options: [
        { id: 'bowl', t: '밥그릇과 사료', types: { resource: 2 }, fact: '밥그릇 근처에서 방어 반응을 보임', obj: '밥그릇' },
        { id: 'chew', t: '간식이나 뼈 껌', types: { resource: 3 }, fact: '간식·뼈 껌을 먹을 때 방어 반응을 보임', obj: '뼈 껌' },
        { id: 'toy', t: '좋아하는 장난감', types: { resource: 2, impulsive: 1 }, fact: '좋아하는 장난감을 지키려 함', obj: '장난감' },
        { id: 'spot', t: '소파나 잠자리 같은 장소', types: { resource: 2, anxious: 1 }, fact: '소파·잠자리 같은 장소를 지키려 함', obj: '방석' },
      ],
      detect: [[/밥|사료|그릇/, 'bowl'], [/껌|간식|뼈/, 'chew'], [/장난감|인형|공/, 'toy'], [/소파|침대|잠자리|방석/, 'spot']],
    },
    {
      id: 'g_signal', round: 1, problems: ['resource'],
      ask: '사람이 다가가면 {name:이/가} 어디까지 반응하나요? 정확히 아는 게 안전에 가장 중요해요.',
      why: '경고 단계가 어디까지 올라가는지에 따라 위험 수준이 정해져요.',
      options: [
        { id: 'stiff', t: '몸이 굳고 먹는 속도가 빨라져요', fx: { anxiety: 5 }, types: { resource: 1 }, fact: '다가가면 몸이 굳고 빨리 먹음 (초기 경고 신호)', dog: 'guard', ack: '그게 첫 번째 경고예요. 이 단계에서 알아채 주신 게 정말 중요해요.' },
        { id: 'growl', t: '낮게 으르렁거려요', fx: { anxiety: 8, sensitivity: 4 }, types: { resource: 2 }, flags: ['growl'], fact: '다가가면 낮게 으르렁거림', dog: 'guard', ack: '으르렁거림은 "더 오지 마"라는 경고예요. 경고를 해 준다는 건 오히려 다행인 일이에요.' },
        { id: 'bite', t: '물려고 하거나 실제로 문 적이 있어요', fx: { anxiety: 12, sensitivity: 6 }, types: { resource: 2, anxious: 1 }, flags: ['bite'], fact: '물려고 하거나 실제로 문 이력이 있음', dog: 'guard', ack: '말씀해 주셔서 고마워요. 물림 이력이 있으면 안전 관리가 최우선이에요. 오늘 훈련도 거리를 두는 방식으로만 진행할게요.' },
      ],
      detect: [[/물었|물려고|입질|물어|물렸/, 'bite'], [/으르렁/, 'growl'], [/굳|빨리\s*먹/, 'stiff']],
    },
    // 분리불안
    {
      id: 'a_time', round: 1, problems: ['alone'],
      ask: '하루에 {name:이/가} 혼자 있는 시간은 어느 정도인가요?',
      why: '혼자 있는 시간이 길수록 불안과 지루함이 함께 쌓여요.',
      options: [
        { id: 'short', t: '2시간 이하예요', fact: '하루 혼자 있는 시간이 2시간 이하' },
        { id: 'mid', t: '4~6시간 정도예요', fx: { anxiety: 5 }, types: { anxious: 1 }, fact: '하루 4~6시간 혼자 있음' },
        { id: 'long', t: '8시간 넘게 혼자 있어요', fx: { anxiety: 10, excite: 5 }, types: { anxious: 1, energy: 2 }, fact: '하루 8시간 넘게 혼자 있음', ack: '꽤 긴 시간이네요. 그 시간을 {name:이/가} 어떻게 보내는지가 관건이에요.' },
      ],
      detect: [[/(8|9|1\d|여덟|아홉|열)\s*시간|하루\s*종일|출근/, 'long'], [/(^|[^\d])(4|5|6|네|다섯|여섯)\s*시간/, 'mid'], [/(^|[^\d])(1|2|한|두)\s*시간/, 'short']],
    },
    {
      id: 'a_goodbye', round: 1, problems: ['alone'],
      ask: '외출할 때 {name}에게 어떻게 인사하고 나가세요?',
      why: '외출 인사 방식이 외출을 "큰 사건"으로 만들기도 해요.',
      options: [
        { id: 'big', t: '"미안해, 금방 올게~" 하며 한참 안아 주고 나가요', fx: { anxiety: 8 }, types: { anxious: 2 }, flags: ['bigGoodbye'], fact: '외출할 때 길고 감정적으로 인사함', ack: '사랑이 느껴져요. 그런데 그 긴 인사가 {name}에게는 "이제 큰일이 생긴다"는 예고처럼 들릴 수 있어요.' },
        { id: 'calm', t: '조용히 담담하게 나가요', fx: { anxiety: -3 }, fact: '외출할 때 담담하게 나감', ack: '좋아요. 담담한 외출은 아주 좋은 습관이에요.' },
        { id: 'sneak', t: '{name:이/가} 안 볼 때 몰래 나가요', fx: { anxiety: 6 }, types: { anxious: 1 }, fact: '강아지가 안 볼 때 몰래 외출함', ack: '몰래 나가면 보호자가 언제 사라질지 몰라서 오히려 더 감시하게 될 수 있어요.' },
      ],
      detect: [[/미안해|금방\s*올게|안아\s*주고\s*나/, 'big'], [/몰래/, 'sneak'], [/담담|조용히\s*나/, 'calm']],
    },
    // 공통: 생활
    {
      id: 'walk', round: 2, problems: 'all',
      ask: '산책은 보통 어느 정도 하고 있나요?',
      why: '활동량이 부족하면 쌓인 에너지가 흥분이나 예민함으로 나오기 쉬워요.',
      options: [
        { id: 'w2', t: '하루 2번 이상, 30분 넘게요', fx: { excite: -5 }, fact: '하루 2회 이상, 30분 넘게 산책함', ack: '충분히 잘하고 계세요. 그럼 활동량보다는 다른 쪽을 더 봐야겠네요.' },
        { id: 'w1', t: '하루 1번, 20~30분 정도요', fact: '하루 1회, 20~30분 산책함' },
        { id: 'wfew', t: '일주일에 몇 번, 짧게 해요', fx: { excite: 10 }, types: { energy: 2 }, fact: '산책이 주 몇 회, 짧은 편', ack: '바쁘시면 그럴 수 있어요. 다만 {name:이/가} 에너지를 풀 곳이 부족했을 수 있어요.' },
        { id: 'w0', t: '바빠서 거의 못 하고 있어요', fx: { excite: 15, sensitivity: 5 }, types: { energy: 3 }, fact: '산책을 거의 하지 못함', ack: '솔직하게 말씀해 주셔서 고마워요. 산책은 운동이자 세상을 알아가는 시간이라, 이 부분부터 같이 챙겨 봐요.' },
      ],
      detect: [[/하루\s*(에\s*)?(두|2)\s*번|매일\s*두\s*번|아침\s*저녁/, 'w2'], [/하루\s*(에\s*)?(한|1)\s*번/, 'w1'], [/일주일에|주\s*\d\s*(회|번)|가끔\s*산책/, 'wfew'], [/산책.*(못|안)\s*(해|하|시)|산책.*거의/, 'w0']],
    },
    {
      id: 'rest', round: 2, problems: 'all',
      ask: '집에서 {name:이/가} 편하게 쉬는 자기만의 자리가 있나요?',
      why: '충분히 쉬지 못하면 작은 자극에도 쉽게 예민해져요.',
      options: [
        { id: 'good', t: '켄넬이나 방석에서 잘 쉬어요', fx: { anxiety: -5 }, fact: '자기만의 휴식 공간에서 잘 쉼', dog: 'calm' },
        { id: 'follow', t: '보호자를 계속 따라다니고 잘 못 쉬어요', fx: { anxiety: 8 }, types: { anxious: 1, energy: 1 }, flags: ['restless'], fact: '보호자를 따라다니며 깊이 쉬지 못함', ack: '집 안에서도 계속 긴장을 놓지 못하고 있을 수 있어요. 쉬는 연습도 훈련이에요.' },
        { id: 'noplace', t: '정해진 자리는 없어요', fx: { anxiety: 3 }, types: { energy: 1 }, fact: '정해진 휴식 공간이 없음' },
      ],
      detect: [[/켄넬|방석에서\s*(잘|자)/, 'good'], [/따라\s*다니|졸졸/, 'follow']],
    },
    // 공통: 대처·건강
    {
      id: 'response', round: 3, problems: 'all',
      ask: '{short} 행동이 나올 때 보호자님은 보통 어떻게 대처하세요? 정답을 찾는 게 아니니 평소 모습 그대로 골라 주세요.',
      why: '보호자의 반응은 다음 행동을 키우기도, 줄이기도 해요.',
      options: [
        { id: 'scold', t: '큰 소리로 혼내요', fx: { anxiety: 10, trust: -10, sensitivity: 5 }, types: { anxious: 1 }, flags: ['punish'], fact: '문제 행동이 나오면 큰 소리로 혼냄', ack: '많이 답답하셨을 거예요. 다만 혼나는 순간 {name}에게는 "그 상황 = 무서운 일"로 기억될 수 있어요.' },
        { id: 'yank', t: '줄을 세게 당기거나 안아 올려요', fx: { anxiety: 8, trust: -8, excite: 4 }, flags: ['punish'], fact: '줄을 세게 당기거나 안아 올려서 제지함', ack: '급하니까 그렇게 되죠. 그런데 목에 오는 압박도 {name}에겐 불쾌한 경험으로 남아요.' },
        { id: 'soothe', t: '"괜찮아~" 하며 달래거나 쓰다듬어요', fx: { excite: 5 }, types: { misunderstood: 1 }, flags: ['soothe'], fact: '흥분한 순간 달래거나 쓰다듬음', ack: '마음은 충분히 이해돼요. 다만 흥분이 최고조일 때의 쓰다듬음은 "지금 잘하고 있어"로 들릴 수도 있어요.' },
        { id: 'away', t: '일단 자리를 피하거나 거리를 둬요', fx: { trust: 5 }, flags: ['distanceHabit'], fact: '자극에서 거리를 두는 대처를 하고 있음', ack: '아주 좋은 대처예요. 그게 오늘 훈련의 출발점이 될 거예요.' },
        { id: 'mixed', t: '그때그때 달라요', fx: { excite: 4, trust: -4 }, flags: ['inconsistent'], fact: '대처 방식이 상황마다 달라 일관되지 않음', ack: '사람이니 당연해요. 다만 {name} 입장에선 규칙을 예측하기 어려웠을 거예요.' },
        { id: 'take', only: ['resource'], t: '빼앗아서 누가 주인인지 알려 주려 했어요', fx: { anxiety: 12, trust: -12 }, types: { resource: 2 }, flags: ['punish', 'takeaway'], fact: '자원을 빼앗아서 제지한 경험이 있음', ack: '많은 분들이 그렇게 배우셨어요. 하지만 빼앗기는 경험이 쌓이면 "사람이 오면 잃는다"를 확신하게 돼서 지키려는 마음이 더 커져요.' },
      ],
      detect: [[/빼앗|뺏/, 'take'], [/혼내|소리\s*(를\s*)?(질러|지르|쳐)|야단|때(려|리)/, 'scold'], [/당기|안아\s*올|들어\s*올/, 'yank'], [/달래|쓰다듬|괜찮아/, 'soothe'], [/피하|자리를\s*(떠|옮)|거리를\s*(둬|두)/, 'away']],
    },
    {
      id: 'health', round: 3, problems: 'all',
      ask: '마지막으로, 최근 갑자기 행동이 변했거나 만지면 싫어하는 곳이 있나요?',
      why: '통증이나 몸의 불편함이 행동 문제처럼 보이는 경우가 꽤 많아요.',
      options: [
        { id: 'ok', t: '특별히 없어요', fact: '최근 급격한 변화나 통증 신호는 보고되지 않음' },
        { id: 'sudden', t: '최근 들어 갑자기 심해졌어요', fx: { anxiety: 5 }, flags: ['vet'], fact: '최근 들어 갑자기 행동이 심해짐', ack: '갑작스러운 변화는 몸이 불편하다는 신호일 수 있어요. 훈련과 별개로 꼭 수의사 진료를 받아 보세요.' },
        { id: 'touch', t: '특정 부위를 만지면 싫어해요', fx: { anxiety: 5, sensitivity: 5 }, flags: ['vet'], fact: '특정 부위를 만지면 싫어함', ack: '통증이 있으면 누구라도 예민해져요. 행동 훈련 전에 수의사 진료로 원인을 먼저 확인해 보세요.' },
      ],
      detect: [[/갑자기|요즘\s*들어|최근에?\s*(더\s*)?심해/, 'sudden'], [/아파|아픈|절뚝|만지면\s*싫/, 'touch']],
    },
  ]

  const ROUND_TITLES = { 1: '상황 파악', 2: '생활 패턴', 3: '대처와 건강' }

  /* ---------- 훈련 전략 ---------- */
  const STRATEGIES = {
    A: {
      name: '거리 확보 및 환경 관리',
      desc: '자극과의 거리를 조절해 {name:이/가} 감당할 수 있는 환경을 먼저 만들어요.',
      purpose: '문제 행동이 터지는 상황 자체를 줄이고, 안전하게 관찰할 수 있는 조건 만들기',
      how: {
        reactive: ['반응이 시작되는 거리보다 멀리서 산책 경로 짜기', '다른 개가 보이면 U턴하거나 차 뒤로 가서 시야 가리기', '한적한 시간대·장소로 산책 옮기기'],
        doorbell: ['현관 앞에 안전문을 두어 현관과 거실 분리하기', '택배는 문 앞 두기·문자 알림으로 초인종 줄이기', '손님이 오면 쉬는 방에서 씹을거리 주기'],
        jumping: ['귀가 인사는 안전문 너머에서 하기', '손님 방문 때는 리드줄로 거리 유지하기', '흥분 시작 신호가 보이면 먼저 공간 나누기'],
        alone: ['외출 신호(열쇠·외투)를 평소에도 자주 보여 예고 효과 줄이기', '혼자 있는 시간이 길면 펫시터·데이케어로 시간 나누기', '현관에서 먼 조용한 곳에 안정 공간 두기'],
        resource: ['밥은 다른 방이나 안전문 안쪽에서 먹게 하기', '{name:이/가} 무언가 씹을 땐 아이·손님이 다가가지 않기', '지키는 물건은 사람이 없을 때만 주기'],
      },
      effect: '위험한 상황 자체가 줄어 흥분·불안이 쌓이지 않아요.',
      caution: '관리만 하고 학습이 없으면 행동이 그대로 남아요. 다른 전략과 함께 쓰세요.',
    },
    B: {
      name: '긍정 강화 및 단계적 둔감화',
      desc: '{name:이/가} 감당할 수 있는 자극 수준에서 좋은 행동을 보상하며 조금씩 익숙해지게 해요.',
      purpose: '자극을 "좋은 일이 생기는 신호"로 바꾸고, 대신할 행동 가르치기',
      how: {
        reactive: ['다른 개가 보이는 순간 → 바로 간식 (보이면 좋은 일이 생긴다)', '조용히 쳐다본 뒤 보호자를 보면 칭찬과 보상', '반응 없는 거리에서 아주 조금씩 가까워지기'],
        doorbell: ['아주 작은 초인종 소리 → 간식, 소리를 조금씩 키우기', '소리가 나면 매트로 가는 "자리" 신호 연습하기', '짖기 직전의 조용한 순간을 놓치지 않고 보상하기'],
        jumping: ['네 발이 바닥에 있을 때만 인사와 보상하기', '귀가 인사는 앉은 자세에서 차분하게 하기', '흥분이 오르기 전 낮은 강도에서 반복하기'],
        alone: ['10초 외출 → 담담하게 귀가, 성공하면 조금씩 늘리기', '열쇠 소리 → 노즈워크 간식으로 의미 바꾸기', '불안 신호가 나오기 전 시간까지만 연습하기'],
        resource: ['먹는 동안 지나가며 그릇에 더 맛있는 간식 넣어 주기', '덜 아끼는 물건부터 "놔" 교환 놀이 연습하기', '으르렁거리면 혼내지 말고 거리를 벌려 강도 낮추기'],
      },
      effect: '자극을 덜 무섭고 덜 흥분되는 것으로 느끼고, 대신할 행동을 배워요.',
      caution: '흥분·불안이 너무 높으면 간식도 들어가지 않아요. 꼭 감당할 수 있는 강도에서 시작하세요.',
    },
    C: {
      name: '생활 규칙 및 안정 공간 만들기',
      desc: '예측 가능한 하루와 언제든 쉴 수 있는 자리를 만들어 기본 긴장도를 낮춰요.',
      purpose: '일과·휴식 공간·가족의 반응을 일관되게 맞춰 안정감 높이기',
      how: {
        reactive: ['산책 출발 전 "앉아 → 리드줄 → 출발" 루틴 고정하기', '돌아오면 방석에서 씹을거리로 쉬는 시간 만들기', '가족 모두 같은 신호와 같은 대응 규칙 정하기'],
        doorbell: ['현관이 안 보이는 곳에 켄넬·방석 안전지대 만들기', '초인종 → 매트로 가는 규칙을 가족 모두 똑같이 쓰기', '하루 일과(밥·산책·놀이·휴식) 시간 고정하기'],
        jumping: ['귀가 후 첫 1분은 조용히, 차분해지면 인사하는 규칙', '가족·손님 모두 "네 발이 바닥일 때만 인사" 지키기', '흥분이 오르면 방석에서 쉬는 시간 갖기'],
        alone: ['외출·귀가 인사는 짧고 담담하게', '켄넬·방석을 혼자 쉬는 좋은 자리로 만들기', '집 안에서도 졸졸 따라다니지 않게 따로 쉬는 연습'],
        resource: ['밥은 늘 같은 장소·같은 시간에 방해 없이 먹기', '{name}만의 방석을 아무도 건드리지 않는 공간으로 정하기', '가족 모두 먹는 중엔 다가가지 않기로 약속하기'],
      },
      effect: '예측 가능한 하루가 불안과 흥분의 기본 수치를 낮춰 줘요.',
      caution: '효과가 천천히 나타나요. 최소 2~3주는 꾸준히 지켜보세요.',
    },
    D: {
      name: '산책 및 활동 계획 개선',
      desc: '산책·냄새 탐색·놀이·휴식의 균형을 맞춰 에너지와 스트레스를 건강하게 풀어요.',
      purpose: '활동 부족이나 과잉 흥분처럼 행동의 바탕이 되는 생활 요인 다듬기',
      how: {
        reactive: ['한적한 곳에서 냄새 맡기 중심의 느린 산책하기', '사람·개가 적은 시간대로 산책 시간 옮기기', '산책 후 충분히 자고 쉬는지 확인하기'],
        doorbell: ['하루 2번 냄새 맡기 산책으로 긴장 풀기', '노즈워크·씹기처럼 차분한 놀이 더하기', '하루 12시간 이상 푹 자는지 점검하기'],
        jumping: ['귀가 직후가 아니라 진정된 뒤에 산책·놀이하기', '흥분시키는 공놀이 대신 냄새 찾기 놀이하기', '하루 2번 이상 충분한 산책하기'],
        alone: ['출근 전 충분한 냄새 맡기 산책하기', '외출할 때 오래 먹는 노즈워크 장난감 주기', '혼자 있는 시간에 맞춰 하루 활동량 늘리기'],
        resource: ['노즈워크로 먹는 즐거움을 분산시키기', '씹을거리는 혼자 있는 안전한 곳에서 주기', '산책·놀이로 스트레스 해소 시간 늘리기'],
      },
      effect: '에너지와 스트레스를 건강하게 풀어 문제 행동의 바탕을 줄여요.',
      caution: '공놀이처럼 흥분을 올리는 활동만 늘리면 오히려 각성이 높아질 수 있어요.',
    },
  }

  /* ---------- 실전 훈련 ----------
     kind: good | ok | bad | safe
     tags: 이 대응과 잘 맞는 전략(A~D) — 선택한 전략과 맞으면 보너스
     flags: needsFocus(집중이 필요한 신호·간식), overexpose(과노출), distance(거리 확보), punish(처벌), takeaway(빼앗기), stop(오늘 훈련 종료)
     dog: 선택 직후 강아지 상태, other: 자극 위치 */
  const TRAINING = {
    reactive: {
      intro: '산책로로 나왔어요. 오늘은 실제로 다른 강아지를 만날 수 있는 길이에요.',
      rounds: [
        {
          title: '먼저 발견했을 때',
          narr: '산책로 입구. 40m쯤 앞 벤치 옆에 다른 강아지가 앉아 있어요. {name:은/는} 아직 눈치채지 못하고 냄새를 맡고 있어요.',
          ask: '보호자님이 먼저 발견했어요. 지금이 가장 쉬운 순간이에요. 어떻게 할까요?',
          dog: 'sniff', other: 'far',
          choices: [
            { id: 'a', t: '경로를 살짝 틀어 거리를 더 벌린 뒤 걷는다', kind: 'good', tags: ['A'], flags: ['distance'], fx: { excite: -4, anxiety: -4, sensitivity: -3, trust: 4, progress: 12 }, dog: 'calm', g: 'relieved', react: '좋아요. 문제가 생기기 전에 거리를 만드는 게 가장 쉽고 확실한 훈련이에요.' },
            { id: 'b', t: '{name:이/가} 그 강아지를 쳐다보는 순간 간식을 준다', kind: 'good', tags: ['B'], flags: ['needsFocus'], fx: { excite: -2, anxiety: -5, trust: 4, progress: 14 }, dog: 'curious', g: 'happy', react: '"저 친구가 보이면 맛있는 게 나온다"를 알려 주는 거죠. 이 정도 거리라서 가능한 연습이에요.' },
            { id: 'c', t: '그 자리에서 냄새를 더 맡게 하고, 차분해지면 걷는다', kind: 'good', tags: ['C', 'D'], fx: { excite: -6, anxiety: -3, trust: 3, progress: 10 }, dog: 'sniff', g: 'relieved', react: '냄새 맡기는 강아지가 스스로 긴장을 푸는 방법이에요. 산책 루틴으로 만들면 더 좋아요.' },
            { id: 'd', t: '빨리 지나가면 괜찮겠지, 그대로 직진한다', kind: 'bad', flags: ['overexpose'], fx: { excite: 12, anxiety: 6, sensitivity: 6, progress: -2 }, dog: 'alert', g: 'flustered', other: 'near', react: '준비 없이 거리를 좁히면 {name:이/가} 버틸 수 있는 한계를 넘기 쉬워요. 먼저 발견한 건 큰 기회였어요.' },
          ],
        },
        {
          title: '갑자기 나타난 강아지',
          crisis: true,
          narr: '골목 모퉁이를 도는 순간, 다른 강아지가 5m 앞에 불쑥 나타났어요! {name:이/가} 몸이 굳고 귀를 세운 채 낮게 웅얼거려요.',
          ask: '지금이 고비예요. 어떻게 대응하시겠어요?',
          dog: 'alert', other: 'near', fx: 'bark',
          choices: [
            { id: 'a', t: '밝은 목소리로 이름을 부르며 반대 방향으로 U턴한다', kind: 'good', tags: ['A', 'B'], flags: ['distance'], fx: { excite: -10, anxiety: -8, sensitivity: -2, trust: 6, progress: 16 }, dog: 'calm', g: 'relieved', other: 'far', react: '잘하셨어요. 혼내지 않고 거리를 벌렸죠. {name:은/는} "보호자랑 있으면 피할 수 있구나"를 배워요.' },
            { id: 'b', t: '그 자리에 앉혀 "기다려"를 시킨다', kind: 'ok', tags: ['B'], flags: ['needsFocus', 'overexpose'], fx: { excite: 6, anxiety: 6, sensitivity: 4, progress: 3 }, dog: 'alert', g: 'thinking', react: '"기다려"는 좋은 신호예요. 하지만 5m는 너무 가까워요. 피할 곳 없이 버티게 하면 긴장이 쌓여요.' },
            { id: 'c', t: '줄을 짧게 잡아채며 "안 돼!" 하고 혼낸다', kind: 'bad', flags: ['punish'], fx: { excite: 10, anxiety: 14, sensitivity: 8, trust: -8, progress: -4 }, dog: 'bark', g: 'flustered', react: '그 순간엔 멈춘 것처럼 보여도, "다른 개 = 목이 아프고 혼나는 일"로 연결돼요. 다음엔 더 빨리 짖을 수 있어요.' },
            { id: 'd', t: '안전이 먼저. 차 뒤로 피해 시야를 가리고 오늘은 여기서 마무리한다', kind: 'safe', tags: ['A'], flags: ['distance', 'stop'], fx: { excite: -8, anxiety: -6, trust: 5, progress: 6 }, dog: 'calm', g: 'relieved', other: 'hide', react: '좋은 판단이에요. 훈련보다 안전이 먼저예요. 무리하지 않고 끝내는 것도 실력이에요.' },
          ],
        },
      ],
      finale: {
        calm: {
          title: '마무리 연습',
          narr: '{name:이/가} 숨을 고르고 보호자를 올려다봐요. 20m 밖 잔디밭에 아까 그 강아지가 보여요.',
          ask: '마지막으로 짧게 연습해 볼까요?',
          dog: 'curious', other: 'far',
          choices: [
            { id: 'a', t: '20m 거리에서 쳐다보고 보호자를 보면 보상, 3번 성공하면 끝낸다', kind: 'good', tags: ['B', 'A'], flags: ['needsFocus'], fx: { excite: -6, anxiety: -6, sensitivity: -4, trust: 6, progress: 16 }, dog: 'happy', g: 'happy', react: '완벽해요. 성공한 순간에 끝내야 그 기억이 오래 남아요.' },
            { id: 'b', t: '잘했으니 바로 옆까지 다가가 인사시켜 본다', kind: 'bad', flags: ['overexpose'], fx: { excite: 14, anxiety: 10, sensitivity: 8, progress: -6 }, dog: 'bark', g: 'flustered', other: 'near', react: '오늘 처음 성공했는데 바로 난이도를 확 올리면 실패로 끝나기 쉬워요. 한 걸음씩 가야 해요.' },
            { id: 'c', t: '같은 거리에서 쉬지 않고 열 번 넘게 반복한다', kind: 'ok', fx: { excite: 4, anxiety: 4, progress: 5 }, dog: 'alert', g: 'thinking', react: '좋은 연습도 너무 길면 지쳐요. 짧게 여러 번이 훨씬 효과적이에요.' },
          ],
        },
        hot: {
          title: '흥분이 가라앉지 않을 때',
          narr: '{name:이/가} 아직 숨이 거칠고 주변을 두리번거려요. 몸 곳곳에 힘이 들어가 있어요.',
          ask: '흥분과 긴장이 꽤 높아요. 어떻게 할까요?',
          dog: 'alert', other: 'far',
          choices: [
            { id: 'a', t: '조용한 풀밭에서 냄새 맡기로 진정시키고 오늘은 종료한다', kind: 'safe', tags: ['C', 'D'], flags: ['stop', 'distance'], fx: { excite: -12, anxiety: -10, trust: 5, progress: 6 }, dog: 'sniff', g: 'relieved', other: 'hide', react: '맞아요. 흥분한 상태에선 아무것도 배울 수 없어요. 차분하게 끝내는 게 오늘의 성공이에요.' },
            { id: 'b', t: '물을 마시게 하고, 거리를 두 배로 늘려 딱 한 번만 시도한다', kind: 'ok', tags: ['A'], flags: ['distance', 'needsFocus'], fx: { excite: -4, anxiety: -4, sensitivity: -2, progress: 8 }, dog: 'calm', g: 'thinking', react: '거리를 늘린 건 좋아요. 그래도 오늘은 한 번이면 충분해요.' },
            { id: 'c', t: '여기서 멈추면 버릇 된다며 다시 그 강아지 쪽으로 간다', kind: 'bad', flags: ['overexpose'], fx: { excite: 12, anxiety: 12, sensitivity: 8, trust: -6, progress: -6 }, dog: 'bark', g: 'flustered', other: 'near', react: '지친 상태에서 다시 노출하면 실패 경험만 쌓여요. 버릇이 드는 게 아니라 두려움이 커질 수 있어요.' },
          ],
        },
      },
    },

    doorbell: {
      intro: '현관 앞이에요. 오늘은 미리 녹음한 초인종 소리로 연습하다가, 실제 상황에도 대응해 볼 거예요.',
      rounds: [
        {
          title: '연습 시작',
          narr: '{name:은/는} 거실 매트 근처에서 쉬고 있어요. 휴대폰에는 초인종 소리를 녹음해 두었어요.',
          ask: '연습을 어떻게 시작할까요?',
          dog: 'calm',
          choices: [
            { id: 'a', t: '현관 앞 안전문을 닫고, 거실에서 연습을 시작한다', kind: 'good', tags: ['A'], flags: ['distance', 'gate'], fx: { excite: -5, anxiety: -3, sensitivity: -3, trust: 3, progress: 12 }, dog: 'calm', g: 'relieved', react: '좋아요. 현관까지 달려가 짖는 연습을 하지 않게 막는 것부터가 훈련이에요.' },
            { id: 'b', t: '아주 작은 소리로 틀고, 귀를 쫑긋하면 바로 간식을 준다', kind: 'good', tags: ['B'], flags: ['needsFocus'], fx: { excite: -3, anxiety: -4, sensitivity: -4, trust: 4, progress: 14 }, dog: 'curious', g: 'happy', fxPop: '딩동…', react: '바로 그거예요. 짖기 전 단계에서 보상하니까 "소리 = 간식"이 쌓여요.' },
            { id: 'c', t: '매트에서 쉬는 연습을 먼저 몇 번 한 뒤 시작한다', kind: 'good', tags: ['C', 'D'], fx: { excite: -5, anxiety: -4, trust: 3, progress: 11 }, dog: 'calm', g: 'relieved', react: '쉴 자리가 익숙해야 소리가 나도 돌아갈 곳이 생겨요. 좋은 준비예요.' },
            { id: 'd', t: '실전처럼 진짜 초인종을 크게 여러 번 누른다', kind: 'bad', flags: ['overexpose'], fx: { excite: 14, anxiety: 6, sensitivity: 8, progress: -2 }, dog: 'bark', g: 'flustered', fxPop: '딩동딩동!', react: '처음부터 실제 강도로 들려주면 짖는 연습만 하게 돼요. 아주 작은 소리부터 시작해야 해요.' },
          ],
        },
        {
          title: '진짜 택배가 왔다',
          crisis: true,
          narr: '그때 진짜 택배 기사가 초인종을 "딩동딩동" 누르고 문을 두드려요! {name:이/가} 현관으로 돌진하며 짖기 시작해요.',
          ask: '실전이에요. 어떻게 대응하시겠어요?',
          dog: 'bark', fx: 'bell',
          choices: [
            { id: 'a', t: '연습한 "자리" 신호로 매트에 보내고, 가면 바로 간식을 준다', kind: 'good', tags: ['B', 'C'], flags: ['needsFocus'], fx: { excite: -8, anxiety: -4, trust: 5, progress: 16 }, dog: 'calm', g: 'happy', react: '훌륭해요. 짖지 말라고 하는 대신 "대신 이걸 해"를 알려 준 거예요.' },
            { id: 'b', t: '"조용히!"라고 크게 외친다', kind: 'bad', flags: ['punish'], fx: { excite: 10, anxiety: 6, sensitivity: 5, trust: -4, progress: -3 }, dog: 'bark', g: 'flustered', react: '보호자가 큰 소리를 내면 {name}에게는 같이 짖어 주는 것처럼 들릴 수 있어요. 흥분만 더 올라가요.' },
            { id: 'c', t: '{name:을/를} 안아 올린 채 문을 연다', kind: 'ok', fx: { excite: 4, anxiety: 8, trust: -3 }, dog: 'anxious', g: 'thinking', react: '안전해 보이지만, 안긴 채 낯선 사람과 마주하면 피할 곳이 없어 더 긴장할 수 있어요.' },
            { id: 'd', t: '안전문으로 {name:을/를} 분리하고, 택배는 문 앞에 두고 가 달라고 한다', kind: 'safe', tags: ['A'], flags: ['distance', 'gate'], fx: { excite: -6, anxiety: -6, trust: 4, progress: 7 }, dog: 'calm', g: 'relieved', react: '자극 자체를 줄이는 것도 훌륭한 대응이에요. 훈련은 {name:이/가} 차분할 때 하면 돼요.' },
          ],
        },
      ],
      finale: {
        calm: {
          title: '조용해진 다음',
          narr: '택배 기사가 떠났어요. {name:이/가} 현관 쪽을 한 번 보더니 보호자를 쳐다봐요.',
          ask: '이 순간을 어떻게 쓸까요?',
          dog: 'curious',
          choices: [
            { id: 'a', t: '조용한 지금, 매트에서 쉬면 간식을 하나씩 천천히 준다', kind: 'good', tags: ['B', 'C'], flags: ['needsFocus'], fx: { excite: -6, anxiety: -5, trust: 6, progress: 15 }, dog: 'happy', g: 'happy', react: '"조용히 있으면 좋은 일이 생긴다." 오늘 가장 중요한 걸 알려 주셨어요.' },
            { id: 'b', t: '내친김에 진짜 초인종으로 다섯 번 더 연습한다', kind: 'bad', flags: ['overexpose'], fx: { excite: 12, anxiety: 6, sensitivity: 8, progress: -4 }, dog: 'bark', g: 'flustered', fxPop: '딩동딩동!', react: '방금 진정했는데 다시 강한 자극을 주면 흥분이 다시 올라가요. 오늘은 여기까지가 좋아요.' },
            { id: 'c', t: '아무 일 없었다는 듯 아무 반응도 하지 않는다', kind: 'ok', fx: { excite: -2, progress: 3 }, dog: 'calm', g: 'thinking', react: '혼내지 않은 건 좋아요. 다만 조용해진 순간을 칭찬하면 훨씬 빨리 배워요.' },
          ],
        },
        hot: {
          title: '현관을 떠나지 못할 때',
          narr: '{name:이/가} 계속 현관 앞을 서성이며 작은 소리에도 귀를 세워요.',
          ask: '아직 경계가 풀리지 않았어요. 어떻게 할까요?',
          dog: 'alert',
          choices: [
            { id: 'a', t: '현관이 안 보이는 방으로 데려가 씹을거리를 주고 오늘 연습은 끝낸다', kind: 'safe', tags: ['C', 'A'], flags: ['stop', 'distance'], fx: { excite: -12, anxiety: -8, trust: 5, progress: 6 }, dog: 'calm', g: 'relieved', react: '좋은 판단이에요. 씹는 행동은 스스로 마음을 가라앉히는 데 도움이 돼요.' },
            { id: 'b', t: '소리를 아주 작게 줄여 딱 한 번만 다시 연습한다', kind: 'ok', tags: ['B'], flags: ['needsFocus'], fx: { excite: -3, anxiety: -2, progress: 7 }, dog: 'curious', g: 'thinking', fxPop: '딩동…', react: '강도를 낮춘 건 좋아요. 반응이 없으면 바로 끝내 주세요.' },
            { id: 'c', t: '진정할 때까지 현관 앞에서 "앉아"를 계속 시킨다', kind: 'bad', flags: ['overexpose'], fx: { excite: 6, anxiety: 10, sensitivity: 5, trust: -4, progress: -4 }, dog: 'anxious', g: 'flustered', react: '긴장한 장소에 붙잡아 두면 그 장소가 더 불편해져요. 먼저 그 자리를 떠나 주세요.' },
          ],
        },
      },
    },

    jumping: {
      intro: '거실이에요. 곧 가족이 돌아올 시간이라, 귀가 인사를 실전처럼 연습해 볼 거예요.',
      rounds: [
        {
          title: '귀가 전 준비',
          narr: '곧 가족이 퇴근해서 돌아올 시간이에요. {name:은/는} 벌써 현관 소리에 귀를 기울이고 있어요.',
          ask: '문이 열리기 전에 무엇을 준비할까요?',
          dog: 'curious',
          choices: [
            { id: 'a', t: '거실 입구에 안전문을 두고, 인사는 안전문 너머에서 하기로 한다', kind: 'good', tags: ['A'], flags: ['distance', 'gate'], fx: { excite: -5, sensitivity: -2, trust: 3, progress: 12 }, dog: 'calm', g: 'relieved', react: '뛰어오를 기회 자체를 줄이는 거죠. 성공 경험을 만들기 쉬운 환경이에요.' },
            { id: 'b', t: '간식 주머니를 차고, "네 발이 바닥이면 보상" 규칙을 가족과 맞춘다', kind: 'good', tags: ['B', 'C'], fx: { excite: -4, trust: 4, progress: 14 }, dog: 'curious', g: 'happy', react: '가족 모두 같은 규칙을 쓰는 게 핵심이에요. 한 명이라도 안아 주면 처음부터 다시예요.' },
            { id: 'c', t: '문이 열리기 전에 노즈워크 매트로 10분 동안 냄새 놀이를 한다', kind: 'good', tags: ['D'], fx: { excite: -8, anxiety: -2, trust: 3, progress: 10 }, dog: 'sniff', g: 'relieved', react: '냄새 놀이는 머리를 쓰면서 흥분을 가라앉혀 줘요. 좋은 준비예요.' },
            { id: 'd', t: '"누가 왔나~?" 하며 들뜬 분위기를 띄운다', kind: 'bad', fx: { excite: 14, progress: -2 }, dog: 'excited', g: 'flustered', react: '기다림을 들뜬 놀이로 만들면 문이 열리는 순간 흥분이 터져요.' },
          ],
        },
        {
          title: '문이 열리는 순간',
          crisis: true,
          narr: '현관문이 열리자 {name:이/가} 달려가 앞발을 들고 가족에게 뛰어오르려 해요!',
          ask: '지금 어떻게 반응해야 할까요?',
          dog: 'excited', fx: 'door',
          choices: [
            { id: 'a', t: '등을 돌리고 조용히 서 있다가, 네 발이 바닥에 닿는 순간 칭찬하고 보상한다', kind: 'good', tags: ['B', 'C'], flags: ['needsFocus'], fx: { excite: -10, trust: 5, progress: 16 }, dog: 'happy', g: 'happy', react: '정확해요. 뛰어오르면 아무 일도 없고, 네 발이 바닥에 있으면 좋은 일이 생기는 거예요.' },
            { id: 'b', t: '무릎으로 가슴을 밀어낸다', kind: 'bad', flags: ['punish'], fx: { excite: 6, anxiety: 10, trust: -8, progress: -4 }, dog: 'anxious', g: 'flustered', react: '무릎으로 밀면 아플 수 있고, 어떤 개에겐 몸싸움 놀이처럼 느껴져 오히려 더 흥분해요.' },
            { id: 'c', t: '반가우니까 일단 안아 주며 인사한다', kind: 'bad', fx: { excite: 10, progress: -3 }, dog: 'excited', g: 'happy', react: '마음은 이해돼요. 하지만 뛰어오를 때 안아 주면, 그게 인사하는 방법이라고 배워요.' },
            { id: 'd', t: '바닥에 장난감을 툭 던져 다른 행동으로 관심을 돌린다', kind: 'ok', tags: ['D'], fx: { excite: -4, trust: 2, progress: 9 }, dog: 'curious', g: 'thinking', react: '괜찮은 방법이에요. 다만 장난감 놀이로 흥분이 다시 오르지 않게 차분한 걸로 골라 주세요.' },
          ],
        },
      ],
      finale: {
        calm: {
          title: '한 번 더 인사하기',
          narr: '인사가 끝나고 {name:이/가} 거실 매트 근처에서 꼬리를 흔들고 있어요.',
          ask: '마무리를 어떻게 할까요?',
          dog: 'happy',
          choices: [
            { id: 'a', t: '다른 가족이 한 번 더 들어와 같은 방법으로 차분한 인사를 딱 1번 연습한다', kind: 'good', tags: ['B', 'C'], flags: ['needsFocus'], fx: { excite: -5, trust: 5, progress: 15 }, dog: 'happy', g: 'happy', react: '성공을 한 번 더 확인하고 끝내는 것. 아주 좋은 마무리예요.' },
            { id: 'b', t: '잘했으니 신나게 터그 놀이로 보상한다', kind: 'ok', fx: { excite: 10, progress: 4 }, dog: 'excited', g: 'happy', react: '보상은 좋지만, 흥분을 올리는 보상은 방금 배운 차분함과 반대 방향이에요.' },
            { id: 'c', t: '아까 뛰어오른 걸 이제라도 혼낸다', kind: 'bad', flags: ['punish'], fx: { anxiety: 8, trust: -6, progress: -3 }, dog: 'anxious', g: 'flustered', react: '시간이 지난 뒤에 혼내면 {name:은/는} 왜 혼나는지 연결하지 못해요. 불안만 남아요.' },
          ],
        },
        hot: {
          title: '흥분이 멈추지 않을 때',
          narr: '{name:이/가} 거실을 빙글빙글 뛰어다니며 쿠션을 물고 흔들어요.',
          ask: '흥분이 계속 올라가요. 어떻게 할까요?',
          dog: 'excited',
          choices: [
            { id: 'a', t: '조용히 방석으로 안내하고 씹을거리를 주어 쉬게 한 뒤 오늘은 끝낸다', kind: 'safe', tags: ['C'], flags: ['stop'], fx: { excite: -12, anxiety: -4, trust: 4, progress: 8 }, dog: 'calm', g: 'relieved', react: '좋아요. 흥분을 스스로 가라앉히는 경험이 쌓이는 게 이 훈련의 진짜 목표예요.' },
            { id: 'b', t: '쫓아다니며 쿠션을 빼앗는다', kind: 'bad', flags: ['takeaway'], fx: { excite: 12, anxiety: 6, trust: -4, progress: -4 }, dog: 'excited', g: 'flustered', react: '쫓아가면 {name}에게는 신나는 술래잡기가 돼요. 흥분만 더 올라가요.' },
            { id: 'c', t: '"앉아"를 시키고 성공하면 간식을 준다', kind: 'ok', tags: ['B'], flags: ['needsFocus'], fx: { excite: -3, progress: 6 }, dog: 'curious', g: 'thinking', react: '시도는 좋아요. 다만 너무 흥분했을 땐 신호가 잘 안 들어가요.' },
          ],
        },
      },
    },

    resource: {
      intro: '부엌이에요. 오늘은 손님 아이가 놀러 와 있어서, 실제로 누군가 다가올 수 있는 상황이에요.',
      rounds: [
        {
          title: '먹기 시작할 때',
          narr: '{name:이/가} {obj} 앞에 자리를 잡았어요. 거실에서는 손님 아이가 놀고 있어요.',
          ask: '{obj} 앞에서 어떻게 시작할까요?',
          dog: 'calm',
          choices: [
            { id: 'a', t: '먹는 동안 안전문으로 공간을 나누고, 아이는 거실에서 놀게 한다', kind: 'good', tags: ['A'], flags: ['distance', 'gate'], fx: { anxiety: -6, sensitivity: -3, trust: 4, progress: 12 }, dog: 'calm', g: 'relieved', react: '좋아요. {name:이/가} 지킬 필요가 없는 환경을 만드는 게 가장 안전한 출발이에요.' },
            { id: 'b', t: '멀찍이 지나가면서 {obj} 옆에 더 맛있는 간식을 툭 던져 준다', kind: 'good', tags: ['B'], fx: { anxiety: -6, sensitivity: -2, trust: 4, progress: 14 }, dog: 'curious', g: 'happy', react: '"사람이 다가오면 뺏기는 게 아니라 더 생긴다." 이걸 알려 주는 게 핵심이에요.' },
            { id: 'c', t: '밥은 늘 같은 장소, 같은 시간에 조용히 먹도록 정한다', kind: 'good', tags: ['C'], fx: { anxiety: -5, trust: 3, progress: 10 }, dog: 'calm', g: 'relieved', react: '예측할 수 있으면 지킬 이유도 줄어요. 좋은 규칙이에요.' },
            { id: 'd', t: '먹는 중에 손을 넣어 "사람이 만져도 된다"는 걸 알려 준다', kind: 'bad', flags: ['punish', 'overexpose'], fx: { anxiety: 14, sensitivity: 8, trust: -10, progress: -4 }, dog: 'guard', g: 'flustered', react: '그릇에 손을 넣으면 "사람이 오면 뺏긴다"를 확인시켜 줄 뿐이에요. 지키려는 마음이 더 강해져요.' },
          ],
        },
        {
          title: '다가오는 아이',
          crisis: true,
          narr: '손님 아이가 장난감을 들고 {name}에게 다가가요. {name:이/가} 몸을 굳히고, 흰자가 보이도록 곁눈질하며 낮게 으르렁거려요.',
          ask: '으르렁거림은 "더 오지 마"라는 경고예요. 어떻게 할까요?',
          dog: 'guard', fx: 'growl',
          choices: [
            { id: 'a', t: '아이를 차분히 불러 다른 방으로 데려가 거리를 만든다', kind: 'safe', tags: ['A'], flags: ['distance'], fx: { excite: -4, anxiety: -10, sensitivity: -3, trust: 5, progress: 14 }, dog: 'calm', g: 'relieved', react: '최고의 선택이에요. 경고를 존중해 주면 {name:은/는} 굳이 더 강하게 표현할 필요가 없어져요.' },
            { id: 'b', t: '으르렁거렸으니 "안 돼!"라고 엄하게 혼낸다', kind: 'bad', flags: ['punish'], fx: { anxiety: 14, sensitivity: 6, trust: -8, progress: -5 }, dog: 'guard', g: 'flustered', react: '으르렁거림을 혼내면 경고 없이 바로 무는 개가 될 수 있어요. 경고는 고마운 신호예요.' },
            { id: 'c', t: '{obj:을/를} 빼앗아 버릇을 고친다', kind: 'bad', flags: ['punish', 'takeaway'], fx: { excite: 6, anxiety: 18, sensitivity: 8, trust: -12, progress: -8 }, dog: 'guard', g: 'flustered', react: '지금 가장 위험한 선택이에요. 빼앗기는 경험이 쌓이면 다음엔 경고 없이 물 수도 있어요.' },
            { id: 'd', t: '멀리서 더 맛있는 간식을 바닥에 흩뿌려 {name:이/가} 냄새를 따라 스스로 자리를 뜨게 한다', kind: 'good', tags: ['B', 'D'], flags: ['needsFocus'], fx: { anxiety: -6, trust: 4, progress: 12 }, dog: 'sniff', g: 'thinking', react: '좋아요. 억지로 빼앗지 않고 {name:이/가} 스스로 선택하게 한 거예요.' },
          ],
        },
      ],
      finale: {
        calm: {
          title: '다시 평온해진 부엌',
          narr: '{name:이/가} 몸의 힘을 풀고 다시 천천히 먹기 시작했어요.',
          ask: '마무리를 어떻게 할까요?',
          dog: 'calm',
          choices: [
            { id: 'a', t: '먹는 걸 방해하지 않고, 한 번 지나가며 간식을 더해 준 뒤 끝낸다', kind: 'good', tags: ['B', 'A', 'C'], fx: { anxiety: -6, sensitivity: -3, trust: 6, progress: 15 }, dog: 'happy', g: 'happy', react: '이렇게 "사람이 지나가면 좋은 일"이 조금씩 쌓이는 거예요.' },
            { id: 'b', t: '괜찮아졌는지 {obj:을/를} 슬쩍 들어서 확인한다', kind: 'bad', flags: ['takeaway'], fx: { anxiety: 14, sensitivity: 6, trust: -10, progress: -6 }, dog: 'guard', g: 'flustered', react: '시험하듯 가져가면 방금 쌓은 신뢰가 무너져요. 확인은 관찰로 충분해요.' },
            { id: 'c', t: '다 먹을 때까지 바로 옆에서 지켜본다', kind: 'ok', fx: { anxiety: 5, progress: 3 }, dog: 'alert', g: 'thinking', react: '지켜보는 것 자체가 압박이 될 수 있어요. 조금 떨어져 주세요.' },
          ],
        },
        hot: {
          title: '굳어 버린 {name}',
          narr: '{name:이/가} {obj} 위로 몸을 숙인 채 굳어 있고, 흰자가 보이도록 곁눈질해요.',
          ask: '긴장이 매우 높아요. 어떻게 할까요?',
          dog: 'guard',
          choices: [
            { id: 'a', t: '모두 그 자리에서 천천히 물러나고 오늘 연습은 끝낸다', kind: 'safe', tags: ['A'], flags: ['stop', 'distance'], fx: { excite: -4, anxiety: -12, trust: 5, progress: 6 }, dog: 'calm', g: 'relieved', react: '정확한 판단이에요. 위험할 땐 물러나는 게 훈련보다 먼저예요.' },
            { id: 'b', t: '더 좋은 간식을 멀리 던져 주고, 자리를 뜨면 조용히 공간을 정리한다', kind: 'ok', tags: ['B'], flags: ['needsFocus'], fx: { anxiety: -6, progress: 7 }, dog: 'sniff', g: 'thinking', react: '괜찮은 방법이에요. 다만 긴장이 높으면 간식도 안 들어올 수 있어요.' },
            { id: 'c', t: '물러서면 진다며 그 자리에서 버틴다', kind: 'bad', flags: ['overexpose'], fx: { anxiety: 14, sensitivity: 8, trust: -8, progress: -6 }, dog: 'guard', g: 'flustered', react: '이건 이기고 지는 문제가 아니에요. 버티면 {name:은/는} 더 강한 경고를 할 수밖에 없어요.' },
          ],
        },
      },
    },
  }

  TRAINING.alone = {
    intro: '거실이에요. 오늘은 보호자님이 실제로 외출하는 연습을 해 볼 거예요. 휴대폰 카메라로 {name}의 모습을 같이 지켜볼게요.',
    rounds: [
      {
        title: '외출 준비',
        narr: '보호자님이 외투를 집어 들자 {name:이/가} 벌떡 일어나 현관 쪽을 바라봐요.',
        ask: '외출 전에 무엇을 할까요?',
        dog: 'alert',
        choices: [
          { id: 'a', t: '외투를 입었다 벗기를 몇 번 반복해 외출 신호에 무덤덤해지게 한다', kind: 'good', tags: ['B'], fx: { anxiety: -6, sensitivity: -4, trust: 3, progress: 12 }, dog: 'curious', g: 'relieved', react: '좋아요. "외투 = 사라진다"라는 공식을 흐리게 만드는 거예요.' },
          { id: 'b', t: '나가기 전에 냄새 맡기 산책을 하고, 노즈워크 장난감을 채워 둔다', kind: 'good', tags: ['D'], fx: { excite: -6, anxiety: -3, trust: 3, progress: 11 }, dog: 'sniff', g: 'relieved', react: '몸과 머리를 먼저 쓰게 하면, 혼자 있는 시간을 쉬면서 보낼 수 있어요.' },
          { id: 'c', t: '방석에서 쉬면 조용히 칭찬하고, 인사 없이 담담하게 준비한다', kind: 'good', tags: ['C', 'A'], fx: { anxiety: -5, trust: 3, progress: 11 }, dog: 'calm', g: 'relieved', react: '담담함이 핵심이에요. 외출이 별일 아니라는 걸 보호자님 태도로 알려 주는 거예요.' },
          { id: 'd', t: '"미안해, 금방 올게~" 하며 한참 안아 주고 나간다', kind: 'bad', fx: { excite: 6, anxiety: 10, progress: -2 }, dog: 'anxious', g: 'worried', react: '길고 감정적인 인사는 "지금부터 큰일이 생긴다"는 신호가 돼요.' },
        ],
      },
      {
        title: '문이 닫힌 뒤',
        crisis: true,
        narr: '현관문이 닫히고 1분. {name:이/가} 문 앞을 서성이며 낑낑거리기 시작해요. 휴대폰 화면으로 지켜보는 중이에요.',
        ask: '문 밖에서 어떻게 할까요?',
        dog: 'anxious', fx: 'whine',
        choices: [
          { id: 'a', t: '낑낑거림이 잦아드는 순간을 기다렸다가, 조용해지면 들어가서 담담하게 인사한다', kind: 'good', tags: ['B', 'C'], fx: { anxiety: -8, trust: 5, progress: 16 }, dog: 'calm', g: 'relieved', react: '정확해요. 조용할 때 돌아오면 "조용히 있으면 보호자가 온다"를 배워요.' },
          { id: 'b', t: '울음소리에 놀라 바로 문을 열고 들어가 달래 준다', kind: 'bad', fx: { excite: 6, anxiety: 6, progress: -4 }, dog: 'excited', g: 'worried', react: '마음은 이해돼요. 하지만 "울면 보호자가 돌아온다"를 배우면 다음엔 더 크게 울어요.' },
          { id: 'c', t: '문 밖에서 "조용히 해!"라고 외친다', kind: 'bad', flags: ['punish'], fx: { anxiety: 12, sensitivity: 6, trust: -6, progress: -4 }, dog: 'anxious', g: 'flustered', react: '보이지 않는 곳에서 들리는 큰 소리는 불안을 더 키워요.' },
          { id: 'd', t: '외출 시간을 10초로 확 줄여서 성공 경험부터 만든다', kind: 'good', tags: ['B', 'A'], flags: ['distance'], fx: { anxiety: -6, trust: 3, progress: 12 }, dog: 'curious', g: 'relieved', react: '좋은 판단이에요. 감당할 수 있는 만큼만 연습하는 게 둔감화의 기본이에요.' },
        ],
      },
    ],
    finale: {
      calm: {
        title: '한 번 더 혼자',
        narr: '{name:이/가} 방석에 엎드려 가끔 문 쪽을 바라봐요.',
        ask: '마무리를 어떻게 할까요?',
        dog: 'lie',
        choices: [
          { id: 'a', t: '30초 외출을 한 번 더 성공시키고 오늘은 끝낸다', kind: 'good', tags: ['B'], fx: { anxiety: -6, trust: 5, progress: 15 }, dog: 'happy', g: 'happy', react: '성공으로 끝내는 게 제일 중요해요. 오늘 정말 잘하셨어요.' },
          { id: 'b', t: '잘했으니 바로 2시간 외출해 본다', kind: 'bad', flags: ['overexpose'], fx: { anxiety: 14, sensitivity: 8, progress: -6 }, dog: 'howl', g: 'worried', react: '30초에서 2시간은 너무 큰 점프예요. 실패 경험이 쌓이면 처음으로 돌아가요.' },
          { id: 'c', t: '돌아오자마자 "잘했어!" 하며 신나게 놀아 준다', kind: 'ok', fx: { excite: 10, progress: 4 }, dog: 'excited', g: 'happy', react: '칭찬은 좋지만, 귀가가 큰 이벤트가 되면 외출과 귀가의 차이가 커져요.' },
        ],
      },
      hot: {
        title: '불안이 가시지 않을 때',
        narr: '{name:이/가} 숨을 헐떡이며 문 앞을 떠나지 못해요. 바닥에 침이 떨어져 있어요.',
        ask: '불안이 매우 높아요. 어떻게 할까요?',
        dog: 'anxious',
        choices: [
          { id: 'a', t: '오늘 외출 연습은 멈추고, 옆에서 조용히 노즈워크로 진정시킨다', kind: 'safe', tags: ['C', 'D'], flags: ['stop'], fx: { excite: -6, anxiety: -12, trust: 5, progress: 6 }, dog: 'sniff', g: 'relieved', react: '맞아요. 패닉 상태에서는 배울 수 없어요. 차분하게 끝내는 게 오늘의 성공이에요.' },
          { id: 'b', t: '외출 시간을 5초로 줄여 딱 한 번만 다시 한다', kind: 'ok', tags: ['B'], fx: { anxiety: -4, progress: 7 }, dog: 'alert', g: 'thinking', react: '강도를 낮춘 건 좋아요. 그래도 반응이 나오면 바로 멈춰 주세요.' },
          { id: 'c', t: '익숙해져야 한다며 그대로 외출한다', kind: 'bad', flags: ['overexpose'], fx: { anxiety: 14, sensitivity: 8, trust: -6, progress: -6 }, dog: 'howl', g: 'flustered', react: '패닉 상태로 혼자 두면 두려움만 커져요. 익숙해지는 게 아니라 더 예민해져요.' },
        ],
      },
    },
  }

  // 사연 신청서·상담 기록에서 쓰는 짧은 질문 이름
  const QLABEL = { r_body: '다른 개를 처음 볼 때', r_history: '과거 경험', d_react: '초인종 후 반응', d_freq: '초인종 빈도', j_when: '가장 심해지는 때', j_people: '주변 사람의 반응', g_what: '지키는 대상', g_signal: '다가갈 때 반응', a_time: '혼자 있는 시간', a_goodbye: '외출할 때 인사', walk: '산책량', rest: '휴식 공간', response: '문제 행동 때 대처', health: '최근 건강 변화' }

  /* 위험 수준이 높아졌는데 훈련 종료 선택지가 없으면 자동으로 덧붙이는 안전 선택지 */
  const SAFE_EXIT = {
    id: 'safe-exit', t: '잠시 멈추고 자극에서 멀어진다 — 오늘 훈련은 여기까지', kind: 'safe', flags: ['stop', 'distance'],
    fx: { excite: -10, anxiety: -8, trust: 4, progress: 4 }, dog: 'calm', g: 'relieved', other: 'hide',
    react: '위험 신호가 보일 땐 멈추는 게 정답이에요. 오늘 무리하지 않은 덕분에 다음 훈련이 쉬워져요.',
  }

  /* ---------- 숙제 / 신호 / 다음 목표 ---------- */
  const HOMEWORK = {
    strategy: {
      A: { t: '반응 시작 거리 기록하기', d: '{name:이/가} {stim}에 처음 반응한 거리(또는 소리 크기)를 매일 메모하세요. 그보다 먼 곳·약한 강도가 훈련 출발점이에요.' },
      A_alone: { t: '반응 시작 시간 기록하기', d: '보호자가 나간 뒤 {name:이/가} 몇 분 만에 낑낑거리거나 서성이는지 매일 메모하세요. 그보다 짧은 외출이 연습 출발점이에요.' },
      B: { t: '하루 5번, 1분 보상 연습', d: '{stimSoft} → 바로 간식. {name:이/가} 짖거나 몸이 굳으면 강도를 더 낮추세요.' },
      C: { t: '안정 공간 만들기', d: '방석·켄넬에서 스스로 쉬면 조용히 간식을 하나 놓아 주세요. 하루 3번 이상, 아무도 그 자리를 건드리지 않기.' },
      D: { t: '냄새 맡기 산책', d: '하루 2번, 그중 10분은 목적지 없이 냄새만 맡게 해 주세요. 공놀이보다 노즈워크를 늘려 주세요.' },
    },
    problem: {
      reactive: { t: 'U턴 신호 연습', d: '집 앞 조용한 길에서 이름 부르기 → 반대로 돌기 → 간식을 하루 10번. 실전에서 바로 쓸 수 있게 만들어요.' },
      doorbell: { t: '초인종 소리 작게 듣기', d: '녹음한 초인종을 아주 작게 틀고 → 간식, 하루 5번. 짖지 않으면 다음 날 조금만 키우세요.' },
      alone: { t: '10초 외출 연습', d: '현관 밖에 10초 나갔다가 담담하게 들어오기를 하루 5번. 낑낑거리지 않으면 다음 날 조금씩 늘리세요.' },
      jumping: { t: '조용한 귀가 인사', d: '귀가 후 첫 1분은 눈을 맞추지 말고, 네 발이 바닥에 있을 때만 차분하게 인사하세요. 가족 모두 같이요.' },
      resource: { t: '지나가며 더해 주기', d: '{name:이/가} 먹을 때 멀리서 지나가며 간식을 하나 던져 주고 떠나기. 하루 5번, 절대 빼앗지 않기.' },
    },
    weak: {
      punish: { t: '혼내기 대신 이름 부르기', d: '큰 소리·줄 당기기 대신 "이름 → 보호자를 보면 간식"을 하루 10번 연습하세요. 문제 상황에서 쓸 신호가 생겨요.' },
      walkLow: { t: '산책 시간 늘리기', d: '이번 주는 하루 2번, 각 20~30분 이상을 목표로 해 보세요. 짧아도 매일 하는 게 중요해요.' },
      restless: { t: '쉬는 연습', d: '보호자가 TV를 볼 때 {name:이/가} 방석에서 쉬면 조용히 칭찬하세요. "아무 일 없는 시간"에 익숙해지는 연습이에요.' },
      inconsistent: { t: '가족 규칙표 만들기', d: '같은 상황에서 쓸 말과 행동을 가족끼리 정해 냉장고에 붙여 두세요. 사람마다 다르면 {name:이/가} 헷갈려요.' },
      overexpose: { t: '난이도 낮추기', d: '이번 주는 성공률 80% 이상인 쉬운 거리·강도에서만 연습하세요. 실패가 반복되면 한 단계 뒤로 가세요.' },
      soothe: { t: '차분할 때 칭찬하기', d: '흥분한 순간이 아니라, 진정한 직후에 쓰다듬고 칭찬해 주세요. 타이밍이 메시지가 돼요.' },
    },
    generic: { t: '하루 관찰 일기', d: '언제, 어디서, 무엇 때문에 반응했는지 한 줄씩 적어 주세요. 다음 상담에서 큰 단서가 돼요.' },
  }

  const SIGNALS = {
    common: ['입술 핥기', '하품', '몸이 굳음', '흰자가 보이는 곁눈질', '꼬리를 내리거나 말아 넣음'],
    reactive: ['한 곳을 뚫어지게 응시', '앞으로 쏠린 자세', '등 털이 섬'],
    doorbell: ['현관 쪽 귀 쫑긋', '낮은 웅얼거림', '서성이기'],
    alone: ['문 앞 서성이기', '헐떡임·침 흘림', '하울링·낑낑거림'],
    jumping: ['빙글빙글 돌기', '물건 물고 흔들기', '헐떡임이 빨라짐'],
    resource: ['먹는 속도가 빨라짐', '그릇 위로 몸을 숙임', '낮은 으르렁거림'],
  }

  const NEXT_GOAL = {
    reactive: { great: '반응 없이 지나칠 수 있는 거리를 2~3m 줄이기', part: '오늘 성공한 거리에서 반응 없이 지나가기 5번 연속 성공', retry: '다른 개가 보이면 바로 거리를 벌리는 습관부터 만들기' },
    doorbell: { great: '실제 초인종에도 매트로 가는 행동 3번 중 2번 성공', part: '녹음 소리를 중간 크기까지 올려도 조용히 있기', retry: '안전문으로 현관을 분리하고 아주 작은 소리부터 다시 시작' },
    alone: { great: '혼자 5분 동안 방석에서 쉬기', part: '혼자 1분 동안 낑낑거리지 않기', retry: '외출 신호(열쇠·외투)에 무덤덤해지기부터 다시 시작' },
    jumping: { great: '손님 방문 때도 네 발로 인사하기', part: '가족 귀가 때 네 발로 인사하기 5번 연속 성공', retry: '귀가 후 1분 무관심 규칙을 가족 모두 지키기' },
    resource: { great: '사람이 지나가도 몸이 굳지 않고 계속 먹기', part: '지나가며 간식 더해 주기에 편안하게 반응하기', retry: '먹는 공간을 완전히 분리하고 전문가 상담 받기' },
  }

  HG.data = { QLABEL, TRAINER, AGES, TYPES, STAT_INFO, PROBLEMS, QUESTIONS, ROUND_TITLES, STRATEGIES, TRAINING, SAFE_EXIT, HOMEWORK, SIGNALS, NEXT_GOAL }
})()
