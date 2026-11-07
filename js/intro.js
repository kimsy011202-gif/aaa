/* 오프닝 인트로 · 타이틀 시퀀스 (닌텐도풍)
   gameState: INTRO(시네마틱 프롤로그) → TITLE(타이틀 화면) → PLAYING(인게임)

   구성
   - IntroCamera : Three.js 쪽 카메라 연출. world.camHook에 끼어들어 강아지를 궤도 회전·줌인하고,
                   PLAYING으로 넘어갈 때 기본 플레이 시점으로 부드럽게 보간한다.
   - IntroOverlay: HTML/CSS 쪽 UI(프롤로그 자막, 로고, 깜빡이는 안내, 화이트아웃). 3D 코드는 모르고 DOM만 만진다.
   - HG.intro    : 둘을 묶는 상태 머신. game.js는 show()/dismiss()만 호출한다.

   오디오 자동재생 정책: BGM·시작 효과음은 타이틀을 누르는 순간(사용자 입력 직후)에만 시작한다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const W = HG.world
  const K = HG.kit
  const sfx = HG.sfx
  const T = THREE
  const $ = (id) => document.getElementById(id)

  const GameState = Object.freeze({ INTRO: 'INTRO', TITLE: 'TITLE', PLAYING: 'PLAYING' })

  /* 프롤로그 대본: at(초)에 나타나 hold(초) 동안 머문다 */
  const PROLOGUE = [
    { at: 1.4, hold: 4.2, lines: ['우리의 작은 반려견은', '매일 어떤 세상을 보고 있을까요?'] },
    { at: 7.2, hold: 4.2, lines: ['당신의 행동 하나가', '강아지의 세상을 바꿉니다.'] },
  ]
  const PROLOGUE_SEC = 13.2 // 이 시점에 자동으로 타이틀로 넘어간다
  const BLEND_SEC = 2.0 // 타이틀 → 플레이 시점 카메라 이동 시간
  const READY_MS = 900 // 타이틀 등장 직후 오입력 방지

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

  /* =========================================================
     카메라 컨트롤러 (Three.js)
     ========================================================= */
  class IntroCamera {
    constructor(world, focus) {
      this.W = world
      this.focus = focus // () => Vector3 : 강아지 위치
      this.mode = 'OFF' // OFF | INTRO | TITLE | BLEND
      this.t = 0
      this.az0 = 0
      // 궤도 파라미터는 위치 대신 이 값들을 감쇠시킨다 → 벽 안쪽 원통 위에서만 움직인다
      this.p = { az: 0, r: 3, h: 1.3, ly: 0.4, fov: 44 }
      this.pos = new T.Vector3()
      this.q = new T.Quaternion()
      this.fov = 44
      this.bt = 0
      this.fresh = false
      this.tmpQ = new T.Quaternion()
      this.look = new T.Vector3()
    }

    // 강아지 정면(= 플레이어가 서 있던 방향)을 기준 방위로 잡는다
    start(mode, snap) {
      const f = this.focus()
      const pp = this.W.player.pos
      this.az0 = Math.atan2(pp.x - f.x, pp.z - f.z)
      this.mode = mode
      this.t = 0
      this.fresh = !snap
      if (snap) this.p = this.target(mode, 0, this.p)
      return this
    }

    // 모드·시간에 따른 목표 파라미터
    target(mode, t, out) {
      const aspect = this.W.renderer ? this.W.renderer.domElement.clientWidth / Math.max(1, this.W.renderer.domElement.clientHeight) : 1.6
      const wide = aspect < 1 ? 1.4 : 1 // 세로 화면이면 더 물러난다
      if (mode === 'INTRO') {
        const u = K.clamp(t / PROLOGUE_SEC, 0, 1)
        const e = K.ease.inOut(u)
        out.az = this.az0 - 1.2 * (1 - e) // 옆에서 정면으로 천천히 돈다
        out.r = K.lerp(3.1, 2.35, e) * wide // 서서히 줌인
        out.h = K.lerp(1.35, 0.75, e) // 높은 앵글 → 강아지 눈높이
        out.ly = K.lerp(0.42, 0.9, e) // 시선이 올라가며 강아지가 화면 아래로 내려가 로고 자리를 비운다
        out.fov = K.lerp(42, 52, e)
      } else {
        out.az = this.az0 + Math.sin(t * 0.3) * 0.07 // 숨쉬듯 아주 천천히 흔들린다
        out.r = 2.35 * wide
        out.h = 0.75 + Math.sin(t * 0.4) * 0.03
        out.ly = 0.9
        out.fov = 52
      }
      return out
    }

    // 벽·가구에 막히면 반지름을 줄인다 (3인칭 카메라와 같은 방식)
    clampRadius(f, az, r) {
      for (; r > 0.9; r -= 0.1) {
        if (this.W.free(f.x + Math.sin(az) * r, f.z + Math.cos(az) * r, 0.18)) break
      }
      return r
    }

    // PLAYING 진입: 마지막 연출 포즈에서 기본 시점으로 보간 시작
    blend() {
      if (this.mode === 'OFF') return
      this.mode = 'BLEND'
      this.bt = 0
    }
    stop() { this.mode = 'OFF' }

    // world.camHook에서 호출. 이 시점의 cam은 world가 계산한 "기본 플레이 시점"이다
    update(cam, dt) {
      if (this.mode === 'OFF') return
      if (this.mode === 'BLEND') {
        this.bt += dt / BLEND_SEC
        const e = K.ease.inOut(Math.min(1, this.bt))
        cam.position.lerpVectors(this.pos, cam.position, e)
        this.tmpQ.copy(cam.quaternion)
        cam.quaternion.copy(this.q).slerp(this.tmpQ, e)
        cam.fov = K.lerp(this.fov, cam.fov, e)
        cam.updateProjectionMatrix()
        if (this.bt >= 1) this.mode = 'OFF'
        return
      }
      if (this.fresh) {
        // 플레이 중 처음 화면으로 돌아왔을 때: 지금 카메라 위치에서 이어서 출발
        const f0 = this.focus()
        const dx = cam.position.x - f0.x, dz = cam.position.z - f0.z
        this.p.az = Math.atan2(dx, dz)
        this.p.r = Math.hypot(dx, dz)
        this.p.h = cam.position.y
        this.p.ly = 0.9
        this.p.fov = cam.fov
        this.fresh = false
      }
      this.t += dt
      const g = this.target(this.mode, this.t, {})
      const p = this.p
      p.az = K.damp(p.az, g.az, 1.6, dt)
      p.r = K.damp(p.r, g.r, 2.0, dt)
      p.h = K.damp(p.h, g.h, 2.0, dt)
      p.ly = K.damp(p.ly, g.ly, 2.5, dt)
      p.fov = K.damp(p.fov, g.fov, 2.0, dt)

      const f = this.focus()
      const r = this.clampRadius(f, p.az, p.r)
      cam.position.set(f.x + Math.sin(p.az) * r, p.h, f.z + Math.cos(p.az) * r)
      this.look.set(f.x, p.ly, f.z)
      cam.lookAt(this.look)
      cam.fov = p.fov
      cam.updateProjectionMatrix()
      this.pos.copy(cam.position)
      this.q.copy(cam.quaternion)
      this.fov = cam.fov
    }
  }

  /* =========================================================
     HTML 오버레이 (DOM만 다룬다)
     ========================================================= */
  class IntroOverlay {
    constructor(root) {
      this.root = root
      this.flash = document.createElement('div')
      this.flash.className = 'in-flash'
      this.flash.setAttribute('aria-hidden', 'true')
      $('app').appendChild(this.flash)
    }

    // 프롤로그 시네마틱 자막: 문제(빨강) / 솔루션·변화(초록) 꼬리표 + 큰 자막 한 줄
    cinematic() {
      this.root.className = 'title-screen intro-root in-prologue in-cine'
      this.root.innerHTML = `
        <div class="in-dim" aria-hidden="true"></div>
        <div class="in-bar in-bar-top" aria-hidden="true"></div>
        <div class="in-bar in-bar-bottom" aria-hidden="true"></div>
        <div class="in-cap" aria-live="polite"><span class="in-tag"></span><p class="in-say"></p></div>
        <button type="button" class="in-skip" data-in="skip">건너뛰기 <span>SKIP ▶</span></button>`
      const box = this.root.querySelector('.in-cap')
      const tag = box.querySelector('.in-tag'), say = box.querySelector('.in-say')
      let n = 0
      return (tone, title, text) => {
        const my = ++n
        box.classList.remove('show')
        setTimeout(() => {
          if (my !== n) return
          box.dataset.tone = tone || ''
          tag.textContent = title || ''
          tag.hidden = !title
          say.textContent = text || ''
          box.classList.toggle('show', !!(title || text))
        }, 260)
      }
    }

    prologue(onSkip) {
      this.root.className = 'title-screen intro-root in-prologue'
      this.root.innerHTML = `
        <div class="in-dim" aria-hidden="true"></div>
        <div class="in-bar in-bar-top" aria-hidden="true"></div>
        <div class="in-bar in-bar-bottom" aria-hidden="true"></div>
        <div class="in-lines" aria-live="polite">${PROLOGUE.map((s) => `<p class="in-line">${s.lines.map(esc).join('<br>')}</p>`).join('')}</div>
        <button type="button" class="in-skip" data-in="skip">건너뛰기 <span>SKIP ▶</span></button>`
      return [...this.root.querySelectorAll('.in-line')]
    }

    title(resumable) {
      const chars = (txt) => [...txt].map((c, i) => (c === ' ' ? '<i class="in-sp"></i>' : `<span class="in-ch" style="--i:${i}">${esc(c)}</span>`)).join('')
      this.root.className = 'title-screen intro-root in-title'
      this.root.innerHTML = `
        <div class="in-dim in-dim-title" aria-hidden="true"></div>
        <button type="button" class="in-mute" data-in="mute" aria-label="소리 켜기/끄기">${sfx.muted ? '🔇' : '🔊'}</button>
        <div class="in-hero">
          <h1 class="in-logo" aria-label="우리 강아지 행복하개">
            <span class="in-l1" aria-hidden="true">${chars('우리 강아지')}</span>
            <span class="in-l2" aria-hidden="true">${chars('행복하개')}</span>
          </h1>
          <p class="in-sub">3D 반려견 행동 코칭 시뮬레이터</p>
        </div>
        <div class="in-foot">
          <p class="in-press" data-in="press">화면을 터치하거나 스페이스바를 누르세요</p>
          <div class="in-menu" hidden>
            ${resumable ? `<button type="button" class="btn btn-honey big" data-in="resume">▶ 이어하기 <small>${esc(resumable.name)} · ${esc(resumable.phase)}</small></button>` : ''}
            <button type="button" class="btn ${resumable ? '' : 'btn-honey'} big" data-in="new">🐾 새로 시작하기</button>
            <button type="button" class="btn big" data-in="life">🌱 일생 모드 <small>아기 강아지 → 노견</small></button>
          </div>
        </div>`
    }

    showMenu() {
      this.root.querySelector('.in-press').hidden = true
      this.root.querySelector('.in-menu').hidden = false
      this.root.classList.add('in-menu-open')
    }
    setMute(m) { const b = this.root.querySelector('.in-mute'); if (b) b.textContent = m ? '🔇' : '🔊' }
    flashOn(on) { this.flash.classList.toggle('on', on) }
    leave() { this.root.classList.add('in-leave') }
    clear() { this.root.hidden = true; this.root.className = 'title-screen'; this.root.innerHTML = '' }
  }

  /* =========================================================
     상태 머신
     ========================================================= */
  const intro = {
    GameState,
    state: GameState.PLAYING,
    cam: null,
    ui: null,
    timers: [],
    ready: false,
    launching: false,
    cfg: null,

    // game.js가 3D 배우를 만든 뒤 한 번 호출한다
    init({ dog, prologue }) {
      this.prologue = prologue || null // 문제 행동 → 솔루션 → 변화 시네마틱 (js/prologue.js)
      this.cam = new IntroCamera(W, () => dog.root.position)
      this.ui = new IntroOverlay($('title'))
      // 기존 camHook(3인칭) 뒤에 끼운다: 그 시점의 cam이 "기본 플레이 시점"이 된다
      const prev = W.camHook
      W.camHook = (cam, dt) => { if (prev) prev(cam, dt); this.cam.update(cam, dt) }

      const root = $('title')
      root.addEventListener('click', (e) => this.onClick(e))
      document.addEventListener('keydown', (e) => this.onKey(e))
    },

    /* ---------- 상태 전환 ---------- */
    setState(s) {
      this.state = s
      $('app').dataset.state = s // CSS가 이 값으로 HUD를 숨기고 보인다
    },
    later(ms, fn) { this.timers.push(setTimeout(fn, ms)) },
    clearTimers() { this.timers.forEach(clearTimeout); this.timers = [] },

    // game.js가 호출. cfg = { intro:bool, resumable:{name,phase}|null, onStart:(choice)=>void }
    show(cfg) {
      this.clearTimers()
      this.cfg = cfg
      this.launching = false
      this.menuOpen = false
      this.ui.flashOn(false)
      $('title').hidden = false
      if (cfg.intro) this.enterIntro()
      else this.enterTitle()
    },

    enterIntro() {
      this.setState(GameState.INTRO)
      this.ready = false
      if (this.prologue) {
        const cap = this.ui.cinematic()
        this.cineOn = true
        this.prologue.play(cap).then((done) => { if (done && this.state === GameState.INTRO) this.skipToTitle() })
        return
      }
      this.cam.start('INTRO', true)
      const lines = this.ui.prologue()
      PROLOGUE.forEach((s, i) => {
        this.later(s.at * 1000, () => lines[i].classList.add('show'))
        this.later((s.at + s.hold) * 1000, () => lines[i].classList.remove('show'))
      })
      this.later(PROLOGUE_SEC * 1000, () => this.skipToTitle())
    },

    skipToTitle() { if (this.state === GameState.INTRO) this.enterTitle() },

    enterTitle() {
      let wasIntro = this.state === GameState.INTRO
      let snapped = false
      this.clearTimers()
      if (this.cineOn) {
        // 시네마틱이 끝나거나 건너뛰면 장면을 타이틀용 거실로 되돌리고, 타이틀 카메라는 그 자리에서 바로 시작
        this.cineOn = false
        this.prologue.stop()
        this.cam.start('TITLE', true)
        wasIntro = false
        snapped = true
      }
      this.setState(GameState.TITLE)
      this.ready = false
      // 프롤로그에서 왔으면 궤도 파라미터를 그대로 이어받아 끊김 없이, 아니면 현재 카메라에서 출발
      if (!snapped) this.cam.start('TITLE', false)
      if (wasIntro) this.cam.fresh = false
      this.ui.title(this.cfg.resumable)
      this.later(READY_MS, () => { this.ready = true })
    },

    /* ---------- 입력 ---------- */
    onClick(e) {
      const b = e.target.closest('[data-in]')
      const act = b ? b.dataset.in : null
      if (this.state === GameState.INTRO) {
        if (act === 'skip') this.skipToTitle()
        return
      }
      if (this.state !== GameState.TITLE) return
      if (act === 'mute') {
        b.blur() // 포커스가 남으면 Space가 시작 대신 음소거를 눌러 버린다
        $('muteBtn').click()
        this.ui.setMute(sfx.muted)
        return
      }
      if (act === 'resume' || act === 'new' || act === 'life') { sfx.click(); this.launch(act); return }
      this.press()
    },
    onKey(e) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (this.state === GameState.INTRO && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        this.skipToTitle()
      } else if (this.state === GameState.TITLE && (e.key === ' ' || e.key === 'Enter')) {
        if (e.target && e.target.closest && e.target.closest('[data-in]')) return // 버튼 위의 Enter/Space는 버튼이 처리
        e.preventDefault()
        this.press()
      }
    },

    // 타이틀 입력: 여기서 처음으로 소리가 난다 (사용자 입력 직후라 브라우저가 허용)
    press() {
      if (!this.ready || this.launching || this.menuOpen) return
      sfx.chime()
      sfx.bark(2, 1.1)
      sfx.bgm.start(1)
      // 메뉴: 이어하기 · 새로 시작하기 · 🌱 일생 모드
      this.menuOpen = true
      this.ui.showMenu()
    },

    /* ---------- Phase 3: 화이트아웃 → 인게임 ---------- */
    launch(choice) {
      if (this.launching) return
      this.launching = true
      this.menuOpen = false
      sfx.bgm.start(1)
      this.ui.leave()
      this.ui.flashOn(true)
      this.later(520, () => {
        this.setState(GameState.PLAYING)
        $('title').hidden = true
        this.cam.blend()
        this.ui.flashOn(false) // 흰 화면이 걷히며 카메라가 움직이는 게 보인다
        sfx.bgm.level(0.45) // 플레이 중에는 효과음을 가리지 않게
        // 카메라가 기본 시점으로 이동하는 걸 보여 준 뒤 게임을 시작한다 (바로 시작하면 단계 와이프가 가려 버린다)
        this.later(BLEND_SEC * 1000 - 300, () => this.cfg.onStart(choice))
      })
    },

    // 타이틀 없이 곧바로 시작(테스트·이어서 시작 등): 연출 없이 인게임 상태로 만든다
    dismiss() {
      if (this.state === GameState.PLAYING) { $('title').hidden = true; return }
      this.clearTimers()
      if (this.cineOn) { this.cineOn = false; this.prologue.stop() }
      this.cam.stop()
      this.ui.flashOn(false)
      this.setState(GameState.PLAYING)
      $('title').hidden = true
    },
  }

  HG.intro = intro
  HG.GameState = GameState
})()
