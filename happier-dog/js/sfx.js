/* WebAudio로 즉석 합성하는 효과음. 파일 의존 없음. 첫 사용자 입력 뒤에 켜진다. */
(function () {
  const HG = (window.HG = window.HG || {})
  let ctx = null
  let muted = false
  try { muted = localStorage.getItem('hg.mute') === '1' } catch (e) {}

  // 브라우저 자동재생 정책: 사용자가 한 번이라도 누르기 전에는 오디오를 만들지 않는다
  let unlocked = false
  const unlock = () => { unlocked = true }
  window.addEventListener('pointerdown', unlock, { once: true, capture: true })
  window.addEventListener('keydown', unlock, { once: true, capture: true })

  function ac() {
    if (!unlocked) return null
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ctx = new AC()
    }
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  }

  function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, slide = 0 } = {}) {
    if (muted) return
    const c = ac()
    if (!c) return
    const t = c.currentTime + at
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  HG.sfx = {
    get muted() { return muted },
    toggle() {
      muted = !muted
      try { localStorage.setItem('hg.mute', muted ? '1' : '0') } catch (e) {}
      return muted
    },
    click: () => tone(660, 0.07, { type: 'triangle', vol: 0.08 }),
    good: () => { tone(660, 0.12, { type: 'triangle' }); tone(880, 0.18, { type: 'triangle', at: 0.1 }) },
    ok: () => tone(520, 0.16, { type: 'triangle', vol: 0.09 }),
    bad: () => { tone(330, 0.18, { type: 'sawtooth', vol: 0.05 }); tone(262, 0.24, { type: 'sawtooth', vol: 0.05, at: 0.14 }) },
    bark: () => { tone(420, 0.09, { type: 'square', vol: 0.06, slide: -180 }); tone(400, 0.1, { type: 'square', vol: 0.06, slide: -180, at: 0.18 }) },
    bell: () => { tone(988, 0.35, { vol: 0.1 }); tone(784, 0.5, { vol: 0.1, at: 0.32 }) },
    whine: () => { tone(880, 0.35, { vol: 0.05, slide: -260 }); tone(820, 0.4, { vol: 0.05, slide: -300, at: 0.4 }) },
    growl: () => tone(110, 0.6, { type: 'sawtooth', vol: 0.04, slide: -20 }),
    door: () => tone(180, 0.12, { type: 'square', vol: 0.05 }),
    fanfare: () => [523, 659, 784, 1047].forEach((n, i) => tone(n, 0.22, { type: 'triangle', at: i * 0.12 })),
    tick: () => tone(1200, 0.03, { type: 'sine', vol: 0.025 }),
  }
})()
