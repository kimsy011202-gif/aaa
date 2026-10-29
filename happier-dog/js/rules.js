/* 게임 규칙: 상태값 갱신, 행동 유형 추정, 원인 분석, 전략 추천, 훈련 결과 평가.
   DOM에 접근하지 않는 순수 함수만 두어 test.html에서 그대로 검증한다.
   같은 상태 + 같은 선택이면 항상 같은 결과가 나온다(무작위 없음). */
(function () {
  const HG = (window.HG = window.HG || {})
  const D = HG.data

  /* ---------- 한국어 조사 ---------- */
  function hasBatchim(word) {
    const ch = String(word || '').trim().slice(-1)
    const code = ch.charCodeAt(0) - 0xac00
    if (code < 0 || code > 11171) return { yes: /[136780lmnr]$/i.test(ch), rieul: /[178l]$/i.test(ch) } // 영문·숫자 끝은 읽는 소리로 대략 처리
    const jong = code % 28
    return { yes: jong !== 0, rieul: jong === 8 }
  }
  // {key} 또는 {key:받침있을때/없을때}
  function fill(text, ctx) {
    return String(text).replace(/\{(\w+)(?::([^/}]+)\/([^}]+))?\}/g, (m, key, a, b) => {
      const v = ctx[key]
      if (v == null) return m
      if (!a) return v
      const bt = hasBatchim(v)
      if (a === '으로') return v + (bt.yes && !bt.rieul ? '으로' : '로')
      return v + (bt.yes ? a : b)
    })
  }

  const KEYS = ['excite', 'anxiety', 'trust', 'sensitivity', 'progress']
  const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)))

  const problemOf = (S) => D.PROBLEMS[S.dog.problem]
  const qById = (id) => D.QUESTIONS.find((q) => q.id === id)
  const optOf = (S, qid) => {
    const q = qById(qid)
    return q && q.options.find((o) => o.id === S.answers[qid])
  }
  function ctxOf(S) {
    const p = S.dog && S.dog.problem ? problemOf(S) : null
    const objOpt = S.answers ? optOf(S, 'g_what') : null
    return {
      name: S.dog ? S.dog.name : '',
      breed: S.dog ? (HG.art.BREEDS[S.dog.breed] || {}).label : '',
      short: p ? p.short : '',
      stim: p ? p.stim : '',
      stimSoft: p ? p.stimSoft : '',
      place: p ? p.place : '',
      obj: objOpt ? objOpt.obj : '밥그릇',
    }
  }
  const f = (S, t) => fill(t, ctxOf(S))

  /* ---------- 1단계: 접수와 상담 ---------- */
  function initialStats(problemId, age) {
    const b = D.PROBLEMS[problemId].base
    const s = { ...b, progress: 0 }
    if (age === 'puppy') s.excite += 10
    if (age === 'senior') { s.anxiety += 5; s.sensitivity += 5 }
    return s
  }

  function detectProblem(text) {
    const scores = Object.entries(D.PROBLEMS).map(([id, p]) => [id, p.keys.reduce((n, re) => n + (re.test(text) ? 1 : 0), 0)])
    scores.sort((a, b) => b[1] - a[1])
    if (!scores[0][1] || scores[0][1] === scores[1][1]) return null // 근거가 없거나 애매하면 직접 고르게 한다
    return scores[0][0]
  }

  function optionsFor(q, problemId) {
    return q.options.filter((o) => !o.only || o.only.includes(problemId))
  }

  function questionQueue(problemId) {
    return D.QUESTIONS
      .filter((q) => q.problems === 'all' || q.problems.includes(problemId))
      .sort((a, b) => a.round - b.round)
      .map((q) => q.id)
  }

  function matchAnswer(q, text, problemId) {
    const allowed = optionsFor(q, problemId).map((o) => o.id)
    for (const [re, id] of q.detect || []) if (re.test(text) && allowed.includes(id)) return id
    return null
  }

  // 자유 서술에서 이미 답이 나온 질문은 다시 묻지 않는다
  function detectAnswers(text, problemId) {
    const found = {}
    for (const qid of questionQueue(problemId)) {
      const id = matchAnswer(qById(qid), text, problemId)
      if (id) found[qid] = id
    }
    return found
  }

  // 상담 답변은 '관찰 반영'이다. 실제 훈련 전 추정치이므로 10~90 사이로 둔다.
  function applyAnswer(S, qid, optId) {
    const q = qById(qid)
    const opt = q.options.find((o) => o.id === optId)
    S.answers[qid] = optId
    const before = { ...S.stats }
    for (const [k, v] of Object.entries(opt.fx || {})) S.stats[k] = clamp(S.stats[k] + v, 10, 90)
    for (const fl of opt.flags || []) S.flags[fl] = true
    return { opt, delta: diff(before, S.stats) }
  }

  function diff(a, b) {
    const d = {}
    for (const k of KEYS) if (b[k] !== a[k]) d[k] = b[k] - a[k]
    return d
  }

  /* ---------- 행동 유형 ---------- */
  function typeScores(S) {
    const sc = Object.fromEntries(Object.keys(D.TYPES).map((k) => [k, 0]))
    if (!S.dog || !S.dog.problem) return sc
    for (const [k, v] of Object.entries(problemOf(S).types)) sc[k] += v
    if (S.dog.age === 'puppy') { sc.impulsive += 1; sc.energy += 1 }
    if (S.dog.age === 'senior') sc.anxious += 1
    for (const qid of Object.keys(S.answers)) {
      const o = optOf(S, qid)
      for (const [k, v] of Object.entries((o && o.types) || {})) sc[k] += v
    }
    return sc
  }

  function answeredCount(S) {
    return Object.keys(S.answers || {}).filter((qid) => !(optOf(S, qid) || {}).verify).length
  }

  // 정보가 부족하면 빈 배열(= '분석 중'). 복합 유형 허용.
  function activeTypes(S) {
    if (answeredCount(S) < 2) return []
    const sc = typeScores(S)
    const sorted = Object.entries(sc).sort((a, b) => b[1] - a[1])
    let on = sorted.filter(([, v]) => v >= 3)
    if (!on.length && sorted[0][1] >= 2) on = [sorted[0]]
    return on.slice(0, 3).map(([k]) => k)
  }

  function risk(stats, flags = {}) {
    if (!stats) return 'mid'
    const peak = Math.max(stats.excite, stats.anxiety)
    if (peak >= 80) return 'high'
    if (flags.bite) return peak >= 55 ? 'high' : 'mid'
    if (peak >= 60 || stats.sensitivity >= 75 || flags.growl) return 'mid'
    return 'low'
  }

  /* ---------- 2단계: 원인 분석 ---------- */
  const HYPOTHESES = [
    { id: 'energy', when: (S) => ['wfew', 'w0'].includes(S.answers.walk), t: '활동량이 부족해 쌓인 에너지가 흥분과 예민함으로 나타날 수 있어요.', s: (S) => (S.answers.walk === 'w0' ? 3 : 2), basis: ['walk'] },
    { id: 'fear', when: (S) => S.answers.r_body === 'fear' || S.answers.d_react === 'fear' || S.answers.r_history === 'attacked', t: '자극을 위협으로 느껴 먼저 짖어서 거리를 벌리려는 방어 반응일 수 있어요.', s: (S) => 1 + [S.answers.r_body === 'fear' || S.answers.d_react === 'fear', S.answers.r_history === 'attacked'].filter(Boolean).length, basis: ['r_body', 'd_react', 'r_history'] },
    { id: 'excite', when: (S) => S.answers.r_body === 'approach' || S.answers.d_react === 'greet' || S.dog.problem === 'jumping', t: '반가움과 흥분을 스스로 가라앉히는 법을 아직 충분히 배우지 못했을 수 있어요.', s: (S) => (S.dog.age === 'puppy' ? 3 : 2), basis: ['r_body', 'd_react', 'j_when'] },
    { id: 'threshold', when: (S) => S.answers.r_body === 'distance' || S.answers.d_react === 'follow', t: '감당할 수 있는 거리·강도를 넘는 순간 반응이 터지는 것으로 보여요.', s: () => 2, basis: ['r_body', 'd_react'] },
    { id: 'reinforce', when: (S) => S.flags.soothe || S.flags.reinforced, t: '사람의 반응이 의도치 않게 그 행동을 보상해 왔을 수 있어요.', s: (S) => (S.flags.soothe && S.flags.reinforced ? 3 : 2), basis: ['response', 'j_people'] },
    { id: 'punish', when: (S) => S.flags.punish, t: '혼내거나 당기는 대처가 자극과 불쾌한 경험을 연결해 불안을 키웠을 수 있어요.', s: (S) => (activeTypes(S).includes('anxious') ? 3 : 2), basis: ['response'] },
    { id: 'inconsistent', when: (S) => S.flags.inconsistent, t: '상황·사람마다 반응이 달라 {name:이/가} 규칙을 예측하기 어려웠을 수 있어요.', s: () => 2, basis: ['response', 'j_people'] },
    { id: 'rest', when: (S) => ['follow', 'noplace'].includes(S.answers.rest), t: '충분히 쉬지 못해 작은 자극에도 쉽게 예민해졌을 수 있어요.', s: (S) => (S.answers.rest === 'follow' ? 2 : 1), basis: ['rest'] },
    { id: 'pain', when: (S) => S.flags.vet, t: '통증이나 몸의 불편함이 행동에 영향을 주고 있을 수 있어요. 진료로 먼저 확인해야 해요.', s: () => 3, basis: ['health'] },
    { id: 'resource', when: (S) => S.dog.problem === 'resource', t: '"사람이 다가오면 잃는다"는 예상 때문에 {obj:을/를} 지키려는 행동일 수 있어요.', s: (S) => (S.flags.takeaway ? 3 : 2), basis: ['g_what', 'response'] },
    { id: 'envOften', when: (S) => S.answers.d_freq === 'often', t: '잦은 초인종 자극 때문에 경계하는 습관이 굳어졌을 수 있어요.', s: () => 2, basis: ['d_freq'] },
    { id: 'envRare', when: (S) => S.answers.d_freq === 'rare', t: '방문객이 드물어 낯선 소리·사람에 익숙해질 기회가 적었을 수 있어요.', s: () => 1, basis: ['d_freq'] },
    { id: 'alone', when: (S) => S.dog.problem === 'alone', t: '보호자와 떨어지는 것 자체를 큰 위협으로 느껴 불안이 커지는 것일 수 있어요.', s: (S) => (S.flags.bigGoodbye || S.answers.a_time === 'long' ? 3 : 2), basis: ['a_goodbye', 'a_time'] },
    { id: 'goodbye', when: (S) => S.answers.a_goodbye === 'big' || S.answers.a_goodbye === 'sneak', t: '외출 방식이 외출을 더 큰 사건으로 만들고 있을 수 있어요.', s: () => 2, basis: ['a_goodbye'] },
    { id: 'longAlone', when: (S) => S.answers.a_time === 'long', t: '혼자 있는 시간이 길어 지루함과 불안이 함께 쌓였을 수 있어요.', s: () => 2, basis: ['a_time'] },
    { id: 'senior', when: (S) => S.dog.age === 'senior', t: '나이가 들며 청력·시력이 변해 더 쉽게 놀랄 수 있어요.', s: () => 1, basis: [] },
    { id: 'puppy', when: (S) => S.dog.age === 'puppy', t: '아직 어려서 충동을 조절하는 힘이 자라는 중이에요.', s: () => 2, basis: [] },
  ]

  const CHECKS = {
    reactive: '반응이 시작되는 정확한 거리 (몇 m부터인지)',
    doorbell: '초인종 후 진정할 때까지 걸리는 시간',
    jumping: '뛰어오르기 직전에 보이는 신호 (꼬리·자세·소리)',
    resource: '어떤 대상, 어떤 사람에게 가장 강하게 반응하는지',
    alone: '보호자가 나간 뒤 몇 분 만에 행동이 시작되는지',
  }

  function analysis(S) {
    const ctx = ctxOf(S)
    const ageLabel = (D.AGES.find((a) => a.id === S.dog.age) || {}).label
    const facts = [`${S.dog.name} · ${ctx.breed} · ${ageLabel}`, `주요 고민: ${problemOf(S).short}`]
    const checks = []
    for (const qid of questionQueue(S.dog.problem)) {
      const o = optOf(S, qid)
      if (!o) continue
      if (o.fact) facts.push(fill(o.fact, ctx))
      if (o.verify) checks.push(fill(o.verify, ctx))
    }
    const hypotheses = HYPOTHESES.filter((h) => h.when(S)).map((h) => ({
      id: h.id,
      t: fill(h.t, ctx),
      strength: h.s(S),
      basis: h.basis.map((qid) => optOf(S, qid)).filter((o) => o && o.fact).map((o) => fill(o.fact, ctx)),
    }))
    hypotheses.sort((a, b) => b.strength - a.strength)
    checks.push(CHECKS[S.dog.problem])
    if (S.flags.vet) checks.push('수의사 진료로 통증·건강 문제 먼저 확인하기')
    if (S.flags.bite) checks.push('자격을 갖춘 행동 전문가의 대면 평가 받기')
    const weak = !hypotheses.some((h) => h.strength >= 2)
    const ranked = rankStrategies(S)
    return {
      facts,
      hypotheses,
      checks,
      weak,
      types: activeTypes(S),
      typeScores: typeScores(S),
      directions: ranked.slice(0, 2).map((r) => ({ id: r.id, name: D.STRATEGIES[r.id].name, why: r.reasons[0] })),
      pro: !!(S.flags.bite || S.flags.vet),
    }
  }

  function rankStrategies(S) {
    const t = typeScores(S)
    const st = S.stats
    const p = S.dog.problem
    const add = (o, n, why) => { if (n) { o.score += n; if (why) o.reasons.push(why) } }
    const A = { id: 'A', score: 2, reasons: [] }
    add(A, t.anxious, '불안·방어 신호가 보여요')
    add(A, st.sensitivity >= 65 ? 2 : 0, '자극 민감도가 높아요')
    add(A, S.flags.bite || S.flags.growl ? 3 : 0, '경고·물림 신호가 있어 안전 확보가 먼저예요')
    add(A, p === 'reactive' || p === 'resource' ? 1 : 0, '자극과의 거리가 핵심인 고민이에요')
    const B = { id: 'B', score: 3, reasons: [] }
    add(B, Math.ceil(t.impulsive / 2), '흥분을 대신할 행동을 가르치기 좋아요')
    add(B, t.anxious, '자극에 대한 감정을 바꿔 줄 수 있어요')
    add(B, t.resource ? Math.ceil(t.resource / 2) : 0, '"다가오면 좋은 일"을 배우게 할 수 있어요')
    add(B, S.flags.bite ? -1 : 0)
    const C = { id: 'C', score: 1, reasons: [] }
    add(C, S.flags.restless ? 3 : 0, '집에서도 충분히 쉬지 못하고 있어요')
    add(C, S.flags.inconsistent ? 3 : 0, '가족의 대응 규칙을 맞춰야 해요')
    add(C, S.answers.rest === 'noplace' ? 2 : 0, '정해진 휴식 공간이 없어요')
    add(C, S.flags.soothe || S.flags.reinforced ? 1 : 0, '보호자 반응을 일관되게 바꿀 필요가 있어요')
    add(C, p === 'doorbell' ? 1 : 0, '돌아갈 안정 공간이 있으면 경계가 줄어요')
    add(C, p === 'alone' ? 2 : 0, '담담한 외출·귀가와 혼자 쉬는 자리가 핵심이에요')
    add(C, S.flags.bigGoodbye ? 2 : 0, '외출 인사 방식부터 바꿔야 해요')
    add(B, p === 'alone' ? 1 : 0, '짧은 외출부터 단계적으로 늘릴 수 있어요')
    const Dd = { id: 'D', score: 0, reasons: [] }
    add(Dd, S.answers.walk === 'w0' ? 5 : S.answers.walk === 'wfew' ? 3 : 0, '산책·활동량이 부족해요')
    add(Dd, Math.ceil(t.energy / 2), '활동과 휴식의 균형 점검이 필요해요')
    add(Dd, S.dog.age === 'puppy' ? 1 : 0, '어린 나이라 활동 욕구가 커요')
    add(Dd, S.answers.a_time === 'long' ? 2 : 0, '혼자 있는 시간이 길어 활동량 보충이 필요해요')
    for (const s of [A, B, C, Dd]) if (!s.reasons.length) s.reasons.push('기본 관리로 함께 쓰기 좋아요')
    const list = [A, B, C, Dd].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    return list.map((s, i) => ({ ...s, fit: i === 0 ? 'best' : i === 1 ? 'good' : 'ok' }))
  }

  /* ---------- 4단계: 실전 훈련 ---------- */
  function finaleVariant(stats) {
    return stats.excite >= 75 || stats.anxiety >= 75 ? 'hot' : 'calm'
  }

  function roundAt(S, i) {
    const T = D.TRAINING[S.dog.problem]
    if (i < T.rounds.length) return T.rounds[i]
    return T.finale[S.tr.variant || finaleVariant(S.stats)]
  }
  const ROUND_COUNT = 3

  function choicesFor(S, round) {
    const list = round.choices.slice()
    const canStop = list.some((c) => (c.flags || []).includes('stop'))
    if ((round.crisis || round !== D.TRAINING[S.dog.problem].rounds[0]) && !canStop && risk(S.stats, S.flags) === 'high') list.push(D.SAFE_EXIT)
    return list
  }

  const NEEDS_FOCUS_LIMIT = 80
  const TRUST_CAP = 8

  function applyChoice(S, choice) {
    const st = S.stats
    const fx = { excite: 0, anxiety: 0, trust: 0, sensitivity: 0, progress: 0, ...choice.fx }
    const flags = choice.flags || []
    const notes = []
    if (flags.includes('needsFocus') && st.excite >= NEEDS_FOCUS_LIMIT && fx.progress > 0) {
      fx.progress = Math.floor(fx.progress / 2)
      notes.push(`흥분도 ${st.excite}에서는 신호와 간식이 잘 들어가지 않아요 → 진척 효과 절반`)
    }
    if (S.strategy && (choice.tags || []).includes(S.strategy)) {
      fx.progress += 6
      fx.trust += 2
      notes.push(`선택한 전략「${D.STRATEGIES[S.strategy].name}」과 맞는 대응 → 진척 +6, 신뢰 +2`)
    }
    if (flags.includes('punish') && activeTypes(S).includes('anxious')) {
      fx.anxiety += 4
      notes.push('불안·방어 성향이 있어 처벌의 영향이 더 커요 → 불안 +4')
    }
    if (flags.includes('overexpose') && st.sensitivity >= 70) {
      fx.excite += 4
      notes.push(`자극 민감도 ${st.sensitivity}에서 과한 노출은 흥분을 더 키워요 → 흥분 +4`)
    }
    if (flags.includes('takeaway') && S.flags.bite) {
      fx.anxiety += 4
      notes.push('물림 이력이 있는 상황에서 빼앗기는 특히 위험해요 → 불안 +4')
    }
    if (fx.trust > TRUST_CAP) {
      fx.trust = TRUST_CAP
      notes.push(`신뢰는 한 번에 크게 오르지 않아요 → 최대 +${TRUST_CAP}`)
    }
    const next = {}
    for (const k of KEYS) next[k] = clamp(st[k] + fx[k])
    return { stats: next, delta: diff(st, next), notes }
  }

  /* ---------- 5단계: 평가 ---------- */
  const GRADE = {
    great: { label: '대성공', cls: 'g-great' },
    part: { label: '부분 성공', cls: 'g-part' },
    retry: { label: '재훈련 필요', cls: 'g-retry' },
  }

  function grade(S) {
    const picks = S.tr.picks
    const bad = picks.filter((p) => p.kind === 'bad').length
    const end = S.stats, base = S.base
    if (bad === 0 && end.progress >= 45 && end.excite <= base.excite && end.anxiety <= base.anxiety) return 'great'
    if (bad >= 2 || end.progress < 20) return 'retry'
    return 'part'
  }

  function evaluate(S) {
    const ctx = ctxOf(S)
    const g = grade(S)
    const picks = S.tr.picks
    const count = (k) => picks.filter((p) => p.kind === k).length
    const bad = count('bad')
    const base = S.base, end = S.stats

    const summary = {
      great: '{name:이/가} 오늘 상황에서 의미 있는 변화를 보였어요. 다만 한 번의 성공이 습관이 되려면 같은 연습을 여러 날 반복해야 해요.',
      part: '좋아진 부분이 분명히 있어요. 아직 흔들리는 순간이 있으니, 오늘 성공한 단계에서 조금 더 연습해요.',
      retry: '오늘은 {name}에게 어려운 날이었어요. 실패라기보다, 접근 방식과 환경을 다시 조정하라는 신호예요.',
    }[g]

    const coping =
      bad === 0 ? '강압 없이 {name}의 신호를 존중하며 대응했어요.'
      : bad === 1 ? '대체로 잘 대응했지만, 한 번의 강한 대응이 {name}의 긴장을 키웠어요.'
      : '혼내거나 밀어붙이는 대응이 반복되어 {name:이/가} 더 긴장했어요.'

    const improved = [], remaining = []
    for (const k of KEYS) {
      const info = D.STAT_INFO[k]
      const d = end[k] - base[k]
      const better = info.lowerIsBetter ? d <= -5 : d >= 5
      if (better) improved.push(`${info.label} ${base[k]} → ${end[k]}`)
    }
    if (picks.some((p) => p.flags.includes('distance'))) improved.push('위기 순간에 거리를 확보하는 대응을 사용함')
    if (picks.some((p) => p.flags.includes('stop'))) improved.push('위험 신호를 보고 멈추는 안전한 판단을 함')
    for (const k of ['excite', 'anxiety', 'sensitivity']) if (end[k] >= 50) remaining.push(`${D.STAT_INFO[k].label}가 아직 ${end[k]}로 높은 편이에요`)
    if (end.trust < 50) remaining.push(`보호자 신뢰도(${end.trust})를 더 쌓아야 해요`)
    const types = activeTypes(S)
    if (types.length) remaining.push(`${types.map((t) => D.TYPES[t].label).join(' · ')} 패턴은 꾸준한 관리가 필요해요`)
    if (S.flags.vet) remaining.push('건강 문제 가능성을 아직 확인하지 않았어요')
    if (!improved.length) improved.push('뚜렷하게 좋아진 지표는 아직 없어요')

    const homework = buildHomework(S).map((h) => ({ t: fill(h.t, ctx), d: fill(h.d, ctx) }))
    const signals = D.SIGNALS.common.slice(0, 3).concat(D.SIGNALS[S.dog.problem])
    const finalRisk = risk(end, S.flags)
    const pro = S.flags.bite || S.flags.vet || finalRisk === 'high' || picks.some((p) => p.flags.includes('takeaway') && S.dog.problem === 'resource')

    return {
      grade: g,
      label: GRADE[g].label,
      cls: GRADE[g].cls,
      summary: fill(summary, ctx) + (S.tr.stopped ? ' 위험 신호를 보고 멈춘 판단은 정말 잘하셨어요.' : ''),
      coping: fill(coping, ctx),
      counts: { good: count('good') + count('safe'), ok: count('ok'), bad },
      improved,
      remaining,
      homework,
      signals,
      nextGoal: D.NEXT_GOAL[S.dog.problem][g],
      pro,
      finalRisk,
      caveat: '한 번의 훈련으로 모든 문제가 해결되지는 않아요. 게임 수치는 시뮬레이션 지표이며, 실제 반려견의 상태를 측정한 값이 아니에요.',
    }
  }

  function buildHomework(S) {
    const H = D.HOMEWORK
    const out = [H.strategy[S.strategy + '_' + S.dog.problem] || H.strategy[S.strategy], H.problem[S.dog.problem]]
    const picked = (fl) => S.tr.picks.some((p) => p.flags.includes(fl))
    const weak =
      S.flags.punish || picked('punish') ? H.weak.punish
      : picked('overexpose') ? H.weak.overexpose
      : ['wfew', 'w0'].includes(S.answers.walk) && S.strategy !== 'D' ? H.weak.walkLow
      : S.flags.restless && S.strategy !== 'C' ? H.weak.restless
      : S.flags.inconsistent ? H.weak.inconsistent
      : S.flags.soothe ? H.weak.soothe
      : H.generic
    out.push(weak)
    return out
  }

  HG.fill = fill
  HG.rules = {
    KEYS, clamp, ctxOf, f, initialStats, detectProblem, optionsFor, questionQueue, matchAnswer, detectAnswers,
    applyAnswer, typeScores, activeTypes, answeredCount, risk, analysis, rankStrategies, finaleVariant, roundAt,
    ROUND_COUNT, choicesFor, applyChoice, grade, evaluate, buildHomework, GRADE, qById, optOf, diff,
  }
})()
