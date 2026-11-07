/* Web Audio API로 즉석 합성하는 효과음. 오디오 파일이 하나도 없다.
   브라우저 자동재생 정책 때문에 첫 클릭·키 입력 뒤에야 AudioContext를 만든다. */
(function () {
  const HG = (window.HG = window.HG || {})
  let ctx = null
  let master = null
  let noiseBuf = null
  let muted = false
  try { muted = localStorage.getItem('hg.mute') === '1' } catch (e) {}

  let unlocked = false
  const unlock = () => { unlocked = true }
  window.addEventListener('pointerdown', unlock, { once: true, capture: true })
  window.addEventListener('keydown', unlock, { once: true, capture: true })

  function ac() {
    if (!unlocked || muted) return null
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.8
      master.connect(ctx.destination)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  }

  // 기본 음: 오실레이터 + 엔벨로프
  function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, slide = 0, attack = 0.012, out = null } = {}) {
    const c = ac()
    if (!c) return
    const t = c.currentTime + at
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(out || master)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  // 잡음 + 필터: 짖음의 거친 숨, 클리커의 딸깍, 휘익 소리
  function noise(dur, { vol = 0.2, at = 0, type = 'bandpass', freq = 1000, q = 1, sweep = 0 } = {}) {
    const c = ac()
    if (!c) return
    const t = c.currentTime + at
    const src = c.createBufferSource()
    src.buffer = noiseBuf
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.setValueAtTime(freq, t)
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + sweep), t + dur)
    f.Q.value = q
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(master)
    src.start(t, Math.random() * 0.5)
    src.stop(t + dur + 0.05)
  }

  // 멍! 한 번: 짧게 떨어지는 성대음 + 거친 숨
  function woof(at = 0, pitch = 1) {
    tone(520 * pitch, 0.13, { type: 'sawtooth', vol: 0.09, at, slide: -300 * pitch, attack: 0.005 })
    tone(260 * pitch, 0.14, { type: 'square', vol: 0.05, at, slide: -120 * pitch, attack: 0.005 })
    noise(0.11, { vol: 0.12, at, freq: 900 * pitch, q: 2, sweep: -500 })
  }

  /* ---------- BGM: 오르골 느낌의 4마디 루프 (C – Am – F – G) ----------
     lookahead 스케줄러가 0.35초 앞까지만 음을 예약한다. 음소거면 게인을 0으로 두고 예약만 멈춘다. */
  const BPM_STEP = 60 / 96 / 2
  const CHORDS = [[261.63, 329.63, 392], [220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66]]
  const ARP = [0, 1, 2, 1, 2, 1, 2, 1]
  const LEAD = [
    [659, 0, 784, 0, 659, 0, 587, 0],
    [523, 0, 587, 0, 659, 0, 0, 0],
    [880, 0, 784, 0, 659, 0, 587, 0],
    [587, 0, 659, 0, 784, 0, 0, 0],
  ]
  let bgmOn = false
  let bgmGain = null
  let bgmLevel = 1
  let bgmTimer = null
  let bgmNext = 0
  let bgmStep = 0

  function bgmApply() {
    if (!ctx || !bgmGain) return
    bgmGain.gain.setTargetAtTime(muted || !bgmOn ? 0 : bgmLevel, ctx.currentTime, 0.4)
  }
  function bgmTick() {
    const c = ac()
    if (!c || !bgmOn || !bgmGain) return
    if (bgmNext < c.currentTime) bgmNext = c.currentTime + 0.05 // 음소거·탭 전환 뒤 밀린 음이 한꺼번에 터지지 않게
    while (bgmNext < c.currentTime + 0.35) {
      const at = Math.max(0, bgmNext - c.currentTime)
      const bar = Math.floor(bgmStep / 8) % 4
      const i = bgmStep % 8
      const chord = CHORDS[bar]
      if (i === 0) tone(chord[0] / 2, 2.2, { vol: 0.07, at, attack: 0.04, out: bgmGain })
      tone(chord[ARP[i]] * 2, 0.5, { type: 'triangle', vol: 0.035, at, out: bgmGain })
      if (LEAD[bar][i]) {
        tone(LEAD[bar][i], 0.7, { type: 'sine', vol: 0.05, at, out: bgmGain })
        tone(LEAD[bar][i] * 2, 0.3, { type: 'sine', vol: 0.012, at, out: bgmGain })
      }
      bgmNext += BPM_STEP
      bgmStep++
    }
  }
  const bgm = {
    // 자동재생 정책: 사용자 입력(클릭·키) 이후에만 소리가 난다. 입력 직후에 호출할 것
    start(level = 1) {
      bgmLevel = level
      bgmOn = true
      const c = ac()
      if (c && !bgmGain) {
        bgmGain = c.createGain()
        bgmGain.gain.value = 0
        bgmGain.connect(master)
      }
      if (c && !bgmTimer) {
        bgmNext = c.currentTime + 0.05
        bgmStep = 0
        bgmTimer = setInterval(bgmTick, 120)
      }
      bgmApply()
    },
    stop() {
      bgmOn = false
      bgmApply()
      clearInterval(bgmTimer)
      bgmTimer = null
    },
    // 타이틀에서는 크게, 플레이 중에는 효과음을 가리지 않게 작게
    level(v) { bgmLevel = v; bgmApply() },
    get playing() { return bgmOn },
  }

  HG.sfx = {
    // 강아지 시점: 소리를 크게 (강아지는 사람보다 소리를 훨씬 예민하게 듣는다)
    boost(on) { if (master) master.gain.value = on ? 1.35 : 0.8 },
    get muted() { return muted },
    bgm,
    toggle() {
      muted = !muted
      try { localStorage.setItem('hg.mute', muted ? '1' : '0') } catch (e) {}
      if (!muted && bgmOn) bgm.start(bgmLevel)
      bgmApply()
      return muted
    },
    click: () => tone(660, 0.07, { type: 'triangle', vol: 0.07 }),
    tick: () => tone(1250, 0.03, { vol: 0.025 }),
    ok: () => tone(560, 0.16, { type: 'triangle', vol: 0.09 }),
    good: () => { tone(660, 0.12, { type: 'triangle' }); tone(880, 0.18, { type: 'triangle', at: 0.1 }) },
    bad: () => { tone(330, 0.18, { type: 'sawtooth', vol: 0.04 }); tone(262, 0.24, { type: 'sawtooth', vol: 0.04, at: 0.14 }) },
    // 딩동~: 배음을 겹친 두 음
    bell: () => {
      ;[[988, 0], [784, 0.42]].forEach(([f, at]) => {
        tone(f, 0.9, { vol: 0.12, at })
        tone(f * 2, 0.5, { vol: 0.03, at })
        tone(f * 3.01, 0.3, { vol: 0.015, at })
      })
    },
    bark: (n = 2, pitch = 1) => { for (let i = 0; i < n; i++) woof(i * 0.22, pitch * (1 - i * 0.04)) },
    growl: () => {
      tone(95, 0.9, { type: 'sawtooth', vol: 0.05, slide: -15, attack: 0.08 })
      noise(0.9, { vol: 0.05, type: 'lowpass', freq: 400, q: 4 })
    },
    whine: () => { tone(900, 0.4, { vol: 0.05, slide: -260 }); tone(840, 0.45, { vol: 0.05, slide: -300, at: 0.45 }) },
    howl: () => { tone(420, 1.6, { type: 'triangle', vol: 0.07, slide: 260, attack: 0.25 }); tone(840, 1.4, { vol: 0.02, slide: 500, attack: 0.3 }) },
    // 훈련용 클리커: 금속판이 튕기는 두 번의 딸깍
    clicker: () => {
      noise(0.025, { vol: 0.35, type: 'highpass', freq: 3500, q: 0.7 })
      tone(3200, 0.03, { type: 'square', vol: 0.05 })
      noise(0.02, { vol: 0.25, type: 'highpass', freq: 4200, q: 0.7, at: 0.05 })
    },
    // 제지: 휘익 + 쿵
    block: () => {
      noise(0.28, { vol: 0.18, freq: 500, q: 1.2, sweep: 2200 })
      tone(90, 0.3, { vol: 0.16, slide: -40, at: 0.12, attack: 0.005 })
    },
    whoosh: () => noise(0.35, { vol: 0.12, freq: 300, q: 0.8, sweep: 1800 }),
    // 교정 성공 차임벨
    chime: () => [1047, 1319, 1568, 2093].forEach((f, i) => { tone(f, 0.6, { vol: 0.07, at: i * 0.09 }); tone(f * 2, 0.3, { vol: 0.015, at: i * 0.09 }) }),
    fanfare: () => [523, 659, 784, 1047].forEach((n, i) => tone(n, 0.24, { type: 'triangle', at: i * 0.12 })),
    door: () => { noise(0.5, { vol: 0.05, freq: 300, q: 6, sweep: 200 }); tone(140, 0.12, { type: 'square', vol: 0.04 }) },
    latch: () => { noise(0.04, { vol: 0.2, type: 'highpass', freq: 2500 }); tone(600, 0.05, { type: 'square', vol: 0.03 }) },
    step: () => noise(0.07, { vol: 0.05, type: 'lowpass', freq: 260, q: 1 }),
    crunch: () => { for (let i = 0; i < 3; i++) noise(0.05, { vol: 0.08, freq: 2400, q: 2, at: i * 0.08 }) },
    bounce: () => tone(220, 0.12, { vol: 0.08, slide: -80 }),
    pop: () => tone(880, 0.08, { vol: 0.06, slide: 400 }),
    // 화재 경보(대피 연습): 높은 삐-삐-
    alarm: () => [0, 0.3].forEach((at) => { tone(1450, 0.2, { type: 'square', vol: 0.035, at }); tone(1150, 0.08, { type: 'square', vol: 0.02, at: at + 0.2 }) }),
    // 청진기로 듣는 심장 소리: 쿵-쿵
    heart: () => [0, 0.2, 0.75, 0.95].forEach((at, i) => tone(i % 2 ? 58 : 72, 0.12, { vol: 0.16, at, attack: 0.005 })),
    // 열차 안내 방송 차임
    announce: () => [659, 784, 988].forEach((f, i) => tone(f, 0.4, { vol: 0.06, at: i * 0.22 })),
  }
})()
