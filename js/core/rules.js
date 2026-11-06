/* 게임 규칙. DOM·Three.js에 접근하지 않는 순수 함수만 두어 test.html에서 그대로 검증한다.
   무작위 요소가 없어서 같은 설문 + 같은 선택이면 항상 같은 결과가 나온다.

   게이지 3종 (0~100)
   - bond     호감도: 강아지가 보호자를 믿고 따르는 정도
   - progress 교정도: 문제 행동이 고쳐진 정도. 최종 점검 합격선은 PASS
   - stress   스트레스: 높을수록 문제 행동이 쉽게 터진다 */
(function () {
  const HG = (window.HG = window.HG || {})
  const D = HG.data

  const PASS = 70
  const GREAT = 88
  const TASKS_PER_DAY = 3
  const HOMEWORK_TOTAL = 62 // 숙제를 100% 했을 때 기간 전체에서 오르는 교정도
  const EXTRA_DAYS = 7

  const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v * 10) / 10))

  function ctx(S) {
    const p = D.PROBLEMS[S.dog.problem]
    return { name: S.dog.name, breed: (D.BREEDS[S.dog.breed] || {}).label || '', short: p ? p.short : '' }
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
        cam: b.cam, t: b.t, tone: R.tone, response: r,
        act: 'response',
        cap: b.caps[r] || b.caps.mixed,
        say: (b.says && b.says[r]) || R.say,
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
  // choice: tries = 몇 번째에 맞혔는지(1이 최고). skill(실습): grade = perfect|good|miss
  function lessonScore(lesson, res) {
    if (lesson.type === 'skill') {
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

  /* ---------- 설문: 보호자가 직접 적은 고민 ---------- */
  // 글 속 낱말(D.PROBLEMS[*].keys)을 세어 가장 비슷한 유형을 고른다. 하나도 안 맞으면 null (보호자가 직접 고른다)
  function classify(text) {
    const t = String(text || '').replace(/\s+/g, ' ')
    const tight = t.replace(/\s/g, '')
    let best = null, top = 0
    for (const [id, p] of Object.entries(D.PROBLEMS)) {
      const score = (p.keys || []).reduce((n, k) => n + (t.includes(k) || tight.includes(k.replace(/\s/g, '')) ? k.replace(/\s/g, '').length : 0), 0)
      if (score > top) { top = score; best = id }
    }
    return best
  }
  // 직접 적은 글은 화면에 그대로 보여 주므로 꺾쇠·중괄호(대사 자리 표시)를 지우고 40자로 자른다
  const cleanCustom = (text) => String(text || '').replace(/[<>{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40)

  /* ---------- 클리커 타이밍: 행동이 나온 뒤 몇 초 만에 눌렀나 ---------- */
  // 0.4초 안이면 PERFECT, 행동이 이어지는 동안(창 안)이면 GOOD, 창이 닫힌 뒤면 LATE(다른 행동을 강화), 행동 전이면 EARLY
  const CLICK_PERFECT = 0.4
  function clickGrade(dt, windowSec) {
    if (dt < 0) return 'early'
    if (dt <= CLICK_PERFECT) return 'perfect'
    if (dt <= windowSec) return 'good'
    return 'late'
  }

  /* ---------- 숙제 보상 스케줄: 연속 강화 → 간헐 강화 → 생활 보상 ---------- */
  function rewardPlan(day, days) {
    const u = days > 1 ? (day - 1) / (days - 1) : 0
    if (u < 0.34) return { id: 'every', ratio: 100, icon: '🍖', label: '매번 간식', sub: '새 행동을 배우는 중이라 성공할 때마다 바로 간식을 줘요 (연속 강화).' }
    if (u < 0.67) return { id: 'some', ratio: 50, icon: '🎲', label: '가끔 간식 · 매번 칭찬', sub: '이제 두세 번에 한 번만 간식, 나머지는 칭찬으로. 언제 나올지 모르면 더 열심히 해요 (간헐 강화).' }
    return { id: 'praise', ratio: 20, icon: '💬', label: '칭찬 · 놀이 · 산책으로', sub: '간식은 아주 가끔. 칭찬·쓰다듬기·산책 같은 생활 보상으로 바꿔 가요 (간식 줄이기).' }
  }

  /* ---------- 강아지 컨디션: 에너지·심심함은 실제 시간이 지나면 쌓이고, 활동으로 풀린다 ---------- */
  const COND_USE = {
    walk: [-35, -40], nose: [-15, -30], ball: [-14, -16], trick: [-5, -12], teach: [-8, -18],
    ladder: [-4, -10], depart: [-6, -12], pet: [0, -4], treat: [2, -3], quiz: [0, -5], lift: [0, -6], mission: [-20, -25],
  }
  const condInit = (now) => ({ energy: 55, bored: 20, at: now })
  // k: 견종 활동량(BREEDS.energy). 활동량이 많을수록 에너지·심심함이 빨리 쌓인다
  function condition(c, now, k = 1) {
    const s = c ? { ...c } : condInit(now)
    const h = Math.max(0, (now - (s.at == null ? now : s.at)) / 3.6e6)
    s.energy = clamp(s.energy + h * 14 * k, 0, 100) // 쉬면 에너지가 차오르고
    s.bored = clamp(s.bored + h * 10 * k, 0, 100) // 혼자 있으면 심심해진다
    s.at = now
    return s
  }
  function condUse(c, kind) {
    const [e, b] = COND_USE[kind] || [0, 0]
    return { ...c, energy: clamp(c.energy + e, 0, 100), bored: clamp(c.bored + b, 0, 100) }
  }
  // 다시 만났을 때 보여 줄 행동: 심심함·에너지가 넘치면 우다다/물건 물어뜯기
  const condMood = (c) => (c.bored >= 60 ? 'chew' : c.energy >= 80 ? 'zoomies' : c.energy <= 25 ? 'sleepy' : 'happy')

  /* ---------- 스트레스 사다리(의사소통 사다리): 0 편안 ~ 6 입질 ---------- */
  const LADDER = [
    { id: 'ok', icon: '😊', label: '편안해요' },
    { id: 'lick', icon: '👅', label: '입술 핥기' },
    { id: 'yawn', icon: '🥱', label: '하품' },
    { id: 'away', icon: '↩️', label: '고개 돌리기' },
    { id: 'freeze', icon: '🧊', label: '몸이 굳어요' },
    { id: 'growl', icon: '😠', label: '으르렁' },
    { id: 'snap', icon: '⚡', label: '입질' },
  ]
  // 다가오는 압박: 가까울수록, 정면으로 볼수록, 빠르게 다가올수록 커진다
  function ladderPressure(dist, facing, approach, comfort = 2.6) {
    const zone = comfort + 1 // 편안 거리 밖 1m부터 조금씩 신경 쓰기 시작한다
    const near = Math.max(0, zone - dist) / zone
    const front = facing > 0.7 ? 1 : facing > 0.3 ? 0.6 : 0.25 // 몸을 옆으로 돌리면 덜 위협적이다
    return near * 2.2 * front + Math.max(0, approach) * (dist < zone ? 0.9 : 0)
  }
  const ladderLevel = (stress) => clamp(Math.floor(stress), 0, LADDER.length - 1)

  /* ---------- 일일 미션 · 연속 기록 ---------- */
  const DAILY = [
    { k: 'pet', n: 3, label: '🤚 쓰다듬기 3번' }, { k: 'ball', n: 2, label: '🎾 공놀이 2번' }, { k: 'treat', n: 2, label: '🦴 간식 주기 2번' },
    { k: 'walk', n: 1, label: '🦮 산책 나가기' }, { k: 'trick', n: 2, label: '🐕 개인기 2번' }, { k: 'nose', n: 1, label: '👃 노즈워크 1번' },
    { k: 'quiz', n: 2, label: '🧠 마음 읽기 2문제' }, { k: 'teach', n: 1, label: '💡 개인기 가르치기' }, { k: 'ladder', n: 1, label: '🧭 거리 읽기' },
    { k: 'depart', n: 1, label: '🚪 외출 연습' }, { k: 'photo', n: 1, label: '📸 사진 1장' }, { k: 'faq', n: 1, label: '💬 훈련사에게 질문' },
  ]
  const BIG = ['ladder', 'depart', 'teach']
  const pad = (n) => String(n).padStart(2, '0')
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
  // 날짜로 정해지는 오늘의 미션 3개 (같은 날엔 늘 같다, 큰 활동은 하나까지)
  function dailyPick(key, n = 3) {
    let h = 0
    for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    const out = []
    for (let i = 0; out.length < n && i < 64; i++) {
      h = (h * 1103515245 + 12345) >>> 0
      const m = DAILY[h % DAILY.length]
      if (out.includes(m.k)) continue
      if (BIG.includes(m.k) && out.some((k) => BIG.includes(k))) continue
      out.push(m.k)
    }
    return out
  }
  const dailyInfo = (k) => DAILY.find((m) => m.k === k)
  function dailyProgress(daily, fun = {}) {
    return daily.picks.map((k) => { const m = dailyInfo(k); const got = Math.max(0, (fun[k] || 0) - (daily.base[k] || 0)); return { ...m, got: Math.min(m.n, got), ok: got >= m.n } })
  }
  // 어제 다 했으면 +1, 오늘 이미 셌으면 그대로, 하루 이상 비면 1부터
  function nextStreak(st, key) {
    if (st && st.last === key) return st
    const y = dayKey(new Date(key + 'T12:00:00').getTime() - 864e5)
    return { last: key, n: st && st.last === y ? st.n + 1 : 1 }
  }

  /* ---------- 다시 보는 관찰 카메라: 교정이 유지되고 있나 ---------- */
  // 교정도가 낮거나, 심심함이 쌓였거나, 연습을 3일 넘게 쉬었으면 문제 행동이 조금 다시 나온다
  function relapse(st, cond, now) {
    const idle = st.lastPractice ? (now - st.lastPractice) / 864e5 : 0
    const why = []
    if (st.g.progress < 80) why.push('progress')
    if (cond && cond.bored >= 60) why.push('bored')
    if (idle >= 3) why.push('idle')
    return why
  }

  HG.rules = {
    DAILY, dayKey, dailyPick, dailyInfo, dailyProgress, nextStreak, relapse,
    clickGrade, CLICK_PERFECT, rewardPlan, condition, condUse, condMood, condInit, LADDER, ladderPressure, ladderLevel,
    classify, cleanCustom,
    PASS, GREAT, TASKS_PER_DAY, EXTRA_DAYS, clamp, f,
    severity, homeworkDays, severityLabel, initialGauges, newState, addGauges,
    cctvBeats, catchSignal, lessonScore, applyLesson,
    startHomework, dayDelta, finishDay, eventDue, resolveEvent, doneForDay, skipRemaining, homeworkDone, compliance,
    evaluate, retryRound, finalLine,
  }
})()
