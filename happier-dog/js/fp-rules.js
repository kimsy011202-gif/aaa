/* 1인칭 모드 규칙. DOM에 접근하지 않는 순수 함수만 두어 test-fp.html에서 그대로 검증한다.
   무작위 요소가 없어서 같은 설문 + 같은 선택이면 항상 같은 결과가 나온다.

   게이지 3종 (0~100)
   - bond     호감도: 강아지가 보호자를 믿고 따르는 정도
   - progress 교정도: 문제 행동이 고쳐진 정도. 최종 점검 합격선은 PASS
   - stress   스트레스: 높을수록 문제 행동이 쉽게 터진다 */
(function () {
  const HG = (window.HG = window.HG || {})
  const D = HG.fp.data

  const PASS = 70
  const GREAT = 88
  const TASKS_PER_DAY = 3
  const HOMEWORK_TOTAL = 62 // 숙제를 100% 했을 때 기간 전체에서 오르는 교정도
  const EXTRA_DAYS = 7

  const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v * 10) / 10))

  function ctx(S) {
    const p = D.PROBLEMS[S.dog.problem]
    return { name: S.dog.name, breed: (HG.art.BREEDS[S.dog.breed] || {}).label || '', short: p ? p.short : '' }
  }
  const f = (S, text) => HG.fill(text, ctx(S))

  /* ---------- 1단계: 설문 → 심각도·숙제 기간 ---------- */
  function severity(dog, answers) {
    const p = D.PROBLEMS[dog.problem]
    let s = p.base
    s += (D.AGES.find((a) => a.id === dog.age) || { sev: 0 }).sev
    D.QUESTIONS.forEach((q) => {
      const o = q.options.find((x) => x.id === answers[q.id])
      if (o) s += o.sev
    })
    s += 5 * (dog.extra || []).length // 문제가 겹칠수록 더 오래 걸린다
    return clamp(s)
  }

  // 7·14·21·30일 네 단계. 경계값은 test-fp.html에서 확인한다
  function homeworkDays(sev) {
    if (sev < 50) return 7
    if (sev < 64) return 14
    if (sev < 78) return 21
    return 30
  }

  function severityLabel(sev) {
    return sev < 50 ? '가벼움' : sev < 64 ? '보통' : sev < 78 ? '심함' : '매우 심함'
  }

  function initialGauges(sev) {
    return { bond: clamp(68 - sev * 0.4), progress: 0, stress: clamp(sev * 0.85) }
  }

  function newState(dog, answers) {
    const sev = severity(dog, answers)
    const g = initialGauges(sev)
    return {
      v: 1,
      phase: 'cctv',
      dog: { ...dog, extra: [...(dog.extra || [])] },
      answers: { ...answers },
      sev,
      days: homeworkDays(sev),
      g,
      before: { ...g },
      snap: { ...g }, // 단계 시작 시점 게이지. 중간에 새로고침하면 여기로 되돌린 뒤 그 단계를 처음부터 다시 한다
      caught: [],
      lessons: [],
      hw: null,
      round: 1,
      result: null,
    }
  }

  function addGauges(S, d) {
    const out = {}
    for (const k of ['bond', 'progress', 'stress']) {
      if (!d[k]) continue
      const before = S.g[k]
      S.g[k] = clamp(S.g[k] + d[k])
      out[k] = Math.round((S.g[k] - before) * 10) / 10
    }
    return out
  }

  /* ---------- 2단계: 관찰 카메라 장면 목록 ---------- */
  function cctvBeats(S) {
    const p = D.PROBLEMS[S.dog.problem]
    const r = S.answers.response
    const out = p.cctv.map((b) => {
      if (!b.response) return { ...b }
      const R = D.RESPONSE[r] || D.RESPONSE.mixed
      return {
        cam: b.cam, t: b.t, tone: R.tone, prop: b.prop || null,
        cap: b.caps[r] || b.caps.mixed,
        say: (b.says && b.says[r]) || R.say,
        dog: { mood: S.dog.problem === 'guard' && r === 'scold' ? 'guard' : R.dog, x: 46 },
        guardian: { mood: R.guardian, x: 70 },
        signal: r === 'ignore' ? null : '보호자의 잘못된 대처',
      }
    })
    // 함께 고른 다른 문제는 대표 장면 하나씩 이어 붙인다
    ;(S.dog.extra || []).forEach((id) => {
      const sec = D.PROBLEMS[id] && D.PROBLEMS[id].cctv.find((b) => b.secondary)
      if (sec) out.push({ ...sec, t: '추가', extraOf: id })
    })
    if (['none', 'short'].includes(S.answers.walk) || r === 'scold') out.push({ ...D.BOND_BEAT })
    return out
  }

  // 신호 포착: 그 장면에 신호가 있을 때만 점수
  function catchSignal(S, beatIndex, beat) {
    if (!beat || !beat.signal) return { ok: false }
    if (S.caught.includes(beatIndex)) return { ok: false, dup: true }
    S.caught.push(beatIndex)
    return { ok: true, delta: addGauges(S, { progress: 1.5, bond: 0.5 }) }
  }

  /* ---------- 3단계: 현장 솔루션 ---------- */
  // choice: tries = 몇 번째에 맞혔는지(1이 최고). timing: grade = perfect|good|miss
  function lessonScore(lesson, res) {
    if (lesson.type === 'timing') {
      return res.grade === 'perfect' ? { progress: 13, bond: 5, stress: -6 }
        : res.grade === 'good' ? { progress: 9, bond: 3, stress: -4 }
          : { progress: 3, bond: 0, stress: 0 }
    }
    return res.tries <= 1 ? { progress: 12, bond: 5, stress: -5 }
      : res.tries === 2 ? { progress: 7, bond: 2, stress: -2 }
        : { progress: 3, bond: 0, stress: 0 }
  }

  function applyLesson(S, idx, res) {
    const lesson = D.PROBLEMS[S.dog.problem].lessons[idx]
    const d = lessonScore(lesson, res)
    S.lessons[idx] = { ...res }
    return addGauges(S, d)
  }

  /* ---------- 4단계: 숙제 ---------- */
  function startHomework(S, days) {
    S.hw = { days, day: 1, log: [], event: null, eventDay: Math.ceil(days / 2), skipped: false }
    return S.hw
  }

  // 하루치 변화량. 숙제를 많이 할수록 교정도·호감도가 오르고 스트레스가 내려간다
  function dayDelta(S, done) {
    const n = S.hw.days
    const rate = done / TASKS_PER_DAY
    if (!done) return { bond: -0.5, stress: 1.5 }
    return {
      progress: (HOMEWORK_TOTAL / n) * rate,
      bond: (24 / n) * rate,
      stress: -((S.snap.stress * 0.85) / n) * rate,
    }
  }

  function diaryOf(S, done) {
    const H = D.PROBLEMS[S.dog.problem].homework
    if (!done) return f(S, D.MESSAGES.zero)
    const stage = S.g.progress < 45 ? 'early' : S.g.progress < 72 ? 'mid' : 'late'
    return f(S, H.diary[stage])
  }

  function finishDay(S, done) {
    const hw = S.hw
    done = Math.max(0, Math.min(TASKS_PER_DAY, done | 0))
    const delta = addGauges(S, dayDelta(S, done))
    const entry = { day: hw.day, done, diary: diaryOf(S, done) }
    hw.log.push(entry)
    hw.day += 1
    return { entry, delta }
  }

  const eventDue = (S) => S.hw && !S.hw.event && S.hw.day === S.hw.eventDay

  function resolveEvent(S, optId) {
    const ev = D.PROBLEMS[S.dog.problem].homework.event
    const o = ev.options.find((x) => x.id === optId) || ev.options[0]
    S.hw.event = { id: o.id, ok: !!o.ok }
    return { ok: !!o.ok, fb: f(S, o.fb), delta: addGauges(S, o.ok ? { progress: 3, bond: 2 } : { progress: -4, stress: 4 }) }
  }

  // 이행률 rate(0~1)만큼 남은 날을 한꺼번에 진행한다.
  // 날마다 "지금까지 누적 목표 개수 - 이미 한 개수"만큼 해서, 몇 일이든 평균이 rate에 맞는다
  function doneForDay(rate, dayIdx) {
    const want = Math.round(rate * TASKS_PER_DAY * dayIdx)
    const had = Math.round(rate * TASKS_PER_DAY * (dayIdx - 1))
    return Math.max(0, Math.min(TASKS_PER_DAY, want - had))
  }

  function skipRemaining(S, rate) {
    const hw = S.hw
    const days = []
    let i = 0
    hw.skipped = true
    while (hw.day <= hw.days) {
      if (eventDue(S)) {
        const ev = D.PROBLEMS[S.dog.problem].homework.event
        const pick = ev.options.find((o) => (rate >= 0.7 ? o.ok : !o.ok))
        resolveEvent(S, pick.id)
      }
      i += 1
      days.push(finishDay(S, doneForDay(rate, i)).entry)
    }
    return days
  }

  const homeworkDone = (S) => !!S.hw && S.hw.day > S.hw.days

  function compliance(S) {
    if (!S.hw || !S.hw.log.length) return 0
    const total = S.hw.log.reduce((n, d) => n + d.done, 0)
    return Math.round((total / (S.hw.log.length * TASKS_PER_DAY)) * 100)
  }

  /* ---------- 5단계: 최종 점검 ---------- */
  function evaluate(S) {
    const pct = compliance(S)
    const p = S.g.progress
    const grade = p >= GREAT ? 'great' : p >= PASS ? 'pass' : 'retry'
    const label = { great: '대성공', pass: '합격', retry: '조금만 더' }[grade]
    const fb = []
    fb.push(pct >= 85 ? `숙제 이행률 ${pct}%. 거의 매일 빠짐없이 하셨네요. 결과가 그대로 보여요.`
      : pct >= 60 ? `숙제 이행률 ${pct}%. 바쁜 와중에도 꾸준히 해 주셨어요.`
        : `숙제 이행률 ${pct}%. 솔직히 말씀드리면, 숙제가 많이 부족했어요.`)
    const good = (S.lessons || []).filter((l) => l && (l.tries === 1 || l.grade === 'perfect')).length
    fb.push(good >= 2 ? '현장 교육 때 배운 걸 정확하게 기억하고 계셨어요.' : '현장 교육 때 헷갈렸던 부분도 숙제하면서 많이 익숙해지셨어요.')
    if (S.hw && S.hw.event) fb.push(S.hw.event.ok ? '중간 고비 때 배운 대로 대처하신 게 정말 컸어요.' : '중간 고비 때 한 번 흔들렸지만, 다시 돌아오신 게 중요해요.')
    return { grade, label, pass: grade !== 'retry', compliance: pct, fb }
  }

  // 불합격이면 7일 추가 숙제로 돌아간다
  function retryRound(S) {
    S.round += 1
    S.snap = { ...S.g }
    S.phase = 'homework'
    startHomework(S, EXTRA_DAYS)
    return S
  }

  function finalLine(S, pass) {
    const p = D.PROBLEMS[S.dog.problem]
    return f(S, pass ? p.final.pass : p.final.partial)
  }

  HG.fp.rules = {
    PASS, GREAT, TASKS_PER_DAY, EXTRA_DAYS, clamp, f,
    severity, homeworkDays, severityLabel, initialGauges, newState, addGauges,
    cctvBeats, catchSignal, lessonScore, applyLesson,
    startHomework, dayDelta, finishDay, eventDue, resolveEvent, doneForDay, skipRemaining, homeworkDone, compliance,
    evaluate, retryRound, finalLine,
  }
})()
