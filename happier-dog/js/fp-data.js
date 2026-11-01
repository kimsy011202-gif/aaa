/* 1인칭 모드 데이터: 설문, 문제 행동 4종의 관찰 영상·현장 솔루션·숙제·최종 점검 대본.
   문장 안의 {name}, {name:이/가} 같은 자리는 HG.fill이 강아지 이름과 조사로 바꾼다.
   대사 한 줄 = { who: 'trainer'|'me'|'sys'|'dog', mood?, text } */
(function () {
  const HG = (window.HG = window.HG || {})
  HG.fp = HG.fp || {}

  const TRAINER = { name: '한결 훈련사', short: '한결' }

  const PHASES = [
    { id: 'survey', n: 1, label: '사연 접수', icon: '📝' },
    { id: 'cctv', n: 2, label: '관찰 카메라', icon: '📹' },
    { id: 'visit', n: 3, label: '방문 솔루션', icon: '🚪' },
    { id: 'homework', n: 4, label: '훈련 숙제', icon: '📅' },
    { id: 'final', n: 5, label: '최종 점검', icon: '🏅' },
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

  // 대처 방식별 관찰 카메라 해설 (문제마다 자막만 다르다)
  const RESPONSE = {
    scold: { cause: '혼내는 대처가 오히려 불안과 흥분을 키웠어요', tone: 'bad', guardian: 'flustered', dog: 'anxious', say: '큰 소리로 혼나면 {name:은/는} 이유를 모른 채 그 상황을 더 무서운 일로 기억해요. 좋지 않아요.' },
    soothe: { cause: '흥분한 순간의 달래기가 칭찬처럼 전달됐어요', tone: 'warn', guardian: 'worried', dog: 'excited', say: '달래 주는 마음은 알아요. 그런데 흥분한 순간의 쓰다듬기는 "지금 그대로 해도 돼"라는 칭찬으로 들려요.' },
    ignore: { cause: null, tone: 'ok', guardian: 'neutral', dog: 'alert', say: '흥분한 순간에 반응하지 않는 건 좋은 출발이에요. 다만 그다음에 무엇을 해야 하는지 알려 주는 단계가 빠져 있어요.' },
    mixed: { cause: '매번 다른 대처 때문에 {name:이/가} 혼란스러워해요', tone: 'warn', guardian: 'flustered', dog: 'alert', say: '어떤 날은 혼나고 어떤 날은 안기면, {name:은/는} 무엇을 기대해야 할지 몰라요. 일관성이 가장 중요해요.' },
  }

  // 유대감 부족 장면: 산책이 부족하거나 혼내는 집에서 나온다
  const BOND_BEAT = {
    cam: 'living', t: '21:10', tone: 'warn',
    cap: '{name:이/가} 장난감을 물고 왔지만, 보호자는 휴대폰만 보고 있어요.',
    say: '문제 행동만 보시면 안 돼요. 오늘 {name:이/가} 보호자님과 즐겁게 보낸 시간이 몇 분이나 될까요?',
    dog: { mood: 'curious', x: 40 }, guardian: { mood: 'neutral', x: 70 }, prop: 'toy',
    signal: '교감 요청 무시',
  }

  /* ---------- 문제 행동 4종 ---------- */
  const PROBLEMS = {
    visitor: {
      label: '외부인 방문 시 심한 짖음·공격성',
      short: '방문객 짖음', icon: '🚪', base: 40,
      desc: '초인종이 울리거나 손님이 오면 크게 짖고 달려들어요.',
      cctv: [
        { cam: 'living', t: '14:02', tone: 'ok', cap: '{name:이/가} 거실 러그 위에서 낮잠을 자고 있어요.', say: '평소엔 이렇게 얌전하죠. 문제는 지금부터예요.', dog: { mood: 'lie', x: 46 } },
        { cam: 'entry', t: '14:05', tone: 'bad', cap: '딩동—. 택배 기사님이 초인종을 눌렀어요.', say: '초인종 한 번에 저렇게 튀어 나가요. 집을 지키는 일을 {name:이/가} 혼자 떠안고 있는 거예요.', dog: { mood: 'bark', x: 62 }, door: true, sound: 'bell', pop: '왕왕왕!', signal: '초인종에 즉시 돌진', secondary: true },
        { response: true, cam: 'entry', t: '14:06', caps: { scold: '보호자가 "조용히 해!" 하고 소리치지만 짖음은 더 커져요.', soothe: '보호자가 {name:을/를} 안아 올려 "괜찮아, 괜찮아" 하고 쓰다듬어요.', ignore: '보호자가 짖는 {name:을/를} 못 본 척하고 택배만 받아요.', mixed: '보호자가 처음엔 달래다가 결국 소리를 질러요.' } },
        { cam: 'entry', t: '19:30', tone: 'bad', cap: '저녁에 친구가 놀러 왔어요. {name:이/가} 손님 바짓단을 물려고 해요.', say: '이건 위험해요. 짖음이 입질로 넘어가고 있어요. 손님 맞이를 {name}에게 맡겨 버린 결과예요.', dog: { mood: 'bark', x: 58 }, guardian: { mood: 'flustered', x: 76 }, pop: '으르릉!', sound: 'growl', signal: '손님에게 입질 시도' },
        { cam: 'living', t: '19:45', tone: 'warn', cap: '손님이 앉은 뒤에도 {name:은/는} 소파 옆에서 손님을 노려봐요.', say: '꼬리가 뻣뻣하게 굳어 있죠? 쉬고 있는 게 아니라 아직 경계 중이에요.', dog: { mood: 'alert', x: 34 }, signal: '굳은 꼬리와 응시' },
      ],
      causes: ['초인종 = 침입자라는 공식이 굳어졌어요', '손님 맞이를 보호자가 아닌 {name:이/가} 맡고 있어요', '짖을 때 보호자의 반응이 흥분을 키웠어요'],
      door: {
        cap: '문이 열리자마자 {name:이/가} 훈련사에게 달려들며 짖어요!', dog: 'bark', pop: '왕왕왕!', sound: 'bark', lunge: true,
        technique: '보디블로킹',
        block: [
          { who: 'sys', text: '훈련사가 말없이 한 걸음 앞으로 나서며 {name}의 앞을 막아섭니다.' },
          { who: 'trainer', mood: 'serious', text: '쉿. 보호자님, 잠깐 그대로 계세요.' },
          { who: 'sys', text: '{name:이/가} 멈칫하더니 뒤로 물러나 앉았어요.', dog: 'curious' },
          { who: 'trainer', mood: 'normal', text: '보셨어요? 소리를 지르지도, 눈을 마주치지도 않았어요. 제 공간으로 못 들어오게 몸으로 막았을 뿐이에요.' },
          { who: 'trainer', mood: 'warm', text: '이걸 보디블로킹이라고 해요. "손님은 내가 맞을게, 너는 쉬어도 돼"라는 뜻이에요. 이제 보호자님 차례예요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry', dog: 'bark',
          ask: '연습 1 · 다시 초인종이 울렸어요. {name:이/가} 현관으로 달려와요. 어떻게 할까요?',
          options: [
            { id: 'a', text: '"조용히 해!" 하고 소리친다', fb: '보호자님 목소리가 커지면 {name}에겐 같이 짖는 걸로 들려요.' },
            { id: 'b', text: '{name:과/와} 문 사이에 서서 몸으로 공간을 막는다', ok: true, fb: '정확해요! 문 앞은 보호자님 자리예요.' },
            { id: 'c', text: '안아 올려서 달랜다', fb: '안아 주면 "짖으니까 안아 주네?"로 배워요.' },
          ],
        },
        {
          type: 'timing', scene: 'entry', dog: 'excited', hands: 'block',
          ask: '연습 2 · 보디블로킹! {name:이/가} 앞으로 튀어나오는 순간 한 발 앞으로 나서세요.',
          action: '막기!', speed: 1, success: '{name:이/가} 멈춰서 뒤로 물러났어요.',
        },
        {
          type: 'choice', scene: 'entry', dog: 'alert', hands: 'treat',
          ask: '연습 3 · 짖음이 멈추고 {name:이/가} 보호자님을 쳐다봐요. 이제 뭘 할까요?',
          options: [
            { id: 'a', text: '바로 문을 열어 손님을 들인다', fb: '아직 긴장이 남아 있어요. 문은 {name:이/가} 완전히 차분해진 다음이에요.' },
            { id: 'b', text: '조용해진 3초 안에 차분한 목소리로 간식을 준다', ok: true, fb: '좋아요! "조용히 하면 좋은 일이 생긴다"를 가르치는 순간이에요.' },
            { id: 'c', text: '"잘했어!!" 하고 크게 칭찬하며 쓰다듬는다', fb: '칭찬은 좋은데 너무 들뜬 목소리는 다시 흥분을 불러요. 차분하게!' },
          ],
        },
      ],
      homework: {
        tasks: ['초인종 녹음을 작게 틀고, 차분하면 간식 주기', '현관 앞 "기다려" 연습 5분', '하루 30분 산책으로 에너지 풀어 주기'],
        diary: {
          early: '초인종 소리에 아직 귀가 번쩍 서요. 그래도 짖는 시간이 조금 짧아졌어요.',
          mid: '초인종이 울리자 {name:이/가} 짖기 전에 보호자님을 먼저 쳐다봤어요!',
          late: '택배가 와도 {name:은/는} 방석에서 하품만 했어요.',
        },
        event: {
          text: '오늘 택배가 세 번이나 왔어요. 세 번째엔 {name:이/가} 다시 크게 짖기 시작했어요!',
          options: [
            { id: 'a', text: '몸으로 문 앞을 막고, 조용해지면 간식', ok: true, fb: '피곤한 날에도 같은 규칙! 그게 일관성이에요.' },
            { id: 'b', text: '지쳐서 "조용히 해!" 하고 소리쳤다', fb: '하루쯤 그럴 수 있어요. 다만 오늘 쌓은 걸 조금 잃었어요.' },
          ],
        },
      },
      final: {
        scene: 'entry',
        pass: '딩동—. 초인종이 울렸지만 {name:은/는} 귀만 쫑긋하고 제자리에 앉아 있어요.',
        partial: '{name:이/가} 처음보다는 덜 짖지만, 아직 문 앞으로 몇 걸음 튀어 나와요.',
      },
    },

    leash: {
      label: '산책 시 줄 당김·다른 개를 향한 흥분',
      short: '산책 줄 당김', icon: '🦮', base: 35,
      desc: '산책만 나가면 줄을 끌고, 다른 강아지를 보면 짖으며 달려들어요.',
      cctv: [
        { cam: 'entry', t: '07:30', tone: 'warn', cap: '리드줄을 꺼내자마자 {name:이/가} 현관에서 펄쩍펄쩍 뛰어요.', say: '산책 시작부터 흥분이 최고치예요. 이 상태로 나가면 이미 진 게임이에요.', dog: { mood: 'excited', x: 52 }, guardian: { mood: 'flustered', x: 74 }, signal: '출발 전 과흥분' },
        { cam: 'park', t: '07:35', tone: 'warn', cap: '{name:이/가} 앞장서서 줄을 팽팽하게 끌고 가요.', say: '보호자님이 끌려가고 있어요. 산책의 주도권이 {name}에게 넘어가 있어요.', dog: { mood: 'sniff', x: 40 }, guardian: { mood: 'worried', x: 70 }, leash: 'tight', signal: '팽팽한 리드줄', secondary: true },
        { cam: 'park', t: '07:41', tone: 'warn', cap: '저 멀리 다른 강아지가 보여요.', say: '벌써 몸이 굳었어요. 지금이 바로 거리를 벌려야 할 타이밍이에요.', dog: { mood: 'alert', x: 44 }, guardian: { mood: 'neutral', x: 70 }, other: 'far', signal: '다른 개를 응시하며 굳음' },
        { cam: 'park', t: '07:42', tone: 'bad', cap: '{name:이/가} 다른 강아지를 향해 짖으며 달려들어요.', say: '통제가 안 되는 상황이에요. 좋지 않아요. 저 상태에선 간식도, 이름도 안 들려요.', dog: { mood: 'bark', x: 50 }, guardian: { mood: 'flustered', x: 72 }, other: 'near', leash: 'tight', pop: '왕왕왕!', sound: 'bark' },
        { response: true, cam: 'park', t: '07:43', caps: { scold: '보호자가 줄을 홱 잡아당기며 "안 돼!" 하고 소리쳐요.', soothe: '보호자가 {name:을/를} 번쩍 안아 올려 달래요.', ignore: '보호자가 짖는 {name:을/를} 끌고 그냥 지나가요.', mixed: '보호자가 달랬다가, 줄을 당겼다가 허둥대요.' } },
      ],
      causes: ['산책 전부터 흥분이 너무 높아요', '줄이 팽팽해도 앞으로 갈 수 있다고 배웠어요', '다른 개와의 거리가 너무 가까워요'],
      door: {
        cap: '문이 열리자 {name:이/가} 틈으로 튀어 나가려고 해요!', dog: 'excited', pop: '후다닥!', sound: 'bark', lunge: true,
        technique: '출입 통제',
        block: [
          { who: 'sys', text: '훈련사가 열린 문틈을 몸으로 채우듯 들어서며 {name}의 앞길을 막습니다.' },
          { who: 'trainer', mood: 'serious', text: '나가는 거 아니야. 기다려.' },
          { who: 'sys', text: '{name:이/가} 머뭇거리다 엉덩이를 바닥에 붙였어요.', dog: 'curious' },
          { who: 'trainer', mood: 'normal', text: '문이 열리면 나가는 게 당연하다고 배운 거예요. 현관에서 흥분하면 산책 내내 흥분해요.' },
          { who: 'trainer', mood: 'warm', text: '차분해야 문이 열린다. 이게 산책 교육의 첫 단추예요. 같이 나가 볼까요?' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry', dog: 'excited', hands: 'leash',
          ask: '연습 1 · 산책 준비. {name:이/가} 리드줄을 보고 펄쩍펄쩍 뛰어요.',
          options: [
            { id: 'a', text: '빨리 줄을 매고 나간다', fb: '흥분한 채로 나가면 그 흥분이 그대로 산책이 돼요.' },
            { id: 'b', text: '"가자 가자!" 하며 같이 신나 한다', fb: '보호자님이 들뜨면 {name}의 흥분은 두 배가 돼요.' },
            { id: 'c', text: '흥분이 가라앉을 때까지 기다렸다가 줄을 맨다', ok: true, fb: '정확해요! 기다림이 곧 산책 교육이에요.' },
          ],
        },
        {
          type: 'timing', scene: 'park', dog: 'sniff', hands: 'leash',
          ask: '연습 2 · 나무 되기! 줄이 팽팽해지기 직전에 멈춰 서세요. 줄이 느슨해지면 다시 출발해요.',
          action: '멈춤!', speed: 1.15, success: '{name:이/가} 뒤를 돌아보고 보호자님 옆으로 왔어요.',
        },
        {
          type: 'choice', scene: 'park', dog: 'alert', hands: 'leash', other: 'far',
          ask: '연습 3 · 저 앞에서 다른 강아지가 다가와요.',
          options: [
            { id: 'a', text: '줄을 짧게 감아쥐고 그대로 지나간다', fb: '줄이 짧고 팽팽하면 "긴장해!"라는 신호가 돼요.' },
            { id: 'b', text: '방향을 틀어 거리를 벌리고, 나를 보면 간식', ok: true, fb: '좋아요! 거리가 곧 안전이에요. 반응하기 전에 피하는 게 기술이에요.' },
            { id: 'c', text: '가까이 가서 인사시킨다', fb: '아직은 너무 일러요. 짖는 아이에게 인사는 시험이 돼요.' },
          ],
        },
      ],
      homework: {
        tasks: ['출발 전 차분해질 때까지 현관에서 기다리기', '줄이 당겨지면 멈추는 "나무 되기" 10분', '다른 개가 보이면 거리 두고 눈 맞춤 보상'],
        diary: {
          early: '아직 줄이 자주 팽팽해져요. 그래도 멈추면 {name:이/가} 뒤를 돌아봐요.',
          mid: '산책 앞부분 10분은 줄이 느슨했어요! 다른 개를 보고도 한 번만 짖었어요.',
          late: '{name:이/가} 다른 강아지 옆을 냄새 맡으며 지나갔어요. 줄은 내내 U자였어요.',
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
        pass: '다른 강아지가 지나가도 {name:은/는} 보호자님 옆에서 느슨한 줄로 걸어요.',
        partial: '{name:이/가} 줄을 당기는 횟수는 줄었지만, 다른 개를 보면 아직 몸이 굳어요.',
      },
    },

    alone: {
      label: '분리불안 (외출 시 하울링·물건 파손)',
      short: '분리불안', icon: '🏠', base: 42,
      desc: '보호자가 나가면 울부짖고, 물건을 물어뜯어 망가뜨려요.',
      cctv: [
        { cam: 'living', t: '08:20', tone: 'warn', cap: '출근 준비를 시작하자 {name:이/가} 보호자를 졸졸 따라다녀요.', say: '벌써 시작됐어요. 외출 준비 소리만으로 긴장이 올라가는 거예요.', dog: { mood: 'alert', x: 36 }, guardian: { mood: 'neutral', x: 70 }, signal: '보호자를 졸졸 따라다님' },
        { cam: 'entry', t: '08:29', tone: 'warn', cap: '보호자가 "금방 올게, 미안해~" 하며 한참 안아 주고 나가요.', say: '보호자님에겐 사랑이지만, {name}에게는 "이제 큰일이 생긴다"는 예고예요.', dog: { mood: 'anxious', x: 44 }, guardian: { mood: 'worried', x: 66 } },
        { cam: 'entry', t: '08:40', tone: 'bad', cap: '문이 닫히자 {name:이/가} 고개를 들고 길게 울기 시작해요.', say: '분리불안 증세예요. 좋지 않아요. 이 울음은 떼쓰는 게 아니라 패닉에 가까워요.', dog: { mood: 'howl', x: 56 }, pop: '아우우~', sound: 'whine', signal: '하울링', secondary: true },
        { cam: 'living', t: '10:15', tone: 'bad', cap: '{name:이/가} 방석 귀퉁이를 물어뜯고 있어요.', say: '물어뜯기는 불안을 혼자 달래려는 행동이에요. 버릇이 나빠서가 아니에요.', dog: { mood: 'chew', x: 42 }, pop: '북북', signal: '물건 파손' },
        { response: true, cam: 'entry', t: '18:40', caps: { scold: '귀가한 보호자가 어질러진 방석을 보고 크게 혼내요.', soothe: '귀가한 보호자가 "많이 무서웠지~" 하며 한참 안아 줘요.', ignore: '보호자가 귀가 후 아무 말 없이 어질러진 것만 치워요.', mixed: '보호자가 반가워하다가, 어질러진 걸 보고 혼내요.' } },
      ],
      causes: ['외출과 귀가가 너무 큰 이벤트가 됐어요', '혼자 있는 시간을 버티는 연습이 없었어요', '에너지를 풀 곳이 물어뜯기밖에 없어요'],
      door: {
        cap: '{name:이/가} 보호자님 다리에 매달리더니, 낯선 손님에게도 펄쩍펄쩍 뛰어올라요.', dog: 'excited', pop: '낑낑!', sound: 'whine', lunge: true,
        technique: '무관심 인사',
        block: [
          { who: 'sys', text: '훈련사가 몸을 옆으로 돌리고, {name:과/와} 눈을 맞추지 않은 채 가만히 서 있어요.' },
          { who: 'trainer', mood: 'normal', text: '……' },
          { who: 'sys', text: '반응이 없자 {name:이/가} 네 발을 바닥에 내리고 킁킁 냄새를 맡아요.', dog: 'sniff' },
          { who: 'trainer', mood: 'normal', text: '현관에서 반가움이 폭발하는 아이들은 이별의 순간에도 똑같이 폭발해요.' },
          { who: 'trainer', mood: 'warm', text: '만남도 이별도 "별일 아닌 일"로 만들어 주는 것. 그게 오늘 우리가 할 일이에요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'entry', dog: 'anxious',
          ask: '연습 1 · 외출 준비를 해요. {name:이/가} 현관까지 따라왔어요. 인사는 어떻게 할까요?',
          options: [
            { id: 'a', text: '"금방 올게~" 하고 꼭 안아 준다', fb: '긴 인사가 "큰일 났다"는 신호가 돼요.' },
            { id: 'b', text: '{name:이/가} 안 볼 때 몰래 나간다', fb: '몰래 나가면 보호자가 언제 사라질지 몰라서 더 감시하게 돼요.' },
            { id: 'c', text: '평소처럼 담담하게, 짧게 나간다', ok: true, fb: '맞아요! 외출은 별일 아니라는 걸 태도로 보여 주세요.' },
          ],
        },
        {
          type: 'timing', scene: 'living', dog: 'lie', hands: 'treat',
          ask: '연습 2 · 하우스 교육! {name:이/가} 방석에 엎드리는 순간을 놓치지 말고 보상하세요.',
          action: '간식!', speed: 0.9, success: '{name:이/가} 방석에서 간식을 먹고 편하게 누웠어요.',
        },
        {
          type: 'choice', scene: 'entry', dog: 'excited',
          ask: '연습 3 · 귀가했어요. {name:이/가} 펄쩍펄쩍 뛰며 반겨요.',
          options: [
            { id: 'a', text: '진정될 때까지 기다렸다가, 차분해지면 인사', ok: true, fb: '좋아요! 차분해야 보호자를 만날 수 있다는 걸 배워요.' },
            { id: 'b', text: '"보고 싶었어!" 하며 같이 반긴다', fb: '귀가가 축제가 되면 외출은 그만큼 큰 슬픔이 돼요.' },
            { id: 'c', text: '어질러진 걸 보고 혼낸다', fb: '몇 시간 전의 일로 혼나면 {name:은/는} 귀가 자체를 무서워해요.' },
          ],
        },
      ],
      homework: {
        tasks: ['인사 없이 1분 → 5분 → 10분 나갔다 오기', '방석(하우스) 교육 10분', '노즈워크 장난감으로 혼자 노는 시간 만들기'],
        diary: {
          early: '5분 외출에도 아직 문 앞에서 낑낑거려요. 그래도 하울링은 안 했어요.',
          mid: '20분 외출 영상을 봤더니 {name:이/가} 노즈워크를 하다가 방석에서 잠들었어요!',
          late: '반나절을 비웠는데 물어뜯은 물건이 하나도 없어요. 귀가 인사도 차분해요.',
        },
        event: {
          text: '급한 일로 4시간이나 집을 비워야 해요.',
          options: [
            { id: 'a', text: '산책으로 에너지를 빼고, 노즈워크를 준비한 뒤 담담하게 나간다', ok: true, fb: '완벽한 준비예요. {name:이/가} 잘 버텼어요.' },
            { id: 'b', text: '미안한 마음에 한참 안아 주고 나간다', fb: '마음은 알아요. 하지만 그날 {name}의 불안은 다시 올라갔어요.' },
          ],
        },
      },
      final: {
        scene: 'living',
        pass: '외출 영상 속 {name:은/는} 노즈워크 장난감을 가지고 놀다가 방석에서 낮잠을 자요.',
        partial: '{name:이/가} 하울링은 멈췄지만, 아직 문 앞에서 한참 서성여요.',
      },
    },

    guard: {
      label: '입질·리소스 가딩 (밥그릇·장난감 집착)',
      short: '리소스 가딩', icon: '🦴', base: 45,
      desc: '밥그릇이나 장난감 근처에 가면 으르렁거리고 물어요.',
      cctv: [
        { cam: 'kitchen', t: '18:00', tone: 'warn', cap: '보호자가 밥그릇 옆을 지나가자 {name:이/가} 몸을 낮추고 그릇을 감싸요.', say: '고개를 숙이고 눈 흰자가 보이죠? "가까이 오지 마"라는 경고예요.', dog: { mood: 'guard', x: 46 }, guardian: { mood: 'neutral', x: 72 }, prop: 'bowl', signal: '흰자를 보이며 그릇 감싸기' },
        { cam: 'kitchen', t: '18:01', tone: 'bad', cap: '보호자가 손을 뻗자 {name:이/가} 낮게 으르렁거려요.', say: '경고가 한 단계 올라갔어요. 이 소리를 무시하면 다음은 입이에요.', dog: { mood: 'guard', x: 46 }, guardian: { mood: 'worried', x: 66 }, prop: 'bowl', pop: '으르르…', sound: 'growl', signal: '으르렁 경고', secondary: true },
        { cam: 'living', t: '20:10', tone: 'bad', cap: '장난감을 치우려는 손을 {name:이/가} 덥석 물었어요.', say: '입질까지 나왔어요. 경고를 무시당하는 경험이 쌓이면, 경고 없이 바로 물게 돼요.', dog: { mood: 'bark', x: 44 }, guardian: { mood: 'flustered', x: 66 }, prop: 'chew', pop: '앙!', signal: '입질' },
        { response: true, cam: 'kitchen', t: '20:12', prop: 'bowl', caps: { scold: '보호자가 "어디서 으르렁거려!" 하며 밥그릇을 확 빼앗아요.', soothe: '보호자가 놀라 물러나며 "알았어, 알았어" 하고 달래요.', ignore: '보호자가 그냥 피해서 지나가요.', mixed: '보호자가 빼앗았다가, 다음엔 피했다가 해요.' }, says: { scold: '빼앗기는 경험이 쌓일수록 지키려는 마음은 더 커져요. 가장 위험한 대처예요.' } },
      ],
      causes: ['다가오는 손 = 빼앗기는 신호가 됐어요', '경고(으르렁)가 무시당한 경험이 있어요', '혼자 지켜야 한다는 불안이 커요'],
      door: {
        cap: '{name:이/가} 현관의 실내화를 물고, 몸을 낮춘 채 으르렁거려요.', dog: 'guard', pop: '으르르…', sound: 'growl', lunge: false, prop: 'chew',
        technique: '교환하기',
        block: [
          { who: 'trainer', mood: 'serious', text: '보호자님, 절대 손부터 뻗으시면 안 돼요.' },
          { who: 'sys', text: '훈련사가 쪼그려 앉지도, 다가가지도 않고 {name} 옆으로 간식 하나를 툭 굴려요.' },
          { who: 'sys', text: '{name:이/가} 실내화를 내려놓고 간식 쪽으로 갔어요.', dog: 'sniff' },
          { who: 'trainer', mood: 'normal', text: '빼앗으려는 손이 바로 입질을 부르는 거예요. 더 좋은 걸 주면 스스로 내려놓아요.' },
          { who: 'trainer', mood: 'warm', text: '이걸 "교환"이라고 해요. 손이 다가오면 좋은 일이 생긴다고 다시 가르쳐 줄 거예요.' },
        ],
      },
      lessons: [
        {
          type: 'choice', scene: 'kitchen', dog: 'guard', prop: 'bowl',
          ask: '연습 1 · {name:이/가} 밥을 먹고 있어요. 어떻게 할까요?',
          options: [
            { id: 'a', text: '그릇에 손을 넣어 누가 주인인지 보여 준다', fb: '이건 오래된 오해예요. 손이 들어올수록 지키려는 마음만 커져요.' },
            { id: 'b', text: '멀리서 지나가며 그릇에 맛있는 걸 툭 넣어 준다', ok: true, fb: '바로 그거예요! "사람이 오면 더 좋은 게 생긴다."' },
            { id: 'c', text: '먹는 동안 옆에서 계속 지켜본다', fb: '빤히 보는 시선도 {name}에겐 압박이에요.' },
          ],
        },
        {
          type: 'timing', scene: 'living', dog: 'curious', hands: 'treat', prop: 'chew',
          ask: '연습 2 · 교환하기! {name:이/가} 장난감에서 입을 떼는 순간 "놔" 하고 간식을 주세요.',
          action: '"놔!"', speed: 1.05, success: '{name:이/가} 장난감을 내려놓고 간식을 받아먹었어요.',
        },
        {
          type: 'choice', scene: 'living', dog: 'guard', prop: 'chew',
          ask: '연습 3 · 장난감 옆을 지나가는데 {name:이/가} 으르렁거리며 경고해요.',
          options: [
            { id: 'a', text: '"어디서!" 하고 혼낸다', fb: '경고를 혼내면 다음엔 경고 없이 물어요.' },
            { id: 'b', text: '손을 뻗어 장난감을 빼앗는다', fb: '가장 위험한 선택이에요. 지금은 물러날 때예요.' },
            { id: 'c', text: '혼내지 않고 천천히 물러나 거리를 준다', ok: true, fb: '맞아요. 경고를 존중하면 {name}도 사람을 믿기 시작해요.' },
          ],
        },
      ],
      homework: {
        tasks: ['밥그릇 옆을 지나가며 간식 던져 주기', '"놔" 교환 놀이 5회', '손으로 조금씩 밥을 주며 손에 대한 좋은 기억 쌓기'],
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
        scene: 'kitchen',
        pass: '밥을 먹는 {name} 옆을 훈련사가 지나가요. {name:은/는} 꼬리를 살랑거리며 고개를 들어요.',
        partial: '{name:이/가} 으르렁거리지는 않지만, 아직 그릇 옆에서 몸이 조금 굳어요.',
      },
    },
  }

  const LINES = {
    surveyIntro: [
      { who: 'sys', text: '따뜻한 오후, 우리 집 거실.' },
      { who: 'me', text: '({name}, 이대로 괜찮을까…? 전문가에게 사연을 보내 보자.)' },
    ],
    cctvIntro: [
      { who: 'trainer', mood: 'normal', text: '안녕하세요, 보호자님. 반려견 행동 교정 훈련사 한결입니다.' },
      { who: 'trainer', mood: 'thinking', text: '사연 잘 읽었어요. 말로 듣는 것보다 직접 보는 게 정확해요. 집 안에 관찰 카메라를 설치해 두었어요.' },
      { who: 'trainer', mood: 'normal', text: '{name}의 하루를 같이 보면서, 문제가 보이면 [📌 포착] 버튼을 눌러 주세요.' },
    ],
    cctvOutro: [
      { who: 'trainer', mood: 'thinking', text: '영상 잘 봤어요. 정리해 볼게요.' },
    ],
    cctvVisit: [
      { who: 'trainer', mood: 'warm', text: '{name:은/는} 나쁜 개가 아니에요. 어떻게 해야 하는지 몰랐을 뿐이에요.' },
      { who: 'trainer', mood: 'serious', text: '그리고 이건 보호자님이 함께 바뀌어야 풀려요. 제가 직접 찾아갈게요.' },
    ],
    visitIntro: [
      { who: 'sys', text: '며칠 뒤, 약속한 방문 날.' },
      { who: 'sys', text: '딩동—!' },
    ],
    homeworkGive: [
      { who: 'trainer', mood: 'normal', text: '오늘 정말 잘하셨어요. 그런데 한 번 했다고 바로 바뀌진 않아요.' },
    ],
    homeworkStart: [
      { who: 'trainer', mood: 'warm', text: '완벽하지 않아도 괜찮아요. 매일 조금씩, 꾸준히가 제일 중요해요. 그날 다시 올게요!' },
    ],
    finalIntro: [
      { who: 'sys', text: '약속한 날. 다시 초인종이 울려요.' },
      { who: 'sys', text: '딩동—!' },
    ],
    ending: [
      { who: 'trainer', mood: 'warm', text: '{name:은/는} 처음부터 나쁜 개가 아니었어요. 원하는 걸 알려 주는 사람이 필요했을 뿐이에요.' },
      { who: 'trainer', mood: 'warm', text: '이제 보호자님이 알려 주는 법을 아시잖아요. {name:과/와} 행복한 시간 보내세요!' },
    ],
  }

  // 숙제 중 훈련사에게 오는 메시지 (일차 → 문장)
  const MESSAGES = {
    first: '숙제 첫날이에요! 완벽하지 않아도 돼요. 매일 조금씩이요. 🐾',
    mid: '벌써 절반 왔어요. {name:이/가} 달라지는 게 느껴지시죠? 지금이 제일 중요한 고비예요.',
    last: '내일 점검하러 갈게요. 그동안 정말 고생 많으셨어요!',
    zero: '오늘은 숙제를 못 했어요. {name:이/가} 심심한지 현관 앞을 자꾸 서성여요.',
  }

  HG.fp.data = { TRAINER, PHASES, AGES, QUESTIONS, RESPONSE, BOND_BEAT, PROBLEMS, LINES, MESSAGES }
})()
