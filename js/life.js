/* 🌱 일생 모드: 한 강아지를 아기 강아지 → 사춘기 → 성견 → 노견까지 키운다 (기본 모드와 따로 저장)
   ① 아기 강아지(2~4개월): 사회화 — 청소기 소리 · 초인종 · 모자 쓴 낯선 사람 · 엘리베이터 홀을 "작게, 좋은 기억으로"
      + 배변 훈련 · 이갈이 물기
   ② 사춘기(6~18개월): 사회화가 덜 된 자극에서 문제 행동이 나온다 → 그 문제의 솔루션 고르기 + 일관성
   ③ 성견(2~7살): 하루 루틴 짜기(몸·머리·휴식 균형) + 새 가족(아기)이 생겼을 때
   ④ 노견(8살~): 관절 · 짧고 자주 하는 냄새 산책 · 밤에 서성이며 짖기(인지 기능 저하 의심 → 수의사)
   ⑤ 엔딩: 시기마다 찍은 사진과 기록으로 함께한 시간을 돌아본다
   앞 시기의 선택이 뒤 시기에 이어진다 (사회화 → 사춘기 문제의 세기, 성견 루틴 → 노견 건강).
   진행은 localStorage(hg.3d.life.v1)에 시기 단위로 저장된다. 기본 모드 저장(hg.3d.v1)은 건드리지 않는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const V = (x, z) => new T.Vector3(x, 0, z)
  const V3 = (x, y, z) => new T.Vector3(x, y, z)
  const KEY = 'hg.3d.life.v1'

  const STIMULI = [
    { id: 'vacuum', icon: '🧹', title: '청소기 소리', ask: '처음 보는 청소기가 "위잉—" 소리를 내요. {name:이/가} 귀를 뒤로 젖혀요', prob: 'noise' },
    { id: 'bell', icon: '🔔', title: '초인종', ask: '딩동—. 처음 듣는 초인종 소리에 {name:이/가} 깜짝 놀라 쳐다봐요', prob: 'visitor' },
    { id: 'stranger', icon: '🧢', title: '모자 쓴 낯선 사람', ask: '모자를 쓴 택배 기사님이 현관에 서 있어요. {name:이/가} 멈칫해요', prob: 'visitor' },
    { id: 'hall', icon: '🛗', title: '엘리베이터 홀', ask: '처음 나가 본 엘리베이터 홀. "띵—" 소리와 낯선 냄새가 가득해요', prob: 'leash' },
  ]
  const SOCIAL_OPTS = [
    { id: 'good', ok: true, text: '멀리서·작게 경험하게 하고, 차분히 보면 바로 간식', tip: '사회화는 "많이"보다 "좋은 기억으로"가 중요해요. 강아지가 스스로 다가가 볼 수 있는 거리에서 짧게, 간식과 함께!' },
    { id: 'flood', text: '빨리 익숙해지게 가까이서 크게, 오래 보여 준다', tip: '무서워하는데 가까이서 오래 겪게 하면 오히려 공포로 기억될 수 있어요.' },
    { id: 'avoid', text: '무서워할까 봐 아예 겪지 않게 피한다', tip: '어릴 때 경험하지 못한 자극은 커서 더 낯설고 무서워질 수 있어요. 작게라도 좋은 기억을 만들어 주세요.' },
  ]

  HG.Life = function (W, cast, ctx) {
    const { dog, guardian, guest, other, fx, hands, leash } = cast
    const { U, R, D, F, esc, hold, setS, goSpot, resetWorld, DR, player } = ctx
    const sfx = HG.sfx
    const $ = (id) => document.getElementById(id)
    const wait = (s) => hold(W.wait(s))
    const emo = (k, o) => fx.emote(dog.emoteAnchor, k, o)
    let L = null
    const store = () => { try { localStorage.setItem(KEY, JSON.stringify(L)) } catch (e) {} }
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch (e) { return null } }
    const gauge = (d) => U.renderGauges(R.addGauges(L, d))

    function snap(label) {
      const c = W.renderer.domElement
      W.renderer.render(W.scene, W.active)
      const cv = document.createElement('canvas')
      cv.width = 240
      cv.height = Math.max(1, Math.round((240 * c.height) / Math.max(1, c.width)))
      cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height)
      let img = ''
      try { img = cv.toDataURL('image/jpeg', 0.7) } catch (e) {}
      L.photos = (L.photos || []).filter((p) => p.label !== label).concat([{ label, img }]).slice(-5)
    }
    async function ask(text, options, who = 'sys') {
      U.showLine({ who, text }, { hold: true })
      const o = await U.choose(options)
      U.hideDialog()
      ;(o.ok ? sfx.good : sfx.bad)()
      emo(o.ok ? 'love' : 'anxious', { particles: !!o.ok })
      if (o.tip || o.fb) { await U.say([{ who: 'sys', text: (o.ok ? '⭕ ' : '❌ ') + (o.tip || o.fb) }]); U.hideDialog() }
      return o
    }
    async function chapterCard(ch) {
      await U.wipe(null, () => {
        resetWorld()
        dog.setBreed(L.dog.breed, ch.age)
        goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
        W.placePlayer(V(1.4, 2.6), V3(-0.6, 0.4, 0.6))
        hands.setPose('rest')
        U.renderGauges()
      })
      $('night').innerHTML = `<div class="night-card">${ch.icon} ${ch.title}</div>`
      $('night').classList.add('on')
      await U.wait(1300)
      $('night').classList.remove('on')
    }

    /* ---------- ① 아기 강아지 ---------- */
    async function puppy() {
      await U.say([{ who: 'sys', text: '🍼 {name:이/가} 우리 집에 왔어요! 생후 2~4개월은 세상을 배우는 "사회화" 시기예요. 이때 만난 것들이 좋은 기억이면, 커서도 덜 무서워해요.' }])
      U.hideDialog()
      L.social = {}
      for (let i = 0; i < STIMULI.length; i++) {
        const st = STIMULI[i]
        if (st.id === 'hall') {
          W.doorHinge.rotation.y = -1.72
          W.placePlayer(V(0.6, -8.0), V3(-1, 1, -9.9))
          dog.place(-0.1, -7.8, Math.PI).setPose('crouch', 'curious')
          sfx.chime()
        } else if (st.id === 'stranger') {
          guest.show(true).place(0, -6.6, 0).setPose('idle').setMood('normal')
          W.doorHinge.rotation.y = -1.72
          W.placePlayer(V(1.0, -3.4), V3(0, 1.2, -6.4))
          dog.place(0.2, -4.6, Math.PI).setPose('alert', 'curious').lookAt(guest.head)
        } else {
          dog.place(-0.4, 0.6, 0.4).setPose('alert', 'curious')
          if (st.id === 'bell') sfx.bell(); else { sfx.whoosh(); setTimeout(() => sfx.whoosh(), 300) }
        }
        emo('❗', { particles: false })
        await wait(0.6)
        const opts = [0, 1, 2].map((k) => SOCIAL_OPTS[(k + i) % 3])
        const o = await ask(`${st.icon} ${st.ask}`, opts)
        L.social[st.id] = o.id
        gauge(o.id === 'good' ? { progress: 5, bond: 2 } : o.id === 'flood' ? { progress: -3, stress: 6 } : { progress: -1 })
        dog.setPose(o.id === 'good' ? 'sit' : 'crouch', o.id === 'good' ? 'happy' : 'anxious')
        guest.show(false)
        W.doorHinge.rotation.y = 0
        goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
        W.placePlayer(V(1.4, 2.6), V3(-0.6, 0.4, 0.6))
      }
      dog.place(-0.4, 0.8, 0.5).setPose('sniff', 'curious')
      await ask('🧻 {name:이/가} 패드 옆에 실수를 했어요. 어떻게 할까요?', [
        { ok: true, text: '말없이 깨끗이 치우고, 패드에 성공하면 그 순간 칭찬·간식', tip: '혼나면 "보호자 앞에서 싸면 혼난다"로 배워 숨어서 싸게 돼요. 성공한 순간을 크게 칭찬하는 게 지름길이에요.' },
        { text: '코를 대고 "안 돼!" 하고 혼낸다', tip: '혼내기는 배변 실수를 숨기게 만들어요. 냄새가 남지 않게 치우고, 성공을 칭찬해 주세요.' },
        { text: '바쁘니 나중에 한꺼번에 치운다', tip: '냄새가 남으면 그 자리를 화장실로 기억해요. 바로 치워 주세요.' },
      ])
      dog.setPose('lunge', 'excited').lookAt(W.fpCam)
      const t = await ask('🦷 이가 간지러운지 {name:이/가} 손을 앙앙 물어요', [
        { text: '손으로 계속 놀아 준다. 귀여우니까!', tip: '손이 장난감이 되면 커서도 손을 물어요.' },
        { ok: true, text: '"아야" 하고 놀이를 잠깐 멈춘 뒤, 물어도 되는 장난감으로 바꿔 준다', tip: '이갈이 시기의 물기는 자연스러워요. 물어도 되는 것과 안 되는 것을 알려 주면 돼요.' },
        { text: '입을 꽉 잡아서 혼낸다', tip: '입을 잡으면 손을 무서워하게 될 수 있어요. 놀이 멈춤 + 장난감 교환이 좋아요.' },
      ])
      L.mouth = t.ok ? 'ok' : 'bad'
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      snap('아기 강아지')
      L.done.push('puppy')
    }

    /* ---------- ② 사춘기 ---------- */
    async function teen() {
      const bad = STIMULI.filter((s) => L.social[s.id] !== 'good')
      const pid = bad.length ? bad[0].prob : 'jump'
      const P = D.PROBLEMS[pid]
      L.teenProblem = pid
      await U.say([{ who: 'sys', text: `🧒 {name:이/가} 사춘기가 됐어요. 배운 걸 잊은 것처럼 보이고, 고집도 세져요. ${bad.length ? `어릴 때 ${bad.map((s) => s.title).join('·')}을(를) 좋은 기억으로 겪지 못해서인지, 문제 행동이 나타나요.` : '사회화를 잘한 덕분에 큰 문제는 없지만, 반가움이 넘쳐요.'}` }])
      U.hideDialog()
      const beat = P.cctv.find((b) => b.secondary)
      W.reset()
      DR.ACTS[beat.act]()
      W.useCamera(beat.cam) // 그 장면을 관찰 카메라 앵글로 보여 준다
      $('scene3d').classList.add('cctv')
      await wait(bad.length > 1 ? 3.4 : 2.2)
      W.reset()
      W.useCamera('fp')
      $('scene3d').classList.remove('cctv')
      DR.stage('house')
      const lesson = P.lessons.find((l) => l.type === 'choice')
      goSpot('living', { dogPose: 'stand', mood: 'excited', coach: false })
      W.placePlayer(V(1.4, 2.6), V3(-0.6, 0.4, 0.6))
      const o = await ask(`🧒 ${F(problemName(P))} · ${lesson.ask}`, lesson.options)
      gauge(o.ok ? { progress: 6, bond: 3, stress: -4 } : { progress: -4, stress: 5 })
      const c = await ask('🧒 어제는 혼내고, 오늘은 웃어 주고… 가족마다 대처가 달라요. 사춘기엔 무엇이 가장 중요할까요?', [
        { ok: true, text: '가족 모두 같은 규칙·같은 말로, 기본(앉아·기다려)부터 다시 차근차근', tip: '사춘기는 지나가요. 이때 일관성을 지키면 성견이 되어 훨씬 안정돼요.' },
        { text: '말을 안 들으니 훈련을 잠시 접는다', tip: '이 시기에 손을 놓으면 문제 행동이 습관이 되기 쉬워요. 짧게라도 꾸준히!' },
        { text: '더 엄하게 혼낸다', tip: '엄하게 혼낼수록 불안과 반항이 커질 수 있어요. 잘했을 때 칭찬을 늘려 주세요.' },
      ])
      // 🏆 도그 스포츠: 나이에 맞는 종목 (어질리티 대회는 보통 18개월부터)
      const sp = await ask('🏃 친구가 생후 10개월인 {name}와 어질리티 대회에 나가 보자고 해요', [
        { ok: true, text: '아직 뼈가 자라는 중이니 높은 점프는 미루고, 낮은 막대·터널 놀이와 노즈워크로 자신감부터 키운다', tip: '어질리티 대회는 보통 생후 18개월쯤부터 나가요(클럽마다 달라요). 그 전에는 몸에 무리가 없는 놀이로 기초를 다져요.' },
        { text: '어릴 때 시작해야 잘하니 높은 허들 점프를 매일 연습한다', tip: '성장 중인 관절에 반복된 높은 점프는 부담이 될 수 있어요.' },
        { text: '운동은 필요 없으니 대회 같은 건 생각하지 않는다', tip: '나이에 맞는 운동과 머리 쓰기는 사춘기 에너지를 건강하게 풀어 줘요.' },
      ])
      L.sport = sp.ok ? 'ok' : 'bad'
      L.teen = { ok: o.ok && c.ok, problem: pid, severity: bad.length }
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      snap('사춘기')
      L.done.push('teen')
    }
    const problemName = (P) => P.label || P.name || '문제 행동'

    /* ---------- ③ 성견 ---------- */
    const ROUTINE = [
      { id: 'sniff', kind: 'body', text: '🦮 냄새 맡는 동네 산책 30분' },
      { id: 'nose', kind: 'mind', text: '👃 노즈워크 10분' },
      { id: 'ball', kind: 'body', text: '🎾 공놀이 15분' },
      { id: 'train', kind: 'mind', text: '🎓 짧은 훈련 5분' },
      { id: 'nap', kind: 'rest', text: '😴 조용한 낮잠 시간' },
      { id: 'tv', kind: 'none', text: '📺 하루 종일 혼자 TV 틀어 두기' },
    ]
    async function adult() {
      await U.say([{ who: 'sys', text: '🐕 {name:이/가} 의젓한 성견이 됐어요. 이제는 몸(운동)·머리(냄새·훈련)·휴식이 고르게 들어간 하루가 행복의 비결이에요. 하루 루틴 3가지를 골라 주세요.' }])
      U.hideDialog()
      const picked = []
      for (let i = 0; i < 3; i++) {
        const kinds = new Set(picked.map((p) => p.kind))
        const left = ROUTINE.filter((r) => !picked.includes(r))
        const o = await ask(`🗓 루틴 ${i + 1}/3`, left.map((r) => ({ ...r, ok: r.kind !== 'none' && !kinds.has(r.kind) })))
        picked.push(ROUTINE.find((r) => r.id === o.id))
      }
      const kinds = new Set(picked.map((p) => p.kind))
      const balance = ['body', 'mind', 'rest'].filter((k) => kinds.has(k)).length
      L.routine = { ids: picked.map((p) => p.id), balance }
      gauge(balance === 3 ? { bond: 4, stress: -6 } : balance === 2 ? { bond: 2, stress: -2 } : { stress: 4 })
      // 루틴 미리보기: 산책 장면
      await U.wipe(null, () => {
        W.setLocation('park')
        const a = Math.PI / 2
        W.placePlayer(W.trackPoint(a + 0.25, -0.25), W.trackPoint(a - 0.2).setY(0.8))
        const dp = W.trackPoint(a, 0.3)
        dog.place(dp.x, dp.z, -Math.PI / 2).setPose('sniff', 'happy')
        dog.moveTo(W.trackPoint(a - 0.5, 0.3), { max: 0.8 })
      })
      await U.say([{ who: 'sys', text: balance === 3 ? '몸·머리·휴식이 모두 들어간 완벽한 하루예요! {name:이/가} 저녁엔 푹 잠들어요.' : balance === 2 ? '좋은 하루예요. 빠진 한 가지(운동·머리 쓰기·휴식)를 가끔 채워 주면 더 좋아요.' : '한쪽으로 치우친 하루예요. 남는 에너지가 문제 행동으로 나올 수 있어요.' }])
      U.hideDialog()
      await U.wipe(null, () => {
        goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
        W.placePlayer(V(1.4, 2.6), V3(-0.6, 0.4, 0.6))
        guardian.show(true).place(-1.6, -0.6, Math.PI / 3).setPose('idle').setMood('warm')
      })
      const b = await ask('👶 집에 아기가 태어났어요! {name:이/가} 낯선 울음소리에 귀를 쫑긋 세워요', [
        { ok: true, text: '아기 물건 냄새를 먼저 맡게 하고, 아기 곁에서 차분하면 칭찬. 강아지만의 시간도 꼭 챙긴다', tip: '새 가족이 생겨도 강아지와의 일상(산책·놀이)을 유지해 주면 질투나 불안이 덜해요. 아기와 강아지 둘만 두지는 마세요.' },
        { text: '아기가 있으니 강아지는 당분간 베란다에서 지내게 한다', tip: '갑자기 공간에서 밀려나면 "아기 = 나쁜 일"로 배울 수 있어요.' },
        { text: '빨리 친해지라고 아기 얼굴 가까이 데려간다', tip: '천천히, 안전한 거리에서 시작해 주세요. 억지로 가깝게 하면 둘 다 위험할 수 있어요.' },
      ])
      guardian.show(false)
      L.baby = b.ok ? 'ok' : 'bad'
      // 🤝 동네 친구 (Dog Aging Project: 사회적 지지가 건강과 관련)
      const fr = await ask('🤝 주말이에요. {name}의 하루를 어떻게 보낼까요?', [
        { ok: true, text: '잘 맞는 동네 친구 강아지와 놀이 약속을 잡고, 가족과도 함께 산책한다', tip: '대규모 연구에서 다른 개·사람과의 사회적 지지가 건강과 관련이 있었어요. 억지로가 아니라 잘 맞는 친구와!' },
        { text: '집에서만 조용히 지낸다. 강아지는 혼자서도 괜찮으니까', tip: '쉬는 날도 좋지만, 가끔은 좋아하는 친구·사람과 어울리는 시간이 필요해요.' },
        { text: '처음 보는 강아지 열 마리가 있는 곳에 데려가 알아서 놀게 둔다', tip: '사회적 지지는 "아무나 많이"가 아니라 편안한 관계예요.' },
      ])
      L.friends = fr.ok ? 'ok' : 'bad'
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      snap('성견')
      L.done.push('adult')
    }

    /* ---------- ④ 노견 ---------- */
    async function senior() {
      await U.say([{ who: 'sys', text: `👴 어느새 {name}의 입가가 하얗게 셌어요. 걸음은 느려졌지만, 보호자를 보는 눈빛은 그대로예요. ${L.routine && L.routine.balance === 3 ? '젊을 때 고른 균형 잡힌 루틴 덕분에 건강한 편이에요.' : '조금 더 세심하게 챙겨 줄 때예요.'}` }])
      U.hideDialog()
      dog.place(-3.0, 0.2, -Math.PI / 2).setPose('stand', 'calm')
      await hold(dog.moveTo(V(-2.6, 0.6), { max: 0.45 }))
      dog.setPose('rear', 'calm')
      await wait(0.5)
      const j = await ask('🛋 {name:이/가} 예전처럼 소파에 뛰어오르려다 멈칫해요', [
        { ok: true, text: '소파 옆에 경사로·계단을 놓고, 미끄러운 바닥엔 매트를 깐다', tip: '노견은 관절이 약해져요. 뛰어오르고 내리는 충격을 줄여 주고, 미끄럼 방지 매트를 깔아 주세요. 다리를 절면 수의사에게!' },
        { text: '예전처럼 알아서 뛰게 둔다', tip: '반복되는 점프 충격은 관절에 부담이 돼요.' },
        { text: '이제 소파는 금지! 아예 못 올라오게 한다', tip: '좋아하던 자리를 빼앗기보다, 안전하게 오를 방법을 만들어 주세요.' },
      ])
      dog.setPose('stand', 'calm')
      const w = await ask('🦮 산책을 나가면 금방 지쳐서 주저앉아요', [
        { ok: true, text: '짧게 자주, 냄새 맡는 시간을 넉넉히. 날씨 좋은 시간에', tip: '노견에게도 산책은 큰 즐거움이에요. 거리보다 냄새 맡기와 바깥 공기가 중요해요. 유모차·슬링도 도움이 돼요.' },
        { text: '예전처럼 1시간을 채운다', tip: '무리하면 관절과 심장에 부담이 될 수 있어요. 아이의 속도에 맞춰 주세요.' },
        { text: '힘들어하니 산책을 그만둔다', tip: '산책을 끊으면 근력과 기분이 더 떨어질 수 있어요. 짧게라도 바깥 냄새를 맡게 해 주세요.' },
      ])
      $('night').innerHTML = '<div class="night-card">🌙 새벽 3시</div>'
      $('night').classList.add('on')
      await hold(W.tween(0.8, (t, e) => W.setDay(1 - e)))
      $('night').classList.remove('on')
      dog.place(-0.6, 0.4, 0).setPose('stand', 'anxious')
      dog.moveTo([V(0.8, -0.8), V(-0.9, -1.4), V(0.4, 0.6)], { max: 0.5 })
      dog.bark(2, 0.9)
      const n = await ask('🌙 요즘 {name:이/가} 밤마다 이유 없이 서성이고 허공을 보며 짖어요', [
        { ok: true, text: '수의사와 상담하고, 낮에 가벼운 활동·노즈워크를 늘리고 밤엔 은은한 조명을 켜 둔다', tip: '나이 든 강아지의 밤 서성임·짖음은 인지 기능 저하 같은 변화일 수 있어요. 혼자 판단하지 말고 수의사와 상담해 주세요. 낮의 적당한 자극과 안정된 잠자리가 도움이 돼요.' },
        { text: '시끄러우니 혼낸다', tip: '본인도 왜 그러는지 모를 수 있어요. 혼내면 불안만 커져요.' },
        { text: '나이 들면 다 그러니 모른 척한다', tip: '통증이나 질병 때문일 수도 있어요. 꼭 진료를 받아 주세요.' },
      ])
      await hold(W.tween(0.8, (t, e) => W.setDay(e)))
      // ⚖️ 체형: 덜 움직이는데 간식은 그대로면 살이 찐다 → 몸통이 실제로 통통해진다
      dog.place(-0.4, 0.6, 0.4).setGirth(1.25).setPose('stand', 'calm')
      const bw = await ask('⚖️ 요즘 덜 움직이는데 간식은 예전 그대로예요. {name}의 몸통이 동그래지고, 갈비뼈가 잘 안 만져져요', [
        { ok: true, text: '수의사와 체형 점수(BCS)·목표 체중을 확인하고, 간식은 하루 열량의 10% 안에서 · 짧고 자주 걷기', tip: '노견의 살은 관절·심장에 부담이 돼요. 손으로 갈비뼈를 만져 보는 습관이 도움이 돼요. 보호자는 실제보다 날씬하게 보기 쉬워요.' },
        { text: '나이 들면 원래 통통해지니 그냥 둔다', tip: '살이 찌면 관절 통증이 심해지고 더 덜 움직이게 되는 악순환이 생겨요.' },
        { text: '빨리 빼게 밥을 확 줄인다', tip: '급하게 줄이면 근육이 빠지고 기운이 없어져요. 수의사와 속도를 정해요.' },
      ])
      if (bw.ok) await hold(W.tween(1.2, (t) => dog.setGirth(1.25 - 0.22 * t)))
      L.weight = bw.ok ? 'ok' : 'bad'
      L.senior = { joint: j.ok, walk: w.ok, night: n.ok, weight: bw.ok }
      gauge({ bond: [j, w, n].filter((x) => x.ok).length * 2 })
      dog.place(-0.6, 0.6, 0.5).setPose('down', 'sleepy')
      emo('sleep', { dur: 2.5 })
      snap('노견')
      L.done.push('senior')
    }

    /* ---------- ⑤ 엔딩 ---------- */
    function score() {
      const social = STIMULI.filter((s) => L.social && L.social[s.id] === 'good').length
      const sen = L.senior ? Object.values(L.senior) : []
      const parts = [social / STIMULI.length, L.teen && L.teen.ok ? 1 : 0.3, L.routine ? L.routine.balance / 3 : 0, sen.length ? sen.filter(Boolean).length / sen.length : 0, L.baby === 'ok' ? 1 : 0.4, L.sport ? (L.sport === 'ok' ? 1 : 0.4) : 1, L.friends ? (L.friends === 'ok' ? 1 : 0.4) : 1]
      return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100)
    }
    async function ending() {
      const sc = score()
      L.score = sc
      L.finished = true
      store()
      const title = sc >= 85 ? '🌈 세상에서 가장 행복한 강아지' : sc >= 60 ? '🏡 사랑받으며 자란 강아지' : '🌱 함께 배우며 자란 강아지'
      const social = STIMULI.map((s) => `<li>${s.icon} ${s.title}: <b>${{ good: '좋은 기억', flood: '무서운 기억', avoid: '경험 못 함' }[L.social[s.id]]}</b></li>`).join('')
      const p = U.showPanel('grade-card great life-end', `<div class="gc-head">🌱 ${esc(F('{name}'))}의 일생</div>
        <p class="rp-sub">${esc(D.BREEDS[L.dog.breed].label)} · 일생 점수 <b>${sc}</b></p>
        <div class="gc-stamp">${title}</div>
        <div class="lf-photos">${(L.photos || []).map((ph) => `<figure>${ph.img ? `<img src="${ph.img}" alt="${esc(ph.label)}">` : '<div class="al-none">📷</div>'}<figcaption>${esc(ph.label)}</figcaption></figure>`).join('')}</div>
        <div class="rp-cols"><div><h4>🍼 사회화</h4><ul>${social}</ul></div>
        <div><h4>🐾 함께한 시간</h4><ul><li>사춘기: ${L.teen && L.teen.ok ? '일관성으로 잘 넘겼어요' : '조금 힘들었어요'}</li><li>성견 루틴 균형: ${L.routine ? L.routine.balance : 0}/3</li><li>새 가족 맞이: ${L.baby === 'ok' ? '천천히, 다정하게' : '서툴렀어요'}</li><li>노견 돌봄: ${L.senior ? Object.values(L.senior).filter(Boolean).length : 0}/${L.senior ? Object.keys(L.senior).length : 4}</li><li>나이에 맞는 운동: ${L.sport === 'ok' ? '몸에 맞게 차근차근' : L.sport ? '조금 무리했어요' : '-'}</li></ul></div></div>
        <p class="rp-note">강아지의 일생은 사람보다 훨씬 짧아요. 시기마다 필요한 것이 달라요 — 어릴 땐 좋은 경험, 사춘기엔 일관성, 성견엔 균형, 노견엔 배려. 오늘 함께하는 하루를 소중히 해 주세요.</p>
        <div class="cr-btns"><button type="button" class="btn" data-life="again">🌱 새 강아지로 다시</button><button type="button" class="btn btn-honey" data-life="title">처음 화면으로</button></div>`)
      sfx.fanfare()
      const c = await U.gate((done) => { p.onclick = (e) => { const b = e.target.closest('[data-life]'); if (b) { p.onclick = null; done(b.dataset.life) } } })
      U.hidePanel()
      return c
    }

    /* ---------- 시작: 이름 · 견종 ---------- */
    async function setup() {
      const draft = { name: '', breed: 'mix' }
      const html = () => `<div class="gc-head">🌱 일생 모드</div>
        <p class="rp-sub">아기 강아지부터 노견까지, 한 강아지의 일생을 함께해요.</p>
        <label class="lf-name">이름 <input id="lfName" maxlength="8" placeholder="예: 보리" value="${esc(draft.name)}"></label>
        <div class="chips">${Object.entries(D.BREEDS).map(([id, b]) => `<button type="button" class="chip ${draft.breed === id ? 'on' : ''}" data-lbreed="${id}" title="${esc(b.trait || '')}">${b.label}</button>`).join('')}</div>
        <button type="button" class="btn btn-honey" data-life="go">🍼 데려오기</button>`
      const p = U.showPanel('grade-card great life-setup', html())
      await U.gate((done) => {
        p.onclick = (e) => {
          const b = e.target.closest('[data-lbreed]')
          if (b) { draft.name = $('lfName').value; draft.breed = b.dataset.lbreed; sfx.click(); p.innerHTML = html(); dog.setBreed(draft.breed, 'puppy'); return }
          if (e.target.closest('[data-life=go]')) { draft.name = R.cleanCustom($('lfName').value).slice(0, 8) || '콩이'; p.onclick = null; done() }
        }
      })
      U.hidePanel()
      return draft
    }

    const CH = [
      { id: 'puppy', icon: '🍼', title: '아기 강아지 · 생후 2~4개월', age: 'puppy', run: puppy },
      { id: 'teen', icon: '🧒', title: '사춘기 · 6~18개월', age: 'adult', run: teen },
      { id: 'adult', icon: '🐕', title: '성견 · 2~7살', age: 'adult', run: adult },
      { id: 'senior', icon: '👴', title: '노견 · 8살~', age: 'senior', run: senior },
    ]

    async function run() {
      const saved = load()
      if (saved && !saved.finished && saved.done && saved.done.length) {
        L = saved
      } else {
        resetWorld()
        goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
        W.placePlayer(V(1.4, 2.6), V3(-0.6, 0.4, 0.6))
        dog.setBreed('mix', 'puppy')
        const d = await setup()
        L = { mode: 'life', v: 1, dog: { name: d.name, breed: d.breed, age: 'puppy', problem: 'visitor', extra: [] }, g: { bond: 50, progress: 45, stress: 35 }, before: { bond: 50, progress: 45, stress: 35 }, social: {}, done: [], photos: [] }
        store()
      }
      setS(L)
      U.renderSteps(null)
      for (const ch of CH) {
        if (L.done.includes(ch.id)) continue
        L.dog.age = ch.age
        await chapterCard(ch)
        await ch.run()
        store()
      }
      const c = await ending()
      if (c === 'again') { try { localStorage.removeItem(KEY) } catch (e) {} return 'again' }
      return 'title'
    }

    return { run, load, KEY, STIMULI, score: () => score(), get state() { return L } }
  }
  HG.Life.KEY = KEY
})()
