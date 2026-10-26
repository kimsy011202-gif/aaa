// Web Audio로 만드는 간단한 효과음. 파일 없이 오실레이터만 사용한다.
export function createSfx() {
  let ctx: AudioContext | null = null
  let muted = false

  const tone = (f: number, d: number, type: OscillatorType = 'sine', v = 0.12, delay = 0, f2?: number) => {
    if (muted || !ctx) return
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d)
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(ctx.destination)
    o.start(t)
    o.stop(t + d + 0.02)
  }

  return {
    get muted() { return muted },
    init() {
      if (ctx) return
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        ctx = new AC()
      } catch {}
    },
    toggleMute() { muted = !muted; return muted },
    close() { ctx?.close().catch(() => {}); ctx = null },
    knock() {
      if (muted || !ctx) return
      const len = ctx.sampleRate * 0.09
      for (let i = 0; i < 3; i++) {
        const buf = ctx.createBuffer(1, len, ctx.sampleRate)
        const d = buf.getChannelData(0)
        for (let j = 0; j < len; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / len, 4)
        const src = ctx.createBufferSource()
        const lp = ctx.createBiquadFilter()
        const g = ctx.createGain()
        src.buffer = buf
        lp.type = 'lowpass'
        lp.frequency.value = 700
        g.gain.value = 1.4
        src.connect(lp).connect(g).connect(ctx.destination)
        src.start(ctx.currentTime + i * 0.2)
        tone(110, 0.12, 'sine', 0.3, i * 0.2)
      }
    },
    creak() { tone(220, 0.9, 'sawtooth', 0.03, 0, 90) },
    ding() { tone(880, 0.15, 'sine', 0.15); tone(1320, 0.35, 'sine', 0.15, 0.12) },
    buzz() { tone(200, 0.22, 'square', 0.05); tone(150, 0.3, 'square', 0.05, 0.18) },
    beep() { [1200, 1600, 2000].forEach((f, i) => tone(f, 0.08, 'square', 0.03, i * 0.1)) },
    click() { tone(600, 0.05, 'triangle', 0.08) },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, i * 0.15)) },
  }
}

export type Sfx = ReturnType<typeof createSfx>
