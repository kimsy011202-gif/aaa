/* 함께 사는 법 더하기: 조사(Fear Free · AKC · ASPCA · 동물보호법 안내 등)를 바탕으로 더한 활동 14가지
   ① 🤚 쓰다듬기 동의 테스트   : 3초 쓰다듬고 멈춘 뒤, 다시 다가오면 "더 해 줘", 떠나면 "그만"
   ② 🚦 몸짓 도감 + 카드 맞추기 : 신호등 색(초록·노랑·빨강)으로 몸짓 14가지. 활동에서 본 몸짓이 저절로 모인다
   ③ 🏠 보호소 입양 이야기      : 맞는 아이 고르기 → 첫 만남 → 3일 · 3주 · 3개월 (3-3-3 가이드)
   ④ 🐽 냄새 산책               : 소하로에서 줄을 느슨히, 냄새 맡는 시간을 기다려 주기
   ⑤ 🧒 어린이 안전             : 동생과 "지금 만져도 될까?" 카드
   ⑥ 📋 반려인 법규 체크        : 동물등록 · 인식표 · 목줄 2m · 공용 공간 · 배변 수거
   ⑦ ❌ 잘못된 훈련법 가려내기   : 흔한 오해 O/X
   ⑧ 🧩 노리개 장난감           : 콩 장난감 · 핥는 매트 · 퍼즐 · 노즈 매트 → 심심함 ↓
   ⑨ 🗓 돌봄 캘린더             : 이번 달 심장사상충 · 목욕 · 발톱 · 체형 · 검진 일정
   ⑩ 🐶 두 마리 함께 살기       : 입양한 아이가 집에 산다. 간식·장난감·관심을 공평하게
   ⑪ 🧑‍🏫 훈련사 체험           : 내가 훈련사가 되어 이웃의 고민을 상담하고 솔루션을 짠다
   ⑫ 🏅 업적                    : 지금까지 해낸 것들을 한 화면에
   ⑬ 🍫 위험한 음식 치우기      : 초콜릿·포도·자일리톨·양파·익힌 뼈는 치우고, 안전한 간식은 조금만 (→ /guide/toxic-foods.html)
   ⑭ 📣 이리와 리콜 게임        : 놀이터에서 언제·어떻게 부를까? 성공할 때 한 번, 오면 크게 보상 (→ /guide/recall.html)
   ⑮ 📚 가이드 책장             : 사이트의 훈련 글 32편을 4묶음으로 (새 탭). 거실 책장을 눌러도 열린다
   법규·의학 내용은 일반적인 안내예요. 최신 내용은 국가동물보호정보시스템 · 수의사에게 확인해 주세요.
   #skill 패널의 data-want 'tap:<id>'는 지금 눌러야 할 [data-in=<id>] 버튼 (자동 테스트가 읽는다). */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const V = (x, z) => new T.Vector3(x, 0, z)
  const V3 = (x, y, z) => new T.Vector3(x, y, z)
  const $ = (id) => document.getElementById(id)

  HG.More = function (W, cast, ctx) {
    const { dog, hands, fx, guest, leash } = cast
    const { U, R, F, esc, hold, save, fun } = ctx
    const sfx = HG.sfx
    const S = () => ctx.getS()
    const sk = $('skill')
    const emo = (k, o) => fx.emote(dog.emoteAnchor, k, o)
    const wait = (s) => hold(W.wait(s))
    const town = ctx.town
    const DP = HG.Town.DOGPARK
    const D = (x, z) => V(DP.x + x, DP.z + z)
    const buddyDog = () => town && town.pals[0]

    /* ---------- 공용 ---------- */
    async function ask(text, options, who = 'sys') {
      U.showLine({ who, text }, { hold: true })
      const o = await U.choose(options)
      U.hideDialog()
      ;(o.ok ? sfx.good : sfx.bad)()
      if (o.tip) { await U.say([{ who: 'sys', text: (o.ok ? '⭕ ' : '❌ ') + o.tip }]); U.hideDialog() }
      return o
    }
    const line = async (text, who = 'sys', guide) => { await U.say([{ who, text, guide }]); U.hideDialog() } // guide: 대사 아래 가이드 글 링크
    function panel(title, html, want = 'none') {
      sk.hidden = false
      sk.innerHTML = `<div class="sk-title">${title}</div>${html}`
      sk.dataset.want = want
    }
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
    // 닫기 버튼이 있는 큰 패널 (mv-panel: 자동 테스트가 닫는다)
    async function bigPanel(cls, html) {
      const p = U.showPanel(`grade-card great mv-panel ${cls}`, html + '<button type="button" class="btn btn-honey" data-cert="close">닫기</button>')
      await U.gate((ok) => { p.onclick = (e) => { if (e.target.closest('[data-cert=close]')) { p.onclick = null; ok() } } })
      U.hidePanel()
    }
    function front(dist = 0.9) {
      const pl = W.player
      const p = V(pl.pos.x - Math.sin(pl.yaw) * dist, pl.pos.z - Math.cos(pl.yaw) * dist)
      if (W.free(p.x, p.z, 0.2)) dog.place(p.x, p.z, 0).faceTo(pl.pos, true)
      return p
    }
    function living() { if (ctx.goLiving) ctx.goLiving() }
    function best(key, score, total, extra = {}) {
      const s = S()
      const old = s[key] || {}
      s[key] = { ...old, ...extra, best: Math.max(old.best || 0, score), last: score, total }
      save()
    }

    /* ---------- ② 몸짓 도감 ---------- */
    function dexAdd(ids, quiet) {
      const s = S()
      if (!s || s.phase !== 'done') return []
      s.dex = s.dex || {}
      const fresh = ids.filter((id) => !s.dex[id])
      fresh.forEach((id) => { s.dex[id] = Date.now() })
      if (fresh.length) {
        save()
        if (!quiet) U.toast(`📗 몸짓 도감에 ${fresh.map((id) => { const d = R.DEX.find((x) => x.id === id); return d.icon + ' ' + d.label }).join(' · ')} 추가! (${Object.keys(s.dex).length}/${R.DEX.length})`, 2600)
      }
      return fresh
    }
    function onFun(k) { if (R.DEX_FROM[k]) dexAdd(R.DEX_FROM[k]) }
    const COL = { g: ['🟢', '편안해요'], y: ['🟡', '불편해요 · 거리를 주세요'], r: ['🔴', '멈추세요 · 위험해요'] }
    function dexHTML() {
      const got = S().dex || {}
      return `<div class="gc-head">📗 몸짓 도감 <small>${Object.keys(got).length}/${R.DEX.length}</small></div>
        <p class="rp-sub">신호등처럼 읽어요: 🟢 편안 · 🟡 불편, 거리를 주세요 · 🔴 멈추세요</p>
        ${['g', 'y', 'r'].map((c) => `<h4 class="dx-h dx-${c}">${COL[c][0]} ${COL[c][1]}</h4><div class="dx-grid">${R.DEX.filter((d) => d.c === c).map((d) => got[d.id] ? `<div class="dx-card dx-${c}"><b>${d.icon} ${esc(d.label)}</b><span>${esc(d.desc)}</span></div>` : '<div class="dx-card dx-none"><b>❔ 아직 못 봤어요</b><span>활동하며 찾아보세요</span></div>').join('')}</div>`).join('')}
        <p class="rp-note">몸짓은 한 가지만 보지 말고 상황과 몸 전체를 함께 봐요. 노랑 신호에서 멈춰 주면 빨강까지 가지 않아요.</p>`
    }
    async function dex() {
      const pick = R.DEX.filter((_, i) => i % 2 === 0 || i === 13).slice(0, 8)
      await line('📗 몸짓 카드 맞추기: 카드에 적힌 몸짓을 보고 신호등 색을 골라요. 맞히면 도감에 모여요!')
      let score = 0
      for (let i = 0; i < pick.length; i++) {
        const d = pick[i]
        panel(`🚦 카드 ${i + 1}/${pick.length}`, `<div class="sk-fb dx-q">${d.icon} <b>${esc(d.label)}</b><br>${esc(d.desc.split('.')[0])}</div><div class="sk-btns">${btn('g', '🟢 편안 <kbd>1</kbd>')}${btn('y', '🟡 불편 <kbd>2</kbd>')}${btn('r', '🔴 위험 <kbd>3</kbd>')}</div>`, 'tap:' + d.c)
        const c = await tap()
        closePanel()
        if (c === d.c) { score++; sfx.ok(); dexAdd([d.id], true) } else { sfx.bad(); U.toast(`${d.icon} ${d.label}은(는) ${COL[d.c][0]} ${COL[d.c][1]}`, 2000) }
        await wait(0.2)
      }
      best('dexgame', score, pick.length)
      fun('dex')
      await bigPanel('dex-view', `<p class="rp-fun">🚦 이번 카드 ${score}/${pick.length}</p>` + dexHTML())
      return score
    }

    /* ---------- ① 쓰다듬기 동의 테스트 ---------- */
    const CONSENT = [
      { react: 'more', text: '손을 떼자 {name:이/가} 코로 내 손을 톡톡 밀며 몸을 기대요', go: () => { dog.setPose('sit', 'happy').lookAt(W.fpCam); emo('love', { particles: false }) } },
      { react: 'stop', text: '손을 떼자 {name:이/가} 몸을 부르르 털고 한 발짝 떨어져 앉아요', go: async () => { dog.setPose('stand', 'calm').lookAt(null); emo('💫', { particles: false }); const p = dog.root.position; await hold(dog.moveTo(V(p.x - 0.6, p.z - 0.3), { max: 0.8 })); dog.setPose('sit', 'calm') } },
      { react: 'more', text: '손을 떼자 {name:이/가} 벌러덩 누워 배를 보이며 꼬리를 살랑살랑, 내 손을 쳐다봐요', go: () => { dog.setPose('down', 'happy').lookAt(W.fpCam) } },
    ]
    async function consent() {
      await line('🤚 쓰다듬기 동의 테스트: 3초 쓰다듬고 손을 떼요. 다시 다가오면 "더 해 줘", 떠나거나 몸을 털면 "이제 그만"이에요. 강아지가 고를 수 있게 해 주는 거예요.')
      let score = 0
      for (let i = 0; i < CONSENT.length; i++) {
        const c = CONSENT[i]
        front(0.8)
        dog.setPose('sit', 'happy').lookAt(W.fpCam)
        hands.reach(dog.headWorld().add(V3(0, -0.12, 0)), 'pet')
        hands.pet(true)
        await wait(1.2)
        hands.pet(false)
        hands.setPose('rest')
        await c.go()
        panel(`🤚 ${i + 1}/${CONSENT.length} · 손을 뗐어요`, `<div class="sk-fb">${esc(F(c.text))}</div><div class="sk-btns">${btn('more', '🙆 "더 해 줘" — 조금 더 쓰다듬기 <kbd>1</kbd>')}${btn('stop', '🙅 "그만" — 쉬게 두기 <kbd>2</kbd>')}</div>`, 'tap:' + c.react)
        const a = await tap()
        closePanel()
        if (a === c.react) { score++; sfx.good(); if (a === 'more') { hands.reach(dog.headWorld().add(V3(0, -0.12, 0)), 'pet'); hands.pet(true); await wait(0.8); hands.pet(false); hands.setPose('rest') } }
        else { sfx.bad(); await line(a === 'more' ? '❌ 몸을 털고 떨어진 건 "이제 그만"이에요. 계속 만지면 다음엔 손을 피하게 될 수 있어요.' : '❌ 다시 다가와 기대는 건 "더 해 줘"예요. 원할 때 충분히 쓰다듬어 주세요.') }
        await wait(0.3)
      }
      best('consent', score, CONSENT.length)
      fun('consent')
      await line(`🤚 ${score}/${CONSENT.length}번 마음을 읽었어요. 사람도 아무 때나 껴안기면 불편하죠? 짧게 쓰다듬고 멈춰서 물어보는 습관이 신뢰를 쌓아요.`)
      return score
    }

    /* ---------- ③ 보호소 입양 이야기 · ⑩ 두 마리 함께 ---------- */
    async function adopt() {
      const s = S()
      if (s.buddy) {
        await line(`🏠 이미 ${s.buddy.name}와 함께 살고 있어요. 입양 이야기를 다시 돌아볼게요.`)
      }
      await line('🏠 동네 유기견 보호소(가상)에 봉사하러 왔어요. 입양은 평생을 약속하는 일이에요. 보호소에서 새 가족을 기다리는 아이들을 만나 볼까요? (3-3-3은 많이 쓰이는 대략적인 가이드예요. 아이마다 적응 속도는 달라요.)')
      const b = buddyDog()
      await U.wipe(null, () => {
        leash.detach()
        W.setLocation('dogpark')
        town && town.setRoam(false)
        W.placePlayer(D(-9.2, 0.2), V3(DP.x - 6.0, 0.2, DP.z + 0.1))
        dog.place(DP.x - 8.3, DP.z - 1.0, Math.PI / 2).setPose('sit', 'curious')
        if (town) {
          town.pals.forEach((d) => { d.root.visible = true })
          town.pals[0].place(DP.x - 6.2, DP.z + 1.0, -Math.PI / 2 - 0.4).setPose('crouch', 'anxious')
          town.pals[1].place(DP.x - 6.0, DP.z - 0.8, -Math.PI / 2 + 0.4).setPose('bow', 'excited')
        }
        hands.setPose('rest')
      })
      let score = 0
      const q1 = await ask('🏠 구석에서 조용히 지켜보는 푸들 "두부"와, 펄쩍펄쩍 뛰는 코기가 있어요. 우리 집은 아파트이고, 이미 강아지가 한 마리 있어요. 어떻게 고를까요?', [
        { ok: true, text: '봉사자와 상담해 성격·운동량·다른 개와의 궁합을 묻고, 우리 강아지와 만나 보게 한다', tip: '외모보다 생활과 맞는지가 중요해요. 이미 강아지가 있으면 둘의 궁합을 꼭 미리 봐요.' },
        { text: '제일 귀여운 아이를 그 자리에서 바로 데려간다', tip: '충동 입양은 파양으로 이어지기 쉬워요. 생활에 맞는지 충분히 생각해요.' },
        { text: '불쌍하니 두 마리 다 데려간다', tip: '마음은 따뜻하지만, 돌볼 수 있는 시간·공간·비용을 먼저 따져 봐요.' },
      ])
      if (q1.ok) score++
      // 첫 만남: 중립 장소에서 나란히 걷기
      if (b) b.place(DP.x - 6.4, DP.z + 1.6, -Math.PI / 2).setPose('stand', 'anxious')
      const q2 = await ask('🐕 우리 강아지와 두부의 첫 만남이에요', [
        { ok: true, text: '집이 아닌 넓은 곳에서, 줄을 느슨히 잡고 거리를 두고 나란히 걷다가 천천히 냄새 맡게 한다', tip: '중립 장소에서 나란히 걷기(평행 산책)로 시작하면 서로 덜 긴장해요. 몸이 굳으면 거리를 다시 벌려요.' },
        { text: '집 거실에서 바로 얼굴을 맞대게 한다', tip: '내 집(영역)에서 갑자기 만나면 지키려는 마음이 커질 수 있어요.' },
        { text: '둘 다 줄을 짧게 당겨 코앞에서 인사시킨다', tip: '줄이 팽팽하면 긴장이 전해져요. 줄은 느슨하게!' },
      ])
      if (q2.ok) {
        score++
        if (b) { b.setPose('stand', 'calm'); await hold(b.moveTo(D(-7.4, -0.4), { max: 0.7 })); b.setPose('sniff', 'curious') }
        dog.setPose('sniff', 'curious')
      }
      // 3일
      await U.wipe(null, () => {
        town && town.pals[1] && (town.pals[1].root.visible = false)
        living()
        if (b) b.place(-3.2, -1.6, 0.6).setPose('crouch', 'anxious').lookAt(null)
      })
      if (b) fx.emote(b.emoteAnchor, 'anxious', { particles: false })
      const q3 = await ask('📅 3일: 두부가 거실 구석에서 꼼짝 않고, 밥도 조금만 먹어요', [
        { ok: true, text: '조용한 자리를 마련해 주고, 손님·목욕·긴 산책은 미룬다. 스스로 다가올 때까지 기다린다', tip: '처음 며칠은 모든 게 낯설어 압도돼 있어요. "감압 시간"을 주는 게 먼저예요.' },
        { text: '환영 파티를 열어 친척들을 초대한다', tip: '새 사람·소리가 한꺼번에 몰리면 더 겁먹어요. 축하는 나중에!' },
        { text: '냄새 나니 바로 목욕·미용을 시킨다', tip: '아직 몸을 맡길 만큼 믿음이 없어요. 몇 주 뒤에 천천히 해요.' },
      ])
      if (q3.ok) { score++; if (b) b.setPose('down', 'calm') }
      const q4 = await ask('📅 3주: 두부가 집에 익숙해지면서 우리 강아지 밥그릇을 기웃거려요', [
        { ok: true, text: '밥은 떨어진 자리에서 따로 주고, 같은 시간에 밥·산책·잠자기로 하루 일과를 만든다', tip: '규칙적인 하루가 "여기서는 다음에 뭐가 올지 알 수 있어"라는 안정감을 줘요. 밥그릇·장난감은 각자 따로!' },
        { text: '사이좋게 한 그릇에 같이 먹인다', tip: '한 그릇은 다툼(자원 지키기)의 원인이 될 수 있어요.' },
        { text: '아직 어색하니 일과 없이 그때그때 한다', tip: '예측할 수 있는 하루가 적응을 빠르게 해 줘요.' },
      ])
      if (q4.ok) score++
      if (b) { b.setPose('stand', 'happy'); await hold(b.moveTo(V(-1.2, 0.2), { max: 0.8 })); b.setPose('sit', 'happy').lookAt(W.fpCam) }
      const q5 = await ask('📅 3개월: 두부가 꼬리를 흔들며 반겨요. 이제 진짜 가족이 된 것 같아요', [
        { ok: true, text: '동물등록(30일 이내)과 인식표를 챙기고, 기본 훈련을 시작한다. 두 아이 모두와 따로 노는 시간도 만든다', tip: '이때쯤 진짜 성격이 보이기 시작해요. 새로운 곳은 천천히, 훈련은 짧고 즐겁게!' },
        { text: '이제 다 적응했으니 무엇이든 한 번에 해 본다', tip: '적응은 계속돼요. 새로운 경험은 여전히 한 걸음씩.' },
        { text: '새 아이에게만 관심을 쏟는다', tip: '원래 있던 강아지가 소외감을 느낄 수 있어요. 둘 다 챙겨요.' },
      ])
      if (q5.ok) score++
      s.adopt = { done: true, best: Math.max((s.adopt && s.adopt.best) || 0, score), total: 5 }
      s.buddy = s.buddy || { name: '두부', breed: 'poodle', since: Date.now() }
      save()
      fun('adopt')
      town && town.setRoam(true)
      await line(`🏠 입양 이야기 ${score}/5. 두부가 우리 집 가족이 됐어요! 앞으로 거실에서 함께 지내요. 🐶 두 마리 함께 살기도 해 볼 수 있어요.`)
      return score
    }
    // 거실에 두부가 산다 (장소를 옮길 때마다 town.leave()가 숨기므로 다시 보여 준다)
    function onPlace(mode) {
      const s = S(), b = buddyDog()
      if (!b || !s || !s.buddy || s.phase !== 'done') return
      if (mode === 'house') { b.root.visible = true; b.stop(); b.place(-2.6, -1.4, 0.7).setPose('down', 'calm') }
    }
    async function buddy() {
      const s = S(), b = buddyDog()
      if (!s.buddy || !b) { await line('🐶 먼저 🏠 보호소 입양 이야기로 두 번째 가족을 맞이해요.'); return 0 }
      b.root.visible = true
      b.place(-1.1, 0.3, 0).faceTo(W.player.pos, true).setPose('sit', 'happy')
      front(0.9)
      await line(`🐶 ${esc(s.buddy.name)}와 {name}, 두 마리와 함께 사는 법을 연습해요. 핵심은 "공평하게, 각자 따로"예요.`)
      let score = 0
      const qs = [
        { text: '🦴 간식을 주려는데 두 마리가 동시에 달려와요', opts: [
          { ok: true, text: '한 마리씩 이름을 불러 앉게 하고, 떨어진 자리에서 차례로 준다', tip: '이름을 부르고 차례로 주면 서로 빼앗을 일이 없어요.' },
          { text: '바닥에 한 줌 뿌려 둔다', tip: '바닥에 뿌리면 빠른 아이만 먹고 다툼이 생길 수 있어요.' },
          { text: '먼저 온 아이에게만 준다', tip: '늘 밀리는 아이는 스트레스를 받아요.' },
        ] },
        { text: '🧸 두부가 장난감을 깔고 앉아 {name:이/가} 다가오면 몸이 굳어요', opts: [
          { ok: true, text: '장난감을 넉넉히 각자 주고, 굳기·으르렁 신호가 보이면 사이를 벌려 쉬게 한다', tip: '자원을 지키는 신호를 무시하면 싸움으로 번질 수 있어요. 각자 것을 주고 거리를 줘요.' },
          { text: '"사이좋게 놀아야지" 하고 장난감을 빼앗아 다른 아이에게 준다', tip: '빼앗으면 다음엔 더 세게 지키려 할 수 있어요.' },
          { text: '알아서 해결하게 둔다', tip: '굳기는 빨강 신호예요. 사람이 먼저 거리를 만들어 줘요.' },
        ] },
        { text: '🎾 둘이 신나게 놀다가 점점 거칠어져요', opts: [
          { ok: true, text: '불러서 잠깐 쉬게 하고(간식), 둘 다 차분해지면 다시 놀게 한다', tip: '놀이 중간 휴식은 과열을 막아 줘요. 놀이터에서 배운 그대로예요.' },
          { text: '재밌어 보이니 끝까지 둔다', tip: '거친 놀이가 계속되면 한쪽이 겁먹거나 다칠 수 있어요.' },
          { text: '큰 소리로 혼낸다', tip: '혼내면 긴장이 더 커져요. 부르고 쉬게 해요.' },
        ] },
      ]
      for (const q of qs) {
        const o = await ask(q.text, q.opts)
        if (o.ok) { score++; fx.emote(b.emoteAnchor, 'love', { particles: false }); emo('love', { particles: false }) }
      }
      fun('buddy')
      best('buddyQ', score, qs.length)
      b.setPose('down', 'calm')
      await line(`🐶 ${score}/${qs.length}. 두 마리는 두 배로 행복하지만, 각자의 그릇·장난감·쉬는 자리와 1:1 시간이 꼭 필요해요.`)
      return score
    }

    /* ---------- ④ 냄새 산책 ---------- */
    async function sniff() {
      await line('🐽 냄새 산책: 오늘은 멀리 가는 게 목표가 아니에요. 줄을 느슨하게 잡고, {name:이/가} 냄새를 맡을 때 기다려 줘요. 냄새 맡기는 강아지의 신문 읽기예요. 10분만 해도 머리를 많이 써서 푹 쉬어요.')
      const SPOTS = [
        { a: Math.PI / 2 - 0.25, text: '가로수 밑동에 코를 박고 킁킁…', ok: 'wait' },
        { a: Math.PI / 2 - 0.55, text: '전봇대 옆 풀숲을 오래오래 맡아요', ok: 'wait' },
        { a: Math.PI / 2 - 0.85, text: '바닥에 떨어진 닭뼈 냄새에 코가 쏠려요!', ok: 'leave' },
        { a: Math.PI / 2 - 1.15, text: '화단 가장자리를 천천히 따라가며 맡아요', ok: 'wait' },
      ]
      let score = 0
      for (let i = 0; i < SPOTS.length; i++) {
        const sp = SPOTS[i]
        const p = W.trackPoint(sp.a, -0.1)
        dog.setPose('stand', 'happy')
        await hold(dog.moveTo(p, { max: 1.1 }))
        W.placePlayer(W.trackPoint(sp.a + 0.12, -0.3), p.clone().setY(0.2))
        dog.setPose('sniff', 'curious')
        panel(`🐽 냄새 산책 ${i + 1}/${SPOTS.length}`, `<div class="sk-fb">${esc(F('{name:이/가} ')) + esc(sp.text)}</div><div class="sk-btns">${btn('wait', '⏳ 줄 느슨히, 다 맡을 때까지 기다리기 <kbd>1</kbd>')}${btn('pull', '➡ 줄을 당겨 계속 걷기 <kbd>2</kbd>')}${btn('leave', '🙅 "놔둬" 하고 자리 피하기 <kbd>3</kbd>')}</div>`, 'tap:' + sp.ok)
        const a = await tap()
        closePanel()
        if (a === sp.ok) {
          score++; sfx.ok()
          if (a === 'wait') { await wait(1.0); emo('comfy', { particles: false }) } else { dog.setPose('stand', 'calm').lookAt(W.fpCam); hands.setPose('treat'); sfx.crunch(); await wait(0.5); hands.setPose('leash') }
        } else {
          sfx.bad()
          await line(sp.ok === 'leave' ? '❌ 닭뼈는 삼키면 위험해요. 냄새 산책이어도 위험한 건 "놔둬" 하고 피해요. 해가 없는 냄새는 마음껏!' : a === 'pull' ? '❌ 냄새를 맡는 중에 당기면 산책이 "끌려다니기"가 돼요. 잠깐 기다려 주세요.' : '❌ 위험한 게 아니면 마음껏 맡게 해 주세요.')
        }
      }
      best('sniff', score, SPOTS.length)
      fun('sniff')
      const s = S()
      if (ctx.cond) ctx.cond('sniff')
      s.g && U.renderGauges(R.addGauges(s, { bond: score, stress: -score }))
      await line(`🐽 ${score}/${SPOTS.length}. 걸은 거리는 짧아도 심심함이 쑥 내려갔어요. 줄을 느슨히 잡고 기다려 주는 산책이 강아지에겐 최고의 선물이에요.`)
      return score
    }

    /* ---------- ⑤ 어린이 안전 ---------- */
    const KIDS = [
      { text: '{name:이/가} 밥을 먹고 있어요', ok: 'no', pose: 'eat', why: '먹을 때는 그릇을 지키고 싶어 해요. 다 먹을 때까지 기다려요.' },
      { text: '{name:이/가} 쿨쿨 자고 있어요', ok: 'no', pose: 'down', mood: 'sleepy', why: '자다가 깜짝 놀라면 물 수 있어요. 깨어 있을 때 놀아요.' },
      { text: '{name:이/가} 꼬리를 흔들며 장난감을 물고 다가와요. 보호자가 옆에 있어요', ok: 'yes', pose: 'stand', mood: 'happy', why: '어른과 함께, 손등 냄새를 먼저 맡게 하고 가슴·어깨를 살살!' },
      { text: '{name:이/가} 뼈 간식을 씹다가 굳어서 쳐다봐요', ok: 'no', pose: 'eat', mood: 'guard', why: '굳고 쳐다보는 건 "내 거야, 오지 마" 빨강 신호예요.' },
      { text: '{name:이/가} 식탁 밑에 들어가 꼬리를 말고 있어요', ok: 'no', pose: 'crouch', mood: 'anxious', why: '숨은 곳은 강아지의 안전 지대예요. 따라 들어가지 않아요.' },
      { text: '{name:이/가} 동생 옆에 와서 앉아 몸을 기대요. 엄마가 옆에 있어요', ok: 'yes', pose: 'sit', mood: 'happy', why: '스스로 다가와 기대면 "좋아요"예요. 살살 쓰다듬고 3초마다 멈춰 봐요.' },
    ]
    async function kidsafe() {
      const fam = ctx.family
      const kid = fam && fam.kid
      if (kid) kid.show(true).place(0.5, 0.6, -Math.PI / 2).setPose('idle').setMood('warm')
      await line('🧒 동생과 함께 "지금 만져도 될까?" 카드를 풀어요. 강아지 물림 사고는 대부분 아는 강아지와 집에서 일어나요. 규칙을 알면 아이도 강아지도 안전해요.', 'kid')
      let score = 0
      for (let i = 0; i < KIDS.length; i++) {
        const k = KIDS[i]
        dog.place(-0.4, 0.5, 0).faceTo(V(0.5, 0.6), true).setPose(k.pose, k.mood || 'calm')
        if (k.ok === 'no' && k.mood === 'guard') dog.growl()
        panel(`🧒 카드 ${i + 1}/${KIDS.length}`, `<div class="sk-fb">${esc(F(k.text))}</div><div class="sk-btns">${btn('yes', '🟢 만져도 돼요 (어른과 함께) <kbd>1</kbd>')}${btn('no', '🔴 지금은 그냥 둬요 <kbd>2</kbd>')}</div>`, 'tap:' + k.ok)
        const a = await tap()
        closePanel()
        if (a === k.ok) { score++; sfx.good() } else sfx.bad()
        U.toast(`${a === k.ok ? '⭕' : '❌'} ${k.why}`, 2400)
        await wait(0.6)
      }
      best('kidsafe', score, KIDS.length)
      fun('kidsafe')
      dog.setPose('sit', 'happy')
      await line(score === KIDS.length ? '나 이제 강아지 마음 다 알아! 먹을 때·잘 때·숨었을 때는 그냥 두기!' : '헷갈렸던 건 다시 외울게. 먹을 때, 잘 때, 숨었을 때, 굳었을 때는 그냥 두기!', 'kid')
      await line('👪 아이와 강아지만 따로 두지 않는 게 가장 중요한 규칙이에요. 어른이 늘 함께 지켜봐 주세요.', 'sys', 'kids-and-dogs')
      return score
    }

    /* ---------- ⑥ 반려인 법규 · ⑦ 잘못된 훈련법 ---------- */
    const LAW = [
      { q: '📋 강아지를 데려왔어요. 동물등록은 언제까지 해야 할까요?', o: [
        { ok: true, text: '데려온 날부터 30일 안에 (생후 2개월 이상이면 등록 대상)', tip: '반려 목적의 생후 2개월 이상 개는 등록해야 해요. 이사·연락처가 바뀌면 변경 신고도 해요.' },
        { text: '1년 안에만 하면 된다', tip: '30일 안이에요. 늦으면 과태료가 나올 수 있어요.' },
        { text: '집에서만 키우면 안 해도 된다', tip: '집에서만 지내도 등록 대상이에요. 잃어버렸을 때 집을 찾는 가장 확실한 방법이에요.' },
      ] },
      { q: '🏷 산책할 때 인식표에는 무엇을 적을까요?', o: [
        { ok: true, text: '보호자 이름 · 연락처 · 동물등록번호', tip: '외출할 땐 인식표를 달아야 해요. 잃어버렸을 때 바로 연락이 닿아요.' },
        { text: '강아지 이름만 예쁘게', tip: '이름만으로는 보호자를 찾을 수 없어요.' },
        { text: '등록했으면 인식표는 필요 없다', tip: '마이크로칩은 리더기가 있어야 읽혀요. 인식표는 누구나 바로 볼 수 있어요.' },
      ] },
      { q: '🦮 바깥 산책 때 목줄 길이는?', o: [
        { ok: true, text: '2m 이내로 잡는다', tip: '공공장소에서는 목줄·가슴줄을 2m 이내로 해야 해요. 자동 줄이라도 길이를 고정해요.' },
        { text: '강아지가 자유롭게 10m 자동 줄을 끝까지 풀어 준다', tip: '긴 줄은 다른 사람·자전거와 엉켜 사고가 날 수 있어요.' },
        { text: '착한 강아지면 줄 없이 다녀도 된다', tip: '아무리 순해도 바깥에서는 줄을 해야 해요.' },
      ] },
      { q: '🛗 아파트 엘리베이터·복도 같은 공용 공간에서는?', o: [
        { ok: true, text: '강아지를 안거나, 목줄을 목덜미 가까이 짧게 잡는다', tip: '공동주택 공용 공간에서는 안거나 줄을 짧게 잡아 움직임을 제한해야 해요.' },
        { text: '복도는 집 앞이니 줄을 풀어도 된다', tip: '복도도 이웃과 함께 쓰는 공간이에요.' },
        { text: '엘리베이터 안에서 냄새를 마음껏 맡게 둔다', tip: '좁은 곳에선 짧게! 이웃을 배려해요.' },
      ] },
      { q: '💩 산책 중 {name:이/가} 똥을 쌌어요', o: [
        { ok: true, text: '배변 봉투로 바로 치운다 (늘 봉투를 챙긴다)', tip: '배설물은 바로 수거해야 해요. 소변은 물을 뿌려 주면 더 좋아요.' },
        { text: '풀밭이니 그냥 둔다', tip: '풀밭이라도 치워야 해요. 다른 강아지에게 병을 옮길 수도 있어요.' },
        { text: '사람이 없으면 그냥 간다', tip: '보는 사람이 없어도 펫티켓은 그대로!' },
      ] },
    ]
    const MYTH = [
      { q: '❓ 배변 실수를 하면 코를 대고 혼내야 다시 안 한다', o: [
        { text: '⭕ 맞다', tip: '혼나면 "보호자 앞에서 싸면 혼난다"로 배워 숨어서 싸게 돼요.' },
        { ok: true, text: '❌ 아니다 — 말없이 치우고, 성공할 때 칭찬', tip: '성공한 순간 칭찬·간식이 가장 빠른 길이에요.' },
      ] },
      { q: '❓ 강아지는 "서열"을 잡아 줘야 말을 듣는다 (먼저 먹기, 뒤집어 누르기)', o: [
        { text: '⭕ 맞다', tip: '뒤집어 누르기 같은 방법은 두려움과 공격성을 키울 수 있어요.' },
        { ok: true, text: '❌ 아니다 — 좋은 행동을 보상으로 가르친다', tip: '요즘 행동학은 서열보다 "무엇을 하면 좋은 일이 생기는지" 가르치는 방법을 권해요.' },
      ] },
      { q: '❓ 으르렁거리면 크게 혼내서 못 하게 해야 한다', o: [
        { text: '⭕ 맞다', tip: '으르렁을 혼내면 경고 없이 바로 무는 강아지가 될 수 있어요.' },
        { ok: true, text: '❌ 아니다 — 으르렁은 고마운 경고, 거리를 주고 원인을 찾는다', tip: '으르렁은 "불편해요"라는 소중한 의사 표현이에요.' },
      ] },
      { q: '❓ 꼬리를 흔들면 항상 기분이 좋은 것이다', o: [
        { text: '⭕ 맞다', tip: '빠르고 뻣뻣하게 높이 흔드는 꼬리는 긴장·흥분일 수 있어요.' },
        { ok: true, text: '❌ 아니다 — 꼬리 높이·속도·몸 전체를 함께 본다', tip: '엉덩이까지 말랑하게 흔들면 반가움, 뻣뻣하면 긴장일 수 있어요.' },
      ] },
      { q: '❓ 분리불안은 일부러 오래 혼자 두면 익숙해진다', o: [
        { text: '⭕ 맞다', tip: '무서운 걸 오래 겪으면 더 심해질 수 있어요.' },
        { ok: true, text: '❌ 아니다 — 아주 짧은 외출부터 천천히 늘린다', tip: '🚪 외출 연습처럼 짧게 시작해서 성공을 쌓아요.' },
      ] },
    ]
    async function quizSet(key, list, intro, outro, guide) {
      await line(intro)
      let score = 0
      for (const q of list) { const o = await ask(q.q, q.o); if (o.ok) score++ }
      best(key, score, list.length)
      fun(key)
      await line(outro(score, list.length), 'sys', guide)
      return score
    }
    const law = () => quizSet('law', LAW, '📋 반려인이 꼭 알아야 할 규칙이에요. (2026년 동물보호법 안내를 바탕으로 했어요. 바뀔 수 있으니 국가동물보호정보시스템에서 최신 내용을 확인해 주세요.)', (s, n) => `📋 ${s}/${n}. 규칙은 강아지와 이웃 모두를 지키는 약속이에요.`, 'petiquette')
    const myth = () => quizSet('myth', MYTH, '❌ 예전엔 흔했지만 지금은 권하지 않는 훈련법이 많아요. 맞는 말일까요, 틀린 말일까요?', (s, n) => `❌ ${s}/${n}. 혼내기보다 "잘했을 때 보상"이 강아지와의 신뢰를 지켜요.`, 'clicker-training')

    /* ---------- ⑧ 노리개 장난감 ---------- */
    const TOYS = [
      { id: 'kong', icon: '🥎', label: '속을 채운 콩 장난감', pose: 'down', tip: '사료나 간식을 넣어 주면 꺼내 먹느라 한참 집중해요. 얼려 두면 더 오래가요.' },
      { id: 'lick', icon: '🟣', label: '핥는 매트', pose: 'eat', tip: '핥는 행동은 마음을 차분하게 해 줘요. 목욕·발톱 깎기 때도 좋아요.' },
      { id: 'puzzle', icon: '🧩', label: '간식 퍼즐', pose: 'sniff', tip: '머리를 써서 뚜껑을 밀고 열어요. 쉬운 단계부터!' },
      { id: 'snuffle', icon: '🌾', label: '노즈 매트', pose: 'sniff', tip: '천 사이사이에 숨긴 사료를 코로 찾아요. 집 안 노즈워크예요.' },
    ]
    async function toys() {
      await line('🧩 노리개 장난감: 심심할 때 머리와 코를 쓰게 해 주는 장난감이에요. 혼자 있는 시간을 덜 지루하게 해 줘요.')
      const o = await ask('🧩 오늘은 어떤 장난감을 줄까요?', TOYS.map((t) => ({ id: t.id, text: `${t.icon} ${t.label}`, ok: true })))
      const t = TOYS.find((x) => x.id === o.id)
      front(0.9)
      dog.setPose(t.pose, 'happy').lookAt(null)
      sfx.pop()
      await wait(1.2)
      emo('comfy', { particles: false })
      await line(`${t.icon} ${t.tip}`)
      let score = 1
      const q = await ask('🚪 외출하기 전에 노리개 장난감을 준다면?', [
        { ok: true, text: '나가기 직전에 주고 조용히 나간다 → "보호자가 나가면 좋은 게 생긴다"', tip: '외출과 즐거운 일을 연결해 줘요. 처음 몇 번은 집에서 써 보며 안전한지 지켜봐요.' },
        { text: '처음 보는 장난감을 주고 바로 오래 외출한다', tip: '처음엔 어떻게 갖고 노는지, 삼키지 않는지 꼭 지켜봐요.' },
        { text: '망가져도 계속 쓴다', tip: '조각이 떨어진 장난감은 삼킬 수 있어 바로 바꿔요.' },
      ])
      if (q.ok) score++
      if (ctx.cond) ctx.cond('toy')
      const s = S()
      s.toys = { last: t.id, best: Math.max((s.toys && s.toys.best) || 0, score) }
      save()
      fun('toys')
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      return score
    }

    /* ---------- ⑨ 돌봄 캘린더 ---------- */
    function calendarHTML(date = new Date()) {
      const y = date.getFullYear(), m = date.getMonth()
      const ev = R.careEvents(y, m, S())
      const first = new Date(y, m, 1).getDay()
      const days = new Date(y, m + 1, 0).getDate()
      const today = date.getDate()
      const cells = []
      for (let i = 0; i < first; i++) cells.push('<div class="cal-c cal-empty"></div>')
      for (let d = 1; d <= days; d++) cells.push(`<div class="cal-c ${d === today ? 'cal-today' : ''}"><b>${d}</b>${(ev[d] || []).map((e) => `<i title="${esc(e.text)}">${e.icon}</i>`).join('')}</div>`)
      const todo = ev[today] || []
      const list = Object.entries(ev).map(([d, es]) => es.map((e) => `<li><b>${m + 1}/${d}</b> ${e.icon} ${esc(e.text)}</li>`).join('')).join('')
      return `<div class="gc-head">🗓 ${esc(F('{name}'))}의 ${y}년 ${m + 1}월 돌봄 캘린더</div>
        <p class="rp-sub">${todo.length ? `오늘 할 일: ${todo.map((e) => e.icon + ' ' + esc(e.text)).join(' · ')}` : '오늘은 특별한 일정이 없어요. 양치는 매일!'}</p>
        <div class="cal-grid">${['일', '월', '화', '수', '목', '금', '토'].map((w) => `<div class="cal-w">${w}</div>`).join('')}${cells.join('')}</div>
        <ul class="cal-list">${list}</ul>
        <p class="rp-note">게임 속 권장 주기예요. 실제 예방약·접종·검진 일정은 수의사와 정해 주세요. 🩺 건강검진을 받으면 다음 검진 날짜가 표시돼요.</p>`
    }
    async function calendar() {
      fun('calendar')
      await bigPanel('cal-view', calendarHTML())
      return 1
    }
    function todayToast() {
      const s = S()
      if (!s || s.phase !== 'done') return
      const d = new Date()
      const ev = R.careEvents(d.getFullYear(), d.getMonth(), s)[d.getDate()]
      if (ev && ev.length) setTimeout(() => U.toast(`🗓 오늘의 돌봄: ${ev.map((e) => e.icon + ' ' + e.text).join(' · ')} [📒 기록 → 돌봄 캘린더]`, 3000), 2800)
    }

    /* ---------- ⑪ 훈련사 체험 ---------- */
    const CASES = [
      {
        client: '산책만 나가면 우리 코코가 줄을 너무 당겨서 팔이 빠질 것 같아요.', dog: 1, pose: 'lunge', mood: 'excited',
        steps: [
          { q: '🧑‍🏫 상담 1: 먼저 무엇부터 할까요?', o: [
            { ok: true, text: '"언제부터, 어떤 상황에서, 하루 산책은 얼마나 하세요?" 하고 생활을 자세히 묻는다', tip: '솔루션보다 관찰과 질문이 먼저예요. 원인이 다르면 방법도 달라요.' },
            { text: '"다 똑같아요" 하고 바로 초크 체인을 권한다', tip: '목을 조이는 도구는 통증과 두려움을 줄 수 있어요.' },
            { text: '"원래 그런 견종이에요" 하고 끝낸다', tip: '견종 성향은 참고일 뿐, 바꿀 수 있는 습관이 많아요.' },
          ] },
          { q: '🔍 들어 보니 산책은 주말에만 가끔, 나가면 신나서 바로 뛰어나간대요. 원인은?', o: [
            { ok: true, text: '남는 에너지 + "당기면 앞으로 간다"는 경험이 쌓였다', tip: '당겨서 앞으로 가게 되면 당기기가 보상받아요.' },
            { text: '보호자를 무시해서', tip: '무시가 아니라 배운 대로 하는 거예요.' },
            { text: '목줄이 예쁘지 않아서', tip: '목줄 색보다 경험이 원인이에요.' },
          ] },
          { q: '🛠 솔루션은?', o: [
            { ok: true, text: '당기면 멈추고, 줄이 느슨해지면 다시 걷기 + 옆에 오면 간식. 산책은 매일 짧게라도', tip: '"느슨한 줄 = 앞으로 간다"를 가르치는 방법이에요. 가슴줄도 도움이 돼요.' },
            { text: '당길 때마다 줄을 홱 잡아챈다', tip: '아프게 하면 산책 자체를 무서워할 수 있어요.' },
            { text: '산책을 아예 끊는다', tip: '에너지가 더 쌓여 문제가 커져요.' },
          ] },
        ],
      },
      {
        client: '출근하면 우리 몽이가 하루 종일 짖는다고 옆집에서 연락이 왔어요…', dog: 0, pose: 'howl', mood: 'anxious',
        steps: [
          { q: '🧑‍🏫 상담 2: 먼저 무엇을 확인할까요?', o: [
            { ok: true, text: '펫캠으로 혼자 있을 때 언제부터 어떻게 행동하는지 함께 본다', tip: '혼자 있을 때 모습은 보호자도 몰라요. 관찰이 먼저예요.' },
            { text: '짖음 방지 목걸이부터 권한다', tip: '원인이 불안이라면 벌은 불안을 키울 수 있어요.' },
            { text: '"강아지는 원래 짖어요" 하고 넘어간다', tip: '이웃과의 문제이기도 하고, 강아지가 힘들다는 신호일 수 있어요.' },
          ] },
          { q: '🔍 영상을 보니 문이 닫히자마자 문 앞에서 낑낑대고 하울링해요. 원인은?', o: [
            { ok: true, text: '혼자 남는 것에 대한 불안 (분리 관련 문제)', tip: '나가자마자 시작되면 불안일 가능성이 커요. 심하면 수의사와도 상담해요.' },
            { text: '심심해서 장난치는 것', tip: '나가자마자 문 앞에서 우는 건 장난보다 불안에 가까워요.' },
            { text: '보호자에게 복수하는 것', tip: '강아지는 복수하지 않아요.' },
          ] },
          { q: '🛠 숙제를 어떻게 낼까요?', o: [
            { ok: true, text: '아주 짧은 외출(몇 초~몇 분)부터 성공을 쌓고, 나가기 전 노리개 장난감, 돌아와선 차분한 인사', tip: '성공할 수 있는 짧은 시간부터 천천히 늘리는 게 핵심이에요.' },
            { text: '익숙해지게 첫날부터 하루 종일 혼자 둔다', tip: '무서운 걸 오래 겪게 하면 더 심해질 수 있어요.' },
            { text: '나갈 때마다 길게 작별 인사를 한다', tip: '거창한 작별은 오히려 긴장을 키울 수 있어요.' },
          ] },
        ],
      },
      {
        client: '택배 기사님만 오면 우리 보리가 현관으로 달려가 미친 듯이 짖어요.', dog: 1, pose: 'alert', mood: 'angry',
        steps: [
          { q: '🧑‍🏫 상담 3: 첫 질문은?', o: [
            { ok: true, text: '"초인종 소리부터인가요, 사람이 보일 때부터인가요?" 하고 시작 신호를 묻는다', tip: '무엇이 시작 신호인지 알아야 그 자극부터 바꿔 줄 수 있어요.' },
            { text: '"혼내면 금방 고쳐져요"라고 말한다', tip: '혼내면 "손님 = 나쁜 일"이 더 굳어질 수 있어요.' },
            { text: '"택배를 받지 마세요"라고 한다', tip: '피하기만 해서는 해결되지 않아요.' },
          ] },
          { q: '🔍 초인종이 울리면 바로 짖으며 달려간대요. 원인은?', o: [
            { ok: true, text: '초인종 = 낯선 사람이 온다는 경계 + 짖으면 사람이 간다는 경험', tip: '짖으면 택배 기사님이 떠나니, 짖기가 "효과 있다"고 배워요.' },
            { text: '택배 기사님이 싫어서', tip: '사람 자체보다 상황을 배운 거예요.' },
            { text: '우리 집이 좁아서', tip: '집 크기보다 경험과 학습이 원인이에요.' },
          ] },
          { q: '🛠 솔루션은?', o: [
            { ok: true, text: '초인종 소리를 작게 틀고 차분하면 간식(둔감화) + 초인종이 울리면 "하우스"로 가는 연습', tip: '소리를 아주 작게 시작해 "초인종 = 간식"으로 바꿔 줘요. 기존 방문객 솔루션 그대로예요.' },
            { text: '짖을 때 물을 뿌린다', tip: '벌은 두려움을 키울 수 있어요.' },
            { text: '초인종을 떼어 버리고 끝낸다', tip: '다른 소리(노크·발소리)에도 짖게 될 수 있어요.' },
          ] },
        ],
      },
    ]
    async function coach() {
      await line('🧑‍🏫 훈련사 체험: 오늘은 내가 훈련사! 이웃 보호자들이 고민을 들고 찾아왔어요. 질문 → 원인 → 솔루션 순서로 상담해 봐요.')
      let score = 0, total = 0
      for (let i = 0; i < CASES.length; i++) {
        const c = CASES[i]
        const pd = town && town.pals[c.dog]
        await U.wipe(null, () => {
          living()
          guest.show(true).place(-1.4, -0.6, Math.PI / 4).setPose('idle').setMood('normal')
          if (pd) { pd.root.visible = true; pd.stop(); pd.place(-0.6, -0.2, Math.PI / 4).setPose(c.pose, c.mood) }
          dog.place(-3.0, 1.6, 0.4).setPose('down', 'calm')
          W.placePlayer(V(1.2, 1.6), V3(-1.0, 0.9, -0.4))
        })
        if (c.pose === 'howl' && pd) pd.bark(1, 0.9)
        await line(`🙋 ${c.client}`, 'client')
        let caseScore = 0
        for (const st of c.steps) { const o = await ask(st.q, st.o); total++; if (o.ok) { score++; caseScore++ } }
        if (pd) pd.setPose('sit', 'calm')
        guest.setMood('warm')
        await line(caseScore === c.steps.length ? '🙋 이유를 알고 나니 할 수 있을 것 같아요! 오늘부터 숙제 해 볼게요.' : '🙋 음… 조금 더 생각해 볼게요.', 'client')
        if (pd) pd.root.visible = false
      }
      guest.show(false)
      const s = S()
      s.coach = { cases: ((s.coach && s.coach.cases) || 0) + CASES.length, best: Math.max((s.coach && s.coach.best) || 0, score), total }
      save()
      fun('coach')
      living()
      onPlace('house')
      const rank = score === total ? '🏅 명훈련사' : score >= total * 0.6 ? '🎓 견습 훈련사' : '📚 공부 중인 훈련사'
      await line(`🧑‍🏫 상담 ${score}/${total} · ${rank}. 좋은 훈련사는 혼내는 법이 아니라, 왜 그런지 묻고 강아지가 성공할 수 있게 작게 나누는 법을 알려 줘요.`, 'trainer')
      return score
    }

    /* ---------- ⑬ 🍫 위험한 음식 치우기 ---------- */
    async function hazard() {
      const L = HG.data.HAZARD
      front(1.4)
      await line('🍫 식탁과 거실에 이것저것 놓여 있어요. {name:이/가} 먹으면 안 되는 건 치우고, 줘도 되는 건 조금만! 하나씩 골라 봐요.')
      let score = 0
      for (let i = 0; i < L.length; i++) {
        const h = L[i]
        dog.setPose('sniff', 'curious').lookAt(null)
        panel(`🍫 ${i + 1}/${L.length}`, `<div class="sk-fb hz-q"><span class="hz-ico">${h.icon}</span><b>${esc(h.label)}</b><br>${esc(F('{name:이/가} 킁킁 냄새를 맡아요. 어떻게 할까요?'))}</div><div class="sk-btns">${btn('away', '🧺 치우기 <kbd>1</kbd>')}${btn('give', '🙆 줘도 돼요 (소량) <kbd>2</kbd>')}</div>`, 'tap:' + h.ok)
        const a = await tap()
        closePanel()
        const good = a === h.ok
        if (good) {
          score++; sfx.good()
          if (a === 'give') { dog.setPose('sit', 'happy').lookAt(W.fpCam); hands.setPose('treat'); sfx.crunch(); await wait(0.5); hands.setPose('rest') } else { dog.setPose('sit', 'calm').lookAt(W.fpCam); emo('star', { particles: false }) }
        } else { sfx.bad(); emo(h.ok === 'away' ? 'anxious' : 'curious', { particles: false }) }
        await line(`${good ? '⭕' : '❌'} ${h.icon} ${h.label}${h.ok === 'away' ? ' → 치우기' : ' → 조금은 괜찮아요'}. ${h.why}`)
      }
      best('hazard', score, L.length)
      fun('hazard')
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      await line(`🍫 ${score}/${L.length}. ${score === L.length ? '완벽해요! 위험한 음식은 강아지 코가 닿지 않는 곳에 두어요.' : '헷갈린 건 다시 기억해요. 초콜릿·포도·자일리톨·양파·익힌 뼈는 치우기!'}`)
      await line('🚨 혹시 먹었다면 바로 동물병원이나 24시 동물병원에 전화해요. 집에서 억지로 토하게 하지 말고, 무엇을 언제 먹었는지 알려 주세요.', 'sys', 'toxic-foods')
      return score
    }

    /* ---------- ⑭ 📣 이리와 리콜 게임 (반려견 놀이터) ---------- */
    async function recallgame() {
      const L = HG.data.RECALL
      const CH = HG.data.RECALL_CHOICES
      const pal = town && town.pals[0]
      const home = () => W.placePlayer(D(-8, 0), V3(DP.x, 0.4, DP.z))
      town && town.setRoam(false)
      home()
      await line('📣 이리와 리콜 게임: 언제, 어떻게 불러야 {name:이/가} 달려올까요? 상황을 보고 가장 좋은 방법을 골라요.')
      let score = 0
      for (let i = 0; i < L.length; i++) {
        const r = L[i]
        home()
        const at = D(-2 + (i % 2) * 1.5, -1.5 + i * 0.7)
        dog.place(at.x, at.z, -Math.PI / 2).setPose(r.pose, r.mood).lookAt(null)
        if (pal) {
          if (r.pal) pal.place(at.x + 1.2, at.z + 0.2, Math.PI / 2).setPose('bow', 'excited')
          else pal.place(DP.x + 8, DP.z + 6, Math.PI).setPose('sit', 'calm')
        }
        if (r.pal) dog.lookAt(pal ? pal.head : null)
        if (r.id === 'look') dog.lookAt(W.fpCam)
        if (r.id === 'squirrel') { dog.lookAt(V3(DP.x + 10, 0.6, DP.z - 7)); emo('❗', { particles: false }) }
        panel(`📣 리콜 ${i + 1}/${L.length}`, `<div class="sk-fb">${esc(F(r.text))}</div><div class="sk-btns">${CH.map((c, k) => btn(c.id, `${c.label} <kbd>${k + 1}</kbd>`)).join('')}</div>`, 'tap:' + r.ok)
        const a = await tap()
        closePanel()
        const good = a === r.ok
        if (good) {
          score++; sfx.chime()
          if (a === 'fetch') {
            // 신호 없이 조용히 다가가 줄을 채운다
            await hold(W.walkTo(V(at.x - 0.9, at.z), { speed: 2.2, look: V3(at.x, 0.4, at.z) }))
            dog.setPose('sit', 'calm').lookAt(W.fpCam); hands.setPose('leash'); await wait(0.5); hands.setPose('rest')
          } else {
            if (a === 'wait') { await wait(0.6); dog.setPose('stand', 'curious').lookAt(W.fpCam); emo('look', { particles: false }); await wait(0.4) }
            const pl = W.player
            const to = V(pl.pos.x - Math.sin(pl.yaw) * 0.8, pl.pos.z - Math.cos(pl.yaw) * 0.8)
            dog.setPose('stand', 'happy')
            await hold(dog.moveTo(to, { max: 2.8, face: pl.pos }))
            dog.setPose('sit', 'happy').lookAt(W.fpCam); hands.setPose('treat'); sfx.crunch(); emo('love'); await wait(0.6); hands.setPose('rest')
          }
        } else {
          sfx.bad()
          if (a === 'repeat') dog.bark(1)
          emo('curious', { particles: false })
        }
        await line(good ? `⭕ ${r.why}` : `❌ ${(r.no && r.no[a]) || CH.find((c) => c.id === a).wrong} 👉 ${r.why}`)
      }
      if (pal) pal.place(DP.x + 2, DP.z - 1, -Math.PI / 2).setPose('stand', 'happy')
      town && town.setRoam(true)
      best('recallgame', score, L.length)
      fun('recallgame')
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      await line(`📣 리콜 ${score}/${L.length}. 성공할 수 있을 때 부르고, 신호는 한 번, 오면 크게 보상! 싫은 일 앞에서는 부르지 않아요.`, 'sys', 'recall')
      return score
    }

    /* ---------- ⑫ 업적 ---------- */
    async function trophy() {
      const list = R.trophies(S())
      const got = list.filter((t) => t.got).length
      fun('trophy')
      await bigPanel('trophy-view', `<div class="gc-head">🏅 ${esc(F('{name}'))}와 함께한 업적 <small>${got}/${list.length}</small></div>
        <div class="tr-bar"><i style="width:${Math.round((got / list.length) * 100)}%"></i></div>
        <div class="tr-grid">${list.map((t) => `<div class="tr-c ${t.got ? 'on' : ''}"><span>${t.got ? t.icon : '🔒'}</span><b>${esc(t.label)}</b></div>`).join('')}</div>
        <p class="rp-note">잠긴 업적은 자유 교감의 여러 활동에서 열 수 있어요.</p>`)
      return got
    }

    /* ---------- ⑮ 📚 가이드 책장: 사이트의 훈련 글(/guide/)을 새 탭으로. 거실 책장을 눌러도 열린다 ---------- */
    function booksHTML() {
      const G = HG.data.GUIDE_SHELF
      const all = G.reduce((a, g) => a.concat(g.list), [])
      const mine = all.find((x) => x[0] === HG.data.GUIDE[S().dog.problem])
      const link = (slug, title) => U.guideLink(slug, title, 'bk-link')
      return `<div class="gc-head">📚 가이드 책장 <small>훈련 글 ${all.length}편</small></div>
        <p class="rp-sub">읽고 싶은 글을 누르면 새 탭에서 열려요. 게임은 여기서 기다릴게요.</p>
        ${mine ? `<div class="bk-mine"><h4 class="bk-h">${esc(F('⭐ 우리 {name}에게 맞는 글'))}</h4>${link(mine[0], '📘 ' + mine[1])}</div>` : ''}
        ${G.map((g) => `<h4 class="bk-h">${esc(g.label)} <small>${g.list.length}편</small></h4><div class="bk-list">${g.list.map(([s, t]) => link(s, t)).join('')}</div>`).join('')}
        <p class="rp-note">글은 일반적인 안내예요. 아프거나 다칠 위험이 있으면 수의사·전문 훈련사와 상담해 주세요.</p>`
    }
    async function books() {
      fun('books')
      await bigPanel('books-view', booksHTML())
      return true
    }

    const ACTIONS = {
      house: [
        { id: 'consent', tab: 'play', icon: '🤚', label: '동의 테스트', small: '더 해 줘? 그만?' },
        { id: 'toys', tab: 'play', icon: '🧩', label: '노리개 장난감', small: '콩·퍼즐·노즈 매트' },
        { id: 'buddy', tab: 'play', icon: '🐶', label: '두 마리 함께', small: '공평하게 따로' },
        { id: 'adopt', tab: 'train', icon: '🏠', label: '입양 이야기', small: '보호소 · 3-3-3' },
        { id: 'coach', tab: 'train', icon: '🧑‍🏫', label: '훈련사 체험', small: '이웃 고민 상담' },
        { id: 'kidsafe', tab: 'learn', icon: '🧒', label: '어린이 안전', small: '만져도 될까?' },
        { id: 'hazard', tab: 'learn', icon: '🍫', label: '위험한 음식 치우기', small: '먹으면 안 돼요' },
        { id: 'books', tab: 'learn', icon: '📚', label: '가이드 책장', small: '훈련 글 32편' },
      ],
      park: [{ id: 'sniff', tab: 'train', icon: '🐽', label: '냄새 산책', small: '줄 느슨히 · 기다리기' }],
      dogpark: [{ id: 'recallgame', tab: 'train', icon: '📣', label: '이리와 리콜 게임', small: '부르면 달려와요' }],
      any: [
        { id: 'dex', tab: 'learn', icon: '📗', label: '몸짓 도감', small: '신호등 카드' },
        { id: 'law', tab: 'learn', icon: '📋', label: '반려인 법규', small: '등록·인식표·목줄' },
        { id: 'myth', tab: 'learn', icon: '❌', label: '잘못된 훈련법', small: 'O/X 퀴즈' },
        { id: 'calendar', tab: 'log', icon: '🗓', label: '돌봄 캘린더', small: '이번 달 일정' },
        { id: 'trophy', tab: 'log', icon: '🏅', label: '업적', small: '모아 보기' },
      ],
    }
    const actionsFor = (mode) => (ACTIONS[mode] || []).concat(ACTIONS.any)
    function badgesHTML() {
      const s = S()
      return [
        s.dex ? `<li>📗 몸짓 도감 <b>${Object.keys(s.dex).length}/${R.DEX.length}</b></li>` : '',
        s.consent ? `<li>🤚 동의 읽기 <b>${s.consent.best}/3</b></li>` : '',
        s.adopt ? `<li>🏠 입양 3-3-3 <b>${s.adopt.best}/5</b>${s.buddy ? ` · 🐶 ${esc(s.buddy.name)}와 함께` : ''}</li>` : '',
        s.coach ? `<li>🧑‍🏫 훈련사 상담 <b>${s.coach.cases}건</b> · 최고 ${s.coach.best}/${s.coach.total}</li>` : '',
        s.kidsafe ? `<li>🧒 어린이 안전 <b>${s.kidsafe.best}/${s.kidsafe.total}</b></li>` : '',
        s.law ? `<li>📋 반려인 법규 <b>${s.law.best}/${s.law.total}</b></li>` : '',
        s.myth ? `<li>❌ 잘못된 훈련법 <b>${s.myth.best}/${s.myth.total}</b></li>` : '',
        s.sniff ? `<li>🐽 냄새 산책 <b>${s.sniff.best}/${s.sniff.total}</b></li>` : '',
        s.hazard ? `<li>🍫 위험한 음식 <b>${s.hazard.best}/${s.hazard.total}</b></li>` : '',
        s.recallgame ? `<li>📣 리콜 게임 <b>${s.recallgame.best}/${s.recallgame.total}</b></li>` : '',
        `<li>🏅 업적 <b>${R.trophies(s).filter((t) => t.got).length}/${R.trophies(s).length}</b></li>`,
      ].join('')
    }

    return {
      ACTIONS, actionsFor, onFun, onPlace, todayToast, badgesHTML, dexAdd, calendarHTML,
      run: { consent, dex, adopt, buddy, sniff, kidsafe, law, myth, toys, calendar, coach, trophy, hazard, recallgame, books },
    }
  }
})()
