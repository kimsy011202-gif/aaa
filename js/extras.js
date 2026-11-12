/* 자유 교감 확장: 훈련 영상·훈련 시뮬레이션·반려견 육성 게임을 참고해 더한 활동들
   - 컨디션     : 에너지·심심함이 실제 시간에 따라 쌓이고(rules.condition), 활동으로 풀린다. 오래 비우면 우다다·물어뜯기로 반긴다
   - 사진·앨범   : 지금 화면을 작은 JPEG로 찍어 localStorage에 모아 두고, 처음 사진과 지금 사진을 나란히 본다
   - 개인기 가르치기(캡처링): 강아지가 스스로 한 행동(💡)을 그 순간 딸깍으로 포착 → 이름 붙이기 → 3번이면 새 개인기
   - 말로 시키기 : Web Speech API(ko-KR)로 "앉아"·"손"·내가 붙인 이름을 알아듣는다 (지원 안 되면 버튼만)
   - 거리 읽기   : 밥그릇을 지키는 강아지에게 다가가며 스트레스 사다리(핥기→하품→고개 돌리기→굳기→으르렁→입질)를 읽는다
   - 외출 연습   : 조용한 출발 → 펫캠으로 지켜보기(점점 길게) → 무관심 귀가 인사. 단계는 저장된다
   - 펫티켓 산책 : 소하로를 걸으며 배달 오토바이·아이·마주 오는 개·배변 상황에 대처한다
   game.js의 샌드박스가 버튼과 바쁨(busy) 상태를 맡고, 여기서는 활동 하나하나를 Promise로 돌려준다.
   #skill 패널의 data-want는 지금 해야 할 입력이다 (자동 테스트가 읽는다). */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit
  const V = (x, z) => new T.Vector3(x, 0, z)
  const $ = (id) => document.getElementById(id)
  const ALBUM = 'hg.3d.album.v1'

  HG.Extras = function (W, cast, ctx) {
    const { dog, hands, fx, other, guest, leash } = cast
    const { U, R, F, esc, hold, save, player, fun, getMode, goLiving } = ctx
    const sfx = HG.sfx
    const S = () => ctx.getS()
    const sk = $('skill')
    const emo = (k, o) => fx.emote(dog.emoteAnchor, k, o)
    const wait = (s) => hold(W.wait(s))

    /* ---------- 공용: #skill 패널 + 키 입력 ---------- */
    function panel(title, html, want = 'none') {
      sk.hidden = false
      sk.innerHTML = `<div class="sk-title">${title}</div>${html}`
      sk.dataset.want = want
    }
    function closePanel() { sk.hidden = true; sk.innerHTML = ''; sk.dataset.want = 'none' }
    // keys: { c: 'click', t: 'toss', ... } → 한 번 누름 이벤트. 패널의 [data-in] 버튼도 같은 이벤트를 낸다
    function bind(keys) {
      const st = { press: null }
      const kd = (e) => {
        if (U.isField(e.target) || e.repeat) return
        const k = e.key === ' ' ? 'space' : e.key.toLowerCase()
        if (keys[k]) { e.preventDefault(); st.press = keys[k] }
      }
      const pd = (e) => {
        const b = e.target.closest('[data-in]')
        if (b) { e.preventDefault(); st.press = b.dataset.in }
      }
      document.addEventListener('keydown', kd)
      sk.addEventListener('pointerdown', pd)
      st.take = () => { const p = st.press; st.press = null; return p }
      st.off = () => { document.removeEventListener('keydown', kd); sk.removeEventListener('pointerdown', pd) }
      return st
    }
    async function comeFront() {
      const pl = W.player
      const p = V(pl.pos.x - Math.sin(pl.yaw) * 0.8, pl.pos.z - Math.cos(pl.yaw) * 0.8)
      if (!W.free(p.x, p.z, 0.2)) return
      dog.setPose('stand', 'happy').lookAt(W.fpCam)
      await hold(dog.moveTo(p, { max: 1.6, face: pl.pos }))
    }
    // 견종 성향 (data.js BREEDS: energy · sens · alone)
    // 견종 정보 + 개성 섞은 성향 배율 (rules.traits: 견종 10% + 개성 90%)
    const breed = () => ({ ...(HG.data.BREEDS[S().dog.breed] || {}), ...R.traits(S()) })
    const bar = (v, cls = '') => `<i class="cd-bar ${cls}"><b style="width:${Math.round(v)}%"></b></i>`

    /* =========================================================
       컨디션: 에너지 · 심심함
       ========================================================= */
    const cond = {
      now() { const s = S(); s.cond = R.condition(s.cond, Date.now(), breed().energy || 1); return s.cond },
      use(kind) {
        const s = S()
        if (!s || !kind) return
        s.cond = R.condUse(R.condition(s.cond, Date.now(), breed().energy || 1), kind)
        save()
        cond.paint()
      },
      html() {
        const c = cond.now()
        const tip = c.bored >= 60 ? '심심해요! 산책·노즈워크가 필요해요' : c.energy >= 80 ? '기운이 넘쳐요 · 공놀이·산책 추천' : c.energy <= 25 ? '피곤해요 · 쉬게 해 주세요' : '기분 좋은 상태예요'
        return `<span class="cd-k">⚡ 에너지</span>${bar(c.energy, 'en')}<span class="cd-k">🥱 심심함</span>${bar(c.bored, c.bored >= 60 ? 'hot' : 'bo')}<span class="cd-tip">${tip}</span>`
      },
      paint() { const el = document.querySelector('#actions .dock-cond'); if (el && S()) el.innerHTML = cond.html() },
    }

    // 다시 만났을 때: 오래 비웠으면 우다다 / 물어뜯기 / 꾸벅꾸벅
    async function greet() {
      const c = cond.now()
      const m = R.condMood(c)
      if (m === 'chew') {
        W.toy.position.set(-0.9, 0, 0.9)
        dog.place(-0.6, 0.6, -2.2).setPose('down', 'excited').lookAt(null)
        dog.hold(W.toy)
        for (let i = 0; i < 4; i++) { dog.lick(); await wait(0.5) }
        await U.say([{ who: 'sys', text: `오래 혼자 있어서 심심했나 봐요… 장난감을 물어뜯고 있어요. (심심함 ${Math.round(c.bored)}) 산책이나 노즈워크로 머리와 코를 쓰게 해 주세요.` }])
        dog.drop(W.house)
      } else if (m === 'zoomies') {
        dog.setPose('stand', 'excited').lookAt(null)
        emo('❗')
        const ring = [V(-1.0, 0.2), V(0.2, 1.5), V(1.3, 0.3), V(0.1, -1.0), V(-1.0, 0.2), V(0.2, 1.5), V(1.3, 0.3)].filter((p) => W.free(p.x, p.z, 0.25))
        await hold(dog.moveTo(ring, { max: 3.6, accel: 8 }))
        await U.say([{ who: 'sys', text: `기운이 넘쳐서 우다다! (에너지 ${Math.round(c.energy)}) 공놀이나 산책으로 에너지를 건강하게 풀어 주세요.` }])
      } else if (m === 'sleepy') {
        dog.setPose('down', 'sleepy').yawn()
        await U.say([{ who: 'sys', text: '많이 놀아서 피곤한가 봐요. 오늘은 쓰다듬으며 쉬게 해 주세요.' }])
      }
      U.hideDialog()
    }

    /* =========================================================
       사진 · 앨범
       ========================================================= */
    const album = {
      list() { try { return JSON.parse(localStorage.getItem(ALBUM)) || [] } catch (e) { return [] } },
      add(p) {
        let l = album.list()
        l.push(p)
        if (l.length > 12) l = [l[0], ...l.slice(-11)] // 첫 사진은 늘 남긴다 (처음 vs 지금)
        try { localStorage.setItem(ALBUM, JSON.stringify(l)) } catch (e) { l.splice(1, 1); try { localStorage.setItem(ALBUM, JSON.stringify(l)) } catch (e2) {} }
        return l
      },
    }
    function snap() {
      const c = W.renderer.domElement
      W.renderer.render(W.scene, W.active) // 버퍼가 지워지기 전에 바로 읽는다
      const w = 320, h = Math.max(1, Math.round((w * c.height) / Math.max(1, c.width)))
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      cv.getContext('2d').drawImage(c, 0, 0, w, h)
      let img = ''
      try { img = cv.toDataURL('image/jpeg', 0.72) } catch (e) {}
      const s = S()
      const where = getMode() === 'park' ? '소하로 산책길' : '우리 집 거실'
      const l = album.add({ img, at: Date.now(), name: s.dog.name, where })
      const fl = document.createElement('div')
      fl.className = 'snap-flash'
      $('app').appendChild(fl)
      setTimeout(() => fl.remove(), 600)
      sfx.pop()
      fun('photo')
      U.toast(`📸 찰칵! ${esc(where)}의 ${esc(s.dog.name)} · 앨범 ${l.length}장`, 1600)
    }
    const fmt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
    function compareHTML() {
      const l = album.list().filter((p) => p.img)
      if (l.length < 2) return ''
      const a = l[0], b = l[l.length - 1]
      return `<div class="al-cmp"><figure><img src="${a.img}" alt="처음 찍은 사진"><figcaption>처음 · ${fmt(a.at)}</figcaption></figure><span>➜</span><figure><img src="${b.img}" alt="최근 사진"><figcaption>지금 · ${fmt(b.at)}</figcaption></figure></div>`
    }
    function albumHTML() {
      const l = album.list()
      return `<div class="gc-head">📷 ${esc(F('{name}'))}의 성장 앨범</div>
        ${compareHTML() || '<p class="rp-sub">사진을 두 장 이상 찍으면 처음과 지금을 나란히 보여 줘요.</p>'}
        ${l.length ? `<div class="al-grid">${l.slice().reverse().map((p) => `<figure>${p.img ? `<img src="${p.img}" alt="${esc(p.where)}">` : '<div class="al-none">📷</div>'}<figcaption>${esc(p.where)}<br>${fmt(p.at)}</figcaption></figure>`).join('')}</div>` : '<p class="rp-note">📸 [사진 찍기]로 첫 사진을 남겨 보세요.</p>'}`
    }

    /* =========================================================
       개인기 가르치기 (캡처링) + 말로 시키기
       ========================================================= */
    const CAPTURE = [
      { id: 'spin', icon: '🌀', label: '빙글 돌기', def: '돌아' },
      { id: 'bow', icon: '🙇', label: '플레이 바우', def: '빵야' },
      { id: 'howl', icon: '🎵', label: '노래하기', def: '노래' },
      { id: 'rear', icon: '🧍', label: '두 발로 서기', def: '서' },
    ]
    async function perform(id) {
      if (id === 'spin') {
        dog.setPose('stand', 'excited')
        const y0 = dog.root.rotation.y
        await hold(W.tween(1.1, (t, e) => { dog.yawT = y0 + e * Math.PI * 2; dog.root.rotation.y = dog.yawT }, K.ease.inOut))
      } else if (id === 'bow') {
        dog.setPose('bow', 'excited')
        await wait(1.1)
      } else if (id === 'howl') {
        dog.setPose('howl', 'happy')
        sfx.howl()
        await wait(1.3)
      } else if (id === 'rear') {
        dog.setPose('rear', 'happy')
        await wait(1.1)
      }
      dog.setPose('sit', 'happy')
    }
    const taught = () => { const s = S(); s.taught = s.taught || {}; return s.taught }
    // 배운 개인기: game.js 개인기 메뉴에 덧붙는다
    function learned() {
      const t = taught()
      return CAPTURE.filter((c) => t[c.id] && t[c.id].reps >= 3).map((c) => ({ id: 'cap-' + c.id, cap: c.id, word: t[c.id].name, text: `💡 "${t[c.id].name}" (${c.label})`, say: `내가 가르친 개인기 "${t[c.id].name}"! ${c.label}를 멋지게 해냈어요.` }))
    }
    function progressHTML() {
      const t = taught()
      return `<div class="tc-list">${CAPTURE.map((c) => { const r = (t[c.id] && t[c.id].reps) || 0; return `<span class="tc ${r >= 3 ? 'on' : ''}">${c.icon} ${esc((t[c.id] && t[c.id].name) || c.label)} <b>${Math.min(3, r)}/3</b></span>` }).join('')}</div>`
    }
    async function askName(c) {
      panel('💡 이름 붙이기', `<div class="sk-sub"><b>${c.icon} ${c.label}</b>에 붙일 짧은 명령어를 정해요 (2~4글자가 좋아요)</div>
        <div class="tc-name"><input id="tcName" maxlength="8" value="${esc(c.def)}" aria-label="명령어"><button type="button" class="btn btn-honey" data-in="ok">이걸로!</button></div>`, 'name')
      const inp = $('tcName')
      inp.focus()
      inp.select()
      const name = await U.gate((done) => {
        const go = () => done(R.cleanCustom(inp.value).slice(0, 8) || c.def)
        sk.querySelector('[data-in=ok]').onclick = go
        inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go() } }
      })
      inp.blur()
      return name
    }
    async function teach() {
      const t = taught()
      if (!S().fun || !S().fun.teach) {
        await U.say([{ who: 'sys', text: '💡 캡처링: 강아지가 스스로 한 멋진 행동을 "딸깍!"으로 그 순간 포착하고 이름을 붙여 주는 훈련이에요. 머리 위에 💡가 뜨면 바로 눌러 주세요!' }])
        U.hideDialog()
      }
      await comeFront()
      hands.setPose('clicker')
      const inp = bind({ c: 'click', space: 'click' })
      let fb = '강아지가 무언가 하려나 봐요… 지켜보세요 👀'
      let caught = 0
      const ui = (want = 'none') => panel('💡 개인기 가르치기 · 캡처링', `${progressHTML()}<div class="sk-fb">${fb}</div>
        <div class="sk-btns"><button type="button" class="big" data-in="click">🔘 딸깍! <kbd>C</kbd></button></div>`, want)
      ui()
      const pend = CAPTURE.filter((c) => !(t[c.id] && t[c.id].reps >= 3))
      const pool = pend.length ? pend : CAPTURE
      let open = false, hit = false
      const off = W.add(() => {
        if (inp.take() !== 'click') return
        hands.press()
        sfx.clicker()
        if (open && !hit) hit = true
        else if (!open) { fb = '🙈 아직이에요! 💡가 뜬 순간에 눌러요'; ui() }
      })
      for (let i = 0; i < 6 && caught < 3; i++) {
        const c = pool[i % pool.length]
        dog.setPose('sit', 'curious').lookAt(W.fpCam)
        await wait(0.7 + (i % 3) * 0.35)
        emo('💡', { particles: false })
        hit = false
        open = true
        sk.dataset.want = 'click'
        await perform(c.id)
        await wait(0.25)
        open = false
        sk.dataset.want = 'none'
        if (hit) {
          caught++
          hands.setPose('treat')
          sfx.crunch()
          emo('love')
          const rec = t[c.id] || (t[c.id] = { name: '', reps: 0 })
          rec.reps++
          if (!rec.name) { inp.off(); rec.name = await askName(c); Object.assign(inp, bind({ c: 'click', space: 'click' })) }
          fb = rec.reps >= 3 ? `🎉 <b>"${esc(rec.name)}"</b> 완성! 이제 [개인기] 메뉴에서 시킬 수 있어요` : `⭐ 포착! "<b>${esc(rec.name)}</b>" ${rec.reps}/3 — 반복할수록 행동과 이름이 연결돼요`
          if (rec.reps === 3) sfx.fanfare()
          save()
          hands.setPose('clicker')
        } else fb = `놓쳤어요… 방금 <b>${c.label}</b>를 했을 때 바로 눌러야 해요`
        ui()
        await wait(0.6)
      }
      off()
      inp.off()
      closePanel()
      hands.setPose('rest')
      fun('teach')
      cond.use('teach')
      await U.say([{ who: 'sys', text: caught ? `오늘 ${caught}번 포착했어요! 이름은 행동을 확실히 할 때 붙이고, 짧고 늘 같은 말로 불러 주세요.` : '이번엔 포착하지 못했어요. 행동이 "나오는 순간" 누르는 게 핵심이에요. 다시 해 봐요!' }])
      U.hideDialog()
    }

    // 음성 명령: 지원 브라우저(크롬·엣지·사파리)에서만. 마이크는 버튼을 누른 뒤에만 켠다
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const canListen = () => !!SR && !W.FAST
    function listen(opts) {
      return new Promise((res) => {
        let r, doneV = false
        const end = (v) => { if (!doneV) { doneV = true; res(v) } }
        try { r = new SR() } catch (e) { return end(null) }
        r.lang = 'ko-KR'
        r.interimResults = false
        r.maxAlternatives = 3
        U.toast(`🎤 듣고 있어요… ${opts.slice(0, 3).map((o) => `"${esc(o.word)}"`).join(', ')}처럼 말해 주세요`, 5000)
        r.onresult = (e) => {
          const alts = [...e.results[0]].map((a) => a.transcript.replace(/\s/g, ''))
          const hit = opts.find((o) => alts.some((x) => x.includes(o.word.replace(/\s/g, ''))))
          if (!hit) U.toast(`🎤 "${esc(alts[0] || '')}"… 잘 못 알아들었어요. 짧고 또렷하게!`, 1800)
          end(hit || null)
        }
        r.onerror = () => { U.toast('🎤 마이크를 쓸 수 없어요. 버튼으로 시켜 주세요', 1800); end(null) }
        r.onend = () => setTimeout(() => end(null), 80)
        try { r.start() } catch (e) { end(null) }
      })
    }

    /* =========================================================
       거리 읽기: 스트레스 사다리
       ========================================================= */
    async function ladder() {
      const bowl = V(-1.25, 2.85)
      await U.say([
        { who: 'sys', text: '🧭 거리 읽기: 밥을 먹는 {name}에게 다가가 볼게요. 강아지는 불편하면 작은 신호부터 차례로 키워요 — 입술 핥기 → 하품 → 고개 돌리기 → 몸이 굳기 → 으르렁 → 입질.' },
        { who: 'sys', text: 'WASD로 천천히 다가가고, 신호가 보이면 멈추거나 물러나요. 몸을 옆으로 돌리면 덜 무서워해요. 편안할 때 🦴 간식을 던져 주면 "사람이 오면 좋은 일"이 돼요. 간식 3번이 목표!' },
      ])
      U.hideDialog()
      dog.place(bowl.x, bowl.z, 0).setPose('eat', 'calm').lookAt(null)
      W.placePlayer(V(-0.5, -1.6), new T.Vector3(bowl.x, 0.4, bowl.z))
      hands.setPose('treat')
      const inp = bind({ t: 'toss', space: 'toss', q: 'stop' })
      let stress = 0, lv = 0, appr = 0, comfort = 2.6 * (breed().sens || 1), tosses = 0, reads = 0, peak = 0, maxLv = 0, t = 0, msg = '천천히 다가가 보세요', fin = null
      let prevD = null, last = ''
      const LIMIT = 50
      const rungs = () => `<ol class="ld-rungs">${R.LADDER.slice().reverse().map((r, i) => { const k = R.LADDER.length - 1 - i; return `<li class="${k === lv ? 'now' : ''} ${k <= lv && k ? 'up' : ''}" data-k="${k}"><span>${r.icon}</span>${r.label}</li>` }).join('')}</ol>`
      const want = (d) => (lv >= 3 ? 'back' : d > comfort + 0.3 ? 'go' : 'toss')
      const draw = (d) => {
        const key = `${lv}|${tosses}|${reads}|${Math.ceil(LIMIT - t)}|${msg}|${want(d)}`
        if (key === last) return
        last = key
        panel('🧭 거리 읽기 · 스트레스 사다리', `<div class="ld-wrap">${rungs()}<div class="ld-side">
            <div class="ld-stat">🦴 <b>${tosses}</b>/3 · 👀 신호 읽기 <b>${reads}</b> · ⏱ ${Math.max(0, Math.ceil(LIMIT - t))}초</div>
            <div class="sk-fb">${msg}</div>
            <div class="sk-btns"><button type="button" class="big" data-in="toss">🦴 간식 던지기 <kbd>T</kbd></button><button type="button" data-in="stop">그만</button></div></div></div>`, want(d))
      }
      const show = (k, up) => {
        dog.lookAt(null)
        if (k === 0) { dog.setPose('eat', 'calm'); return }
        if (!up) { if (k <= 2) dog.setPose('eat', 'calm'); return }
        if (k === 1) { dog.setPose('eat', 'calm').lick(); msg = '👅 <b>입술 핥기</b> — 첫 번째 신호! 여기서 멈추면 최고예요' }
        if (k === 2) { dog.setPose('eat', 'calm').yawn(); emo('yawn', { particles: false }); msg = '🥱 <b>하품</b> — 졸려서가 아니라 긴장했다는 뜻이에요' }
        if (k === 3) { dog.setPose('stand', 'guard').lookAt(new T.Vector3(bowl.x - 2, 0.4, bowl.z + 0.5)); msg = '↩️ <b>고개 돌리기</b> — "부담스러워요". 멈추고 물러나요!' }
        if (k === 4) { dog.setPose('crouch', 'guard').lookAt(W.fpCam); emo('❗', { particles: false }); msg = '🧊 <b>몸이 굳었어요</b> — 경고 직전! 시선을 거두고 뒤로' }
        if (k === 5) { dog.setPose('alert', 'angry').lookAt(W.fpCam).growl(); emo('angry'); W.shake(0.012); msg = '😠 <b>으르렁</b> — 이미 많이 참은 거예요. 바로 물러나요!' }
      }
      const res = await U.gate((done) => {
        const off = W.add((dt) => {
          if (!dt) return
          t += dt
          const pp = W.player.pos
          const d = Math.hypot(pp.x - bowl.x, pp.z - bowl.z)
          if (prevD === null) prevD = d
          appr = K.damp(appr, (prevD - d) / dt, 6, dt)
          prevD = d
          const fx0 = -Math.sin(W.player.yaw), fz0 = -Math.cos(W.player.yaw)
          const facing = (fx0 * (bowl.x - pp.x) + fz0 * (bowl.z - pp.z)) / Math.max(0.01, d)
          const target = R.ladderPressure(d, facing, appr, comfort) * 2.6
          stress = K.clamp(stress + (target - stress) * (target > stress ? 1.3 : 0.8) * dt, 0, 6.2)
          const nl = R.ladderLevel(stress)
          if (nl !== lv) {
            const up = nl > lv
            lv = nl
            maxLv = Math.max(maxLv, lv)
            if (lv > 0) peak = Math.max(peak, lv)
            if (lv === 0 && peak) {
              if (peak <= 3) { reads++; msg = '👏 신호를 읽고 물러났어요! 강아지가 다시 편안해졌어요'; sfx.ok() } else msg = '휴… 진정됐어요. 다음엔 더 일찍(핥기·하품 단계에서) 멈춰요'
              peak = 0
            }
            if (lv >= 6) fin = 'snap'
            else show(lv, up)
          }
          const p = inp.take()
          if (p === 'stop') fin = 'stop'
          if (p === 'toss') {
            if (d > comfort + 0.3) msg = '너무 멀어서 간식이 닿지 않아요. 조금 더 다가가요'
            else if (lv >= 3) { msg = '지금은 이미 불편해요. 먼저 물러나 신호가 사라진 뒤 던져요'; stress += 0.3 }
            else {
              tosses++
              stress = Math.max(0, stress - 1.2)
              comfort = Math.max(1.2, comfort - 0.45) // 사람이 다가와도 괜찮은 거리가 줄어든다
              sfx.whoosh()
              const m = K.mesh(K.capsule(0.02, 0.05, 3, 8), K.toon(0xe9b86e))
              W.scene.add(m)
              const a = new T.Vector3(pp.x, 1.0, pp.z), b = new T.Vector3(bowl.x + 0.12, 0.03, bowl.z - 0.25)
              W.tween(0.55, (u) => { m.position.lerpVectors(a, b, u); m.position.y += Math.sin(u * Math.PI) * 0.6 }).then(() => { W.scene.remove(m); sfx.crunch(); emo('love', { particles: false }) })
              msg = tosses >= 3 ? '🎉 성공! 다가오는 사람 = 맛있는 간식' : `🦴 ${tosses}번째! 편안할 때 던져 준 간식이 "다가와도 괜찮아"를 가르쳐요`
              if (tosses >= 3) fin = 'clear'
            }
          }
          if (t >= LIMIT && !fin) fin = 'time'
          draw(d)
          if (fin) { off(); done(fin) }
        })
      })
      inp.off()
      if (res === 'snap') {
        dog.setPose('lunge', 'angry').lookAt(W.fpCam).bark(2)
        W.shake(0.04)
        sfx.bad()
        await wait(0.8)
      }
      closePanel()
      hands.setPose('rest')
      const grade = res === 'clear' ? (maxLv <= 3 ? 'perfect' : 'good') : res === 'snap' ? 'miss' : tosses ? 'good' : 'miss'
      S().ladder = { best: Math.max((S().ladder && S().ladder.best) || 0, tosses), grade }
      fun('ladder')
      cond.use('ladder')
      const line = {
        perfect: `완벽해요! 가장 높이 올라간 신호는 "${R.LADDER[maxLv].label}". 작은 신호에서 멈추고, 편안할 때 간식을 던져 줬어요.`,
        good: `잘했어요! 다만 한때 "${R.LADDER[maxLv].label}"까지 올라갔어요. 핥기·하품 같은 첫 신호에서 멈출수록 강아지가 편해요.`,
        miss: res === 'snap' ? '앗, 입질까지 가 버렸어요. 으르렁은 "마지막 경고"예요. 그 전에 핥기·하품·고개 돌리기에서 이미 말하고 있었어요.' : '이번엔 간식을 거의 못 던졌어요. 멀리서부터 천천히, 편안할 때 던져 봐요.',
      }[grade]
      dog.setPose('sit', 'calm').lookAt(W.fpCam)
      await U.say([{ who: 'sys', text: `🧭 ${line} 실제로 밥그릇을 지키며 으르렁대는 강아지라면 억지로 빼앗지 말고 전문가와 상담해 주세요.` }])
      U.hideDialog()
      goLiving()
      return grade
    }

    /* =========================================================
       외출 연습 (분리불안 예방): 조용한 출발 → 펫캠 → 무관심 귀가
       ========================================================= */
    const STEPS = [{ min: 1, sec: 6 }, { min: 5, sec: 8 }, { min: 15, sec: 10 }, { min: 30, sec: 12 }, { min: 60, sec: 14 }]
    function petcam(on, cam = 'living', name = 'WALLPAD 펫캠 · 거실') {
      $('cctv').hidden = !on
      $('cctv').classList.toggle('petcam', on)
      $('scene3d').classList.toggle('cctv', on)
      $('app').dataset.mode = on ? 'cctv' : 'world'
      if (on) { W.useCamera(cam); $('ccCam').textContent = name; $('ccCap').textContent = ''; $('ccTone').hidden = true } else W.useCamera('fp')
    }
    async function depart() {
      const s = S()
      const sep = (s.sep = s.sep || { level: 0, tries: 0, clears: 0 })
      const st = STEPS[Math.min(sep.level, STEPS.length - 1)]
      U.showLine({ who: 'sys', text: `🚪 외출 연습 ${Math.min(sep.level, STEPS.length - 1) + 1}단계: ${st.min}분 동안 집을 비워 볼게요. 어떻게 나갈까요?` }, { hold: true })
      const o = await U.choose([
        { id: 'calm', ok: true, text: '평소처럼 조용히, 노즈워크 장난감을 주고 나간다' },
        { id: 'long', text: '"금방 올게~ 미안해~" 꼭 안아 주며 길게 인사한다' },
        { id: 'sneak', text: '강아지가 한눈판 사이 몰래 빠져나간다' },
      ])
      U.hideDialog()
      const base = { calm: 6, long: 42, sneak: 28 }[o.id] + (s.dog.problem === 'alone' ? 6 : 0) + Math.max(0, (s.g ? s.g.stress : 30) - 30) * 0.3
      U.toast({ calm: '👍 외출을 "별일 아닌 일"로! 장난감이 혼자 있는 시간을 즐겁게 해 줘요', long: '😢 긴 작별 인사는 "이제 큰일이 난다"는 신호가 돼요', sneak: '🤔 몰래 나가면 언제 사라질지 몰라 더 불안해할 수 있어요' }[o.id], 2400)
      if (o.id === 'calm') sfx.good(); else sfx.bad()
      await U.wipe(null, () => {
        W.toy.position.set(-0.3, 0, 0.9)
        dog.place(-0.1, 0.6, Math.PI).setPose(o.id === 'calm' ? 'down' : 'alert', o.id === 'calm' ? 'calm' : 'anxious').lookAt(null)
        if (o.id === 'calm') dog.hold(W.toy)
        W.placePlayer(V(0, -8.6), V(0, 1.4, -10)) // 현관 밖 복도
        W.doorHinge.rotation.y = 0
        petcam(true)
      })
      sfx.latch()
      const inp = bind({ e: 'back', space: 'back' })
      let stress = base, t = 0, stage = 0, fin = null, whineT = 0, last = ''
      const draw = () => {
        const mins = Math.min(st.min, Math.floor((t / st.sec) * st.min))
        const key = `${mins}|${stage}`
        if (key === last) return
        last = key
        const word = ['😌 장난감을 씹으며 편안해요', '🚪 현관 쪽 냄새를 맡아요', '💦 낑낑거리며 서성여요', '😭 하울링!'][stage]
        panel(`📹 펫캠 · 외출 ${st.min}분`, `<div class="sk-meter"><i style="width:${Math.min(100, (t / st.sec) * 100)}%"></i></div>
          <div class="sk-sub">⏱ ${mins}분 / ${st.min}분 · 지금 ${esc(F('{name}'))}: <b>${word}</b></div>
          <div class="sk-tension">💧 불안 <div class="sk-meter"><i style="width:${Math.min(100, stress)}%;background:${stress > 55 ? 'var(--bad)' : stress > 35 ? 'var(--honey)' : 'var(--mint-deep)'}"></i></div></div>
          <div class="sk-btns"><button type="button" data-in="back">🚪 지금 들어가기 <kbd>E</kbd></button></div>`, stress > 50 && stage >= 2 ? 'back' : 'none')
      }
      const act = (k) => {
        if (k === 1) { dog.drop(W.house); dog.setPose('sniff', 'anxious'); dog.moveTo(V(0.05, -4.6), { max: 0.8 }) }
        if (k === 2) { dog.setPose('stand', 'anxious'); dog.moveTo([V(-0.6, -3.0), V(0.3, -4.8), V(-0.4, -3.6), V(0.1, -5.0)], { max: 1.2 }) }
        if (k === 3) { dog.place(0.05, -5.15, Math.PI).setPose('howl', 'anxious'); sfx.howl(); emo('anxious') }
      }
      fin = await U.gate((done) => {
        const off = W.add((dt) => {
          t += dt
          stress += dt * (2.6 + stress * 0.035) * (8 / st.sec) * (1 - Math.min(0.5, sep.clears * 0.06)) * (breed().alone || 1)
          const ns = stress >= 70 ? 3 : stress >= 52 ? 2 : stress >= 35 ? 1 : 0
          if (ns > stage) { stage = ns; act(ns) }
          whineT -= dt
          if (stage === 2 && whineT <= 0) { sfx.whine(); whineT = 1.6 }
          let f = null
          if (stage === 3) f = 'howl'
          else if (inp.take() === 'back') f = 'early'
          else if (t >= st.sec) f = 'clear'
          draw()
          if (f) { off(); done(f) }
        })
      })
      inp.off()
      if (fin === 'howl') { await wait(1.4); sfx.howl() }
      closePanel()
      await U.wipe(null, () => {
        petcam(false)
        W.doorHinge.rotation.y = 0
        dog.drop(W.house)
        dog.place(0.1, -4.4, Math.PI).setPose('stand', 'excited').lookAt(W.fpCam)
        W.placePlayer(V(0, -5.6), V(0.1, 0.5, -4.4).setY(0.5))
      })
      sfx.latch()
      U.showLine({ who: 'sys', text: fin === 'howl' ? '집에 들어오자 {name:이/가} 울면서 달려와요. 어떻게 인사할까요?' : '현관문을 열자 {name:이/가} 꼬리를 흔들며 달려와요. 어떻게 인사할까요?' }, { hold: true })
      const g = await U.choose([
        { id: 'calm', ok: true, text: '말없이 들어와 짐을 정리하고, 강아지가 진정되면 그때 차분히 인사한다' },
        { id: 'big', text: '"보고 싶었어!" 하며 번쩍 안고 격하게 반긴다' },
      ])
      U.hideDialog()
      if (g.id === 'calm') { dog.setPose('sit', 'calm'); await wait(0.8); dog.setMood('happy'); emo('love') } else { dog.setPose('rear', 'excited'); emo('❗'); W.shake(0.015) }
      sep.tries++
      const up = fin === 'clear' && g.id === 'calm' && o.id === 'calm'
      if (fin === 'clear') sep.clears++
      if (up) sep.level = Math.min(STEPS.length - 1, sep.level + 1)
      if (fin === 'howl') sep.level = Math.max(0, sep.level - 1)
      save()
      fun('depart')
      cond.use('depart')
      const lines = []
      if (fin === 'clear') lines.push(`✅ ${st.min}분 외출 성공! 하울링 없이 기다렸어요.`)
      else if (fin === 'early') lines.push('🚪 일찍 들어왔어요. 불안해지기 전에 돌아온 건 좋지만, 다음엔 같은 단계를 끝까지 해 봐요.')
      else lines.push('😭 하울링이 나왔어요. 한 단계 짧게 돌아가 "혼자 있어도 금방 온다"를 다시 쌓아요.')
      if (o.id !== 'calm') lines.push('출발할 때 긴 인사나 몰래 나가기 대신, 평소처럼 조용히 나가 주세요.')
      lines.push(g.id === 'calm' ? '귀가 인사도 완벽! 차분한 인사는 "보호자가 오가는 건 평범한 일"이라고 알려 줘요.' : '격한 귀가 인사는 "보호자가 오는 순간"을 너무 큰 이벤트로 만들어, 다음 외출을 더 힘들게 해요.')
      if (up) lines.push(`🎉 다음엔 ${STEPS[sep.level].min}분 단계에 도전해요!`)
      await U.say([{ who: 'sys', text: lines.join(' ') }])
      U.hideDialog()
      goLiving()
      return fin
    }

    /* =========================================================
       소하로 펫티켓 산책 미션
       ========================================================= */
    function scooter() {
      const g = K.group({})
      K.mesh(K.box(0.36, 0.42, 1.2), K.toon(0xe8503a), { pos: [0, 0.5, 0], parent: g })
      K.mesh(K.box(0.42, 0.34, 0.42), K.toon(0xf4f1ea), { pos: [0, 0.92, -0.38], parent: g }) // 배달통
      ;[-0.46, 0.46].forEach((z) => K.mesh(K.cyl(0.2, 0.2, 0.1, 14), K.toon(0x2c2c30), { pos: [0, 0.2, z], rot: [0, 0, Math.PI / 2], parent: g }))
      K.mesh(K.sphere(0.17, 12, 10), K.toon(0x3a6fd0), { pos: [0, 1.25, 0.12], parent: g }) // 헬멧
      W.scene.add(g)
      return g
    }
    async function mission() {
      const P = W.PARK
      const TR = W.TRACK_R || 11
      const look = (a) => W.trackPoint(a - 0.4, -0.25).setY(1.2)
      let a = Math.PI / 2
      player.lock(true)
      // 보호자는 길을 따라 걷고, 강아지는 오른쪽에서 느슨한 줄로 따라온다
      const walk = async (to, speed = 1.1) => {
        const from = a
        const dur = (Math.abs(from - to) * TR) / speed
        let prev = 0
        dog.setPose('stand', 'happy')
        await hold(W.tween(dur, (u) => {
          const step = (u - prev) * dur
          prev = u
          a = from + (to - from) * u
          W.placePlayer(W.trackPoint(a, -0.25), look(a))
          W.player.bob = Math.sin(u * dur * 6) * 0.03
          dog.steer(W.trackPoint(a - 0.05, 0.3), Math.max(0.001, step), 1.6, 5)
        }))
        W.player.bob = 0
        dog.setPose('sit', 'calm').lookAt(W.fpCam)
      }
      const EVENTS = [
        {
          at: 0.25, icon: '🛵', title: '인도로 배달 오토바이가 달려와요!',
          stage: async () => {
            const m = scooter()
            const p0 = W.trackPoint(a - 0.9, -1.1), p1 = W.trackPoint(a + 0.6, -1.1)
            m.rotation.y = -Math.PI / 2
            dog.setPose('alert', 'anxious').lookAt(m)
            sfx.whoosh()
            W.tween(2.6, (u) => m.position.lerpVectors(p0, p1, u)).then(() => W.scene.remove(m))
            await wait(1.0)
          },
          options: [
            { ok: true, text: '줄을 짧게 잡고 강아지를 건물 쪽(내 안쪽)에 둔 채 멈춰서 지나가길 기다린다', tip: '좁은 인도에선 강아지를 차도 반대편에 두고 줄을 짧게! 오토바이를 쫓거나 놀라 뛰어드는 사고를 막아요.' },
            { text: '강아지가 놀라 뛰지 않게 줄을 홱 잡아챈다', tip: '갑자기 줄을 잡아채면 목에 충격이 가고, "오토바이 = 아픈 일"로 기억해 더 무서워할 수 있어요.' },
            { text: '자동줄을 길게 풀어 강아지가 알아서 피하게 둔다', tip: '줄을 길게 풀면 통제가 안 돼요. 동물보호법상 외출 땐 목줄·가슴줄을 2m 이내로 잡아야 해요.' },
          ],
        },
        {
          at: 0.42, icon: '🍗', title: '인도에 떨어진 치킨 뼈를 {name:이/가} 킁킁 맡아요!',
          stage: async () => {
            const bp = W.trackPoint(a - 0.12, 0.35)
            const m = K.mesh(K.capsule(0.018, 0.09, 3, 8), K.toon(0xe8d2a8), { pos: [bp.x, 0.025, bp.z], rot: [0, 0.6, Math.PI / 2] })
            W.scene.add(m)
            mission.bone = m
            dog.lookAt(null)
            await hold(dog.moveTo(V(bp.x, bp.z), { max: 0.8 }))
            dog.setPose('sniff', 'curious')
            await wait(0.8)
          },
          options: [
            { ok: true, text: '멈춰 서서 "놔둬(Leave it)" 신호를 주고, 나를 쳐다보면 바로 간식을 주며 그 자리를 비켜 간다', tip: '익힌 닭뼈는 날카롭게 쪼개져 목·장을 다치게 할 수 있어요. 평소 "놔둬"를 연습해 두면 산책길 사고를 막아요. 이미 삼켰다면 억지로 토하게 하지 말고 동물병원에 연락해요.' },
            { text: '입에 넣기 전에 줄을 홱 잡아당긴다', tip: '급하게 당기면 오히려 서둘러 삼키거나, 목에 충격이 가요. 멈춰 서서 미리 연습한 신호로 관심을 돌려 주세요.' },
            { text: '강아지니까 괜찮겠지, 먹게 둔다', tip: '길에 떨어진 음식엔 뼈·양파·초콜릿·쥐약처럼 위험한 게 섞여 있을 수 있어요. 주워 먹지 않게 해 주세요.' },
          ],
          after: () => { if (mission.bone) { W.scene.remove(mission.bone); mission.bone = null } },
        },
        {
          at: 0.6, icon: '👧', title: '아이가 다가와 "강아지 만져도 돼요?" 하고 물어요',
          stage: async () => {
            guest.show(true)
            guest.root.scale.setScalar(0.68)
            const gp = W.trackPoint(a - 0.35, -0.6)
            guest.place(gp.x, gp.z, Math.PI / 2).setMood('warm').setPose('idle')
            await hold(guest.walkTo(W.trackPoint(a - 0.12, 0.15), { max: 0.8 }))
            guest.faceTo(dog.root.position)
            dog.setPose('stand', 'curious').lookAt(guest.head)
            await wait(0.4)
          },
          options: [
            { ok: true, text: '강아지 표정을 먼저 보고, "손등 냄새 먼저 맡게 하고 옆에서 가슴을 살살 만져 줘" 하고 알려 준다', tip: '물어봐 준 아이에게 고마워하고, 강아지가 편안할 때만 허락해요. 머리 위로 손을 뻗기보다 옆에서 가슴·어깨를 만지는 게 덜 무서워요.' },
            { text: '아이니까 괜찮겠지, 마음대로 만지게 둔다', tip: '갑자기 머리를 덥석 만지거나 끌어안으면 순한 강아지도 놀라 입질할 수 있어요. 보호자가 중간에서 방법을 알려 주세요.' },
            { text: '"안 돼!" 하고 강아지를 번쩍 안아 올려 피한다', tip: '급하게 안아 올리면 강아지는 "아이 = 위험한 것"으로 배울 수 있어요. 거절하고 싶다면 "지금은 쉬는 중이야"라고 웃으며 말해도 돼요.' },
          ],
          after: () => { guest.root.scale.setScalar(1); guest.show(false) },
        },
        {
          at: 0.95, icon: '🐕', title: '앞에서 다른 강아지가 마주 걸어와요',
          stage: async () => {
            other.root.visible = true
            const op = W.trackPoint(a - 0.6, 0.1)
            other.place(op.x, op.z, Math.PI / 2).setPose('stand', 'curious')
            other.moveTo(W.trackPoint(a - 0.25, 0.0), { max: 0.9 })
            dog.setPose('alert', 'excited').lookAt(other.head)
            await wait(1.2)
          },
          options: [
            { ok: true, text: '곡선을 그리며 옆으로 비켜 거리를 두고, 나를 쳐다보면 바로 간식', tip: '정면으로 다가가는 건 개들 사이에서 무례하고 긴장되는 인사예요. 곡선으로 비켜 걷고, 나를 볼 때 보상하면 차분해져요.' },
            { text: '친구 사귀라고 정면으로 다가가 코를 맞대게 한다', tip: '상대 강아지·보호자 동의 없이 정면 인사를 시키면 싸움이 날 수 있어요. 인사는 서로 원할 때, 옆으로 짧게!' },
            { text: '줄을 꽉 당겨 강아지를 끌고 빨리 지나간다', tip: '팽팽한 줄은 긴장을 전해 오히려 짖고 달려들게 만들어요. 느슨한 J자 줄로 거리를 두세요.' },
          ],
          after: () => { other.moveTo(W.trackPoint(a + 0.5, -0.9), { max: 1.0 }) },
        },
        {
          at: 1.1, icon: '🚦', title: '횡단보도 앞, 초록불이 깜빡이기 시작했어요',
          stage: async () => {
            dog.setPose('stand', 'excited').lookAt(null)
            for (let i = 0; i < 3; i++) { sfx.click(); await wait(0.35) }
            dog.setPose('sit', 'calm')
          },
          options: [
            { ok: true, text: '건너지 않고 다음 신호를 기다린다. 건널 땐 {name:을/를} 줄을 짧게 잡아 내 옆에 붙인다', tip: '깜빡이는 신호에 뛰면 강아지가 놀라 줄이 꼬이거나 차도로 튈 수 있어요. 횡단보도에서는 줄을 짧게, 강아지는 내 옆에!' },
            { text: '{name:을/를} 끌다시피 하며 뛰어서 건넌다', tip: '끌려 뛰는 강아지는 발을 헛디디거나 겁을 먹어요. 다음 신호를 기다리는 게 안전해요.' },
            { text: '{name:이/가} 앞장서게 줄을 길게 풀고 건넌다', tip: '강아지가 앞서면 운전자 눈에 늦게 띄고, 갑자기 방향을 틀 수 있어요. 횡단보도에선 줄을 짧게 잡아 주세요.' },
          ],
        },
        {
          at: 1.25, icon: '💩', title: '{name:이/가} 화단 옆에서 응가를 했어요',
          stage: async () => {
            dog.lookAt(null).setPose('crouch', 'calm')
            await wait(1.0)
            const m = K.mesh(K.sphere(0.05, 8, 6), K.toon(0x6b4423), { pos: [dog.root.position.x - Math.sin(dog.root.rotation.y) * 0.3, 0.03, dog.root.position.z - Math.cos(dog.root.rotation.y) * 0.3] })
            W.scene.add(m)
            dog.setPose('stand', 'happy')
            mission.poop = m
          },
          options: [
            { ok: true, text: '배변 봉투로 바로 줍고, 물로 자리를 헹군다', tip: '배설물은 바로 수거하는 게 법으로 정한 보호자 의무예요(동물보호법). 소변은 물로 헹궈 주면 이웃도 기분 좋아요.' },
            { text: '화단이니까 거름이 되겠지, 그냥 둔다', tip: '공원·화단도 예외가 아니에요. 치우지 않으면 과태료가 나올 수 있고, 다른 개에게 병을 옮길 수도 있어요.' },
            { text: '근처 낙엽으로 슬쩍 덮어 둔다', tip: '덮어 두는 건 치운 게 아니에요. 배변 봉투를 늘 챙겨 바로 수거해 주세요.' },
          ],
          after: () => { if (mission.poop) { W.scene.remove(mission.poop); mission.poop = null } },
        },
      ]
      await U.say([{ who: 'sys', text: '🚶 펫티켓 산책 미션: 소하로를 걸으며 만나는 상황에 대처해 봐요. 목줄은 2m 이내, 배변 봉투는 필수!' }])
      U.hideDialog()
      let score = 0
      for (const ev of EVENTS) {
        await walk(Math.PI / 2 - ev.at)
        await ev.stage()
        U.showLine({ who: 'sys', text: `${ev.icon} ${ev.title}` }, { hold: true })
        const o = await U.choose(ev.options)
        U.hideDialog()
        if (o.ok) { score++; sfx.good(); emo('love') } else { sfx.bad(); emo('anxious') }
        if (o.ok) dog.setPose('sit', 'happy').lookAt(W.fpCam)
        await U.say([{ who: 'sys', text: (o.ok ? '⭕ ' : '❌ ') + o.tip }])
        U.hideDialog()
        if (ev.after) ev.after()
      }
      await walk(Math.PI / 2 - 1.45, 1.2)
      player.lock(false)
      const s = S()
      s.mission = { best: Math.max((s.mission && s.mission.best) || 0, score), last: score }
      save()
      fun('mission')
      cond.use('mission')
      if (score === EVENTS.length) sfx.fanfare()
      U.renderGauges(R.addGauges(s, { bond: score, stress: -score }))
      await U.say([{ who: 'sys', text: score === EVENTS.length ? `🏅 펫티켓 만점! ${EVENTS.length}개 상황 모두 정답이에요. 이웃도 강아지도 행복한 산책이었어요.` : `🚶 펫티켓 ${score}/${EVENTS.length}. 틀린 상황은 다음 산책에서 다시 도전해 봐요!` }])
      U.hideDialog()
      return score
    }

    /* =========================================================
       일일 미션 · 연속 기록
       ========================================================= */
    const daily = {
      // 오늘 처음 들어왔으면 새 미션 3개를 뽑고, 지금까지의 활동 횟수를 기준점으로 잡는다
      ensure() {
        const s = S()
        const key = R.dayKey(Date.now())
        if (!s.daily || s.daily.key !== key) { s.daily = { key, picks: R.dailyPick(key), base: { ...(s.fun || {}) }, done: false }; save() }
        return s.daily
      },
      html() {
        const s = S()
        const d = daily.ensure()
        const pr = R.dailyProgress(d, s.fun)
        const st = s.streak && s.streak.last === d.key ? s.streak.n : 0
        return `<span class="dd-k">📋 오늘의 미션</span>${pr.map((m) => `<span class="dd ${m.ok ? 'on' : ''}" data-k="${m.k}">${m.ok ? '✔ ' : ''}${esc(m.label)} <b>${m.got}/${m.n}</b></span>`).join('')}${st ? `<span class="dd-st">🔥 ${st}일 연속</span>` : ''}`
      },
      // 활동이 끝날 때마다: 세 개를 모두 채우면 도장 + 연속 기록
      tick() {
        const s = S()
        if (!s) return
        const d = daily.ensure()
        const pr = R.dailyProgress(d, s.fun)
        if (!d.done && pr.every((m) => m.ok)) {
          d.done = true
          s.streak = R.nextStreak(s.streak, d.key)
          save()
          sfx.fanfare()
          U.toast(`🎉 <b>오늘의 미션 완료!</b> 🔥 ${s.streak.n}일 연속`, 2600)
        }
        const el = document.querySelector('#actions .dock-daily')
        if (el) el.innerHTML = daily.html()
      },
    }

    /* =========================================================
       훈련사 Q&A
       ========================================================= */
    async function faq() {
      const L = HG.data.FAQ
      let off = ((S().fun && S().fun.faq) || 0) * 4
      for (;;) {
        const qs = Array.from({ length: 4 }, (_, i) => L[(off + i) % L.length])
        U.showLine({ who: 'trainer', mood: 'warm', text: '💬 궁금한 게 있으세요? 편하게 물어보세요.' }, { hold: true })
        const o = await U.choose([...qs.map((x, i) => ({ id: 'q' + i, text: x.q, x })), { id: 'more', text: '🔄 다른 질문 보기' }, { id: 'no', text: '괜찮아요, 고마워요' }])
        U.hideDialog()
        if (o.id === 'no') break
        if (o.id === 'more') { off += 4; continue }
        await U.say([{ who: 'me', text: o.x.q }, { who: 'trainer', mood: 'warm', text: o.x.a, guide: o.x.g, guideText: '📘 자세히 읽기' }])
        U.hideDialog()
        fun('faq')
        off += 4
      }
    }

    /* =========================================================
       다시 보는 관찰 카메라: 교정 뒤에도 잘 지내고 있을까?
       ========================================================= */
    async function recheck(DR) {
      const s = S()
      const P = HG.data.PROBLEMS[s.dog.problem]
      const why = R.relapse(s, cond.now(), Date.now())
      const bad = why.length > 0
      const beat = P.cctv.find((b) => b.secondary) || P.cctv.find((b) => b.tone === 'bad')
      const good = HG.data.RECHECK[s.dog.problem] || HG.data.RECHECK.visitor
      const cam = bad ? beat.cam : good.cam
      const camName = (HG.data.CAMS.find((c) => c.id === cam) || { name: cam }).name
      await U.wipe(null, () => { petcam(true, cam, `${camName} · 다시 보기`) })
      const tone = $('ccTone')
      tone.hidden = false
      if (bad) {
        tone.className = 'cc-tone t-warn'
        tone.textContent = '주의'
        $('ccCap').textContent = '[다시 보기] ' + F(beat.cap)
        DR.ACTS[beat.act]()
        await wait(5.5)
      } else {
        tone.className = 'cc-tone t-good'
        tone.textContent = '좋아요'
        DR.stage(cam === 'park' ? 'park' : 'house')
        if (cam === 'entry') dog.place(0.1, -4.0, Math.PI).setPose('down', 'calm')
        else dog.place(good.cue === 'bowl' ? -1.25 : -0.6, good.cue === 'bowl' ? 2.85 : 0.6, 0).setPose(good.cue === 'bowl' ? 'eat' : 'down', 'calm')
        await wait(1.0)
        if (good.cue === 'bell') { sfx.bell(); }
        else if (good.cue === 'latch') sfx.latch()
        else if (good.cue === 'hall') sfx.step()
        dog.setPose(good.cue === 'bowl' ? 'eat' : 'alert', 'curious')
        emo('look', { particles: false })
        await wait(1.2)
        $('ccCap').textContent = '[다시 보기] ' + F(good.cap)
        dog.setPose(good.cue === 'bowl' ? 'eat' : cam === 'entry' ? 'sit' : 'down', 'happy')
        emo('love', { particles: false })
        await wait(3.0)
      }
      W.reset()
      await U.wipe(null, () => { petcam(false); DR.stage('house'); goLiving() })
      s.recheck = { at: Date.now(), ok: !bad }
      fun('recheck')
      const task = F(P.homework.tasks[0])
      const reason = { progress: '교정이 아직 완전히 자리 잡지 않았어요', bored: '요즘 심심함이 많이 쌓였어요', idle: '연습을 며칠 쉬었어요' }
      if (bad) {
        U.renderGauges(R.addGauges(s, { progress: -2 }))
        await U.say([{ who: 'trainer', mood: 'concern', text: `예전 모습이 살짝 보였어요. ${why.map((w) => reason[w]).join(' · ')}. 괜찮아요, 다시 나오는 건 흔한 일이에요. 오늘부터 "${task}"를 하루 5분만 다시 해 봐요.` }])
      } else {
        U.renderGauges(R.addGauges(s, { bond: 1 }))
        await U.say([{ who: 'trainer', mood: 'warm', text: `잘 유지되고 있어요! 평생 숙제를 꾸준히 해 준 덕분이에요. "${task}"는 가끔씩 계속 이어 가 주세요.` }])
      }
      U.hideDialog()
      return !bad
    }

    return { daily, faq, recheck, breed, cond, greet, snap, albumHTML, compareHTML, teach, learned, perform, canListen, listen, ladder, depart, mission, album }
  }
})()
