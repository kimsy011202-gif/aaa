/* 더 깊은 마음 · 더 넓은 동네: 조사(Science 2022 견종·행동 연구 · Horowitz 냄새와 시간 · UCSD 사운드보드 연구 ·
   Dognition · 서울 반려견 순찰대 · 치료견 기준 · Penn Vet 워킹독 · 수면 연구 · Dog Aging Project)를 바탕으로 더한 9가지
   ① 🧬 견종보다 개성   : 강아지마다 다른 성격(rules.personaOf/traits). 🧠 성향 검사 5종 → 성향 유형 · 🧪 DNA 검사(믹스견)
   ② 👃 냄새 세계       : 냄새 자국이 색 연기로 보이고 시간이 지나면 옅어진다. 얼마나 지났는지·어디로 갔는지 읽기
   ③ 🗣 말하는 버튼     : 버튼에 단어를 가르치면 강아지가 스스로 눌러 요청한다(두 단어 조합까지)
   ④ 🚓 반려견 순찰대   : 선발 심사 → 밤 순찰(위험 요소 신고) → 어르신 말벗 산책. 🦺 순찰 조끼
   ⑤ 🏥 치료견 봉사     : 기본 소양 시험 → 요양원 · 소아 병동 · 도서관 책 읽기 방문. 지친 신호엔 멈추기
   ⑥ 🔎 구조견 아카데미 : 알림 신호 → 숨바꼭질(런어웨이) → 잔해 수색
   ⑦ 💤 꿈 모드         : 잠든 강아지가 오늘 한 일을 꿈으로 (상상이에요)
   ⑧ 🤝 동네 친구       : 이웃 강아지 5마리와 친밀도 · 놀이 약속 · 사회성 지수
   ⑨ 🕐 하루 24시간     : 아침 산책 → 출근(펫캠) → 귀가 → 저녁 → 잠 → 꿈
   #skill 패널의 data-want 'tap:<id>'는 지금 눌러야 할 [data-in=<id>] 버튼 (자동 테스트가 읽는다). */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit
  const { mesh, group, toon, box, cyl, sphere } = K
  const V = (x, z) => new T.Vector3(x, 0, z)
  const V3 = (x, y, z) => new T.Vector3(x, y, z)
  const $ = (id) => document.getElementById(id)

  HG.Deep = function (W, cast, ctx) {
    const { dog, hands, fx, guest, leash } = cast
    const { U, R, F, esc, hold, save, fun } = ctx
    const sfx = HG.sfx
    const S = () => ctx.getS()
    const sk = $('skill')
    const app = $('app')
    const emo = (k, o) => fx.emote(dog.emoteAnchor, k, o)
    const wait = (s) => hold(W.wait(s))
    const town = ctx.town
    const fam = ctx.family
    const DP = HG.Town.DOGPARK
    const VET = HG.Town.VET
    const D = (x, z) => V(DP.x + x, DP.z + z)
    const Vt = (x, z) => V(VET.x + x, VET.z + z)
    const BR = HG.data.BREEDS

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
    function panel(title, html, want = 'none') { sk.hidden = false; sk.innerHTML = `<div class="sk-title">${title}</div>${html}`; sk.dataset.want = want }
    function closePanel() { sk.hidden = true; sk.innerHTML = ''; sk.dataset.want = 'none'; sk.onclick = null }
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
        sk.onclick = (e) => { const b = e.target.closest('[data-in]'); if (b) fin(b.dataset.in) }
        document.addEventListener('keydown', kd)
      })
    }
    const btn = (id, label, cls = '') => `<button type="button" class="${cls}" data-in="${id}">${label}</button>`
    // 버튼 하나를 고르는 문제: opts = [[id, 라벨], ...], ok = 정답 id
    async function pickOne(title, fb, opts, ok) {
      panel(title, `<div class="sk-fb">${fb}</div><div class="sk-btns">${opts.map(([id, l], i) => btn(id, `${l} <kbd>${i + 1}</kbd>`)).join('')}</div>`, 'tap:' + ok)
      const c = await tap()
      closePanel()
      ;(c === ok ? sfx.ok : sfx.bad)()
      return c
    }
    async function bigPanel(cls, html) {
      const p = U.showPanel(`grade-card great mv-panel ${cls}`, html + '<button type="button" class="btn btn-honey" data-cert="close">닫기</button>')
      await U.gate((ok) => { p.onclick = (e) => { if (e.target.closest('[data-cert=close]')) { p.onclick = null; ok() } } })
      U.hidePanel()
    }
    const living = () => { if (ctx.goLiving) ctx.goLiving() }
    function front(dist = 0.9) {
      const pl = W.player
      const p = V(pl.pos.x - Math.sin(pl.yaw) * dist, pl.pos.z - Math.cos(pl.yaw) * dist)
      if (W.free(p.x, p.z, 0.2)) dog.place(p.x, p.z, 0).faceTo(pl.pos, true)
      return p
    }
    function rec(key, score, total, extra = {}) {
      const s = S(), old = s[key] || {}
      s[key] = { ...old, ...extra, best: Math.max(old.best || 0, score), last: score, total }
      save()
    }
    const speak = (text) => { try { if (window.speechSynthesis && !navigator.webdriver) { const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 1.05; u.pitch = 1.4; speechSynthesis.speak(u) } } catch (e) {} }

    /* =========================================================
       ① 🧬 견종보다 개성 · 🧠 성향 검사 · 🧪 DNA
       ========================================================= */
    function persona() {
      const s = S()
      if (!s.persona) { s.persona = R.personaOf(s.dog.name, s.dog.breed); save() }
      return s.persona
    }
    const bars = (p, known) => R.PERSONA_KEYS.map(([k, l, ic]) => `<div class="ps-row"><span>${ic} ${l}</span><div class="ps-bar"><i style="width:${known ? p[k] : 0}%"></i></div><b>${known ? p[k] : '?'}</b></div>`).join('')
    const GAMES = [
      { id: 'empathy', icon: '👀', label: '공감 · 눈맞춤', key: 'soc', run: async (p) => {
        dog.setPose('sit', 'calm').lookAt(W.fpCam)
        const sec = Math.round(2 + p.soc / 14)
        const c = await pickOne('🧠 공감 게임', `{name:이/가} 내 눈을 바라봐요… ${sec}초 동안 눈을 맞췄어요. 이건 무엇을 알려 줄까요?`.replace('{name:이/가}', esc(F('{name:이/가}'))), [['soc', '🤝 사람과 연결되려는 마음(사회성)'], ['energy', '⚡ 운동량'], ['nose', '👃 후각']], 'soc')
        return c === 'soc'
      } },
      { id: 'point', icon: '👉', label: '소통 · 손가락 따라가기', key: 'soc', run: async () => {
        const cups = [V(-0.9, 0.2), V(0.3, 0.2)]
        hands.setPose('palm')
        dog.setPose('stand', 'curious')
        await hold(dog.moveTo(cups[1], { max: 1.0 }))
        hands.setPose('rest')
        const c = await pickOne('🧠 소통 게임', '컵 두 개 중 오른쪽을 손가락으로 가리켰더니 {name:이/가} 오른쪽 컵으로 갔어요. 강아지는 사람의 손짓을 읽을 수 있을까요?'.replace('{name:이/가}', esc(F('{name:이/가}'))), [['yes', '🙆 네, 사람의 손짓·시선을 잘 읽어요'], ['no', '🙅 아니요, 우연이에요']], 'yes')
        return c === 'yes'
      } },
      { id: 'cunning', icon: '🙈', label: '꾀 · 안 볼 때 간식', key: 'indep', run: async (p) => {
        const sneaky = p.indep > 50
        dog.setPose('sit', 'calm').lookAt(W.fpCam)
        await line(`🙈 간식을 바닥에 두고 "기다려" 한 뒤 등을 돌렸어요… ${sneaky ? '살짝 돌아보니 {name:이/가} 간식 쪽으로 한 발짝 다가가 있어요!' : '돌아보니 {name:이/가} 그대로 기다리고 있어요.'}`)
        if (sneaky) dog.setPose('stand', 'curious')
        const c = await pickOne('🧠 꾀 게임', '이 행동은 무엇을 보여 줄까요?', [['indep', '🦁 스스로 판단하는 독립성(나쁜 게 아니에요)'], ['bad', '😠 버릇이 없다는 뜻']], 'indep')
        return c === 'indep'
      } },
      { id: 'memory', icon: '🥤', label: '기억 · 컵 속 간식', key: 'curious', run: async (p) => {
        dog.setPose('sit', 'curious')
        const ok = p.curious > 35
        await line(`🥤 컵 세 개 중 가운데에 간식을 숨기고 1분 뒤… ${ok ? '{name:이/가} 곧장 가운데 컵으로 갔어요!' : '{name:이/가} 이 컵 저 컵 냄새를 맡아요.'}`)
        const c = await pickOne('🧠 기억 게임', '기억 게임을 더 잘하게 도와주려면?', [['short', '⏱ 처음엔 아주 짧게 기다렸다 찾게 하고, 조금씩 늘린다'], ['long', '⏳ 처음부터 10분을 기다리게 한다']], 'short')
        return c === 'short'
      } },
      { id: 'reason', icon: '🧩', label: '추론 · 숨긴 곳 추리', key: 'curious', run: async () => {
        dog.setPose('sniff', 'curious')
        const c = await pickOne('🧠 추론 게임', '빈 컵을 들어 보여 준 뒤, 간식은 다른 컵에 있다는 걸 {name:이/가} 알아낼 수 있을까요?'.replace('{name:이/가}', esc(F('{name:이/가}'))), [['try', '🔍 해 보고 결과로 성향을 알아본다 (정답은 강아지마다 달라요)'], ['no', '🙅 강아지는 추리를 못 한다']], 'try')
        return c === 'try'
      } },
    ]
    async function personaTest() {
      const s = S()
      const p = persona()
      await line('🧠 성향 검사: 놀이 다섯 가지로 우리 강아지만의 성격을 알아봐요. 대규모 연구에서 견종은 개체 행동 차이의 약 9%만 설명했어요. 같은 견종이라도 성격은 제각각이에요! 그래서 이 게임의 반응·난이도는 이제 "견종 10% + 개성 90%"로 정해져요.')
      W.placePlayer(V(1.2, 1.6), V3(-0.3, 0.3, 0.4))
      dog.place(-0.3, 0.6, 0).faceTo(W.player.pos, true)
      let score = 0
      for (const g of GAMES) {
        panel(`🧠 ${g.icon} ${g.label}`, '<div class="sk-fb">준비됐나요?</div><div class="sk-btns">' + btn('go', '▶ 시작 <kbd>1</kbd>', 'big') + '</div>', 'tap:go')
        await tap()
        closePanel()
        if (await g.run(p)) score++
        hands.setPose('treat'); sfx.crunch(); emo('love', { particles: false })
        await wait(0.3)
        hands.setPose('rest')
      }
      const prof = R.profileOf(p)
      s.personaKnown = true
      rec('ptest', score, GAMES.length, { profile: prof.id })
      fun('persona')
      const t = R.traits(s)
      await bigPanel('persona-view', `<div class="gc-head">🧠 ${esc(F('{name}'))}의 성향 프로필</div>
        <div class="gc-stamp">${prof.icon} ${prof.label}</div>
        <p class="rp-sub">${esc(prof.text)}</p>
        <div class="ps-bars">${bars(p, true)}</div>
        <p class="rp-fun">🎮 게임 속 반응: 예민함 ×${t.sens} · 에너지 ×${t.energy} · 혼자 있기 어려움 ×${t.alone} (견종 ${esc((BR[s.dog.breed] || {}).label || '')} 10% + 개성 90%)</p>
        <p class="rp-note">게임 속 성격은 이름으로 정해져요. 실제 강아지의 성격은 관찰로 알아 가요. 나이·경험·환경이 성격을 바꾸기도 해요.</p>`)
      return score
    }
    async function dna() {
      const s = S()
      const anc = R.ancestry(s.dog.name, s.dog.breed)
      const p = persona()
      fun('dna')
      await line('🧪 DNA 검사(게임 속): 볼 안쪽을 면봉으로 살살 문질러 보냈어요. 몇 주 뒤 결과가 왔어요!')
      const lab = (id) => (id === 'etc' ? '여러 견종' : (BR[id] || {}).label || id)
      await bigPanel('dna-view', `<div class="gc-head">🧪 ${esc(F('{name}'))}의 조상 견종</div>
        <div class="dna-bars">${anc.map(([id, pct]) => `<div class="ps-row"><span>${esc(lab(id))}</span><div class="ps-bar"><i style="width:${pct}%"></i></div><b>${pct}%</b></div>`).join('')}</div>
        <p class="rp-sub">${s.dog.breed === 'mix' ? '믹스견은 여러 견종이 섞여 겉모습도 성격도 하나뿐이에요.' : '순종이라도 성격은 강아지마다 달라요.'}</p>
        <div class="ps-bars">${bars(p, !!s.personaKnown)}</div>
        <p class="rp-note">견종은 겉모습은 잘 예측하지만, 행동은 약 9%만 설명했어요(2022년 연구). 사람을 좋아하는 사회성처럼 유전이 큰 성향도 있지만 견종과 딱 맞아떨어지진 않아요. 피보다 경험과 환경! ${s.personaKnown ? '' : '🧠 성향 검사를 하면 성격 막대가 채워져요.'}</p>`)
      return anc.length
    }

    /* =========================================================
       ② 👃 냄새 세계
       ========================================================= */
    const puffTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64
      const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30)
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
      return new T.CanvasTexture(c)
    })()
    const scentG = group({ name: 'scent' })
    W.scene.add(scentG)
    function puff(p, color, strength, size = 0.35) {
      const m = new T.SpriteMaterial({ map: puffTex, color, transparent: true, opacity: 0.15 + strength * 0.8, depthWrite: false })
      const s = new T.Sprite(m)
      s.position.set(p.x, (p.y || 0) + 0.25 + Math.random() * 0.08, p.z)
      s.scale.setScalar(size * (0.6 + strength * 0.6))
      s.userData.base = s.position.y
      scentG.add(s)
      return s
    }
    function trail(points, color, s0, s1, n = 8) {
      for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < n; k++) {
        const t = k / n, a = points[i], b = points[i + 1]
        puff(V(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t), color, s0 + (s1 - s0) * ((i + t) / (points.length - 1)), 0.28)
      }
    }
    const clearScent = () => { while (scentG.children.length) { const c = scentG.children.pop(); c.material.dispose() } }
    W.add((dt) => { scentG.children.forEach((s, i) => { s.position.y = s.userData.base + Math.sin(W.time * 1.5 + i) * 0.03 }) })
    async function scent() {
      await line('👃 냄새 세계: 강아지는 냄새로 세상을 읽어요. 냄새는 시간이 지날수록 옅어져서, 강아지는 냄새의 진하기로 "얼마나 지났는지"까지 읽는다는 이론도 있어요. 오늘은 {name}의 코가 되어 볼까요? 진한 연기일수록 최근 냄새예요.')
      app.classList.add('scent-on')
      W.placePlayer(V(0.6, -1.4), V3(0, 0.3, -4.2))
      dog.place(0.2, -2.0, Math.PI).setPose('sniff', 'curious')
      let score = 0
      // A. 보호자 발자국 세 개: 가장 최근은?
      clearScent()
      const pts = [[-0.9, -3.8, 0.25, 'A'], [0.0, -3.4, 0.95, 'B'], [0.9, -3.8, 0.55, 'C']]
      pts.forEach(([x, z, st]) => puff(V(x, z), 0xffc46b, st, 0.6))
      if (await pickOne('👃 1/3 · 보호자 냄새', '현관 앞에 보호자 냄새가 세 군데 있어요. 진하기가 달라요. 가장 최근에 지나간 자리는? (왼쪽부터 A · B · C)', [['A', 'A (아주 옅음)'], ['B', 'B (가장 진함)'], ['C', 'C (중간)']], 'B') === 'B') score++
      // B. 장난감은 어디로?
      clearScent()
      W.placePlayer(V(1.4, 2.4), V3(-1.6, 0.3, 1.0))
      dog.place(0.4, 1.4, -Math.PI / 2).setPose('sniff', 'curious')
      trail([V(0.4, 1.4), V(-0.8, 2.2), V(-2.4, 2.9)], 0x9b7bff, 0.9, 0.7)
      trail([V(0.4, 1.4), V(1.6, -0.4)], 0x9b7bff, 0.25, 0.12, 6)
      if (await pickOne('👃 2/3 · 장난감 찾기', '장난감 냄새(보라)가 두 갈래예요. 진한 쪽을 따라가면 장난감이 있어요. 어느 쪽일까요?', [['kitchen', '🍳 부엌 쪽 (진한 길)'], ['tv', '📺 TV 쪽 (옅은 길)']], 'kitchen') === 'kitchen') {
        score++
        dog.setPose('stand', 'happy'); await hold(dog.moveTo(V(-2.2, 2.8), { max: 1.4 })); dog.setPose('sit', 'happy'); emo('star')
      }
      // C. 누가 언제 지나갔나
      clearScent()
      W.placePlayer(V(0.6, -1.4), V3(0, 0.3, -4.2))
      trail([V(-1.0, -5.0), V(-0.6, -3.6), V(-2.6, -2.0)], 0xff8fb8, 0.9, 0.8, 6) // 할머니(분홍): 진함
      trail([V(0.8, -5.2), V(0.6, -4.2)], 0x6fb8ff, 0.12, 0.1, 6) // 택배 기사님(파랑): 아주 옅음
      if (await pickOne('👃 3/3 · 누가 언제?', '분홍(할머니) 냄새는 진하고, 파랑(택배 기사님) 냄새는 아주 옅어요. 택배 기사님은 언제 왔을까요?', [['old', '🕰 오래전 (냄새가 옅어졌어요)'], ['now', '⏱ 방금 전']], 'old') === 'old') score++
      clearScent()
      app.classList.remove('scent-on')
      rec('scent', score, 3)
      fun('scent')
      await line(`👃 ${score}/3. 그래서 산책길 냄새 맡기가 강아지에겐 "동네 소식 읽기"예요. 보호자가 나간 뒤 집 안 냄새가 옅어지는 것으로 시간이 흐르는 걸 느낀다는 이야기도 있어요.`)
      return score
    }

    /* =========================================================
       ③ 🗣 말하는 버튼
       ========================================================= */
    const WORDS = [
      { id: 'walk', word: '산책', color: 0x5cc488, x: 0.55 },
      { id: 'play', word: '놀자', color: 0xf5cf55, x: 0.85 },
      { id: 'water', word: '물', color: 0x6fb8ff, x: 1.15 },
      { id: 'out', word: '밖', color: 0xe86a55, x: 1.45 },
    ]
    const boardG = group({ name: 'soundboard', pos: [0, 0, -0.9] })
    W.scene.add(boardG)
    mesh(box(1.25, 0.02, 0.36), toon(0xd8c39a), { pos: [1.0, 0.01, 0], parent: boardG })
    WORDS.forEach((w) => {
      const b = group({ pos: [w.x, 0, 0], parent: boardG })
      mesh(cyl(0.11, 0.12, 0.05, 20), toon(0xffffff), { pos: [0, 0.035, 0], parent: b })
      w.cap = mesh(cyl(0.085, 0.085, 0.03, 20), toon(w.color), { pos: [0, 0.07, 0], parent: b })
    })
    boardG.visible = false
    async function press(w) {
      const p = boardG.position
      dog.setPose('stand', 'happy')
      await hold(dog.moveTo(V(w.x, p.z + 0.32), { max: 1.2, face: V(w.x, p.z) }))
      dog.setPose('paw', 'happy')
      await wait(0.25)
      w.cap.position.y = 0.05
      sfx.pop(); speak(w.word)
      U.toast(`🔘 "${w.word}!"`, 1200)
      await wait(0.35)
      w.cap.position.y = 0.07
    }
    async function buttons() {
      const s = S()
      boardG.visible = true
      W.placePlayer(V(1.0, 1.3), V3(1.0, 0.1, -0.9))
      dog.place(0.6, 0.2, Math.PI).setPose('sit', 'curious')
      await line('🗣 말하는 버튼: 버튼을 누르면 단어가 소리 나요. 2024년 연구에서 강아지들은 버튼 단어에 맞게 반응했어요(누가 누르든). 단, 어디까지 "이해"하는지는 아직 연구 중이에요. 먼저 단어마다 "누르고 → 바로 그 일을 하기"를 가르쳐요.')
      let score = 0
      for (const w of WORDS) {
        for (let r = 0; r < 2; r++) {
          const c = await pickOne(`🗣 가르치기 · "${w.word}"`, `"${w.word}" 버튼을 누르고 나서는?`, [['do', `✅ 바로 "${w.word}"에 맞는 일을 한다`], ['nothing', '🤷 아무 일도 안 한다']], 'do')
          if (c === 'do') { w.cap.position.y = 0.05; sfx.pop(); speak(w.word); await wait(0.2); w.cap.position.y = 0.07; emo('love', { particles: false }) }
        }
      }
      await line('🗣 이제 {name:이/가} 스스로 버튼을 눌러요! 요청에 알맞게 응답해 주세요.')
      const REQ = [
        { ws: ['water'], q: '{name:이/가} "물" 버튼을 눌렀어요', o: [{ ok: true, text: '물그릇을 확인하고 신선한 물을 채워 준다', tip: '요청에 응답하면 버튼이 "말이 통하는 도구"가 돼요.' }, { text: '방금 줬으니 무시한다', tip: '그릇이 비었을 수도 있어요. 확인해 봐요.' }] },
        { ws: ['walk'], q: '밤 11시, {name:이/가} "산책" 버튼을 눌렀어요. 지금은 나갈 수 없어요', o: [{ ok: true, text: '"내일 아침에!"라고 말해 주고, 대신 짧은 노즈워크로 마음을 풀어 준다', tip: '모든 요청을 들어줄 순 없어요. 대신할 수 있는 걸 주면 좌절이 줄어요.' }, { text: '귀찮다며 버튼판을 치운다', tip: '버튼을 치우면 소통 수단이 사라져요.' }] },
        { ws: ['out', 'play'], q: '{name:이/가} "밖" + "놀자" 버튼을 연달아 눌렀어요!', o: [{ ok: true, text: '놀이터로 나가 공놀이를 한다 — 두 단어 조합에 응답', tip: '연구에서도 두 버튼을 이어 누르는 경우가 꽤 있었어요(약 30%). 다만 사람 문장처럼 이해하는지는 몰라요.' }, { text: '우연이겠지 하고 넘어간다', tip: '우연인지 의도인지는 몰라도, 응답해 보면 패턴이 보여요.' }] },
        { ws: ['play'], q: '{name:이/가} "놀자" 버튼을 1분에 20번 눌러요', o: [{ ok: true, text: '한 번 응답해 놀아 주고, 그다음엔 차분할 때 버튼에 응답한다', tip: '연타에 매번 반응하면 연타가 늘어요. 차분한 요청에 보상해요.' }, { text: '누를 때마다 간식을 준다', tip: '버튼 = 간식 자판기가 되면 의미가 흐려져요.' }] },
      ]
      for (const rq of REQ) {
        for (const id of rq.ws) await press(WORDS.find((w) => w.id === id))
        dog.setPose('sit', 'happy').lookAt(W.fpCam)
        const o = await ask(`🔘 ${rq.q}`, rq.o)
        if (o.ok) score++
      }
      boardG.visible = false
      s.board = { words: WORDS.map((w) => w.word), best: Math.max((s.board && s.board.best) || 0, score), total: REQ.length }
      save()
      fun('buttons')
      await line(`🗣 ${score}/${REQ.length}. 버튼은 "강아지가 원하는 걸 알려 주는 창"이에요. 응답을 꾸준히 해 주면 요청이 점점 분명해져요.`)
      return score
    }

    /* =========================================================
       ④ 🚓 반려견 순찰대
       ========================================================= */
    async function patrol() {
      const s = S()
      await line('🚓 반려견 순찰대(서울시 자치경찰위원회 프로그램을 참고했어요): 산책하면서 동네의 위험 요소를 살피고 신고해요. 먼저 선발 심사예요! 실기에서는 반려견 사회성과 "앉아·기다려·이리 와"를 본다고 해요.')
      let score = 0
      for (const [cue, pose, label] of [['sit', 'sit', '앉아'], ['stay', 'sit', '기다려'], ['come', 'stand', '이리 와']]) {
        const c = await pickOne('🚓 선발 실기', `심사위원: "${label}" 신호를 보여 주세요`, [['sit', '🐕 "앉아"'], ['stay', '✋ "기다려"'], ['come', '📣 "이리 와"']], cue)
        if (c === cue) { score++; dog.setPose(pose, 'happy'); if (cue === 'come') await hold(dog.moveTo(V(W.player.pos.x - Math.sin(W.player.yaw) * 0.7, W.player.pos.z - Math.cos(W.player.yaw) * 0.7), { max: 2 })); dog.setPose('sit', 'happy'); emo('star', { particles: false }) }
      }
      const pass = score >= 2
      await line(pass ? '🦺 합격! 순찰 조끼와 하네스를 받았어요. (🎀 꾸미기에서 "순찰 조끼"를 입힐 수 있어요)' : '🦺 아쉽지만 다음 기회에! 기본 신호를 연습하고 다시 도전해요. 오늘은 체험 순찰만 해 봐요.')
      s.patrol = { ...(s.patrol || {}), vest: (s.patrol && s.patrol.vest) || pass }
      // 밤 순찰
      await hold(W.tween(0.8, (t, e) => W.setDay(1 - e * 0.82)))
      const kid = fam && fam.kid, gm = fam && fam.gm
      const STOPS = [
        { a: Math.PI / 2 - 0.3, text: '가로등 하나가 꺼져서 골목이 깜깜해요', ok: 'report', opts: [['report', '📱 안전신문고 앱에 사진과 위치를 올린다'], ['call', '🚨 112에 긴급 신고한다'], ['skip', '🙈 그냥 지나간다']], tip: '긴급하지 않은 생활 위험은 안전신문고 같은 생활 불편 신고로! 112는 범죄·긴급 상황에 써요.' },
        { a: Math.PI / 2 - 0.65, text: '벤치에 어르신이 고개를 떨군 채 앉아 계시고, 불러도 반응이 없어요', ok: 'call', opts: [['call', '🚑 바로 119에 신고하고 곁에서 상태를 알린다'], ['report', '📱 내일 앱으로 신고한다'], ['wake', '🤲 세게 흔들어 깨운다']], tip: '반응이 없는 사람은 응급 상황일 수 있어요. 바로 119! 순찰견은 줄을 짧게 잡고 차분히.', stage: () => { if (guest) { guest.show(true); const p = W.trackPoint(Math.PI / 2 - 0.68, -1.3); guest.place(p.x, p.z, 0).setPose('sit').setMood('normal') } } },
        { a: Math.PI / 2 - 1.0, text: '아이가 혼자 울면서 "엄마를 잃어버렸어요" 해요', ok: 'help', opts: [['help', '🧒 안심시키고 그 자리에 함께 있으며 112에 알린다'], ['take', '🚶 집을 찾아 준다며 아이를 데리고 간다'], ['skip', '🙈 부모가 오겠지 하고 지나간다']], tip: '아이를 데리고 이동하기보다 그 자리에서 경찰과 연결해요. 강아지는 아이가 무서워하면 거리를 둬요.', stage: () => { if (guest) guest.show(false); if (kid) { kid.show(true); const p = W.trackPoint(Math.PI / 2 - 1.03, -0.9); kid.place(p.x, p.z, 0).setPose('idle').setMood('normal') } } },
        { a: Math.PI / 2 - 1.35, text: '차 한 대가 차선을 넘나들며 비틀비틀 달려요', ok: 'call', opts: [['call', '🚨 112에 차종·방향을 신고한다 (음주운전 의심)'], ['chase', '🏃 쫓아가서 세운다'], ['skip', '🙈 못 본 척한다']], tip: '실제로 순찰대가 비틀거리는 차를 신고한 사례가 보도됐어요. 직접 막지 말고 신고만!', stage: () => { if (kid) kid.show(false) } },
      ]
      for (const st of STOPS) {
        if (st.stage) st.stage()
        const p = W.trackPoint(st.a, -0.1)
        dog.setPose('stand', 'calm')
        await hold(dog.moveTo(p, { max: 1.3 }))
        W.placePlayer(W.trackPoint(st.a + 0.12, -0.3), W.trackPoint(st.a - 0.15, -0.6).setY(0.6))
        dog.setPose('sit', 'curious')
        const c = await pickOne('🚓 밤 순찰', esc(st.text), st.opts, st.ok)
        if (c === st.ok) score++
        U.toast(`${c === st.ok ? '⭕' : '❌'} ${st.tip}`, 2800)
        await wait(0.6)
      }
      // 어르신 말벗 산책
      await hold(W.tween(0.8, (t, e) => W.setDay(0.18 + e * 0.82)))
      if (gm) { gm.show(true); const p = W.trackPoint(Math.PI / 2 - 1.5, -0.8); gm.place(p.x, p.z, 0).setPose('idle').setMood('warm') }
      const o = await ask('👵 다음 날 아침: 홀로 사시는 어르신과 함께하는 말벗 산책이에요. 어르신이 강아지를 쓰다듬고 싶어 하세요', [
        { ok: true, text: '"손등 냄새를 먼저 맡게 해 주세요" 하고, 앉힌 채 천천히 쓰다듬으시게 돕는다. 걸음은 어르신 속도로', tip: '말벗 산책은 강아지도 어르신도 편해야 해요. 줄을 짧게, 속도는 천천히.' },
        { text: '강아지가 신나니 줄을 길게 풀어 마음껏 뛰게 한다', tip: '어르신이 줄에 걸리거나 넘어질 수 있어요.' },
        { text: '바쁘니 인사만 하고 지나간다', tip: '말벗 산책은 함께 걷는 시간 자체가 선물이에요.' },
      ])
      if (o.ok) score++
      if (gm) gm.show(false)
      if (guest) guest.show(false)
      W.setDay(1)
      rec('patrol', score, 8, { vest: s.patrol.vest })
      fun('patrol')
      await line(`🚓 순찰 점수 ${score}/8. 오늘 소하로가 조금 더 안전해졌어요! 순찰도 강아지에겐 산책이에요. 지치면 쉬어 가요.`)
      return score
    }

    /* =========================================================
       ⑤ 🏥 치료견 봉사
       ========================================================= */
    async function therapy() {
      const s = S()
      if (s.dog.age === 'puppy') { await line('🏥 치료견은 보통 1살 이상부터 할 수 있어요. 지금은 기본 훈련과 사회화로 준비해요!'); fun('therapy'); return 0 }
      await line('🏥 치료견 봉사: 요양원·병원·학교를 찾아가 사람들에게 위로를 주는 일이에요. 보통 기본 소양 시험(CGC 같은), 건강 증명, 감독 아래 시범 방문을 거쳐요. 강아지가 즐거워해야 진짜 봉사예요!')
      let score = 0
      const CGC = [
        ['낯선 사람이 다가와 보호자와 악수해요', 'calm', [['calm', '😌 옆에 차분히 앉아 있다'], ['jump', '🦘 뛰어올라 반긴다']]],
        ['휠체어가 덜컹 소리를 내며 지나가요', 'look', [['look', '👀 쳐다보고 금방 다시 편안해진다'], ['bark', '🐕 계속 짖는다']]],
        ['다른 강아지가 지나가요', 'ignore', [['ignore', '🚶 관심을 보이다 보호자에게 돌아온다'], ['pull', '💨 줄을 당겨 달려간다']]],
      ]
      for (const [q, ok, opts] of CGC) { const c = await pickOne('🏥 기본 소양 시험', esc(q) + ' — 치료견으로 알맞은 모습은?', opts, ok); if (c === ok) score++ }
      if (!s.checkups || !s.checkups.length) await line('📘 건강 증명이 필요해요. 이번엔 임시로 진행하지만, 🩺 건강검진을 받아 두면 좋아요.')
      const gm = fam && fam.gm, kid = fam && fam.kid
      const VISITS = [
        { title: '요양원', who: gm, pose: 'sit', q: '👵 요양원: 어르신이 손을 떨며 {name:을/를} 쓰다듬고 싶어 하세요', o: [{ ok: true, text: '앉힌 채 어르신 무릎 높이로 다가가게 하고, 천천히 쓰다듬으시게 돕는다', tip: '어르신의 속도에 맞추는 게 핵심이에요.' }, { text: '어르신 무릎 위로 번쩍 올려 드린다', tip: '갑자기 올리면 둘 다 놀라고 다칠 수 있어요.' }] },
        { title: '소아 병동', who: kid, pose: 'down', q: '🧒 소아 병동: 아이가 링거를 맞고 있어요. {name:이/가} 침대로 뛰어오르려 해요', o: [{ ok: true, text: '줄을 짧게 잡고 침대 옆에 엎드리게 해서, 아이가 손을 뻗어 만지게 한다', tip: '병원 장비 근처에선 특히 차분하게! 위생 규칙(손 소독)도 지켜요.' }, { text: '아이가 좋아하니 침대 위에 올려 준다', tip: '허락 없이 침대에 오르면 위생·안전 문제가 생겨요.' }] },
        { title: '도서관 책 읽기', who: kid, pose: 'down', q: '📚 도서관: 읽기를 어려워하는 아이가 {name}에게 책을 읽어 줘요', o: [{ ok: true, text: '{name:이/가} 아이 옆에 조용히 엎드려 귀 기울이게 한다. 틀려도 강아지는 웃지 않으니까!', tip: '강아지에게 읽어 주는 프로그램은 아이가 편하게 소리 내어 읽게 도와줘요.' }, { text: '지루해할까 봐 공놀이를 시킨다', tip: '책 읽기 시간엔 조용히 곁에 있는 게 강아지의 일이에요.' }] },
      ]
      for (let i = 0; i < VISITS.length; i++) {
        const v = VISITS[i]
        await U.wipe(null, () => {
          leash.detach()
          W.setLocation('vet')
          if (town && town.vet) town.vet.show(false)
          W.placePlayer(Vt(-1.0, 2.4), V3(VET.x - 0.2, 0.7, VET.z + 0.2))
          if (v.who) v.who.show(true).place(VET.x + 0.4, VET.z + 0.2, -Math.PI / 2 - 0.5).setPose('sit').setMood('warm')
          dog.place(VET.x - 0.4, VET.z + 0.6, Math.PI / 2).setPose(v.pose, 'calm').lookAt(v.who ? v.who.head : null)
        })
        await line(`🏥 ${i + 1}번째 방문 · ${v.title}`)
        const o = await ask(v.q, v.o)
        if (o.ok) { score++; emo('love') }
        if (i === VISITS.length - 1) {
          dog.yawn(); dog.lick(); emo('yawn', { particles: false })
          const c = await pickOne('🏥 방문 끝 무렵', '{name:이/가} 하품을 하고 입술을 핥으며 고개를 돌려요'.replace('{name:이/가}', esc(F('{name:이/가}'))), [['stop', '🛑 오늘은 여기까지. 조용한 곳에서 쉬게 한다'], ['more', '➡ 한 명만 더 만나고 간다']], 'stop')
          if (c === 'stop') score++
          U.toast(c === 'stop' ? '⭕ 지친 신호를 읽고 멈췄어요. 치료견도 쉬어야 오래 봉사할 수 있어요.' : '❌ 하품·입술 핥기는 지쳤다는 신호예요. 봉사는 강아지가 즐거울 때만!', 2600)
        }
        if (v.who) v.who.show(false)
      }
      s.therapy = { visits: ((s.therapy && s.therapy.visits) || 0) + VISITS.length, best: Math.max((s.therapy && s.therapy.best) || 0, score), total: 7 }
      save()
      fun('therapy')
      await U.wipe(null, () => living())
      await line(`🏥 봉사 점수 ${score}/7 · 방문 ${s.therapy.visits}회. ${score >= 6 ? '정식 치료견 팀이 될 준비가 됐어요!' : '시범 방문을 조금 더 해 봐요.'} 실제 치료견 활동은 단체마다 기준(나이·시험·건강 증명·시범 방문 횟수)이 달라요.`)
      return score
    }

    /* =========================================================
       ⑥ 🔎 구조견 아카데미
       ========================================================= */
    const rubbleG = group({ name: 'rubble', pos: [DP.x, 0, DP.z] })
    W.scene.add(rubbleG)
    const RUB = [[-4, -1.5], [-1, 2.5], [2.5, -0.5], [5, 2.8]]
    RUB.forEach(([x, z], i) => {
      const g = group({ pos: [x, 0, z], parent: rubbleG })
      for (let k = 0; k < 6; k++) mesh(box(0.5 + (k % 3) * 0.2, 0.25 + (k % 2) * 0.15, 0.4), toon([0x9aa3ab, 0xb8a58c, 0x8a8f96][k % 3]), { pos: [((k * 37) % 7) / 10 - 0.3, 0.12 + Math.floor(k / 3) * 0.28, ((k * 53) % 7) / 10 - 0.3], rot: [0, k * 0.7, (k % 2) * 0.2], parent: g })
      mesh(cyl(0.04, 0.04, 1.4, 6), toon(0x7d5b3e), { pos: [0.2, 0.5, 0.1], rot: [0.4, i, 1.1], parent: g })
    })
    rubbleG.visible = false
    async function rescue(env) {
      const s = S()
      const nose = (s.sports && s.sports.nose) || (s.fun && s.fun.nose)
      await line(`🔎 구조견 아카데미: 재난 현장에서 사람을 찾는 구조견은 기본 복종 훈련 위에, 보상으로 "알림 신호"부터 차근차근 배워요. ${nose ? '노즈워크를 해 본 덕분에 코 쓰는 데 자신 있어 보여요!' : '노즈워크로 코를 먼저 단련하면 더 좋아요.'} (게임 속 체험이에요)`)
      let score = 0
      W.placePlayer(D(-8.5, 0.4), V3(DP.x - 2, 0.3, DP.z + 0.4))
      dog.place(DP.x - 7.6, DP.z - 0.4, Math.PI / 2).setPose('sit', 'curious')
      town && town.setRoam(false)
      town && town.pals.forEach((d) => d.place(DP.x + 9, DP.z + 6.5, Math.PI).setPose('sit', 'calm'))
      // 1단계: 알림 신호
      const c1 = await pickOne('🔎 1단계 · 알림 신호', '사람 냄새를 찾으면 무엇을 하도록 가르칠까요?', [['bark', '🐕 그 자리에서 멈춰 짖기 (보호자가 와서 볼 때까지)'], ['dig', '⛏ 혼자 파헤쳐 꺼내기'], ['run', '🏃 바로 보호자에게 돌아오기만']], 'bark')
      if (c1 === 'bark') { score++; dog.bark(2) }
      // 2단계: 런어웨이 (사람이 뛰어가 숨는 걸 보고 찾기)
      guest.show(true).place(DP.x - 6, DP.z + 0.5, Math.PI / 2).setPose('idle').setMood('warm')
      await hold(guest.walkTo(D(1.5, 6.6), { max: 1.6 }))
      const c2 = await pickOne('🔎 2단계 · 숨바꼭질(런어웨이)', '도우미가 장난감을 흔들며 뛰어가 벤치 뒤에 숨었어요. 처음 연습은?', [['easy', '🙂 숨는 걸 보여 주고 바로 찾게 해서 성공 + 신나는 놀이로 보상'], ['hard', '😤 처음부터 안 보이는 먼 곳에 숨는다']], 'easy')
      if (c2 === 'easy') { score++; dog.setPose('stand', 'excited'); await hold(dog.moveTo(D(1.2, 5.8), { max: 2.6 })); dog.bark(2); guest.setPose('palm'); emo('star') }
      guest.show(false)
      // 3단계: 잔해 수색
      rubbleG.visible = true
      const hidden = 2
      dog.place(DP.x - 7, DP.z + 0.5, Math.PI / 2)
      for (let i = 0; i < RUB.length; i++) {
        const [x, z] = RUB[i]
        dog.setPose('sniff', 'curious')
        await hold(dog.moveTo(D(x - 0.8, z), { max: 1.6, face: D(x, z) }))
        const hot = i === hidden
        if (hot) { dog.setPose('alert', 'curious'); dog.bark(3); emo('❗', { particles: false }) }
        const c = await pickOne(`🔎 3단계 · 잔해 ${i + 1}/${RUB.length}`, hot ? '{name:이/가} 잔해 틈에 코를 박고 멈춰 서서 크게 짖어요!'.replace('{name:이/가}', esc(F('{name:이/가}'))) : '킁킁… 잠깐 맡더니 다음으로 가려 해요', [['found', '🙋 "찾았다!" 구조대에 위치 알리기'], ['next', '➡ 다음 잔해로']], hot ? 'found' : 'next')
        if (c === 'found' && hot) { score += 2; sfx.chime(); hands.setPose('treat'); sfx.crunch(); await wait(0.5); hands.setPose('rest'); break }
        if (c === 'found') score -= 1
        if (c === 'next' && hot) { await line('😢 지나쳤어요. 멈춰 서서 짖는 게 알림 신호였어요.'); break }
      }
      rubbleG.visible = false
      town && town.setRoam(true)
      score = Math.max(0, score)
      rec('rescue', score, 4)
      fun('rescue')
      await line(`🔎 구조견 체험 ${score}/4. 실제 구조견은 몇 년씩 훈련하고, 대부분 자원봉사 팀으로 활동해요. 수색이 끝나면 꼭 신나는 놀이로 보상해 줘요!`)
      return score
    }

    /* =========================================================
       ⑦ 💤 꿈 모드
       ========================================================= */
    const DREAMS = {
      ball: { icon: '🎾', text: '끝없이 굴러가는 노란 공을 쫓아 달려요' },
      rally: { icon: '🪧', text: '표지판들이 줄지어 "잘했어!" 하고 박수를 쳐요' },
      agility: { icon: '🏃', text: '구름 위 허들을 훌쩍훌쩍 넘어요' },
      nosetrial: { icon: '🏅', text: '세상의 모든 상자에서 좋은 냄새가 나요' },
      trip: { icon: '🚄', text: '창밖으로 나무가 휙휙 지나가는 기차를 타요' },
      buddy: { icon: '🐶', text: '두부와 함께 잔디밭을 뒹굴어요' },
      sniff: { icon: '🐽', text: '동네 모든 가로수 냄새를 다 맡아 봐요' },
      pet: { icon: '🤚', text: '따뜻한 손이 머리를 쓰다듬어 줘요' },
      vetexam: { icon: '🩺', text: '병원에서 간식을 잔뜩 받아요' },
      patrol: { icon: '🚓', text: '조끼를 입고 밤길을 씩씩하게 걸어요' },
      nose: { icon: '👃', text: '거실 곳곳에서 간식이 퐁퐁 솟아나요' },
    }
    async function dream() {
      const s = S()
      const f = s.fun || {}
      const picks = Object.keys(DREAMS).filter((k) => f[k]).sort((a, b) => (f[b] || 0) - (f[a] || 0)).slice(0, 3)
      if (!picks.length) picks.push('pet')
      const rough = s.g && s.g.stress >= 50
      await line('💤 밤이 됐어요. {name:이/가} 동그랗게 몸을 말고 잠들어요. 강아지도 사람처럼 렘수면을 해요. 동물은 잠자며 낮의 경험을 되새긴다는 연구가 있어요. 무슨 꿈을 꾸는지는 아무도 몰라요… 그래서 여기부터는 상상이에요!')
      await hold(W.tween(0.8, (t, e) => W.setDay(1 - e)))
      dog.setPose('down', 'sleepy'); emo('sleep', { dur: 2 })
      await wait(1.2)
      const seen = []
      for (const k of picks) {
        const d = DREAMS[k]
        await U.wipe(null, () => {
          app.classList.add('dream-on')
          W.setLocation('dogpark')
          W.setDay(0.75)
          town && town.pals.forEach((p) => { p.root.visible = k === 'buddy' && p === town.pals[0]; if (p.root.visible) p.place(DP.x - 3, DP.z + 1, Math.PI / 2).setPose('bow', 'excited') })
          W.placePlayer(D(-8, 0.4), V3(DP.x - 2, 0.6, DP.z))
          dog.place(DP.x - 6, DP.z, Math.PI / 2).setPose('stand', 'excited')
        })
        await line(`💭 ${d.icon} ${d.text}`)
        dog.moveTo([D(-2, 1.5), D(1, -1), D(3, 1.2)], { max: 2.4 })
        emo(rough && k === picks[0] ? '💦' : 'love', { particles: true })
        await wait(1.4)
        seen.push(k)
      }
      await U.wipe(null, () => {
        app.classList.remove('dream-on')
        town && town.pals.forEach((p) => { p.root.visible = false })
        living()
        W.setDay(0.05)
        dog.setPose('down', 'sleepy')
      })
      if (rough) { dog.setPose('down', 'anxious'); emo('💦', { particles: false }) }
      const o = await ask(`💤 ${rough ? '{name:이/가} 자면서 다리를 파닥이고 낑낑대요' : '{name:이/가} 자면서 꼬리를 살랑, 발을 꼼지락거려요'}`, [
        { ok: true, text: '깨우지 않고 조용히 지켜본다. 놀라 깨면 부드럽게 이름을 부른다', tip: '자다가 갑자기 깨면 놀라서 물 수도 있어요. 꿈꾸는 중엔 그냥 두는 게 좋아요.' },
        { text: '악몽 같으니 흔들어 깨운다', tip: '흔들어 깨우면 깜짝 놀랄 수 있어요. 스스로 깨게 두거나 멀리서 이름을 불러요.' },
      ])
      await hold(W.tween(0.8, (t, e) => W.setDay(e)))
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      s.dreams = (s.dreams || []).concat([{ t: Date.now(), items: seen, rough }]).slice(-12)
      save()
      fun('dream')
      await line(`☀️ 좋은 아침! 어젯밤 꿈 일기: ${seen.map((k) => DREAMS[k].icon).join(' ')} ${rough ? '(조금 뒤척였어요. 스트레스가 높으면 잠도 얕아질 수 있어요)' : ''} — 💤 꿈 일기는 기록에 남아요.`)
      return o.ok ? 1 : 0
    }

    /* =========================================================
       ⑧ 🤝 동네 친구
       ========================================================= */
    function friendsInit() { const s = S(); s.friends = s.friends || {}; return s.friends }
    function bumpFriend(n = 1) {
      const s = S()
      if (!s || s.phase !== 'done') return null
      const fr = friendsInit()
      const order = R.FRIENDS.slice().sort((a, b) => (fr[a.id] || 0) - (fr[b.id] || 0))
      const f = order[0]
      fr[f.id] = Math.min(5, (fr[f.id] || 0) + n)
      save()
      return f
    }
    function onFun(k) {
      if (['playread', 'recall', 'recallgame', 'go-dogpark', 'rally', 'nosetrial', 'agility', 'mission', 'sniff'].includes(k)) {
        const f = bumpFriend(1)
        if (f) U.toast(`🤝 ${f.name}(${(BR[f.breed] || {}).label})와 조금 더 친해졌어요 · 사회성 ${R.socialScore(S())}`, 1800)
      }
    }
    async function friends() {
      const s = S()
      const fr = friendsInit()
      fun('friends')
      const sc = R.socialScore(s)
      await bigPanel('friends-view', `<div class="gc-head">🤝 ${esc(F('{name}'))}의 동네 친구</div>
        <p class="rp-sub">사회성 지수 <b>${sc}</b>/100 ${sc >= 60 ? '· 동네 인기견!' : sc >= 30 ? '· 친구가 늘고 있어요' : '· 놀이터에서 친구를 만들어 봐요'}</p>
        <div class="fr-list">${R.FRIENDS.map((f) => `<div class="fr-c"><b>${esc(f.name)}</b><small>${esc((BR[f.breed] || {}).label || '')} · ${esc(f.who)}</small><span>${'❤️'.repeat(fr[f.id] || 0)}${'🤍'.repeat(5 - (fr[f.id] || 0))}</span></div>`).join('')}
        ${s.buddy ? `<div class="fr-c on"><b>${esc(s.buddy.name)}</b><small>함께 사는 가족</small><span>🏠</span></div>` : ''}</div>
        <p class="rp-note">Dog Aging Project 연구(약 2만 1천 마리)에서 다른 개와 함께 사는 것 같은 사회적 지지가 건강과 관련이 있었고, 경제적 요인보다 약 5배 더 잘 예측했어요. 수명까지 늘리는지는 아직 몰라요. 반려견 놀이터에서 놀이 약속을 잡을 수 있어요.</p>`)
      return sc
    }
    async function playdate() {
      const s = S()
      const fr = friendsInit()
      const f = R.FRIENDS.slice().sort((a, b) => (fr[b.id] || 0) - (fr[a.id] || 0))[0]
      const pal = town && town.pals[1]
      town && town.setRoam(false)
      if (pal) { pal.setBreed(f.breed); pal.root.visible = true; pal.place(DP.x - 2, DP.z + 1.5, -Math.PI / 2).setPose('bow', 'excited') }
      if (town) town.pals[0].root.visible = false
      W.placePlayer(D(-8.5, 0.4), V3(DP.x - 3, 0.3, DP.z + 0.6))
      dog.place(DP.x - 6.5, DP.z + 0.2, Math.PI / 2).setPose('stand', 'excited')
      await line(`🤝 ${f.name}(${(BR[f.breed] || {}).label})와 놀이 약속! ${f.who}의 보호자와 함께 왔어요.`)
      let score = 0
      const q1 = await ask('🤝 만나자마자 둘이 달려가려 해요', [
        { ok: true, text: '줄을 느슨히 하고 옆으로 둥글게 다가가 짧게 냄새 맡게 한 뒤, 울타리 안에서 줄을 푼다', tip: '정면으로 돌진하기보다 둥글게 다가가는 게 강아지식 예의예요.' },
        { text: '줄을 짧게 잡고 정면으로 코를 맞대게 한다', tip: '팽팽한 줄 + 정면 만남은 긴장을 키워요.' },
      ])
      if (q1.ok) score++
      if (pal) { pal.moveTo(D(1, -1), { max: 2.2 }); await hold(dog.moveTo(D(0.4, -0.6), { max: 2.2 })); dog.setPose('bow', 'excited'); pal.setPose('bow', 'excited') }
      const q2 = await ask('🤝 20분째 신나게 노는 중… 둘 다 헥헥거려요', [
        { ok: true, text: '불러서 물을 마시게 하고 잠깐 쉰 뒤, 좋을 때 끝낸다', tip: '좋을 때 끝내야 다음 만남도 즐거워요.' },
        { text: '지칠 때까지 놀게 둔다', tip: '너무 지치면 예민해져서 다툼이 생길 수 있어요.' },
      ])
      if (q2.ok) score++
      fr[f.id] = Math.min(5, (fr[f.id] || 0) + score)
      save()
      fun('playdate')
      if (pal) { pal.setBreed('corgi'); pal.root.visible = true }
      town && town.setRoam(true)
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      await line(`🤝 ${f.name}와 친밀도 ${'❤️'.repeat(fr[f.id])} · 사회성 ${R.socialScore(s)}/100`)
      return score
    }

    /* =========================================================
       ⑨ 🕐 하루 24시간
       ========================================================= */
    const clock = document.createElement('div')
    clock.className = 'dayclock'
    clock.hidden = true
    app.appendChild(clock)
    const setClock = (t, label) => { clock.hidden = false; clock.innerHTML = `<b>${t}</b><span>${esc(label)}</span>` }
    function petcam(on) {
      $('cctv').hidden = !on
      $('cctv').classList.toggle('petcam', on)
      $('scene3d').classList.toggle('cctv', on)
      app.dataset.mode = on ? 'cctv' : 'world'
      if (on) { W.useCamera('living'); $('ccCam').textContent = 'WALLPAD 펫캠 · 거실 (12:30)'; $('ccCap').textContent = ''; $('ccTone').hidden = true } else W.useCamera('fp')
    }
    async function day(env) {
      const s = S()
      await line('🕐 하루 24시간: {name}와 보내는 평범한 하루를 시간 순서대로 살아 봐요. 출근하는 보호자의 하루예요.')
      let score = 0
      const blocks = [
        { t: '07:00', label: '아침', d: 0.5, scene: 'park', q: '☀️ 아침 산책 시간이에요. 출근까지 40분 남았어요', o: [
          { ok: true, text: '20분 냄새 산책 + 배변. 서두르지 않고 줄은 느슨히', tip: '아침 냄새 산책은 낮 동안 혼자 있을 힘을 줘요.' },
          { text: '바빠서 배변만 3분 하고 들어온다', tip: '짧더라도 냄새 맡는 시간을 조금이라도 넣어 주세요.' },
          { text: '40분 내내 전력 달리기', tip: '흥분한 채 혼자 남으면 오히려 차분해지기 어려워요.' },
        ], cond: 'walk' },
        { t: '08:30', label: '출근', d: 0.7, scene: 'house', q: '🚪 출근할 시간이에요', o: [
          { ok: true, text: '속을 채운 콩 장난감을 주고, 조용히 나간다', tip: '"나간다 = 좋은 게 생긴다". 거창한 작별은 하지 않아요.' },
          { text: '"엄마 갔다 올게~ 미안해~" 하고 5분간 껴안는다', tip: '긴 작별은 오히려 불안을 키울 수 있어요.' },
          { text: '아무것도 없이 그냥 나간다', tip: '혼자 있는 시간을 채워 줄 거리가 있으면 좋아요.' },
        ], cond: 'toy' },
        { t: '12:30', label: '점심 · 펫캠', d: 1, scene: 'cam', q: '📹 점심시간에 펫캠을 켰더니 {name:이/가} 소파 옆에서 자고 있어요', o: [
          { ok: true, text: '조용히 지켜보기만 한다. 깨우지 않기!', tip: '혼자서 편히 자는 건 아주 좋은 신호예요.' },
          { text: '보고 싶어서 펫캠 마이크로 이름을 부른다', tip: '목소리는 들리는데 보호자가 없으면 혼란스러워 오히려 불안해할 수 있어요.' },
        ] },
        { t: '19:00', label: '귀가', d: 0.4, scene: 'door', q: '🏠 퇴근! 문을 열자 {name:이/가} 빙글빙글 돌며 반겨요', o: [
          { ok: true, text: '잠깐 무심하게 짐을 내려놓고, 차분해지면 다정하게 인사한다', tip: '차분한 귀가 인사는 "보호자가 오가는 건 별일 아니야"를 알려 줘요.' },
          { text: '"보고 싶었어!!" 하고 같이 흥분해서 뛴다', tip: '흥분된 재회는 다음 이별을 더 힘들게 할 수 있어요.' },
        ] },
        { t: '20:00', label: '저녁', d: 0.25, scene: 'house', q: '🌆 저녁 시간이에요. 오늘 {name}의 하루를 채워 줄 것은?', o: [
          { ok: true, text: '5분 훈련 + 공놀이 + 노즈워크로 몸과 머리를 고루', tip: '몸·머리·휴식의 균형이 행복한 하루의 비결이에요.' },
          { text: '피곤하니 TV만 본다', tip: '하루 종일 혼자 있었던 강아지에게 저녁은 가장 기다린 시간이에요.' },
        ], cond: 'ball' },
        { t: '22:00', label: '잠자리', d: 0.05, scene: 'house', q: '🌙 잘 시간이에요', o: [
          { ok: true, text: '조명을 낮추고, 늘 자던 조용한 자리로 안내한다', tip: '일정한 잠자리 습관은 깊은 잠을 도와요.' },
          { text: '자기 전에 신나는 터그 놀이를 한다', tip: '자기 직전 흥분은 잠을 방해할 수 있어요.' },
        ] },
      ]
      for (const b of blocks) {
        setClock(b.t, b.label)
        await hold(W.tween(0.6, (t, e) => W.setDay((W.day == null ? 1 : W.day) + (b.d - (W.day == null ? 1 : W.day)) * e)))
        if (b.scene === 'park') {
          await U.wipe(null, () => {
            W.setLocation('park')
            const a = Math.PI / 2
            W.placePlayer(W.trackPoint(a + 0.2, -0.25), W.trackPoint(a - 0.2).setY(0.6))
            const dp = W.trackPoint(a, 0.3); dog.place(dp.x, dp.z, -Math.PI / 2).setPose('sniff', 'happy')
            hands.setPose('leash'); leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 2)
            W.setDay(b.d)
          })
        } else if (b.scene === 'cam') {
          dog.place(-3.3, -0.4, 0.6).setPose('down', 'sleepy')
          petcam(true)
        } else if (b.scene === 'door') {
          petcam(false)
          W.doorHinge.rotation.y = -1.72
          W.placePlayer(V(0.3, -5.2), V3(0, 0.4, -3.6))
          dog.place(0.1, -4.0, Math.PI).setPose('rear', 'excited').lookAt(W.fpCam)
          sfx.latch()
        } else {
          if (W.location !== 'house' || b.t === '08:30') await U.wipe(null, () => { leash.detach(); living(); W.setDay(b.d) })
          W.doorHinge.rotation.y = 0
        }
        const o = await ask(b.q, b.o)
        if (o.ok) score++
        if (b.cond && ctx.cond) ctx.cond(b.cond)
        if (b.scene === 'cam') petcam(false)
        if (b.scene === 'door') { W.doorHinge.rotation.y = 0; living() }
      }
      clock.hidden = true
      rec('day', score, blocks.length)
      fun('day')
      await line(`🕐 하루 점수 ${score}/${blocks.length}. 특별한 이벤트보다 이런 평범한 하루가 쌓여 강아지의 삶이 돼요. 이제 {name:이/가} 잠들었어요…`)
      W.setDay(1)
      await dream()
      return score
    }

    /* ---------- 기록 화면: 꿈 일기 ---------- */
    function dreamsHTML() {
      const ds = S().dreams || []
      return ds.length ? `<ul class="dr-list">${ds.slice().reverse().map((d) => { const t = new Date(d.t); return `<li><b>${t.getMonth() + 1}/${t.getDate()}</b> ${d.items.map((k) => (DREAMS[k] ? DREAMS[k].icon + ' ' + DREAMS[k].text : '')).join(' · ')}${d.rough ? ' (뒤척임)' : ''}</li>` }).join('')}</ul>` : '<p class="rp-sub">아직 꿈 일기가 없어요.</p>'
    }

    const ACTIONS = {
      house: [
        { id: 'persona', tab: 'learn', icon: '🧠', label: '성향 검사', small: '견종보다 개성' },
        { id: 'dna', tab: 'learn', icon: '🧪', label: 'DNA 검사', small: '조상 견종' },
        { id: 'scent', tab: 'play', icon: '👃', label: '냄새 세계', small: '냄새로 시간 읽기' },
        { id: 'buttons', tab: 'train', icon: '🗣', label: '말하는 버튼', small: '사운드보드' },
        { id: 'therapy', tab: 'train', icon: '🏥', label: '치료견 봉사', small: '요양원·병동·도서관' },
        { id: 'day', tab: 'play', icon: '🕐', label: '하루 24시간', small: '아침부터 꿈까지' },
        { id: 'dream', tab: 'play', icon: '💤', label: '꿈 모드', small: '오늘 한 일이 꿈에' },
      ],
      park: [{ id: 'patrol', tab: 'train', icon: '🚓', label: '반려견 순찰대', small: '선발 · 밤 순찰' }],
      dogpark: [
        { id: 'rescue', tab: 'train', icon: '🔎', label: '구조견 아카데미', small: '알림 · 잔해 수색' },
        { id: 'playdate', tab: 'play', icon: '🤝', label: '놀이 약속', small: '동네 친구' },
      ],
      any: [{ id: 'friends', tab: 'log', icon: '🤝', label: '동네 친구', small: '사회성 지수' }, { id: 'dreamlog', tab: 'log', icon: '📔', label: '꿈 일기', small: '어젯밤 꿈' }],
    }
    const actionsFor = (mode) => (ACTIONS[mode] || []).concat(ACTIONS.any)
    function badgesHTML() {
      const s = S()
      const p = s.persona || R.personaOf(s.dog.name, s.dog.breed)
      const prof = R.profileOf(p)
      return [
        s.personaKnown ? `<li>🧠 성향 <b>${prof.icon} ${prof.label}</b></li>` : '',
        s.scent ? `<li>👃 냄새 세계 <b>${s.scent.best}/3</b></li>` : '',
        s.board ? `<li>🗣 말하는 버튼 <b>${s.board.words.length}단어</b> · 응답 ${s.board.best}/${s.board.total}</li>` : '',
        s.patrol && s.patrol.total ? `<li>🚓 순찰대 <b>${s.patrol.best}/8</b>${s.patrol.vest ? ' · 🦺 조끼' : ''}</li>` : '',
        s.therapy ? `<li>🏥 치료견 방문 <b>${s.therapy.visits}회</b></li>` : '',
        s.rescue ? `<li>🔎 구조견 체험 <b>${s.rescue.best}/4</b></li>` : '',
        s.dreams && s.dreams.length ? `<li>💤 꿈 일기 <b>${s.dreams.length}개</b></li>` : '',
        `<li>🤝 사회성 지수 <b>${R.socialScore(s)}</b>/100</li>`,
        s.day ? `<li>🕐 하루 24시간 <b>${s.day.best}/${s.day.total}</b></li>` : '',
      ].join('')
    }
    function leave() {
      clearScent(); app.classList.remove('scent-on', 'dream-on'); boardG.visible = false; rubbleG.visible = false; clock.hidden = true
    }

    return {
      ACTIONS, actionsFor, onFun, badgesHTML, dreamsHTML, leave,
      run: { persona: personaTest, dna, scent, buttons, patrol, therapy, rescue, dream, friends, playdate, day, dreamlog: async () => { fun('dreamlog'); await bigPanel('dream-view', `<div class="gc-head">📔 ${esc(F('{name}'))}의 꿈 일기</div>${dreamsHTML()}<p class="rp-note">강아지가 무슨 꿈을 꾸는지는 아직 아무도 몰라요. 그날 한 일로 상상해 본 꿈이에요.</p>`); return 1 } },
    }
  }
})()
