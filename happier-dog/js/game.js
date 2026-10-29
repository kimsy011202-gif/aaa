/* 화면 흐름과 렌더링.
   모든 진행 상태는 S 하나에 담겨 localStorage에 저장되고, render()가 S만 보고 화면을 다시 그린다.
   그래서 새로고침해도 같은 화면·같은 대사·같은 선택지 순서로 복원된다. */
(function () {
  const HG = window.HG
  const { art, data: D, rules: R, sfx } = HG
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const SAVE = 'hg.save.v1'
  const REC = 'hg.records.v1'
  const MODES = {
    consult: { label: '상담 모드', steps: ['사연 접수', '원인 분석', '전략 선택', '실전 훈련', '결과 평가'], phase: { intake: 1, describe: 1, interview: 1, analysis: 2, strategy: 3, training: 4, result: 5 } },
    observe: { label: '관찰 카메라', steps: ['사연 신청', '관찰 카메라', '진단·전략', '방문 훈련', '변화 확인'], phase: { apply: 1, observe: 2, analysis: 3, strategy: 3, training: 4, after: 5, result: 5 } },
  }
  const modeOf = (s = S) => MODES[s.mode || 'consult']
  const stepOf = (s = S) => modeOf(s).phase[s.phase] || 0
  const RISK_LABEL = { low: '낮음', mid: '주의', high: '높음' }
  const Q_LABEL = D.QLABEL
  const OB = HG.observe
  // 사연 신청서 각 질문을 예시로 채울 때 쓰는 값 (데모·테스트)
  const DEMO_ANSWERS = { r_body: 'fear', r_history: 'none', d_react: 'greet', d_freq: 'often', j_when: 'home', j_people: 'accept', g_what: 'chew', g_signal: 'growl', a_time: 'long', a_goodbye: 'big', walk: 'w1', rest: 'follow', response: 'scold', health: 'ok' }
  const ACKS = ['그렇군요. 중요한 단서예요.', '알겠습니다. 기록해 둘게요.', '네, 그 부분도 함께 볼게요.', '좋아요. 솔직하게 말씀해 주셔서 고마워요.']
  const PROP_OF = { bowl: 'bowl', chew: 'chew', toy: 'toy', spot: 'spot' }
  const params = new URLSearchParams(location.search)
  const DEMO = params.get('demo')
  let noSave = !!DEMO

  const fresh = () => ({
    v: 1, mode: 'consult', phase: 'title', seed: (Math.random() * 1e9) | 0, ob: null, obBefore: null,
    dog: null, draft: null, look: 'bun',
    stats: null, base: null, flags: {}, answers: {}, prefilled: [],
    log: [], iv: null, pendingDesc: null, pick: null, strategy: null, tr: null, result: null,
    history: [], line: null, lineSeq: 0, session: 1, scene: 'center',
    moods: { dog: 'happy', trainer: 'warm', guardian: 'neutral' },
  })

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE))
      return s && s.v === 1 ? s : null
    } catch (e) { return null }
  }
  function save() {
    if (noSave) return
    try { localStorage.setItem(SAVE, JSON.stringify(S)) } catch (e) {}
  }
  function records() {
    try { return JSON.parse(localStorage.getItem(REC)) || [] } catch (e) { return [] }
  }
  function saveRecords(list) {
    if (noSave) return
    try { localStorage.setItem(REC, JSON.stringify(list.slice(0, 30))) } catch (e) {}
  }

  let S = load() || fresh()
  let overlay = null // 'records' | 'guide' | 'log' — 진행과 무관한 열람용 창
  let titleOpen = true
  let statusCollapsed = true
  let confirmClear = false

  const F = (t) => R.f(S, t)
  const josa = (word, pair) => HG.fill(`{w:${pair}/${pair === '으로' ? '로' : ''}}`, { w: word }).slice(word.length)
  const problem = () => D.PROBLEMS[S.dog.problem]

  function say(text, mood = 'normal', narr = false) {
    S.line = { text, narr, seq: ++S.lineSeq }
    S.moods.trainer = mood
  }
  function logPush(who, text) { S.log.push({ who, text }) }
  function hist(text) { S.history.unshift(text); S.history = S.history.slice(0, 8) }
  function commit() { save(); render() }

  /* ================= 1단계: 접수 ================= */
  function startConsult(prevDog) {
    S = fresh()
    S.phase = 'intake'
    S.draft = prevDog ? { name: prevDog.name, breed: prevDog.breed, age: prevDog.age } : { name: '', breed: 'golden', age: 'young' }
    if (prevDog) S.look = prevDog.look || 'bun'
    S.session = prevDog ? (prevDog.session || 1) + 1 : 1
    S.moods = { dog: 'happy', trainer: 'warm', guardian: 'neutral' }
    say(prevDog
      ? fill('다시 오셨네요, 보호자님. {name:와/과} 그동안 어떻게 지냈는지 궁금했어요.\n이번 상담도 기본 정보부터 확인할게요. 바뀐 게 있으면 고쳐 주세요.', prevDog.name)
      : '안녕하세요, 보호자님. 오늘 상담을 맡은 한결 훈련사입니다.\n먼저 우리 아이 소개부터 부탁드릴게요. 이름, 견종, 나이를 알려 주세요.', 'warm')
    titleOpen = false
    overlay = null
    commit()
  }
  const fill = (t, name) => HG.fill(t, { name })

  function submitIntake() {
    const d = S.draft
    d.name = d.name.trim()
    if (!d.name) return false
    S.dog = { name: d.name.slice(0, 10), breed: d.breed, age: d.age, look: S.look, session: S.session }
    S.phase = 'describe'
    logPush('guardian', `${S.dog.name}, ${art.BREEDS[d.breed].label}, ${D.AGES.find((a) => a.id === d.age).label}이에요.`)
    S.moods.dog = 'happy'
    S.moods.guardian = 'worried'
    say(F('{name:아/야}, 반가워! 표정이 아주 좋네요.\n\n보호자님, 이제 {name:이/가} 어떤 행동 때문에 고민이신지 편하게 이야기해 주세요. 언제, 어디서, 어떻게 그러는지 자세할수록 좋아요.'), 'warm')
    hist('1단계: 사연 접수 시작')
    commit()
    return true
  }

  function submitDescription(text, chosen) {
    text = (text || '').trim()
    const pid = chosen || R.detectProblem(text)
    if (!pid) {
      if (!text) return
      logPush('guardian', text)
      S.pendingDesc = text
      S.moods.trainer = 'thinking'
      say('말씀 고마워요. 정확히 기록하려고 그러는데, 지금 가장 큰 고민에 가까운 걸 하나만 골라 주시겠어요?', 'thinking')
      commit()
      return
    }
    const desc = S.pendingDesc || text || D.PROBLEMS[pid].label
    if (!S.pendingDesc) logPush('guardian', desc)
    beginInterview(pid, desc)
  }

  function beginInterview(pid, desc) {
    S.dog.problem = pid
    S.dog.desc = desc
    S.pendingDesc = null
    S.stats = R.initialStats(pid, S.dog.age)
    S.flags = {}
    S.answers = {}
    const found = R.detectAnswers(desc, pid)
    S.prefilled = Object.keys(found)
    for (const [qid, oid] of Object.entries(found)) R.applyAnswer(S, qid, oid)
    const queue = R.questionQueue(pid).filter((q) => !found[q])
    S.iv = { queue, idx: 0, done: !queue.length }
    S.phase = 'interview'
    S.moods.dog = { reactive: 'alert', doorbell: 'alert', jumping: 'excited', resource: 'guard' }[pid]
    S.moods.guardian = 'worried'
    hist('고민: ' + D.PROBLEMS[pid].short)
    const parts = [F('「{short}」 고민이시군요. 그동안 많이 신경 쓰이셨겠어요.')]
    if (S.prefilled.length) parts.push(`말씀하신 내용 중 ${S.prefilled.map((q) => `'${Q_LABEL[q]}'`).join(', ')} 부분은 이미 기록해 뒀어요. 그건 다시 여쭙지 않을게요.`)
    if (queue.length) {
      const q = R.qById(queue[0])
      parts.push(`먼저 ${D.ROUND_TITLES[q.round]}부터 할게요.\n` + F(q.ask))
    } else parts.push('필요한 내용은 다 말씀해 주셨네요. 바로 정리해 볼게요.')
    say(parts.join('\n\n'), 'normal')
    commit()
  }

  function answerQuestion(optId, typed) {
    const qid = S.iv.queue[S.iv.idx]
    const q = R.qById(qid)
    const { opt } = R.applyAnswer(S, qid, optId)
    logPush('guardian', typed || opt.t)
    const fl = opt.flags || []
    S.moods.dog = opt.dog || 'curious'
    S.moods.guardian = fl.includes('punish') ? 'flustered' : fl.includes('bite') || fl.includes('vet') || opt.dog === 'anxious' ? 'worried' : 'thinking'
    const mood = fl.includes('punish') ? 'serious' : fl.includes('bite') || fl.includes('vet') || opt.dog === 'anxious' ? 'concern' : ['away', 'w2', 'good'].includes(opt.id) ? 'warm' : 'normal'
    S.iv.idx++
    const parts = [F(opt.ack || ACKS[S.iv.idx % ACKS.length])]
    const next = S.iv.queue[S.iv.idx]
    if (next) {
      const nq = R.qById(next)
      parts.push((nq.round !== q.round ? `좋아요. 이번엔 ${D.ROUND_TITLES[nq.round]}에 대해 여쭤볼게요.\n` : '') + F(nq.ask))
    } else {
      S.iv.done = true
      parts.push(F('말씀 잘 들었습니다. 지금까지 내용을 바탕으로 {name}의 행동을 정리해 볼게요.'))
      hist('상담 질문 완료')
    }
    say(parts.join('\n\n'), mood)
    sfx.click()
    commit()
    speak('guardian')
  }

  function answerTyped(text) {
    text = text.trim()
    if (!text) return
    const qid = S.iv.queue[S.iv.idx]
    const q = R.qById(qid)
    const id = R.matchAnswer(q, text, S.dog.problem)
    if (id) return answerQuestion(id, text)
    logPush('guardian', text)
    say('말씀 고마워요. 기록이 정확하도록, 아래에서 가장 가까운 걸 하나만 골라 주시겠어요?\n\n' + F(q.ask), 'thinking')
    commit()
  }

  /* ================= 2·3단계 ================= */
  function openAnalysis() {
    S.phase = 'analysis'
    const a = R.analysis(S)
    S.moods.trainer = 'thinking'
    S.moods.guardian = 'thinking'
    hist(stepOf() + '단계: 원인 분석')
    say(a.weak
      ? F('지금 정보만으로는 원인을 단정하기 어려워요. 확인된 것과 추측을 나눠서 정리해 볼게요.')
      : F('확인된 사실과, 아직 가설인 것을 나눠서 정리해 봤어요. 가설은 관찰하면서 계속 확인해야 해요.'), 'thinking')
    commit()
  }

  function openStrategy() {
    S.phase = 'strategy'
    S.moods.trainer = 'normal'
    hist(stepOf() + '단계: 전략 선택')
    say(F('이제 {name}에게 맞는 훈련 전략을 골라 주세요. 추천 표시는 참고만 하시고, 보호자님이 실천할 수 있는 걸 고르는 게 제일 중요해요.'), 'normal')
    commit()
  }

  /* ================= 4단계: 실전 훈련 ================= */
  function startTraining() {
    if (!S.pick) return
    S.strategy = S.pick
    S.base = { ...S.stats }
    S.tr = { i: 0, view: 'intro', picks: [], variant: null, stopped: false, other: 'none', gate: false }
    S.phase = 'training'
    S.scene = problem().scene
    S.moods = { dog: 'happy', trainer: 'normal', guardian: 'worried' }
    const st = D.STRATEGIES[S.strategy]
    hist('전략: ' + st.name)
    const visit = S.mode === 'observe'
    const parts = visit
      ? [F('(딩동) 안녕하세요, 보호자님! 영상 잘 봤어요. 직접 와 보니 {name:이/가} 더 반갑네요.'), F(`오늘은 「${st.name}」 전략으로 해 볼게요. 핵심은 ${st.purpose}예요.`), F(VISIT_DEMO[S.strategy] + ' 그다음엔 보호자님이 직접 해 보실 거예요.')]
      : [F(D.TRAINING[S.dog.problem].intro), F(`오늘은 「${st.name}」 전략으로 해 볼게요. 핵심은 ${st.purpose}예요.`)]
    if (S.flags.bite) parts.push(F('{name:은/는} 물림 이력이 있으니, 오늘은 사람과 {name} 모두 안전한 거리를 지키는 걸 최우선으로 할게요.'))
    say(parts.join('\n\n'), visit ? 'warm' : 'normal')
    if (visit) { S.moods.guardian = 'relieved'; hist('4단계: 훈련사 방문') }
    commit()
    if (visit) {
      const tr = $('#trainer')
      tr.classList.remove('arrive'); void tr.offsetWidth; tr.classList.add('arrive')
      roundFx('door')
    }
  }
  const VISIT_DEMO = {
    A: '먼저 제가 시범을 보일게요. 보세요, 저는 {name:이/가} 반응하기 전에 먼저 거리를 만들어요.',
    B: '먼저 제가 시범을 보일게요. {name:이/가} 반응하기 직전, 조용한 그 순간에 바로 보상해요. 타이밍이 전부예요.',
    C: '먼저 제가 시범을 보일게요. 저는 말을 아끼고, 늘 같은 신호만 써요. 예측할 수 있어야 안심하거든요.',
    D: '먼저 제가 시범을 보일게요. 훈련 전에 냄새 맡기로 머리를 먼저 쓰게 해요. 그러면 몸이 차분해져요.',
  }

  function enterRound(i) {
    S.tr.i = i
    if (i === 2) S.tr.variant = R.finaleVariant(S.stats)
    const r = R.roundAt(S, i)
    S.tr.view = 'ask'
    if (r.other) S.tr.other = r.other
    else if (S.dog.problem !== 'reactive') S.tr.other = 'none'
    S.moods.dog = r.dog
    S.moods.guardian = r.crisis ? 'flustered' : 'neutral'
    say(F(r.ask), r.crisis ? 'serious' : 'normal')
    commit()
    roundFx(r.fx)
  }

  function pickChoice(idx) {
    const r = R.roundAt(S, S.tr.i)
    const c = orderedChoices(r)[idx]
    if (!c) return
    const res = R.applyChoice(S, c)
    S.stats = res.stats
    const flags = c.flags || []
    S.tr.picks.push({ round: S.tr.i, title: F(r.title), id: c.id, t: F(c.t), kind: c.kind, flags, delta: res.delta, notes: res.notes, react: F(c.react) })
    if (c.other) S.tr.other = c.other
    if (flags.includes('gate')) S.tr.gate = true
    if (flags.includes('stop')) S.tr.stopped = true
    S.moods.dog = c.dog
    S.moods.guardian = c.g
    const mood = { good: 'warm', safe: 'warm', ok: 'thinking', bad: 'serious' }[c.kind]
    say(F(c.react), mood)
    const mark = { good: '✓', safe: '✓', ok: '△', bad: '✗' }[c.kind]
    hist(`${S.tr.i + 1}회차 ${mark} ${F(c.t).slice(0, 18)}…`)
    S.tr.view = 'result'
    ;({ good: sfx.good, safe: sfx.good, ok: sfx.ok, bad: sfx.bad })[c.kind]()
    commit()
    if (c.fxPop) {
      pop(c.fxPop, 'sound')
      if (c.fxPop.includes('딩동')) sfx.bell()
    } else if (c.dog === 'bark') { pop('멍! 멍!'); sfx.bark() }
    if (c.kind === 'good' || c.kind === 'safe') hearts()
  }

  function nextRound() {
    if (S.tr.stopped || S.tr.i >= R.ROUND_COUNT - 1) return finish()
    enterRound(S.tr.i + 1)
  }

  function finish() {
    S.phase = 'result'
    S.result = R.evaluate(S)
    const g = S.result.grade
    S.moods.trainer = g === 'retry' ? 'concern' : 'warm'
    S.moods.guardian = g === 'great' ? 'happy' : g === 'part' ? 'relieved' : 'thinking'
    S.moods.dog = g === 'retry' ? 'calm' : 'happy'
    S.tr.other = 'hide'
    hist('5단계: 결과 평가 — ' + S.result.label)
    say(S.result.summary, S.moods.trainer)
    const list = records()
    list.unshift({
      id: Date.now(), date: new Date().toISOString(), session: S.session,
      mode: S.mode, dog: { ...S.dog }, look: S.look, problem: problem().short, strategy: D.STRATEGIES[S.strategy].name,
      grade: S.result.label, cls: S.result.cls, base: S.base, end: S.stats,
      picks: S.tr.picks.map((p) => ({ t: p.t, kind: p.kind })), homework: S.result.homework, nextGoal: S.result.nextGoal,
    })
    saveRecords(list)
    if (S.mode === 'observe') {
      // 결과 보드 전에 '2주 후' 재촬영 영상을 먼저 보여 준다
      S.obBefore = S.ob
      S.ob = { kind: 'after', events: OB.after(S, g), i: -1, found: [], missed: [], wrong: 0, done: false }
      S.phase = 'after'
      S.scene = 'studio'
      S.moods.trainer = 'normal'
      hist('5단계: 2주 후 재촬영')
      say(F('2주 뒤, {name}의 집에 다시 카메라를 설치했어요. 같은 상황에서 어떻게 달라졌는지 함께 볼게요.'), 'normal')
      commit()
      return
    }
    sfx.fanfare()
    commit()
  }

  /* ================= 관찰 카메라 모드 ================= */
  function startObserve(prevDog) {
    S = fresh()
    S.mode = 'observe'
    S.phase = 'apply'
    S.scene = 'studio'
    S.draft = prevDog ? { name: prevDog.name, breed: prevDog.breed, age: prevDog.age, problem: null, answers: {} } : { name: '', breed: 'golden', age: 'young', problem: null, answers: {} }
    if (prevDog) S.look = prevDog.look || 'bun'
    S.session = prevDog ? (prevDog.session || 1) + 1 : 1
    S.moods = { dog: 'happy', trainer: 'warm', guardian: 'worried' }
    say('사연 신청서를 받았어요. 적어 주신 생활 그대로, 카메라로 우리 아이의 하루를 담아 볼게요.\n신청서를 꼼꼼하게 채워 주세요.', 'warm')
    titleOpen = false
    overlay = null
    applyErr = ''
    commit()
  }

  let applyErr = ''
  function applyMissing() {
    const d = S.draft
    const miss = []
    if (!d.name.trim()) miss.push('강아지 이름')
    if (!d.problem) miss.push('가장 큰 고민')
    else for (const qid of R.questionQueue(d.problem)) if (!d.answers[qid]) miss.push(Q_LABEL[qid])
    return miss
  }

  function submitApply() {
    const miss = applyMissing()
    if (miss.length) { applyErr = '아직 비어 있어요: ' + miss.join(', '); renderBoard(); return false }
    const d = S.draft
    S.dog = { name: d.name.trim().slice(0, 10), breed: d.breed, age: d.age, look: S.look, session: S.session, problem: d.problem, desc: D.PROBLEMS[d.problem].label }
    S.stats = R.initialStats(d.problem, d.age)
    S.flags = {}
    S.answers = {}
    for (const qid of R.questionQueue(d.problem)) R.applyAnswer(S, qid, d.answers[qid])
    S.iv = { queue: [], idx: 0, done: true }
    logPush('guardian', `[사연 신청] ${S.dog.name} · ${D.PROBLEMS[d.problem].label}`)
    for (const qid of R.questionQueue(d.problem)) logPush('guardian', `${Q_LABEL[qid]}: ${R.f(S, R.optOf(S, qid).t)}`)
    S.ob = { kind: 'before', events: OB.before(S), i: -1, found: [], missed: [], wrong: 0, done: false }
    S.phase = 'observe'
    S.moods = { dog: 'happy', trainer: 'normal', guardian: 'worried' }
    hist('1단계: 사연 신청 — ' + D.PROBLEMS[d.problem].short)
    say(F('카메라 설치를 마쳤어요. 지금부터 {name}의 하루를 같이 볼게요.\n문제 신호가 보이면 「신호 포착」 버튼을 눌러 보세요. 저도 옆에서 짚어 드릴게요.'), 'normal')
    obAuto = !DEMO
    commit()
    return true
  }

  let obAuto = false
  let obTimer = null
  const BEAT_MS = 7500

  function showBeat(i) {
    clearTimeout(obTimer)
    const ob = S.ob
    ob.i = i
    const b = ob.events[i]
    S.moods.trainer = b.tMood
    S.moods.guardian = b.tone === 'good' ? 'relieved' : b.tone === 'bad' ? 'worried' : 'thinking'
    say(b.say, b.tMood)
    commit()
    if (b.pop) setTimeout(() => cctvPop(b.pop, b.sound === 'bell' ? 'sound' : ''), 400)
    if (b.sound && sfx[b.sound]) setTimeout(() => sfx[b.sound](), 400)
    scheduleBeat()
  }

  let obBeatStart = 0
  function scheduleBeat() {
    clearTimeout(obTimer)
    obBeatStart = Date.now()
    if (!obAuto || !S.ob || S.ob.done || overlay || titleOpen) return
    obTimer = setTimeout(() => { if (S.phase === 'observe' || S.phase === 'after') nextBeat() }, BEAT_MS)
  }

  function nextBeat() {
    clearTimeout(obTimer)
    const ob = S.ob
    const cur = ob.events[ob.i]
    if (cur && cur.signal && !ob.found.includes(ob.i) && !ob.missed.includes(ob.i)) ob.missed.push(ob.i)
    if (ob.i + 1 < ob.events.length) return showBeat(ob.i + 1)
    ob.done = true
    const total = ob.events.filter((e) => e.signal).length
    if (ob.kind === 'before') {
      const bad = ob.events.filter((e) => e.tone === 'bad').length
      say(F(`촬영 끝이에요. 문제 신호 ${total}개 중 ${ob.found.length}개를 포착하셨어요.\n`) + (bad >= 3 ? F('솔직히 말씀드리면 {name}에게 쉽지 않은 하루였어요. 그래도 원인이 보여요. 지금부터 같이 바꿔 봐요.') : F('걱정할 장면도 있지만, 좋은 순간도 분명히 있었어요. 원인을 정리해 볼게요.')), 'thinking')
      hist('2단계: 관찰 완료 — 신호 ' + ob.found.length + '/' + total)
    } else {
      say(F('2주 후 영상까지 모두 봤어요. 이제 훈련 결과를 정리해 드릴게요.'), 'warm')
    }
    commit()
  }

  function spotSignal() {
    const ob = S.ob
    if (!ob || ob.i < 0 || ob.done) return
    const b = ob.events[ob.i]
    if (b.signal && !ob.found.includes(ob.i)) {
      ob.found.push(ob.i)
      sfx.good()
      toast(`포착! 「${b.signal}」`, 'good')
      cctvPop('포착!', 'found')
      save()
      renderDock()
      renderCctv()
    } else if (b.signal) toast('이미 포착한 신호예요')
    else { ob.wrong++; save(); sfx.ok(); toast('이 장면엔 뚜렷한 문제 신호가 없어요') }
  }

  function endObserve() {
    clearTimeout(obTimer)
    if (S.ob.kind === 'before') return openAnalysis()
    S.phase = 'result'
    S.scene = problem().scene
    S.moods.trainer = S.result.grade === 'retry' ? 'concern' : 'warm'
    say(S.result.summary, S.moods.trainer)
    sfx.fanfare()
    commit()
  }

  // 선택지 순서는 상담마다 섞되(seed), 새로고침해도 같은 순서를 유지한다
  function orderedChoices(r) {
    const list = R.choicesFor(S, r)
    const fixed = list.filter((c) => c === D.SAFE_EXIT)
    const rest = list.filter((c) => c !== D.SAFE_EXIT)
    let seed = (S.seed + S.tr.i * 977) >>> 0
    const rand = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]] }
    return rest.concat(fixed)
  }

  /* ================= 연출 ================= */
  function speak(who) {
    const el = $('#' + who)
    el.classList.add('talking')
    clearTimeout(el._t)
    el._t = setTimeout(() => el.classList.remove('talking'), 1300)
  }

  function anchor(el) {
    const v = $('#viewport').getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return { x: r.left - v.left + r.width / 2, y: r.top - v.top + r.height / 2, w: r.width, h: r.height }
  }

  function pop(text, cls = '') {
    const a = anchor($('#dogWrap'))
    const el = document.createElement('div')
    el.className = 'fx-pop ' + cls
    el.textContent = text
    el.style.left = a.x + a.w * 0.18 + 'px'
    el.style.top = a.y - a.h * 0.45 + 'px'
    $('#fx').append(el)
    setTimeout(() => el.remove(), 1300)
  }

  function hearts() {
    const a = anchor($('#dogWrap'))
    for (let i = 0; i < 3; i++) {
      const el = document.createElement('div')
      el.className = 'fx-heart'
      el.textContent = '♥'
      el.style.color = ['#ff8fa3', '#ffb35c', '#7cc6f0'][i]
      el.style.left = a.x + (i - 1) * a.w * 0.22 + 'px'
      el.style.top = a.y - a.h * 0.3 + 'px'
      el.style.animationDelay = i * 0.15 + 's'
      $('#fx').append(el)
      setTimeout(() => el.remove(), 1800)
    }
  }

  function roundFx(kind) {
    const stage = $('#stage')
    if (kind === 'bark') { setTimeout(() => { pop('멍! 멍!'); sfx.bark() }, 350) }
    if (kind === 'bell') {
      stage.classList.remove('ring'); void stage.offsetWidth; stage.classList.add('ring')
      pop('딩동딩동!', 'sound'); sfx.bell()
      setTimeout(() => { pop('멍멍멍!'); sfx.bark() }, 900)
    }
    if (kind === 'door') { pop('철컥', 'soft'); sfx.door() }
    if (kind === 'growl') { setTimeout(() => { pop('으르릉…', 'soft'); sfx.growl() }, 400) }
    if (kind === 'whine') { setTimeout(() => { pop('낑낑…', 'soft'); sfx.whine() }, 400) }
  }

  function toast(text, kind = '') {
    const t = $('#toast')
    t.textContent = text
    t.className = 'toast ' + kind
    requestAnimationFrame(() => t.classList.add('show'))
    clearTimeout(t._t)
    t._t = setTimeout(() => t.classList.remove('show'), 1600)
  }

  /* ---------- 말풍선 타자 효과 ---------- */
  let typing = null
  let typedSeq = -1
  function renderBubble() {
    const b = $('#bubble')
    const line = S.line
    if (!line || titleOpen) { b.hidden = true; return }
    b.hidden = false
    b.classList.toggle('narration', !!line.narr)
    $('#bubbleName').textContent = line.narr ? '상황' : D.TRAINER
    if (line.seq === typedSeq) return
    const first = typedSeq === -1
    typedSeq = line.seq
    const el = $('#bubbleText')
    clearInterval(typing)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (first || reduce || DEMO) { el.textContent = line.text; return }
    let i = 0
    el.textContent = ''
    $('#trainer').classList.add('talking')
    typing = setInterval(() => {
      i += 2
      el.textContent = line.text.slice(0, i)
      if (i % 8 === 0) sfx.tick()
      if (i >= line.text.length) completeTyping()
    }, 22)
  }
  function completeTyping() {
    if (!typing) return false
    clearInterval(typing)
    typing = null
    if (S.line) $('#bubbleText').textContent = S.line.text
    $('#trainer').classList.remove('talking')
    return true
  }

  /* ================= 렌더링 ================= */
  let built = false
  let dogKey = ''
  let lookKey = ''
  let shown = null

  function render() {
    if (!built) buildStatic()
    document.body.dataset.phase = S.phase
    renderTitle()
    renderStepper()
    renderStage()
    renderCctv()
    renderBubble()
    renderStatus()
    renderDock()
    renderBoard()
    $('#muteBtn').textContent = sfx.muted ? '🔇' : '🔊'
  }

  function buildStatic() {
    built = true
    $$('[data-icon]').forEach((el) => { el.innerHTML = art.ICONS[el.dataset.icon] })
    $('#trainer').innerHTML = art.trainerSVG()
    $('#other .dog').innerHTML = art.dogSVG({ breed: 'schnauzer', scarf: '#f2a65a', scarfDark: '#d9822f' })
    $('#gate').innerHTML = art.PROPS.gate
    $('#bed').innerHTML = art.PROPS.bed
    $('#stepper').innerHTML = MODES.consult.steps.map((s, i) => `<li data-step="${i + 1}"><b>${i + 1}</b><span>${s}</span></li>`).join('')
    $('#status').innerHTML = `
      <div class="status-head">
        <div class="status-portrait" id="stPortrait"></div>
        <div class="status-title"><b id="stName">새 상담</b><span id="stSub">정보 입력 전</span></div>
        <button class="status-toggle" id="stToggle" type="button" aria-expanded="false">펼치기</button>
      </div>
      <div class="mini" id="stMini">${R.KEYS.map((k) => `<i data-k="${k}" style="--c:${D.STAT_INFO[k].color}"></i>`).join('')}</div>
      <dl class="gauges">${R.KEYS.map((k) => `
        <div class="gauge" data-k="${k}" style="--c:${D.STAT_INFO[k].color}">
          <dt>${D.STAT_INFO[k].label}</dt><dd class="bar"><div class="fill"></div></dd><dd class="num">—</dd>
        </div>`).join('')}</dl>
      <div class="status-meta">
        <div class="meta-box"><span>위험 수준</span><b class="risk" id="stRisk">—</b></div>
        <div class="meta-box"><span>진행 단계</span><b id="stStep">—</b></div>
        <div class="meta-box wide"><span>행동 유형</span><div class="type-chips" id="stTypes"></div></div>
        <div class="meta-box wide"><span>현재 훈련 전략</span><b id="stStrategy">미정</b></div>
        <div class="meta-box wide"><span>최근 기록</span><ul class="recent" id="stRecent"></ul></div>
      </div>`
  }

  function renderTitle() {
    const t = $('#title')
    t.hidden = !titleOpen
    if (!titleOpen) return
    if (!t.dataset.built) {
      t.dataset.built = '1'
      t.innerHTML = `
        <div class="scene">${art.sceneSVG('center')}</div>
        <div class="title-actors" data-scene="center">
          <div class="actor actor-trainer trainer" data-mood="warm">${art.trainerSVG()}</div>
          <div class="actor actor-dog"><div class="bed">${art.PROPS.bed}</div><div class="dog" data-mood="happy">${art.dogSVG({ breed: 'golden' })}</div></div>
          <div class="actor actor-guardian guardian" data-mood="happy">${art.guardianSVG('bun')}</div>
        </div>
        <div class="title-center">
          <div class="logo">
            <span class="paw-deco">${art.ICONS.paw}</span>
            <div class="logo-small">강아지와 보호자의 마음 연결 프로젝트</div>
            <h1 class="logo-main">우리, 더<br><em>행복해지개</em></h1>
            <span class="logo-sub">강아지 행동 교정 시뮬레이션</span>
          </div>
          <div class="title-menu" id="titleMenu"></div>
        </div>
        <div class="title-foot"><span>게임 속 수치는 시뮬레이션 지표예요. 실제 행동 문제는 수의사·행동 전문가와 상담하세요.</span></div>`
    }
    const canResume = S.phase !== 'title'
    $('#titleMenu').innerHTML = `
      ${canResume ? `<button class="btn btn-sky" data-act="resume">▶ 이어하기 <small>(${esc(S.dog ? S.dog.name : S.draft && S.draft.name ? S.draft.name : '새 상담')} · ${modeOf().label} ${stepOf()}단계)</small></button>` : ''}
      <button class="btn btn-primary title-ob" data-act="observe-new">📹 관찰 카메라 모드 <span class="new-badge">NEW</span><small class="sub">사연을 신청하면 카메라로 하루를 관찰해요</small></button>
      <button class="btn btn-ghost" data-act="new">🐾 상담 모드 시작</button>
      <button class="btn btn-ghost" data-act="records">📒 이전 훈련 기록</button>
      <button class="btn btn-ghost" data-act="guide">❔ 게임 안내</button>`
  }

  function renderStepper() {
    const cur = stepOf()
    const steps = modeOf().steps
    $$('#stepper li').forEach((li, i) => {
      li.querySelector('span').textContent = steps[i]
      const n = +li.dataset.step
      li.className = n < cur ? 'done' : n === cur ? 'now' : ''
      li.setAttribute('aria-current', n === cur ? 'step' : 'false')
    })
  }

  function renderStage() {
    const stage = $('#stage')
    if (stage.dataset.scene !== S.scene || !$('#scene').firstChild) {
      const sc = $('#scene')
      sc.classList.add('swap')
      setTimeout(() => { sc.innerHTML = art.sceneSVG(S.scene); sc.classList.remove('swap') }, $('#scene').firstChild ? 250 : 0)
      stage.dataset.scene = S.scene
    }
    const dog = S.dog || S.draft || { breed: 'golden', age: 'young' }
    const key = dog.breed + '|' + dog.age
    if (key !== dogKey) {
      dogKey = key
      $('#dog').innerHTML = art.dogSVG({ breed: dog.breed, age: dog.age })
      $('#stPortrait').innerHTML = art.dogSVG({ breed: dog.breed, age: dog.age })
      const b = art.BREEDS[dog.breed] || art.BREEDS.golden
      const scale = dog.age === 'puppy' ? b.size * 0.85 : b.size
      $('#dogWrap').style.setProperty('--dog-scale', scale)
      $('#dog').style.transform = `scale(${scale})`
      $('#dog').style.transformOrigin = '50% 100%'
    }
    if (S.look !== lookKey) {
      lookKey = S.look
      $('#guardian').innerHTML = art.guardianSVG(S.look)
    }
    $('#dog').dataset.mood = S.moods.dog
    $('#trainer').dataset.mood = S.moods.trainer
    $('#guardian').dataset.mood = S.moods.guardian
    const tr = S.phase === 'training' || S.phase === 'result' ? S.tr : null
    const other = $('#other')
    const o = tr && S.dog.problem === 'reactive' ? tr.other : 'none'
    other.classList.toggle('show', o === 'far' || o === 'near')
    other.classList.toggle('near', o === 'near')
    other.querySelector('.dog').dataset.mood = o === 'near' ? 'alert' : 'happy'
    $('#gate').classList.toggle('show', !!(tr && tr.gate))
    $('#bed').style.opacity = S.scene === 'center' || S.scene === 'living' ? 1 : 0
    const objOpt = S.dog && S.dog.problem === 'resource' ? R.optOf(S, 'g_what') : null
    $('#prop').innerHTML = S.scene === 'kitchen' ? art.PROPS[PROP_OF[objOpt ? objOpt.id : 'bowl']] : ''
    $('#guardian').classList.toggle('walking', S.scene === 'park')
  }

  /* ---------- 관찰 카메라 화면 ---------- */
  let cctvKey = { scene: '', dog: '', look: '' }
  function renderCctv() {
    const box = $('#cctv')
    const on = !titleOpen && (S.phase === 'observe' || S.phase === 'after') && S.ob
    box.hidden = !on
    if (!on) return
    const ob = S.ob
    const b = ob.events[Math.max(0, ob.i)]
    const standby = ob.i < 0
    if (cctvKey.scene !== b.scene) { cctvKey.scene = b.scene; $('#cctvScene').innerHTML = art.sceneSVG(b.scene) }
    const dk = S.dog.breed + '|' + S.dog.age
    if (cctvKey.dog !== dk) { cctvKey.dog = dk; $('#cDog .dog').innerHTML = art.dogSVG({ breed: S.dog.breed, age: S.dog.age }) }
    if (cctvKey.look !== S.look) { cctvKey.look = S.look; $('#cGuard').innerHTML = art.guardianSVG(S.look); $('#cOther .dog').innerHTML = art.dogSVG({ breed: 'schnauzer', scarf: '#f2a65a', scarfDark: '#d9822f' }) }
    box.dataset.scene = b.scene
    box.dataset.kind = ob.kind
    box.classList.toggle('standby', standby)
    const dog = $('#cDog')
    dog.style.left = b.dog.x + '%'
    dog.querySelector('.dog').dataset.mood = standby ? 'lie' : b.dog.mood
    const g = $('#cGuard')
    g.classList.toggle('show', !standby && !!b.guardian)
    if (b.guardian) { g.style.left = b.guardian.x + '%'; g.dataset.mood = b.guardian.mood }
    const o = $('#cOther')
    o.classList.toggle('show', !standby && !!b.other)
    o.classList.toggle('near', b.other === 'near')
    $('#cCam').textContent = b.cam
    $('#cTime').textContent = standby ? '대기 중' : (ob.kind === 'after' ? '2주 후 · ' : '') + b.t
    $('#cCap').textContent = standby ? (ob.kind === 'after' ? '2주 후 재촬영 영상 · ▶ 재생을 눌러 주세요' : '카메라 연결됨 · ▶ 재생을 눌러 주세요') : b.cap
    const tone = $('#cTone')
    tone.className = 'c-tone t-' + (standby ? 'ok' : b.tone)
    tone.textContent = standby ? '대기' : { good: '좋아요', ok: '관찰 중', warn: '주의', bad: '좋지 않아요' }[b.tone]
    $('#cFound').textContent = ob.found.includes(ob.i) ? `✔ 포착: ${b.signal}` : ''
  }

  function cctvPop(text, cls = '') {
    const box = $('#cctv')
    if (box.hidden) return
    const el = document.createElement('div')
    el.className = 'fx-pop ' + cls
    el.textContent = text
    const d = $('#cDog')
    el.style.left = d.offsetLeft + d.offsetWidth * 0.2 + 'px'
    el.style.top = d.offsetTop + 'px'
    $('#cFx').append(el)
    setTimeout(() => el.remove(), 1300)
  }

  function renderStatus() {
    const st = S.stats
    const dog = S.dog || S.draft
    $('#status').classList.toggle('collapsed', statusCollapsed)
    $('#stToggle').textContent = statusCollapsed ? '펼치기' : '접기'
    $('#stToggle').setAttribute('aria-expanded', String(!statusCollapsed))
    $('#stName').textContent = dog && dog.name ? dog.name : '이름 미입력'
    $('#stSub').textContent = dog ? `${art.BREEDS[dog.breed].label} · ${(D.AGES.find((a) => a.id === dog.age) || {}).label}` : '정보 입력 전'
    for (const k of R.KEYS) {
      const g = $(`.gauge[data-k="${k}"]`)
      const v = st ? st[k] : null
      g.querySelector('.fill').style.width = (v ?? 0) + '%'
      g.querySelector('.num').textContent = v ?? '—'
      $(`#stMini i[data-k="${k}"]`).style.setProperty('--v', (v ?? 0) + '%')
      if (st && shown && shown[k] !== undefined && shown[k] !== v) {
        const d = v - shown[k]
        const el = document.createElement('span')
        const lower = D.STAT_INFO[k].lowerIsBetter
        el.className = `delta ${d > 0 ? 'up' : 'down'} ${!lower && d > 0 ? 'goodway' : ''} ${!lower && d < 0 ? 'badway' : ''}`
        el.textContent = (d > 0 ? '+' : '−') + Math.abs(d)
        g.append(el)
        setTimeout(() => el.remove(), 1900)
      }
    }
    shown = st ? { ...st } : null
    const rk = st ? R.risk(st, S.flags) : null
    $('#stRisk').className = 'risk ' + (rk || '')
    $('#stRisk').textContent = rk ? RISK_LABEL[rk] : '확인 전'
    const step = stepOf()
    $('#stStep').textContent = step ? `${step}단계 · ${modeOf().steps[step - 1]}` : '—'
    const types = S.dog && S.dog.problem ? R.activeTypes(S) : []
    $('#stTypes').innerHTML = types.length ? types.map((t) => `<span class="type-chip">${D.TYPES[t].label}</span>`).join('') : '<span class="type-chip">분석 중</span>'
    $('#stStrategy').textContent = S.strategy ? D.STRATEGIES[S.strategy].name : S.pick ? '고르는 중' : '미정'
    $('#stRecent').innerHTML = S.history.length ? S.history.slice(0, 3).map((h) => `<li>${esc(h)}</li>`).join('') : '<li>아직 기록이 없어요</li>'
  }

  /* ---------- 도크(보호자 행동 영역) ---------- */
  const guardianFace = () => `<span class="face">${art.guardianSVG(S.look)}</span>`
  const choiceBtn = (i, text, extra = '', tag = '') =>
    `<button class="choice ${extra}" type="button" data-i="${i}"><span class="key">${i + 1}</span><span class="txt">${esc(text)}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</button>`

  function renderDock() {
    const dock = $('#dock')
    let head = `<div class="dock-head"><span class="who">${guardianFace()}보호자</span><span class="spacer"></span>`
    let body = ''
    if (S.phase === 'intake') {
      const d = S.draft
      head += `<span class="why">강아지 정보를 입력해 주세요</span></div>`
      body = `
        <form class="intake" id="intakeForm" novalidate>
          <div class="intake-row">
            <div class="field"><label for="dogName">이름</label><input type="text" id="dogName" maxlength="10" placeholder="예: 하루" value="${esc(d.name)}" autocomplete="off"></div>
            <div class="field"><span class="label">나이</span><div class="chips" data-field="age">${D.AGES.map((a) => `<button type="button" class="chip" data-v="${a.id}" aria-pressed="${d.age === a.id}">${a.label}</button>`).join('')}</div></div>
          </div>
          <div class="field"><span class="label">견종</span><div class="chips" data-field="breed">${Object.entries(art.BREEDS).filter(([k]) => k !== 'schnauzer').map(([k, b]) => `<button type="button" class="chip" data-v="${k}" aria-pressed="${d.breed === k}">${b.label}</button>`).join('')}</div></div>
          <div class="field"><span class="label">나(보호자)의 모습</span><div class="chips" data-field="look">${Object.entries(art.LOOKS).map(([k, l]) => `<button type="button" class="chip" data-v="${k}" aria-pressed="${S.look === k}">${l.label}</button>`).join('')}</div></div>
          <div class="form-actions"><span class="form-error" id="formErr" role="alert"></span><button class="btn btn-primary" type="submit">상담 시작하기 →</button></div>
        </form>`
    } else if (S.phase === 'describe') {
      const pending = !!S.pendingDesc
      head += `<span class="why">${pending ? '가장 가까운 고민을 골라 주세요' : '자유롭게 써도 되고, 아래에서 골라도 돼요'}</span></div>`
      body = `
        <div class="choices">${Object.entries(D.PROBLEMS).map(([id, p], i) => `<button class="choice" type="button" data-problem="${id}" data-i="${i}"><span class="key">${i + 1}</span><span class="txt">${esc(p.label)}</span></button>`).join('')}</div>
        ${pending ? '' : `
        <form class="free-input" id="descForm"><textarea id="descText" rows="2" maxlength="300" placeholder="예: 산책하다 다른 강아지를 보면 너무 흥분해서 짖고 달려들어요. 하루 한 번 산책해요."></textarea><button class="btn btn-sky" type="submit">보내기</button></form>
        <p class="hint"><span class="ico">${art.ICONS.paw}</span>산책 빈도나 평소 대처도 함께 적어 주시면, 그 질문은 건너뛰어요.</p>`}`
    } else if (S.phase === 'interview') {
      const iv = S.iv
      if (iv.done) {
        head += `<span class="why">상담 질문을 모두 마쳤어요</span></div>`
        body = `<p class="why">훈련사가 지금까지의 답변으로 원인을 정리해요. 확인된 사실과 가설을 나눠서 보여 드릴게요.</p>
          <div class="form-actions"><button class="btn btn-primary" type="button" data-act="analysis">행동 분석 보기 →</button></div>`
      } else {
        const q = R.qById(iv.queue[iv.idx])
        const opts = R.optionsFor(q, S.dog.problem)
        head += `<span class="why">질문 ${iv.idx + 1} / ${iv.queue.length} · ${D.ROUND_TITLES[q.round]}</span></div>`
        body = `
          <p class="hint" style="margin-top:0"><span class="ico">${art.ICONS.paw}</span>${esc(F(q.why))}</p>
          <div class="choices" style="margin-top:8px">${opts.map((o, i) => choiceBtn(i, F(o.t))).join('')}</div>
          <form class="free-input" id="ansForm"><input id="ansText" maxlength="200" placeholder="여기에 답변을 직접 입력할 수도 있어요" autocomplete="off"><button class="btn btn-sky btn-sm" type="submit">보내기</button></form>`
      }
    } else if (S.phase === 'training') {
      const tr = S.tr
      if (tr.view === 'intro') {
        const st = D.STRATEGIES[S.strategy]
        head += `<span class="why">4단계 · 실전 훈련 준비</span></div>`
        body = `
          <div class="outcome">
            <div class="outcome-head"><span class="kind-badge kind-safe">선택한 전략</span><b>${esc(st.name)}</b></div>
            <ol class="rules" style="list-style:none">${st.how[S.dog.problem].map((h) => `<li>${esc(F(h))}</li>`).join('')}</ol>
            <p class="why">상황마다 대응을 골라 주세요. 선택에 따라 ${esc(S.dog.name)}의 상태가 바뀌고, 위험해지면 언제든 멈출 수 있어요.</p>
            <div class="form-actions"><button class="btn btn-primary" type="button" data-act="round">훈련 시작 →</button></div>
          </div>`
      } else {
        const r = R.roundAt(S, tr.i)
        const choices = orderedChoices(r)
        head += `<span class="why">${tr.i + 1} / ${R.ROUND_COUNT}회차 · ${esc(F(r.title))}${r.crisis ? ' · ⚠ 위기 상황' : ''}</span></div>`
        if (tr.view === 'ask') {
          body = `
            <p class="note" style="margin:0 0 10px">${esc(F(r.narr))}</p>
            <div class="choices">${choices.map((c, i) => choiceBtn(i, F(c.t), c.kind === 'safe' || (c.flags || []).includes('stop') ? 'safe' : '', (c.flags || []).includes('stop') ? '안전 종료' : '')).join('')}</div>`
        } else {
          const p = tr.picks[tr.picks.length - 1]
          const KIND = { good: ['좋은 대응', 'kind-good'], ok: ['아쉬운 대응', 'kind-ok'], bad: ['위험한 대응', 'kind-bad'], safe: ['안전한 판단', 'kind-safe'] }[p.kind]
          const last = p.flags.includes('stop') || tr.i >= R.ROUND_COUNT - 1
          body = `
            <div class="outcome">
              <div class="outcome-head"><span class="kind-badge ${KIND[1]}">${KIND[0]}</span><b>${esc(p.t)}</b></div>
              <div class="deltas">${deltaChips(p.delta)}</div>
              ${p.notes.length ? `<ul class="rules">${p.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
              <div class="form-actions"><button class="btn btn-primary" type="button" data-act="${last ? 'finish' : 'next'}">${last ? '결과 보기 →' : '다음 상황 →'}</button></div>
            </div>`
        }
      }
    } else if ((S.phase === 'observe' || S.phase === 'after') && S.ob) {
      const ob = S.ob
      const total = ob.events.filter((e) => e.signal).length
      head = `<div class="dock-head"><span class="who ob-who">📹 ${ob.kind === 'after' ? '2주 후 재촬영' : '관찰 카메라'}</span><span class="spacer"></span><span class="why">장면 ${Math.max(0, ob.i + 1)} / ${ob.events.length}${ob.kind === 'before' ? ` · 포착한 신호 ${ob.found.length} / ${total}` : ''}</span></div>`
      const seen = ob.events.slice(0, ob.i + 1).map((e, i) => `<li class="t-${e.tone}"><span class="lt">${esc(e.t)}</span><span>${esc(e.cap)}</span>${ob.found.includes(i) ? `<span class="lb good">포착: ${esc(e.signal)}</span>` : ob.missed.includes(i) ? `<span class="lb miss">놓친 신호: ${esc(e.signal)}</span>` : ''}</li>`).reverse().join('')
      const playing = obAuto && !ob.done && ob.i >= 0
      body = `
        <div class="ob-controls">
          ${ob.done
            ? `<button class="btn btn-primary" type="button" data-act="ob-done">${ob.kind === 'before' ? '진단 브리핑 보기 →' : '훈련 결과 보기 →'}</button>`
            : ob.i < 0
              ? `<button class="btn btn-primary" type="button" data-act="ob-start">▶ 재생</button>`
              : `<button class="btn btn-ghost btn-sm" type="button" data-act="ob-toggle" aria-pressed="${playing}">${playing ? '⏸ 일시정지' : '▶ 자동 재생'}</button>
                 <button class="btn btn-sky btn-sm" type="button" data-act="ob-next">다음 장면 ⏭</button>
                 ${ob.kind === 'before' ? '<button class="btn btn-signal" type="button" data-act="ob-signal">🔍 신호 포착! <span class="kbd">S</span></button>' : ''}`}
        </div>
        ${playing ? `<div class="ob-progress"><i style="animation-duration:${BEAT_MS}ms;animation-delay:-${Date.now() - obBeatStart}ms"></i></div>` : ''}
        ${ob.kind === 'before' && ob.i < 0 ? '<p class="hint"><span class="ico">' + art.ICONS.paw + '</span>장면마다 입술 핥기, 몸 굳음, 헐떡임 같은 문제 신호가 숨어 있어요. 보이면 바로 「신호 포착」을 누르세요.</p>' : ''}
        <ol class="ob-log">${seen}</ol>`
    } else {
      head += `</div>`
      body = `<p class="why">${S.phase === 'apply' ? '사연 신청서를 작성해 주세요.' : '화면의 안내 보드를 확인해 주세요.'}</p>`
    }
    dock.innerHTML = head + `<div class="dock-body">${body}</div>`
  }

  function deltaChips(delta) {
    const keys = Object.keys(delta)
    if (!keys.length) return '<span class="delta-chip">상태 변화 없음</span>'
    return keys.map((k) => {
      const d = delta[k]
      const good = D.STAT_INFO[k].lowerIsBetter ? d < 0 : d > 0
      return `<span class="delta-chip ${good ? 'good' : 'bad'}">${D.STAT_INFO[k].label} ${d > 0 ? '+' : '−'}${Math.abs(d)}</span>`
    }).join('')
  }

  /* ---------- 보드 ---------- */
  const coach = () => `<div class="coach">${art.trainerSVG()}</div>`

  function renderBoard() {
    const b = $('#board')
    const phaseBoard = ['apply', 'analysis', 'strategy', 'result'].includes(S.phase) && !titleOpen
    const kind = overlay || (phaseBoard ? S.phase : null)
    b.classList.toggle('top', !!overlay && titleOpen)
    if (!kind) { b.hidden = true; b.dataset.kind = ''; return }
    const html = { apply: boardApply, analysis: boardAnalysis, strategy: boardStrategy, result: boardResult, records: boardRecords, guide: boardGuide, log: boardLog }[kind]()
    const changed = b.dataset.kind !== kind
    b.hidden = false
    b.dataset.kind = kind
    b.innerHTML = html
    if (changed) b.scrollTop = 0
  }
  const closeBtn = () => `<button class="btn btn-ghost btn-sm board-close" type="button" data-act="close">닫기 ✕</button>`

  function boardApply() {
    const d = S.draft
    const chip = (field, v, label, on) => `<button type="button" class="chip" data-af="${field}" data-v="${v}" aria-pressed="${on}">${esc(label)}</button>`
    const qs = d.problem ? R.questionQueue(d.problem).map((qid) => R.qById(qid)) : []
    const preview = { name: d.name || '우리 아이' }
    return `<div class="board apply-board">
      <div class="board-top">${coach()}<div class="grow"><h2>📮 관찰 카메라 사연 신청서</h2><p>적어 주신 생활 그대로 카메라 속 하루가 만들어져요. 값이 바뀌면 영상 속 행동도 달라져요.</p></div></div>
      <section class="panel"><h3>① 우리 아이 소개</h3>
        <div class="apply-grid">
          <div class="field"><label for="applyName">이름</label><input type="text" id="applyName" maxlength="10" placeholder="예: 하루" value="${esc(d.name)}" autocomplete="off"></div>
          <div class="field"><span class="label">나이</span><div class="chips">${D.AGES.map((a) => chip('age', a.id, a.label, d.age === a.id)).join('')}</div></div>
          <div class="field wide"><span class="label">견종</span><div class="chips">${Object.entries(art.BREEDS).filter(([k]) => k !== 'schnauzer').map(([k, b]) => chip('breed', k, b.label, d.breed === k)).join('')}</div></div>
          <div class="field wide"><span class="label">신청하는 나(보호자)의 모습</span><div class="chips">${Object.entries(art.LOOKS).map(([k, l]) => chip('look', k, l.label, S.look === k)).join('')}</div></div>
        </div>
        <div class="apply-dog" aria-hidden="true">${art.dogSVG({ breed: d.breed, age: d.age })}</div>
      </section>
      <section class="panel" style="margin-top:14px"><h3>② 가장 큰 고민</h3>
        <div class="problem-grid">${Object.entries(D.PROBLEMS).map(([id, p]) => `<button type="button" class="p-card" data-af="problem" data-v="${id}" aria-pressed="${d.problem === id}"><b>${esc(p.short)}</b><span>${esc(p.label)}</span><small>촬영 장소: ${esc({ park: '산책길', entry: '현관', living: '거실', kitchen: '부엌' }[p.scene])}</small></button>`).join('')}</div>
      </section>
      ${d.problem ? `<section class="panel" style="margin-top:14px"><h3>③ 생활 정보 <small style="font-size:13px;color:var(--ink-soft)">— 영상 속 행동과 훈련사 해설이 이 값으로 정해져요</small></h3>
        <div class="apply-qs">${qs.map((q) => `<div class="field"><span class="label">${esc(Q_LABEL[q.id])}</span><div class="chips">${R.optionsFor(q, d.problem).map((o) => chip('q:' + q.id, o.id, HG.fill(o.t, preview), d.answers[q.id] === o.id)).join('')}</div></div>`).join('')}</div>
      </section>` : '<p class="note">고민을 고르면 그에 맞는 생활 정보 항목이 나타나요.</p>'}
      <div class="board-actions"><span class="form-error" role="alert">${esc(applyErr)}</span><button class="btn btn-ghost" type="button" data-act="apply-sample">예시로 채우기</button><button class="btn btn-primary" type="button" data-act="apply-submit">📹 카메라 설치하고 촬영 시작 →</button></div>
    </div>`
  }

  function pickApply(btn) {
    const f = btn.dataset.af, v = btn.dataset.v
    const d = S.draft
    if (f === 'look') S.look = v
    else if (f === 'problem') { if (d.problem !== v) d.answers = {}; d.problem = v }
    else if (f.startsWith('q:')) d.answers[f.slice(2)] = v
    else d[f] = v
    applyErr = ''
    save()
    renderBoard()
    renderStage()
    renderStatus()
  }

  function fillApplySample() {
    const d = S.draft
    if (!d.name.trim()) d.name = '하루'
    if (!d.problem) d.problem = 'alone'
    for (const qid of R.questionQueue(d.problem)) {
      const q = R.qById(qid)
      const ids = R.optionsFor(q, d.problem).map((o) => o.id)
      if (!d.answers[qid]) d.answers[qid] = ids.includes(DEMO_ANSWERS[qid]) ? DEMO_ANSWERS[qid] : ids[0]
    }
    applyErr = ''
    save()
    renderBoard()
  }

  function obEvidence() {
    const ob = S.obBefore || S.ob
    if (!ob || ob.kind !== 'before') return ''
    const total = ob.events.filter((e) => e.signal).length
    const key = ob.events.filter((e) => e.tone === 'bad' || e.tone === 'warn')
    return `<section class="panel ob-panel" style="margin-bottom:16px"><h3>📹 관찰 카메라에서 확인된 장면 <small class="score">보호자 관찰력 ${ob.found.length} / ${total}</small></h3>
      <ol class="ob-log static">${key.map((e) => `<li class="t-${e.tone}"><span class="lt">${esc(e.t)}</span><span>${esc(e.cap)}${e.signal ? ` <span class="lb ${ob.found.includes(ob.events.indexOf(e)) ? 'good' : 'miss'}">${esc(e.signal)}</span>` : ''}</span></li>`).join('')}</ol>
      <p class="note">영상 속 장면은 신청서 내용을 바탕으로 만든 시뮬레이션이에요. 실제 진단에는 실제 관찰이 필요해요.</p></section>`
  }

  function obCompare() {
    if (S.mode !== 'observe' || !S.obBefore || !S.ob || S.ob.kind !== 'after') return ''
    const list = (ob) => ob.events.filter((e) => /\d/.test(e.t)).map((e) => `<li class="t-${e.tone}"><span class="lt">${esc(e.t)}</span><span>${esc(e.cap)}</span></li>`).join('')
    return `<section class="panel ob-panel" style="margin-top:16px"><h3>📹 관찰 카메라 전후 비교</h3>
      <div class="grid-2"><div><h4 class="cmp-h before">훈련 전</h4><ol class="ob-log static">${list(S.obBefore)}</ol></div><div><h4 class="cmp-h after">2주 후 (숙제를 꾸준히 했다는 가정)</h4><ol class="ob-log static">${list(S.ob)}</ol></div></div></section>`
  }

  function boardAnalysis() {
    const a = R.analysis(S)
    const sc = a.typeScores
    const max = Math.max(4, ...Object.values(sc))
    const S_LABEL = { 1: '근거 약함', 2: '근거 보통', 3: '근거 강함' }
    return `<div class="board">
      <div class="board-top">${coach()}<div class="grow"><h2>${esc(S.dog.name)}의 행동 분석</h2><p>${stepOf()}단계 · ${S.mode === 'observe' ? '진단 브리핑' : '원인 분석'} — 확인된 사실과 가설을 나눠서 봐요.</p></div></div>
      ${obEvidence()}<div class="legend"><span><i class="l-fact"></i>확인된 사실 (보호자 답변)</span><span><i class="l-hypo"></i>가설 (관찰로 확인 필요)</span></div>
      <div class="grid-2">
        <section class="panel fact"><h3>✔ 확인된 사실</h3><ul>${a.facts.map((t) => `<li><span class="mark">✓</span><span>${esc(t)}</span></li>`).join('')}</ul></section>
        <section class="panel hypo"><h3>💭 가능한 원인 <small style="font-size:13px;color:#a07a3a">(가설)</small></h3>
          <ul>${a.hypotheses.length ? a.hypotheses.map((h) => `<li><span class="mark">?</span><span>${esc(h.t)}${h.basis.length ? `<br><small style="color:#8c7a63">근거: ${esc(h.basis.join(' / '))}</small>` : ''}</span><span class="strength s${h.strength}">${S_LABEL[h.strength]}</span></li>`).join('') : '<li><span class="mark">?</span><span>아직 원인을 추정할 근거가 부족해요.</span></li>'}</ul>
          ${a.weak ? '<p class="note">근거가 충분하지 않아요. 단정하지 말고 며칠 더 관찰해 주세요.</p>' : ''}</section>
        <section class="panel check"><h3>🔎 추가로 확인할 사항</h3><ul>${a.checks.map((t) => `<li><span class="mark">→</span><span>${esc(t)}</span></li>`).join('')}</ul></section>
        <section class="panel dir"><h3>🐾 추정 성향</h3>
          <div class="type-bars">${Object.entries(D.TYPES).map(([k, t]) => `<div class="type-bar ${a.types.includes(k) ? 'on' : ''}"><span title="${esc(t.desc)}">${t.label}</span><span class="bar"><i style="width:${Math.round((sc[k] / max) * 100)}%"></i></span><span>${sc[k]}</span></div>`).join('')}</div>
          <p class="note">${a.types.length ? `현재 추정: <b>${a.types.map((t) => D.TYPES[t].label).join(' + ')}</b>${a.types.length > 1 ? ' (복합 유형)' : ''}` : '정보가 부족해 <b>분석 중</b>이에요.'}<br>행동 패턴 분류일 뿐, 의학적 진단이나 고정된 성격 판정이 아니에요.</p>
        </section>
      </div>
      <section class="panel" style="margin-top:16px"><h3>🧭 추천 훈련 방향</h3><ul>${a.directions.map((d, i) => `<li><span class="mark" style="background:${i ? '#e5f6ea' : '#ffe28f'}">${i + 1}</span><span><b>${esc(d.name)}</b> — ${esc(d.why)}</span></li>`).join('')}</ul>
        <p class="note">강아지 행동을 서열이나 고집 탓으로 단정하지 않아요. 자극·환경·보호자 반응·몸 상태를 함께 봐요.</p></section>
      ${a.pro ? `<div class="alert-pro">⚠<div><b>전문가 확인을 권해요.</b> ${S.flags.bite ? '물림 이력이 있어 자격을 갖춘 행동 전문가의 대면 평가가 필요해요. ' : ''}${S.flags.vet ? '갑작스러운 변화나 통증 신호가 있어 수의사 진료를 먼저 받아 보세요.' : ''}</div></div>` : ''}
      <div class="board-actions"><button class="btn btn-ghost" type="button" data-act="log">💬 상담 내용 다시 보기</button><button class="btn btn-primary" type="button" data-act="strategy">훈련 전략 고르기 →</button></div>
    </div>`
  }

  function boardStrategy() {
    const ranked = R.rankStrategies(S)
    const FIT = { best: ['가장 추천', 'best'], good: ['함께 추천', 'good'], ok: ['보조 전략', 'ok'] }
    return `<div class="board">
      <div class="board-top">${coach()}<div class="grow"><h2>훈련 전략 선택</h2><p>${stepOf()}단계 · 카드를 눌러 오늘 쓸 전략 하나를 고르세요. (숫자 키 1~4)</p></div></div>
      <div class="strategy-grid" role="group" aria-label="훈련 전략">${ranked.map((r, i) => {
        const st = D.STRATEGIES[r.id]
        return `<button class="s-card" type="button" data-pick="${r.id}" aria-pressed="${S.pick === r.id}">
          <span class="fit ${FIT[r.fit][1]}">${FIT[r.fit][0]}</span>
          <span class="s-ico">${art.ICONS[r.id]}</span>
          <h4>${r.id}. ${esc(st.name)}</h4>
          <p>${esc(F(st.desc))}</p>
          <dl>
            <dt>목적</dt><dd>${esc(F(st.purpose))}</dd>
            <dt>실행 방법</dt><dd><ol>${st.how[S.dog.problem].map((h) => `<li>${esc(F(h))}</li>`).join('')}</ol></dd>
            <dt>기대 효과</dt><dd>${esc(F(st.effect))}</dd>
            <dt>주의 사항</dt><dd class="caution">${esc(F(st.caution))}</dd>
            <dt>이 사례에서</dt><dd>${esc(r.reasons.slice(0, 2).join(' · '))}</dd>
          </dl>
          <span class="picked">✔ 선택됨</span>
        </button>`
      }).join('')}</div>
      <div class="board-actions"><button class="btn btn-ghost" type="button" data-act="analysis-back">← 분석 다시 보기</button><button class="btn btn-primary" type="button" data-act="train" ${S.pick ? '' : 'disabled'}>${S.pick ? `「${esc(D.STRATEGIES[S.pick].name)}」${josa(D.STRATEGIES[S.pick].name, '으로')} 훈련 시작 →` : '전략을 먼저 골라 주세요'}</button></div>
    </div>`
  }

  function boardResult() {
    const r = S.result
    const KIND = { good: ['좋은 대응', 'kind-good'], ok: ['아쉬운 대응', 'kind-ok'], bad: ['위험한 대응', 'kind-bad'], safe: ['안전한 판단', 'kind-safe'] }
    return `<div class="board">
      <div class="board-top">${coach()}<div class="grow"><h2>${esc(S.dog.name)}의 훈련 결과</h2><p>${modeOf().label} · ${esc(problem().short)} · 전략 「${esc(D.STRATEGIES[S.strategy].name)}」</p></div><span class="grade ${r.cls}">${r.label}</span></div>
      <p style="font-size:16px;margin:0 0 16px">${esc(r.summary)}</p>
      <div class="grid-2">
        <section class="panel"><h3>📊 훈련 전후 상태</h3><div class="compare">${R.KEYS.map((k) => {
          const info = D.STAT_INFO[k], a = S.base[k], b = S.stats[k], d = b - a
          const good = info.lowerIsBetter ? d < 0 : d > 0
          return `<div class="cmp"><span>${info.label}</span><span class="bars"><span class="before"><i style="width:${a}%"></i></span><span class="after" style="--c:${info.color}"><i style="width:${b}%"></i></span></span><span class="val">${a} → ${b} ${d ? `<b class="${good ? 'good' : 'bad'}">(${d > 0 ? '+' : '−'}${Math.abs(d)})</b>` : ''}</span></div>`
        }).join('')}</div><p class="note">위 막대: 훈련 전 · 아래 막대: 훈련 후 · 위험 수준: ${RISK_LABEL[r.finalRisk]}</p></section>
        <section class="panel"><h3>🧑‍🤝‍🧑 보호자의 대처 평가</h3><p class="why" style="margin:0 0 10px">${esc(r.coping)} <small>(좋은 대응 ${r.counts.good} · 아쉬운 대응 ${r.counts.ok} · 위험한 대응 ${r.counts.bad})</small></p>
          <ol class="timeline">${S.tr.picks.map((p) => `<li><span class="kind-badge ${KIND[p.kind][1]}">${KIND[p.kind][0]}</span><div><span class="round">${p.round + 1}회차 · ${esc(p.title)}</span><p><b>${esc(p.t)}</b></p><div class="deltas" style="margin:4px 0">${deltaChips(p.delta)}</div><p>${esc(p.react)}</p></div></li>`).join('')}</ol></section>
        <section class="panel fact"><h3>🌱 좋아진 점</h3><ul>${r.improved.map((t) => `<li><span class="mark">✓</span><span>${esc(t)}</span></li>`).join('')}</ul></section>
        <section class="panel check"><h3>🧩 남아 있는 과제</h3><ul>${(r.remaining.length ? r.remaining : ['큰 과제는 없지만 같은 상황에서 꾸준히 반복해 주세요']).map((t) => `<li><span class="mark">→</span><span>${esc(t)}</span></li>`).join('')}</ul></section>
      </div>
      ${obCompare()}<section style="margin-top:18px"><h3>📝 맞춤형 숙제 3가지</h3><ol class="homework">${r.homework.map((h) => `<li><b>${esc(h.t)}</b>${esc(h.d)}</li>`).join('')}</ol></section>
      <div class="grid-2" style="margin-top:16px">
        <section class="panel"><h3>👀 주의해야 할 신호</h3><div class="signals">${r.signals.map((s) => `<span>${esc(s)}</span>`).join('')}</div><p class="note">이런 신호가 보이면 강도를 낮추거나 거리를 벌려 주세요.</p></section>
        <section class="panel dir"><h3>🎯 다음 훈련 목표</h3><p style="margin:0;font-size:15.5px">${esc(r.nextGoal)}</p></section>
      </div>
      ${r.pro ? `<div class="alert-pro">⚠<div><b>전문가 상담을 권해요.</b> ${S.flags.bite ? '물림 이력이 있어 행동 전문가의 대면 평가가 필요해요. ' : ''}${S.flags.vet ? '통증·건강 문제 가능성이 있어 수의사 진료를 먼저 받아 보세요. ' : ''}${r.finalRisk === 'high' ? '훈련 후에도 위험 수준이 높아요. 혼자 무리하지 마세요. ' : ''}${S.tr.picks.some((p) => p.flags.includes('takeaway')) && S.dog.problem === 'resource' ? '자원을 빼앗는 대응은 물림 위험을 높여요.' : ''}</div></div>` : ''}
      <p class="note">${esc(r.caveat)}</p>
      <div class="board-actions"><button class="btn btn-ghost" type="button" data-act="home">처음으로</button><button class="btn btn-ghost" type="button" data-act="records">📒 이전 기록 보기</button><button class="btn btn-primary" type="button" data-act="again">🐾 다음 상담 시작</button></div>
    </div>`
  }

  function boardRecords() {
    const list = records()
    return `<div class="board">${closeBtn()}
      <div class="board-top"><div class="grow"><h2>📒 이전 훈련 기록</h2><p>이 브라우저에 저장된 최근 ${list.length}개의 기록이에요.</p></div></div>
      ${list.length ? `<div class="records">${list.map((r, i) => `
        <details class="record" ${i === 0 ? 'open' : ''}>
          <summary><span class="r-name">${esc(r.dog.name)}</span><span class="grade ${r.cls}" style="font-size:15px;padding:2px 12px;animation:none">${esc(r.grade)}</span><span>${r.mode === 'observe' ? '📹 ' : '🐾 '}${esc(r.problem)} · ${esc(r.strategy)}</span><span class="r-date">${new Date(r.date).toLocaleString('ko-KR')}</span></summary>
          <div class="r-body">
            <div>${R.KEYS.map((k) => `${D.STAT_INFO[k].label} ${r.base[k]}→${r.end[k]}`).join(' · ')}</div>
            <div>선택: ${r.picks.map((p) => esc(p.t)).join(' → ')}</div>
            <div><b>숙제</b>: ${r.homework.map((h) => esc(h.t)).join(' / ')}</div>
            <div><b>다음 목표</b>: ${esc(r.nextGoal)}</div>
            <div><button class="btn btn-sky btn-sm" type="button" data-again="${i}">이 강아지로 다음 상담 시작</button></div>
          </div>
        </details>`).join('')}</div>
        <div class="board-actions">${confirmClear ? `<span class="inline-confirm">정말 모든 기록을 지울까요? <button class="btn btn-sm" type="button" data-act="clear-yes" style="--bg:#ffe0d6;--edge:#e3a595">지우기</button><button class="btn btn-ghost btn-sm" type="button" data-act="clear-no">취소</button></span>` : '<button class="btn btn-ghost btn-sm" type="button" data-act="clear">기록 모두 지우기</button>'}</div>`
      : `<div class="empty"><div class="paw">${art.ICONS.paw}</div>아직 훈련 기록이 없어요.<br>첫 상담을 끝내면 여기에 결과가 쌓여요.</div>`}
    </div>`
  }

  function boardGuide() {
    return `<div class="board">${closeBtn()}
      <div class="board-top">${coach()}<div class="grow"><h2>게임 안내</h2><p>보호자가 되어 훈련사와 함께 강아지의 문제 행동을 풀어 가요.</p></div></div>
      <div class="guide-steps">
        <div><b>사연 접수</b><p>강아지 정보를 입력하고, 고민을 자유롭게 이야기해요. 이미 말한 내용은 다시 묻지 않아요.</p></div>
        <div><b>원인 분석</b><p>확인된 사실과 가설을 나눠서 정리해요. 행동 유형은 진단이 아닌 패턴 분류예요.</p></div>
        <div><b>전략 선택</b><p>4가지 전략 중 하나를 골라요. 추천은 참고일 뿐, 선택은 보호자 몫이에요.</p></div>
        <div><b>실전 훈련</b><p>3번의 상황에서 대응을 골라요. 위험해지면 언제든 멈출 수 있어요.</p></div>
        <div><b>결과 평가</b><p>선택이 어떤 결과를 만들었는지 확인하고, 맞춤 숙제를 받아요.</p></div>
      </div>
      <section class="panel ob-panel" style="margin-top:16px"><h3>📹 관찰 카메라 모드</h3><ul>
        <li><span class="mark">1</span><span><b>사연 신청</b> — 신청서에 생활 정보를 값으로 입력해요. 값에 따라 영상 속 행동이 달라져요.</span></li>
        <li><span class="mark">2</span><span><b>관찰 카메라</b> — 훈련사와 함께 하루를 지켜봐요. 문제 신호가 보이면 「신호 포착」(<span class="kbd">S</span>)을 눌러요.</span></li>
        <li><span class="mark">3</span><span><b>진단·전략</b> — 영상 근거로 원인을 정리하고 전략을 골라요.</span></li>
        <li><span class="mark">4</span><span><b>방문 훈련</b> — 훈련사가 집에 찾아와 시범을 보이고, 보호자가 직접 해 봐요.</span></li>
        <li><span class="mark">5</span><span><b>변화 확인</b> — 2주 후 같은 상황을 다시 촬영해 전후를 비교해요.</span></li>
      </ul></section>
      <div class="grid-2" style="margin-top:16px">
        <section class="panel"><h3>📊 상태값 읽는 법</h3><ul>
          <li><span class="mark" style="background:#f4a04a;color:#fff">흥</span><span><b>흥분도</b> — 높을수록 신호·간식이 잘 안 들어가요 (80 이상이면 효과 절반).</span></li>
          <li><span class="mark" style="background:#a58be0;color:#fff">불</span><span><b>불안도</b> — 흥분과는 따로 움직여요. 혼내면 크게 올라가요.</span></li>
          <li><span class="mark" style="background:#5fb0e8;color:#fff">신</span><span><b>보호자 신뢰도</b> — 한 번에 최대 +8까지만 올라요.</span></li>
          <li><span class="mark" style="background:#f08a9a;color:#fff">민</span><span><b>자극 민감도</b> — 70 이상에서 무리하게 노출하면 흥분이 더 올라요.</span></li>
          <li><span class="mark" style="background:#6cc489;color:#fff">진</span><span><b>훈련 진척도</b> — 고른 전략과 맞는 대응이면 +6 보너스.</span></li>
        </ul></section>
        <section class="panel"><h3>⌨ 조작</h3><ul>
          <li><span class="mark">1</span><span>숫자 키 <span class="kbd">1</span>~<span class="kbd">5</span>로 선택지를 바로 고를 수 있어요.</span></li>
          <li><span class="mark">↵</span><span><span class="kbd">Space</span>·<span class="kbd">Enter</span>나 말풍선 클릭으로 대사를 바로 넘겨요.</span></li>
          <li><span class="mark">💾</span><span>진행 상황은 자동 저장돼요. 새로고침해도 이어할 수 있어요.</span></li>
          <li><span class="mark">🔊</span><span>오른쪽 위 버튼으로 효과음을 켜고 끌 수 있어요.</span></li>
        </ul></section>
      </div>
      <div class="alert-pro" style="background:#f4f9ff;border-color:#cfe5f8;color:#2f5f8f">ℹ<div>이 게임은 교육용 시뮬레이션이에요. 등장인물은 가상의 캐릭터이고, 수치는 실제 심리 측정값이 아니에요. 심한 공격성·물림·통증이 의심되면 수의사와 자격을 갖춘 행동 전문가를 찾아 주세요.</div></div>
    </div>`
  }

  function boardLog() {
    return `<div class="board" style="max-width:760px">${closeBtn()}
      <div class="board-top"><div class="grow"><h2>💬 상담 대화 기록</h2><p>이번 상담에서 오간 내용이에요.</p></div></div>
      ${S.log.length ? `<div class="log">${S.log.map((l) => `<div class="log-item ${l.who}"><span class="who">${l.who === 'guardian' ? '보호자' : '훈련사'}</span><p>${esc(l.text)}</p></div>`).join('')}</div>` : '<div class="empty">아직 대화가 없어요.</div>'}
    </div>`
  }

  /* ================= 입력 ================= */
  function onClick(e) {
    const t = e.target
    if (t.closest('#bubble')) { completeTyping(); return }
    const btn = t.closest('button')
    if (!btn) return
    sfx.click()
    const act = btn.dataset.act
    if (btn.closest('#intakeForm') && btn.dataset.v) return pickIntake(btn)
    if (btn.dataset.problem) { completeTyping(); return submitDescription($('#descText') ? $('#descText').value : '', btn.dataset.problem) }
    if (btn.dataset.pick) { S.pick = btn.dataset.pick; save(); renderBoard(); renderStatus(); return }
    if (btn.dataset.af) return pickApply(btn)
    if (btn.dataset.again !== undefined) { const r = records()[+btn.dataset.again]; overlay = null; return (r.mode === 'observe' ? startObserve : startConsult)({ ...r.dog, look: r.look, session: r.session }) }
    if (btn.classList.contains('choice') && btn.closest('#dock')) {
      completeTyping()
      const i = +btn.dataset.i
      if (S.phase === 'interview') return answerQuestion(R.optionsFor(R.qById(S.iv.queue[S.iv.idx]), S.dog.problem)[i].id)
      if (S.phase === 'training') return pickChoice(i)
    }
    switch (act) {
      case 'new': return startConsult()
      case 'resume': titleOpen = false; typedSeq = -1; obAuto = false; return render()
      case 'records': overlay = 'records'; confirmClear = false; return render()
      case 'guide': overlay = 'guide'; return render()
      case 'log': overlay = 'log'; return render()
      case 'close': overlay = null; render(); return scheduleBeat()
      case 'home': titleOpen = true; overlay = null; clearTimeout(obTimer); return render()
      case 'analysis': completeTyping(); return openAnalysis()
      case 'analysis-back': S.phase = 'analysis'; return commit()
      case 'strategy': return openStrategy()
      case 'train': return startTraining()
      case 'round': completeTyping(); return enterRound(0)
      case 'next': completeTyping(); return nextRound()
      case 'finish': completeTyping(); return finish()
      case 'again': overlay = null; return (S.mode === 'observe' ? startObserve : startConsult)(S.dog)
      case 'observe-new': return startObserve()
      case 'apply-submit': return submitApply()
      case 'apply-sample': return fillApplySample()
      case 'ob-start': completeTyping(); obAuto = !DEMO; return showBeat(0)
      case 'ob-next': completeTyping(); return nextBeat()
      case 'ob-signal': return spotSignal()
      case 'ob-toggle': obAuto = !obAuto; if (obAuto) scheduleBeat(); else clearTimeout(obTimer); return renderDock()
      case 'ob-done': completeTyping(); return endObserve()
      case 'clear': confirmClear = true; return renderBoard()
      case 'clear-no': confirmClear = false; return renderBoard()
      case 'clear-yes': confirmClear = false; saveRecords([]); try { localStorage.removeItem(REC) } catch (e) {} toast('기록을 모두 지웠어요'); return renderBoard()
    }
  }

  function pickIntake(btn) {
    const field = btn.closest('[data-field]').dataset.field
    if (field === 'look') S.look = btn.dataset.v
    else S.draft[field] = btn.dataset.v
    $$(`[data-field="${field}"] .chip`).forEach((c) => c.setAttribute('aria-pressed', String(c === btn)))
    if (field === 'breed' || field === 'age') S.moods.dog = 'curious'
    if (field === 'look') S.moods.guardian = 'happy'
    save()
    renderStage()
    renderStatus()
  }

  function onSubmit(e) {
    e.preventDefault()
    const f = e.target
    if (f.id === 'intakeForm') {
      S.draft.name = $('#dogName').value
      if (!submitIntake()) { $('#formErr').textContent = '강아지 이름을 입력해 주세요.'; $('#dogName').focus() }
    }
    if (f.id === 'descForm') { completeTyping(); submitDescription($('#descText').value) }
    if (f.id === 'ansForm') { completeTyping(); answerTyped($('#ansText').value) }
  }

  function onInput(e) {
    if (e.target.id === 'applyName') { S.draft.name = e.target.value; save() }
    if (e.target.id === 'dogName') { S.draft.name = e.target.value; $('#stName').textContent = e.target.value.trim() || '이름 미입력'; save() }
  }

  function onKey(e) {
    const tag = e.target.tagName
    if (e.key === 'Escape' && overlay) { overlay = null; render(); return }
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Enter' && tag === 'TEXTAREA' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit() }
      return
    }
    if ((e.key === ' ' || e.key === 'Enter') && typing && !(tag === 'BUTTON' && e.key === 'Enter')) { e.preventDefault(); completeTyping(); return }
    if ((e.key === 's' || e.key === 'S' || e.key === 'ㄴ') && S.phase === 'observe' && !titleOpen && !overlay) { e.preventDefault(); spotSignal(); return }
    if (/^[1-9]$/.test(e.key) && !titleOpen && !overlay) {
      const i = +e.key - 1
      const target = S.phase === 'strategy' ? $$('#board .s-card')[i] : $$('#dock .choice')[i]
      if (target) { e.preventDefault(); target.click() }
    }
  }

  document.addEventListener('click', onClick)
  document.addEventListener('submit', onSubmit)
  document.addEventListener('input', onInput)
  document.addEventListener('keydown', onKey)
  $('#homeBtn').addEventListener('click', () => { titleOpen = true; overlay = null; clearTimeout(obTimer); render() })
  $('#muteBtn').addEventListener('click', () => { sfx.toggle(); render() })
  document.addEventListener('click', (e) => {
    if (e.target.closest('#stToggle')) { statusCollapsed = !statusCollapsed; renderStatus() }
    const top = e.target.closest('#recordsBtn, #guideBtn, #logBtn')
    if (top) { overlay = { recordsBtn: 'records', guideBtn: 'guide', logBtn: 'log' }[top.id]; confirmClear = false; clearTimeout(obTimer); render() }
  })

  /* ---------- 리드줄 (산책 장면) ---------- */
  function leashLoop() {
    const path = $('#leash path')
    const on = !titleOpen && S.scene === 'park' && S.phase === 'training'
    if (on) {
      const hand = $('#guardian .leash-hand'), collar = $('#dog .d-collar')
      if (hand && collar) {
        const a = anchor(hand), b = anchor(collar)
        const mx = (a.x + b.x) / 2, my = Math.max(a.y, b.y) + Math.abs(b.x - a.x) * 0.18
        path.setAttribute('d', `M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`)
      }
    } else if (path.getAttribute('d')) path.setAttribute('d', '')
    requestAnimationFrame(leashLoop)
  }

  /* ---------- 데모·테스트용 진입 (?demo=analysis 등) ---------- */
  function demo(target, pid = 'reactive') {
    startConsult()
    S.draft.name = '하루'
    if (target === 'intake') return
    submitIntake()
    if (target === 'describe') return
    submitDescription(pid === 'reactive' ? '산책하다 다른 강아지를 보면 너무 흥분해서 짖고 달려들어요.' : D.PROBLEMS[pid].label, pid)
    const stopAt = target === 'interview' ? 2 : 99
    while (S.iv && !S.iv.done && S.iv.idx < stopAt) answerQuestion(DEMO_ANSWERS[S.iv.queue[S.iv.idx]])
    if (target === 'interview') return
    openAnalysis()
    if (target === 'analysis') return
    openStrategy()
    S.pick = R.rankStrategies(S)[0].id
    if (target === 'strategy') return commit()
    startTraining()
    enterRound(0)
    if (target === 'training') return
    for (let i = 0; i < 3 && S.phase === 'training'; i++) {
      const choices = orderedChoices(R.roundAt(S, S.tr.i))
      pickChoice(choices.findIndex((c) => c.kind === 'good' || c.kind === 'safe'))
      if (target === 'training-result') return
      nextRound()
    }
  }

  // ?demo=ob-apply | ob-observe | ob-briefing | ob-strategy | ob-visit | ob-after | ob-result (&problem=alone, &beat=2)
  function demoObserve(target, pid = 'alone') {
    startObserve()
    S.draft.problem = pid
    fillApplySample()
    if (target === 'ob-apply') return
    submitApply()
    const beat = +(params.get('beat') || 2)
    if (target === 'ob-observe') return showBeat(Math.min(beat, S.ob.events.length - 1))
    S.ob.events.forEach((e, i) => { showBeat(i); if (e.signal && i % 2 === 0) spotSignal() })
    nextBeat()
    if (target === 'ob-done') return
    endObserve()
    if (target === 'ob-briefing') return
    openStrategy()
    S.pick = R.rankStrategies(S)[0].id
    if (target === 'ob-strategy') return commit()
    startTraining()
    if (target === 'ob-visit') return
    enterRound(0)
    for (let i = 0; i < 3 && S.phase === 'training'; i++) {
      const choices = orderedChoices(R.roundAt(S, S.tr.i))
      pickChoice(choices.findIndex((c) => c.kind === 'good' || c.kind === 'safe'))
      nextRound()
    }
    if (target === 'ob-after') return showBeat(Math.min(beat, S.ob.events.length - 1))
    S.ob.events.forEach((e, i) => showBeat(i))
    nextBeat()
    endObserve()
  }

  HG.game = { get state() { return S }, render, startConsult, startObserve, demo, reset: () => { S = fresh(); titleOpen = true; render() } }

  if (DEMO) {
    try { (DEMO.startsWith('ob-') ? demoObserve : demo)(DEMO, params.get('problem') || (DEMO.startsWith('ob-') ? 'alone' : 'reactive')) } catch (err) { console.error(err) }
    clearTimeout(obTimer)
    titleOpen = DEMO === 'title'
    if (params.get('overlay')) overlay = params.get('overlay')
    if (params.get('expand')) statusCollapsed = false
    if (params.get('still')) document.documentElement.classList.add('still')
    typedSeq = -1
  }
  render()
  requestAnimationFrame(leashLoop)
})()
