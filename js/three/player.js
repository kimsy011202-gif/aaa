/* 보호자(플레이어) 자유 이동 · 시점 전환
   - WASD/방향키 이동, Shift 빠른 걸음. 속도는 바로 바뀌지 않고 lerp로 가속·감속한다
   - 마우스(터치) 드래그로 좌우·상하 시선
   - 벽·가구와 겹치지 않도록 world.free/slide 충돌 판정 (현관문이 열려야 복도로 나갈 수 있다)
   - V 키 / HUD 버튼: 1인칭 ↔ 3인칭(어깨 너머)
     1인칭: 카메라에 붙은 3D 손이 보이고, 고개를 숙이면 내 몸통·다리·발이 보인다(머리·팔만 숨김)
     3인칭: 내 캐릭터 전체가 보이고, 손짓은 캐릭터 팔 자세로 보여 준다
   - 화면 가장자리 화살표 가이드 + 3D 표식 (현관 위치 안내 등)
   - Space/1~4 손짓, E 상호작용은 game.js가 넘겨준 콜백으로 처리 */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE

  const WALK = 1.6
  const RUN = 3.1
  const RADIUS = 0.24
  // 1인칭 손 자세 → 3인칭 캐릭터 팔 자세
  const ARM_POSE = { palm: 'palm', block: 'block', leash: 'leash', treat: 'treat', clicker: 'clicker', ball: 'clicker', pet: 'reach', reach: 'reach' }

  class Player {
    constructor(W, hands, cb = {}) {
      this.W = W
      this.hands = hands
      this.cb = cb
      this.body = new HG.Human(W, 'guardian')
      this.body.ext = 0
      this.body.setFirstPerson(true)
      this.view = '1p'
      this.enabled = false
      this.locks = 0
      this.vel = new T.Vector3()
      this.keys = {}
      this.last = new T.Vector3()
      this.dragMoved = 0
      this.camDist = 2.2
      this.camBack = 2.3 // 3인칭 카메라가 물러나는 거리 (안아 들기 실습에서는 가깝게)
      this.camUp = 0.32
      this.camSide = 0.42
      this.camFixedPitch = null // 숫자면 3인칭 카메라의 기울기를 고정 (안아 들기 실습: 강아지 쪽을 보느라 내려다보지 않게)
      this.bodyPose = null // 값이 있으면 손짓 대신 이 포즈로 몸을 둔다
      this.lookLocked = false // true면 드래그로 시선을 돌릴 수 없다 (안아 들기 실습)
      this.bodyHidden = false // true면 내 몸을 숨긴다 (훈련사 시범을 가리지 않게)
      this.guide = null
      this.bindInput()
      // 3D 안내 표식 (아래를 가리키는 화살표)
      this.marker = K.mesh(K.cone(0.12, 0.26, 16), K.toon(0xf2b54a, { emissive: 0x6a4a10 }), { rot: [Math.PI, 0, 0], cast: false })
      this.marker.visible = false
      W.scene.add(this.marker)
      W.add((dt, t) => this.update(dt, t))
      W.camHook = (cam, dt) => this.camera(cam, dt)
    }

    /* ---------- 입력 ---------- */
    bindInput() {
      const canvas = this.W.renderer.domElement
      const typing = (e) => HG.ui && HG.ui.isField(e.target)
      document.addEventListener('keydown', (e) => {
        if (typing(e)) return
        const k = e.key.toLowerCase()
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
          this.keys[k] = true
          if (k.startsWith('arrow') && this.active()) e.preventDefault()
        }
        if (k === 'v' && !e.repeat) this.toggleView()
        if (k === 'e' && !e.repeat && this.cb.interact) this.cb.interact()
      })
      document.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false })
      window.addEventListener('blur', () => { this.keys = {} })
      // 드래그로 시선 (클릭과 구분하려고 움직인 거리를 잰다)
      let drag = null
      // 손가락마다 pointerId가 다르다: 조이스틱을 미는 손가락은 시선에 섞지 않는다
      canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; this.dragMoved = 0 })
      window.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y
        drag.x = e.clientX; drag.y = e.clientY
        this.dragMoved += Math.abs(dx) + Math.abs(dy)
        if (this.dragMoved < 4 || this.W.active !== this.W.fpCam || this.W.player.scripted || this.lookLocked) return
        const pl = this.W.player
        pl.look = null
        pl.yawT -= dx * 0.0055
        pl.pitchT = K.clamp(pl.pitchT - dy * 0.0045, -1.25, 0.8)
      })
      const dragEnd = (e) => { if (drag && e.pointerId === drag.id) drag = null }
      window.addEventListener('pointerup', dragEnd)
      window.addEventListener('pointercancel', dragEnd)
      this.bindTouch()
    }

    /* ---------- 터치(휴대폰·태블릿): 왼쪽 아래 가상 조이스틱 + 오른쪽 아래 E/달리기 버튼 ----------
       - 조이스틱은 키보드 WASD와 같은 이동 벡터(this.stick)를 만든다. 끝까지 밀면 달리기
       - 터치 기기(pointer: coarse)이거나 화면을 한 번이라도 터치하면 보인다 */
    bindTouch() {
      const root = document.getElementById('app') || document.body
      const pad = document.createElement('div')
      pad.className = 'touchpad'
      pad.hidden = true
      pad.innerHTML = `<div class="tp-stick" aria-label="이동 조이스틱"><i class="tp-knob"></i></div>
        <div class="tp-btns"><button type="button" class="tp-btn tp-e" aria-label="상호작용">🖐<small class="tp-lbl">행동</small></button></div>`
      root.appendChild(pad)
      this.pad = pad
      this.stick = { x: 0, y: 0 }
      const base = pad.querySelector('.tp-stick'), knob = pad.querySelector('.tp-knob')
      let id = null, cx = 0, cy = 0
      const R = 46
      const set = (dx, dy) => {
        const len = Math.hypot(dx, dy)
        const k = len > R ? R / len : 1
        dx *= k; dy *= k
        knob.style.transform = `translate(${dx}px, ${dy}px)`
        this.stick.x = dx / R
        this.stick.y = -dy / R
      }
      base.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation()
        id = e.pointerId
        const r = base.getBoundingClientRect()
        cx = r.left + r.width / 2; cy = r.top + r.height / 2
        try { base.setPointerCapture(id) } catch (err) {}
        set(e.clientX - cx, e.clientY - cy)
      })
      base.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e.clientX - cx, e.clientY - cy) })
      const end = (e) => { if (e.pointerId !== id) return; id = null; set(0, 0) }
      base.addEventListener('pointerup', end)
      base.addEventListener('pointercancel', end)
      pad.querySelector('.tp-e').addEventListener('click', (e) => { e.stopPropagation(); if (this.cb.interact) this.cb.interact() })
      const showPad = () => { if (!document.documentElement.classList.contains('touch')) document.documentElement.classList.add('touch') }
      if ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || /[?&]touch\b/.test(location.search)) showPad() // ?touch: 개발용 강제 터치 모드
      window.addEventListener('touchstart', showPad, { passive: true, once: true })
    }

    lock(on) { this.locks = Math.max(0, this.locks + (on ? 1 : -1)); if (on) this.vel.set(0, 0, 0); return this }
    unlockAll() { this.locks = 0; return this }
    active() { return this.enabled && !this.locks && !this.W.player.scripted && this.W.active === this.W.fpCam }

    toggleView(v) {
      this.view = v || (this.view === '1p' ? '3p' : '1p')
      this.body.setFirstPerson(this.view === '1p')
      this.hands.setVisible(this.view === '1p')
      const b = document.getElementById('viewBtn')
      if (b) b.innerHTML = this.view === '1p' ? '👁<span class="hb-t"> 1인칭</span>' : '🎥<span class="hb-t"> 3인칭</span>'
      HG.sfx.click()
      return this
    }

    // 화면 가장자리 화살표 + 3D 표식으로 목적지를 안내한다 (null이면 끔)
    setGuide(target, label = '') {
      this.guide = target ? { p: target.clone(), label } : null
      this.marker.visible = !!target
      if (target) this.marker.position.set(target.x, (target.y || 0) + 0.6, target.z)
      const el = document.getElementById('guide')
      if (el) el.hidden = !target
    }

    /* ---------- 매 프레임 ---------- */
    update(dt, t) {
      const W = this.W
      const pl = W.player
      const pos = pl.pos
      // 이동
      if (this.active()) {
        const k = this.keys
        let f = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0)
        let s = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0)
        let speed = k.shift ? RUN : WALK
        // 터치 조이스틱: 살짝 밀면 천천히, 끝까지 밀면 달린다 (키보드 입력이 있으면 키보드 우선)
        const st = this.stick
        const sm = st ? Math.hypot(st.x, st.y) : 0
        if (!f && !s && sm > 0.18) { f = st.y; s = st.x; speed = sm > 0.92 ? RUN : WALK * Math.min(1, 0.45 + sm) }
        const want = new T.Vector3()
        if (f || s) {
          const yaw = pl.yaw
          want.set(-Math.sin(yaw) * f + Math.cos(yaw) * s, 0, -Math.cos(yaw) * f - Math.sin(yaw) * s).normalize().multiplyScalar(speed)
        }
        // 가속은 부드럽게, 손을 떼면 조금 더 빨리 멈춘다
        this.vel.lerp(want, 1 - Math.exp(-(want.lengthSq() ? 7 : 10) * dt))
        if (this.vel.lengthSq() > 1e-5) {
          if (!W.slide(pos, this.vel.x * dt, this.vel.z * dt, RADIUS)) this.vel.multiplyScalar(0.5)
          if (f || s) pl.look = null
        }
        const sp = this.vel.length()
        pl.walking = sp > 0.2 ? 1 : 0
        pl.bob = sp > 0.2 ? Math.sin(t * (sp > 2 ? 12 : 9)) * (sp > 2 ? 0.04 : 0.028) : K.damp(pl.bob, 0, 8, dt)
        if (sp > 0.25 && Math.floor(t * (sp > 2 ? 3.6 : 2.6)) !== this.stepN) { this.stepN = Math.floor(t * (sp > 2 ? 3.6 : 2.6)); HG.sfx.step() }
      } else this.vel.set(0, 0, 0)
      // 직접 조작 중에는 1인칭 손이 화면 아래에 보이며 걸음에 맞춰 흔들린다
      if (this.active() && this.hands.pose === 'hidden') this.hands.setPose('rest')
      // 터치 패드는 직접 걸을 수 있을 때만 보인다
      if (this.pad) {
        const on = this.active()
        if (this.pad.hidden === on) { this.pad.hidden = !on; if (!on) { this.stick.x = this.stick.y = 0; const kn = this.pad.querySelector('.tp-knob'); if (kn) kn.style.transform = '' } }
        // 자유 교감 독이 아래에 떠 있으면 그 위로 올린다 (레이아웃 계산은 0.25초마다만)
        const now = performance.now()
        if (on && document.documentElement.classList.contains('touch') && now - (this.padT || 0) > 250) {
          this.padT = now
          // #actions는 position: fixed라 offsetParent가 늘 null이다. 크기와 visibility로 판단한다
          const dock = document.querySelector('.actions.dock.show')
          const r = dock ? dock.getBoundingClientRect() : null
          const lift = r && r.height > 0 && getComputedStyle(dock).visibility !== 'hidden' ? Math.max(0, window.innerHeight - r.top + 8) : 0
          this.pad.style.setProperty('--tp-lift', lift + 'px')
        }
      }

      // 내 몸: 카메라(눈) 바로 뒤에 서서 시선 방향을 본다
      const b = this.body
      const showBody = W.active === W.fpCam && this.enabled && !this.bodyHidden
      b.root.visible = showBody
      const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw)
      // 1인칭에서 아래를 보면 가슴·다리·발이 보이도록, 숙일수록 몸을 조금 더 뒤로 둔다
      const back = this.view === '1p' ? 0.2 + Math.max(0, -pl.pitch - 0.5) * 0.22 : 0.05
      b.root.position.set(pos.x - fx * back, 0, pos.z - fz * back)
      b.root.rotation.y = pl.yaw + Math.PI
      const moved = Math.hypot(pos.x - this.last.x, pos.z - this.last.z) / Math.max(dt, 1e-3)
      this.last.copy(pos)
      b.ext = Math.min(4, moved)
      b.setPose(this.bodyPose || ARM_POSE[this.hands.pose] || 'idle')

      // 안내 화살표
      if (this.guide) this.drawGuide(t)
    }

    // 3인칭: 어깨 너머로 카메라를 뒤로 뺀다 (벽에 막히면 당겨진다)
    camera(cam, dt) {
      const W = this.W
      if (this.view !== '3p' || W.active !== W.fpCam || !this.enabled) return
      const pl = W.player
      const back = new T.Vector3(Math.sin(pl.yaw), 0, Math.cos(pl.yaw))
      const right = new T.Vector3(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw))
      // 옆으로 옮길 때 카메라가 튀지 않게 부드럽게 따라간다
      this.sideCur = this.sideCur == null ? this.camSide : K.damp(this.sideCur, this.camSide, 3.5, dt)
      const sd = this.sideCur
      let want = this.camBack
      for (; want > 0.6; want -= 0.1) {
        const x = pl.pos.x + back.x * want + right.x * sd
        const z = pl.pos.z + back.z * want + right.z * sd
        if (W.free(x, z, 0.12)) break
      }
      this.camDist = K.damp(this.camDist, want, 10, dt)
      const d = this.camDist
      const pitch = this.camFixedPitch != null ? this.camFixedPitch : pl.pitch
      cam.position.set(pl.pos.x + back.x * d + right.x * sd, pl.pos.y + this.camUp - Math.sin(pitch) * d * 0.5, pl.pos.z + back.z * d + right.z * sd)
      cam.rotation.x = pitch - 0.12
    }

    drawGuide(t) {
      const W = this.W
      const g = this.guide
      this.marker.position.y = (g.p.y || 0) + 0.6 + Math.sin(t * 4) * 0.08
      this.marker.rotation.y = t * 2
      const el = document.getElementById('guide')
      if (!el) return
      const v = g.p.clone()
      v.y = Math.max(v.y, 0.9)
      v.project(W.active)
      const behind = v.z > 1
      let x = v.x, y = v.y
      if (behind) { x = -x; y = -y }
      const onScreen = !behind && Math.abs(x) < 0.85 && Math.abs(y) < 0.8
      const len = Math.hypot(x, y) || 1
      if (!onScreen) { const s = Math.min(0.85 / Math.max(Math.abs(x), 1e-3), 0.8 / Math.max(Math.abs(y), 1e-3)); x *= s; y *= s }
      const dist = W.player.pos.distanceTo(new T.Vector3(g.p.x, W.EYE, g.p.z))
      el.style.left = ((x + 1) / 2) * 100 + '%'
      el.style.top = ((1 - y) / 2) * 100 + '%'
      el.querySelector('.gd-arrow').style.transform = onScreen ? 'rotate(180deg)' : `rotate(${Math.atan2(x / len, y / len)}rad)`
      el.querySelector('.gd-label').textContent = `${g.label} ${dist.toFixed(1)}m`
      el.classList.toggle('near', dist < 1.9)
    }

    // 블로킹 실습 테스트용: 목표 지점까지 가려면 어떤 키를 눌러야 하는지 (카메라 기준)
    keysToward(p) {
      const pl = this.W.player
      const dx = p.x - pl.pos.x, dz = p.z - pl.pos.z
      const f = dx * -Math.sin(pl.yaw) + dz * -Math.cos(pl.yaw)
      const s = dx * Math.cos(pl.yaw) + dz * -Math.sin(pl.yaw)
      let k = ''
      if (f > 0.12) k += 'w'
      if (f < -0.12) k += 's'
      if (s > 0.12) k += 'd'
      if (s < -0.12) k += 'a'
      return k
    }
  }

  HG.Player = Player
})()
