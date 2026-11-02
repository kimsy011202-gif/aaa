/* 3D 공간 효과
   - emote: 강아지 머리 위 3D 좌표를 따라다니며 떠오르는 감정 아이콘 (💢 💦 ❓ 💕 …) + 작은 파티클
   - wave: 바닥에 퍼지는 원형 파동 (제지 순간)
   - ring: 미니게임용 바닥 표적 원 */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE

  const EMO = {
    angry: '💢', anxious: '💦', curious: '❓', love: '💕', alert: '❗', look: '👀', sleep: '💤', music: '🎵', star: '⭐', yawn: '🥱', comfy: '😌',
  }

  class FX {
    constructor(world) {
      this.world = world
      this.items = new Set()
      world.add((dt) => this.update(dt))
    }

    sprite(e, size) {
      const m = new T.SpriteMaterial({ map: K.emojiTex(e), transparent: true, depthWrite: false, depthTest: false })
      const s = new T.Sprite(m)
      s.scale.setScalar(size)
      s.renderOrder = 10
      this.world.scene.add(s)
      return s
    }

    // anchor: Object3D (강아지 머리 위 기준점)
    emote(anchor, kind, { dur = 1.6, size = 0.32, particles = true } = {}) {
      const e = EMO[kind] || kind
      const s = this.sprite(e, 0.01)
      this.items.add({ type: 'emote', s, anchor, t: 0, dur, size })
      if (particles) {
        const small = { love: '💗', angry: '💥', anxious: '💧', curious: '✨' }[kind]
        if (small) for (let i = 0; i < 5; i++) {
          const p = this.sprite(small, 0.09)
          const a = (i / 5) * Math.PI * 2
          this.items.add({ type: 'part', s: p, anchor, t: -i * 0.05, dur: 0.9, v: new T.Vector3(Math.cos(a) * 0.35, 0.6 + (i % 2) * 0.25, Math.sin(a) * 0.35), off: new T.Vector3() })
        }
      }
      return this
    }
    clearEmotes() {
      for (const it of [...this.items]) if (it.type !== 'ring') this.remove(it)
    }

    wave(pos, { color = 0x8fd0ff, max = 2.4, dur = 0.7 } = {}) {
      const m = new T.Mesh(new T.RingGeometry(0.8, 1, 48), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }))
      m.rotation.x = -Math.PI / 2
      m.position.set(pos.x, 0.03, pos.z)
      m.scale.setScalar(0.1)
      this.world.scene.add(m)
      this.items.add({ type: 'wave', s: m, t: 0, dur, max })
      return this
    }

    // 계속 떠 있는 바닥 표적 원 (미니게임). 돌려받은 객체의 set(color, r)로 갱신
    ring(pos, r = 0.6, color = 0x3e85c8) {
      const m = new T.Mesh(new T.RingGeometry(0.88, 1, 48), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide }))
      m.rotation.x = -Math.PI / 2
      m.position.set(pos.x, 0.02, pos.z)
      m.scale.setScalar(r)
      this.world.scene.add(m)
      const it = { type: 'ring', s: m, t: 0 }
      this.items.add(it)
      return {
        mesh: m,
        set: (c, rr) => { if (c != null) m.material.color.set(c); if (rr != null) m.scale.setScalar(rr) },
        move: (p) => m.position.set(p.x, 0.02, p.z),
        remove: () => this.remove(it),
      }
    }

    remove(it) {
      this.world.scene.remove(it.s)
      if (it.s.material) it.s.material.dispose()
      if (it.type === 'wave' || it.type === 'ring') it.s.geometry.dispose()
      this.items.delete(it)
    }
    clear() { for (const it of [...this.items]) this.remove(it) }

    update(dt) {
      const v = new T.Vector3()
      for (const it of [...this.items]) {
        it.t += dt
        if (it.type === 'ring') { it.s.material.opacity = 0.55 + Math.sin(it.t * 6) * 0.2; continue }
        if (it.t < 0) continue
        const u = it.t / it.dur
        if (u >= 1) { this.remove(it); continue }
        if (it.type === 'emote') {
          it.anchor.getWorldPosition(v)
          const pop = u < 0.15 ? K.ease.back(u / 0.15) : 1
          it.s.scale.setScalar(it.size * pop)
          it.s.position.set(v.x, v.y + u * 0.25 + Math.sin(it.t * 6) * 0.015, v.z)
          it.s.material.opacity = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1
        } else if (it.type === 'part') {
          it.anchor.getWorldPosition(v)
          it.off.addScaledVector(it.v, dt)
          it.v.y -= dt * 0.9
          it.s.position.copy(v).add(it.off)
          it.s.material.opacity = 1 - u
        } else if (it.type === 'wave') {
          it.s.scale.setScalar(0.2 + K.ease.out(u) * it.max)
          it.s.material.opacity = 0.85 * (1 - u)
        }
      }
    }
  }

  FX.EMO = EMO
  HG.FX = FX
})()
