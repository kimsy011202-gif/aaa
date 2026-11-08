/* 더 넓은 소하동: 조사(AKC · RSPCA · AVMA · ASPCA · Fear Free · BCS 연구 · 국내 교통 안내)를 바탕으로 더한 큰 활동들
   - 🏆 도그 스포츠 대회 (반려견 놀이터): 랠리 오비디언스 · 노즈워크 대회 · 어질리티 입문. 나이에 맞는 종목(R.sportFit) · 리본
   - 🚄 반려견 동반 여행: 이동장 훈련(집) → 동네 기차역(가상) 승차 규정 퀴즈 → 열차 객실 → 여행지 숙소 적응
   - 🩹 응급 상황 알아차리기: 열사병 · 역재채기 vs 질식 · 초콜릿 중독 → "알아보고 바로 병원으로"
   - 🎒 재난 대비: 비상 가방 꾸리기 · 화재 대피 연습(이동장 · 계단 · 미리 알아 둔 갈 곳)
   - 🤝 협력 케어: 턱 받침 = "준비됐어요". 턱을 올리고 있을 때만 발톱·양치·귀·빗질을 한 단계씩
   - ⚖️ 체형 점수 · 급여 관리: 갈비뼈·허리·배 라인으로 BCS 매기기, 간식 예산(하루 열량의 10%) → 몸통 굵기가 실제로 바뀐다
   의료·법규 내용은 일반적인 안내예요. 실제로는 수의사와 각 기관의 최신 공식 안내를 따라 주세요.
   game.js의 샌드박스가 버튼·바쁨 상태를 맡고, 여기서는 활동 하나하나를 Promise로 돌려준다.
   #skill 패널의 data-want 'tap:<id>'는 지금 눌러야 할 [data-in=<id>] 버튼이다 (자동 테스트가 읽는다). */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit
  const { mesh, group, toon, box, cyl, sphere, torus } = K
  const V = (x, z) => new T.Vector3(x, 0, z)
  const V3 = (x, y, z) => new T.Vector3(x, y, z)
  const $ = (id) => document.getElementById(id)

  HG.Adventure = function (W, cast, ctx) {
    const { dog, hands, fx, leash, guest } = cast
    const { U, R, F, esc, hold, save, fun, player } = ctx
    const sfx = HG.sfx
    const S = () => ctx.getS()
    const sk = $('skill')
    const app = $('app')
    const emo = (k, o) => fx.emote(dog.emoteAnchor, k, o)
    const wait = (s) => hold(W.wait(s))
    const DP = HG.Town.DOGPARK
    const VET = HG.Town.VET
    const D = (x, z) => V(DP.x + x, DP.z + z)
    const ST = HG.Station.build(W)
    const STA = HG.Station.STATION, TRN = HG.Station.TRAIN

    /* ---------- 공용 ---------- */
    async function ask(text, options, who = 'sys') {
      U.showLine({ who, text }, { hold: true })
      const o = await U.choose(options)
      U.hideDialog()
      ;(o.ok ? sfx.good : sfx.bad)()
      if (o.tip) { await U.say([{ who: 'sys', text: (o.ok ? '⭕ ' : '❌ ') + o.tip }]); U.hideDialog() }
      return o
    }
    const line = async (text, who = 'sys') => { await U.say([{ who, text }]); U.hideDialog() }
    function panel(title, html, want = 'none') {
      sk.hidden = false
      sk.innerHTML = `<div class="sk-title">${title}</div>${html}`
      sk.dataset.want = want
    }
    function closePanel() { sk.hidden = true; sk.innerHTML = ''; sk.dataset.want = 'none'; sk.onclick = null }
    // 패널의 [data-in] 버튼 하나를 누를 때까지 기다린다. keys: { ' ': 'go', p: 'pause' }, 숫자 1~9는 n번째 버튼
    function tap(keys = {}) {
      return U.gate((done) => {
        const fin = (id) => { sk.onclick = null; document.removeEventListener('keydown', kd); sfx.click(); done(id) }
        const kd = (e) => {
          if (U.isField(e.target) || e.repeat || sk.hidden) return
          const k = e.key.toLowerCase()
          const bs = [...sk.querySelectorAll('[data-in]')]
          if (keys[k]) { e.preventDefault(); return fin(keys[k]) }
          if (/^[1-9]$/.test(k) && bs[+k - 1]) { e.preventDefault(); fin(bs[+k - 1].dataset.in) }
        }
        sk.onclick = (e) => { const b = e.target.closest('[data-in]'); if (b && !b.disabled) fin(b.dataset.in) }
        document.addEventListener('keydown', kd)
      })
    }
    const btn = (id, label, cls = '') => `<button type="button" class="${cls}" data-in="${id}">${label}</button>`
    const rnd = K.rng(20261107)
    const age = () => (S() && S().dog.age) || 'adult'

    /* ---------- 소품: 이동장 · 턱 받침 · 비상 가방 · 랠리 표지판 · 노즈워크 상자 ---------- */
    const carrier = (() => {
      const g = group({ name: 'carrier' })
      const shell = toon(0x9fb7c9), dark = toon(0x55606a), roof = toon(0x9fb7c9, { transparent: true, opacity: 0.35 })
      mesh(box(0.42, 0.03, 0.62), dark, { pos: [0, 0.015, 0], parent: g })
      mesh(box(0.42, 0.03, 0.62), roof, { pos: [0, 0.37, 0], parent: g })
      ;[-0.21, 0.21].forEach((x) => {
        mesh(box(0.03, 0.36, 0.62), shell, { pos: [x, 0.19, 0], parent: g })
        for (let i = 0; i < 3; i++) mesh(box(0.035, 0.03, 0.3), dark, { pos: [x, 0.16 + i * 0.07, 0], parent: g }) // 통풍구
      })
      mesh(box(0.42, 0.36, 0.03), shell, { pos: [0, 0.19, -0.31], parent: g })
      mesh(torus(0.07, 0.013, 6, 14, Math.PI), dark, { pos: [0, 0.385, 0], rot: [0, Math.PI / 2, 0], parent: g })
      const door = group({ pos: [-0.21, 0, 0.31], parent: g })
      for (let i = 0; i < 6; i++) mesh(cyl(0.006, 0.006, 0.34, 5), dark, { pos: [0.035 + i * 0.07, 0.19, 0], parent: door })
      ;[0.04, 0.34].forEach((y) => mesh(box(0.42, 0.015, 0.015), dark, { pos: [0.21, y, 0], parent: door }))
      g.userData.door = door
      g.visible = false
      W.scene.add(g)
      return g
    })()
    const CARRIER_AT = V(1.9, -1.0)
    function showCarrier(p, yaw = 0, open = true) {
      carrier.visible = true
      carrier.position.set(p.x, p.y || 0, p.z)
      carrier.rotation.set(0, yaw, 0)
      carrier.scale.setScalar(Math.max(0.75, (dog.size || 1) * 1.05))
      carrier.userData.door.rotation.y = open ? -1.9 : 0
    }
    function dogIn(open = false) {
      const p = carrier.position
      dog.place(p.x, p.z, carrier.rotation.y).setPose('down', 'calm')
      dog.root.position.y = p.y
      carrier.userData.door.rotation.y = open ? -1.9 : 0
    }
    const chinRest = (() => {
      const g = group({ name: 'chinrest', pos: [-0.35, 0, 1.25] })
      mesh(box(0.34, 0.12, 0.3), toon(0xc58a52), { pos: [0, 0.06, 0], parent: g })
      mesh(cyl(0.07, 0.07, 0.36, 12), toon(0x7fc4b8), { pos: [0, 0.18, 0], rot: [0, 0, Math.PI / 2], parent: g }) // 둘둘 만 수건
      g.visible = false
      W.scene.add(g)
      return g
    })()
    const goBag = (() => {
      const g = group({ name: 'gobag', pos: [-1.05, 0, -5.0] })
      mesh(box(0.34, 0.42, 0.2), toon(0xd8453a), { pos: [0, 0.21, 0], parent: g })
      mesh(box(0.28, 0.14, 0.04), toon(0xb8352c), { pos: [0, 0.16, 0.11], parent: g })
      mesh(box(0.1, 0.1, 0.01), toon(0xffffff), { pos: [0, 0.32, 0.105], parent: g }) // 십자 표시 바탕
      mesh(box(0.06, 0.02, 0.012), toon(0xd8453a), { pos: [0, 0.32, 0.112], parent: g })
      mesh(box(0.02, 0.06, 0.012), toon(0xd8453a), { pos: [0, 0.32, 0.112], parent: g })
      g.visible = false
      W.scene.add(g)
      return g
    })()
    function signMat(text, bg = '#ffffff', fg = '#17324f') {
      const c = document.createElement('canvas')
      c.width = 256; c.height = 192
      const g = c.getContext('2d')
      g.fillStyle = bg; g.fillRect(0, 0, 256, 192)
      g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(5, 5, 246, 182)
      g.fillStyle = fg
      g.textAlign = 'center'; g.textBaseline = 'middle'
      const [a, b] = text.split('|')
      g.font = "bold 64px 'Jua','Malgun Gothic',sans-serif"; g.fillText(a, 128, 66)
      g.font = "bold 34px 'Jua','Malgun Gothic',sans-serif"; g.fillText(b || '', 128, 140)
      return K.basic(0xffffff, { map: new T.CanvasTexture(c) })
    }
    const RALLY = [
      { n: 1, text: '출발 · 앉아', cue: 'sit', pos: [-6, -2] },
      { n: 2, text: '따라 걷기', cue: 'heel', pos: [-3, -2.6] },
      { n: 3, text: '엎드려', cue: 'down', pos: [0, -1.4] },
      { n: 4, text: '기다려', cue: 'stay', pos: [2.5, 0.8] },
      { n: 5, text: '제자리 돌기', cue: 'spin', pos: [0, 3] },
      { n: 6, text: '앉아 · 끝', cue: 'sit', pos: [-4, 3.4] },
    ]
    const CUES = { sit: ['🐕', '앉아'], down: ['🛏', '엎드려'], stay: ['✋', '기다려'], heel: ['🦶', '따라와'], spin: ['🔄', '돌아'] }
    const rallyG = group({ name: 'rally', pos: [DP.x, 0, DP.z] })
    W.scene.add(rallyG)
    RALLY.forEach((r) => {
      const s = group({ pos: [r.pos[0] + 0.5, 0, r.pos[1] - 0.5], rot: [0, -Math.PI / 2, 0], parent: rallyG })
      mesh(cyl(0.025, 0.025, 0.7, 6), toon(0x55606a), { pos: [0, 0.35, 0], parent: s })
      mesh(box(0.46, 0.34, 0.02), signMat(`${r.n}|${r.text}`), { pos: [0, 0.82, 0], parent: s })
    })
    rallyG.visible = false
    const noseG = group({ name: 'noseboxes', pos: [DP.x, 0, DP.z] })
    W.scene.add(noseG)
    const BOX_X = [-5, -2.5, 0, 2.5, 5]
    BOX_X.forEach((x) => {
      const b = group({ pos: [x, 0, 3.2], parent: noseG })
      mesh(box(0.42, 0.3, 0.32), toon(0xc9a173), { pos: [0, 0.15, 0], parent: b })
      mesh(box(0.44, 0.02, 0.34), toon(0xb58a5a), { pos: [0, 0.3, 0], parent: b })
    })
    noseG.visible = false
    // 놀이터의 허들 막대 (town.js가 만든 빨간 막대 두 개)를 찾아 둔다 → 어질리티 높이 조절
    const bars = []
    const dpRoot = W.scene.getObjectByName('dogpark')
    if (dpRoot) dpRoot.children.forEach((m) => { if (m.isMesh && m.geometry && m.geometry.parameters && m.geometry.parameters.height === 1.0 && Math.abs(m.position.y - 0.45) < 0.01 && Math.abs(m.position.z + 3) < 0.01) bars.push(m) })
    const setBar = (y) => bars.forEach((b) => { b.position.y = y })

    // 체형: 몸통 굵기를 저장값에서 읽어 강아지 모델에 입힌다 (모델을 다시 만들 때도)
    const prevStyle = dog.styleFn
    dog.styleFn = (d) => { if (prevStyle) prevStyle(d); const s = S(); d.setGirth(s && s.body && s.dog && d.breed === s.dog.breed ? s.body.girth : 1) }
    function bodyInit() {
      const s = S()
      // 처음 체형은 조금 통통(BCS 7). 보호자 상당수가 실제보다 날씬하게 본다는 연구를 게임 시작점으로 삼았다
      if (!s.body) s.body = { girth: 1.2, log: [], treat: 0, day: R.dayKey(Date.now()) }
      const key = R.dayKey(Date.now())
      if (s.body.day !== key) { s.body.day = key; s.body.treat = 0 }
      return s.body
    }
    function applyBody() { const s = S(); dog.setGirth(s && s.body ? s.body.girth : 1) }
    // 자유 교감에서 간식을 줄 때마다 하루 간식 열량을 센다 (훈련용 작은 간식 하나 = 5kcal로 계산)
    function treat(n = 1) {
      if (!S() || S().phase !== 'done') return
      const b = bodyInit()
      b.treat += 5 * n
      const kg = R.dogKg(S().dog.breed, age(), b.girth)
      const bud = R.treatBudget(kg)
      if (b.treat > bud && b.treat - 5 * n <= bud) U.toast(`⚖️ 오늘 간식 ${b.treat}kcal — 하루 간식 예산(${bud}kcal, 하루 열량의 10%)을 넘었어요`, 2600)
    }

    /* =========================================================
       🏆 도그 스포츠 대회
       ========================================================= */
    function sportsRec(id, score, max) {
      const s = S()
      s.sports = s.sports || {}
      const rk = R.sportRank(score, max)
      const old = s.sports[id]
      if (!old || score > old.best) s.sports[id] = { best: score, max, ribbon: rk.id }
      save()
      return rk
    }
    // 대회 중엔 놀이터 친구들이 코스 밖 벤치 쪽에서 얌전히 기다린다
    function benchPals(on) {
      const t = ctx.town
      if (!t) return
      t.setRoam(!on)
      t.pals.forEach((d, i) => {
        d.stop()
        if (on) d.place(DP.x + 6 + i * 1.2, DP.z + 6.4, Math.PI).setPose('sit', 'calm')
      })
    }
    async function fitCheck(id) {
      benchPals(true)
      const f = R.sportFit(id, age())
      const sp = R.SPORTS[id]
      if (f.mode === 'full') return f
      if (f.mode === 'play') await line(`${sp.icon} 아기 강아지는 아직 대회에 나가지 않아요. 오늘은 같은 방식으로 짧고 즐겁게 "놀이 연습"만 해요.`)
      if (f.mode === 'low') await line(age() === 'senior' ? `${sp.icon} 노견은 관절을 생각해 막대를 바닥 가까이 낮춘 "낮은 코스"로 해요. 노즈워크·랠리는 나이 든 강아지도 즐기기 좋은 종목이에요.` : `${sp.icon} 낮은 코스로 해요.`)
      if (f.mode === 'no') await line(`${sp.icon} 어질리티 대회는 보통 생후 18개월쯤부터 나가요(클럽마다 달라요). 뼈가 자라는 아기 강아지는 높은 점프 대신, 바닥에 놓인 막대 건너기·터널 놀이로 자신감만 키워요.`)
      return f
    }
    async function rally() {
      const f = await fitCheck('rally')
      await line('🪧 랠리 오비디언스: 번호 표지판을 순서대로 따라가며, 표지판에 적힌 동작을 시켜요. 속도는 우리 팀이 정해요. 말로 칭찬하고 격려해도 되지만, 경기장 안에서 간식은 줄 수 없어요.', 'judge')
      rallyG.visible = true
      W.placePlayer(D(-8.5, 0.4), new T.Vector3(DP.x - 2, 0.4, DP.z + 0.4))
      dog.place(DP.x - 7.6, DP.z - 0.6, Math.PI / 2).setPose('sit', 'happy').lookAt(W.fpCam)
      let score = 0, wrong = 0
      const all = Object.keys(CUES)
      for (const r of RALLY) {
        const p = D(r.pos[0], r.pos[1])
        dog.setPose('stand', 'happy')
        await hold(dog.moveTo(p, { max: 1.4 }))
        W.lookAt(p.clone().setY(0.3))
        let pts = 10
        for (let tries = 0; tries < 3; tries++) {
          const opts = all.slice().sort((a, b) => ((a.charCodeAt(0) * 7 + r.n * 3) % 11) - ((b.charCodeAt(0) * 7 + r.n * 3) % 11))
          panel(`🪧 표지판 ${r.n}/${RALLY.length}`, `<div class="sk-fb">「${esc(r.text)}」 — 어떤 신호를 줄까요?</div><div class="sk-dots">${RALLY.map((x) => `<i class="${x.n < r.n ? 'hit' : ''}"></i>`).join('')}</div><div class="sk-btns">${opts.map((c, i) => btn(c, `${CUES[c][0]} "${CUES[c][1]}" <kbd>${i + 1}</kbd>`)).join('')}</div>`, 'tap:' + r.cue)
          const c = await tap()
          if (c === r.cue) break
          pts -= 3; wrong++
          sfx.bad(); dog.setPose('stand', 'curious'); emo('curious', { particles: false })
          panel(`🪧 표지판 ${r.n}`, '<div class="sk-fb">❓ {name:이/가} 고개를 갸웃해요. 표지판을 다시 읽어 봐요 (−3점)</div>'.replace('{name:이/가}', esc(F('{name:이/가}'))))
          await wait(0.7)
        }
        closePanel()
        if (r.cue === 'sit' || r.cue === 'stay') dog.setPose('sit', 'happy').lookAt(W.fpCam)
        else if (r.cue === 'down') dog.setPose('down', 'happy')
        else if (r.cue === 'spin') { const y0 = dog.root.rotation.y; await hold(W.tween(1.0, (t) => { dog.root.rotation.y = y0 + t * Math.PI * 2; dog.yawT = dog.root.rotation.y })); dog.setPose('sit', 'happy') }
        else { dog.setPose('stand', 'happy'); await hold(dog.moveTo(p.clone().add(V(0.8, 0)), { max: 1.2 })) }
        if (r.cue === 'stay') await wait(0.8)
        sfx.ok()
        emo('star', { particles: false })
        score += Math.max(0, pts)
        await wait(0.4)
      }
      const q = await ask('🪧 경기가 끝났어요. 랠리 경기장 안에서 할 수 있는 것은?', [
        { ok: true, text: '말로 칭찬하고 박수·손짓으로 격려한다 (간식은 경기가 끝나고 밖에서)', tip: '랠리는 보호자가 말로 칭찬하고 격려할 수 있는 종목이에요. 간식과 장난감은 경기장 밖에서 주세요.' },
        { text: '동작마다 간식을 하나씩 준다', tip: '랠리 경기 중에는 간식을 줄 수 없어요. 평소 연습에서 간식을 조금씩 줄이고 칭찬으로 바꿔 가요.' },
        { text: '틀리면 줄을 홱 당겨 바로잡는다', tip: '줄을 세게 당기면 감점이 되고, 무엇보다 강아지가 경기를 싫어하게 돼요.' },
      ], 'judge')
      if (q.ok) score += 10
      rallyG.visible = false
      W.follow(null)
      benchPals(false)
      const rk = sportsRec('rally', score, 70)
      fun('rally')
      await line(`🪧 랠리 ${score}/70점 · ${rk.icon} ${rk.label}${f.mode === 'play' ? ' (놀이 연습)' : ''}${wrong ? ` · 다시 읽은 표지판 ${wrong}번` : ' · 실수 없이 완주!'}`, 'judge')
      return score
    }

    async function nosetrial() {
      const f = await fitCheck('nose')
      await line('👃 노즈워크 대회: 상자 다섯 개 중 하나에 목표 냄새가 숨어 있어요. {name:이/가} 냄새를 찾으면 "알림 신호"를 보내요 — 코를 대고 꼼짝 않다가 앉아서 상자를 쳐다봐요. 그때 "찾았다!" 하고 알려 주세요. 너무 일찍 외치면 감점이에요.', 'judge')
      noseG.visible = true
      W.placePlayer(D(0, -1.6), new T.Vector3(DP.x, 0.2, DP.z + 3.2))
      let score = 0, falseAlert = 0
      for (let round = 0; round < 3; round++) {
        const hot = [3, 1, 4][round]
        const decoy = [1, 3, 0][round] // 간식 부스러기 냄새에 잠깐 멈칫하는 상자 (알림 신호가 아님)
        dog.place(DP.x - 6.5, DP.z + 2.2, Math.PI / 2).setPose('stand', 'curious')
        let found = false
        for (let i = 0; i < BOX_X.length && !found; i++) {
          const bp = D(BOX_X[i], 2.55)
          dog.setPose('sniff', 'curious').lookAt(null)
          await hold(dog.moveTo(bp, { max: 1.1, face: D(BOX_X[i], 3.2) }))
          const isHot = i === hot
          let say
          if (isHot) { dog.setPose('sniff', 'curious'); await wait(0.5); dog.setPose('sit', 'curious').lookAt(noseG.children[i]); say = '코를 상자에 박고 꼼짝 않다가… 앉아서 상자를 빤히 쳐다봐요. 꼬리가 멈췄어요' }
          else if (i === decoy) { dog.setPose('sniff', 'happy'); say = '꼬리를 흔들며 잠깐 멈칫… 그런데 다시 고개를 들고 두리번거려요' }
          else { dog.setPose('sniff', 'curious'); say = '킁킁 냄새만 맡고 다음 상자로 가려 해요' }
          panel(`👃 ${round + 1}번째 탐색 · 상자 ${i + 1}/5`, `<div class="sk-fb">${esc(say)}</div><div class="sk-btns">${btn('found', '🙋 "찾았다!" <kbd>1</kbd>', 'big')}${btn('next', '➡ 계속 찾아 <kbd>2</kbd>')}</div>`, isHot ? 'tap:found' : 'tap:next')
          const c = await tap()
          closePanel()
          if (c === 'found') {
            if (isHot) { found = true; score += 10; sfx.chime(); emo('star'); dog.setPose('sit', 'happy').lookAt(W.fpCam); hands.setPose('treat'); sfx.crunch(); await wait(0.6); hands.setPose('rest') }
            else { falseAlert++; score -= 3; sfx.bad(); await line('🙅 잘못된 알림이에요(−3점). 냄새를 맡는 것과 "찾았어요" 신호는 달라요. 꼼짝 않고 앉아서 쳐다볼 때가 알림이에요.', 'judge') }
          } else if (isHot) { sfx.bad(); await line('😢 지나쳤어요! 코를 박고 멈춘 뒤 앉아서 쳐다본 게 바로 알림 신호였어요.', 'judge'); break }
        }
      }
      score = Math.max(0, score)
      noseG.visible = false
      W.follow(null)
      benchPals(false)
      const rk = sportsRec('nose', score, 30)
      fun('nosetrial')
      await line(`👃 노즈워크 ${score}/30점 · ${rk.icon} ${rk.label}${falseAlert ? ` · 잘못된 알림 ${falseAlert}번` : ''}${f.mode === 'play' ? ' (놀이 연습)' : ''}. 노즈워크는 머리를 많이 써서 짧게 해도 푹 쉬어요.`, 'judge')
      return score
    }

    const AGI = [
      { id: 'jump', label: '1번 허들', pre: [2.3, -3], to: [3.8, -3], jump: true, opts: ['jump', 'left', 'tunnel'] },
      { id: 'jump', label: '2번 허들', pre: [5.3, -3], to: [6.9, -3], jump: true, opts: ['tunnel', 'jump', 'left'] },
      { id: 'left', label: '왼쪽으로 크게 돌아 터널 쪽으로', via: [7.6, -4.4], to: [-1.2, -4.6], opts: ['jump', 'tunnel', 'left'] },
      { id: 'tunnel', label: '파란 터널', to: [-4.9, -4.6], opts: ['left', 'tunnel', 'jump'] },
      { id: 'come', label: '결승선', to: [-7.4, -2], opts: ['come', 'jump', 'tunnel'] },
    ]
    const AGI_CUE = { jump: '⬆ "점프!"', left: '↩ "왼쪽!"', tunnel: '🕳 "터널!"', come: '🏁 "이리 와!"' }
    async function agility() {
      const f = await fitCheck('agility')
      const h = f.mode === 'full' ? 0.45 : f.mode === 'low' ? 0.18 : 0.04
      setBar(h)
      await line('🏃 어질리티 입문: 허들 두 개 → 왼쪽으로 돌기 → 터널 → 결승선. 장애물마다 알맞은 신호를 주세요. 틀린 신호를 주면 강아지가 코스를 벗어나요(감점). 빠르기보다 정확하게!', 'judge')
      W.placePlayer(D(-1, 0.5), new T.Vector3(DP.x + 2, 0.3, DP.z - 3))
      dog.place(DP.x, DP.z - 3, Math.PI / 2).setPose('stand', 'excited').lookAt(null)
      let pts = 50, faults = 0
      for (let k = 0; k < AGI.length; k++) {
        const o = AGI[k]
        panel(`🏃 ${k + 1}/${AGI.length} · ${esc(o.label)}`, `<div class="sk-dots">${AGI.map((x, i) => `<i class="${i < k ? 'hit' : ''}"></i>`).join('')}</div><div class="sk-btns">${o.opts.map((c, i) => btn(c, `${AGI_CUE[c]} <kbd>${i + 1}</kbd>`)).join('')}</div>`, 'tap:' + o.id)
        let c = await tap()
        if (c !== o.id) {
          pts -= 10; faults++
          sfx.bad(); emo('curious', { particles: false })
          closePanel()
          await hold(dog.moveTo(dog.root.position.clone().add(V(0.6, 1.0)), { max: 2.2 }))
          panel(`🏃 ${esc(o.label)}`, `<div class="sk-fb">❗ 코스를 벗어났어요(−10점). 다시 신호를 줘요</div><div class="sk-btns">${o.opts.map((cc, i) => btn(cc, `${AGI_CUE[cc]} <kbd>${i + 1}</kbd>`)).join('')}</div>`, 'tap:' + o.id)
          c = await tap()
          if (c !== o.id) { pts -= 5; faults++ }
        }
        closePanel()
        const to = D(o.to[0], o.to[1])
        dog.setPose('stand', 'excited')
        if (o.pre) await hold(dog.moveTo(D(o.pre[0], o.pre[1]), { max: 3.0 }))
        if (o.jump) {
          const mv = dog.moveTo(to, { max: 3.2 })
          await hold(W.tween(0.55, (t) => { dog.root.position.y = Math.sin(Math.min(1, t * 1.25) * Math.PI) * (h + 0.12) }))
          dog.root.position.y = 0
          await hold(mv)
          sfx.whoosh()
        } else if (o.id === 'tunnel') {
          await hold(dog.moveTo(to, { max: 2.6 }))
          sfx.whoosh()
        } else await hold(dog.moveTo(o.via ? [D(o.via[0], o.via[1]), to] : to, { max: 3.0 }))
      }
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      emo('love')
      setBar(0.45)
      pts = Math.max(0, pts)
      benchPals(false)
      const rk = sportsRec('agility', pts, 50)
      fun('agility')
      await line(`🏃 어질리티 ${pts}/50점 · ${rk.icon} ${rk.label}${faults ? ` · 실수 ${faults}번` : ' · 클린 런!'}${f.mode !== 'full' ? ` (${f.mode === 'low' ? '낮은 코스' : '바닥 막대 놀이'})` : ''}. 뛰기 전엔 몸풀기, 끝나면 물과 휴식을 꼭 챙겨요.`, 'judge')
      return pts
    }

    /* =========================================================
       🚄 반려견 동반 여행
       ========================================================= */
    const CSTEPS = [
      { icon: '🧳', label: '문을 뗀 이동장을 거실에 두고 냄새 맡게 하기', go: async () => { showCarrier(CARRIER_AT, -Math.PI / 2, true); dog.setPose('sniff', 'curious'); await hold(dog.moveTo(V(CARRIER_AT.x - 0.1, CARRIER_AT.z + 0.75), { max: 0.8, face: CARRIER_AT })) } },
      { icon: '🦴', label: '이동장 안쪽에 간식 던져 넣기', go: async () => { hands.setPose('treat'); sfx.whoosh(); dog.setPose('stand', 'curious'); await hold(dog.moveTo(V(CARRIER_AT.x, CARRIER_AT.z + 0.3), { max: 0.7, face: CARRIER_AT })); sfx.crunch() } },
      { icon: '🍚', label: '이동장 안에서 밥 먹기', go: async () => { dogIn(true); dog.setPose('eat', 'happy'); await wait(0.8) } },
      { icon: '🚪', label: '문을 잠깐 닫았다가 열기', go: async () => { dogIn(false); sfx.latch(); await wait(0.8); carrier.userData.door.rotation.y = -1.9 } },
      { icon: '🚶', label: '이동장을 들고 거실 몇 걸음', go: async () => { dogIn(false); await hold(W.tween(0.6, (t) => { carrier.position.y = t * 0.35; dog.root.position.y = t * 0.35 })); await wait(0.6); await hold(W.tween(0.5, (t) => { carrier.position.y = (1 - t) * 0.35; dog.root.position.y = (1 - t) * 0.35 })) } },
      { icon: '🛗', label: '이동장에 넣어 엘리베이터 홀까지 다녀오기', go: async () => { dogIn(false); sfx.chime(); await wait(0.9) } },
    ]
    async function carrierTrain() {
      await line('🧳 이동장 훈련: 여행·병원·대피 모두 이동장이 "편안한 내 방"이어야 쉬워져요. 한 단계씩, {name:이/가} 편안할 때만 다음으로 가요.')
      const s = S()
      const k = (HG.data.BREEDS[s.dog.breed] || {}).sens || 1
      let stress = 0.8 * k, done = 0, forced = false
      W.placePlayer(V(1.2, 1.4), V3(CARRIER_AT.x, 0.2, CARRIER_AT.z))
      dog.place(0.6, 0.2, Math.PI).setPose('sit', 'curious')
      for (const st of CSTEPS) {
        const lv = R.ladderLevel(stress)
        U.showLine({ who: 'sys', text: `${st.icon} 다음: ${st.label} · 지금 {name}: ${R.LADDER[lv].icon} ${R.LADDER[lv].label}` }, { hold: true })
        const o = await U.choose([
          { id: 'slow', ok: lv <= 2, text: '간식과 함께 천천히 다음 단계로' },
          { id: 'force', text: '빨리 익숙해지게 넣고 문을 닫아 버린다' },
          { id: 'stop', ok: lv >= 3, text: '불편해 보이니 오늘은 여기까지, 좋은 기억으로 마무리' },
        ])
        U.hideDialog()
        if (o.id === 'stop') break
        if (o.id === 'force') { forced = true; stress += 2.4 * k; sfx.bad(); emo('anxious') } else { stress = Math.max(0, stress + 0.6 * k - 0.85); sfx.crunch(); emo('love', { particles: false }) }
        await st.go()
        hands.setPose('rest')
        const nl = R.ladderLevel(stress)
        if (nl >= 3) { dog.setPose('crouch', 'anxious'); emo('anxious'); sfx.whine() }
        done++
        await wait(0.4)
        if (nl >= 5) { await line('😣 {name:이/가} 이동장 안에서 낑낑대며 문을 긁어요. 오늘은 멈춰요. 억지로 가두면 이동장이 무서운 곳이 돼요.'); break }
      }
      dog.root.position.y = 0
      carrier.position.y = 0
      carrier.userData.door.rotation.y = -1.9
      dog.place(CARRIER_AT.x - 0.2, CARRIER_AT.z + 0.9, Math.PI).setPose('sit', stress < 3 ? 'happy' : 'anxious').lookAt(W.fpCam)
      s.carrier = { best: Math.max((s.carrier && s.carrier.best) || 0, done), last: done, calm: stress < 3 && !forced }
      save()
      fun('carrier')
      await line(forced ? '🧳 억지로 넣고 닫으면 이동장을 볼 때마다 도망가게 될 수 있어요. 문을 열어 둔 채 간식 던지기부터 다시 해요.' : `🧳 ${done}/${CSTEPS.length}단계까지 왔어요! ${done >= 4 ? '이제 이동장에 넣어 여행·병원에 갈 준비가 됐어요. 🚉 동네 기차역으로 가 볼까요?' : '평소에도 이동장 문을 열어 두고 안에 간식·담요를 두면 스스로 들어가 쉬게 돼요.'}`)
      return done
    }
    function enterStation() {
      W.setLocation('station')
      W.placePlayer(V(STA.x - 6, STA.z - 0.8), V3(STA.x + 2, 1.0, STA.z + 2.6))
      dog.place(STA.x - 6.4, STA.z - 0.1, -Math.PI / 2).setPose('sit', 'curious')
      hands.setPose('leash')
      leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 1.6)
    }
    async function trip(env) {
      const s = S()
      const b = bodyInit()
      const kg = R.dogKg(s.dog.breed, age(), b.girth)
      const ktx = R.transitCheck('ktx', kg)
      const plane = R.transitCheck('plane', kg)
      const ready = s.carrier && s.carrier.best >= 4
      await line(`🚉 동네 기차역(가상)이에요. ${ready ? '이동장 훈련을 해 둔 덕분에 {name:이/가} 이동장을 편안해해요.' : '아직 이동장 훈련이 덜 됐어요. 집에서 🧳 이동장 훈련을 먼저 해 두면 훨씬 수월해요.'} 출발 전에 승차 규정부터 확인해요. (게임 속 규정은 2026년 공개 안내를 바탕으로 했어요. 실제로는 꼭 최신 공식 안내를 확인해 주세요.)`, 'staff')
      let score = 0
      const q1 = await ask(`🚄 {name}(약 ${kg}kg) + 이동장(1.5kg) = ${ktx.total}kg. 고속열차(KTX)에 함께 탈 수 있을까요? 규정: ${R.TRANSIT.ktx.note}`, [
        { ok: ktx.ok, text: '네, 이동장에 넣으면 함께 탈 수 있어요', tip: ktx.ok ? '맞아요! 10kg 이하 · 이동장 크기 안이면 객실에 함께 탈 수 있어요.' : `${ktx.total}kg이라 10kg을 넘어요. 객실에 함께 탈 수 없어요.` },
        { ok: !ktx.ok, text: '아니요, 무게를 넘어서 객실에 함께 탈 수 없어요', tip: !ktx.ok ? '맞아요. 큰 강아지는 자동차 여행이나 반려동물 운송 서비스를 알아봐요.' : '10kg 이하라 탈 수 있어요. 다시 계산해 봐요.' },
        { text: '목줄만 짧게 잡으면 몸무게와 상관없이 탈 수 있어요', tip: '열차 객실에서는 이동장에 넣어야 해요(보조견은 예외).' },
      ], 'staff')
      if (q1.ok) score++
      if (ktx.ok) {
        const q2 = await ask('💺 이동장을 옆자리에 두고 가고 싶어요. 어떻게 할까요?', [
          { ok: true, text: '옆 좌석 승차권을 정상 운임으로 따로 산다. 아니면 이동장은 내 발밑에 둔다', tip: '좌석에 이동장을 두려면 그 좌석 승차권을 정상 운임으로 사야 해요.' },
          { text: '어린이 할인 승차권으로 옆자리를 산다', tip: '강아지 자리를 할인 승차권으로 사면 부정 승차가 될 수 있어요. 실제로 부가 운임을 낸 사례도 있어요.' },
          { text: '비어 있는 아무 자리에 두면 된다', tip: '빈자리도 다른 승객의 자리예요. 정상 운임으로 사거나 발밑에 두어요.' },
        ], 'staff')
        if (q2.ok) score++
      }
      const q3 = await ask('🎒 여행 가방에 꼭 챙길 것은?', [
        { ok: true, text: '예방접종 기록, 물·그릇, 배변 봉투, 쓰던 담요, 인식표 단 목줄', tip: '예방접종 확인을 요청받을 수 있어요. 쓰던 담요는 낯선 곳에서 큰 위안이 돼요.' },
        { text: '간식만 넉넉히 챙기면 된다', tip: '간식도 좋지만 물·배변 봉투·접종 기록·인식표가 먼저예요.' },
        { text: '짐이 많으면 힘드니 아무것도 안 챙긴다', tip: '물과 배변 봉투는 펫티켓의 기본이에요.' },
      ])
      if (q3.ok) score++
      let calm = ready ? 2 : 0
      if (ktx.ok) {
        await U.wipe(null, () => {
          leash.detach()
          W.setLocation('train')
          W.trainMoving = true
          W.placePlayer(V(TRN.x, TRN.z + 1.6), V3(TRN.x - 0.8, 0.2, TRN.z + 0.9))
          showCarrier(V(TRN.x - 0.6, TRN.z + 0.95), Math.PI / 2, false)
          dogIn(false)
          dog.setPose(ready ? 'down' : 'crouch', ready ? 'calm' : 'anxious').lookAt(W.fpCam)
          hands.setPose('rest')
        })
        sfx.announce()
        await wait(0.6)
        if (!ready) { sfx.whine(); emo('anxious') }
        const q4 = await ask(`🚄 열차가 출발했어요. 안내 방송에 {name:이/가} ${ready ? '귀를 살짝 세웠다가 다시 엎드려요' : '낑낑대며 이동장 문을 긁어요'}`, [
          { ok: true, text: '이동장에 얇은 덮개를 살짝 덮고, 틈으로 낮은 목소리로 말 걸며 간식 하나', tip: '시야를 조금 가려 주면 자극이 줄어 차분해져요. 열차 안에서는 이동장 문을 열지 않아요.' },
          { text: '불쌍하니 꺼내서 무릎에 안고 간다', tip: '열차 안에서 강아지를 꺼내면 규정 위반이에요. 알레르기가 있거나 강아지를 무서워하는 승객도 있어요.' },
          { text: '조용히 하라고 이동장을 탁탁 두드린다', tip: '두드리면 더 놀라요. 덮개와 낮은 목소리로 안심시켜 주세요.' },
        ])
        if (q4.ok) { score++; calm++; dog.setPose('down', 'sleepy') } else { dog.setPose('crouch', 'anxious'); emo('anxious') }
        guest.show(true).place(TRN.x, TRN.z - 1.5, 0).setPose('idle').setMood('warm')
        await hold(guest.walkTo(V(TRN.x, TRN.z + 0.3), { max: 0.7 }))
        guest.lookAt(dog.head)
        const q5 = await ask('🙋 지나가던 승객이 "귀엽다! 만져 봐도 돼요?" 하고 이동장 문으로 손을 뻗어요', [
          { ok: true, text: '"지금 이동장에서 쉬는 중이라 죄송해요" 하고 정중히 양해를 구한다', tip: '좁은 이동장 안에서는 도망갈 곳이 없어 손이 더 무서울 수 있어요. 거절해도 괜찮아요.' },
          { text: '귀여워해 주니 문을 열어 준다', tip: '열차 안에서 문을 열면 강아지가 뛰쳐나갈 수 있어요.' },
          { text: '대답하지 않고 이동장을 확 끌어당긴다', tip: '말로 정중하게 거절하면 서로 기분 좋게 지나갈 수 있어요.' },
        ])
        if (q5.ok) { score++; calm++ }
        await hold(guest.walkTo(V(TRN.x, TRN.z + 5), { max: 0.9 }))
        guest.show(false)
      } else {
        const q4 = await ask('🚗 그럼 자동차로 가요. {name:이/가} 차만 타면 침을 흘리고 헥헥거려요(멀미)', [
          { ok: true, text: '짧은 드라이브부터 연습하고, 출발 몇 시간 전엔 밥을 조금만. 켄넬·안전벨트로 고정하고 자주 쉬어 간다', tip: '차 = 좋은 곳(공원)으로 가는 경험을 짧게 쌓아요. 멀미가 심하면 수의사와 상담해요.' },
          { text: '운전하는 사람 무릎에 안고 간다', tip: '운전석에 강아지를 두면 아주 위험해요. 뒷좌석에 켄넬이나 반려견용 안전벨트로 고정해요.' },
          { text: '창문을 활짝 열고 고개를 내밀게 한다', tip: '고개를 내밀면 눈·귀를 다치거나 뛰어내릴 수 있어요.' },
        ])
        if (q4.ok) { score++; calm++ }
      }
      const q6 = await ask(`✈️ 다음엔 비행기로 제주도에 가 볼까요? {name}+이동장 ${plane.total}kg. 기내에 함께 타려면?`, [
        { ok: true, text: `항공사 규정을 미리 확인한다 (보통 이동장 포함 7kg 이하 · {name}${plane.ok ? '는 범위 안' : '는 범위를 넘어 기내는 어려움'})`, tip: plane.ok ? '항공사마다 무게·이동장 크기·마릿수 제한이 달라요. 예약할 때 반려동물 동반을 함께 신청해요.' : '기내 동반이 어려운 큰 강아지는 화물칸 운송을 해야 할 수 있어요. 스트레스가 커서 수의사·항공사와 꼭 미리 상의해요.' },
        { text: '수하물처럼 공항에서 바로 맡기면 된다', tip: '반려동물 운송은 미리 예약하고 조건을 확인해야 해요.' },
        { text: '비행기 좌석에 꺼내 앉힌다', tip: '기내에서도 이동장 안에 있어야 해요.' },
      ])
      if (q6.ok) score++
      // 여행지 숙소 (가상): 반려견 놀이터 잔디밭을 숙소 앞마당으로 쓴다
      await U.wipe(null, () => {
        W.trainMoving = false
        carrier.visible = false
        dog.root.position.y = 0
        W.setLocation('dogpark')
        W.placePlayer(D(-9, 0), V3(DP.x - 5, 0.4, DP.z))
        dog.place(DP.x - 8.2, DP.z + 0.6, Math.PI / 2).setPose('stand', 'curious')
        hands.setPose('leash')
        leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 1.8)
      })
      const q7 = await ask('🏡 반려견 동반 숙소에 도착! {name:이/가} 낯선 냄새에 두리번거려요', [
        { ok: true, text: '쓰던 담요·장난감을 먼저 깔고, 리드줄을 한 채 천천히 냄새 맡으며 둘러보게 한다', tip: '낯선 곳에 오면 먼저 "여기는 안전해"를 알려 줘요. 익숙한 냄새가 나는 담요가 큰 도움이 돼요.' },
        { text: '짐만 풀고 바로 관광을 나간다. {name:은/는} 숙소에 혼자 두고', tip: '낯선 숙소에 혼자 남으면 짖거나 불안해할 수 있어요. 첫날은 곁에 있어 주세요.' },
        { text: '신났으니 리드줄을 풀고 마음대로 뛰게 한다', tip: '낯선 곳에서 놀라면 길을 잃을 수 있어요. 처음엔 리드줄을 꼭 잡아요.' },
      ])
      if (q7.ok) { score++; calm++ }
      dog.setPose('sniff', 'happy')
      await hold(dog.moveTo(D(-6, 1.2), { max: 0.8 }))
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      emo('love')
      const max = ktx.ok ? 7 : 5
      s.trips = { n: ((s.trips && s.trips.n) || 0) + 1, best: Math.max((s.trips && s.trips.best) || 0, Math.round((score / max) * 100)), last: ktx.ok ? 'train' : 'car' }
      save()
      fun('trip')
      await line(`🧳 여행 점수 ${score}/${max}. ${score === max ? '규정도 펫티켓도 완벽한 여행이었어요!' : '규정과 강아지 마음을 함께 챙기면 더 편한 여행이 돼요.'} 여행 전엔 꼭 각 교통수단의 최신 공식 안내를 확인해 주세요.`)
      if (env && env.go) await env.go('station')
      return score
    }

    /* =========================================================
       🩹 응급 상황 알아차리기
       ========================================================= */
    const AID = [
      {
        id: 'heat', icon: '🥵', title: '더운 날 산책에서 돌아온 직후',
        stage: () => { dog.setPose('down', 'happy').lookAt(null); emo('💦', { particles: false }) },
        sign: '{name:이/가} 혀를 길게 빼고 아주 심하게 헥헥거려요. 침을 많이 흘리고, 부르는 소리에도 비틀거리며 힘이 없어요',
        q1: [
          { ok: true, text: '열사병이 의심되는 위험 신호다', tip: '심한 헐떡임·침 흘림·처짐·비틀거림·구토는 열사병 신호일 수 있어요. 아주 위험할 수 있어요.' },
          { text: '신나게 놀아서 그런 거니 괜찮다', tip: '놀고 난 헐떡임과 달리, 힘이 없고 비틀거리면 위험 신호예요.' },
          { text: '졸려서 그런다', tip: '처지고 비틀거리는 건 졸림이 아니라 몸이 보내는 위험 신호일 수 있어요.' },
        ],
        q2: [
          { ok: true, text: '서늘한 그늘로 옮겨 미지근한(차갑지 않은) 물로 몸을 적시고, 바로 동물병원에 연락해 이동한다', tip: '얼음물처럼 너무 차가운 물은 오히려 좋지 않아요. 식히는 건 병원 가는 동안의 응급 대처예요. 꼭 진료를 받아요.' },
          { text: '얼음물에 몸을 푹 담근다', tip: '너무 차가운 물은 혈관을 좁혀 오히려 열이 빠지기 어렵게 할 수 있어요. 미지근한 물로!' },
          { text: '좀 쉬면 나아지겠지, 지켜본다', tip: '열사병은 빨리 나빠질 수 있어요. 식히면서 바로 병원으로!' },
        ],
      },
      {
        id: 'sneeze', icon: '😤', title: '거실에서 놀다가',
        stage: () => { dog.setPose('stand', 'curious').lookAt(null); sfx.growl() },
        sign: '{name:이/가} 갑자기 "컥컥, 킁킁!" 하고 코로 공기를 세게 들이마셔요. 그래도 숨은 쉬고 있고, 잠시 뒤 아무 일 없었다는 듯 멈춰요',
        q1: [
          { ok: true, text: '역재채기 같다. 숨을 쉬고 있으니 차분히 지켜보고, 자주 반복되면 진료를 받는다', tip: '역재채기는 소리는 무섭지만 숨은 쉬어요. 대개 금방 멈춰요. 자주 반복되거나 오래가면 병원에 가요.' },
          { text: '질식이다! 등을 세게 두드린다', tip: '숨을 쉬고 있다면 질식이 아니에요. 질식은 숨을 못 쉬고 입을 앞발로 긁으며 괴로워해요.' },
          { text: '손가락을 목 깊숙이 넣어 본다', tip: '숨을 쉬는데 손을 넣으면 다치거나 물릴 수 있어요.' },
        ],
      },
      {
        id: 'choke', icon: '😵', title: '장난감을 물고 놀다가',
        stage: () => { dog.setPose('crouch', 'anxious').lookAt(null); emo('❗', { particles: false }) },
        sign: '{name:이/가} 앞발로 입을 마구 긁고, 숨을 쉬지 못하는 것처럼 괴로워해요. 소리도 거의 나지 않아요',
        q1: [
          { ok: true, text: '질식 신호! 바로 동물병원에 전화해 지시를 받으며 이동한다. 입을 볼 땐 물릴 수 있으니 조심', tip: '숨을 못 쉬면 아주 급해요. 바로 병원에 연락하세요. 괴로운 강아지는 사랑하는 보호자도 물 수 있어요.' },
          { text: '역재채기니까 기다린다', tip: '역재채기는 숨을 쉬어요. 숨을 못 쉬고 입을 긁으면 질식 신호예요.' },
          { text: '손가락을 목 깊숙이 넣어 억지로 꺼낸다', tip: '보이지 않는 물건을 손으로 더듬으면 더 깊이 밀어 넣거나 물릴 수 있어요. 바로 병원에 연락해요.' },
        ],
      },
      {
        id: 'poison', icon: '🍫', title: '식탁 아래에서',
        stage: () => { dog.setPose('eat', 'happy').lookAt(null); emo('🍫', { particles: false }) },
        sign: '{name:이/가} 식탁에서 떨어진 초콜릿 포장지를 핥고 있어요. 얼마나 먹었는지 모르겠어요',
        q1: [
          { ok: true, text: '무엇을·얼마나·언제 먹었는지 확인해 포장지를 챙기고, 바로 동물병원에 연락한다. 시키지 않으면 억지로 토하게 하지 않는다', tip: '초콜릿은 강아지에게 위험해요. 몸무게·먹은 양에 따라 달라서 병원의 판단이 필요해요. 억지로 토하게 하면 더 다칠 수 있어요.' },
          { text: '소금물을 먹여 토하게 한다', tip: '소금물은 강아지에게 아주 위험할 수 있어요. 토하게 할지는 수의사가 정해요.' },
          { text: '괜찮아 보이니 지켜본다', tip: '증상은 몇 시간 뒤에 나타날 수 있어요. 먹은 걸 알았다면 바로 연락해요.' },
        ],
      },
    ]
    async function firstaid(env) {
      await line('🩹 응급 상황 알아차리기: 응급처치는 병원을 대신하는 게 아니라, 병원에 가기 전까지 할 수 있는 일이에요. 가장 중요한 건 "빨리 알아차리고, 바로 연락하고 가기"예요. (여기 내용은 일반적인 안내예요. 실제로는 수의사의 지시를 따라 주세요.)')
      const pl = W.player
      let score = 0, total = 0
      const list = AID.slice()
      if (env && env.season === 'summer') list.unshift(list.splice(0, 1)[0]) // 여름엔 열사병부터
      for (const a of list) {
        const p = V(pl.pos.x - Math.sin(pl.yaw) * 1.0, pl.pos.z - Math.cos(pl.yaw) * 1.0)
        if (W.free(p.x, p.z, 0.2)) dog.place(p.x, p.z, 0).faceTo(pl.pos, true)
        a.stage()
        await wait(0.5)
        const o = await ask(`${a.icon} ${a.title}: ${a.sign}`, a.q1)
        total++; if (o.ok) score++
        if (a.q2) { const o2 = await ask(`${a.icon} 그럼 지금 바로 할 일은?`, a.q2); total++; if (o2.ok) score++ }
        dog.setPose('sit', 'calm')
      }
      const s = S()
      s.aid = { best: Math.max((s.aid && s.aid.best) || 0, score), total }
      save()
      fun('firstaid')
      if (env && env.go) await env.go('vet')
      await line(`🩺 ${score}/${total}개 알아차렸어요. ${score === total ? '빨리 알아보고 바로 연락해 주시면 저희가 훨씬 빨리 도울 수 있어요.' : '헷갈렸던 건 다시 봐 둬요. 숨을 쉬는지, 힘이 없는지, 무엇을 먹었는지가 가장 중요한 단서예요.'} 동네 동물병원과 밤에 여는 응급 병원 전화번호를 미리 저장해 두세요.`, 'vet')
      return score
    }

    /* =========================================================
       🎒 재난 대비: 비상 가방 · 화재 대피 연습
       ========================================================= */
    async function gobag() {
      const s = S()
      const order = R.GO_BAG.slice().sort((a, b) => ((a.id.charCodeAt(0) * 13) % 7) - ((b.id.charCodeAt(0) * 13) % 7))
      const picked = []
      await line('🎒 재난이 나면 챙길 시간이 없어요. 강아지 비상 가방을 미리 꾸려 현관 근처에 둬요. 꼭 필요한 것만 골라 담아 보세요. (방수 가방이 좋아요)')
      W.placePlayer(V(0.4, -3.4), V3(-1.05, 0.2, -5.0))
      dog.place(0.1, -4.1, Math.PI).setPose('sit', 'curious').lookAt(W.fpCam)
      for (;;) {
        const nextNeed = order.find((x) => x.need && !picked.includes(x.id))
        panel('🎒 비상 가방 꾸리기', `<div class="sk-fb">담은 것 ${picked.length}개 · 필요한 것만, 너무 무겁지 않게</div><div class="sk-btns bag">${order.map((x) => btn('it-' + x.id, `${x.icon} ${x.label}`, picked.includes(x.id) ? 'on' : '')).join('')}${btn('done', '✅ 다 담았어요', 'big')}</div>`, nextNeed ? 'tap:it-' + nextNeed.id : 'tap:done')
        const c = await tap()
        if (c === 'done') break
        const id = c.slice(3)
        const i = picked.indexOf(id)
        if (i >= 0) picked.splice(i, 1); else picked.push(id)
        sfx.pop()
      }
      closePanel()
      const r = R.bagScore(picked)
      s.gobag = { ok: r.ok, hit: r.hit, at: Date.now() }
      goBag.visible = true
      save()
      fun('gobag')
      ;(r.ok ? sfx.good : sfx.bad)()
      const miss = r.missing.map((id) => R.GO_BAG.find((x) => x.id === id).label)
      await line(`🎒 필요한 것 ${r.hit}/${r.need}개${r.extra ? ` · 무거운 짐 ${r.extra}개` : ''}. ${r.ok ? '완벽해요! 현관 옆에 두었어요.' : `${miss.length ? `빠진 것: ${miss.join(', ')}. ` : ''}${r.extra ? '큰 침대·장난감 상자는 대피할 때 짐이 돼요. ' : ''}`} 보호자와 함께 찍은 사진은 헤어졌을 때 내 강아지임을 보여 줄 수 있어요. 사료·물·약은 몇 달마다 유통기한을 확인해 바꿔 줘요.`)
      return r.hit
    }
    let alarmT = null
    function alarm(on) {
      clearInterval(alarmT)
      alarmT = null
      app.classList.toggle('alarm', on)
      if (on) { sfx.alarm(); alarmT = setInterval(() => sfx.alarm(), 900) }
    }
    async function evac() {
      const s = S()
      await line('🚨 화재 대피 연습이에요. 실제 상황처럼 차분하게! 연습해 둔 만큼 빨라져요. (골든타임 120초 안에 밖으로)')
      const ready = s.carrier && s.carrier.best >= 4
      const bag = s.gobag && s.gobag.hit >= 4
      let t = 0
      const bar = () => `<div class="ev-time"><i style="width:${Math.max(0, 100 - (t / 120) * 100)}%"></i><b>${Math.max(0, 120 - t)}초 남음</b></div>`
      W.placePlayer(V(1.2, 1.8), V3(-3.8, 0.3, -1.0))
      showCarrier(CARRIER_AT, -Math.PI / 2, true)
      dog.place(-3.7, -1.05, Math.PI / 2).setPose('crouch', 'anxious').lookAt(null)
      alarm(true)
      dog.bark(2)
      const STEPS = [
        { q: '경보가 울리자 {name:이/가} 소파 옆으로 숨었어요', ok: 'house', opts: [['house', '🧳 연습한 "하우스" 신호 + 간식으로 이동장에 들어가게'], ['chase', '🏃 쫓아가서 붙잡는다'], ['leave', '🚪 강아지는 두고 나 먼저 나간다']], cost: { house: ready ? 10 : 25, chase: 40, leave: 60 } },
        { q: '나갈 때 무엇을 들고 갈까요?', ok: 'bag', opts: [['bag', `🎒 현관 옆 비상 가방${bag ? '' : ' (아직 안 꾸렸어요)'}`], ['pack', '🧺 지금 하나하나 챙긴다'], ['none', '🙌 아무것도 안 들고 간다']], cost: { bag: bag ? 5 : 25, pack: 40, none: 10 } },
        { q: '복도로 나왔어요. 어디로 내려갈까요?', ok: 'stairs', opts: [['elev', '🛗 엘리베이터가 빠르니 엘리베이터'], ['stairs', '🪜 계단으로 (나오며 현관문은 닫기)'], ['wait', '⏳ 집 안에서 상황을 지켜본다']], cost: { stairs: 20, elev: 45, wait: 50 } },
        { q: '밖으로 나왔어요! 이제 어디에서 지낼까요?', ok: 'plan', opts: [['plan', '📍 미리 알아 둔 반려동물과 함께 갈 수 있는 곳(친척 집·동반 숙소)'], ['shelter', '🏫 가장 가까운 대피소에 그냥 간다'], ['car', '🚗 강아지는 차 안에 두고 혼자 대피소로']], cost: { plan: 10, shelter: 25, car: 35 } },
      ]
      const TIPS = {
        chase: '쫓으면 더 숨어요. 평소 이동장을 "좋은 곳"으로 연습해 두면 신호 하나로 들어가요.',
        leave: '강아지를 두고 나오면 안 돼요. 다만 내가 위험해질 만큼 찾아 헤매지는 말고, 소방대원에게 알려 주세요.',
        pack: '불이 나면 챙길 시간이 없어요. 미리 꾸린 비상 가방이 필요한 이유예요.',
        none: '몸만 빠져나와도 다행이지만, 사료·물·약이 없으면 대피 뒤가 힘들어요.',
        elev: '불이 났을 때는 엘리베이터를 타지 않아요. 멈추거나 연기가 들어올 수 있어요.',
        wait: '연기는 금방 퍼져요. 경보가 울리면 바로 나가요.',
        shelter: '대피소가 반려동물을 받지 않을 수도 있어요. 함께 갈 수 있는 곳을 미리 알아 둬요.',
        car: '차 안은 금방 뜨거워지거나 추워져서 위험해요.',
      }
      let good = 0
      for (let i = 0; i < STEPS.length; i++) {
        const st = STEPS[i]
        panel('🚨 대피 연습', `${bar()}<div class="sk-fb">${esc(F(st.q))}</div><div class="sk-btns">${st.opts.map(([id, l], k) => btn(id, `${l} <kbd>${k + 1}</kbd>`)).join('')}</div>`, 'tap:' + st.ok)
        const c = await tap()
        t += st.cost[c]
        closePanel()
        if (c === st.ok) {
          good++
          sfx.ok()
          if (i === 0) {
            dog.setPose('stand', 'anxious')
            await hold(dog.moveTo(V(CARRIER_AT.x, CARRIER_AT.z + 0.4), { max: ready ? 2.2 : 1.2, face: CARRIER_AT }))
            dogIn(false); sfx.latch()
            if (!ready) await line('🧳 이동장이 낯설어서 한참 걸렸어요. 평소 이동장 훈련을 해 두면 훨씬 빨라요.')
          }
          if (i === 1 && bag) goBag.visible = false
        } else {
          sfx.bad()
          await line('❌ ' + TIPS[c])
          if (i === 0) { dog.setPose('stand', 'anxious'); await hold(dog.moveTo(V(CARRIER_AT.x, CARRIER_AT.z + 0.4), { max: 1.2, face: CARRIER_AT })); dogIn(false); sfx.latch() }
        }
        if (i === 1) {
          await U.wipe(null, () => {
            W.doorHinge.rotation.y = -1.72
            W.placePlayer(V(0.6, -8.2), V3(-1.4, 0.3, -9.0))
            showCarrier(V(-0.6, -8.4), 0, false)
            dogIn(false)
          })
        }
      }
      alarm(false)
      const sec = Math.min(t, 999)
      const grade = sec <= 60 ? '🥇 아주 빨라요' : sec <= 100 ? '🥈 잘했어요' : '🔁 다시 연습해요'
      s.evac = { best: Math.min((s.evac && s.evac.best) || 999, sec), last: sec, good }
      save()
      fun('evac')
      await line(`🚨 대피 완료! 걸린 시간(게임 속) ${sec}초 · ${grade}. 대피 중 헤어질 수 있으니 연락처를 적은 인식표를 달고, 동물등록(마이크로칩)과 내 연락처가 최신인지 확인해 둬요. 가족과 대피 계획을 정하고 1년에 한두 번 연습해요.`)
      await U.wipe(null, () => {
        W.doorHinge.rotation.y = 0
        carrier.visible = false
        if (ctx.goLiving) ctx.goLiving()
        goBag.visible = !!(s.gobag)
      })
      return sec
    }

    /* =========================================================
       🤝 협력 케어: 턱 받침
       ========================================================= */
    const CARE = [
      { id: 'brush', icon: '🪮', label: '빗질', need: 2 },
      { id: 'ear', icon: '👂', label: '귀 살펴보기', need: 2 },
      { id: 'teeth', icon: '🪥', label: '양치', need: 3 },
      { id: 'nail', icon: '✂️', label: '발톱 한 개씩 깎기', need: 3 },
    ]
    async function coop() {
      const s = S()
      await line('🤝 협력 케어: {name:이/가} 수건 받침에 턱을 올리면 "준비됐어요"라는 뜻이에요. 턱을 올리고 있을 때만 한 단계 진행하고 간식! 고개를 들면 "잠깐만요"이니 바로 멈춰요. 이렇게 하면 강아지가 스스로 케어에 참여해요.')
      chinRest.visible = true
      W.placePlayer(V(0.45, 1.75), V3(-0.35, 0.15, 1.1))
      dog.place(-0.35, 0.75, 0).setPose('down', 'calm').lookAt(W.fpCam)
      const k = (HG.data.BREEDS[s.dog.breed] || {}).sens || 1
      let stress = 0.4 * k, forced = 0, respected = 0, rounds = 0
      const done = []
      for (const c of CARE) {
        let prog = 0, tries = 0, lastForced = false
        while (prog < c.need && tries < 9) {
          tries++; rounds++
          const pUp = Math.min(0.8, 0.12 + stress * 0.12 + (c.id === 'nail' ? 0.12 : 0))
          const up = lastForced || (tries === 2 && (c.id === 'teeth' || c.id === 'nail')) || (tries > 2 && rnd() < pUp) // 칫솔·발톱깎이가 처음 닿을 땐 한 번은 고개를 든다
          if (up) { dog.setPose('sit', 'anxious').lookAt(null); if (stress > 1.5) dog.lick() } else dog.setPose('down', 'calm').lookAt(W.fpCam)
          panel(`🤝 ${c.icon} ${c.label} ${prog}/${c.need}`, `<div class="sk-fb">${up ? '⚠️ 고개를 들었어요 — "잠깐만요"' : '🙂 턱을 받침에 올렸어요 — "준비됐어요"'}</div><div class="sk-dots">${Array.from({ length: c.need }, (_, i) => `<i class="${i < prog ? 'hit' : ''}"></i>`).join('')}</div><div class="sk-btns">${btn('go', `▶ 한 단계 + 간식 <kbd>Space</kbd>`, up ? '' : 'big')}${btn('pause', `⏸ 멈추고 기다리기 <kbd>P</kbd>`, up ? 'big' : '')}</div>`, up ? 'tap:pause' : 'tap:go')
          const a = await tap({ ' ': 'go', p: 'pause' })
          lastForced = false
          if (a === 'go' && !up) { prog++; stress = Math.max(0, stress - 0.1); hands.setPose('treat'); sfx.crunch(); emo('love', { particles: false }) }
          else if (a === 'go' && up) { forced++; stress += 1.2 * k; lastForced = true; sfx.bad(); emo('anxious'); dog.growl() }
          else if (up) { respected++; stress = Math.max(0, stress - 0.5); sfx.ok(); emo('comfy', { particles: false }) }
          else { stress = Math.max(0, stress - 0.1) }
          await wait(0.45)
          hands.setPose('rest')
        }
        if (prog >= c.need) done.push(c.id)
      }
      closePanel()
      chinRest.visible = false
      dog.setPose('sit', stress < 2 ? 'happy' : 'anxious').lookAt(W.fpCam)
      s.coop = { done, forced, respected, best: Math.max((s.coop && s.coop.best) || 0, done.length) }
      save()
      fun('coop')
      await line(`🤝 ${done.length}/${CARE.length}가지 케어 완료 · "잠깐만요"를 지켜 준 횟수 ${respected}번${forced ? ` · 고개를 들었는데 계속한 횟수 ${forced}번` : ''}. ${forced ? '고개를 들었을 때 계속하면 받침에 턱을 올리는 걸 망설이게 돼요. 멈추고 기다리면 다시 스스로 올려요.' : '완벽해요! 멈춰 준다는 믿음이 생기면 발톱 깎기도 무섭지 않은 일이 돼요.'}`)
      return done.length
    }

    /* =========================================================
       ⚖️ 체형 점수 · 급여 관리
       ========================================================= */
    const BCS_TXT = {
      thin: { rib: '갈비뼈가 손에 바로 걸리고 눈으로도 보여요', waist: '위에서 보면 허리가 아주 깊게 들어가요', tuck: '옆에서 보면 배가 확 올라가 있어요' },
      ideal: { rib: '얇은 지방 아래로 갈비뼈가 쉽게 만져져요', waist: '위에서 보면 갈비뼈 뒤로 허리가 들어가요', tuck: '옆에서 보면 배가 살짝 올라가요' },
      over: { rib: '꾹 눌러야 갈비뼈가 겨우 만져져요', waist: '위에서 보면 허리가 거의 안 보여요', tuck: '옆에서 보면 배 라인이 거의 일자예요' },
      obese: { rib: '두꺼운 지방 때문에 갈비뼈가 잘 안 만져져요', waist: '위에서 보면 허리 없이 둥글게 퍼져요', tuck: '옆에서 보면 배가 아래로 처져요' },
    }
    const groupOf = (b) => (b <= 3 ? 'thin' : b <= 5 ? 'ideal' : b <= 7 ? 'over' : 'obese')
    async function bcs() {
      const s = S()
      const b = bodyInit()
      applyBody()
      const score = R.bcsOf(b.girth)
      const g = groupOf(score)
      await line('⚖️ 체형 점수(BCS) 매기기: 몸무게만 보지 말고 손과 눈으로 확인해요. 연구에 따르면 보호자 절반 정도만 자기 강아지 체형을 맞게 평가했고, 틀린 사람 대부분은 실제보다 날씬하게 봤대요.', 'vet')
      dog.place(VET.x - 0.9, VET.z + 1.2, Math.PI / 2).setPose('stand', 'calm')
      const looks = []
      for (const [id, label] of [['rib', '🤲 갈비뼈 만져 보기'], ['waist', '👀 위에서 허리 보기'], ['tuck', '📐 옆에서 배 라인 보기']]) {
        panel('⚖️ 체형 확인', `<div class="sk-fb">${looks.map((l) => '✔ ' + esc(l)).join('<br>') || '세 가지를 차례로 확인해요'}</div><div class="sk-btns">${btn(id, label + ' <kbd>1</kbd>', 'big')}</div>`, 'tap:' + id)
        await tap()
        if (id === 'rib') { hands.reach(dog.root.position.clone().setY(0.3 * (dog.size || 1)), 'pet'); hands.pet(true); await wait(0.6); hands.pet(false); hands.setPose('rest') }
        if (id === 'waist') W.lookAt(dog.root.position.clone().setY(0.1), false)
        looks.push(BCS_TXT[g][id])
        sfx.tick()
      }
      closePanel()
      const o = await ask(`⚖️ ${looks.join(' · ')}. {name}의 체형은?`, [
        { id: 'thin', ok: g === 'thin', text: '마른 편 (1~3점)' },
        { id: 'ideal', ok: g === 'ideal', text: '이상적 (4~5점)' },
        { id: 'over', ok: g === 'over', text: '과체중 (6~7점)' },
        { id: 'obese', ok: g === 'obese', text: '비만 (8~9점)' },
      ], 'vet')
      const kg = R.dogKg(s.dog.breed, age(), b.girth)
      b.log = (b.log || []).concat([{ t: Date.now(), kg, bcs: score }]).slice(-12)
      b.checked = (b.checked || 0) + 1
      b.right = (b.right || 0) + (o.ok ? 1 : 0)
      save()
      fun('bcs')
      const bud = R.treatBudget(kg)
      await line(`⚖️ ${o.ok ? '정확해요!' : `실제로는 ${R.bcsLabel(score)}이에요.`} BCS ${score}/9 · 몸무게 ${kg}kg. 하루 필요 열량은 대략 ${R.dailyKcal(kg)}kcal, 간식은 그중 10%인 ${bud}kcal 이내가 좋아요(훈련용 작은 간식 하나 ≈ 5kcal). ${score >= 6 ? '집에서 🍚 급여 관리를 해 봐요. 목표 체중과 속도는 수의사와 정해요.' : '지금 체형을 잘 지켜 주세요.'}`, 'vet')
      return score
    }
    const PLANS = [
      { id: 'good', ok: true, text: '간식은 하루 예산 안에서, 훈련 간식을 쓴 날은 밥에서 조금 덜기 + 매일 냄새 산책', ratio: 0.8, active: true, tip: '천천히, 꾸준히! 갑자기 줄이기보다 간식 관리와 운동으로 조금씩 바꿔요.' },
      { id: 'beg', text: '조를 때마다 간식 한 개씩 더 주기 (불쌍하니까)', ratio: 2.4, active: false, tip: '조를 때 주면 조르기도 늘고, 살도 쪄요. 간식은 훈련과 칭찬에 써요.' },
      { id: 'crash', text: '빨리 빼게 밥을 반으로 확 줄이고 간식은 완전히 끊기', ratio: 0, active: false, crash: true, tip: '갑자기 너무 많이 줄이면 건강에 좋지 않고 강아지도 괴로워요. 수의사와 목표 체중·속도를 정해요.' },
    ]
    async function diet() {
      const s = S()
      const b = bodyInit()
      const kg = R.dogKg(s.dog.breed, age(), b.girth)
      const bud = R.treatBudget(kg)
      const before = b.girth
      await line(`🍚 급여 관리: {name}(약 ${kg}kg · BCS ${R.bcsOf(b.girth)})의 하루 간식 예산은 약 ${bud}kcal예요. 오늘 준 간식 ${b.treat}kcal. 일주일 동안 어떻게 먹일까요?`)
      dog.place(-0.35, 0.75, 0).faceTo(W.player.pos, true).setPose('sit', 'excited').lookAt(W.fpCam)
      const o = await ask('🍚 일주일 급여 계획', PLANS)
      let g = b.girth
      for (let d = 0; d < 7; d++) {
        g = o.crash ? Math.max(0.85, g - 0.04) : R.dietDay(g, bud * o.ratio, bud, o.active)
      }
      const g0 = b.girth
      b.girth = g
      await hold(W.tween(1.4, (t) => dog.setGirth(g0 + (g - g0) * t)))
      dog.setGirth(g)
      b.plan = o.id
      save()
      fun('diet')
      const a = R.bcsOf(before), z = R.bcsOf(g)
      emo(o.ok ? 'love' : 'anxious')
      await line(`📅 일주일 뒤: BCS ${a} → ${z} (${R.bcsLabel(z)}). ${o.crash ? '숫자는 줄었지만 기운이 없어요. 급하게 굶기는 건 위험해요.' : z < a ? '몸이 가벼워져서 산책 발걸음도 경쾌해요!' : z > a ? '몸통이 더 동그래졌어요… 관절과 심장에 부담이 돼요.' : '체형을 잘 지키고 있어요.'} ⚖️ 동물병원에서 체형을 다시 확인해 볼 수 있어요.`)
      return z
    }

    /* =========================================================
       🏥 동물병원 건강검진 (진찰받기)
       ========================================================= */
    const Vt = (x, z) => V(VET.x + x, VET.z + z)
    const EXAM = [
      { id: 'scale', icon: '⚖️', label: '체중 재기', go: async () => {
        dog.root.position.y = 0; dog.setPose('stand', 'curious')
        await hold(dog.moveTo(Vt(-1.9, 0.4), { max: 0.8 })); dog.setPose('sit', 'calm')
        const s = S(), kg = R.dogKg(s.dog.breed, age(), (s.body && s.body.girth) || 1)
        // 숫자가 올라가다 멈춘다
        if (W.vetScale) await hold(W.tween(0.8, (t) => W.vetScale((kg * t).toFixed(1) + 'kg')))
        sfx.ok()
      } },
      { id: 'steth', icon: '🩺', label: '심장·폐 소리 듣기', go: async (v) => { dog.place(VET.x + 0.9, VET.z - 1.2, Math.PI / 2); dog.root.position.y = 0.86; dog.setPose('stand', 'calm'); if (v) { v.walkTo(Vt(1.6, -1.2), { max: 0.7 }); v.lookAt(dog.head) } await wait(0.5); sfx.heart(); await wait(1.0) } },
      { id: 'eye', icon: '👁', label: '눈·귀 들여다보기', go: async (v) => { if (v) v.setPose('palm'); dog.lookAt(v ? v.head : null); await wait(0.8) } },
      { id: 'mouth', icon: '🦷', label: '입 벌려 이빨 보기', go: async () => { dog.setPose('stand', 'calm'); dog.jaw.rotation.x = 0.3; await wait(0.8); dog.jaw.rotation.x = 0 } },
      { id: 'belly', icon: '🤲', label: '배·다리 관절 만져 보기', go: async (v) => { if (v) v.setPose('reach'); await wait(0.8) } },
      { id: 'shot', icon: '💉', label: '예방접종 주사', go: async (v) => { if (v) v.setPose('palm'); await wait(0.4); emo('❗', { particles: false }); await wait(0.5) } },
    ]
    async function vetexam() {
      const s = S()
      const b = bodyInit()
      const v = ctx.town && ctx.town.vet
      const practiced = s.vet && s.vet.best >= 3 // 🩺 진료대 연습을 해 두었나
      const k = (HG.data.BREEDS[s.dog.breed] || {}).sens || 1
      let stress = (practiced ? 0.4 : 1.4) * k, gentle = 0, forced = 0, skipped = 0
      W.placePlayer(Vt(-0.6, 2.6), new T.Vector3(VET.x + 0.2, 1.15, VET.z - 1.2))
      if (W.vetScale) W.vetScale('0.0kg')
      leash.detach() // 진료실 안에서는 리드줄을 풀고 곁에 있는다
      hands.setPose('rest')
      dog.place(VET.x - 1.5, VET.z + 1.0, Math.PI / 2).setPose('sit', practiced ? 'calm' : 'anxious') // 체중계 옆, 화면 왼쪽에서 기다린다
      if (v) v.show(true).place(VET.x + 2.0, VET.z - 1.3, -Math.PI / 2).setPose('idle').setMood('warm')
      await line(`🏥 오늘은 1년에 한 번 하는 건강검진 날이에요. ${practiced ? '진료대 연습을 해 둔 덕분에 {name:이/가} 진료실 냄새에도 꼬리를 살랑거려요.' : '{name:이/가} 진료실 냄새에 몸을 낮추고 떨어요. 평소 🩺 진료대 연습을 해 두면 훨씬 편해져요.'}`, 'vet')
      // 문진: 집에서의 모습은 보호자만 안다
      let score = 0
      const q1 = await ask('🩺 "요즘 집에서는 어땠어요?" 어떻게 대답할까요?', [
        { ok: true, text: '밥·물 먹는 양, 배변, 산책 때 모습이 언제부터 어떻게 달라졌는지 말하고, 찍어 둔 사진·영상도 보여 준다', tip: '집에서의 모습은 보호자만 알아요. "언제부터, 얼마나 자주"를 말해 주면 진찰에 큰 도움이 돼요.' },
        { text: '"괜찮아요, 별일 없어요" 하고 넘어간다', tip: '사소해 보이는 변화도 중요한 단서일 수 있어요. 메모해 두었다가 말해 주세요.' },
        { text: '인터넷에서 찾아본 병 이름부터 말한다', tip: '병 이름보다 본 그대로(무엇을, 언제부터, 얼마나 자주)를 말하는 게 정확해요.' },
      ], 'vet')
      if (q1.ok) score++
      const q2 = await ask('🦻 "혹시 귀를 긁거나 머리를 자주 털진 않아요?"', [
        { ok: true, text: '"네, 며칠 전부터 오른쪽 귀를 자주 긁어요"라고 본 그대로 말한다', tip: '좋아요! 구체적으로 말해 주시면 어디를 자세히 볼지 알 수 있어요.' },
        { text: '혼날까 봐 "아니요"라고 한다', tip: '숨길 필요 없어요. 보호자 탓이 아니라, 함께 원인을 찾는 거예요.' },
        { text: '잘 모르니 대답하지 않는다', tip: '모르면 "잘 못 봤어요"라고 말해도 돼요. 다음부터 지켜보면 돼요.' },
      ], 'vet')
      const earTold = q2.ok
      if (q2.ok) score++
      // 진찰: 수의사가 볼 때 보호자는 간식으로 집중시키고 부드럽게 곁에 있어 준다
      const done = []
      for (const st of EXAM) {
        const lv = R.ladderLevel(stress)
        panel(`🏥 ${st.icon} ${st.label}`, `<div class="sk-fb">지금 {name}: ${R.LADDER[lv].icon} ${esc(R.LADDER[lv].label)} · 수의사가 ${esc(st.label)}를 해요. 어떻게 도울까요?</div><div class="sk-dots">${EXAM.map((x) => `<i class="${done.includes(x.id) ? 'hit' : ''}"></i>`).join('')}</div><div class="sk-btns">${btn('treat', '🦴 간식으로 집중시키고 부드럽게 곁에 있기 <kbd>1</kbd>', 'big')}${btn('hold', '💪 움직이지 못하게 꽉 누르기 <kbd>2</kbd>')}${btn('away', '🙈 무서워하니 이번 검사는 빼 달라고 하기 <kbd>3</kbd>')}</div>`.replace('{name}', esc(F('{name}'))), 'tap:treat')
        const c = await tap()
        closePanel()
        if (c === 'away') { skipped++; sfx.bad(); await line(`🩺 ${st.label}를 건너뛰었어요. 무서워하면 잠깐 쉬었다가 다시 해도 괜찮아요. 꼭 필요한 검사는 미루기보다 천천히 해요.`, 'vet'); continue }
        if (c === 'hold') { forced++; stress += 1.6 * k; sfx.bad(); emo('anxious'); dog.growl() } else { gentle++; stress = Math.max(0, stress - 0.35); hands.setPose('treat'); sfx.crunch(); emo('love', { particles: false }) }
        await st.go(v)
        hands.setPose('rest')
        if (R.ladderLevel(stress) >= 3) { dog.setPose('crouch', 'anxious'); dog.lick() }
        done.push(st.id)
        await wait(0.3)
      }
      if (v) v.setPose('idle').lookAt(null)
      if (W.vetScale) W.vetScale('0.0kg')
      hands.setPose('leash')
      leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 1.6)
      dog.root.position.y = 0
      dog.place(VET.x - 0.9, VET.z + 1.2, Math.PI).setPose('sit', stress < 2.5 ? 'happy' : 'anxious').lookAt(W.fpCam)
      // 진찰 결과 (게임 속 상태로 만든다)
      const kg = R.dogKg(s.dog.breed, age(), b.girth)
      const bcsN = R.bcsOf(b.girth)
      const teethOk = s.coop && s.coop.done && s.coop.done.includes('teeth')
      const senior = age() === 'senior'
      const has = (id) => done.includes(id)
      const rows = [
        ['⚖️ 체중', has('scale') ? `${kg}kg · BCS ${bcsN} (${R.bcsLabel(bcsN)})${bcsN >= 6 ? ' → 간식을 하루 열량의 10% 안으로' : ''}` : '다음에 재기'],
        ['🩺 심장·폐', has('steth') ? '깨끗한 소리, 정상이에요' : '다음에 듣기'],
        ['👁 눈', has('eye') ? '맑아요' : '다음에 보기'],
        ['👂 귀', has('eye') ? `오른쪽 귀 안쪽이 조금 빨개요 → 귀 세정제 처방, 1주 뒤 다시 보기${earTold ? ' (말씀해 주셔서 바로 찾았어요)' : ''}` : '다음에 보기'],
        ['🦷 이빨', has('mouth') ? (teethOk ? '깨끗해요! 양치 연습 덕분이에요' : '어금니에 치석이 조금 → 🤝 협력 케어로 양치 연습') : '다음에 보기'],
        ['🦴 관절', has('belly') ? (senior ? '뒷다리가 살짝 뻣뻣해요 → 미끄럼 방지 매트, 6개월 뒤 다시 검진' : '튼튼해요') : '다음에 보기'],
        ['💉 예방접종', has('shot') ? '완료 → 오늘은 목욕·심한 운동을 쉬고, 붓기·구토·기운 없음이 보이면 바로 연락' : '다음에 맞기'],
      ]
      score += gentle
      const max = 2 + EXAM.length
      const next = senior ? '6개월 뒤' : '1년 뒤'
      const rec = { t: Date.now(), kg, bcs: bcsN, score, max, forced, skipped, calm: stress < 2.5 }
      s.checkups = (s.checkups || []).concat([rec]).slice(-10)
      save()
      fun('vetexam')
      sfx.fanfare()
      const d = new Date()
      const p = U.showPanel('grade-card great health-view', `<div class="gc-head">📘 ${esc(F('{name}'))}의 건강 수첩</div>
        <p class="rp-sub">${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. 건강검진 · 다음 검진 ${next}</p>
        <ul class="hv-list">${rows.map(([a, t]) => `<li><b>${a}</b><span>${esc(t)}</span></li>`).join('')}</ul>
        <p class="rp-fun">🐾 진찰 점수 ${score}/${max}${forced ? ` · 꽉 누른 횟수 ${forced}번` : ''}${skipped ? ` · 건너뛴 검사 ${skipped}개` : ''}</p>
        <p class="rp-note">게임 속 진찰 결과예요. 실제 건강 상태는 꼭 동물병원에서 확인해 주세요. 나이 든 강아지는 더 자주(보통 6개월마다) 검진을 권해요.</p>
        <button type="button" class="btn btn-honey" data-cert="close">닫기</button>`)
      await U.gate((ok) => { p.onclick = (e) => { if (e.target.closest('[data-cert=close]')) { p.onclick = null; ok() } } })
      U.hidePanel()
      await line(forced ? '🩺 꽉 누르면 다음 진료가 더 무서워져요. 간식과 칭찬으로 곁에 있어 주는 게 강아지에게 가장 큰 힘이에요.' : `🩺 ${stress < 2.5 ? '편안하게 잘 받았어요! 이렇게 좋은 기억이 쌓이면 병원이 무섭지 않아요.' : '조금 긴장했지만 잘 해냈어요. 평소 진료대 연습을 해 두면 더 편해져요.'} 수첩은 기록에 남겨 둘게요.`, 'vet')
      return score
    }

    /* ---------- 장소 · 버튼 ---------- */
    const PLACES = [{ id: 'station', icon: '🚉', label: '동네 기차역', sub: '반려견 동반 여행 · 승차 규정' }]
    const ACTIONS = {
      house: [
        { id: 'carrier', tab: 'train', icon: '🧳', label: '이동장 훈련', small: '여행·병원·대피 준비' },
        { id: 'coop', tab: 'train', icon: '🤝', label: '협력 케어', small: '턱 받침 · 발톱·양치' },
        { id: 'diet', tab: 'train', icon: '🍚', label: '급여 관리', small: '간식 예산 · 체형' },
        { id: 'firstaid', tab: 'learn', icon: '🩹', label: '응급 상황', small: '열사병·질식·중독' },
        { id: 'gobag', tab: 'learn', icon: '🎒', label: '비상 가방', small: '재난 대비' },
        { id: 'evac', tab: 'learn', icon: '🚨', label: '대피 연습', small: '화재 · 계단으로' },
      ],
      park: [{ id: 'firstaid', tab: 'learn', icon: '🩹', label: '응급 상황', small: '열사병·질식·중독' }],
      dogpark: [
        { id: 'rally', tab: 'train', icon: '🪧', label: '랠리 대회', small: '표지판 따라' },
        { id: 'nosetrial', tab: 'train', icon: '🏅', label: '노즈워크 대회', small: '알림 신호 읽기' },
        { id: 'agility', tab: 'train', icon: '🏃', label: '어질리티', small: '허들·터널' },
      ],
      vet: [{ id: 'vetexam', tab: 'train', icon: '🩺', label: '건강검진', small: '문진·진찰·접종' }, { id: 'bcs', tab: 'learn', icon: '⚖️', label: '체형 점수', small: 'BCS · 몸무게' }],
      station: [{ id: 'trip', tab: 'train', icon: '🚄', label: '여행 떠나기', small: '규정 · 객실 · 숙소' }],
    }
    function enter(id) {
      if (id === 'station') { enterStation(); return true }
      return false
    }
    function leave() {
      carrier.visible = false
      chinRest.visible = false
      rallyG.visible = false
      noseG.visible = false
      setBar(0.45)
      W.trainMoving = false
      alarm(false)
      const s = S()
      goBag.visible = !!(s && s.gobag && s.phase === 'done')
    }
    function badgesHTML() {
      const s = S()
      const sp = s.sports || {}
      const rib = (id) => (sp[id] ? R.sportRank(sp[id].best, sp[id].max).icon + ' ' + sp[id].best + '/' + sp[id].max : '')
      const b = s.body
      return [
        Object.keys(sp).length ? `<li>🏆 도그 스포츠 ${['rally', 'nose', 'agility'].filter((k) => sp[k]).map((k) => `${R.SPORTS[k].icon} ${rib(k)}`).join(' · ')}</li>` : '',
        s.carrier ? `<li>🧳 이동장 훈련 <b>${s.carrier.best}/${CSTEPS.length}단계</b></li>` : '',
        s.trips ? `<li>🚄 여행 <b>${s.trips.n}번</b> · 최고 ${s.trips.best}점</li>` : '',
        s.aid ? `<li>🩹 응급 상황 <b>${s.aid.best}/${s.aid.total}</b></li>` : '',
        s.gobag ? `<li>🎒 비상 가방 <b>${s.gobag.ok ? '완벽' : s.gobag.hit + '/6'}</b>${s.evac ? ` · 🚨 대피 ${s.evac.best}초` : ''}</li>` : s.evac ? `<li>🚨 대피 연습 <b>${s.evac.best}초</b></li>` : '',
        s.checkups && s.checkups.length ? `<li>📘 건강검진 <b>${s.checkups.length}번</b> · 최근 ${s.checkups[s.checkups.length - 1].score}/${s.checkups[s.checkups.length - 1].max}점</li>` : '',
        s.coop ? `<li>🤝 협력 케어 <b>${s.coop.best}/${CARE.length}</b></li>` : '',
        b && b.log && b.log.length ? `<li>⚖️ 체형 <b>BCS ${R.bcsOf(b.girth)}</b> · ${R.bcsLabel(R.bcsOf(b.girth))}</li>` : '',
      ].join('')
    }

    return {
      PLACES, ACTIONS, enter, leave, treat, applyBody, bodyInit, badgesHTML, carrier, station: ST,
      run: { rally, nosetrial, agility, carrier: carrierTrain, trip, firstaid, gobag, evac, coop, bcs, diet, vetexam },
      label: (id) => (PLACES.find((p) => p.id === id) || {}).label,
      _bars: bars,
    }
  }
})()
