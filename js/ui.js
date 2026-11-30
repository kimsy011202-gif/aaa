/* 화면 위 HTML UI: 대사창(타자 효과)·선택지·토스트·패널·모달·단계 전환 와이프·단계 표시·게이지.
   플레이어 입력을 기다리는 함수는 Promise를 돌려준다.
   처음 화면으로 나가면 RUN이 바뀌고, 이전 실행의 대기는 영영 풀리지 않은 채 버려진다(취소). */
(function () {
  const HG = (window.HG = window.HG || {})
  const D = HG.data
  const $ = (id) => document.getElementById(id)
  const FAST = new URLSearchParams(location.search).has('fast')

  const U = {
    FAST, $,
    RUN: 0,
    S: null,
    portrait: null,
    speakers: [], // 말할 때 입을 움직일 3D 훈련사들
    advance: null,
    keyAction: null,
    chooseHint: -1,
  }
  // 키 입력이 글자 입력칸에서 온 것인지 (문서 자체에서 보낸 이벤트도 안전하게)
  const isField = (t) => !!(t && t.matches && t.matches('input, textarea'))
  U.isField = isField
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  U.esc = esc
  // 터치 기기(html.touch)에서는 키보드 안내를 화면 조작 안내로 바꿔 보여 준다
  const TOUCH_WORDS = [[/WASD로/g, '조이스틱으로'], [/WASD 이동/g, '조이스틱 이동'], [/WASD/g, '조이스틱'], [/V로 3인칭/g, '👁 버튼으로 3인칭'], [/\bE로 /g, '🖐 버튼으로 '], [/강아지를 클릭해/g, '강아지를 터치해'], [/🖱 드래그로/g, '👆 화면을 밀어'],
    // 키보드 키 이름 대신 화면 버튼으로 안내
    [/Space\(또는 마우스\)를/g, '화면 버튼을'], [/Space\(또는 마우스\)로/g, '화면 버튼으로'], [/Space\/마우스를/g, '화면 버튼을'], [/Space를/g, '버튼을'], [/Space로/g, '버튼으로'],
    [/<kbd>E<\/kbd> 또는 손잡이 클릭/g, '🖐 문 열기 버튼 또는 손잡이 터치'], [/C\/클릭/g, '보상 버튼'], [/클릭 · Space로/g, '터치로']]
  U.touchText = (s) => (document.documentElement.classList.contains('touch') && typeof s === 'string' ? TOUCH_WORDS.reduce((a, [re, to]) => a.replace(re, to), s) : s)
  U.F = (t) => U.touchText(U.S ? HG.rules.f(U.S, t) : HG.fill(t, { name: '우리 강아지' }))
  const T = (ms) => (FAST ? Math.min(ms, 20) : ms)

  // 이 실행(RUN)에서만 풀리는 Promise
  U.gate = (setup) => {
    const r = U.RUN
    return new Promise((res) => setup((v) => { if (r === U.RUN) res(v) }))
  }
  U.wait = (ms) => U.gate((done) => setTimeout(done, T(ms)))
  // 3D 월드의 Promise를 이 실행에 묶는다
  U.hold = (p) => U.gate((done) => p.then(done))

  /* ---------- 가이드 글 링크 (/guide/SLUG.html, 새 탭) ---------- */
  U.guideURL = (slug) => `/guide/${slug}.html`
  U.guideLink = (slug, text = '📘 자세히 읽기', cls = '') => (slug ? `<a class="btn btn-ghost glink ${cls}" href="${U.guideURL(slug)}" target="_blank" rel="noopener" data-guide="${slug}">${esc(text)}</a>` : '')

  /* ---------- 대사창 ---------- */
  const WHO = { trainer: () => D.TRAINER.name, me: () => '나 (보호자)', dog: () => (U.S ? U.S.dog.name : '강아지'), sys: () => '', grandma: () => '👵 할머니', kid: () => '🧒 동생', vet: () => '🩺 수의사', neighbor: () => '이웃', judge: () => '🏅 심판', staff: () => '🚉 역무원', client: () => '🙋 의뢰인' }
  let typing = null

  U.showLine = (l, { hold = false } = {}) => {
    const dlg = $('dialog')
    dlg.hidden = false
    dlg.dataset.who = l.who
    dlg.classList.toggle('asking', hold)
    dlg.classList.remove('waiting')
    $('dlgName').textContent = WHO[l.who] ? WHO[l.who]() : ''
    const isTrainer = l.who === 'trainer'
    if (U.portrait) U.portrait.visible = isTrainer
    const text = U.F(l.text)
    const box = $('dlgText')
    clearInterval(typing)
    setDlgGuide(l.guide, l.guideText)
    const talk = (on) => {
      if (U.portrait) U.portrait.set(l.mood, on)
      U.speakers.forEach((h) => { if (h.root.visible) { h.talking = on && isTrainer; if (isTrainer && l.mood) h.setMood(l.mood) } })
    }
    let i = 0
    const finish = () => {
      clearInterval(typing)
      typing = null
      box.textContent = text
      talk(false)
      if (!hold) dlg.classList.add('waiting')
    }
    if (FAST) finish()
    else {
      box.textContent = ''
      talk(true)
      typing = setInterval(() => {
        i += 1
        box.textContent = text.slice(0, i)
        if (i % 3 === 0 && l.who !== 'sys') HG.sfx.tick()
        if (i >= text.length) finish()
      }, 26)
    }
    if (hold) return Promise.resolve()
    return U.gate((done) => {
      U.advance = () => {
        if (typing) return finish()
        U.advance = null
        dlg.classList.remove('waiting')
        HG.sfx.click()
        done()
      }
    })
  }
  // 대사 아래 작은 "자세히 읽기" 링크 (l.guide = 가이드 slug)
  function setDlgGuide(slug, text) {
    let g = $('dlgBox').querySelector('.dlg-guide')
    if (!slug) { if (g) g.remove(); return }
    if (!g) { g = document.createElement('div'); g.className = 'dlg-guide'; $('dlgBox').appendChild(g) }
    g.innerHTML = U.guideLink(slug, text || '📘 자세히 읽기')
  }
  U.say = async (lines) => { for (const l of lines) await U.showLine(l) }
  U.hideDialog = () => {
    setDlgGuide(null)
    $('dialog').hidden = true
    U.advance = null
    clearInterval(typing)
    U.speakers.forEach((h) => (h.talking = false))
    if (U.portrait) U.portrait.visible = false
  }
  // 대사 아래 가이드 링크를 눌러도 대사가 넘어가지 않게 (패널·실습 패널의 클릭 처리는 data-* 버튼에만 반응한다)
  $('dlgBox').addEventListener('click', (e) => { if (e.target.closest('a.glink')) return e.stopPropagation(); U.advance && U.advance() })

  /* ---------- 선택지 ---------- */
  U.choose = (options) => {
    const box = $('choices')
    U.chooseHint = options.findIndex((o) => o.ok)
    box.innerHTML = options.map((o, i) => `<button class="choice" type="button" data-i="${i}"><span class="ch-key">${i + 1}</span><span>${esc(U.F(o.text))}</span></button>`).join('')
    box.classList.add('show')
    return U.gate((done) => {
      box.onclick = (e) => {
        const b = e.target.closest('button[data-i]')
        if (!b) return
        box.onclick = null
        box.classList.remove('show')
        box.innerHTML = ''
        HG.sfx.click()
        done(options[+b.dataset.i])
      }
    })
  }

  /* ---------- 토스트 · 패널 · 모달 · 행동 버튼 ---------- */
  U.toast = (html, ms = 2600) => {
    const t = $('toast')
    t.innerHTML = html
    t.classList.add('show')
    clearTimeout(U.toast.h)
    U.toast.h = setTimeout(() => t.classList.remove('show'), ms)
  }
  U.showPanel = (cls, html) => {
    const p = $('panel')
    p.className = 'panel ' + cls
    p.innerHTML = html
    p.hidden = false
    return p
  }
  U.hidePanel = () => {
    const p = $('panel')
    p.hidden = true
    p.className = 'panel'
    p.innerHTML = ''
  }
  U.modal = (html) => {
    const m = $('modal')
    m.innerHTML = `<div class="modal-card">${html}</div>`
    m.hidden = false
    return m
  }
  U.closeModal = () => { $('modal').hidden = true; $('modal').innerHTML = '' }
  U.setActions = (html) => {
    const el = $('actions')
    el.innerHTML = html
    el.classList.toggle('show', !!html)
  }
  // 화면 가운데 위쪽의 안내 칩 (예: "손잡이를 클릭하세요")
  U.hint = (html) => {
    const h = $('hint')
    h.innerHTML = U.touchText(html || '')
    h.hidden = !html
  }

  /* ---------- 단계 전환 와이프 ---------- */
  U.wipe = async (phaseId, swap) => {
    const p = D.PHASES.find((x) => x.id === phaseId)
    const w = $('wipe')
    $('wipeCard').innerHTML = p
      ? `<div class="wc-step">STEP ${p.n}</div><div class="wc-ico">${p.icon}</div><div class="wc-title">${p.label}</div>`
      : `<div class="wc-ico">🐾</div>`
    w.className = 'wipe in'
    HG.sfx.ok()
    await U.wait(520)
    U.hideDialog()
    if (swap) await swap()
    if (U.S && phaseId) U.renderSteps(phaseId)
    await U.wait(p ? 1000 : 250)
    w.className = 'wipe out'
    await U.wait(520)
    w.className = 'wipe'
  }

  /* ---------- 단계 표시 · 게이지 ---------- */
  U.renderSteps = (phase) => {
    const idx = D.PHASES.findIndex((p) => p.id === phase)
    const all = ['ending', 'done'].includes(phase)
    $('steps').innerHTML = phase ? D.PHASES.map((p, i) => {
      const cls = all || i < idx ? 'done' : i === idx ? 'now' : ''
      return `<li class="${cls}"><span class="st-ico">${p.icon}</span><span class="st-lbl">${p.n}. ${p.label}</span></li>`
    }).join('') : ''
  }
  const GAUGES = [
    { k: 'bond', icon: '❤️', label: '호감도' },
    { k: 'progress', icon: '⭐', label: '교정도' },
    { k: 'stress', icon: '💧', label: '스트레스' },
  ]
  U.renderGauges = (delta) => {
    const box = $('gauges')
    const S = U.S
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

  /* ---------- 초기화 ---------- */
  U.reset = () => {
    U.RUN += 1
    U.advance = null
    U.keyAction = null
    clearInterval(typing)
    U.hideDialog()
    U.hidePanel()
    U.closeModal()
    U.setActions('')
    U.hint('')
    $('choices').innerHTML = ''
    $('choices').classList.remove('show')
    $('skill').hidden = true
    $('credits').hidden = true
    for (const id of ['panel', 'modal', 'actions', 'choices', 'credits']) $(id).onclick = null
  }

  /* ---------- 공통 키 ---------- */
  document.addEventListener('keydown', (e) => {
    if (isField(e.target)) return
    if (e.target.closest && e.target.closest('a.glink')) return // 가이드 링크에서 Enter = 링크 열기
    const k = e.key
    if (!$('skill').hidden) return // 실습 중에는 미니게임이 키를 쓴다
    if (k === ' ' || k === 'Enter') {
      if (U.keyAction) { e.preventDefault(); return U.keyAction() }
      if (U.advance && !$('dialog').classList.contains('asking')) { e.preventDefault(); return U.advance() }
    }
    if (/^[1-4]$/.test(k)) {
      const b = $('choices').querySelector(`button[data-i="${+k - 1}"]`)
      if (b) { e.preventDefault(); b.click() }
    }
  })

  // 대사창 높이에 맞춰 선택지·행동 버튼을 띄운다
  new ResizeObserver(() => {
    const h = $('dialog').offsetHeight
    if (h) document.documentElement.style.setProperty('--dlg-h', h + 'px')
  }).observe($('dialog'))

  HG.ui = U
})()
