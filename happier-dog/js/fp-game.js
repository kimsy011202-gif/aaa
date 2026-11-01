/* 1인칭 모드 진행. 5단계 상태 머신:
   survey(사연 접수) → cctv(관찰 카메라) → visit(방문 솔루션) → homework(숙제) → final(최종 점검) → ending → done

   단계마다 async 함수 하나가 연출 대본처럼 위에서 아래로 흐른다.
   say()·choose()·timingGame()·waitKnob()은 플레이어 입력을 기다리는 Promise를 돌려준다.
   처음 화면으로 나가면 RUN이 바뀌고, 이전 대본의 대기는 영영 풀리지 않은 채 버려진다(취소). */
(function () {
  const HG = window.HG
  const D = HG.fp.data
  const R = HG.fp.rules
  const FA = HG.fp.art
  const A = HG.art
  const sfx = HG.sfx
  const $ = (id) => document.getElementById(id)

  const params = new URLSearchParams(location.search)
  const FAST = params.has('fast') // 테스트용: 타자 효과·대기 시간을 거의 없앤다
  const SAVE = 'hg.fp.v1'

  let S = null
  let RUN = 0

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const F = (t) => (S ? R.f(S, t) : HG.fill(t, { name: '우리 강아지' }))
  const T = (ms) => (FAST ? Math.min(ms, 20) : ms)

  function wait(ms) {
    const r = RUN
    return new Promise((res) => setTimeout(() => { if (r === RUN) res() }, T(ms)))
  }
  // 이 실행(RUN)에서만 풀리는 Promise. 처음 화면으로 나가면 버려진다
  function gate(setup) {
    const r = RUN
    return new Promise((res) => setup((v) => { if (r === RUN) res(v) }))
  }

  function save() { try { localStorage.setItem(SAVE, JSON.stringify(S)) } catch (e) {} }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE))
      return s && s.v === 1 && s.dog && D.PROBLEMS[s.dog.problem] ? s : null
    } catch (e) { return null }
  }

  /* =========================================================
     1인칭 세계: 배경, 현관문, 강아지, 훈련사, 손
     ========================================================= */
  const world = $('world')
  const dogEl = $('dog')
  const dogInner = $('dogInner')

  const SCENE_BG = {
    living: () => A.sceneSVG('living'),
    kitchen: () => A.sceneSVG('kitchen'),
    park: () => A.sceneSVG('park'),
    entry: () => FA.entryWallSVG(),
  }

  function setScene(kind) {
    world.dataset.scene = kind
    $('bg').innerHTML = SCENE_BG[kind]()
    $('doorRig').hidden = kind !== 'entry'
    setProp(null)
    setOther(null)
  }

  let dogKey = ''
  function drawDog() {
    const key = S ? S.dog.breed + S.dog.age : ''
    if (key === dogKey) return
    dogKey = key
    dogInner.innerHTML = A.dogSVG(S ? { breed: S.dog.breed, age: S.dog.age } : {})
  }
  function setDog(o = {}) {
    if (o.mood) dogInner.dataset.mood = o.mood
    if (o.x != null) dogEl.style.setProperty('--x', o.x + '%')
    if (o.hidden != null) dogEl.classList.toggle('gone', o.hidden)
  }
  // 잠깐 붙였다 떼는 동작 클래스 (lunge-in: 문 쪽으로 돌진, lunge-cam: 나에게 달려듦, hop, nuzzle)
  function dogAct(cls, ms = 900) {
    dogEl.classList.remove(cls)
    void dogEl.offsetWidth
    dogEl.classList.add(cls)
    setTimeout(() => dogEl.classList.remove(cls), T(ms))
  }
  function shake() {
    world.classList.remove('shake')
    void world.offsetWidth
    world.classList.add('shake')
  }

  function setProp(kind) {
    const el = $('prop')
    el.innerHTML = kind ? A.PROPS[kind] : ''
    el.dataset.kind = kind || ''
  }
  function setOther(pos) {
    const el = $('other')
    if (pos && !el.dataset.drawn) {
      el.querySelector('.dog').innerHTML = A.dogSVG({ breed: S && S.dog.breed === 'schnauzer' ? 'maltese' : 'schnauzer', scarf: '#ef8a7c', scarfDark: '#c9655a' })
      el.dataset.drawn = '1'
    }
    el.dataset.pos = pos || ''
  }
  function setCoach(show, mood) {
    const el = $('coach')
    el.classList.toggle('show', !!show)
    if (mood) el.dataset.mood = mood
  }

  /* ---------- 현관문 ---------- */
  function setDoor(open) {
    $('doorRig').classList.toggle('open', open)
    $('visitor').classList.toggle('there', open)
    if (!open) $('visitor').classList.remove('blocking', 'enter')
  }
  function waitKnob() {
    const rig = $('doorRig')
    rig.classList.add('await-knob')
    setHands('knob')
    return gate((done) => {
      const go = () => {
        $('knob').onclick = null
        keyAction = null
        rig.classList.remove('await-knob')
        done()
      }
      $('knob').onclick = go
      keyAction = go
    })
  }

  /* ---------- 보호자의 손 ---------- */
  const HANDS = {
    none: [null, null],
    clipboard: ['open', 'open'],
    leash: [null, 'leash'],
    treat: [null, 'treat'],
    pet: [null, 'open'],
    block: ['open', 'open'],
    knob: [null, 'open'],
  }
  const handKind = { l: '', r: '' }
  let leashMode = 'slack'
  function setHands(mode, leash) {
    const [l, r] = HANDS[mode] || HANDS.none
    if (l !== handKind.l) { $('handL').innerHTML = l ? FA.handSVG(l) : ''; handKind.l = l }
    if (r !== handKind.r) { $('handR').innerHTML = r ? FA.handSVG(r) : ''; handKind.r = r }
    $('hands').dataset.mode = mode
    if (leash) leashMode = leash
    $('leash').classList.toggle('on', mode === 'leash')
  }
  // 리드줄: 오른손 주먹 ↔ 강아지 목줄을 매 프레임 잇는다
  setInterval(() => {
    if ($('hands').dataset.mode !== 'leash') return
    const wr = world.getBoundingClientRect()
    const hr = $('handR').getBoundingClientRect()
    const dr = dogInner.getBoundingClientRect()
    if (!hr.width || !dr.width) return
    const hx = hr.left + hr.width * 0.5 - wr.left
    const hy = hr.top + hr.height * 0.3 - wr.top
    const cx = dr.left + dr.width * 0.5 - wr.left
    const cy = dr.top + dr.height * 0.56 - wr.top
    const sag = leashMode === 'tight' ? 8 : Math.min(160, Math.abs(hy - cy) * 0.5 + 60)
    const mx = (hx + cx) / 2
    const my = Math.max(hy, cy) + sag
    $('leash').querySelector('path').setAttribute('d', `M${hx},${hy} Q${mx},${my} ${cx},${cy}`)
    $('leash').classList.toggle('tight', leashMode === 'tight')
  }, 40)

  /* ---------- 효과 ---------- */
  function pop(text, x = 50, y = 40, host = $('fx'), cls = '') {
    const el = document.createElement('div')
    el.className = 'fx-pop ' + cls
    el.textContent = text
    el.style.left = x + '%'
    el.style.top = y + '%'
    host.append(el)
    setTimeout(() => el.remove(), 1600)
  }
  function hearts(n = 5) {
    const r = dogEl.getBoundingClientRect()
    const cr = $('cam').getBoundingClientRect()
    const x = ((r.left + r.width / 2 - cr.left) / cr.width) * 100
    const y = ((r.top + r.height * 0.2 - cr.top) / cr.height) * 100
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const el = document.createElement('div')
        el.className = 'fx-heart'
        el.textContent = ['💗', '💛', '🧡'][i % 3]
        el.style.left = x + (i - n / 2) * 2.2 + '%'
        el.style.top = y + '%'
        $('fx').append(el)
        setTimeout(() => el.remove(), 1500)
      }, i * 110)
    }
  }

  // 마우스를 따라 시선이 살짝 움직이는 1인칭 공간감
  world.addEventListener('pointermove', (e) => {
    const r = world.getBoundingClientRect()
    world.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3))
    world.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
  })

  /* =========================================================
     HUD: 단계 표시와 게이지
     ========================================================= */
  const GAUGES = [
    { k: 'bond', icon: '❤️', label: '호감도' },
    { k: 'progress', icon: '⭐', label: '교정도' },
    { k: 'stress', icon: '💧', label: '스트레스' },
  ]
  function renderSteps(phase) {
    const idx = D.PHASES.findIndex((p) => p.id === phase)
    const all = ['ending', 'done'].includes(phase)
    $('steps').innerHTML = D.PHASES.map((p, i) => {
      const cls = all || i < idx ? 'done' : i === idx ? 'now' : ''
      return `<li class="${cls}"><span class="st-ico">${p.icon}</span><span class="st-lbl">${p.n}. ${p.label}</span></li>`
    }).join('')
  }
  function renderGauges(delta) {
    const box = $('gauges')
    if (!S) { box.hidden = true; return }
    box.hidden = false
    if (!box.children.length) {
      box.innerHTML = GAUGES.map((g) => `<div class="gauge g-${g.k}" data-k="${g.k}"><span class="g-ico">${g.icon}</span><span class="g-lbl">${g.label}</span><span class="g-track"><i></i></span><b class="g-val"></b></div>`).join('')
    }
    GAUGES.forEach((g) => {
      const el = box.querySelector(`[data-k="${g.k}"]`)
      const v = Math.round(S.g[g.k])
      el.querySelector('i').style.width = v + '%'
      el.querySelector('.g-val').textContent = v
      const d = delta && delta[g.k]
      if (d && Math.abs(d) >= 0.5) {
        const good = g.k === 'stress' ? d < 0 : d > 0
        const b = document.createElement('span')
        b.className = 'g-delta ' + (good ? 'up' : 'down')
        b.textContent = (d > 0 ? '+' : '') + Math.round(d)
        el.append(b)
        el.classList.remove('flash')
        void el.offsetWidth
        el.classList.add('flash')
        setTimeout(() => b.remove(), 1500)
      }
    })
  }

  /* =========================================================
     대사창 · 선택지 · 타이밍
     ========================================================= */
  let advance = null // 대사 넘기기
  let keyAction = null // Space/Enter로 대신 누를 수 있는 동작 (문 열기 등)
  let typing = null

  const WHO = {
    trainer: () => D.TRAINER.name,
    me: () => '나 (보호자)',
    dog: () => (S ? S.dog.name : '강아지'),
    sys: () => '',
  }

  function showLine(l, { hold = false } = {}) {
    const dlg = $('dialog')
    dlg.hidden = false
    dlg.dataset.who = l.who
    dlg.classList.toggle('asking', hold)
    dlg.classList.remove('waiting')
    $('dlgName').textContent = WHO[l.who] ? WHO[l.who]() : ''
    const portrait = $('portrait')
    if (l.who === 'trainer') portrait.dataset.mood = l.mood || 'normal'
    if (l.dog) setDog({ mood: l.dog })
    if (l.sound && sfx[l.sound]) sfx[l.sound]()
    const text = F(l.text)
    const box = $('dlgText')
    clearInterval(typing)
    let i = 0
    const finish = () => {
      clearInterval(typing)
      typing = null
      box.textContent = text
      for (const el of [portrait, $('coach'), $('visitor')]) el.classList.remove('talking')
      if (!hold) dlg.classList.add('waiting')
    }
    if (FAST) finish()
    else {
      box.textContent = ''
      if (l.who === 'trainer') {
        portrait.classList.add('talking')
        for (const id of ['coach', 'visitor']) {
          const el = $(id)
          el.classList.add('talking')
          if (l.mood) el.dataset.mood = l.mood
        }
      }
      typing = setInterval(() => {
        i += 1
        box.textContent = text.slice(0, i)
        if (i % 3 === 0 && l.who !== 'sys') sfx.tick()
        if (i >= text.length) finish()
      }, 26)
    }
    if (hold) return Promise.resolve()
    return gate((done) => {
      advance = () => {
        if (typing) return finish()
        advance = null
        dlg.classList.remove('waiting')
        sfx.click()
        done()
      }
    })
  }
  async function say(lines) {
    for (const l of lines) await showLine(l)
  }
  function hideDialog() {
    $('dialog').hidden = true
    advance = null
  }
  $('dlgBox').addEventListener('click', () => advance && advance())

  let chooseHint = -1 // 테스트 드라이버용: 정답 위치
  function choose(options) {
    const box = $('choices')
    chooseHint = options.findIndex((o) => o.ok)
    box.innerHTML = options.map((o, i) => `<button class="choice" type="button" data-i="${i}"><span class="ch-key">${i + 1}</span><span>${esc(F(o.text))}</span></button>`).join('')
    box.classList.add('show')
    return gate((done) => {
      box.onclick = (e) => {
        const b = e.target.closest('button[data-i]')
        if (!b) return
        box.onclick = null
        box.classList.remove('show')
        box.innerHTML = ''
        sfx.click()
        done(options[+b.dataset.i])
      }
    })
  }

  // 타이밍 바: 표시가 좌우로 왕복하고, 가운데 금색 구간에서 누르면 perfect
  let timingLoop = null
  function timingGame({ action, speed = 1, hint }) {
    const el = $('timing')
    el.hidden = false
    el.innerHTML = `<div class="tm-card"><div class="tm-hint">${esc(hint)}</div>
      <div class="tm-track"><i class="tm-good"></i><i class="tm-perfect"></i><b class="tm-marker" id="tmMarker"></b></div>
      <button class="btn btn-honey tm-go" type="button">${esc(action)} <kbd>Space</kbd></button></div>`
    const marker = el.querySelector('.tm-marker')
    const period = 1500 / speed
    const t0 = performance.now()
    let pos = 0
    const zone = (p) => (Math.abs(p - 0.5) < 0.055 ? 'perfect' : Math.abs(p - 0.5) < 0.15 ? 'good' : 'miss')
    clearInterval(timingLoop)
    timingLoop = setInterval(() => {
      const t = ((performance.now() - t0) / period) % 2
      pos = t < 1 ? t : 2 - t
      marker.style.left = pos * 100 + '%'
      el.dataset.in = zone(pos)
      // 강아지가 표시를 따라 다가왔다 물러난다
      world.style.setProperty('--tp', (1 - Math.abs(pos - 0.5) * 2).toFixed(3))
    }, 16)
    return gate((done) => {
      const hit = () => {
        clearInterval(timingLoop)
        keyAction = null
        const g = zone(pos)
        el.dataset.result = g
        el.querySelector('.tm-go').disabled = true
        ;(g === 'miss' ? sfx.bad : g === 'perfect' ? sfx.good : sfx.ok)()
        pop(g === 'perfect' ? 'PERFECT!' : g === 'good' ? 'GOOD!' : 'MISS…', 50, 34, $('fx'), 'big ' + g)
        setTimeout(() => {
          el.hidden = true
          el.innerHTML = ''
          delete el.dataset.result
          world.style.removeProperty('--tp')
          done(g)
        }, T(650))
      }
      el.querySelector('.tm-go').onclick = hit
      keyAction = hit
    })
  }

  /* ---------- 행동 버튼 줄 (엔딩 교감 등) ---------- */
  function setActions(html) {
    const el = $('actions')
    el.innerHTML = html
    el.classList.toggle('show', !!html)
  }

  /* ---------- 단계 전환 와이프 ---------- */
  async function wipe(phaseId, swap) {
    const p = D.PHASES.find((x) => x.id === phaseId)
    const w = $('wipe')
    $('wipeCard').innerHTML = p
      ? `<div class="wc-step">STEP ${p.n}</div><div class="wc-ico">${p.icon}</div><div class="wc-title">${p.label}</div>`
      : `<div class="wc-ico">🐾</div>`
    w.className = 'wipe in'
    sfx.ok()
    await wait(520)
    hideDialog()
    if (swap) swap()
    if (S) renderSteps(phaseId || S.phase)
    await wait(p ? 1000 : 300)
    w.className = 'wipe out'
    await wait(520)
    w.className = 'wipe'
  }

  function toast(html, ms = 2600) {
    const t = $('toast')
    t.innerHTML = html
    t.classList.add('show')
    clearTimeout(toast.h)
    toast.h = setTimeout(() => t.classList.remove('show'), ms)
  }

  function showPanel(cls, html) {
    const p = $('panel')
    p.className = 'panel ' + cls
    p.innerHTML = html
    p.hidden = false
    return p
  }
  function hidePanel() {
    $('panel').hidden = true
    $('panel').className = 'panel'
    $('panel').innerHTML = ''
  }

  function modal(html) {
    const m = $('modal')
    m.innerHTML = `<div class="modal-card">${html}</div>`
    m.hidden = false
    return m
  }
  function closeModal() {
    $('modal').hidden = true
    $('modal').innerHTML = ''
  }

  /* =========================================================
     [Phase 1] 사전 설문조사
     ========================================================= */
  async function phaseSurvey() {
    S = null
    dogKey = ''
    renderGauges()
    renderSteps('survey')
    setMode('world')
    setScene('living')
    const draft = { name: '보리', breed: 'golden', age: 'adult', problems: [], main: null, answers: {} }
    dogInner.innerHTML = A.dogSVG({ breed: draft.breed })
    setDog({ mood: 'happy', x: 50, hidden: false })
    setCoach(false)
    setHands('none')
    await wipe('survey')
    await say(D.LINES.surveyIntro)
    hideDialog()
    setHands('clipboard')
    const picked = await surveyForm(draft)
    hidePanel()
    setHands('none')

    S = R.newState({ name: picked.name, breed: picked.breed, age: picked.age, problem: picked.main, extra: picked.problems.filter((p) => p !== picked.main) }, picked.answers)
    S.phase = 'survey'
    dogKey = ''
    drawDog()
    renderGauges()
    sfx.fanfare()
    showPanel('stamp-card', `<div class="stamp">접수 완료</div><p>${esc(F('{name}의 사연이 훈련사에게 전달됐어요.'))}</p>`)
    await wait(1600)
    hidePanel()
    S.phase = 'cctv'
    save()
  }

  function surveyForm(draft) {
    let page = 0
    const PAGES = 4
    const BREEDS = Object.entries(A.BREEDS)
    const P = D.PROBLEMS
    const preview = (mood) => {
      dogInner.dataset.mood = mood
      clearTimeout(preview.h)
      preview.h = setTimeout(() => (dogInner.dataset.mood = 'happy'), T(1400))
    }
    const MOOD_OF = { visitor: 'bark', leash: 'excited', alone: 'anxious', guard: 'guard' }

    const render = () => {
      const head = `<div class="clip-top">${FA.clipSVG}</div><div class="sv-head"><span class="sv-tag">사연 신청서</span><span class="sv-page">${page + 1} / ${PAGES}</span></div>`
      let body = ''
      if (page === 0) {
        body = `<h2>우리 강아지를 소개해 주세요</h2>
          <label class="sv-field"><span>이름</span><input id="svName" maxlength="8" value="${esc(draft.name)}" autocomplete="off"></label>
          <div class="sv-label">견종</div>
          <div class="chips breed-chips">${BREEDS.map(([id, b]) => `<button type="button" class="chip ${draft.breed === id ? 'on' : ''}" data-breed="${id}"><span class="chip-dot" style="background:${b.fur}"></span>${b.label}</button>`).join('')}</div>
          <div class="sv-label">나이</div>
          <div class="chips">${D.AGES.map((a) => `<button type="button" class="chip ${draft.age === a.id ? 'on' : ''}" data-age="${a.id}">${a.label}</button>`).join('')}</div>`
      } else if (page === 1) {
        body = `<h2>어떤 점이 고민인가요?</h2><p class="sv-sub">여러 개 고를 수 있어요.</p>
          <div class="prob-list">${Object.entries(P).map(([id, p]) => `<button type="button" class="prob ${draft.problems.includes(id) ? 'on' : ''}" data-problem="${id}"><span class="prob-ico">${p.icon}</span><span class="prob-txt"><b>${p.label}</b><small>${p.desc}</small></span><span class="prob-check">${draft.problems.includes(id) ? '✔' : ''}</span></button>`).join('')}</div>
          ${draft.problems.length > 1 ? `<div class="sv-label">그중 가장 큰 고민은?</div><div class="chips">${draft.problems.map((id) => `<button type="button" class="chip ${draft.main === id ? 'on' : ''}" data-main="${id}">${P[id].icon} ${P[id].short}</button>`).join('')}</div>` : ''}`
      } else if (page === 2) {
        body = `<h2>조금 더 자세히 알려 주세요</h2>${D.QUESTIONS.map((q) => `<div class="sv-q"><div class="sv-label">${esc(q.q)}</div><div class="chips">${q.options.map((o) => `<button type="button" class="chip ${draft.answers[q.id] === o.id ? 'on' : ''}" data-q="${q.id}" data-o="${o.id}">${esc(o.label)}</button>`).join('')}</div></div>`).join('')}`
      } else {
        const ans = D.QUESTIONS.map((q) => `<li><span>${esc(q.q)}</span><b>${esc(q.options.find((o) => o.id === draft.answers[q.id]).label)}</b></li>`).join('')
        body = `<h2>이대로 보낼까요?</h2>
          <ul class="sv-sum"><li><span>이름</span><b>${esc(draft.name)}</b></li><li><span>견종 · 나이</span><b>${A.BREEDS[draft.breed].label} · ${D.AGES.find((a) => a.id === draft.age).label}</b></li>
          <li><span>가장 큰 고민</span><b>${P[draft.main].icon} ${P[draft.main].label}</b></li>
          ${draft.problems.length > 1 ? `<li><span>함께 있는 고민</span><b>${draft.problems.filter((p) => p !== draft.main).map((p) => P[p].short).join(', ')}</b></li>` : ''}${ans}</ul>`
      }
      const ready = page === 0 ? draft.name.trim().length > 0
        : page === 1 ? !!draft.main
          : page === 2 ? D.QUESTIONS.every((q) => draft.answers[q.id]) : true
      const nav = `<div class="sv-nav">${page ? '<button type="button" class="btn" data-nav="prev">◀ 이전</button>' : '<span></span>'}
        ${page < PAGES - 1 ? `<button type="button" class="btn btn-honey" data-nav="next" ${ready ? '' : 'disabled'}>다음 ▶</button>` : '<button type="button" class="btn btn-rose" data-nav="submit">📮 사연 보내기</button>'}</div>`
      showPanel('survey', head + `<div class="sv-body">${body}</div>` + nav)
      const name = $('svName')
      if (name) name.oninput = () => {
        draft.name = name.value.replace(/[<>{}]/g, '').trim()
        $('panel').querySelector('[data-nav=next]').disabled = !draft.name
      }
    }

    return gate((done) => {
      render()
      $('panel').onclick = (e) => {
        const b = e.target.closest('button')
        if (!b || b.disabled) return
        sfx.click()
        if (b.dataset.breed) {
          draft.breed = b.dataset.breed
          dogInner.innerHTML = A.dogSVG({ breed: draft.breed, age: draft.age })
          preview('excited')
        } else if (b.dataset.age) draft.age = b.dataset.age
        else if (b.dataset.problem) {
          const id = b.dataset.problem
          draft.problems = draft.problems.includes(id) ? draft.problems.filter((p) => p !== id) : [...draft.problems, id]
          if (!draft.problems.includes(draft.main)) draft.main = null
          if (draft.problems.length === 1) draft.main = draft.problems[0]
          if (draft.problems.includes(id)) preview(MOOD_OF[id])
        } else if (b.dataset.main) draft.main = b.dataset.main
        else if (b.dataset.q) draft.answers[b.dataset.q] = b.dataset.o
        else if (b.dataset.nav === 'prev') page -= 1
        else if (b.dataset.nav === 'next') page += 1
        else if (b.dataset.nav === 'submit') {
          $('panel').onclick = null
          return done(draft)
        }
        render()
      }
    })
  }

  /* =========================================================
     [Phase 2] 관찰 카메라
     ========================================================= */
  const CAMS = [
    { id: 'living', name: 'CAM 1 · 거실' },
    { id: 'entry', name: 'CAM 2 · 현관' },
    { id: 'kitchen', name: 'CAM 3 · 부엌' },
    { id: 'park', name: 'CAM 4 · 산책로' },
  ]
  const TONE_MOOD = { good: 'warm', ok: 'normal', warn: 'concern', bad: 'serious' }
  const TONE_LABEL = { good: '좋아요', ok: '관찰 중', warn: '주의', bad: '문제 행동' }
  const cc = { cam: null, beat: null, idx: -1, clock: null, sec: 0 }

  function setMode(mode) {
    $('app').dataset.mode = mode
    $('cctv').hidden = mode !== 'cctv'
  }

  function ccSwitch(cam) {
    if (cc.cam === cam) return
    cc.cam = cam
    const v = $('ccView')
    v.dataset.scene = cam
    $('ccScene').innerHTML = A.sceneSVG(cam)
    $('ccCam').textContent = CAMS.find((c) => c.id === cam).name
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

  // 지금 보고 있는 카메라에 현재 장면이 있으면 인물을 그리고, 없으면 "움직임 없음"
  function ccPaint() {
    const b = cc.beat
    const live = b && b.cam === cc.cam
    $('ccIdle').hidden = live
    $('ccDog').classList.toggle('show', !!live)
    $('ccCap').hidden = !live
    $('ccTone').hidden = !live
    if (!live) {
      $('ccGuard').classList.remove('show')
      $('ccOther').dataset.pos = ''
      $('ccProp').innerHTML = ''
      $('ccView').classList.remove('ring')
      return
    }
    const d = $('ccDog')
    d.querySelector('.dog').dataset.mood = b.dog.mood
    d.style.left = b.dog.x + '%'
    const g = $('ccGuard')
    g.classList.toggle('show', !!b.guardian)
    if (b.guardian) {
      g.dataset.mood = b.guardian.mood
      g.style.left = b.guardian.x + '%'
    }
    $('ccOther').dataset.pos = b.other || ''
    $('ccProp').innerHTML = b.prop ? A.PROPS[b.prop] : ''
    $('ccView').classList.toggle('ring', !!b.door)
    $('ccCap').textContent = (b.extraOf ? '[다른 날] ' : '') + F(b.cap)
    const tone = $('ccTone')
    tone.className = 'cc-tone t-' + b.tone
    tone.textContent = TONE_LABEL[b.tone]
  }

  function ccClock(t) {
    clearInterval(cc.clock)
    cc.sec = 0
    const draw = () => {
      $('ccTime').textContent = `${t}:${String(cc.sec).padStart(2, '0')}`
      cc.sec = (cc.sec + 1) % 60
    }
    draw()
    cc.clock = setInterval(draw, 1000)
  }

  function ccCount() {
    const total = cc.beats.filter((b) => b.signal).length
    $('ccCount').textContent = `📌 ${S.caught.length} / ${total}`
  }

  function ccCatch() {
    if ($('cctv').hidden || !cc.beat) return
    const live = cc.beat.cam === cc.cam
    const res = live ? R.catchSignal(S, cc.idx, cc.beat) : { ok: false }
    if (res.ok) {
      sfx.good()
      pop('📌 포착!', 50, 30, $('ccFx'), 'found')
      toast(`<b>📌 신호 포착</b> ${esc(cc.beat.signal)}`)
      renderGauges(res.delta)
      ccCount()
      save()
    } else if (res.dup) {
      toast('이미 포착한 장면이에요.')
    } else {
      sfx.bad()
      pop('음… 지금은 아닌 것 같아요', 50, 30, $('ccFx'), 'nope')
    }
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
    await wipe('cctv', () => {
      setMode('cctv')
      setHands('none')
      renderGauges()
      $('ccCams').innerHTML = CAMS.map((c, i) => `<button type="button" data-cam="${c.id}"><span class="cam-n">${i + 1}</span>${c.name.split(' · ')[1]}<i class="cam-alert">● 움직임</i></button>`).join('')
      $('ccOther').querySelector('.dog').innerHTML = A.dogSVG({ breed: S.dog.breed === 'schnauzer' ? 'maltese' : 'schnauzer', scarf: '#ef8a7c', scarfDark: '#c9655a' })
      $('ccDog').querySelector('.dog').innerHTML = A.dogSVG({ breed: S.dog.breed, age: S.dog.age })
      $('ccGuard').innerHTML = A.guardianSVG('bun')
      const now = new Date()
      $('ccDate').textContent = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
      ccSwitch(cc.beats[0].cam)
      ccCount()
      ccClock('08:00')
    })
    await say(D.LINES.cctvIntro)

    for (let i = 0; i < cc.beats.length; i++) {
      const b = cc.beats[i]
      cc.idx = i
      if (cc.cam !== b.cam) {
        // 다른 카메라에서 움직임이 잡히면 버튼이 깜빡이고, 직접 눌러 앵글을 바꾼다 (가만히 있으면 자동 전환)
        cc.beat = null
        ccPaint()
        const btn = $('ccCams').querySelector(`[data-cam="${b.cam}"]`)
        btn.classList.add('alert')
        showLine({ who: 'trainer', mood: 'thinking', text: `${CAMS.find((c) => c.id === b.cam).name} 쪽에서 움직임이 있어요. 앵글을 바꿔 볼까요?` }, { hold: true })
        await Promise.race([
          gate((done) => { cc.onCam = (cam) => cam === b.cam && done() }),
          wait(4500),
        ])
        cc.onCam = null
        ccSwitch(b.cam)
      }
      cc.beat = b
      ccClock(b.t)
      ccPaint()
      if (b.sound && sfx[b.sound]) sfx[b.sound]()
      if (b.pop) pop(b.pop, b.dog.x, 26, $('ccFx'))
      hideDialog()
      await wait(1400)
      await say([{ who: 'trainer', mood: TONE_MOOD[b.tone], text: b.say }])
      if (b.signal && !S.caught.includes(i)) toast(`놓친 신호: <b>${esc(b.signal)}</b>`, 2000)
    }

    clearInterval(cc.clock)
    cc.beat = null
    ccPaint()
    await say(D.LINES.cctvOutro)
    const P = D.PROBLEMS[S.dog.problem]
    const causes = [...P.causes]
    const rc = (D.RESPONSE[S.answers.response] || {}).cause
    if (rc) causes.push(rc)
    showPanel('board', `<div class="board-head">🔎 원인 분석 보드</div>
      <div class="board-sub">${esc(F('{name}'))} · ${esc(P.label)}${S.dog.extra.length ? ` 외 ${S.dog.extra.length}개` : ''}</div>
      <ol class="causes">${causes.map((c) => `<li>${esc(F(c))}</li>`).join('')}</ol>
      <div class="board-foot">📌 포착한 신호 ${S.caught.length}개 · 심각도 <b>${R.severityLabel(S.sev)}</b></div>`)
    await say([{ who: 'trainer', mood: 'thinking', text: '보호자님이 직접 포착하신 장면들이 이 원인들을 말해 주고 있어요.' }])
    await say(D.LINES.cctvVisit)
    hidePanel()
    S.phase = 'visit'
    S.snap = { ...S.g }
    save()
  }

  /* =========================================================
     [Phase 3] 훈련사 가정 방문 · 1인칭 현장 솔루션
     ========================================================= */
  async function phaseVisit() {
    S.g = { ...S.snap }
    S.lessons = []
    const P = D.PROBLEMS[S.dog.problem]
    await wipe('visit', () => {
      setMode('world')
      drawDog()
      setScene('entry')
      setDoor(false)
      setCoach(false)
      setHands('none')
      setDog({ mood: 'lie', x: 50, hidden: false })
      renderGauges()
    })
    await say(D.LINES.visitIntro.slice(0, 1))
    sfx.bell()
    $('doorRig').classList.add('ring')
    setDog({ mood: 'alert' })
    if (P.door.dog === 'bark') setTimeout(() => sfx.bark(), T(500))
    await say([{ who: 'sys', text: '딩동—! 초인종이 울리자 {name:이/가} 벌떡 일어나 현관을 쳐다봐요.' }])
    $('doorRig').classList.remove('ring')
    showLine({ who: 'sys', text: '현관문 손잡이를 눌러 문을 열어 주세요.' }, { hold: true })
    await waitKnob()
    hideDialog()
    setHands('none')
    sfx.door()
    setDoor(true)
    await wait(700)
    await say([{ who: 'trainer', mood: 'warm', text: '안녕하세요, 보호자님! 한결입니—' }])

    // 문이 열리자마자 문제 행동이 터진다
    if (P.door.prop) setProp(P.door.prop)
    setDog({ mood: P.door.dog })
    if (sfx[P.door.sound]) sfx[P.door.sound]()
    if (P.door.lunge) { dogAct('lunge-in', 1400); shake() }
    pop(P.door.pop, 50, 46)
    await say([{ who: 'sys', text: P.door.cap }])

    // 훈련사의 제지 시범
    $('visitor').classList.add('blocking')
    $('visitor').dataset.mood = 'serious'
    for (const l of P.door.block) {
      if (l.who === 'trainer') $('visitor').dataset.mood = l.mood
      await showLine(l)
    }
    $('visitor').classList.remove('blocking')
    toast(`<b>🛡 시범으로 배운 기술</b> ${esc(P.door.technique)}`)

    // 훈련사가 들어오고, 보호자가 직접 따라 해 본다
    $('visitor').classList.add('enter')
    await wait(600)
    setDoor(false)
    setProp(null)
    setCoach(true, 'normal')
    for (let i = 0; i < P.lessons.length; i++) await runLesson(i, P.lessons[i])

    await wipe(null, () => {
      setHands('none')
      setScene('living')
      setCoach(true, 'warm')
      setDog({ mood: 'calm', x: 54 })
    })
    await say(D.LINES.homeworkGive)
    S.days = R.homeworkDays(S.sev)
    await say([{ who: 'trainer', mood: 'serious', text: `{name}의 상태를 보면 ${S.days}일이 필요해요. 그동안 매일 할 숙제를 드릴게요.` }])
    await homeworkCard()
    await say(D.LINES.homeworkStart)
    hidePanel()
    setCoach(false)
    S.phase = 'homework'
    R.startHomework(S, S.days)
    S.snap = { ...S.g }
    save()
  }

  async function runLesson(i, L) {
    const sceneNow = world.dataset.scene
    if (sceneNow !== L.scene) {
      await wipe(null, () => {
        setScene(L.scene)
        setCoach(true)
      })
    }
    setDog({ mood: L.dog, x: L.scene === 'park' ? 50 : 52 })
    setProp(L.prop || null)
    setOther(L.other || null)
    setHands(L.hands || 'none', L.scene === 'park' ? 'tight' : 'slack')
    const coach = $('coach')
    coach.dataset.mood = 'normal'

    if (L.type === 'choice') {
      let tries = 0
      for (;;) {
        tries += 1
        showLine({ who: 'trainer', mood: 'normal', text: L.ask }, { hold: true })
        const o = await choose(L.options)
        if (o.ok) {
          sfx.good()
          coach.dataset.mood = 'warm'
          setDog({ mood: L.dog === 'guard' ? 'calm' : 'curious' })
          leashMode = 'slack'
          await say([{ who: 'trainer', mood: 'warm', text: o.fb }])
          break
        }
        sfx.bad()
        coach.dataset.mood = 'concern'
        dogAct('hop', 700)
        await say([{ who: 'trainer', mood: 'concern', text: o.fb + ' 다시 골라 볼까요?' }])
      }
      renderGauges(R.applyLesson(S, i, { tries }))
    } else {
      let grade = 'miss'
      for (let t = 0; t < 3 && grade === 'miss'; t++) {
        showLine({ who: 'trainer', mood: 'serious', text: t ? '괜찮아요, 한 번 더! 표시가 가운데 금색 칸에 올 때예요.' : L.ask }, { hold: true })
        world.classList.add('timing-on')
        grade = await timingGame({ action: L.action, speed: L.speed, hint: F(L.ask.replace(/^연습 \d · /, '')) })
        world.classList.remove('timing-on')
        if (grade === 'miss') {
          dogAct('lunge-cam', 900)
          shake()
        }
      }
      if (grade !== 'miss') {
        setDog({ mood: 'calm' })
        leashMode = 'slack'
        if (L.hands === 'block') dogAct('back', 900)
        if (L.hands === 'treat') hearts(3)
        coach.dataset.mood = 'warm'
        await say([{ who: 'trainer', mood: 'warm', text: (grade === 'perfect' ? '완벽한 타이밍이에요! ' : '좋아요! ') + L.success }])
      } else {
        await say([{ who: 'trainer', mood: 'normal', text: '타이밍은 하루아침에 잡히지 않아요. 숙제하면서 몸에 익히면 돼요.' }])
      }
      renderGauges(R.applyLesson(S, i, { grade }))
    }
    save()
  }

  function homeworkCard() {
    const P = D.PROBLEMS[S.dog.problem]
    showPanel('hw-card', `<div class="hw-card-head"><span>📋 ${esc(F('{name}'))}의 훈련 숙제</span></div>
      <div class="hw-days"><b>${S.days}</b><span>일</span></div>
      <div class="hw-sev">심각도 · ${R.severityLabel(S.sev)}</div>
      <ol class="hw-tasks">${P.homework.tasks.map((t) => `<li>${esc(F(t))}</li>`).join('')}</ol>
      <button type="button" class="btn btn-honey" data-hw="accept">✍️ 숙제 받기</button>`)
    return gate((done) => {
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
     [Phase 4] 맞춤형 훈련 숙제 (일차 진행 · 건너뛰기)
     ========================================================= */
  function dogMoodByProgress() {
    const p = S.g.progress
    return S.g.stress > 60 ? 'alert' : p < 40 ? 'curious' : p < 70 ? 'happy' : 'calm'
  }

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
    showPanel('notebook', `<div class="nb-head"><span class="nb-title">📅 훈련 숙제${S.round > 1 ? ' · 추가' : ''}</span><span class="nb-day">Day <b>${hw.day}</b> / ${hw.days}</span></div>
      ${calendarHTML()}
      <div class="nb-sub">오늘의 숙제</div>
      <div class="tasks">${P.homework.tasks.map((t, i) => `<button type="button" class="task ${checked[i] ? 'on' : ''}" data-task="${i}"><span class="box">${checked[i] ? '✔' : ''}</span>${esc(F(t))}</button>`).join('')}</div>
      <div class="nb-nav">
        <button type="button" class="btn btn-ghost" data-hw="skip">⏩ 숙제 기간 건너뛰기</button>
        <button type="button" class="btn btn-honey" data-hw="finish">🌙 하루 마치기</button>
      </div>`)
  }

  function homeworkAction() {
    const checked = [false, false, false]
    homeworkPanel(checked)
    return gate((done) => {
      $('panel').onclick = (e) => {
        const t = e.target.closest('[data-task]')
        if (t) {
          const i = +t.dataset.task
          checked[i] = !checked[i]
          sfx[checked[i] ? 'ok' : 'click']()
          if (checked[i]) {
            setHands(i === 2 && S.dog.problem === 'leash' ? 'leash' : 'treat')
            setDog({ mood: 'happy' })
            hearts(2)
            setTimeout(() => setHands('none'), T(900))
          }
          t.classList.toggle('on', checked[i])
          t.querySelector('.box').textContent = checked[i] ? '✔' : ''
          return
        }
        const b = e.target.closest('[data-hw]')
        if (!b) return
        $('panel').onclick = null
        sfx.click()
        if (b.dataset.hw === 'finish') done({ type: 'finish', done: checked.filter(Boolean).length })
        else done({ type: 'skip' })
      }
    })
  }

  async function night(day) {
    const n = $('night')
    n.innerHTML = `<div class="night-card">🌙 Day ${day} 끝!</div>`
    n.classList.add('on')
    await wait(900)
    n.innerHTML = `<div class="night-card">☀️ Day ${day + 1}</div>`
    await wait(600)
    n.classList.remove('on')
  }

  async function runEvent() {
    const ev = D.PROBLEMS[S.dog.problem].homework.event
    hidePanel()
    setDog({ mood: S.dog.problem === 'guard' ? 'guard' : S.dog.problem === 'alone' ? 'anxious' : 'bark' })
    shake()
    toast('<b>⚠️ 고비가 찾아왔어요!</b>')
    showLine({ who: 'sys', text: `⚠️ Day ${S.hw.day} · ${ev.text}` }, { hold: true })
    const o = await choose(ev.options)
    const res = R.resolveEvent(S, o.id)
    ;(res.ok ? sfx.good : sfx.bad)()
    renderGauges(res.delta)
    setDog({ mood: res.ok ? 'calm' : 'anxious' })
    await say([{ who: 'trainer', mood: res.ok ? 'warm' : 'concern', text: '💬 ' + res.fb }])
    hideDialog()
    save()
  }

  async function skipFlow() {
    const left = S.hw.days - S.hw.day + 1
    const m = modal(`<h3>⏩ 숙제 기간 건너뛰기</h3>
      <p>남은 <b>${left}일</b>을 빠르게 진행할게요.<br>그동안 숙제는 어떻게 했나요?</p>
      <div class="rate-list">
        <button type="button" class="rate" data-rate="1"><b>💯 매일 성실히</b><small>이행률 100%</small></button>
        <button type="button" class="rate" data-rate="0.7"><b>🙂 대체로 꾸준히</b><small>이행률 70% · 기본</small></button>
        <button type="button" class="rate" data-rate="0.4"><b>😅 생각날 때만</b><small>이행률 40%</small></button>
      </div>
      <button type="button" class="btn btn-ghost" data-rate="cancel">취소하고 하루씩 할래요</button>`)
    const pick = await gate((done) => {
      m.onclick = (e) => {
        const b = e.target.closest('[data-rate]')
        if (!b) return
        m.onclick = null
        sfx.click()
        done(b.dataset.rate)
      }
    })
    closeModal()
    if (pick === 'cancel') return false

    const rate = +pick
    const from = S.hw.day
    const before = { ...S.g }
    const days = R.skipRemaining(S, rate)
    save()
    // 달력 도장을 빠르게 찍으며 요약 진행
    const shown = { ...S.hw, day: from, log: S.hw.log.slice(0, from - 1) }
    const real = S.hw
    S.hw = shown
    homeworkPanel([false, false, false])
    $('panel').classList.add('ff')
    for (const d of days) {
      shown.log.push(d)
      shown.day = d.day + 1
      const cell = $('panel').querySelector(`.cal-d[data-day="${d.day}"]`)
      if (cell) {
        cell.className = `cal-d done d${d.done} stamp-in`
        cell.innerHTML = `<i>${d.day}</i><b>${['😢', '🐾', '🐾', '⭐'][d.done]}</b>`
      }
      const day = $('panel').querySelector('.nb-day b')
      if (day) day.textContent = Math.min(d.day, real.days)
      sfx.tick()
      await wait(Math.max(40, 900 / days.length))
    }
    S.hw = real
    renderGauges({ bond: S.g.bond - before.bond, progress: S.g.progress - before.progress, stress: S.g.stress - before.stress })
    setDog({ mood: dogMoodByProgress() })
    sfx.fanfare()
    const m2 = modal(`<h3>📒 ${days.length}일 요약</h3>
      <ul class="sum-list">
        <li><span>숙제 이행률</span><b>${R.compliance(S)}%</b></li>
        <li><span>⭐ 교정도</span><b>${Math.round(before.progress)} → ${Math.round(S.g.progress)}</b></li>
        <li><span>❤️ 호감도</span><b>${Math.round(before.bond)} → ${Math.round(S.g.bond)}</b></li>
        <li><span>💧 스트레스</span><b>${Math.round(before.stress)} → ${Math.round(S.g.stress)}</b></li>
        ${S.hw.event ? `<li><span>중간 고비</span><b>${S.hw.event.ok ? '잘 넘겼어요 ✔' : '한 번 흔들렸어요'}</b></li>` : ''}
      </ul>
      <p class="diary">📔 ${esc(days[days.length - 1].diary)}</p>
      <button type="button" class="btn btn-honey" data-hw="next">🏅 최종 점검 받으러 가기</button>`)
    await gate((done) => {
      m2.onclick = (e) => {
        if (!e.target.closest('[data-hw=next]')) return
        m2.onclick = null
        sfx.click()
        done()
      }
    })
    closeModal()
    return true
  }

  async function phaseHomework() {
    await wipe('homework', () => {
      setMode('world')
      drawDog()
      setScene('living')
      setCoach(false)
      setHands('none')
      setDog({ mood: dogMoodByProgress(), x: 40, hidden: false })
      setProp('toy')
      renderGauges()
    })
    if (S.hw.day === 1) toast(`<b>💬 ${D.TRAINER.name}</b> ${esc(F(S.round > 1 ? '이번 7일이 마지막 고비예요. 같이 끝까지 가 봐요!' : D.MESSAGES.first))}`, 3600)

    while (!R.homeworkDone(S)) {
      if (R.eventDue(S)) await runEvent()
      const act = await homeworkAction()
      if (act.type === 'skip') {
        if (await skipFlow()) break
        continue
      }
      const day = S.hw.day
      const { entry, delta } = R.finishDay(S, act.done)
      save()
      hidePanel()
      renderGauges(delta)
      await night(day)
      setDog({ mood: act.done ? dogMoodByProgress() : 'pace' })
      await say([{ who: 'sys', text: `📔 Day ${day} · ${entry.diary}` }])
      hideDialog()
      if (S.hw.day === S.hw.eventDay + 1 && S.hw.days > 2) toast(`<b>💬 ${D.TRAINER.name}</b> ${esc(F(D.MESSAGES.mid))}`, 3400)
      if (S.hw.day === S.hw.days) toast(`<b>💬 ${D.TRAINER.name}</b> ${esc(F(D.MESSAGES.last))}`, 3400)
    }
    hidePanel()
    S.phase = 'final'
    save()
  }

  /* =========================================================
     [Phase 5] 최종 점검 · 해피엔딩
     ========================================================= */
  async function phaseFinal() {
    const P = D.PROBLEMS[S.dog.problem]
    const ev = R.evaluate(S)
    await wipe('final', () => {
      setMode('world')
      drawDog()
      setScene('entry')
      setDoor(false)
      setCoach(false)
      setHands('none')
      setDog({ mood: 'lie', x: 50, hidden: false })
      renderGauges()
    })
    await say(D.LINES.finalIntro.slice(0, 1))
    sfx.bell()
    $('doorRig').classList.add('ring')
    setDog({ mood: ev.pass ? 'curious' : 'alert' })
    await say([{ who: 'sys', text: ev.pass ? '딩동—! {name:이/가} 귀를 쫑긋 세우지만, 짖지 않고 보호자님을 쳐다봐요.' : '딩동—! {name:이/가} 현관 쪽으로 몇 걸음 다가가요.' }])
    $('doorRig').classList.remove('ring')
    showLine({ who: 'sys', text: '현관문을 열어 훈련사를 맞이해 주세요.' }, { hold: true })
    await waitKnob()
    hideDialog()
    setHands('none')
    sfx.door()
    setDoor(true)
    await wait(700)
    if (!ev.pass) { setDog({ mood: 'bark' }); sfx.bark(); dogAct('hop', 700) } else setDog({ mood: 'calm' })
    await say([{ who: 'trainer', mood: 'warm', text: S.round > 1 ? '다시 왔어요, 보호자님! 이번엔 어떨까요?' : '오랜만이에요, 보호자님! {name}도 잘 지냈어?' }])

    if (P.final.scene !== 'entry') {
      await say([{ who: 'trainer', mood: 'normal', text: '그동안의 변화를 같이 확인해 볼까요?' }])
      await wipe(null, () => {
        setDoor(false)
        setScene(P.final.scene)
        setCoach(true, 'thinking')
        if (P.final.scene === 'park') { setHands('leash', ev.pass ? 'slack' : 'tight'); setOther(ev.pass ? 'far' : 'near') }
        if (P.final.scene === 'kitchen') setProp('bowl')
        if (P.final.scene === 'living') setProp('chew')
        setDog({ mood: ev.pass ? (P.final.scene === 'living' ? 'lie' : P.final.scene === 'park' ? 'sniff' : 'happy') : 'alert', x: 50 })
      })
    } else {
      setDog({ mood: ev.pass ? 'calm' : 'alert' })
    }
    await say([{ who: 'sys', text: R.finalLine(S, ev.pass) }])
    await say(ev.fb.map((t) => ({ who: 'trainer', mood: 'normal', text: t })))

    setHands('none')
    ;(ev.pass ? sfx.fanfare : sfx.ok)()
    showPanel('grade-card ' + ev.grade, `<div class="gc-head">최종 점검 결과</div>
      <div class="gc-stamp">${ev.label}${ev.pass ? '!' : ''}</div>
      <ul class="sum-list">
        <li><span>숙제 이행률</span><b>${ev.compliance}%</b></li>
        <li><span>⭐ 교정도</span><b>${Math.round(S.before.progress)} → ${Math.round(S.g.progress)}</b></li>
        <li><span>❤️ 호감도</span><b>${Math.round(S.before.bond)} → ${Math.round(S.g.bond)}</b></li>
        <li><span>💧 스트레스</span><b>${Math.round(S.before.stress)} → ${Math.round(S.g.stress)}</b></li>
      </ul>`)
    if (!ev.pass) {
      await say([
        { who: 'trainer', mood: 'concern', text: `합격선(교정도 ${R.PASS})까지 조금 남았어요. 그래도 처음과 비교하면 분명히 달라졌어요.` },
        { who: 'trainer', mood: 'warm', text: `${R.EXTRA_DAYS}일만 더 해 봐요. 이번엔 제가 중간에 연락드릴게요. 끝까지 같이 가요!` },
      ])
      hidePanel()
      R.retryRound(S)
      save()
      return
    }
    await say([{ who: 'trainer', mood: 'warm', text: ev.grade === 'great' ? '정말 대단해요. 제가 드릴 말씀이 없을 정도예요!' : '축하드려요. {name}, 정말 잘했어!' }])
    hidePanel()
    S.result = ev
    S.phase = 'ending'
    save()
  }

  async function phaseEnding() {
    await wipe(null, () => {
      setMode('world')
      renderSteps('ending')
      drawDog()
      setScene('living')
      setHands('none')
      setCoach(true, 'warm')
      setDog({ mood: 'happy', x: 52, hidden: false })
      setProp(null)
      renderGauges()
    })
    await say(D.LINES.ending)
    setCoach(false)
    await say([{ who: 'sys', text: '훈련사가 웃으며 돌아갔어요. 이제 {name:과/와} 단둘이에요.' }])
    hideDialog()
    showLine({ who: 'sys', text: '{name:과/와} 마음껏 교감해 보세요. (강아지를 눌러도 쓰다듬을 수 있어요)' }, { hold: true })

    const did = new Set()
    const draw = () => setActions(`
      <button type="button" class="act ${did.has('pet') ? 'did' : ''}" data-act="pet"><span>🤚</span>쓰다듬기</button>
      <button type="button" class="act ${did.has('treat') ? 'did' : ''}" data-act="treat"><span>🦴</span>간식 주기</button>
      <button type="button" class="act ${did.has('walk') ? 'did' : ''}" data-act="walk"><span>🦮</span>산책 가기</button>
      ${did.size ? '<button type="button" class="act act-end" data-act="credits"><span>🎬</span>엔딩 보기</button>' : ''}`)
    let busy = false
    const doAct = async (a) => {
      if (busy) return
      busy = true
      if (a === 'pet') {
        setHands('pet')
        $('hands').classList.add('petting')
        setDog({ mood: 'calm' })
        hearts(6)
        sfx.good()
        renderGauges(R.addGauges(S, { bond: 2, stress: -2 }))
        await wait(1500)
        $('hands').classList.remove('petting')
        setHands('none')
        setDog({ mood: 'happy' })
      } else if (a === 'treat') {
        setHands('treat')
        setDog({ mood: 'excited' })
        sfx.ok()
        await wait(700)
        setDog({ mood: 'happy' })
        hearts(4)
        renderGauges(R.addGauges(S, { bond: 2 }))
        await wait(800)
        setHands('none')
      } else if (a === 'walk') {
        setActions('')
        await wipe(null, () => {
          setScene('park')
          setHands('leash', 'slack')
          setOther('far')
          setDog({ mood: 'sniff', x: 50 })
        })
        await say([
          { who: 'sys', text: '느슨한 리드줄, 여유로운 발걸음.' },
          { who: 'sys', text: '저 멀리 다른 강아지가 지나가도 {name:은/는} 꼬리를 살랑일 뿐이에요.', dog: 'happy' },
          { who: 'me', text: '(우리 {name}, 정말 행복해 보여.)' },
        ])
        hideDialog()
        renderGauges(R.addGauges(S, { bond: 3, stress: -3 }))
        await wipe(null, () => {
          setScene('living')
          setHands('none')
          setDog({ mood: 'happy', x: 52 })
        })
      } else if (a === 'credits') {
        setActions('')
        hideDialog()
        busy = false
        return showCredits()
      }
      did.add(a)
      save()
      draw()
      busy = false
    }
    dogEl.onclick = () => $('actions').classList.contains('show') && doAct('pet')
    draw()
    $('actions').onclick = (e) => {
      const b = e.target.closest('[data-act]')
      if (b) doAct(b.dataset.act)
    }
    await gate((done) => { endingDone = done })
    dogEl.onclick = null
  }
  let endingDone = null

  function showCredits() {
    S.phase = 'done'
    save()
    const ev = S.result || R.evaluate(S)
    const P = D.PROBLEMS[S.dog.problem]
    const roll = [
      ['우리 강아지 행복하개?', ''],
      ['주인공', F('{name}') + ` (${A.BREEDS[S.dog.breed].label})`],
      ['보호자', '나'],
      ['훈련사', '한결 (가상의 인물)'],
      ['고민', P.label],
      ['숙제 기간', `${S.days}일${S.round > 1 ? ` + 추가 ${(S.round - 1) * R.EXTRA_DAYS}일` : ''}`],
      ['함께해 주셔서', '고마워요 🐾'],
    ]
    const c = $('credits')
    c.innerHTML = `<div class="cr-roll"><div class="cr-inner">${roll.map(([a, b]) => `<div class="cr-row"><span>${esc(a)}</span>${b ? `<b>${esc(b)}</b>` : ''}</div>`).join('')}
        <p class="cr-note">게임 속 수치는 시뮬레이션이에요. 실제로 심한 공격성·분리불안이 있다면 수의사나 전문 훈련사와 꼭 상담해 주세요.</p></div></div>
      <div class="cr-card">
        <div class="cr-dog dog" data-mood="happy">${A.dogSVG({ breed: S.dog.breed, age: S.dog.age })}</div>
        <div class="cr-title">🎓 ${esc(F('{name}'))} 졸업 증서</div>
        <div class="cr-grade">${ev.label}</div>
        <ul class="sum-list">
          <li><span>❤️ 호감도</span><b>${Math.round(S.before.bond)} → ${Math.round(S.g.bond)}</b></li>
          <li><span>⭐ 교정도</span><b>${Math.round(S.before.progress)} → ${Math.round(S.g.progress)}</b></li>
          <li><span>💧 스트레스</span><b>${Math.round(S.before.stress)} → ${Math.round(S.g.stress)}</b></li>
          <li><span>숙제 이행률</span><b>${ev.compliance}%</b></li>
        </ul>
        <div class="cr-btns"><button type="button" class="btn btn-honey" data-cr="again">🐾 처음부터 다시</button><a class="btn btn-ghost" href="classic.html">상담 모드(클래식)</a></div>
      </div>`
    c.hidden = false
    sfx.fanfare()
    c.onclick = (e) => {
      if (e.target.closest('[data-cr=again]')) {
        try { localStorage.removeItem(SAVE) } catch (err) {}
        c.hidden = true
        start(null)
      }
    }
    if (endingDone) endingDone()
  }

  /* =========================================================
     흐름 제어 · 시작 화면
     ========================================================= */
  const PHASE_FN = { cctv: phaseCCTV, visit: phaseVisit, homework: phaseHomework, final: phaseFinal, ending: phaseEnding }

  function resetUI() {
    RUN += 1
    advance = null
    keyAction = null
    endingDone = null
    clearInterval(typing)
    clearInterval(timingLoop)
    clearInterval(cc.clock)
    cc.onCam = null
    hideDialog()
    hidePanel()
    closeModal()
    setActions('')
    $('choices').innerHTML = ''
    $('choices').classList.remove('show')
    $('timing').hidden = true
    $('credits').hidden = true
    $('night').classList.remove('on')
    $('hands').classList.remove('petting')
    world.classList.remove('timing-on')
    dogEl.onclick = null
    for (const id of ['panel', 'modal', 'actions', 'choices']) $(id).onclick = null
  }

  async function start(saved) {
    resetUI()
    $('title').hidden = true
    if (!saved) await phaseSurvey()
    else {
      S = saved
      dogKey = ''
      drawDog()
    }
    while (S && PHASE_FN[S.phase]) {
      const r = RUN
      renderSteps(S.phase)
      await PHASE_FN[S.phase]()
      if (r !== RUN) return
    }
  }

  function showTitle() {
    resetUI()
    S = null
    renderGauges()
    setMode('world')
    setScene('living')
    dogKey = ''
    dogInner.innerHTML = A.dogSVG({ breed: 'golden' })
    setDog({ mood: 'happy', x: 50, hidden: false })
    setCoach(false)
    setHands('none')
    $('steps').innerHTML = ''
    const saved = load()
    const resumable = saved && saved.phase !== 'done'
    const t = $('title')
    t.innerHTML = `<div class="tt-card">
      <div class="tt-badge">1인칭 반려견 행동교정 시뮬레이션</div>
      <h1 class="tt-logo"><span>우리 강아지</span><span>행복하개?</span></h1>
      <div class="tt-art"><div class="dog" data-mood="excited">${A.dogSVG({ breed: 'golden' })}</div><div class="dog" data-mood="happy">${A.dogSVG({ breed: 'shiba', scarf: '#7fcf9b', scarfDark: '#4fa36d' })}</div></div>
      <ol class="tt-flow">${D.PHASES.map((p) => `<li>${p.icon}<span>${p.label}</span></li>`).join('')}</ol>
      <div class="tt-btns">
        ${resumable ? `<button type="button" class="btn btn-honey big" data-t="resume">▶ 이어하기 <small>${esc(saved.dog.name)} · ${D.PHASES.find((p) => p.id === saved.phase) ? D.PHASES.find((p) => p.id === saved.phase).label : '엔딩'}</small></button>` : ''}
        <button type="button" class="btn ${resumable ? '' : 'btn-honey'} big" data-t="new">🐾 새로 시작하기</button>
      </div>
      <a class="tt-classic" href="classic.html">상담·관찰 카메라 클래식 모드 →</a>
      <p class="tt-note">등장하는 훈련사는 가상의 인물이에요. 클릭 · Space로 대사를 넘기고, 숫자키로 선택지를 골라요.</p>
    </div>`
    t.hidden = false
    t.onclick = (e) => {
      const b = e.target.closest('[data-t]')
      if (!b) return
      sfx.click()
      if (b.dataset.t === 'resume') start(load())
      else {
        try { localStorage.removeItem(SAVE) } catch (err) {}
        start(null)
      }
    }
  }

  /* ---------- 입력 ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return
    const k = e.key
    if (k === ' ' || k === 'Enter') {
      if (keyAction) { e.preventDefault(); return keyAction() }
      if (advance && !$('dialog').classList.contains('asking')) { e.preventDefault(); return advance() }
    }
    if (/^[1-4]$/.test(k)) {
      const b = $('choices').querySelector(`button[data-i="${+k - 1}"]`)
      if (b) return b.click()
      if (!$('cctv').hidden) {
        const c = $('ccCams').querySelectorAll('button')[+k - 1]
        if (c) c.click()
      }
    }
    if ((k === 's' || k === 'S') && !$('cctv').hidden) ccCatch()
  })

  $('homeBtn').addEventListener('click', () => { sfx.click(); showTitle() })
  const muteBtn = $('muteBtn')
  muteBtn.textContent = sfx.muted ? '🔇' : '🔊'
  muteBtn.addEventListener('click', () => { muteBtn.textContent = sfx.toggle() ? '🔇' : '🔊' })

  // 문·손잡이·훈련사 그림은 한 번만 그려 둔다
  $('hall').insertAdjacentHTML('afterbegin', FA.hallSVG)
  $('visitor').innerHTML = A.trainerSVG()
  $('leafFace').innerHTML = FA.doorSVG
  $('knob').innerHTML = FA.knobSVG
  $('coach').innerHTML = A.trainerSVG()
  $('portrait').innerHTML = FA.trainerPortrait()

  // 선택지·행동 버튼은 대사창 바로 위에 뜬다
  new ResizeObserver(() => {
    const h = $('dialog').offsetHeight
    if (h) document.documentElement.style.setProperty('--dlg-h', h + 'px')
  }).observe($('dialog'))

  if (FAST) document.documentElement.classList.add('fast')
  // 테스트 드라이버가 읽는 창구
  window.HGFP = { get S() { return S }, get hint() { return chooseHint }, start, showTitle }
  showTitle()
})()
