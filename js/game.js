/* 게임 진행 (상태 머신)
   survey(클리닉 접수) → cctv(관찰 카메라) → visit(방문 솔루션) → homework(숙제) → final(최종 점검) → ending(자유 교감) → done
   단계마다 async 함수 하나가 연출 대본처럼 위에서 아래로 흐른다.
   진행은 localStorage에 저장되고, 새로고침하면 그 단계의 처음(숙제는 그날)부터 이어 한다. */
(function () {
  const HG = window.HG
  const D = HG.data
  const R = HG.rules
  const U = HG.ui
  const W = HG.world
  const K = HG.kit
  const sfx = HG.sfx
  const $ = U.$
  const T = THREE
  const V = (x, z) => new T.Vector3(x, 0, z)
  const V3 = (x, y, z) => new T.Vector3(x, y, z)
  const F = (t) => U.F(t)
  const esc = U.esc
  const isField = U.isField
  const SAVE = 'hg.3d.v1'

  let S = null
  const setS = (s) => { S = s; U.S = s }

  /* =========================================================
     3D 무대와 배우
     ========================================================= */
  W.initRenderer($('scene3d'))
  const dog = new HG.Dog(W, { breed: 'golden' })
  const trainer = new HG.Human(W, 'trainer')
  const guardian = new HG.Human(W, 'guardian')
  const guest = new HG.Human(W, 'guest')
  const other = new HG.Dog(W, { breed: 'schnauzer' })
  other.root.visible = false
  const hands = new HG.Hands(W)
  const fx = new HG.FX(W)
  const leash = new HG.Leash(W, 2.1)
  const gLeash = new HG.Leash(W, 1.8)
  const cast = { dog, trainer, guardian, guest, other, hands, fx, leash, gLeash }
  // 보호자(플레이어): 자유 이동 · 1인칭/3인칭 · 손짓 · 상호작용
  const player = new HG.Player(W, hands, { interact: () => interact() })
  cast.player = player
  const DR = HG.Director(W, cast)
  const MG = HG.Minigames(W, cast, D)
  U.portrait = new HG.Portrait($('portrait'), W)
  U.speakers = [trainer]
  // 오프닝 시네마틱(문제 행동 → 훈련사 솔루션 → 달라진 모습). 끝나거나 건너뛰면 타이틀용 거실로 되돌린다
  const prologue = new HG.Prologue(W, cast, DR, { restore: () => titleScene() })
  HG.intro.init({ dog, prologue }) // 플레이어의 camHook 뒤에 인트로 카메라를 끼운다
  // 안아 올리기: 시범 → 직접 실습 (자유 교감의 「안아 올리기 실습」)
  const PM = new HG.InteractivePracticeManager(W, cast, { U, sfx, F })
  // 자유 교감 확장 활동 (js/extras.js): 컨디션·사진·캡처링·거리 읽기·외출 연습·펫티켓 산책
  function funCount(k) {
    S.fun = S.fun || {}
    S.fun[k] = (S.fun[k] || 0) + 1
    S.lastPractice = Date.now() // 다시 보는 관찰 카메라: 며칠 쉬었는지
    save()
    EX.daily.tick() // 일일 미션 진행
    MORE.onFun(k) // 그 활동에서 본 몸짓을 도감에
    DEEP.onFun(k) // 놀이터·산책 활동으로 동네 친구와 친해진다
  }
  const EX = HG.Extras(W, cast, {
    U, R, D, F, esc, hold: (p) => U.hold(p), save: () => save(), player, getS: () => S, fun: (k) => funCount(k),
    getMode: () => sandbox.mode,
    goLiving: () => { goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false }); hands.setPose('rest'); dog.lookAt(W.fpCam) },
  })
  // 소하동 동네 장소 · 계절 · 가족 · 꾸미기/포토 · 일생 모드 · 강아지 시점
  const mctx = { U, R, D, F, esc, hold: (p) => U.hold(p), save: () => save(), fun: (k) => funCount(k), player, getS: () => S }
  const TOWN = HG.Town(W, cast, mctx)
  // 도그 스포츠 · 동반 여행(기차역) · 응급 · 재난 대비 · 협력 케어 · 체형 관리 (js/adventure.js) — 계절보다 먼저(열차 창밖 나무도 계절 색)
  const ADV = HG.Adventure(W, cast, { ...mctx, town: TOWN, goLiving: () => { goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false }); hands.setPose('rest'); dog.lookAt(W.fpCam) } })
  const SEASON = HG.Season(W, cast, mctx)
  const FAM = HG.Family(W, cast, mctx)
  // 동의 테스트 · 몸짓 도감 · 입양 · 냄새 산책 · 어린이 안전 · 법규 · 훈련법 · 장난감 · 캘린더 · 두 마리 · 훈련사 · 업적 (js/more.js)
  const MORE = HG.More(W, cast, { ...mctx, town: TOWN, family: FAM, cond: (k) => EX.cond.use(k), goLiving: () => { goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false }); hands.setPose('rest'); dog.lookAt(W.fpCam); FAM.show(true) } })
  const PHOTO = HG.Photo(W, cast, { ...mctx, album: EX.album, season: SEASON, placeLabel: () => TOWN.label(sandbox.mode), problemLabel: () => problemLabel() })
  const LIFE = HG.Life(W, cast, { ...mctx, setS, goSpot, resetWorld, DR })
  const DOGV = HG.DogView(W, cast, { player, F, U, onUse: () => { if (S && S.phase === 'done') funCount('dogview') } })
  // 견종보다 개성 · 냄새 세계 · 말하는 버튼 · 순찰대 · 치료견 · 구조견 · 꿈 · 동네 친구 · 하루 24시간 (js/deep.js)
  const DEEP = HG.Deep(W, cast, { ...mctx, town: TOWN, family: FAM, cond: (k) => EX.cond.use(k), goLiving: () => { goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false }); hands.setPose('rest'); dog.lookAt(W.fpCam); FAM.show(true); MORE.onPlace('house') } })
  // 문제 행동 클로즈업·리플레이 카메라 (관찰 카메라 단계에서 쓴다)
  const OBS = new HG.CameraObserver(W, {
    dog, sfx,
    glitch: () => { const g = $('ccGlitch'); g.classList.remove('go'); void g.offsetWidth; g.classList.add('go') },
  })
  W.start()

  const hold = U.hold
  const wait = U.wait

  function save() { try { localStorage.setItem(SAVE, JSON.stringify(S)) } catch (e) {} }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE))
      return s && s.v === 1 && s.dog && D.PROBLEMS[s.dog.problem] ? s : null
    } catch (e) { return null }
  }

  // 1인칭 위치 프리셋: 플레이어 자리, 바라볼 곳, 강아지·훈련사 자리
  const SPOT = {
    living: { pos: V(1.55, 2.15), look: V3(-0.5, 0.35, 0.5), dog: [-0.35, 0.75], trainer: [-0.15, 2.85] },
    entry: { pos: V(0.4, -3.15), look: V3(0, 0.3, -4.7), dog: [0.05, -4.45], trainer: [-0.95, -3.45] },
  }
  function goSpot(kind, { dogPose = 'sit', mood = 'calm', coach = true } = {}) {
    W.setLocation('house')
    const s = SPOT[kind]
    W.placePlayer(s.pos, s.look)
    dog.place(s.dog[0], s.dog[1], 0).faceTo(s.pos, true)
    dog.setPose(dogPose, mood)
    if (coach) trainer.show(true).place(s.trainer[0], s.trainer[1], 0).faceTo(s.pos, true).setPose('idle').setMood('normal')
    else trainer.show(false)
  }
  function parkSpot({ coach = true } = {}) {
    W.setLocation('park')
    const a = Math.PI / 2 + 0.2
    W.placePlayer(W.trackPoint(a, -0.25), W.trackPoint(a - 0.3).setY(0.5))
    const dp = W.trackPoint(a - 0.1, 0.25)
    dog.place(dp.x, dp.z, -Math.PI).setPose('sit', 'calm')
    if (coach) { const tp = W.trackPoint(a - 0.07, -1.5); trainer.show(true).place(tp.x, tp.z, 0).faceTo(W.player.pos, true).setPose('idle') } else trainer.show(false)
  }

  function resetWorld() {
    W.reset()
    DR.stage()
    leash.detach()
    hands.setPose('hidden')
    setCctv(false)
    $('cctv').classList.remove('petcam') // 외출 연습 펫캠이었다면 원래 관찰 카메라로
    W.setDay(1)
    W.player.fovT = 70
    OBS.cancel()
    PM.abort() // 안아 올리기 실습 중이었다면 정리
    stopAmbient()
    sandbox.off()
    TOWN.leave()
    ADV.leave()
    DEEP.leave()
    FAM.show(false)
    DOGV.set(false)
    dog.root.position.y = 0
    player.unlockAll()
    player.setGuide(null)
  }

  /* ---------- 배경에서 돌아다니며 전조 증상을 보이는 강아지 ---------- */
  let ambientTok = 0
  function stopAmbient() { ambientTok++ }
  function ambient(getProblem) {
    const tok = ++ambientTok
    const alive = () => tok === ambientTok
    const pts = [V(-0.6, 0.8), V(0.6, -1.4), V(-2.2, 1.7), V(0.4, 2.6), V(-1.4, -0.6)]
    ;(async () => {
      for (let i = 0; alive(); i++) {
        const pr = getProblem()
        if (pr && i % 2 === 1) await preview(pr, alive)
        else {
          dog.setPose('stand', 'happy').lookAt(null)
          await dog.moveTo(pts[i % pts.length], { max: 0.9 })
          if (!alive()) return
          dog.setPose(i % 3 ? 'sit' : 'sniff', 'happy').lookAt(i % 3 ? W.fpCam : null)
          await W.wait(2.2)
        }
      }
    })()
  }
  async function preview(pr, alive) {
    const kind = D.PROBLEMS[pr].preview
    dog.lookAt(null)
    if (kind === 'barkRear') {
      DR.ring()
      dog.setPose('lunge', 'angry')
      await dog.moveTo(V(0.05, -4.6), { max: 3, accel: 6 })
      if (!alive()) return
      dog.setPose('rear', 'angry')
      fx.emote(dog.emoteAnchor, 'angry')
      dog.bark(3)
      await W.wait(1.6)
    } else if (kind === 'hop') {
      dog.setPose('lunge', 'excited')
      await dog.moveTo(V(W.player.pos.x - 0.5, W.player.pos.z - 0.9), { max: 2.4, face: W.player.pos })
      if (!alive()) return
      dog.setPose('rear', 'excited').lookAt(W.fpCam)
      fx.emote(dog.emoteAnchor, 'alert')
      await W.wait(1.4)
    } else if (kind === 'listen') {
      // 복도 발소리 → 귀를 세우고 현관으로 달려가 짖기
      dog.setPose('down', 'calm')
      for (let i = 0; i < 4 && alive(); i++) { sfx.step(); await W.wait(0.3) }
      if (!alive()) return
      dog.setPose('alert', 'angry')
      fx.emote(dog.emoteAnchor, 'alert')
      await W.wait(0.5)
      dog.setPose('lunge', 'angry')
      await dog.moveTo(V(0.05, -4.6), { max: 2.8, accel: 6 })
      if (!alive()) return
      dog.setPose('rear', 'angry')
      dog.bark(3)
      await W.wait(1.6)
    } else if (kind === 'nip') {
      // 보호자 발치로 달려와 앙앙 물기
      dog.setPose('lunge', 'excited')
      await dog.moveTo(V(W.player.pos.x - 0.35, W.player.pos.z - 0.8), { max: 2.2, face: W.player.pos })
      if (!alive()) return
      dog.lookAt(W.fpCam)
      fx.emote(dog.emoteAnchor, 'alert')
      for (let i = 0; i < 5 && alive(); i++) { dog.setPose(i % 2 ? 'lunge' : 'crouch', 'excited'); dog.barkT = 0.2; await W.wait(0.35) }
    } else if (kind === 'potty') {
      // 냄새 맡으며 빙빙 돌다가 패드 울타리 옆에 실수
      DR.clearPuddles()
      dog.setPose('sniff', 'curious')
      await dog.moveTo([V(-1.0, -1.6), V(-1.95, -3.2)], { max: 0.9 })
      if (!alive()) return
      await DR.squat(-1.95, -3.2, 'anxious', 0.8)
      if (!alive()) return
      fx.emote(dog.emoteAnchor, 'anxious')
      await W.wait(1.2)
    } else if (kind === 'whine') {
      dog.setPose('stand', 'anxious')
      await dog.moveTo(V(0.05, -4.9), { max: 1.1, face: V(0, -6) })
      if (!alive()) return
      dog.setPose('howl', 'anxious')
      fx.emote(dog.emoteAnchor, 'anxious')
      sfx.whine()
      await W.wait(2)
    } else {
      dog.setPose('stand', 'calm')
      await dog.moveTo(V(-1.25, 2.85), { max: 1, face: V(-1.25, 3.4) })
      if (!alive()) return
      dog.setPose('crouch', 'guard')
      fx.emote(dog.emoteAnchor, 'angry')
      dog.growl()
      await W.wait(2)
    }
  }

  /* =========================================================
     [Phase 1] 1인칭 거실 & 클리닉 접수 설문
     ========================================================= */
  async function phaseSurvey() {
    setS(null)
    U.renderGauges()
    const draft = { name: '보리', breed: 'golden', age: 'adult', problems: [], main: null, answers: {}, custom: { text: '', as: null } }
    await U.wipe('survey', () => {
      resetWorld()
      dog.setBreed('golden')
      goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
      U.renderSteps('survey')
    })
    ambient(() => typeOf(draft, draft.main || draft.problems[draft.problems.length - 1]))
    await U.say(D.LINES.surveyIntro)
    U.hideDialog()
    hands.setPose('clipboard')
    const picked = await surveyForm(draft)
    U.hidePanel()
    hands.setPose('hidden')
    stopAmbient()

    const rs = resolveDraft(picked)
    const custom = picked.problems.includes('custom') ? picked.custom.text : ''
    setS(R.newState({ name: picked.name, breed: picked.breed, age: picked.age, problem: rs.problem, extra: rs.extra, custom, customAs: custom ? picked.custom.as : null, customMain: picked.main === 'custom' }, picked.answers))
    S.phase = 'survey'
    U.renderGauges()
    sfx.fanfare()
    U.showPanel('stamp-card', `<div class="stamp">접수 완료</div><p>${esc(F('{name}의 사연이 행동교정 클리닉에 전달됐어요.'))}</p>`)
    await wait(1600)
    U.hidePanel()
    S.phase = 'cctv'
    save()
  }

  // 설문 초안의 문제 목록 → 실제 유형. 'custom'(직접 적은 고민)은 보호자가 고른(또는 추천된) 유형으로 바꾼다
  const typeOf = (draft, id) => (id === 'custom' ? draft.custom.as : id)
  function resolveDraft(draft) {
    const problem = typeOf(draft, draft.main)
    const extra = [...new Set(draft.problems.map((id) => typeOf(draft, id)).filter((id) => id && id !== problem))]
    return { problem, extra }
  }
  // 화면에 보이는 문제 이름: 직접 적었다면 그 글을 그대로
  function problemLabel(st = S) {
    return st.dog.customMain && st.dog.custom ? `✍️ "${st.dog.custom}"` : D.PROBLEMS[st.dog.problem].label
  }

  function surveyForm(draft) {
    let page = 0
    const PAGES = 4
    const P = D.PROBLEMS
    const render = () => {
      const head = `<div class="clip-top"><span class="clip-metal"></span></div><div class="sv-head"><span class="sv-tag">행동교정 클리닉 접수</span><span class="sv-page">${page + 1} / ${PAGES}</span></div>`
      let body = ''
      if (page === 0) {
        body = `<h2>우리 강아지를 소개해 주세요</h2>
          <label class="sv-field"><span>이름</span><input id="svName" maxlength="8" value="${esc(draft.name)}" autocomplete="off"></label>
          <div class="sv-label">견종 <small>(고르면 앞의 강아지가 바뀌어요)</small></div>
          <div class="chips">${Object.entries(D.BREEDS).map(([id, b]) => `<button type="button" class="chip ${draft.breed === id ? 'on' : ''}" data-breed="${id}" title="${esc(b.trait || '')}"><span class="chip-dot" style="background:#${b.fur.toString(16).padStart(6, '0')}"></span>${b.label}</button>`).join('')}</div>
          <div class="sv-label">나이</div>
          <div class="chips">${D.AGES.map((a) => `<button type="button" class="chip ${draft.age === a.id ? 'on' : ''}" data-age="${a.id}">${a.label}</button>`).join('')}</div>`
      } else if (page === 1) {
        const C = draft.custom
        const hasC = draft.problems.includes('custom')
        const cname = (id) => (id === 'custom' ? `✍️ ${C.text.length > 12 ? C.text.slice(0, 12) + '…' : C.text}` : `${P[id].icon} ${P[id].short}`)
        body = `<h2>어떤 문제 행동이 있나요?</h2><p class="sv-sub">여러 개 고를 수 있어요. 고르면 강아지가 그 행동을 보여 줘요.</p>
          <div class="prob-list">${Object.entries(P).map(([id, p]) => `<button type="button" class="prob ${draft.problems.includes(id) ? 'on' : ''}" data-problem="${id}"><span class="prob-ico">${p.icon}</span><span class="prob-txt"><b>${p.label}</b><small>${p.desc}</small></span><span class="prob-check">${draft.problems.includes(id) ? '✔' : ''}</span></button>`).join('')}
          ${hasC ? `<button type="button" class="prob on custom" data-problem="custom"><span class="prob-ico">✍️</span><span class="prob-txt"><b>${esc(C.text)}</b><small>직접 적은 고민 · 누르면 빼요</small></span><span class="prob-check">✔</span></button>` : ''}</div>
          <div class="sv-label">✍️ 목록에 없나요? 직접 적어 주세요</div>
          <div class="sv-custom"><input id="svCustom" maxlength="40" placeholder="예) 밤마다 복도 발소리에 짖어요" value="${esc(C.text)}" autocomplete="off"><button type="button" class="btn" data-custom="add">${hasC ? '고쳐 쓰기' : '＋ 추가'}</button></div>
          ${hasC ? `<div class="sv-label">"${esc(C.text)}"는 어떤 유형과 가장 비슷한가요? <small>${C.auto ? '(적은 내용을 보고 골라 봤어요. 다르면 바꿔 주세요)' : '(골라 주시면 그 유형의 훈련으로 도와 드려요)'}</small></div>
          <div class="chips">${Object.entries(P).map(([id, p]) => `<button type="button" class="chip ${C.as === id ? 'on' : ''}" data-as="${id}">${p.icon} ${p.short}</button>`).join('')}</div>` : ''}
          ${draft.problems.length > 1 ? `<div class="sv-label">그중 가장 큰 고민은?</div><div class="chips">${draft.problems.map((id) => `<button type="button" class="chip ${draft.main === id ? 'on' : ''}" data-main="${id}">${esc(cname(id))}</button>`).join('')}</div>` : ''}`
      } else if (page === 2) {
        body = `<h2>조금 더 자세히 알려 주세요</h2>${D.QUESTIONS.map((q) => `<div class="sv-q"><div class="sv-label">${esc(q.q)}</div><div class="chips">${q.options.map((o) => `<button type="button" class="chip ${draft.answers[q.id] === o.id ? 'on' : ''}" data-q="${q.id}" data-o="${o.id}">${esc(o.label)}</button>`).join('')}</div></div>`).join('')}`
      } else {
        const ans = D.QUESTIONS.map((q) => `<li><span>${esc(q.q)}</span><b>${esc(q.options.find((o) => o.id === draft.answers[q.id]).label)}</b></li>`).join('')
        const rs = resolveDraft(draft)
        const sev = R.severity({ problem: rs.problem, age: draft.age, extra: rs.extra }, draft.answers)
        const named = (id) => (id === 'custom' ? `✍️ "${esc(draft.custom.text)}" <small>(${P[draft.custom.as].short} 유형)</small>` : `${P[id].icon} ${P[id].label}`)
        body = `<h2>이대로 접수할까요?</h2>
          <ul class="sv-sum"><li><span>이름</span><b>${esc(draft.name)}</b></li><li><span>견종 · 나이</span><b>${D.BREEDS[draft.breed].label} · ${D.AGES.find((a) => a.id === draft.age).label}</b></li>
          <li><span>가장 큰 고민</span><b>${named(draft.main)}</b></li>
          ${draft.problems.length > 1 ? `<li><span>함께 있는 고민</span><b>${draft.problems.filter((p) => p !== draft.main).map((p) => (p === 'custom' ? '✍️ ' + esc(draft.custom.text) : P[p].short)).join(', ')}</b></li>` : ''}${ans}
          <li><span>예상 심각도</span><b>${R.severityLabel(sev)} · 숙제 약 ${R.homeworkDays(sev)}일</b></li></ul>`
      }
      const ready = page === 0 ? draft.name.trim().length > 0 : page === 1 ? !!draft.main && (!draft.problems.includes('custom') || !!draft.custom.as) : page === 2 ? D.QUESTIONS.every((q) => draft.answers[q.id]) : true
      const nav = `<div class="sv-nav">${page ? '<button type="button" class="btn" data-nav="prev">◀ 이전</button>' : '<span></span>'}
        ${page < PAGES - 1 ? `<button type="button" class="btn btn-honey" data-nav="next" ${ready ? '' : 'disabled'}>다음 ▶</button>` : '<button type="button" class="btn btn-rose" data-nav="submit">📮 접수하기</button>'}</div>`
      U.showPanel('survey', head + `<div class="sv-body">${body}</div>` + nav)
      const cin = $('svCustom')
      if (cin) cin.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('panel').querySelector('[data-custom=add]').click() } }
      const name = $('svName')
      if (name) name.oninput = () => {
        draft.name = name.value.replace(/[<>{}]/g, '').trim()
        $('panel').querySelector('[data-nav=next]').disabled = !draft.name
      }
    }
    return U.gate((done) => {
      render()
      $('panel').onclick = (e) => {
        const b = e.target.closest('button')
        if (!b || b.disabled) return
        sfx.click()
        if (b.dataset.breed) {
          draft.breed = b.dataset.breed
          dog.setBreed(draft.breed, draft.age)
          fx.emote(dog.emoteAnchor, 'love')
        } else if (b.dataset.age) { draft.age = b.dataset.age; dog.setBreed(draft.breed, draft.age) }
        else if (b.dataset.problem) {
          const id = b.dataset.problem
          draft.problems = draft.problems.includes(id) ? draft.problems.filter((p) => p !== id) : [...draft.problems, id]
          if (!draft.problems.includes(draft.main)) draft.main = null
          if (draft.problems.length === 1) draft.main = draft.problems[0]
        } else if (b.dataset.custom) {
          // 직접 적은 고민을 목록에 넣고, 적은 낱말로 가장 비슷한 유형을 추천한다
          const text = R.cleanCustom($('svCustom').value)
          if (!text) { U.toast('고민을 한 줄로 적어 주세요 ✍️', 1300); return }
          const guess = R.classify(text)
          draft.custom = { text, as: guess, auto: !!guess }
          if (!draft.problems.includes('custom')) draft.problems = [...draft.problems, 'custom']
          if (draft.problems.length === 1) draft.main = 'custom'
          if (guess) { dog.setBreed(draft.breed, draft.age); fx.emote(dog.emoteAnchor, 'curious') }
        } else if (b.dataset.as) { draft.custom.as = b.dataset.as; draft.custom.auto = false }
        else if (b.dataset.main) draft.main = b.dataset.main
        else if (b.dataset.q) draft.answers[b.dataset.q] = b.dataset.o
        else if (b.dataset.nav === 'prev') page -= 1
        else if (b.dataset.nav === 'next') page += 1
        else if (b.dataset.nav === 'submit') { $('panel').onclick = null; return done(draft) }
        render()
      }
    })
  }

  /* =========================================================
     [Phase 2] 3D 다각도 관찰 카메라
     ========================================================= */
  const TONE_MOOD = { good: 'warm', ok: 'normal', warn: 'concern', bad: 'serious' }
  const TONE_LABEL = { good: '좋아요', ok: '관찰 중', warn: '주의', bad: '문제 행동' }
  const cc = { cam: null, beat: null, idx: -1, clock: null, sec: 0, beats: [], onCam: null }

  function setCctv(on) {
    $('cctv').hidden = !on
    $('scene3d').classList.toggle('cctv', on)
    $('app').dataset.mode = on ? 'cctv' : 'world'
    if (!on) { OBS.cancel(); clearInterval(cc.clock); W.useCamera('fp') }
  }
  function ccSwitch(cam) {
    if (cc.cam === cam) return
    OBS.cancel() // 클로즈업 중에 앵글을 바꾸면 즉시 원래 앵글로 돌려놓는다
    cc.cam = cam
    W.useCamera(cam)
    $('ccCam').textContent = D.CAMS.find((c) => c.id === cam).name
    $('ccCams').querySelectorAll('button').forEach((b) => {
      b.classList.toggle('on', b.dataset.cam === cam)
      if (b.dataset.cam === cam) b.classList.remove('alert')
    })
    const g = $('ccGlitch')
    g.classList.remove('go')
    void g.offsetWidth
    g.classList.add('go')
    sfx.tick()
    ccPaint()
  }
  function ccPaint() {
    const b = cc.beat
    const live = b && b.cam === cc.cam
    $('ccCap').textContent = live ? (b.extraOf ? '[다른 날] ' : '') + F(b.cap) : ''
    const tone = $('ccTone')
    tone.hidden = !live
    if (live) { tone.className = 'cc-tone t-' + b.tone; tone.textContent = TONE_LABEL[b.tone] }
  }
  function ccClock(t) {
    clearInterval(cc.clock)
    cc.sec = 0
    const draw = () => { $('ccTime').textContent = `${t}:${String(cc.sec).padStart(2, '0')}`; cc.sec = (cc.sec + 1) % 60 }
    draw()
    cc.clock = setInterval(draw, 1000)
  }
  function ccCount() { $('ccCount').textContent = `📌 ${S.caught.length} / ${cc.beats.filter((b) => b.signal).length}` }
  function ccCatch() {
    if ($('cctv').hidden || !cc.beat) return
    const res = cc.beat.cam === cc.cam ? R.catchSignal(S, cc.idx, cc.beat) : { ok: false }
    if (res.ok) {
      sfx.good()
      fx.emote(dog.emoteAnchor, 'star', { size: 0.45 })
      U.toast(`<b>📌 신호 포착</b> ${esc(cc.beat.signal)}`)
      U.renderGauges(res.delta)
      ccCount()
      save()
    } else if (res.dup) U.toast('이미 포착한 장면이에요.')
    else { sfx.bad(); U.toast('음… 지금 화면에선 문제 신호가 안 보여요.', 1500) }
  }
  $('ccCatch').addEventListener('click', ccCatch)
  $('ccCams').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cam]')
    if (!b) return
    ccSwitch(b.dataset.cam)
    if (cc.onCam) cc.onCam(b.dataset.cam)
  })

  async function phaseCCTV() {
    S.g = { ...S.snap }
    S.caught = []
    cc.beats = R.cctvBeats(S)
    cc.beat = null
    cc.idx = -1
    cc.cam = null
    await U.wipe('cctv', () => {
      resetWorld()
      dog.setBreed(S.dog.breed, S.dog.age)
      setCctv(true)
      $('ccCams').innerHTML = D.CAMS.map((c, i) => `<button type="button" data-cam="${c.id}"><span class="cam-n">${i + 1}</span>${c.name.split(' · ')[1]}<i class="cam-alert">● 움직임</i></button>`).join('')
      const now = new Date()
      $('ccDate').textContent = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
      ccSwitch(cc.beats[0].cam)
      ccCount()
      ccClock('08:00')
      DR.ACTS.napRug()
      U.renderGauges()
    })
    await U.say(D.LINES.cctvIntro)
    if (S.dog.custom) {
      const as = D.PROBLEMS[S.dog.customAs || S.dog.problem]
      await U.say([{ who: 'trainer', mood: 'thinking', text: `직접 적어 주신 "${S.dog.custom}" 고민도 꼼꼼히 읽었어요. '${as.short}' 유형과 비슷해서, 그 부분을 중심으로 같이 살펴볼게요.` }])
    }

    for (let i = 0; i < cc.beats.length; i++) {
      const b = cc.beats[i]
      cc.idx = i
      if (cc.cam !== b.cam) {
        // 다른 카메라에 움직임이 잡히면 버튼이 깜빡인다. 직접 눌러 앵글을 바꾸거나, 잠시 뒤 자동 전환
        cc.beat = null
        ccPaint()
        $('ccCams').querySelector(`[data-cam="${b.cam}"]`).classList.add('alert')
        U.showLine({ who: 'trainer', mood: 'thinking', text: `${D.CAMS.find((c) => c.id === b.cam).name} 쪽에서 움직임이 잡혔어요. 앵글을 바꿔 볼까요?` }, { hold: true })
        await Promise.race([U.gate((done) => { cc.onCam = (cam) => cam === b.cam && done() }), wait(4500)])
        cc.onCam = null
        ccSwitch(b.cam)
      }
      cc.beat = b
      ccClock(b.t)
      ccPaint()
      U.hideDialog()
      const act = DR.ACTS[b.act] || DR.ACTS.napRug
      const actP = act(b, S)
      await wait(1700)
      // 문제 행동이 나오면 클로즈업 + 슬로우 + 리플레이 (자동 테스트 ?fast 에서는 건너뛴다)
      const obs = !U.FAST && (b.signal || b.tone === 'bad')
        ? OBS.observe({ cam: cc.cam, beat: b, text: null, run: () => act(b, S), first: actP })
        : null
      await U.say([{ who: 'trainer', mood: TONE_MOOD[b.tone], text: b.say }])
      await Promise.race([hold(actP), wait(2000)])
      if (obs) await obs // 관찰이 끝나 원래 앵글로 돌아온 뒤 다음 장면으로
      if (b.signal && !S.caught.includes(i)) U.toast(`놓친 신호: <b>${esc(b.signal)}</b>`, 2000)
    }

    clearInterval(cc.clock)
    cc.beat = null
    ccPaint()
    await U.say(D.LINES.cctvOutro)
    const P = D.PROBLEMS[S.dog.problem]
    const causes = [...P.causes]
    const rc = (D.RESPONSE[S.answers.response] || {}).cause
    if (rc) causes.push(rc)
    U.showPanel('board', `<div class="board-head">🔎 원인 분석 보드</div>
      <div class="board-sub">${esc(F('{name}'))} · ${esc(problemLabel())}${S.dog.extra.length ? ` 외 ${S.dog.extra.length}개` : ''}</div>
      <ol class="causes">${causes.map((c) => `<li>${esc(F(c))}</li>`).join('')}</ol>
      <div class="board-foot">📌 포착한 신호 ${S.caught.length}개 · 심각도 <b>${R.severityLabel(S.sev)}</b></div>
      <div class="board-guide">${U.guideLink(D.GUIDE[S.dog.problem], '📘 이 문제 행동 가이드 읽기')}</div>`)
    await U.say([{ who: 'trainer', mood: 'thinking', text: '보호자님이 직접 포착하신 장면들이 이 원인들을 말해 주고 있어요.' }])
    await U.say(D.LINES.cctvVisit)
    U.hidePanel()
    S.phase = 'visit'
    S.snap = { ...S.g }
    save()
  }

  /* =========================================================
     현관문 손잡이: 클릭(레이캐스트) · Enter · 안내 버튼
     ========================================================= */
  let knobWait = null
  const KNOB_REACH = 1.9
  const nearKnob = () => W.player.pos.distanceTo(W.knob.getWorldPosition(new T.Vector3()).setY(W.EYE)) < KNOB_REACH
  // 결과: 'walk'(직접 걸어와서 엶) | 'auto'(바로 열기 버튼·Enter)
  function waitKnob() {
    U.hint('🚪 현관까지 직접 걸어가서 <kbd>E</kbd> 또는 손잡이 클릭 · <button type="button" class="hint-btn small" id="knobBtn">바로 열기 <kbd>Enter</kbd></button>')
    $('app').dataset.await = 'knob'
    player.setGuide(V3(0.36, 1.0, -5.9), '🚪 현관')
    return U.gate((done) => {
      const finish = (how) => {
        knobWait = null
        U.keyAction = null
        delete $('app').dataset.await
        U.hint('')
        player.setGuide(null)
        W.knobMat.emissive.setHex(0x000000)
        done(how)
      }
      knobWait = (how) => {
        if (how === 'auto' || nearKnob()) return finish(nearKnob() ? 'walk' : 'auto')
        U.toast('조금 더 가까이 가야 손잡이에 손이 닿아요. 화살표를 따라가세요!', 1600)
      }
      U.keyAction = () => knobWait('auto')
      $('knobBtn').onclick = () => knobWait('auto')
    })
  }
  W.add((dt, t) => { if (knobWait) W.knobMat.emissive.setRGB(0.5 + Math.sin(t * 6) * 0.3, 0.4 + Math.sin(t * 6) * 0.25, 0) })

  async function openDoorFirstPerson() {
    const how = await waitKnob()
    // 바로 열기: 현관 앞까지 자동으로 걸어간다
    if (how === 'auto') await hold(W.walkTo(V(-0.25, -3.35), { speed: 1.8, look: V3(0, 1.0, -6) }))
    W.lookAt(V3(0.2, 1.1, -6))
    hands.reach(W.knob.getWorldPosition(new T.Vector3()))
    sfx.latch()
    await hold(W.wait(0.35))
    DR.door(true)
    await hold(W.wait(0.4))
    hands.setPose('rest')
    await hold(W.wait(0.5))
  }

  /* ---------- 상호작용(E) · 손짓(Space/1~4) ---------- */
  function interact() {
    if (knobWait) return knobWait('walk')
    if (sandbox.isOn()) return sandbox.act('pet')
    gesture('pet')
  }
  // 손짓: 이동 중에도 언제든. 강아지는 가까이 있고 연출 중이 아닐 때만 반응한다
  let gestureT = 0
  function gesture(kind) {
    if (!player.enabled || W.player.scripted || !$('skill').hidden || W.active !== W.fpCam) return
    const now = performance.now()
    if (now - gestureT < 350) return
    gestureT = now
    const near = dog.root.visible && W.player.pos.distanceTo(dog.root.position.clone().setY(W.EYE)) < 2.6
    const free = near && !dog.move && !dog.carry
    const back = (ms) => setTimeout(() => { if (hands.pose === kind || hands.pose === 'pet' || hands.pose === 'clicker') hands.setPose(leash.from ? 'leash' : 'rest') }, ms)
    if (kind === 'palm') {
      hands.setPose('palm')
      sfx.whoosh()
      if (free) { dog.setPose('sit', 'calm').lookAt(W.fpCam); fx.emote(dog.emoteAnchor, 'curious', { particles: false }) }
      back(900)
    } else if (kind === 'leash') {
      if (leash.from) {
        // 짧게 당겼다 놓기 (텐션 체크)
        const L0 = leash.length
        leash.length = Math.max(0.9, L0 - 0.8)
        sfx.whoosh()
        setTimeout(() => (leash.length = L0), 500)
        if (free) dog.lookAt(W.fpCam)
      } else { hands.setPose('leash'); back(700) }
    } else if (kind === 'treat') {
      hands.setPose('clicker')
      hands.press()
      if (free) { dog.setPose('sit', 'happy'); fx.emote(dog.emoteAnchor, 'love'); setTimeout(() => sfx.crunch(), 250) }
      back(800)
    } else if (kind === 'pet') {
      if (!near || W.player.pos.distanceTo(dog.headWorld()) > 1.5) return U.toast('강아지 가까이 가서 쓰다듬어 주세요 🤚', 1300)
      hands.reach(dog.headWorld().add(V3(0, -0.12, 0)), 'pet')
      hands.pet(true)
      if (free) dog.setPose('sit', 'happy')
      fx.emote(dog.emoteAnchor, 'love')
      sfx.good()
      setTimeout(() => { hands.pet(false); if (hands.pose === 'pet') hands.setPose(leash.from ? 'leash' : 'rest') }, 1300)
    }
  }
  document.addEventListener('keydown', (e) => {
    if (isField(e.target) || e.repeat || e.defaultPrevented) return
    if (U.advance || U.keyAction || $('choices').classList.contains('show') || !$('title').hidden || !$('modal').hidden) return
    if (!$('cctv').hidden) return
    const map = { ' ': 'palm', 1: 'palm', 2: 'leash', 3: 'treat', 4: 'pet' }
    if (map[e.key]) { e.preventDefault(); gesture(map[e.key]) }
  })
  $('controls').addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]')
    if (b) gesture(b.dataset.g)
  })
  $('viewBtn').addEventListener('click', () => player.toggleView())

  /* ---------- 휴대폰: 지금 누르면 반응하는 버튼만 또렷하게 (touchFocus) ----------
     손짓 버튼은 gesture()가 실제로 반응하는 조건과 같게 판단한다: 대사·패널·실습 중이거나 강아지가 멀면 흐리게.
     🖐 버튼은 현관문 앞에서는 「문 열기」로 깜빡이고, 강아지 곁에서는 「쓰다듬기」로 켜진다. */
  let touchFocusT = 0
  W.add((dt) => {
    if (!document.documentElement.classList.contains('touch')) return
    touchFocusT -= dt
    if (touchFocusT > 0) return
    touchFocusT = 0.15
    const busy = !player.enabled || W.player.scripted || W.active !== W.fpCam || !$('skill').hidden || !$('dialog').hidden || !$('panel').hidden || !$('modal').hidden || $('choices').classList.contains('show')
    const near = dog.root.visible && W.player.pos.distanceTo(dog.root.position.clone().setY(W.EYE)) < 2.6
    const petNear = near && W.player.pos.distanceTo(dog.headWorld()) < 1.5
    const ok = { palm: !busy && near, treat: !busy && near, leash: !busy && !!leash.from, pet: !busy && petNear }
    $('controls').querySelectorAll('[data-g]').forEach((b) => {
      const k = !!ok[b.dataset.g]
      b.classList.toggle('on', k)
      b.classList.toggle('dim', !k)
    })
    const e = player.pad && player.pad.querySelector('.tp-e')
    if (e) {
      const door = !!knobWait
      e.classList.toggle('on', door)
      e.classList.toggle('dim', !door && !(!busy && petNear))
      const lbl = e.querySelector('.tp-lbl')
      const txt = door ? '문 열기' : '쓰다듬기'
      if (lbl && lbl.textContent !== txt) lbl.textContent = txt
    }
  })

  /* =========================================================
     [Phase 3] 훈련사 가정 방문 & 1인칭 현장 솔루션
     ========================================================= */
  async function phaseVisit() {
    S.g = { ...S.snap }
    S.lessons = []
    const P = D.PROBLEMS[S.dog.problem]
    await U.wipe('visit', () => {
      resetWorld()
      dog.setBreed(S.dog.breed, S.dog.age)
      goSpot('living', { dogPose: 'down', mood: 'sleepy', coach: false })
      dog.place(-0.6, 0.6, 0.4)
      U.renderGauges()
    })
    if (S.example) await U.say([{ who: 'sys', text: '처음이니까 예시 강아지 「보리」로 바로 해 볼게요. 보리는 초인종만 울리면 현관으로 달려가 짖는 아이예요. 오늘은 훈련사가 집에 오기로 한 날!' }])
    else await U.say([{ who: 'sys', text: '며칠 뒤, 훈련사가 방문하기로 한 날.' }])
    DR.ring()
    dog.setPose('alert', 'angry')
    fx.emote(dog.emoteAnchor, 'alert')
    const barky = P.door.react === 'barkCharge'
    if (barky) dog.bark(2)
    const toDoor = dog.moveTo(V(0.2, -3.95), { max: barky ? 3 : 1.6, accel: 5 })
    await U.say([{ who: 'sys', text: '딩동—! 초인종이 울리자 {name:이/가} 벌떡 일어나 현관으로 향해요. WASD로 직접 현관까지 걸어가 보세요.' }])
    U.hideDialog()
    trainer.show(true).place(0, -7.3, 0).setPose('idle').setMood('warm')
    toDoor.then(() => { dog.faceTo(V(0, -6)); dog.setPose('alert', ['alone', 'jump', 'mouthing'].includes(S.dog.problem) ? 'excited' : 'angry') })
    await openDoorFirstPerson()
    await U.say([{ who: 'trainer', mood: 'warm', text: '안녕하세요, 보호자님! 한결입니—' }])
    // 문이 열리자마자 돌발 상황
    const react = DR.doorReact(P.door.react)
    W.shake(0.03)
    await U.say([{ who: 'sys', text: P.door.cap }])
    await hold(Promise.race([react, W.wait(2)]))
    // 훈련사의 제지 시범 (대사 중 act가 있으면 그 연출이 끝난 뒤 넘어간다)
    for (const l of P.door.block) {
      if (l.act) {
        const p = DR[l.act]()
        await U.showLine(l)
        await hold(p)
      } else await U.showLine(l)
    }
    U.toast(`<b>🛡 시범으로 배운 기술</b> ${esc(P.door.technique)}`)
    // 훈련사가 정면을 보고 걸어 들어온다. 앉아 있는 강아지 곁은 천천히 비켜 지나가고, 들어온 뒤 문을 닫는다
    trainer.setPose('idle').setMood('normal')
    await hold(DR.careful(trainer, [V(0.92, -3.78)], { max: 1.0, clear: 0.75, face: W.player.pos }))
    DR.door(false)
    if (dog.carry) dog.drop(W.house)

    for (let i = 0; i < P.lessons.length; i++) await runLesson(i, P.lessons[i])

    await U.wipe(null, () => {
      leash.detach()
      other.root.visible = false
      hands.setPose('hidden')
      goSpot('living', { dogPose: 'sit', mood: 'happy' })
      trainer.setMood('warm')
    })
    await U.say(D.LINES.homeworkGive)
    S.days = R.homeworkDays(S.sev)
    await U.say([{ who: 'trainer', mood: 'serious', text: `{name}의 상태를 보면 ${S.days}일이 필요해요. 그동안 매일 할 숙제를 드릴게요.` }])
    await homeworkCard()
    await U.say(D.LINES.homeworkStart)
    U.hidePanel()
    S.phase = 'homework'
    R.startHomework(S, S.days)
    S.snap = { ...S.g }
    save()
  }

  async function runLesson(i, L) {
    // 장면 준비
    const where = L.scene
    const needPark = where === 'park'
    if (needPark !== (W.location === 'park') || (where !== 'park' && L.game !== 'block')) {
      await U.wipe(null, () => {
        if (needPark) { parkSpot(); hands.setPose('leash'); leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 2.1) }
        else { leash.detach(); goSpot(where, { dogPose: 'sit', mood: L.game === 'palm' ? 'excited' : 'calm' }) }
      })
    }
    if (L.game === 'block') {
      await U.wipe(null, () => {
        goSpot('entry', { dogPose: 'sit' })
        trainer.place(-1.25, -4.2, 0).faceTo(V(0, 0), true)
      })
    }
    if (L.type === 'choice') {
      let tries = 0
      for (;;) {
        tries += 1
        U.showLine({ who: 'trainer', mood: 'normal', text: L.ask }, { hold: true })
        const o = await U.choose(L.options)
        if (o.ok) {
          sfx.good()
          fx.emote(dog.emoteAnchor, 'love')
          dog.setMood('happy')
          await U.say([{ who: 'trainer', mood: 'warm', text: o.fb }])
          break
        }
        sfx.bad()
        fx.emote(dog.emoteAnchor, 'anxious')
        dog.setMood('anxious')
        await U.say([{ who: 'trainer', mood: 'concern', text: o.fb + ' 다시 골라 볼까요?' }])
      }
      U.renderGauges(R.applyLesson(S, i, { tries }))
    } else {
      U.showLine({ who: 'trainer', mood: 'serious', text: L.ask }, { hold: true })
      const game = MG[L.game]
      const grade = await hold(L.game === 'clicker' ? game(L.target) : game())
      if (L.game === 'leash') hands.setPose('leash')
      dog.setMood(grade === 'miss' ? 'calm' : 'happy')
      await U.say([{
        who: 'trainer', mood: grade === 'miss' ? 'normal' : 'warm',
        text: grade === 'perfect' ? '완벽해요! ' + L.success : grade === 'good' ? '좋아요! ' + L.success : '처음엔 다들 어려워요. 숙제하면서 몸에 익히면 돼요.',
      }])
      U.renderGauges(R.applyLesson(S, i, { grade }))
    }
    save()
  }

  function homeworkCard() {
    const P = D.PROBLEMS[S.dog.problem]
    U.showPanel('hw-card', `<div class="hw-card-head">📋 ${esc(F('{name}'))}의 훈련 숙제</div>
      <div class="hw-days"><b>${S.days}</b><span>일</span></div>
      <div class="hw-sev">심각도 · ${R.severityLabel(S.sev)}</div>
      <ol class="hw-tasks">${P.homework.tasks.map((t) => `<li>${esc(F(t))}</li>`).join('')}</ol>
      <button type="button" class="btn btn-honey" data-hw="accept">✍️ 숙제 받기</button>`)
    return U.gate((done) => {
      $('panel').onclick = (e) => {
        const b = e.target.closest('[data-hw=accept]')
        if (!b) return
        $('panel').onclick = null
        b.outerHTML = '<div class="stamp small">약속!</div>'
        sfx.good()
        done()
      }
    })
  }

  /* =========================================================
     [Phase 4] 맞춤형 훈련 숙제 (일차 진행 · 건너뛰기 타임랩스)
     ========================================================= */
  function moodByProgress() {
    const p = S.g.progress
    return S.g.stress > 60 ? 'anxious' : p < 40 ? 'curious' : p < 70 ? 'happy' : 'calm'
  }
  // 숙제 하나를 체크할 때 3D로 짧게 반복 훈련을 보여 준다
  let taskTok = 0
  async function taskAnim(kind) {
    const tok = ++taskTok
    const alive = () => tok === taskTok
    const home = W.player.pos
    const front = V(home.x - 0.45, home.z - 1.1)
    dog.lookAt(null)
    if (kind === 'kennel') {
      dog.setPose('stand', 'calm')
      await dog.moveTo([V(2.6, 2.6), V(3.7, 2.9)], { max: 1.2 })
      if (!alive()) return
      dog.setPose('down', 'calm')
      hands.press()
    } else if (kind === 'eat') {
      await dog.moveTo(V(-1.25, 2.85), { max: 1.2, face: V(-1.25, 3.4) })
      if (!alive()) return
      dog.setPose('eat', 'happy')
    } else if (kind === 'walk' || kind === 'sniff') {
      dog.setPose(kind === 'sniff' ? 'sniff' : 'stand', 'happy')
      await dog.moveTo([V(-1.5, 1.8), V(-0.4, 0.4)], { max: 1.3 })
    } else {
      dog.setPose('stand', 'excited')
      await dog.moveTo(front, { max: 1.5, face: home })
      if (!alive()) return
      if (kind === 'block') { hands.setPose('block'); W.shake(0.015) }
      if (kind === 'drop') { dog.hold(W.toy); await W.wait(0.6); hands.setPose('treat'); dog.drop(W.house) }
      if (kind === 'treat') hands.setPose('treat')
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      if (kind === 'sit' || kind === 'look') { hands.setPose('clicker'); hands.press() }
    }
    if (!alive()) return
    // 보상 스케줄: 처음엔 매번 간식 → 가끔 간식 → 칭찬·생활 보상
    const plan = R.rewardPlan(S.hw.day, S.hw.days)
    rewardN++
    if (plan.id === 'every' || (plan.id === 'some' && rewardN % 2 === 1)) {
      hands.setPose('treat')
      sfx.crunch()
      fx.emote(dog.emoteAnchor, 'love')
    } else {
      hands.setPose('palm')
      sfx.ok()
      fx.emote(dog.emoteAnchor, 'star', { particles: false })
      U.toast(plan.id === 'some' ? '🎲 이번엔 간식 대신 <b>"옳지~!"</b> 칭찬만' : '💬 <b>"옳지, 잘했어!"</b> 칭찬과 쓰다듬기로 보상', 1300)
    }
    await W.wait(0.9)
    if (alive()) hands.setPose('rest')
  }
  let rewardN = 0

  function calendarHTML() {
    const hw = S.hw
    return `<div class="cal">${Array.from({ length: hw.days }, (_, i) => {
      const d = i + 1
      const log = hw.log[i]
      const cls = log ? `done d${log.done}` : d === hw.day ? 'today' : ''
      return `<span class="cal-d ${cls}" data-day="${d}"><i>${d}</i>${log ? `<b>${['😢', '🐾', '🐾', '⭐'][log.done]}</b>` : ''}</span>`
    }).join('')}</div>`
  }
  function homeworkPanel(checked) {
    const hw = S.hw
    const P = D.PROBLEMS[S.dog.problem]
    U.showPanel('notebook', `<div class="nb-head"><span class="nb-title">📅 훈련 숙제${S.round > 1 ? ' · 추가' : ''}</span><span class="nb-day">Day <b>${hw.day}</b> / ${hw.days}</span></div>
      ${calendarHTML()}
      ${(() => { const pl = R.rewardPlan(hw.day, hw.days); return `<div class="nb-plan" data-plan="${pl.id}"><span>${pl.icon}</span><div><b>오늘의 보상: ${pl.label}</b> <small>간식 ${pl.ratio}%</small><p>${pl.sub}</p></div></div>` })()}
      ${(() => { const tw = R.hwTwist(S.dog.problem, hw.day, (S.dog.name || '') + S.round); return tw ? `<div class="nb-twist" data-twist="${tw.id}"><span>${tw.icon}</span><div><b>오늘의 변수: ${esc(tw.title)}</b> ${esc(F(tw.text))}<p>💡 ${esc(F(tw.tip))}</p></div></div>` : '' })()}
      <div class="nb-sub">오늘의 숙제 <small>(누르면 3D로 연습해요)</small></div>
      <div class="tasks">${P.homework.tasks.map((t, i) => `<button type="button" class="task ${checked[i] ? 'on' : ''}" data-task="${i}"><span class="box">${checked[i] ? '✔' : ''}</span>${esc(F(t))}</button>`).join('')}</div>
      <div class="nb-nav">
        <button type="button" class="btn btn-ghost" data-hw="skip">⚡ 숙제 기간 건너뛰기</button>
        <button type="button" class="btn btn-honey" data-hw="finish">🌙 하루 마치기</button>
      </div>`)
  }
  function homeworkAction() {
    const checked = [false, false, false]
    homeworkPanel(checked)
    const anim = D.PROBLEMS[S.dog.problem].homework.anim
    return U.gate((done) => {
      $('panel').onclick = (e) => {
        const t = e.target.closest('[data-task]')
        if (t) {
          const i = +t.dataset.task
          checked[i] = !checked[i]
          sfx[checked[i] ? 'ok' : 'click']()
          if (checked[i]) taskAnim(anim[i])
          t.classList.toggle('on', checked[i])
          t.querySelector('.box').textContent = checked[i] ? '✔' : ''
          return
        }
        const b = e.target.closest('[data-hw]')
        if (!b) return
        $('panel').onclick = null
        sfx.click()
        done(b.dataset.hw === 'finish' ? { type: 'finish', done: checked.filter(Boolean).length } : { type: 'skip' })
      }
    })
  }

  // 창밖이 밤이 됐다가 다시 아침이 된다
  async function nightCycle(day, fast) {
    const n = $('night')
    n.innerHTML = `<div class="night-card">🌙 Day ${day}</div>`
    n.classList.add('on')
    await hold(W.tween(fast ? 0.12 : 0.9, (t, e) => W.setDay(1 - e)))
    if (!fast) await wait(350)
    n.innerHTML = `<div class="night-card">☀️ Day ${day + 1}</div>`
    await hold(W.tween(fast ? 0.12 : 0.8, (t, e) => W.setDay(e)))
    n.classList.remove('on')
  }

  async function runEvent() {
    const ev = D.PROBLEMS[S.dog.problem].homework.event
    U.hidePanel()
    const pr = S.dog.problem
    dog.setPose(ev.pose || (pr === 'guard' ? 'crouch' : pr === 'alone' ? 'howl' : 'rear'), ev.mood || (pr === 'alone' ? 'anxious' : 'angry'))
    fx.emote(dog.emoteAnchor, ev.emo || (pr === 'alone' ? 'anxious' : 'angry'))
    W.shake(0.03)
    U.toast('<b>⚠️ 고비가 찾아왔어요!</b>')
    U.showLine({ who: 'sys', text: `⚠️ Day ${S.hw.day} · ${ev.text}` }, { hold: true })
    const o = await U.choose(ev.options)
    const res = R.resolveEvent(S, o.id)
    ;(res.ok ? sfx.good : sfx.bad)()
    U.renderGauges(res.delta)
    dog.setPose('sit', res.ok ? 'happy' : 'anxious')
    fx.emote(dog.emoteAnchor, res.ok ? 'love' : 'anxious')
    await U.say([{ who: 'trainer', mood: res.ok ? 'warm' : 'concern', text: '💬 ' + res.fb }])
    U.hideDialog()
    save()
  }

  async function skipFlow() {
    const left = S.hw.days - S.hw.day + 1
    const m = U.modal(`<h3>⚡ 숙제 기간 건너뛰기</h3>
      <p>남은 <b>${left}일</b>을 타임랩스로 빠르게 진행할게요.<br>그동안 숙제는 어떻게 했나요?</p>
      <div class="rate-list">
        <button type="button" class="rate" data-rate="1"><b>💯 매일 성실히</b><small>이행률 100%</small></button>
        <button type="button" class="rate" data-rate="0.7"><b>🙂 대체로 꾸준히</b><small>이행률 70% · 기본</small></button>
        <button type="button" class="rate" data-rate="0.4"><b>😅 생각날 때만</b><small>이행률 40%</small></button>
      </div>
      <button type="button" class="btn btn-ghost" data-rate="cancel">취소하고 하루씩 할래요</button>`)
    const pick = await U.gate((done) => {
      m.onclick = (e) => {
        const b = e.target.closest('[data-rate]')
        if (!b) return
        m.onclick = null
        sfx.click()
        done(b.dataset.rate)
      }
    })
    U.closeModal()
    if (pick === 'cancel') return false

    const rate = +pick
    const from = S.hw.day
    const before = { ...S.g }
    const days = R.skipRemaining(S, rate)
    save()
    // 타임랩스: 창밖이 낮↔밤으로 빠르게 바뀌며 달력에 도장이 찍힌다
    const real = S.hw
    const shown = { ...real, day: from, log: real.log.slice(0, from - 1) }
    setS(Object.assign(S, { hw: shown }))
    homeworkPanel([false, false, false])
    $('panel').classList.add('ff')
    $('night').classList.add('ff')
    const per = Math.max(0.08, Math.min(0.35, 5 / days.length))
    for (const d of days) {
      shown.log.push(d)
      shown.day = d.day + 1
      const cell = $('panel').querySelector(`.cal-d[data-day="${d.day}"]`)
      if (cell) { cell.className = `cal-d done d${d.done} stamp-in`; cell.innerHTML = `<i>${d.day}</i><b>${['😢', '🐾', '🐾', '⭐'][d.done]}</b>` }
      const db = $('panel').querySelector('.nb-day b')
      if (db) db.textContent = Math.min(d.day, real.days)
      dog.setPose(['sit', 'down', 'stand'][d.day % 3], d.done ? 'happy' : 'calm')
      sfx.tick()
      await hold(W.tween(per, (t) => W.setDay(0.5 + Math.cos(t * Math.PI * 2) * 0.5)))
    }
    W.setDay(1)
    $('night').classList.remove('ff')
    S.hw = real
    U.renderGauges({ bond: S.g.bond - before.bond, progress: S.g.progress - before.progress, stress: S.g.stress - before.stress })
    dog.setPose('sit', moodByProgress())
    sfx.fanfare()
    const m2 = U.modal(`<h3>📒 ${days.length}일 요약</h3>
      <ul class="sum-list">
        <li><span>숙제 이행률</span><b>${R.compliance(S)}%</b></li>
        <li><span>⭐ 교정도</span><b>${Math.round(before.progress)} → ${Math.round(S.g.progress)}</b></li>
        <li><span>❤️ 호감도</span><b>${Math.round(before.bond)} → ${Math.round(S.g.bond)}</b></li>
        <li><span>💧 스트레스</span><b>${Math.round(before.stress)} → ${Math.round(S.g.stress)}</b></li>
        ${S.hw.event ? `<li><span>중간 고비</span><b>${S.hw.event.ok ? '잘 넘겼어요 ✔' : '한 번 흔들렸어요'}</b></li>` : ''}
      </ul>
      <p class="diary">📔 ${esc(days[days.length - 1].diary)}</p>
      <button type="button" class="btn btn-honey" data-hw="next">🏅 최종 점검 받으러 가기</button>`)
    await U.gate((done) => {
      m2.onclick = (e) => {
        if (!e.target.closest('[data-hw=next]')) return
        m2.onclick = null
        sfx.click()
        done()
      }
    })
    U.closeModal()
    return true
  }

  async function phaseHomework() {
    await U.wipe('homework', () => {
      resetWorld()
      dog.setBreed(S.dog.breed, S.dog.age)
      goSpot('living', { dogPose: 'sit', mood: moodByProgress(), coach: false })
      W.placePlayer(V(1.2, 2.6), V3(-0.8, 0.4, 0.9))
      dog.place(-0.6, 0.9, 0.6).faceTo(W.player.pos, true)
      hands.setPose('rest')
      U.renderGauges()
    })
    if (S.hw.day === 1) U.toast(`<b>💬 ${D.TRAINER.name}</b> ${esc(F(S.round > 1 ? '이번 7일이 마지막 고비예요. 같이 끝까지 가 봐요!' : D.MESSAGES.first))}`, 3600)

    FAM.show(true) // 숙제 기간엔 할머니·동생도 거실에 있다
    while (!R.homeworkDone(S)) {
      if (R.eventDue(S)) await runEvent()
      if (FAM.due(S)) { U.hidePanel(); await FAM.homework(S); save() }
      const act = await homeworkAction()
      if (act.type === 'skip') {
        if (await skipFlow()) break
        continue
      }
      const day = S.hw.day
      const { entry, delta } = R.finishDay(S, act.done)
      save()
      U.hidePanel()
      U.renderGauges(delta)
      taskTok++
      hands.setPose('rest')
      await nightCycle(day)
      dog.place(-0.6, 0.9, 0.6).faceTo(W.player.pos, true)
      dog.setPose(act.done ? 'sit' : 'stand', act.done ? moodByProgress() : 'anxious')
      await U.say([{ who: 'sys', text: `📔 Day ${day} · ${entry.diary}` }])
      U.hideDialog()
      if (S.hw.day === S.hw.eventDay + 1 && S.hw.days > 2) U.toast(`<b>💬 ${D.TRAINER.name}</b> ${esc(F(D.MESSAGES.mid))}`, 3400)
      if (S.hw.day === S.hw.days) U.toast(`<b>💬 ${D.TRAINER.name}</b> ${esc(F(D.MESSAGES.last))}`, 3400)
    }
    U.hidePanel()
    S.phase = 'final'
    save()
  }

  /* =========================================================
     [Phase 5] 최종 점검 & 수료증
     ========================================================= */
  async function phaseFinal() {
    const P = D.PROBLEMS[S.dog.problem]
    const ev = R.evaluate(S)
    await U.wipe('final', () => {
      resetWorld()
      dog.setBreed(S.dog.breed, S.dog.age)
      goSpot('living', { dogPose: 'down', mood: 'calm', coach: false })
      dog.place(-0.6, 0.6, 0.4)
      U.renderGauges()
    })
    await U.say([{ who: 'sys', text: '약속한 점검 날. 처음과 같은 자극을 줘 볼 거예요.' }])
    DR.ring()
    trainer.show(true).place(0, -7.3, 0).setMood('warm')
    if (ev.pass) {
      dog.setPose('alert', 'curious').lookAt(W.fpCam)
      fx.emote(dog.emoteAnchor, 'curious')
    } else {
      dog.setPose('lunge', 'angry')
      dog.bark(2)
      dog.moveTo(V(0.2, -4.2), { max: 2.2 })
    }
    await U.say([{ who: 'sys', text: ev.pass ? '딩동—! {name:이/가} 귀를 쫑긋 세우지만, 짖지 않고 보호자님을 바라봐요.' : '딩동—! {name:이/가} 현관 쪽으로 달려가요.' }])
    U.hideDialog()
    if (ev.pass) { dog.setPose('stand', 'happy'); dog.moveTo(V(0.25, -3.75), { max: 1, face: V(-0.25, -3.35) }) }
    await openDoorFirstPerson()
    if (ev.pass) {
      dog.place(0.4, -3.75, 0).faceTo(W.player.pos, true).setPose('sit', 'happy').lookAt(W.fpCam)
      fx.emote(dog.emoteAnchor, 'love')
      sfx.chime()
    } else {
      dog.setPose('rear', 'angry').lookAt(trainer.head)
      dog.bark(2)
    }
    await U.say([{ who: 'trainer', mood: 'warm', text: S.round > 1 ? '다시 왔어요, 보호자님! 이번엔 어떨까요?' : '오랜만이에요, 보호자님! {name}도 잘 지냈어?' }])
    if (ev.pass) await U.say([{ who: 'trainer', mood: 'warm', text: '보셨어요? 초인종이 울려도 달려들지 않고, 보호자님을 바라보며 앉아서 기다려요.' }])

    if (P.final.scene !== 'entry') {
      await U.say([{ who: 'trainer', mood: 'normal', text: '평소 모습도 같이 확인해 볼까요?' }])
      await U.wipe(null, () => {
        DR.door(false)
        if (P.final.scene === 'park') {
          parkSpot()
          hands.setPose('leash')
          leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 2.1)
        } else goSpot('living', { dogPose: 'sit', mood: 'calm' })
      })
      if (P.final.scene === 'park') {
        // 다른 강아지가 지나가는 산책로를 함께 걷는다
        const op = W.trackPoint(Math.PI / 2 - 0.4, -0.9)
        other.root.visible = true
        other.place(op.x, op.z, 0).setPose('stand', 'happy')
        other.moveTo(W.trackPoint(Math.PI / 2 + 0.5, -0.9), { max: 0.8 })
        dog.setPose('stand', ev.pass ? 'happy' : 'angry').lookAt(ev.pass ? W.fpCam : other.head)
        if (!ev.pass) { dog.bark(2); leash.length = 1.4 }
      } else if (P.final.act === 'play') {
        // 훈련사가 손을 내밀어 놀아 준다: 합격이면 손 대신 장난감을 문다
        dog.place(-0.4, 0.8, 0.4).setPose('stand', 'excited')
        if (ev.pass) dog.hold(W.toy)
        trainer.walkTo(V(0.25, 1.55), { max: 0.8, face: dog.root.position })
        await wait(1500)
        trainer.setPose('kneelPet')
        await wait(900)
        if (ev.pass) { dog.setPose('down', 'happy').lookAt(trainer.head); fx.emote(dog.emoteAnchor, 'love') } else { dog.setPose('lunge', 'excited'); dog.barkT = 0.2; dog.bark(1, 1.3) }
      } else if (P.final.act === 'potty') {
        // 볼일 신호 → 합격이면 스스로 패드 울타리로 들어가 볼일 보고 나와 앉는다, 아니면 울타리 바로 앞에서 실수
        W.lookAt(V(-2.0, -3.4).setY(0.3))
        dog.place(-0.6, -1.2, Math.PI).setPose('sniff', 'curious')
        await wait(700)
        if (ev.pass) {
          await dog.moveTo([V(-1.9, -3.4), V(-2.25, -4.0), V(-2.95, -4.0)], { max: 0.9 })
          await DR.squat(-2.95, -4.0, 'calm', 0.7)
          await dog.moveTo([V(-2.2, -4.0), V(-1.4, -3.0)], { max: 1.0 })
          dog.faceTo(W.player.pos).setPose('sit', 'happy').lookAt(W.fpCam)
          fx.emote(dog.emoteAnchor, 'love')
          sfx.chime()
        } else {
          await dog.moveTo(V(-1.95, -3.2), { max: 0.9 })
          await DR.squat(-1.95, -3.2, 'anxious', 0.8)
          fx.emote(dog.emoteAnchor, 'anxious')
        }
      } else if (P.final.act === 'kennel') {
        if (ev.pass) { dog.place(3.6, 2.9, -Math.PI / 2).setPose('down', 'calm') } else { dog.setPose('stand', 'anxious'); dog.moveTo(V(2.6, 2.6), { max: 0.8 }) }
      } else {
        dog.place(-1.25, 2.85, 0).setPose('eat', 'calm')
        trainer.walkTo([V(-2.2, 2.2), V(0.2, 2.2)], { max: 0.8 })
        await wait(1500)
        if (ev.pass) { dog.setPose('sit', 'happy').lookAt(W.fpCam); fx.emote(dog.emoteAnchor, 'love') } else { dog.setPose('crouch', 'guard'); dog.growl() }
      }
    }
    await U.say([{ who: 'sys', text: R.finalLine(S, ev.pass) }])
    await U.say(ev.fb.map((t) => ({ who: 'trainer', mood: 'normal', text: t })))

    hands.setPose('hidden')
    ;(ev.pass ? sfx.fanfare : sfx.ok)()
    U.showPanel('grade-card ' + ev.grade, ev.pass ? certificateHTML(ev) : `<div class="gc-head">최종 점검 결과</div>
      <div class="gc-stamp">${ev.label}</div>${statsHTML(ev)}`)
    if (!ev.pass) {
      await U.say([
        { who: 'trainer', mood: 'concern', text: `합격선(교정도 ${R.PASS})까지 조금 남았어요. 그래도 처음과 비교하면 분명히 달라졌어요.` },
        { who: 'trainer', mood: 'warm', text: `${R.EXTRA_DAYS}일만 더 해 봐요. 이번엔 제가 중간에 연락드릴게요. 끝까지 같이 가요!` },
      ])
      U.hidePanel()
      leash.detach()
      R.retryRound(S)
      save()
      return
    }
    await U.say([{ who: 'trainer', mood: 'warm', text: ev.grade === 'great' ? '행동교정 완료입니다! 제가 드릴 말씀이 없을 정도예요. 수료증 받으세요!' : '행동교정 완료입니다. 축하드려요! {name}, 정말 잘했어!' }])
    U.hidePanel()
    S.result = ev
    S.phase = 'ending'
    save()
  }

  function statsHTML(ev) {
    return `<ul class="sum-list">
      <li><span>숙제 이행률</span><b>${ev.compliance}%</b></li>
      <li><span>⭐ 교정도</span><b>${Math.round(S.before.progress)} → ${Math.round(S.g.progress)}</b></li>
      <li><span>❤️ 호감도</span><b>${Math.round(S.before.bond)} → ${Math.round(S.g.bond)}</b></li>
      <li><span>💧 스트레스</span><b>${Math.round(S.before.stress)} → ${Math.round(S.g.stress)}</b></li></ul>`
  }
  // 변화 리포트: 처음과 지금의 게이지 비교 · 원인과 솔루션 정리 · 앞으로도 이어 갈 평생 숙제 · 교감 기록
  function reportHTML() {
    const P = D.PROBLEMS[S.dog.problem]
    const bar = (label, a, b, good) => {
      const better = good === 'up' ? b >= a : b <= a
      return `<div class="rp-row"><span class="rp-l">${label}</span><div class="rp-bars"><i class="rp-a" style="width:${Math.round(a)}%"></i><i class="rp-b ${better ? 'ok' : ''}" style="width:${Math.round(b)}%"></i></div><b>${Math.round(a)} → ${Math.round(b)}</b></div>`
    }
    const f = S.fun || {}
    return `<div class="gc-head">📈 ${esc(F('{name}'))}의 변화 리포트</div>
      <p class="rp-sub">${esc(problemLabel())} · 숙제 ${S.days}일${S.round > 1 ? ` + 추가 ${(S.round - 1) * R.EXTRA_DAYS}일` : ''}</p>
      <div class="rp-legend"><span><i class="rp-a"></i>처음</span><span><i class="rp-b ok"></i>지금</span></div>
      ${bar('⭐ 교정도', S.before.progress, S.g.progress, 'up')}${bar('❤️ 호감도', S.before.bond, S.g.bond, 'up')}${bar('💧 스트레스', S.before.stress, S.g.stress, 'down')}
      <div class="rp-cols">
        <div><h4>🔍 원인이었던 것</h4><ul>${P.causes.map((c) => `<li>${esc(F(c))}</li>`).join('')}</ul></div>
        <div><h4>🛠 솔루션 · 평생 숙제</h4><ul><li><b>${esc(P.door.technique)}</b></li>${P.homework.tasks.map((t) => `<li>${esc(F(t))}</li>`).join('')}</ul></div>
      </div>
      <p class="rp-fun">🐾 함께한 교감: 개인기 ${f.trick || 0}번 · 노즈워크 ${f.nose || 0}번 · 마음 읽기 ${f.quiz || 0}번 · 가르치기 ${f.teach || 0}번 · 훈련사 Q&A ${f.faq || 0}번 · 거리 읽기 ${f.ladder || 0}번 · 외출 연습 ${f.depart || 0}번 · 펫티켓 미션 ${f.mission || 0}번 · 사진 ${f.photo || 0}장 · 다시 만난 날 ${S.visits || 0}번</p>
      <ul class="rp-badges">
        ${EX.learned().map((t) => `<li>💡 배운 개인기 <b>${esc(t.word)}</b></li>`).join('')}
        ${S.sep ? `<li>🚪 외출 연습 <b>${S.sep.level + 1}단계</b> · 성공 ${S.sep.clears}번</li>` : ''}
        ${S.mission ? `<li>🚶 펫티켓 최고 <b>${S.mission.best}/4</b></li>` : ''}
        ${S.ladder ? `<li>🧭 거리 읽기 간식 <b>${S.ladder.best}/3</b></li>` : ''}
        ${S.streak ? `<li>🔥 일일 미션 <b>${S.streak.n}일 연속</b></li>` : ''}
        ${S.family ? `<li>👪 가족 규칙 <b>${S.family.rules.length}/5</b> · 일관성 ${FAM.consistency()}%</li>` : ''}
        ${S.vet ? `<li>🏥 진료대 연습 <b>${S.vet.best}/5단계</b></li>` : ''}
        ${S.seasonLog ? `<li>${SEASON.now().icon} 계절 이벤트 <b>${Object.keys(S.seasonLog).length}종</b></li>` : ''}
        ${ADV.badgesHTML()}
        ${MORE.badgesHTML()}
        ${DEEP.badgesHTML()}
        ${S.recheck ? `<li>📹 다시 보기 <b>${S.recheck.ok ? '잘 유지 중' : '복습 필요'}</b></li>` : ''}
        ${D.BREEDS[S.dog.breed].trait ? `<li>🐕 ${esc(D.BREEDS[S.dog.breed].label)}: ${esc(D.BREEDS[S.dog.breed].trait)}</li>` : ''}
      </ul>
      ${EX.compareHTML()}
      <p class="rp-note">교정은 끝이 아니라 습관이에요. 문제가 다시 보이면 평생 숙제를 하루 5분씩 이어 가 주세요.</p>`
  }
  function certificateHTML(ev) {
    const now = new Date()
    return `<div class="cert">
      <div class="cert-ribbon">🎓</div>
      <div class="cert-title">행동교정 완료 수료증</div>
      <p class="cert-body">반려견 <b>${esc(F('{name}'))}</b>(${D.BREEDS[S.dog.breed].label})와 보호자는<br><b>${esc(problemLabel())}</b> 교정 과정을<br>성실히 마쳤기에 이 증서를 드립니다.</p>
      <div class="gc-stamp">${ev.label}!</div>
      ${statsHTML(ev)}
      <div class="cert-sign"><span>${now.getFullYear()}. ${now.getMonth() + 1}. ${now.getDate()}.</span><span>${D.TRAINER.name} 🐾</span></div></div>
      <p class="gc-guide">${U.guideLink(D.GUIDE[S.dog.problem], '📘 이 문제 행동 가이드 읽기')}</p>`
  }

  /* =========================================================
     해피엔딩 & 자유 교감(샌드박스) 모드
     ========================================================= */
  const sandbox = (() => {
    let off = null
    let mode = 'house'
    let busy = false
    let ball = null
    const canvas = $('scene3d')

    function on() {
      mode = 'house'
      busy = false
      FAM.show(true)
      MORE.onPlace('house') // 입양한 두부가 거실에
      MORE.todayToast()
      ADV.bodyInit() // ⚖️ 체형: 자유 교감부터 몸통 굵기가 하루 간식·산책에 따라 바뀐다
      ADV.applyBody()
      ADV.leave()
      const kd = (e) => {
        if (isField(e.target) || e.repeat) return
        const k = e.key.toLowerCase()
        if (k === 'b') act('ball')
        if (k === 't') act('treat')
        if (k === 'p') act('pet')
      }
      const pm = (e) => {
        if (e.target !== canvas || e.buttons) return
        canvas.style.cursor = W.pick(e.clientX, e.clientY, [dog.root]) ? 'grab' : onShelf(e) ? 'pointer' : 'default'
      }
      const onShelf = (e) => mode === 'house' && W.shelf && W.location === 'house' && !!W.pick(e.clientX, e.clientY, [W.shelf])
      // 드래그가 아닌 짧은 클릭으로 강아지를 누르면 쓰다듬기 (Raycaster)
      const pu = (e) => {
        if (e.target !== canvas || player.dragMoved > 6) return
        if (W.pick(e.clientX, e.clientY, [dog.root])) act('pet')
        else if (onShelf(e)) act('books') // 거실 책장을 누르면 📚 가이드 책장
      }
      document.addEventListener('keydown', kd)
      window.addEventListener('pointermove', pm)
      canvas.addEventListener('pointerup', pu)
      const stopUpd = W.add(update)
      off = () => {
        document.removeEventListener('keydown', kd)
        window.removeEventListener('pointermove', pm)
        canvas.removeEventListener('pointerup', pu)
        stopUpd()
        $('actions').classList.remove('dock', 'expanded')
        dockOpen = false
        canvas.style.cursor = ''
        if (ball) { W.scene.remove(ball.mesh); ball = null }
      }
      draw()
    }
    // 활동 버튼은 탭(놀기·훈련·배우기·기록)으로 묶은 아래쪽 독에 둔다. 버튼은 모두 그려 두고 CSS로 고른 탭만 보인다
    let tab = 'play'
    let dockOpen = false
    const TABS = [['play', '🎾 놀기'], ['train', '🎓 훈련'], ['learn', '🧠 배우기'], ['log', '📒 기록']]
    const B = (id, tb, icon, label, small = '') => `<button type="button" class="act" data-act="${id}" data-tab="${tb}"><span>${icon}</span>${label}${small ? `<small>${small}</small>` : ''}</button>`
    function draw() {
      const h = mode === 'house'
      U.setActions(`<div class="dock-cond">${EX.cond.html()}</div>
        <div class="dock-daily">${EX.daily.html()}</div>
        <div class="dock-tabs" role="tablist"><span class="dock-place">${{ house: '🏠', park: '🚶', hall: '🛗', dogpark: '🌳', vet: '🏥', station: '🚉' }[mode]} ${esc(TOWN.label(mode) || ADV.label(mode) || '')} · ${SEASON.now().icon} ${SEASON.now().label}</span>${TABS.map(([k, l]) => `<button type="button" class="dock-tab ${k === tab ? 'on' : ''}" data-tab-go="${k}" role="tab">${l}</button>`).join('')}<button type="button" class="dock-more" data-dock-more aria-expanded="${dockOpen}">${dockOpen ? '접기 ▾' : '전체 ▴'}</button></div>
        <div class="dock-row">
        ${B('pet', 'play', '🤚', '쓰다듬기', '클릭·P·E')}${B('ball', 'play', '🎾', '공 던지기', 'B')}${B('treat', 'play', '🦴', '간식 주기', 'T')}${B('photo', 'play', '📸', '포토 모드', '프레임·스티커')}${B('dress', 'play', '🎀', '꾸미기', '목줄·액세서리')}${B('season', 'play', SEASON.now().icon, '계절 이벤트', SEASON.holiday() ? SEASON.now().label + ' · 명절' : SEASON.now().label)}
        ${B('trick', 'train', '🐕', '개인기', '앉아·손·🎤')}${B('teach', 'train', '💡', '가르치기', '캡처링')}
        ${h ? B('nose', 'train', '👃', '노즈워크', '간식 찾기') + B('ladder', 'train', '🧭', '거리 읽기', '스트레스 사다리') + B('depart', 'train', '🚪', '외출 연습', '분리불안 예방') + B('family', 'train', '👪', '가족 회의', '규칙 정하기') + B('famev', 'train', '👵', '가족 돌발', '할머니·동생') : ''}
        ${mode === 'park' ? B('mission', 'train', '🚶', '펫티켓 미션', '소하로 산책') : ''}
        ${(TOWN.ACTIONS[mode] || []).map((x) => B(x.id, 'train', x.icon, x.label, x.small)).join('')}
        ${(ADV.ACTIONS[mode] || []).map((x) => B(x.id, x.tab, x.icon, x.label, x.small)).join('')}
        ${MORE.actionsFor(mode).map((x) => B(x.id, x.tab, x.icon, x.label, x.small)).join('')}
        ${DEEP.actionsFor(mode).map((x) => B(x.id, x.tab, x.icon, x.label, x.small)).join('')}
        ${B('quiz', 'learn', '🧠', '마음 읽기', '몸짓 퀴즈')}${B('faq', 'learn', '💬', '훈련사 Q&A', '자주 묻는 고민')}${h ? B('lift', 'learn', '🤲', '안아 올리기', '시범·실습') : ''}
        ${h ? B('recheck', 'log', '📹', '다시 보기', '관찰 카메라') : ''}${B('report', 'log', '📈', '변화 리포트')}${B('album', 'log', '📷', '성장 앨범')}${B('card', 'log', '🖼', '공유 카드', '이미지 저장')}${B('cert', 'log', '📜', '수료증')}
        ${B('map', 'all', '🗺', '동네 지도', '소하동')}${B('walk', 'all', mode === 'house' ? '🦮' : '🏠', mode === 'house' ? '산책 가기' : '집으로')}
        <button type="button" class="act act-end" data-act="credits" data-tab="all"><span>🎬</span>엔딩 크레딧</button></div>`)
      const el = $('actions')
      el.classList.add('dock')
      el.classList.toggle('expanded', dockOpen)
      el.dataset.tab = tab
      const f = (S && S.fun) || {}
      const n = Object.values(f).reduce((a, b) => a + b, 0)
      if (n) U.toast(`🐾 오늘의 교감 ${n}번 · 개인기 ${f.trick || 0} · 노즈워크 ${f.nose || 0} · 마음 읽기 ${f.quiz || 0}`, 1600)
      U.hint(mode === 'park' ? '🦮 WASD로 걸으면 {name:이/가} 옆에서 함께 걸어요 · V로 3인칭'.replace('{name:이/가}', F('{name:이/가}')) : '🖱 드래그로 둘러보기 · WASD 이동 · 강아지를 클릭해 쓰다듬기')
    }

    function update(dt) {
      // 산책: 강아지가 내 옆(약간 앞)에서 따라 걷는다
      if ((mode === 'park' || mode === 'hall' || mode === 'dogpark' || mode === 'station') && !busy) {
        const pl = W.player
        const side = new T.Vector3(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw))
        const fwd = new T.Vector3(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw))
        const target = new T.Vector3(pl.pos.x + side.x * 0.55 + fwd.x * 0.6, 0, pl.pos.z + side.z * 0.55 + fwd.z * 0.6)
        if (!W.free(target.x, target.z, 0.2)) target.set(pl.pos.x + fwd.x * 0.6, 0, pl.pos.z + fwd.z * 0.6)
        dog.steer(target, dt, 3, 5)
        dog.setPose(dog.speed > 0.1 ? 'stand' : 'sit', 'happy')
      }
      // 공
      if (ball && !ball.held) {
        const b = ball
        b.v.y -= 9.8 * dt
        const p = b.mesh.position
        const nx = p.x + b.v.x * dt, nz = p.z + b.v.z * dt
        if (!W.free(nx, p.z, 0.05)) b.v.x *= -0.6
        if (!W.free(p.x, nz, 0.05)) b.v.z *= -0.6
        p.addScaledVector(b.v, dt)
        if (p.y < 0.06) {
          p.y = 0.06
          if (Math.abs(b.v.y) > 1) sfx.bounce()
          b.v.y *= -0.5
          b.v.x *= 0.82
          b.v.z *= 0.82
        }
      }
    }

    async function act(a) {
      if (busy && a !== 'walk') return
      if (!off) return
      if (a === 'pet') {
        busy = true
        dog.stop()
        dog.setPose('sit', 'happy').lookAt(W.fpCam)
        const d = W.player.pos.distanceTo(dog.root.position.clone().setY(W.EYE))
        if (d > 1.3) {
          await hold(dog.moveTo(V(W.player.pos.x - Math.sin(W.player.yaw) * 0.8, W.player.pos.z - Math.cos(W.player.yaw) * 0.8), { max: 1.6, face: W.player.pos }))
          dog.setPose('sit', 'happy')
        }
        hands.reach(dog.headWorld().add(V3(0, -0.12, 0)), 'pet')
        hands.pet(true)
        fx.emote(dog.emoteAnchor, 'love')
        sfx.good()
        U.renderGauges(R.addGauges(S, { bond: 1 }))
        await hold(W.wait(1.6))
        hands.pet(false)
        hands.setPose('rest')
        dog.setMood('calm')
        busy = false
      } else if (a === 'treat') {
        busy = true
        hands.setPose('treat')
        dog.setPose('stand', 'excited').lookAt(null)
        await hold(dog.moveTo(V(W.player.pos.x - Math.sin(W.player.yaw) * 0.75, W.player.pos.z - Math.cos(W.player.yaw) * 0.75), { max: 2, face: W.player.pos }))
        dog.setPose('sit', 'happy').lookAt(W.fpCam)
        await hold(W.wait(0.5))
        sfx.crunch()
        ADV.treat() // ⚖️ 하루 간식 열량
        fx.emote(dog.emoteAnchor, 'love')
        U.renderGauges(R.addGauges(S, { bond: 1, stress: -1 }))
        await hold(W.wait(0.8))
        hands.setPose('rest')
        busy = false
      } else if (a === 'ball') {
        busy = true
        hands.setPose('ball')
        await hold(W.wait(0.45))
        const m = K.mesh(K.sphere(0.06, 14, 10), K.toon(0xffd34d))
        W.scene.add(m)
        m.position.copy(hands.gripWorld())
        const dir = new T.Vector3()
        W.fpCam.getWorldDirection(dir)
        ball = { mesh: m, v: dir.multiplyScalar(5.5).add(V3(0, 2.8, 0)), held: false }
        hands.setPose('rest')
        sfx.whoosh()
        dog.setPose('lunge', 'excited').lookAt(m)
        fx.emote(dog.emoteAnchor, 'alert')
        await hold(W.wait(0.5))
        // 공을 쫓아가서 물고 돌아온다
        for (let i = 0; i < 40; i++) {
          const bp = ball.mesh.position
          await hold(dog.moveTo(V(bp.x, bp.z), { max: 3.4, accel: 6 }))
          if (dog.root.position.distanceTo(V(bp.x, bp.z)) < 0.35 && bp.y < 0.2) break
        }
        ball.held = true
        W.scene.remove(ball.mesh)
        dog.hold(ball.mesh)
        ball.mesh.position.set(0, -0.02, 0.06)
        dog.lookAt(null).setPose('stand', 'happy')
        await hold(dog.moveTo(V(W.player.pos.x - Math.sin(W.player.yaw) * 0.8, W.player.pos.z - Math.cos(W.player.yaw) * 0.8), { max: 2.2, face: W.player.pos }))
        const dropped = dog.drop(W.house)
        if (dropped) W.house.remove(dropped)
        ball = null
        dog.setPose('sit', 'happy').lookAt(W.fpCam)
        fx.emote(dog.emoteAnchor, 'love')
        U.renderGauges(R.addGauges(S, { bond: 1 }))
        busy = false
      } else if (a === 'trick') {
        await trick()
      } else if (a === 'nose') {
        if (mode !== 'house') return
        await nosework()
      } else if (a === 'quiz') {
        await quiz()
      } else if (a === 'faq') {
        busy = true
        await EX.faq()
        busy = false
      } else if (a === 'recheck') {
        if (mode !== 'house') return
        busy = true
        await EX.recheck(DR)
        draw()
        busy = false
      } else if (a === 'teach') {
        busy = true
        await EX.teach()
        busy = false
      } else if (a === 'ladder' || a === 'depart') {
        if (mode !== 'house') return
        busy = true
        const grade = await (a === 'ladder' ? EX.ladder() : EX.depart())
        if (grade === 'perfect' || grade === 'clear') U.renderGauges(R.addGauges(S, { bond: 1, stress: -2 }))
        draw()
        busy = false
      } else if (a === 'mission') {
        if (mode !== 'park') return
        busy = true
        await EX.mission()
        busy = false
      } else if (a === 'lift') {
        if (mode !== 'house') return
        busy = true
        const grade = await PM.run()
        goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
        hands.setPose('rest')
        dog.lookAt(W.fpCam)
        if (grade === 'perfect' || grade === 'good') U.renderGauges(R.addGauges(S, { bond: grade === 'perfect' ? 2 : 1 }))
        draw()
        busy = false
      } else if (a === 'map') {
        busy = true
        U.showLine({ who: 'sys', text: '🗺 소하동 어디로 가 볼까요?' }, { hold: true })
        const o = await U.choose([...TOWN.PLACES.concat(ADV.PLACES).filter((pl) => pl.id !== mode).map((pl) => ({ id: pl.id, text: `${pl.icon} ${pl.label} · ${pl.sub}` })), { id: 'stay', text: '여기 있을래요' }])
        U.hideDialog()
        if (o.id !== 'stay') await go(o.id)
        busy = false
      } else if (DEEP.run[a]) {
        if (!DEEP.actionsFor(mode).some((x) => x.id === a)) return
        busy = true
        await DEEP.run[a]({ go, mode })
        draw()
        busy = false
      } else if (MORE.run[a]) {
        if (!MORE.actionsFor(mode).some((x) => x.id === a)) return
        busy = true
        await MORE.run[a]()
        draw()
        busy = false
      } else if (ADV.run[a]) {
        if (!(ADV.ACTIONS[mode] || []).some((x) => x.id === a)) return
        busy = true
        await ADV.run[a]({ go, mode, season: SEASON.now().id })
        draw()
        busy = false
      } else if (TOWN.run[a]) {
        if (!(TOWN.ACTIONS[mode] || []).some((x) => x.id === a)) return
        busy = true
        await TOWN.run[a]()
        busy = false
      } else if (a === 'dress' || a === 'photo') {
        busy = true
        await (a === 'dress' ? PHOTO.dress() : PHOTO.photoMode())
        busy = false
      } else if (a === 'season') {
        busy = true
        await SEASON.pick()
        busy = false
      } else if (a === 'family' || a === 'famev') {
        if (mode !== 'house') return
        busy = true
        if (a === 'family') await FAM.board()
        else { await FAM.event(); FAM.show(true) }
        draw()
        busy = false
      } else if (a === 'walk') {
        busy = true
        await go(mode === 'house' ? 'park' : 'house')
        busy = false
      }
    }

    const fun = funCount
    // 장소 이동: 우리 집 · 소하로 · 엘리베이터 홀 · 반려견 놀이터 · 동물병원
    async function go(id) {
      await U.wipe(null, () => {
        TOWN.leave()
        ADV.leave()
        leash.detach()
        other.root.visible = false
        FAM.show(false)
        W.doorHinge.rotation.y = 0
        mode = id
        if (id === 'park') {
          const parkA = Math.PI / 2
          W.setLocation('park')
          W.placePlayer(W.trackPoint(parkA, -0.25), W.trackPoint(parkA - 0.3).setY(0.6))
          const dp = W.trackPoint(parkA - 0.09, 0.3)
          dog.place(dp.x, dp.z, -Math.PI)
          hands.setPose('leash')
          leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 2.1)
          other.root.visible = true
          const op = W.trackPoint(parkA - 1.2, -0.9)
          other.place(op.x, op.z, 0).setPose('stand', 'happy')
          other.moveTo([W.trackPoint(parkA - 0.4, -0.9), W.trackPoint(parkA + 0.8, -0.9)], { max: 0.7 })
        } else if (id === 'house') {
          goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
          hands.setPose('rest')
          FAM.show(true)
        } else if (!ADV.enter(id)) TOWN.enter(id)
      })
      MORE.onPlace(id)
      if (id !== 'house') funCount('go-' + id)
      draw()
    }
    // 강아지를 내 앞 0.8m로 부른다
    async function comeFront(face = true) {
      const pl = W.player
      const p = V(pl.pos.x - Math.sin(pl.yaw) * 0.8, pl.pos.z - Math.cos(pl.yaw) * 0.8)
      if (!W.free(p.x, p.z, 0.2)) return
      dog.setPose('stand', 'happy').lookAt(W.fpCam)
      await hold(dog.moveTo(p, { max: 1.6, face: face ? pl.pos : undefined }))
    }

    /* ---------- 개인기: 손짓 + 말 → 동작 → 클리커 · 간식 ---------- */
    const TRICKS = [
      { id: 'sit', word: '앉아', text: '🐕 "앉아"', pose: 'sit', hand: 'palm', say: '엉덩이를 바닥에 착! 붙였어요.' },
      { id: 'down', word: '엎드려', text: '🛏 "엎드려"', pose: 'down', hand: 'palm', say: '배를 바닥에 대고 납작 엎드렸어요.' },
      { id: 'paw', word: '손', text: '🐾 "손"', pose: 'paw', hand: 'treat', say: '앞발을 보호자님 손 위에 톡 올려요.' },
      { id: 'stay', word: '기다려', text: '✋ "기다려"', pose: 'sit', hand: 'palm', say: '눈을 맞춘 채 꾹 참고 기다렸어요!' },
      { id: 'bow', word: '인사', text: '🎉 "인사"', pose: 'bow', hand: 'treat', say: '앞다리를 쭉 뻗어 꾸벅! 같이 놀자는 인사예요.' },
    ]
    async function trick() {
      busy = true
      U.showLine({ who: 'sys', text: '어떤 개인기를 해 볼까요? 손짓과 함께 짧고 또렷하게 말해 주세요.' }, { hold: true })
      const list = [...TRICKS, ...EX.learned().map((t) => ({ ...t, hand: 'treat' }))]
      let o = await U.choose([...list, ...(EX.canListen() ? [{ id: 'voice', text: '🎤 말로 시키기 (마이크)' }] : []), { id: 'no', text: '그만할래요' }])
      U.hideDialog()
      if (o.id === 'voice') o = (await hold(EX.listen(list))) || { id: 'no' }
      if (o.id === 'no') { busy = false; return }
      await comeFront()
      dog.setPose('stand', 'curious').lookAt(W.fpCam)
      hands.setPose(o.hand)
      sfx.whoosh()
      await hold(W.wait(0.6))
      if (o.cap) await EX.perform(o.cap)
      else dog.setPose(o.pose, 'happy')
      if (o.id === 'stay') {
        fx.emote(dog.emoteAnchor, 'look', { particles: false })
        await hold(W.wait(2.2)) // 기다려… 기다려…
        dog.setPose('stand', 'excited')
        U.toast('"좋아!" 하고 풀어 주면 기다림이 끝나요', 1400)
      }
      await hold(W.wait(0.5))
      hands.setPose('clicker')
      hands.press()
      sfx.clicker()
      await hold(W.wait(0.3))
      hands.setPose('treat')
      sfx.crunch()
      fx.emote(dog.emoteAnchor, 'love')
      U.toast(`<b>${esc(o.text)}</b> ${esc(o.say)}`, 1800)
      U.renderGauges(R.addGauges(S, { bond: 1 }))
      fun('trick')
      await hold(W.wait(0.9))
      if (o.pose !== 'sit') dog.setPose('sit', 'happy')
      hands.setPose('rest')
      busy = false
    }

    /* ---------- 노즈워크: 거실 바닥에 간식을 숨기고 코로 찾기 ---------- */
    async function nosework() {
      busy = true
      const spots = [V(-1.8, -1.6), V(2.0, -2.4), V(1.4, 0.2), V(-0.9, 2.3)].filter((q) => W.free(q.x, q.z, 0.25))
      const treats = spots.map((q) => {
        const m = K.mesh(K.capsule(0.018, 0.05, 3, 8), K.toon(0xe9b86e), { pos: [q.x, 0.03, q.z], rot: [0, 0, Math.PI / 2] })
        W.house.add(m)
        return m
      })
      hands.setPose('treat')
      U.toast('👃 간식 4개를 거실 곳곳에 숨겼어요. {name:이/가} 코로 찾아요!'.replace('{name:이/가}', F('{name:이/가}')), 1800)
      dog.setPose('sit', 'curious').lookAt(W.fpCam)
      await hold(W.wait(0.9))
      hands.setPose('palm')
      sfx.whoosh()
      U.toast('"찾아!"', 900)
      await hold(W.wait(0.5))
      dog.lookAt(null)
      for (let i = 0; i < spots.length; i++) {
        const q = spots[i]
        dog.setPose('sniff', 'curious')
        await hold(dog.moveTo(V(q.x + 0.05, q.z + 0.25), { max: 0.9, face: q }))
        dog.setPose('sniff', 'happy')
        await hold(W.wait(0.8))
        W.house.remove(treats[i])
        sfx.crunch()
        fx.emote(dog.emoteAnchor, i === spots.length - 1 ? 'love' : 'star', { particles: i === spots.length - 1 })
        await hold(W.wait(0.4))
      }
      await comeFront()
      dog.setPose('down', 'happy').lookAt(W.fpCam)
      hands.setPose('rest')
      U.renderGauges(R.addGauges(S, { bond: 1, stress: -2 }))
      fun('nose')
      await U.say([{ who: 'sys', text: '노즈워크 성공! 냄새로 먹이를 찾는 놀이는 머리를 쓰게 해서, 집 안에서도 에너지와 스트레스를 풀어 줘요.' }])
      U.hideDialog()
      busy = false
    }

    /* ---------- 마음 읽기: 강아지 몸짓(카밍 시그널) 퀴즈 ---------- */
    const SIGNALS = [
      { id: 'yawn', act: () => { dog.setPose('sit', 'calm').yawn() }, ans: '긴장돼서 마음을 진정시키고 싶어요', tip: '졸리지 않은데 하는 하품은 "카밍 시그널"이에요. 낯선 상황에서 스스로 마음을 가라앉히거나, 상대에게 "싸울 마음 없어요"라고 알리는 몸짓이에요. 긴장한 강아지 옆에서 보호자가 천천히 하품해 주면 마음이 풀리기도 해요.' },
      { id: 'lick', act: () => { dog.setPose('sit', 'calm').lookAt(null).lick() }, ans: '불편해요, 조금만 천천히요', tip: '먹을 것도 없는데 코를 날름 핥는 것도 대표적인 카밍 시그널이에요. 너무 곧장 다가오거나 머리 위로 손을 뻗을 때 자주 보여요. 손을 거두고 옆으로 비켜 서 주세요.' },
      { id: 'away', act: () => { dog.setPose('sit', 'calm').lookAt(new T.Vector3(W.player.pos.x + Math.cos(W.player.yaw) * 3, 0.5, W.player.pos.z - Math.sin(W.player.yaw) * 3)) }, ans: '부담스러워요, 천천히 다가와 주세요', tip: '눈을 피하고 고개를 돌리는 건 무시가 아니라 "조금 부담스러워요"라는 정중한 신호예요. 정면으로 다가가지 말고 옆으로 천천히 다가가 주세요.' },
      { id: 'bow', act: () => { dog.setPose('bow', 'excited').lookAt(W.fpCam) }, ans: '같이 놀자!', tip: '앞다리를 쭉 뻗고 엉덩이를 드는 "플레이 바우"는 놀이 초대장이에요. 이어지는 거친 몸짓은 진짜 싸움이 아니라 놀이라는 뜻이기도 해요.' },
      { id: 'fear', act: () => { dog.setPose('crouch', 'anxious').lookAt(null) }, ans: '무서워요', tip: '몸을 낮추고 귀를 뒤로 젖히고 꼬리를 말아 넣으면 겁이 난 상태예요. 달래려고 덥석 안기보다, 거리를 두고 스스로 다가올 때까지 기다려 주세요.' },
      { id: 'stiff', act: () => { dog.setPose('alert', 'guard').lookAt(W.fpCam) }, ans: '경계 중이에요, 지금은 다가오지 마세요', tip: '몸이 뻣뻣하게 굳고 한곳을 빤히 응시하면 경고예요. 이때 손을 뻗으면 입질로 이어질 수 있어요. 시선을 거두고 천천히 물러나 주세요.' },
      { id: 'happy', act: () => { dog.setPose('stand', 'happy').lookAt(W.fpCam) }, ans: '반가워요, 편안해요', tip: '입을 살짝 벌리고 엉덩이까지 함께 흔드는 부드러운 꼬리는 편안하고 기분 좋다는 뜻이에요. 꼬리가 높이 뻣뻣하게 빠르게 흔들리면 흥분·경계일 수도 있어요.' },
    ]
    async function quiz() {
      busy = true
      const n = ((S.fun && S.fun.quiz) || 0)
      const q = SIGNALS[n % SIGNALS.length]
      await comeFront()
      q.act()
      await hold(W.wait(0.9))
      // 정답 1 + 다른 신호의 뜻 2개 (순서는 문제마다 돌아간다)
      const others = SIGNALS.filter((x) => x !== q)
      const opts = [{ id: q.id, text: q.ans, ok: true }, { id: 'x1', text: others[n % others.length].ans }, { id: 'x2', text: others[(n + 2) % others.length].ans }]
      const order = [[0, 1, 2], [1, 0, 2], [2, 1, 0]][n % 3].map((i) => opts[i])
      U.showLine({ who: 'sys', text: '🧠 지금 {name}의 몸짓은 무슨 뜻일까요?' }, { hold: true })
      const o = await U.choose(order)
      U.hideDialog()
      ;(o.ok ? sfx.good : sfx.bad)()
      fx.emote(dog.emoteAnchor, o.ok ? 'star' : 'curious', { particles: o.ok })
      await U.say([{ who: 'sys', text: (o.ok ? '⭕ 정답! ' : `❌ 정답은 "${q.ans}"예요. `) + q.tip, guide: 'calming-signals', guideText: '📘 몸짓 읽기 가이드' }])
      U.hideDialog()
      if (o.ok) U.renderGauges(R.addGauges(S, { bond: 0.5 }))
      fun('quiz')
      dog.setPose('sit', 'happy').setMood('happy').lookAt(W.fpCam)
      busy = false
    }

    // 활동이 끝나면 컨디션(에너지·심심함)에 반영한다. 산책은 길에 나갈 때만
    const USE = { pet: 'pet', treat: 'treat', ball: 'ball', trick: 'trick', nose: 'nose', quiz: 'quiz', lift: 'lift', walk: 'walk', rally: 'trick', nosetrial: 'nose', agility: 'ball' }
    $('actions').addEventListener('click', (e) => {
      // 휴대폰: '전체' 버튼으로 활동 목록을 펼치고 접는다. 활동을 고르면 다시 접는다
      const more = e.target.closest('[data-dock-more]')
      if (more && off) {
        dockOpen = !dockOpen
        $('actions').classList.toggle('expanded', dockOpen)
        more.setAttribute('aria-expanded', String(dockOpen))
        more.textContent = dockOpen ? '접기 ▾' : '전체 ▴'
        sfx.tick()
        return
      }
      if (dockOpen && e.target.closest('[data-act]')) {
        dockOpen = false
        $('actions').classList.remove('expanded')
      }
      const tg = e.target.closest('[data-tab-go]')
      if (tg && off) {
        tab = tg.dataset.tabGo
        $('actions').dataset.tab = tab
        $('actions').querySelectorAll('.dock-tab').forEach((x) => x.classList.toggle('on', x === tg))
        sfx.tick()
        return
      }
      const b = e.target.closest('[data-act]')
      if (!b || !off) return
      const a = b.dataset.act
      if (a === 'card') {
        sfx.click()
        PHOTO.shareCard().then((url) => {
          const p = U.showPanel('grade-card great card-view', `<div class="gc-head">🖼 공유 카드</div>${url ? `<img class="sc-img" src="${url}" alt="공유 카드"><a class="btn btn-honey" download="happy-dog-card.png" href="${url}">⬇ 이미지로 저장</a>` : '<p class="rp-note">카드를 만들지 못했어요.</p>'}<button type="button" class="btn" data-cert="close">닫기</button>`)
          p.onclick = (ev2) => { if (ev2.target.closest('[data-cert=close]')) { p.onclick = null; U.hidePanel() } }
        })
        return
      }
      if (a === 'album') {
        sfx.click()
        const p = U.showPanel('grade-card great album-view', EX.albumHTML() + '<button type="button" class="btn btn-honey" data-cert="close">닫기</button>')
        p.onclick = (ev2) => { if (ev2.target.closest('[data-cert=close]')) { p.onclick = null; U.hidePanel() } }
      } else if (USE[a]) {
        const ran = !busy || a === 'walk'
        act(a).then(() => {
          if (!ran || (a === 'walk' && mode !== 'park')) return
          EX.cond.use(USE[a])
          if (['pet', 'ball', 'treat', 'walk'].includes(a)) funCount(a) // 나머지는 활동 안에서 센다
        })
      } else if (a === 'cert') {
        sfx.click()
        const ev = S.result || R.evaluate(S)
        const p = U.showPanel('grade-card great cert-view', certificateHTML(ev) + '<button type="button" class="btn btn-honey" data-cert="close">닫기</button>')
        p.onclick = (ev2) => { if (ev2.target.closest('[data-cert=close]')) { p.onclick = null; U.hidePanel() } }
      } else if (a === 'report') {
        sfx.click()
        const p = U.showPanel('grade-card great report-view', reportHTML() + '<button type="button" class="btn btn-honey" data-cert="close">닫기</button>')
        p.onclick = (ev2) => { if (ev2.target.closest('[data-cert=close]')) { p.onclick = null; U.hidePanel() } }
      } else if (a === 'credits') showCredits()
      else act(a)
    })

    return { on, act, isOn: () => !!off, off: () => { if (off) { off(); off = null; U.setActions(''); U.hint('') } }, get mode() { return mode }, get busy() { return busy } }
  })()

  async function phaseEnding() {
    await U.wipe(null, () => {
      resetWorld()
      U.renderSteps('ending')
      dog.setBreed(S.dog.breed, S.dog.age)
      goSpot('living', { dogPose: 'sit', mood: 'happy' })
      trainer.setMood('warm')
      hands.setPose('rest')
      U.renderGauges()
    })
    await U.say(D.LINES.ending)
    // 훈련사가 강아지를 피해 조심히 현관으로 가서, 손잡이를 잡고 문을 열고 나간 뒤 인사하고 문을 닫는다
    dog.lookAt(trainer.head)
    await hold(DR.exitDoor(trainer, { bye: () => { sfx.chime(); return W.wait(0.9) } }))
    dog.lookAt(W.fpCam)
    await U.say([{ who: 'sys', text: '훈련사가 웃으며 돌아갔어요. 이제 {name:과/와} 마음껏 교감해 보세요!' }])
    U.hideDialog()
    dog.lookAt(W.fpCam)
    sandbox.on()
    await U.gate((done) => { endingDone = done })
  }
  let endingDone = null

  // 엔딩을 마친 뒤 처음 화면에서 다시 들어오는 자유 교감 (몇 번이든)
  async function phaseFree() {
    await U.wipe(null, () => {
      resetWorld()
      U.renderSteps('ending')
      dog.setBreed(S.dog.breed, S.dog.age)
      goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
      hands.setPose('rest')
      U.renderGauges()
    })
    S.visits = (S.visits || 0) + 1
    save()
    await U.say([{ who: 'sys', text: `다시 만난 {name}! 꼬리를 흔들며 반겨요. (함께한 교감 시간 ${S.visits + 1}번째)` }])
    U.hideDialog()
    await EX.greet()
    // 하루 이상 지나 다시 왔으면 관찰 카메라 다시 보기를 권한다
    const since = Date.now() - ((S.recheck && S.recheck.at) || S.lastPractice || Date.now())
    if (since >= 864e5) U.toast('📹 오랜만이에요! [📒 기록 → 다시 보기]로 그동안 잘 지냈는지 관찰 카메라를 확인해 보세요', 3200)
    else U.toast(`${SEASON.now().icon} 지금 소하동은 ${SEASON.now().label}이에요${SEASON.holiday() ? ` · ${SEASON.holiday()} 무렵` : ''}. [🎾 놀기 → 계절 이벤트]`, 2600)
    dog.lookAt(W.fpCam)
    fx.emote(dog.emoteAnchor, 'love')
    sandbox.on()
    await U.gate((done) => { endingDone = done })
  }

  function showCredits() {
    sandbox.off()
    S.phase = 'done'
    save()
    const ev = S.result || R.evaluate(S)
    const P = D.PROBLEMS[S.dog.problem]
    const roll = [
      ['우리 강아지 행복하개? 3D', ''],
      ['주인공', F('{name}') + ` (${D.BREEDS[S.dog.breed].label})`],
      ['보호자', '나 (1인칭)'],
      ['훈련사', '한결 (가상의 인물)'],
      ['교정한 문제 행동', problemLabel()],
      ['숙제 기간', `${S.days}일${S.round > 1 ? ` + 추가 ${(S.round - 1) * R.EXTRA_DAYS}일` : ''}`],
      ['3D 엔진', 'Three.js (절차적 모델링)'],
      ['우리 동네', '경기도 광명시 소하동 · 소하로'],
      ['지도 데이터', '© OpenStreetMap contributors (ODbL)'],
      ['사운드', 'Web Audio API (실시간 합성)'],
      ['함께해 주셔서', '고마워요 🐾'],
    ]
    const c = $('credits')
    c.innerHTML = `<div class="cr-roll"><div class="cr-inner">${roll.map(([a, b]) => `<div class="cr-row"><span>${esc(a)}</span>${b ? `<b>${esc(b)}</b>` : ''}</div>`).join('')}
        <p class="cr-note">게임 속 수치는 시뮬레이션이에요. 실제로 심한 공격성·분리불안이 있다면 수의사나 전문 훈련사와 꼭 상담해 주세요.</p></div></div>
      <div class="cr-card">${certificateHTML(ev)}
        <div class="cr-btns"><button type="button" class="btn" data-cr="play">🐾 계속 놀기</button><button type="button" class="btn btn-honey" data-cr="again">처음부터 다시</button></div>
      </div>`
    c.hidden = false
    sfx.fanfare()
    c.onclick = (e) => {
      if (e.target.closest('[data-cr=again]')) {
        try { localStorage.removeItem(SAVE) } catch (err) {}
        c.hidden = true
        start(null)
      } else if (e.target.closest('[data-cr=play]')) {
        c.hidden = true
        sandbox.on()
      }
    }
    if (endingDone) { endingDone(); endingDone = null }
  }

  /* =========================================================
     흐름 제어 · 시작 화면
     ========================================================= */
  const PHASE_FN = { cctv: phaseCCTV, visit: phaseVisit, homework: phaseHomework, final: phaseFinal, ending: phaseEnding }

  function resetAll() {
    U.reset()
    resetWorld()
    knobWait = null
    endingDone = null
    taskTok++
    delete $('app').dataset.await
    $('night').classList.remove('on', 'ff')
  }

  // 첫 판: 설문 없이 미리 채워 둔 예시 강아지로 시작해, 초인종 → 현관 돌진 장면(방문 솔루션)을 먼저 겪는다.
  // 내 강아지 설문은 두 번째 판부터 권한다 (타이틀 메뉴 순서가 바뀐다)
  const EXAMPLE_DOG = { name: '보리', breed: 'golden', age: 'adult', problem: 'visitor', extra: [] }
  const EXAMPLE_ANSWERS = { freq: 'often', since: 'year', response: 'mixed', walk: 'short' }
  function exampleState() {
    const s = R.newState(EXAMPLE_DOG, EXAMPLE_ANSWERS)
    s.example = true
    s.phase = 'visit'
    return s
  }
  const flag = (k) => { try { return localStorage.getItem(k) === '1' } catch (e) { return false } }
  const setFlag = (k) => { try { localStorage.setItem(k, '1') } catch (e) {} }
  const SEEN_INTRO = 'hg.3d.intro' // 인트로는 첫 접속 때 한 번만
  const PLAYED = 'hg.3d.played' // 한 번이라도 게임을 시작했는지

  async function start(saved) {
    resetAll()
    HG.intro.dismiss() // 타이틀을 거치지 않고 시작하는 경우(테스트·직접 호출)에도 상태를 PLAYING으로 맞춘다
    player.enabled = true
    $('controls').hidden = false
    if (!saved || saved === 'quick') setFlag(PLAYED)
    if (saved === 'quick') {
      setS(exampleState())
      dog.setBreed(S.dog.breed, S.dog.age)
      save()
    } else if (!saved) await phaseSurvey()
    else setS(saved)
    if (S.phase === 'done') return phaseFree()
    while (S && PHASE_FN[S.phase]) {
      const r = U.RUN
      U.renderSteps(S.phase)
      await PHASE_FN[S.phase]()
      if (r !== U.RUN) return
    }
  }

  // 🌱 일생 모드 (js/life.js): 기본 모드와 따로 저장된다
  async function startLife() {
    resetAll()
    HG.intro.dismiss()
    player.enabled = true
    $('controls').hidden = false
    const r0 = U.RUN
    const r = await LIFE.run()
    if (r0 !== U.RUN) return
    setS(null)
    if (r === 'again') return startLife()
    showTitle()
  }

  // 타이틀 뒤 배경: 거실에 앉은 우리 강아지
  function titleScene() {
    resetWorld()
    const saved = load()
    dog.setBreed(saved ? saved.dog.breed : 'golden', saved ? saved.dog.age : undefined)
    goSpot('living', { dogPose: 'sit', mood: 'happy', coach: false })
    W.placePlayer(V(2.2, 2.9), V3(-1.2, 0.4, -0.6))
    if (!U.FAST) dog.setPose('sit', 'happy').lookAt(W.fpCam)
  }

  function showTitle({ intro = false } = {}) {
    resetAll()
    player.enabled = false
    $('controls').hidden = true
    setS(null)
    U.renderGauges()
    U.renderSteps(null)
    titleScene()
    const saved = load()
    const resumable = !!saved // 엔딩까지 마친 저장도 남겨 두고 「자유 교감」으로 몇 번이든 다시 들어간다
    const phaseLabel = (p) => (D.PHASES.find((x) => x.id === p) || { label: '자유 교감' }).label
    // 자동 테스트(?fast)는 예전 시작 카드의 [data-t] 버튼을 누르므로 그대로 둔다
    if (!U.FAST) {
      // 인트로 카메라가 강아지를 정면으로 담도록 앉혀 두고 카메라(W.fpCam)를 바라보게 한다 (배회는 멈춘다)
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      // 메뉴 첫 번째가 추천: 처음 온 사람은 「바로 시작하기」(예시 강아지), 해 본 사람은 「내 강아지로 시작하기」(설문)
      const firstTime = !resumable && !flag(PLAYED)
      const menu = []
      if (resumable) menu.push({ id: 'resume', label: '▶ 이어하기', sub: `${saved.dog.name} · ${phaseLabel(saved.phase)}` })
      if (firstTime) {
        menu.push({ id: 'quick', label: '▶ 바로 시작하기', sub: '예시 강아지 보리 · 초인종에 짖어요' })
        menu.push({ id: 'new', label: '📋 내 강아지로 시작하기', sub: '접수 설문' })
      } else {
        menu.push({ id: 'new', label: '🐾 내 강아지로 시작하기', sub: '접수 설문' })
        menu.push({ id: 'quick', label: '⚡ 예시 강아지로 바로 하기' })
      }
      menu.push({ id: 'life', label: '🌱 일생 모드', sub: '아기 강아지 → 노견' })
      // 인트로는 첫 접속 때 한 번만 보여 준다
      const playIntro = intro && !flag(SEEN_INTRO)
      if (playIntro) setFlag(SEEN_INTRO)
      HG.intro.show({
        intro: playIntro,
        menu,
        onStart: (choice) => {
          if (choice === 'life') startLife()
          else if (choice === 'resume') start(load())
          else { try { localStorage.removeItem(SAVE) } catch (err) {} start(choice === 'quick' ? 'quick' : null) }
        },
      })
      return
    }
    ambient(() => null)
    const t = $('title')
    t.innerHTML = `<div class="tt-card">
      <div class="tt-badge">3D 1인칭 반려견 행동교정 시뮬레이션</div>
      <h1 class="tt-logo"><span>우리 강아지</span><span>행복하개?</span></h1>
      <ol class="tt-flow">${D.PHASES.map((p) => `<li>${p.icon}<span>${p.label}</span></li>`).join('')}</ol>
      <div class="tt-btns">
        ${resumable ? `<button type="button" class="btn btn-honey big" data-t="resume">▶ 이어하기 <small>${esc(saved.dog.name)} · ${phaseLabel(saved.phase)}</small></button>` : ''}
        <button type="button" class="btn ${resumable ? '' : 'btn-honey'} big" data-t="new">🐾 새로 시작하기</button>
        <button type="button" class="btn big" data-t="life">🌱 일생 모드 <small>아기 강아지 → 노견</small></button>
      </div>
      <p class="tt-note">클릭 · Space로 대사 넘기기 · 숫자키로 선택 · 등장하는 훈련사는 가상의 인물이에요.</p>
    </div>`
    t.hidden = false
    t.onclick = (e) => {
      const b = e.target.closest('[data-t]')
      if (!b) return
      sfx.click()
      if (b.dataset.t === 'life') startLife()
      else if (b.dataset.t === 'resume') start(load())
      else { try { localStorage.removeItem(SAVE) } catch (err) {} start(null) }
    }
  }

  /* ---------- 입력: 손잡이 클릭, CCTV 단축키 ---------- */
  $('scene3d').addEventListener('pointerdown', (e) => {
    if (knobWait && W.pick(e.clientX, e.clientY, W.pickables)) knobWait()
  })
  $('scene3d').addEventListener('pointermove', (e) => {
    if (knobWait) $('scene3d').style.cursor = W.pick(e.clientX, e.clientY, W.pickables) ? 'pointer' : 'default'
  })
  document.addEventListener('keydown', (e) => {
    if (isField(e.target)) return
    if ($('cctv').hidden) return
    if (e.key === 's' || e.key === 'S') ccCatch()
    if (/^[1-3]$/.test(e.key) && !$('choices').classList.contains('show')) {
      const c = $('ccCams').querySelectorAll('button')[+e.key - 1]
      if (c) c.click()
    }
  })
  $('homeBtn').addEventListener('click', () => { sfx.click(); showTitle() })
  $('dogBtn').addEventListener('click', () => { sfx.click(); DOGV.toggle() })
  const muteBtn = $('muteBtn')
  muteBtn.textContent = sfx.muted ? '🔇' : '🔊'
  muteBtn.addEventListener('click', () => { muteBtn.textContent = sfx.toggle() ? '🔇' : '🔊' })

  if (U.FAST) document.documentElement.classList.add('fast')
  // 자동 테스트 드라이버가 읽는 창구
  window.HGFP = { get S() { return S }, get hint() { return U.chooseHint }, start, showTitle, startLife, sandbox, cast, player, observer: OBS, practice: PM, town: TOWN, season: SEASON, family: FAM, photo: PHOTO, life: LIFE, dogview: DOGV, adventure: ADV, more: MORE, deep: DEEP }
  // 첫 접속: 시네마틱 프롤로그 → 타이틀. ?skipintro 면 타이틀부터. 처음 화면 버튼으로 돌아올 때는 타이틀부터
  showTitle({ intro: !new URLSearchParams(location.search).has('skipintro') })
  // 개발용 화면 캡처 스크립트 (?devshot): 자유 교감 활동 화면을 바로 열어 멈춘다
  if (new URLSearchParams(location.search).has('devshot')) { const sc = document.createElement('script'); sc.src = '/dev/_shot.js'; document.body.appendChild(sc) }
})()
