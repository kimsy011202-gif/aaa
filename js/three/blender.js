/* AnimationBlender: AnimationMixer.crossFadeTo()와 같은 규칙을 절차적 리그(관절 직접 회전)에 적용한다.
   이 프로젝트의 캐릭터는 클립 없이 관절을 코드로 돌리므로 AnimationMixer를 쓸 수 없다. 대신
   - 상태(idle · walk · run · interact)마다 가중치(0~1)를 두고
   - 상태가 바뀌면 이전 가중치에서 새 상태로 fade초 동안 smoothstep으로 크로스페이드하며
   - 걸음 진폭·팔 흔들림 같은 보행 항목을 이 가중치로 섞는다 (순간 전환 없음 → 발이 툭 바뀌지 않는다)
   속도는 히스테리시스로 판정해서 경계 속도에서 상태가 깜빡이지 않는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const smooth = (t) => t * t * (3 - 2 * t)

  class AnimationBlender {
    constructor({ fade = 0.25, states = ['idle', 'walk', 'run', 'interact'], state = 'idle' } = {}) {
      this.fade = fade
      this.states = states
      this.cur = state
      this.t = fade // 전환이 끝난 상태에서 시작
      this.from = {}
      this.w = {}
      states.forEach((s) => { this.from[s] = s === state ? 1 : 0; this.w[s] = this.from[s] })
    }

    // AnimationAction.crossFadeTo: 지금 가중치를 기억해 두고 새 상태로 fade초 동안 넘어간다
    crossFadeTo(next, fade = this.fade) {
      if (next === this.cur) return this
      this.states.forEach((s) => (this.from[s] = this.w[s]))
      this.cur = next
      this.t = 0
      this.fade = fade
      return this
    }

    // 속도·동작 여부로 상태를 고른다 (진입/이탈 문턱을 다르게 둔 히스테리시스)
    drive(speed, { walkAt = 0.08, runAt = 2.2, busy = false } = {}) {
      const c = this.cur
      let next
      if (c === 'run') next = speed < runAt - 0.3 ? (speed < walkAt * 0.6 ? 'idle' : 'walk') : 'run'
      else if (c === 'walk') next = speed >= runAt ? 'run' : speed < walkAt * 0.6 ? 'idle' : 'walk'
      else next = speed >= runAt ? 'run' : speed >= walkAt * 1.4 ? 'walk' : busy ? 'interact' : 'idle'
      return this.crossFadeTo(next)
    }

    update(dt) {
      this.t = Math.min(this.fade, this.t + dt)
      const e = smooth(clamp(this.t / this.fade, 0, 1))
      for (const s of this.states) this.w[s] = this.from[s] + ((s === this.cur ? 1 : 0) - this.from[s]) * e
      return this
    }

    weight(name) { return this.w[name] || 0 }
    // 보행(걷기+달리기) 가중치 / 달리기 가중치 — 걸음 진폭과 달리기 자세를 섞는 데 쓴다
    get move() { return this.w.walk + this.w.run }
    get state() { return this.cur }
    // 포즈 전환(감쇠) 속도: fade초 안에 95% 도달하는 지수 감쇠 계수
    get rate() { return 3 / this.fade }
  }

  // 훅 형태의 팩토리: const blend = HG.useAnimationBlender({ fade: 0.25 }); 매 프레임 blend.drive(speed); blend.update(dt)
  HG.AnimationBlender = AnimationBlender
  HG.useAnimationBlender = (opts) => new AnimationBlender(opts)
})()
