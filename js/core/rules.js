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
    toy: [-6, -30], sniff: [-22, -38],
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
  // 숙제 기간 "오늘의 변수": 첫날은 없고, 같은 날짜·문제면 늘 같고, 이틀 연속 같은 변수는 나오지 않는다
  function hwTwist(problem, day, seed = '') {
    if (day <= 1) return null
    const list = (D.HW_TWISTS || []).filter((t) => !t.only || t.only === problem)
    if (!list.length) return null
    const at = (d) => {
      let h = 7
      for (const ch of `${seed}|${problem}|${d}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0
      h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0 // 비트를 고루 섞는다 (하위 비트만 쓰면 주기가 짧다)
      h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0
      return ((h ^ (h >>> 16)) >>> 0) % list.length
    }
    // 2일째부터 차례로 정하며, 전날 실제로 나온 변수와 같으면 다음 것으로 넘긴다
    let prev = -1, i = -1
    for (let d = 2; d <= day; d++) {
      i = at(d)
      if (i === prev) i = (i + 1) % list.length
      prev = i
    }
    return list[i]
  }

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

  /* ---------- 🏆 도그 스포츠: 나이에 맞는 종목 · 등급 ---------- */
  // 어질리티 대회는 보통 생후 18개월부터(클럽마다 다름), 연습은 6개월쯤부터 낮은 장애물로.
  // 노즈워크·랠리는 몸에 부담이 적어 아기 강아지(기초 놀이)·노견도 즐길 수 있다
  const SPORTS = {
    rally: { icon: '🪧', label: '랠리 오비디언스', puppy: 'play', senior: true },
    nose: { icon: '👃', label: '노즈워크 대회', puppy: 'play', senior: true },
    agility: { icon: '🏃', label: '어질리티 입문', puppy: 'no', senior: 'low' },
  }
  // age: 'puppy'(1살 미만) | 'adult' | 'senior' → { ok: 대회 출전 가능, mode: 'full'|'play'|'low'|'no' }
  function sportFit(id, age) {
    const s = SPORTS[id]
    if (!s) return { ok: false, mode: 'no' }
    if (age === 'puppy') return { ok: false, mode: s.puppy }
    if (age === 'senior') return s.senior === true ? { ok: true, mode: 'full' } : { ok: false, mode: 'low' }
    return { ok: true, mode: 'full' }
  }
  // 점수 비율로 리본: 90% 이상 금, 60% 이상 은, 그 밖엔 참가
  function sportRank(score, max) {
    const r = max ? score / max : 0
    return r >= 0.9 ? { id: 'gold', icon: '🥇', label: '금 리본' } : r >= 0.6 ? { id: 'silver', icon: '🥈', label: '은 리본' } : { id: 'join', icon: '🎗', label: '참가 리본' }
  }

  /* ---------- 🚄 반려견 동반 대중교통 (2026년 공개 안내 기준, 바뀔 수 있음) ---------- */
  const TRANSIT = {
    ktx: { icon: '🚄', label: '고속열차(KTX)', maxKg: 10, box: [45, 30, 25], note: '이동장(45×30×25cm 이내)에 넣고, 강아지와 이동장 무게를 합쳐 10kg 이하. 옆 좌석이 필요하면 정상 운임으로 따로 사야 해요' },
    plane: { icon: '✈️', label: '비행기 기내', maxKg: 7, box: null, note: '항공사마다 다르지만 보통 이동장 포함 7kg 이하만 기내에 함께 탈 수 있어요' },
    subway: { icon: '🚇', label: '지하철', maxKg: null, box: null, note: '강아지가 밖으로 보이지 않게 이동장에 넣었을 때만 탈 수 있어요 (보조견은 예외)' },
  }
  // 견종 몸무게(kg, 성견 평균에 가까운 게임용 값) × 나이
  const BREED_KG = { golden: 30, maltese: 3, poodle: 4, jindo: 18, shiba: 9, corgi: 12, mix: 8, schnauzer: 7 }
  function dogKg(breed, age, girth = 1) {
    const base = BREED_KG[breed] || 8
    return Math.round(base * (age === 'puppy' ? 0.45 : 1) * (1 + (girth - 1) * 1.2) * 10) / 10
  }
  // 이동장에 넣어 탈 수 있나: { ok, total, why }
  function transitCheck(mode, kg, carrierKg = 1.5, dims = [44, 30, 25]) {
    const t = TRANSIT[mode]
    if (!t) return { ok: false, total: kg, why: 'unknown' }
    const total = Math.round((kg + carrierKg) * 10) / 10
    if (t.maxKg && total > t.maxKg) return { ok: false, total, why: 'weight' }
    if (t.box && dims.some((d, i) => d > t.box[i])) return { ok: false, total, why: 'size' }
    return { ok: true, total, why: '' }
  }

  /* ---------- ⚖️ 체형 점수(BCS 1~9)와 하루 간식 ---------- */
  // girth(몸통 굵기 배율) 1.0 = 이상적(5점). 0.1마다 1점
  const bcsOf = (girth) => Math.max(1, Math.min(9, Math.round(5 + (girth - 1) * 10)))
  const bcsLabel = (b) => (b <= 3 ? '마른 편' : b <= 5 ? '이상적' : b <= 7 ? '과체중' : '비만')
  // 하루 필요 열량(대략): 70 × kg^0.75 × 1.6, 간식은 그중 10% 이내
  const dailyKcal = (kg) => Math.round(70 * Math.pow(Math.max(0.5, kg), 0.75) * 1.6)
  const treatBudget = (kg) => Math.round(dailyKcal(kg) * 0.1)
  // 하루 결과로 몸통 굵기가 아주 조금씩 바뀐다: 간식이 예산을 넘으면 +, 산책·놀이를 하면 −, 이상 체형 쪽으로 천천히 돌아온다
  function dietDay(girth, treatKcal, budget, active) {
    let g = girth
    const over = (treatKcal - budget) / Math.max(1, budget)
    g += over > 0 ? Math.min(0.05, over * 0.03) : 0
    if (active) g -= 0.015
    if (over <= 0 && g > 1) g -= 0.01
    if (g < 1 && over >= -0.5) g += 0.01
    return Math.round(Math.max(0.8, Math.min(1.4, g)) * 1000) / 1000
  }

  /* ---------- 🎒 재난 대비 비상 가방 ---------- */
  const GO_BAG = [
    { id: 'food', icon: '🥫', label: '사료 · 물(생수) 며칠 치', need: true },
    { id: 'leash', icon: '🦮', label: '여분 리드줄 · 하네스', need: true },
    { id: 'carrier', icon: '🧳', label: '이동장', need: true },
    { id: 'meds', icon: '💊', label: '먹는 약 · 접종 기록 사본', need: true },
    { id: 'photo', icon: '🖼', label: '보호자와 함께 찍은 사진', need: true },
    { id: 'bags', icon: '🧻', label: '배변 봉투 · 패드', need: true },
    { id: 'bed', icon: '🛏', label: '커다란 강아지 침대 통째로', need: false },
    { id: 'toys', icon: '🧸', label: '장난감 상자 전부', need: false },
    { id: 'snack', icon: '🍪', label: '간식만 한 봉지 가득', need: false },
  ]
  function bagScore(picked) {
    const need = GO_BAG.filter((x) => x.need).map((x) => x.id)
    const hit = need.filter((id) => picked.includes(id)).length
    const extra = picked.filter((id) => !need.includes(id)).length
    return { hit, need: need.length, extra, missing: need.filter((id) => !picked.includes(id)), ok: hit === need.length && extra === 0 }
  }

  /* ---------- 🚦 몸짓 도감: 신호등 색으로 읽는 강아지 몸짓 ---------- */
  // g = 편안해요(초록) · y = 불편해요, 거리를 주세요(노랑) · r = 멈추세요, 위험해요(빨강)
  const DEX = [
    { id: 'bow', c: 'g', icon: '🙇', label: '플레이 바우', desc: '앞다리를 쭉 뻗고 엉덩이를 들어요. "같이 놀자!"' },
    { id: 'wiggle', c: 'g', icon: '〰️', label: '엉덩이까지 흔드는 꼬리', desc: '몸 전체가 말랑하게 흔들려요. 반가워요' },
    { id: 'soft', c: 'g', icon: '😊', label: '느슨하게 벌린 입', desc: '입이 살짝 벌어지고 눈매가 부드러워요. 편안해요' },
    { id: 'roll', c: 'g', icon: '🛌', label: '편하게 뒹굴기', desc: '몸이 말랑하고 스스로 배를 보이며 뒹굴어요' },
    { id: 'lick', c: 'y', icon: '👅', label: '입술 핥기', desc: '음식이 없는데 혀로 코·입술을 핥아요. 살짝 불편해요' },
    { id: 'yawn', c: 'y', icon: '🥱', label: '하품', desc: '졸리지 않은데 하품을 해요. 긴장을 풀려는 신호예요' },
    { id: 'away', c: 'y', icon: '↩️', label: '고개 돌리기', desc: '눈을 피하고 고개를 돌려요. "그만해 줘"' },
    { id: 'whale', c: 'y', icon: '👁', label: '고래 눈', desc: '눈 흰자가 반달처럼 보여요. 불안해요' },
    { id: 'shake', c: 'y', icon: '💫', label: '몸 털기', desc: '젖지 않았는데 몸을 털어요. 긴장한 걸 털어 내요' },
    { id: 'paw', c: 'y', icon: '🐾', label: '앞발 한쪽 들기', desc: '멈칫하며 앞발을 들어요. 망설이고 있어요' },
    { id: 'freeze', c: 'r', icon: '🧊', label: '얼음처럼 굳기', desc: '몸이 딱 멈추고 숨을 참아요. 다음은 으르렁일 수 있어요' },
    { id: 'growl', c: 'r', icon: '😠', label: '으르렁', desc: '낮게 으르렁거려요. 혼내지 말고 바로 거리를 주세요' },
    { id: 'teeth', c: 'r', icon: '😬', label: '이빨 보이기', desc: '입술을 들어 이빨을 보여요. 물기 직전의 경고예요' },
    { id: 'tuck', c: 'r', icon: '🫣', label: '꼬리 말고 웅크리기', desc: '꼬리를 다리 사이에 말고 몸을 낮춰요. 아주 무서워요' },
  ]
  // 활동을 하면 그 활동에서 본 몸짓이 도감에 저절로 모인다
  const DEX_FROM = {
    ladder: ['lick', 'yawn', 'away', 'freeze', 'growl'], playread: ['bow', 'tuck', 'away'], vetcare: ['lick', 'yawn', 'tuck'],
    coop: ['lick', 'soft'], consent: ['shake', 'soft', 'wiggle'], quiz: ['whale', 'paw'], recall: ['bow'], kidsafe: ['teeth', 'freeze'],
    pet: ['soft'], ball: ['bow'], trick: ['wiggle'], sniff: ['soft'], toys: ['roll'], vetexam: ['lick'],
  }

  /* ---------- 🗓 돌봄 캘린더 (게임 속 권장 주기 · 실제로는 수의사와 정해요) ---------- */
  // y, m(0~11)의 날짜별 할 일: { 날짜: [{ icon, text }] }
  function careEvents(y, m, st) {
    const days = new Date(y, m + 1, 0).getDate()
    const ev = {}
    const add = (d, icon, text) => { if (d >= 1 && d <= days) (ev[d] = ev[d] || []).push({ icon, text }) }
    add(1, '💊', '심장사상충 예방약 (매달)')
    ;[7, 21].forEach((d) => add(d, '🛁', '목욕 (2~4주마다)'))
    ;[10, 24].forEach((d) => add(d, '✂️', '발톱 확인'))
    add(15, '⚖️', '체형 체크 (갈비뼈 만져 보기)')
    const ck = st && st.checkups && st.checkups.length ? st.checkups[st.checkups.length - 1] : null
    if (ck) {
      const gap = st.dog && st.dog.age === 'senior' ? 182 : 365
      const next = new Date(ck.t + gap * 864e5)
      if (next.getFullYear() === y && next.getMonth() === m) { add(next.getDate(), '🩺', '건강검진'); add(next.getDate(), '💉', '예방접종 확인') }
    }
    return ev
  }

  /* ---------- 🏅 업적 ---------- */
  function trophies(st) {
    const s = st || {}
    const f = s.fun || {}
    const sp = s.sports || {}
    const T = (id, icon, label, got) => ({ id, icon, label, got: !!got })
    return [
      T('cert', '🎓', '행동 교정 수료', s.phase === 'done'),
      T('trick', '🐕', '개인기 10번', (f.trick || 0) >= 10),
      T('nose', '👃', '노즈워크 탐정', (f.nose || 0) >= 3),
      T('gold', '🥇', '도그 스포츠 금 리본', Object.values(sp).some((x) => x.ribbon === 'gold')),
      T('all3', '🏆', '스포츠 3종 출전', ['rally', 'nose', 'agility'].every((k) => sp[k])),
      T('trip', '🚄', '첫 동반 여행', s.trips && s.trips.n),
      T('check', '📘', '건강검진 완료', s.checkups && s.checkups.length),
      T('bcs', '⚖️', '이상적인 체형', s.body && bcsOf(s.body.girth) <= 5 && bcsOf(s.body.girth) >= 4),
      T('bag', '🎒', '완벽한 비상 가방', s.gobag && s.gobag.ok),
      T('evac', '🚨', '대피 60초 이내', s.evac && s.evac.best <= 60),
      T('coop', '🤝', '협력 케어 4종', s.coop && s.coop.best >= 4),
      T('aid', '🩹', '응급 상황 만점', s.aid && s.aid.best === s.aid.total),
      T('dex', '📗', '몸짓 도감 10종', s.dex && Object.keys(s.dex).length >= 10),
      T('consent', '🤚', '동의 읽기 만점', s.consent && s.consent.best === 3),
      T('adopt', '🏠', '입양 3-3-3 완주', s.adopt && s.adopt.done),
      T('buddy', '🐶', '두 마리 함께', s.buddy && (f.buddy || 0) >= 1),
      T('coach', '🧑‍🏫', '훈련사 상담 3건', s.coach && s.coach.cases >= 3),
      T('kid', '🧒', '어린이 안전 만점', s.kidsafe && s.kidsafe.best === s.kidsafe.total),
      T('law', '📋', '펫티켓 법규 만점', s.law && s.law.best === s.law.total),
      T('myth', '❌', '잘못된 훈련법 가려내기', s.myth && s.myth.best === s.myth.total),
      T('toys', '🧩', '노리개 장난감', (f.toys || 0) >= 1),
      T('sniff', '🐽', '냄새 산책', (f.sniff || 0) >= 1),
      T('family', '👪', '가족 규칙 5개', s.family && s.family.rules && s.family.rules.length >= 5),
      T('streak', '🔥', '일일 미션 3일 연속', s.streak && s.streak.n >= 3),
    ]
  }

  /* ---------- 🧬 견종보다 개성: 강아지마다 다른 성격 ---------- */
  // 2022년 대규모 연구에서 견종은 개체 행동 차이의 약 9%만 설명했다 → 게임 속 성향은 "견종 10% + 개성 90%"
  const PERSONA_KEYS = [['soc', '사회성', '🤝'], ['energy', '에너지', '⚡'], ['sens', '예민함', '🌿'], ['curious', '호기심', '🔍'], ['indep', '독립성', '🦁']]
  function hashStr(str) {
    let h = 2166136261
    for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
    return h >>> 0
  }
  function personaOf(name, breed) {
    const B = D.BREEDS[breed] || {}
    let h = hashStr((name || '') + '|' + (breed || ''))
    const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h % 1000 / 1000 }
    const p = {}
    PERSONA_KEYS.forEach(([k]) => { p[k] = 25 + next() * 50 })
    // 견종은 살짝만 기울인다
    p.energy += ((B.energy || 1) - 1) * 40
    p.sens += ((B.sens || 1) - 1) * 40
    p.indep += ((B.alone || 1) < 1 ? 8 : (B.alone || 1) > 1 ? -8 : 0)
    PERSONA_KEYS.forEach(([k]) => { p[k] = Math.round(Math.max(5, Math.min(95, p[k]))) })
    return p
  }
  // 게임이 쓰는 성향 배율(기존 견종 energy·sens·alone 자리): 0.7 ~ 1.3
  function traits(st) {
    if (!st || !st.dog) return { energy: 1, sens: 1, alone: 1 }
    const B = D.BREEDS[st.dog.breed] || {}
    const p = st.persona || personaOf(st.dog.name, st.dog.breed)
    const m = (v) => 0.7 + (v / 100) * 0.6
    const mix = (b, v) => Math.round((0.1 * (b || 1) + 0.9 * m(v)) * 100) / 100
    return { energy: mix(B.energy, p.energy), sens: mix(B.sens, p.sens), alone: mix(B.alone, 100 - p.indep) }
  }
  const PROFILES = {
    soc: { icon: '🥳', label: '사교왕', text: '사람도 강아지도 좋아해요. 함께하는 놀이·칭찬이 최고의 보상이에요' },
    energy: { icon: '⚡', label: '에너자이저', text: '몸을 쓰는 걸 좋아해요. 산책·공놀이로 에너지를 먼저 풀어 주세요' },
    sens: { icon: '🌿', label: '섬세한 관찰자', text: '작은 변화도 잘 느껴요. 거리를 넉넉히, 천천히 익숙해지게 해 주세요' },
    curious: { icon: '🔍', label: '문제 해결사', text: '새로운 걸 탐색하고 푸는 걸 좋아해요. 노즈워크·퍼즐이 잘 맞아요' },
    indep: { icon: '🦁', label: '독립파', text: '혼자서도 잘 지내요. 억지로 안기보다 스스로 다가올 때 반겨 주세요' },
  }
  function profileOf(p) {
    const top = PERSONA_KEYS.map(([k]) => k).sort((a, b) => p[b] - p[a])[0]
    return { id: top, ...PROFILES[top] }
  }
  // 믹스견 DNA 검사(게임 속): 이름으로 정해지는 조상 견종 비율
  function ancestry(name, breed) {
    if (breed !== 'mix') return [[breed, 100]]
    const pool = ['jindo', 'poodle', 'shiba', 'maltese', 'corgi', 'schnauzer', 'golden']
    let h = hashStr(name + '#dna')
    const a = pool[h % pool.length]; h = Math.imul(h, 31) >>> 0
    let b = pool[h % pool.length]; if (b === a) b = pool[(h + 1) % pool.length]
    const pa = 40 + (h % 25), pb = 20 + ((h >>> 8) % 20)
    return [[a, pa], [b, pb], ['etc', 100 - pa - pb]]
  }

  /* ---------- 🤝 동네 강아지 친구 · 사회성 ---------- */
  const FRIENDS = [
    { id: 'coco', name: '코코', breed: 'poodle', who: '3단지 102동 이웃' },
    { id: 'mong', name: '몽이', breed: 'corgi', who: '소하로 꽃집' },
    { id: 'choco', name: '초코', breed: 'shiba', who: '반려견 놀이터 단골' },
    { id: 'gureum', name: '구름', breed: 'maltese', who: '8층 옆집' },
    { id: 'tan', name: '탄이', breed: 'jindo', who: '동물병원 대기실 친구' },
  ]
  // 사회성 지수 0~100: 친구 친밀도 + 함께 사는 강아지 + 가족 규칙
  function socialScore(st) {
    const s = st || {}
    const f = Object.values(s.friends || {}).reduce((a, b) => a + Math.min(5, b), 0) // 최대 25
    const raw = f * 2.4 + (s.buddy ? 20 : 0) + Math.min(5, (s.family && s.family.rules && s.family.rules.length) || 0) * 4
    return Math.round(Math.min(100, raw))
  }

  HG.rules = {
    PERSONA_KEYS, personaOf, traits, PROFILES, profileOf, ancestry, hashStr, FRIENDS, socialScore,
    DEX, DEX_FROM, careEvents, trophies,
    SPORTS, sportFit, sportRank, TRANSIT, BREED_KG, dogKg, transitCheck, bcsOf, bcsLabel, dailyKcal, treatBudget, dietDay, GO_BAG, bagScore,
    DAILY,dayKey, dailyPick, hwTwist, dailyInfo, dailyProgress, nextStreak, relapse,
    clickGrade, CLICK_PERFECT, rewardPlan, condition, condUse, condMood, condInit, LADDER, ladderPressure, ladderLevel,
    classify, cleanCustom,
    PASS, GREAT, TASKS_PER_DAY, EXTRA_DAYS, clamp, f,
    severity, homeworkDays, severityLabel, initialGauges, newState, addGauges,
    cctvBeats, catchSignal, lessonScore, applyLesson,
    startHomework, dayDelta, finishDay, eventDue, resolveEvent, doneForDay, skipRemaining, homeworkDone, compliance,
    evaluate, retryRound, finalLine,
  }
})()
