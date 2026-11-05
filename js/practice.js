/* InteractivePracticeManager: 시범(Demo) → 직접 실습(Practice) 루프.
   '강아지 안아 올리기'를 훈련사가 슬로우로 보여 준 뒤, 사용자가 4단계를 직접 조작해서 맞춘다.

   상태(Zustand 스타일 스토어)  STEP_DEMO → STEP_APPROACH → STEP_CROUCH → STEP_SOCKET_ALIGN → STEP_LIFT → EVALUATION
     APPROACH      정면(빨간 부채꼴)을 피해 강아지 옆구리(초록 원)로 이동 — WASD / 모바일은 "자동으로 옆에 서기"
     CROUCH        Space/↓(또는 버튼)을 누르고 있으면 자세가 낮아진다. 초록 구간에서 잠시 멈추면 통과
     SOCKET_ALIGN  손 아이콘 두 개를 끌어서 강아지 "가슴"과 "엉덩이" 타깃 원에 올린다
     LIFT          ↑/W를 누르고 있거나 위로 쓸어올리면 품으로 끌어안는다 (소켓에 attach)
   실수는 즉시 강아지 반응(뒤로 물러남·하품·낑낑)과 훈련사 코칭 팝업으로 돌아온다.
   장면 연출(무릎 굽히기·손 IK·소켓 부착·Held 포즈)은 모두 LiftingController가 맡고, 이 파일은 입력·판정·UI만 맡는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const $ = (id) => document.getElementById(id)
  const V = (x, z) => new T.Vector3(x, 0, z)

  const Step = Object.freeze({
    DEMO: 'STEP_DEMO',
    APPROACH: 'STEP_APPROACH',
    CROUCH: 'STEP_CROUCH',
    SOCKET_ALIGN: 'STEP_SOCKET_ALIGN',
    LIFT: 'STEP_LIFT',
    EVALUATION: 'EVALUATION',
  })

  // Zustand와 같은 모양의 아주 작은 스토어: get / set(부분 상태 또는 함수) / subscribe
  function createStore(initial) {
    let state = { ...initial }
    const subs = new Set()
    return {
      get: () => state,
      set: (patch) => {
        state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
        subs.forEach((f) => f(state))
      },
      subscribe: (f) => { subs.add(f); return () => subs.delete(f) },
    }
  }

  const CHIPS = [
    [Step.APPROACH, '① 옆으로 다가가기'],
    [Step.CROUCH, '② 자세 낮추기'],
    [Step.SOCKET_ALIGN, '③ 양손 받치기'],
    [Step.LIFT, '④ 품에 안기'],
  ]
  const PROMPT = {
    [Step.DEMO]: '👀 훈련사가 올바른 방법을 천천히 보여 줘요',
    [Step.APPROACH]: '① 강아지의 <b>옆</b>으로 천천히 다가가세요. <b>빨간 부채꼴(정면)</b>은 피하고 <b>초록 원</b> 안으로!<small>WASD 이동 · 드래그로 시점 · 터치는 아래 버튼</small>',
    [Step.CROUCH]: '② 무릎을 굽혀 자세를 낮춰요. <b>Space / ↓</b>를 누르고 있으면 낮아져요.<small>게이지의 <b>초록 구간</b>에서 잠깐 멈추세요</small>',
    [Step.SOCKET_ALIGN]: '③ <b>손 아이콘</b>을 끌어서 <b>가슴</b>과 <b>엉덩이</b> 원에 올려 놓으세요.<small>한 손은 앞다리 사이 가슴 아래, 한 손은 엉덩이·뒷다리</small>',
    [Step.LIFT]: '④ <b>↑ / W</b>를 누르고 있거나 화면을 <b>위로 쓸어올리세요</b>. 품으로 끌어안아요!',
  }
  const COACH = {
    frontal: '정면에서 다가가면 강아지가 위협으로 느껴요. 옆으로 돌아서 천천히 다가가 보세요!',
    standing: '서서 들면 사람도 강아지도 허리에 무리가 가요. 먼저 무릎을 굽혀 자세를 낮춰요!',
    belly: '엉덩이를 받쳐주지 않으면 강아지 허리에 무리가 가요! 가슴과 엉덩이, 두 곳을 함께 받쳐 주세요.',
    belly2: '배만 잡고 들면 강아지가 불편해해요. 가슴 아래와 엉덩이를 정확히 받쳐 주세요.',
    miss: '손이 조금 벗어났어요. 원 안에 정확히 올려 놓아 보세요.',
    low: '아직 자세가 높아요. 무릎을 더 굽혀서 강아지와 눈높이를 맞춰 주세요.',
  }

  const DOG_AT = V(0.2, 0.6)
  const PLAYER_START = V(1.9, 2.5)
  const COACH_AT = V(-1.5, -0.2) // 카메라(플레이어 뒤쪽 +x,+z)와 반대편: 장면을 가리지 않고 지켜본다
  const BAND = [0.62, 0.9] // 올바른 자세 높이(웅크림 정도) 구간
  const BAND_HOLD = 0.8 // 초 동안 구간에 머물면 통과

  class InteractivePracticeManager {
    constructor(W, cast, { U, sfx, F }) {
      this.W = W
      this.cast = cast
      this.U = U
      this.sfx = sfx
      this.F = F || ((t) => t)
      this.store = createStore({ step: null, attempt: 0, crouch: 0, placed: { chest: false, hip: false }, progress: 0, side: null, mistakes: [] })
      this.running = false
      this.tok = 0
      this.input = { crouch: false, lift: false }
      this.stepResolve = null
      this.lc = null // 사용자용 LiftingController
      this.fxItems = []
      this.buildUI()
      this.bindInput()
      W.add((dt, t) => this.update(dt, t))
      this.store.subscribe((s) => this.render(s))
    }

    /* =========================================================
       UI (DOM)
       ========================================================= */
    buildUI() {
      const el = $('practice')
      el.innerHTML = `
        <div class="pr-top"><ol class="pr-steps" id="prSteps"></ol><button type="button" class="pr-exit" id="prExit">✕ 그만두기</button></div>
        <div class="pr-prompt" id="prPrompt" role="status" aria-live="polite"></div>
        <div class="pr-target" data-t="chest" hidden><i></i><span>가슴</span></div>
        <div class="pr-target" data-t="hip" hidden><i></i><span>엉덩이</span></div>
        <div class="pr-hands" id="prHands" hidden><span>손을 끌어다 놓으세요</span>
          <button type="button" class="pr-hand" data-h="0" aria-label="손 1">🤲</button><button type="button" class="pr-hand" data-h="1" aria-label="손 2">🤲</button></div>
        <div class="pr-gauge" id="prGauge" hidden><div class="pr-bar"><div class="pr-band"></div><div class="pr-fill" id="prFill"></div></div><div class="pr-gl" id="prGl"></div></div>
        <div class="pr-lift" id="prLift" hidden><div class="pr-lbar"><i id="prLbar"></i></div></div>
        <div class="pr-btns" id="prBtns">
          <button type="button" class="pr-b" data-b="auto" hidden>🚶 자동으로 옆에 서기</button>
          <button type="button" class="pr-b" data-b="crouch" hidden>⬇ 낮추기 <kbd>Space</kbd></button>
          <button type="button" class="pr-b" data-b="lift" hidden>⬆ 들어올리기 <kbd>↑</kbd></button>
        </div>
        <div class="pr-swipe" id="prSwipe" hidden></div>
        <div class="pr-coach" id="prCoach" role="alert" hidden></div>
        <div class="pr-result" id="prResult" hidden></div>`
      this.el = el
      this.q = (s) => el.querySelector(s)
    }

    render(s) {
      if (!this.running) return
      const step = s.step
      this.q('#prSteps').innerHTML = CHIPS.map(([id, label]) => {
        const idx = CHIPS.findIndex((c) => c[0] === id), cur = CHIPS.findIndex((c) => c[0] === step)
        return `<li class="${id === step ? 'on' : cur > idx || step === Step.EVALUATION ? 'done' : ''}">${label}</li>`
      }).join('')
      this.q('#prPrompt').innerHTML = PROMPT[step] || ''
      this.q('#prPrompt').hidden = !PROMPT[step]
      const inAlign = step === Step.SOCKET_ALIGN
      this.q('#prGauge').hidden = step !== Step.CROUCH
      this.q('#prHands').hidden = !inAlign
      this.q('[data-t=chest]').hidden = !(inAlign || step === Step.LIFT)
      this.q('[data-t=hip]').hidden = !(inAlign || step === Step.LIFT)
      this.q('#prLift').hidden = step !== Step.LIFT
      this.q('#prSwipe').hidden = step !== Step.LIFT
      this.q('[data-b=auto]').hidden = step !== Step.APPROACH
      this.q('[data-b=crouch]').hidden = step !== Step.CROUCH
      this.q('[data-b=lift]').hidden = ![Step.CROUCH, Step.SOCKET_ALIGN, Step.LIFT].includes(step)
      this.q('[data-t=chest]').classList.toggle('ok', s.placed.chest)
      this.q('[data-t=hip]').classList.toggle('ok', s.placed.hip)
      this.q('[data-h="0"]').hidden = s.placed.chest && s.placed.hip ? true : (s.placed.chest ? s.placed.hip : false)
      this.q('[data-h="1"]').hidden = s.placed.chest || s.placed.hip ? true : false
    }

    coach(kind, extra = '') {
      const c = this.q('#prCoach')
      c.innerHTML = `<b>🧑‍🏫 한결 코치</b><span>${COACH[kind] || kind}${extra}</span>`
      c.hidden = false
      c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop')
      clearTimeout(this.coachT)
      this.coachT = setTimeout(() => (c.hidden = true), 5200)
    }

    /* =========================================================
       입력
       ========================================================= */
    bindInput() {
      // 캡처 단계에서 가로채서 다른 키 처리(손짓·대사 넘기기)와 겹치지 않게 한다
      const key = (down) => (e) => {
        if (!this.running) return
        const s = this.store.get().step
        const k = e.key.toLowerCase()
        if (k === 'v') { e.stopImmediatePropagation(); return } // 실습 중에는 3인칭 고정
        const crouchKey = k === ' ' || k === 'arrowdown'
        const liftKey = k === 'arrowup' || (k === 'w' && s !== Step.APPROACH)
        if (s === Step.CROUCH && crouchKey) { this.input.crouch = down; e.preventDefault(); e.stopImmediatePropagation() }
        else if ([Step.CROUCH, Step.SOCKET_ALIGN, Step.LIFT].includes(s) && liftKey) {
          if (down && !e.repeat && s !== Step.LIFT) this.tryLift()
          this.input.lift = down
          e.preventDefault(); e.stopImmediatePropagation()
        } else if (crouchKey && [Step.SOCKET_ALIGN, Step.LIFT].includes(s)) { e.preventDefault(); e.stopImmediatePropagation() }
      }
      window.addEventListener('keydown', key(true), true)
      window.addEventListener('keyup', key(false), true)

      this.q('#prExit').addEventListener('click', () => { this.sfx.click(); this.quit() })

      // 모바일/마우스용 버튼 (누르는 동안 유지)
      this.el.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('[data-b]')
        if (!b) return
        const s = this.store.get().step
        if (b.dataset.b === 'crouch') this.input.crouch = true
        else if (b.dataset.b === 'lift') { if (s !== Step.LIFT) this.tryLift(); this.input.lift = true }
        else if (b.dataset.b === 'auto') this.autoApproach()
      })
      window.addEventListener('pointerup', () => { this.input.crouch = false; this.input.lift = false })

      // 손 아이콘 드래그
      let drag = null
      this.el.addEventListener('pointerdown', (e) => {
        const h = e.target.closest('.pr-hand')
        if (!h || this.store.get().step !== Step.SOCKET_ALIGN) return
        e.preventDefault()
        try { h.setPointerCapture(e.pointerId) } catch (err) {} // 합성 이벤트에서는 캡처가 불가능할 수 있다
        drag = { el: h, x0: e.clientX, y0: e.clientY, id: e.pointerId }
        h.classList.add('drag')
      })
      this.el.addEventListener('pointermove', (e) => {
        if (drag && drag.id === e.pointerId) drag.el.style.transform = `translate(${e.clientX - drag.x0}px, ${e.clientY - drag.y0}px)`
        if (this.swipe && this.store.get().step === Step.LIFT) {
          const dy = this.swipe.y - e.clientY // 위로 쓸수록 +
          this.swipe.y = e.clientY
          if (dy > 0) this.addProgress(dy / 220)
        }
      })
      const end = (e) => {
        if (drag && drag.id === e.pointerId) {
          drag.el.classList.remove('drag')
          drag.el.style.transform = ''
          this.dropHand(e.clientX, e.clientY)
          drag = null
        }
        this.swipe = null
      }
      this.el.addEventListener('pointerup', end)
      this.el.addEventListener('pointercancel', end)
      // 위로 쓸어올리기 (LIFT 단계에서 빈 화면을 누르고 위로 드래그)
      this.q('#prSwipe').addEventListener('pointerdown', (e) => { if (this.store.get().step === Step.LIFT) this.swipe = { y: e.clientY } })
    }

    /* =========================================================
       진행
       ========================================================= */
    async run() {
      if (this.running) return 'busy'
      const { U } = this
      const tok = ++this.tok
      this.running = true
      this.best = null
      this.enterPractice()
      await U.wipe(null, () => this.stageSetup())
      if (tok !== this.tok) return 'quit'
      await this.demo(tok)
      let attempt = 0
      while (tok === this.tok && !this.quitFlag) {
        attempt++
        this.store.set({ attempt, mistakes: [], placed: { chest: false, hip: false }, progress: 0, crouch: 0, side: null })
        const res = await this.attempt(tok)
        if (tok !== this.tok || this.quitFlag) break
        const again = await this.evaluate(res, tok)
        if (tok !== this.tok) break
        await this.afterAttempt(tok)
        if (!again) break
      }
      if (tok !== this.tok) return 'quit'
      const out = this.quitFlag && !this.best ? 'quit' : this.best || 'quit'
      this.cleanup()
      return out
    }

    enterPractice() {
      const { player, hands } = this.cast
      const { U } = this
      this.prev = { view: player.view, camBack: player.camBack, camUp: player.camUp, camSide: player.camSide, camFixedPitch: player.camFixedPitch, bodyPose: player.bodyPose }
      this.quitFlag = false
      U.setActions('')
      U.hint('')
      $('controls').hidden = true
      this.el.hidden = false
      $('viewBtn').disabled = true
      this.q('#prCoach').hidden = true
      this.q('#prResult').hidden = true
      this.store.set({ step: Step.DEMO })
    }

    stageSetup() {
      const { W } = this
      const { dog, trainer, player } = this.cast
      W.setLocation('house')
      if (player.view !== '3p') player.toggleView('3p') // 몸이 보이는 3인칭으로
      player.camBack = 1.5
      player.camUp = 0.05
      player.camSide = 0.42
      player.camFixedPitch = -0.3
      W.player.fovT = 58 // 실습 동안 조금 당겨서 강아지가 크게 보이게
      player.bodyPose = 'idle'
      this.resetActors()
      trainer.show(true).place(COACH_AT.x, COACH_AT.z, 0.4).setPose('idle').setMood('warm').lookAt(dog.head)
    }

    resetActors() {
      const { W } = this
      const { dog, player } = this.cast
      player.body.releaseArms().setCrouch(0).setPose('idle')
      dog.place(DOG_AT.x, DOG_AT.z, 0).faceTo(PLAYER_START, true)
      dog.setPose('stand', 'calm').lookAt(player.body.head)
      W.placePlayer(PLAYER_START, new T.Vector3(DOG_AT.x, 0.4, DOG_AT.z))
      W.player.look = null
      player.body.lookAt(dog.head) // 보호자 캐릭터의 머리·목이 강아지를 따라간다
    }

    // STEP 1: 훈련사 시범 (슬로우 + 가이드 링)
    async demo(tok) {
      const { W, U } = this
      const { dog, trainer } = this.cast
      this.store.set({ step: Step.DEMO })
      await U.say([{ who: 'trainer', mood: 'warm', text: '강아지를 안아 올리는 방법을 먼저 천천히 보여 드릴게요. 순서만 기억하세요. 옆으로 다가가고, 무릎을 굽히고, 가슴과 엉덩이를 함께 받치고, 품으로 끌어안아요.' }])
      U.hideDialog()
      if (tok !== this.tok) return
      W.follow(dog.head) // 시범 내내 카메라가 강아지를 따라간다
      this.cast.player.bodyHidden = true // 시범 동안은 내 몸이 장면을 가리지 않게 숨긴다
      const lc = new HG.LiftingController(W, trainer, dog, { fx: this.cast.fx, sfx: this.sfx })
      const stageText = { approach: '① 옆으로 다가가요 — 정면은 피해요', crouch: '② 무릎을 굽혀 무게중심을 낮춰요', hands: '③ 한 손은 가슴 아래, 한 손은 엉덩이를 받쳐요', lift: '④ 다리 힘으로 일어서며 품으로 끌어안아요', hold: '✅ 안겼어요! 강아지가 편안해 보여요' }
      await lc.pickUp({ side: 'left', slow: 0.6, guides: true, onStage: (s) => (this.q('#prPrompt').innerHTML = stageText[s]) })
      if (tok !== this.tok) return
      await W.wait(0.8)
      await lc.putDown({ slow: 0.6 })
      lc.showGuides(false)
      this.cast.player.bodyHidden = false
      trainer.lookAt(dog.head)
      await trainer.walkTo(COACH_AT, { max: 1.2, face: dog.root.position })
      W.follow(null)
      if (tok !== this.tok) return
      await U.say([{ who: 'trainer', mood: 'normal', text: '가슴 아래와 엉덩이를 함께 받치면 강아지 허리에 무리가 없어요. 이제 직접 해 볼까요? 틀려도 괜찮아요, 제가 옆에서 알려 드릴게요.' }])
      U.hideDialog()
    }

    attempt(tok) {
      const { player, trainer } = this.cast
      const { dog } = this.cast
      this.resetActors()
      player.camSide = 0.42
      this.lc = new HG.LiftingController(this.W, player.body, dog, { fx: this.cast.fx, sfx: this.sfx })
      this.crouch = 0
      this.cStay = 0
      this.attached = false
      this.progress = 0
      this.releasing = false
      this.setupApproach()
      this.mistakeAt = {}
      return this.runSteps(tok)
    }

    async runSteps(tok) {
      const seq = [Step.APPROACH, Step.CROUCH, Step.SOCKET_ALIGN, Step.LIFT]
      for (const s of seq) {
        if (tok !== this.tok || this.quitFlag) return null
        this.store.set({ step: s })
        if (s === Step.SOCKET_ALIGN) this.lc.showGuides(true)
        await new Promise((res) => (this.stepResolve = res))
        this.stepResolve = null
      }
      return true
    }
    finishStep() { const r = this.stepResolve; this.stepResolve = null; if (r) r() }

    mistake(kind) {
      const m = this.store.get().mistakes
      this.store.set({ mistakes: [...m, kind] })
    }
    // 같은 실수를 연속으로 세지 않는다 (쿨다운 초)
    once(kind, cool = 3) {
      const now = performance.now() / 1000
      if (this.mistakeAt[kind] && now - this.mistakeAt[kind] < cool) return false
      this.mistakeAt[kind] = now
      return true
    }

    /* ---------- 강아지 반응: 불안 시그널 ---------- */
    stress(kind) {
      const { dog, fx, player } = this.cast
      const { W } = this
      const away = new T.Vector3(DOG_AT.x - 3, 0.3, DOG_AT.z)
      this.sfx.whine()
      fx.emote(dog.emoteAnchor, 'yawn') // 하품 = 스트레스 신호
      fx.emote(dog.emoteAnchor, 'anxious', { particles: false })
      dog.setPose('stand', 'anxious')
      dog.lookAt(away) // 고개 돌리기
      if (kind === 'frontal') {
        const p = W.player.pos, d = dog.root.position
        const dir = new T.Vector3(d.x - p.x, 0, d.z - p.z).normalize()
        dog.moveTo(V(d.x + dir.x * 0.55, d.z + dir.z * 0.55), { max: 0.9, back: true })
      } else if (kind === 'squirm') dog.setPose('crouch', 'anxious')
      const tk = this.tok
      W.wait(1.6).then(() => {
        if (tk !== this.tok || this.cast.dog.held) return
        dog.setPose('stand', 'calm').lookAt(player.body.head)
      })
    }

    /* ---------- STEP: 접근 ---------- */
    setupApproach() {
      const { W } = this
      const fx = this.cast.fx
      this.clearFx()
      // 정면 위험 부채꼴 (강아지가 바라보는 방향 ±40°, 반지름 1.2m)
      const fan = new T.Mesh(new T.RingGeometry(0.15, 1.2, 28, 1, 0, 1), new T.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide }))
      fan.rotation.x = -Math.PI / 2
      fan.position.y = 0.025
      W.scene.add(fan)
      this.fan = fan
      this.fanYaw = null
      this.ringL = fx.ring(V(0, 0), 0.3, 0x3fbf62)
      this.ringR = fx.ring(V(0, 0), 0.3, 0x3fbf62)
      // 가이드 경로 점선
      this.dots = Array.from({ length: 9 }, () => {
        const m = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }))
        W.scene.add(m)
        return m
      })
    }
    clearFx() {
      const W = this.W
      if (this.fan) { W.scene.remove(this.fan); this.fan.geometry.dispose(); this.fan.material.dispose(); this.fan = null }
      if (this.ringL) { this.ringL.remove(); this.ringL = null }
      if (this.ringR) { this.ringR.remove(); this.ringR = null }
      if (this.dots) { this.dots.forEach((m) => { W.scene.remove(m); m.geometry.dispose(); m.material.dispose() }); this.dots = null }
    }

    // 모바일·테스트용: 가까운 옆자리로 자동으로 걸어가서 선다
    async autoApproach() {
      if (this.auto || this.store.get().step !== Step.APPROACH) return
      this.auto = true
      const { W } = this
      const { dog, player } = this.cast
      const pl = W.player.pos
      const l = this.lc.standSpot('left'), r = this.lc.standSpot('right')
      const spot = pl.distanceTo(new T.Vector3(l.x, pl.y, l.z)) < pl.distanceTo(new T.Vector3(r.x, pl.y, r.z)) ? l : r
      // 정면을 가로지르지 않도록 둘러서 간다
      const d = dog.root.position
      const mid = new T.Vector3((pl.x + spot.x) / 2, 0, (pl.z + spot.z) / 2)
      const out = new T.Vector3(mid.x - d.x, 0, mid.z - d.z)
      if (out.length() < 1.5) mid.copy(d).addScaledVector(out.normalize(), 1.6)
      const tk = this.tok
      await W.walkTo(mid, { speed: 1.5, look: new T.Vector3(d.x, 0.5, d.z) })
      if (tk !== this.tok) return
      await W.walkTo(spot, { speed: 1.3, look: new T.Vector3(d.x, 0.5, d.z) })
      this.auto = false
    }

    // 정면 / 옆 판정용 강아지 기준 좌표 (lx: 왼쪽 +, lz: 앞쪽 +)
    local(p) {
      const d = this.cast.dog.root.position
      const yaw = this.cast.dog.root.rotation.y
      const dx = p.x - d.x, dz = p.z - d.z
      return { lx: dx * Math.cos(yaw) - dz * Math.sin(yaw), lz: dx * Math.sin(yaw) + dz * Math.cos(yaw) }
    }

    /* ---------- 손 놓기 / 들기 시도 ---------- */
    project(p) {
      const v = p.clone().project(this.W.active)
      const r = this.W.renderer.domElement.getBoundingClientRect()
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, behind: v.z > 1 }
    }
    dropHand(x, y) {
      const s = this.store.get()
      if (s.step !== Step.SOCKET_ALIGN) return
      const lc = this.lc
      const c = this.project(lc.chestPoint()), h = this.project(lc.hipPoint())
      // 가슴·엉덩이가 화면에서 가까워도 가운데(배)가 따로 판정되도록 받아들이는 반경을 지점 간 거리에 맞춘다
      const sep = Math.hypot(c.x - h.x, c.y - h.y)
      const acc = Math.max(26, Math.min(58, sep * 0.34))
      const near = (p, r = acc) => Math.hypot(p.x - x, p.y - y) < r
      const part = near(c) && !s.placed.chest ? 'chest' : near(h) && !s.placed.hip ? 'hip' : null
      if (part) {
        this.sfx.pop()
        const side = s.side || this.sideOfPlayer()
        lc.side = side
        lc.reach(part, true, side) // 해당 손이 살아 있는 지지점을 따라간다
        this.store.set((st) => ({ placed: { ...st.placed, [part]: true }, side }))
        this.cast.fx.emote(this.cast.dog.emoteAnchor, 'comfy', { particles: false, size: 0.26 })
        if (this.store.get().placed.chest && this.store.get().placed.hip) {
          this.sfx.good()
          const tk = this.tok
          this.W.wait(0.5).then(() => { if (tk === this.tok && this.store.get().step === Step.SOCKET_ALIGN) this.finishStep() })
        }
      } else {
        // 배(두 지점의 가운데)에 놓으면 '배만 잡기' 실수
        const mid = { x: (c.x + h.x) / 2, y: (c.y + h.y) / 2 }
        this.sfx.bad()
        if (Math.hypot(mid.x - x, mid.y - y) < Math.max(34, sep * 0.3)) {
          this.mistake('belly'); this.coach('belly2'); this.stress('squirm')
        } else if (this.once('miss', 2)) { this.mistake('miss'); this.coach('miss') }
      }
    }
    sideOfPlayer() { const p = this.W.player.pos; return this.local(p).lx >= 0 ? 'left' : 'right' }

    // 단계를 건너뛰고 들려고 할 때: 서서 들기 / 한 곳만 받치고 들기
    tryLift() {
      const s = this.store.get()
      if (s.step === Step.LIFT) return
      const hands = s.placed.chest && s.placed.hip
      if (this.crouch < 0.5 && s.step === Step.CROUCH) {
        // 서서 들기: 자세를 낮추기 전에 들려고 함
        if (this.once('standing')) { this.mistake('standing'); this.coach('standing'); this.stress('squirm') }
      } else if (!hands && this.once('belly')) {
        // 배만 잡고(또는 한 곳만 받치고) 들기
        this.mistake('belly'); this.coach('belly'); this.stress('squirm')
      }
    }
    addProgress(d) { this.progress = K.clamp(this.progress + d, 0, 1) }

    /* =========================================================
       매 프레임
       ========================================================= */
    update(dt, t) {
      if (!this.running) return
      const s = this.store.get()
      const { W } = this
      const { dog, player } = this.cast
      const rdt = dt / (W.timeScale || 1)

      // 타깃 원: 강아지 가슴·엉덩이 위치를 화면에 투영
      if (this.lc && [Step.SOCKET_ALIGN, Step.LIFT].includes(s.step)) {
        const place = (sel, p) => {
          const e = this.q(sel), pr = this.project(p)
          e.style.left = pr.x + 'px'
          e.style.top = pr.y + 'px'
        }
        place('[data-t=chest]', this.lc.chestPoint())
        place('[data-t=hip]', this.lc.hipPoint())
      }

      if (s.step === Step.APPROACH && this.lc && !this.auto) this.updateApproach(dt, t)
      else if (s.step === Step.APPROACH && this.auto) this.updateApproach(dt, t, true)
      else if (s.step === Step.CROUCH) this.updateCrouch(rdt)
      else if (s.step === Step.LIFT) this.updateLift(rdt)

      // 자세 높이는 몸에 즉시 반영 (웅크림 레이어가 서서히 따라간다)
      if (this.lc && [Step.CROUCH, Step.SOCKET_ALIGN].includes(s.step)) player.body.setCrouch(this.crouch)
    }

    updateApproach(dt, t, auto = false) {
      const { W } = this
      const { dog } = this.cast
      const d = dog.root.position
      const yaw = dog.root.rotation.y
      // 부채꼴: 강아지 정면 방향 (바닥에 눕히면 각도가 거울상이라 yaw − π/2 가 중심)
      const half = 0.7
      this.fan.position.set(d.x, 0.025, d.z)
      if (this.fanYaw !== yaw) {
        this.fanYaw = yaw
        this.fan.geometry.dispose()
        this.fan.geometry = new T.RingGeometry(0.15, 1.2, 28, 1, yaw - Math.PI / 2 - half, half * 2)
      }
      const L = this.lc.standSpot('left'), R = this.lc.standSpot('right')
      const pulse = 0.3 + Math.sin(t * 4) * 0.03
      this.ringL.move(L); this.ringR.move(R); this.ringL.set(null, pulse); this.ringR.set(null, pulse)
      const p = W.player.pos
      // 가이드 경로: 가까운 자리까지, 정면을 비껴가는 곡선
      const dl = Math.hypot(p.x - L.x, p.z - L.z), dr = Math.hypot(p.x - R.x, p.z - R.z)
      const goal = dl < dr ? L : R
      const mid = new T.Vector3((p.x + goal.x) / 2, 0, (p.z + goal.z) / 2)
      const out = new T.Vector3(mid.x - d.x, 0, mid.z - d.z)
      if (out.length() < 1.6) mid.copy(d).addScaledVector(out.normalize(), 1.6)
      this.dots.forEach((m, i) => {
        const u = (i + 1) / (this.dots.length + 1)
        const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u
        m.position.set(a * p.x + b * mid.x + c * goal.x, 0.06, a * p.z + b * mid.z + c * goal.z)
      })
      const loc = this.local(p)
      const dist = Math.hypot(loc.lx, loc.lz)
      const frontal = dist < 1.2 && Math.atan2(Math.abs(loc.lx), loc.lz) < half && loc.lz > 0
      this.fan.material.opacity = frontal ? 0.5 : 0.28
      if (frontal && this.once('frontal', 3.5)) {
        this.mistake('frontal')
        this.coach('frontal')
        this.stress('frontal')
      }
      // 옆구리 자리에 서면 통과 (소리 없이 부드럽게 자세 정리)
      const near = Math.min(dl, dr)
      if (near < 0.3 && !frontal) {
        const side = dl < dr ? 'left' : 'right'
        this.store.set({ side })
        this.lc.side = side
        this.auto = false
        this.sfx.good()
        this.clearFx()
        W.follow(dog.head)
        this.cast.player.lock(true)
        this.cast.player.lookLocked = true // 시선 드래그·이동 고정
        this.cast.player.camSide = side === 'left' ? -0.95 : 0.95 // 안은 강아지가 가리지 않도록 머리 쪽 옆에서 본다
        this.cast.player.keys = {} // 접근 중 눌려 있던 이동 키가 남지 않게
        this.finishStep()
      }
    }

    updateCrouch(rdt) {
      // 누르고 있으면 낮아지고, 놓으면 천천히 일어선다
      // 초록 구간 안에서는 움직임이 느려져서(끈적하게) 누른 채로도, 살짝 놓고도 머물기 쉽다
      const was = this.crouch >= BAND[0] && this.crouch <= BAND[1]
      this.crouch = K.clamp(this.crouch + (this.input.crouch ? 0.9 : -0.7) * (was ? 0.3 : 1) * rdt, 0, 1)
      const inBand = this.crouch >= BAND[0] && this.crouch <= BAND[1]
      this.cStay = inBand ? this.cStay + rdt : 0
      const fill = this.q('#prFill'), gl = this.q('#prGl')
      fill.style.height = this.crouch * 100 + '%'
      fill.classList.toggle('ok', inBand)
      gl.textContent = inBand ? `좋아요! 유지… ${Math.min(100, Math.round((this.cStay / BAND_HOLD) * 100))}%` : this.crouch > BAND[1] ? '너무 낮아요 — 조금만 일어나요' : '조금 더 낮춰요 ⬇'
      if (this.cStay >= BAND_HOLD) {
        this.sfx.good()
        this.crouch = K.clamp(this.crouch, 0.75, 0.88)
        this.store.set({ crouch: this.crouch })
        this.input.crouch = false
        this.finishStep()
      }
    }

    updateLift(rdt) {
      const { player } = this.cast
      const lc = this.lc
      if (this.input.lift) this.addProgress(0.5 * rdt)
      else this.progress = Math.max(0, this.progress - 0.18 * rdt)
      const p = this.progress
      if (!this.attached && !this.releasing && p > 0.1) { lc.beginLift(); this.attached = true; this.sfx.pop(); player.bodyPose = 'liftHold' }
      if (this.attached) {
        const e = K.ease.inOut(K.clamp((p - 0.1) / 0.9, 0, 1))
        lc.liftTo(e)
        player.body.setCrouch(this.crouch * (1 - e)) // 하체 힘으로 일어난다
        if (p < 0.04) {
          this.attached = false
          this.releasing = true
          lc.cancelLift().then(() => (this.releasing = false))
          player.bodyPose = 'idle'
          player.body.setCrouch(this.crouch)
        }
      }
      this.q('#prLbar').style.width = p * 100 + '%'
      if (p >= 1 && this.attached) { this.progress = 1; this.finishStep() }
    }

    /* =========================================================
       평가 · 피드백
       ========================================================= */
    async evaluate(ok, tok) {
      const { dog, fx, player } = this.cast
      const { W, U } = this
      const m = this.store.get().mistakes
      const bad = m.filter((k) => k !== 'miss').length
      const grade = bad === 0 && m.length <= 1 ? 'perfect' : bad <= 2 ? 'good' : 'miss'
      const stars = grade === 'perfect' ? 3 : grade === 'good' ? 2 : 1
      this.store.set({ step: Step.EVALUATION })
      this.lc && this.lc.showGuides(false) // 안내 링은 안기에 성공하면 걷는다
      this.q('#prCoach').hidden = true
      // 올바르게 안으면 강아지가 편안해한다: 하트·살랑이는 꼬리·성공 사운드
      dog.setMood('happy')
      fx.emote(dog.emoteAnchor, 'love')
      fx.emote(dog.emoteAnchor, 'comfy', { particles: false, size: 0.28 })
      dog.lookAt(player.body.head)
      this.sfx.chime()
      if (this.lc && dog.held) this.lc.soothe(3.5) // 품에 안은 채 살살 흔들며 등을 토닥여 달랜다
      if (!this.best || ['miss', 'good', 'perfect'].indexOf(grade) > ['miss', 'good', 'perfect'].indexOf(this.best)) this.best = grade
      const counts = m.reduce((a, k) => ((a[k] = (a[k] || 0) + 1), a), {})
      const lines = Object.keys(counts).map((k) => `<li>${{ frontal: '정면에서 다가갔어요', standing: '서서 들려고 했어요', belly: '엉덩이를 받치지 않고 들려고 했어요', belly2: '배만 잡았어요', miss: '손 위치가 조금 벗어났어요' }[k]} ×${counts[k]}</li>`).join('')
      const r = this.q('#prResult')
      r.innerHTML = `<div class="pr-card"><div class="pr-stars" aria-label="별 ${stars}개">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
        <h3>${grade === 'perfect' ? '완벽해요! 편안하게 안겼어요' : grade === 'good' ? '잘했어요!' : '안았어요, 하지만 아쉬워요'}</h3>
        ${lines ? `<ul>${lines}</ul>` : '<p>실수 없이 올바른 순서로 안아 올렸어요.</p>'}
        <div class="pr-actions"><button type="button" class="btn" data-r="again">🔁 다시 해보기</button><button type="button" class="btn btn-honey" data-r="done">✅ 마치기</button></div></div>`
      r.hidden = false
      await W.wait(0.4)
      return new Promise((res) => {
        r.onclick = (e) => {
          const b = e.target.closest('[data-r]')
          if (!b) return
          this.sfx.click()
          r.onclick = null
          r.hidden = true
          res(b.dataset.r === 'again')
        }
      })
    }

    // 시도가 끝나면 내려놓고 다음 시도(또는 종료)를 준비한다
    async afterAttempt(tok) {
      const { player } = this.cast
      const { W } = this
      player.lookLocked = false
      player.lock(false)
      player.keys = {}
      player.body.soothe = false
      if (this.lc) { this.lc.pat = 0; this.lc.wrap = 0 }
      if (this.attached || this.cast.dog.held) {
        player.body.setCrouch(0.7)
        await W.wait(0.5)
        await this.cast.dog.release(W.scene, 0.8)
        this.cast.dog.setPose('stand', 'happy')
      }
      this.attached = false
      player.bodyPose = 'idle'
      player.body.releaseArms().setCrouch(0)
      this.lc && this.lc.showGuides(false)
      await W.wait(0.4)
    }

    quit() {
      this.quitFlag = true
      this.input.crouch = this.input.lift = false
      const r = this.stepResolve
      this.stepResolve = null
      if (r) r()
      // 평가 패널이 떠 있으면 끝내기로 응답
      const rr = this.q('#prResult')
      if (!rr.hidden && rr.onclick) rr.querySelector('[data-r=done]').click()
      if (!this.running) return
      // 시범·대사 중이라면 바로 정리
      if (this.store.get().step === Step.DEMO) this.abort()
    }

    // 장면 초기화·처음 화면 이동 등으로 즉시 끝낼 때
    abort() {
      if (!this.running) return
      this.tok++
      this.W.reset() // 진행 중인 트윈·시범 연출을 모두 끊는다
      this.U.hideDialog()
      this.cleanup()
    }

    cleanup() {
      const { W, U } = this
      const { dog, trainer, player } = this.cast
      this.running = false
      this.auto = false
      this.input.crouch = this.input.lift = false
      this.clearFx()
      this.lc && this.lc.showGuides(false)
      this.lc = null
      if (dog.held) { W.scene.attach(dog.root); dog.held = false; dog.root.position.y = 0; dog.root.quaternion.identity() }
      dog.lookAt(null)
      player.body.releaseArms().setCrouch(0).lookAt(null)
      player.body.setPose('idle')
      player.bodyPose = this.prev ? this.prev.bodyPose : null
      if (this.prev) { player.camBack = this.prev.camBack; player.camUp = this.prev.camUp; player.camSide = this.prev.camSide; player.camFixedPitch = this.prev.camFixedPitch }
      W.player.fovT = 70
      player.unlockAll()
      player.lookLocked = false
      player.bodyHidden = false
      player.keys = {}
      W.follow(null)
      trainer.show(false)
      if (this.prev && player.view !== this.prev.view) player.toggleView(this.prev.view)
      this.el.hidden = true
      $('viewBtn').disabled = false
      this.q('#prCoach').hidden = true
      this.q('#prResult').hidden = true
      $('controls').hidden = false
      this.store.set({ step: null })
    }
  }

  HG.createStore = createStore
  HG.PracticeStep = Step
  HG.InteractivePracticeManager = InteractivePracticeManager
})()
