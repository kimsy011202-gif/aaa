/* 1인칭 보호자의 3D 손. 카메라의 자식이라 시선을 따라다닌다.
   손 모델은 손등이 위(+y), 손가락이 앞(-z)을 향한다. 손가락마다 피벗이 있어 주먹을 쥘 수 있다(curl 0~1).
   자세: hidden · rest · reach(특정 점으로 뻗기) · palm(손바닥 거절 시그널) · leash · treat · pet · clicker · ball · block */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const { mesh, group, toon, sphere, capsule, box, cyl, torus } = K

  const SKIN = 0xf8d4b0
  const SLEEVE = 0xf3e8d5

  // 카메라 기준 자세 [x, y, z, rx, ry, rz, curl]
  const POSES = {
    hidden: { R: [0.32, -0.75, -0.45, 0, 0, 0, 0.3], L: [-0.32, -0.75, -0.45, 0, 0, 0, 0.3] },
    rest: { R: [0.22, -0.23, -0.44, -0.25, 0.1, 0.25, 0.35], L: [-0.22, -0.23, -0.44, -0.25, -0.1, -0.25, 0.35] },
    palm: { R: [0.06, -0.12, -0.42, 1.45, 0, 0.05, 0], L: [-0.32, -0.75, -0.45, 0, 0, 0, 0.3] },
    block: { R: [0.16, -0.2, -0.44, 0.75, 0, 0.15, 0], L: [-0.16, -0.2, -0.44, 0.75, 0, -0.15, 0] },
    leash: { R: [0.17, -0.17, -0.42, 0.25, 0, 0.1, 1], L: [-0.32, -0.75, -0.45, 0, 0, 0, 0.3] },
    treat: { R: [0.08, -0.15, -0.42, -0.2, 0, Math.PI, 0.15], L: [-0.32, -0.75, -0.45, 0, 0, 0, 0.3] },
    clicker: { R: [0.16, -0.16, -0.42, 0.1, -0.2, 0.3, 0.8], L: [-0.32, -0.75, -0.45, 0, 0, 0, 0.3] },
    ball: { R: [0.16, -0.15, -0.42, -0.1, 0, 0.3, 0.75], L: [-0.32, -0.75, -0.45, 0, 0, 0, 0.3] },
    clipboard: { R: [0.3, -0.33, -0.48, -0.4, 0.4, 0.6, 0.5], L: [-0.3, -0.33, -0.48, -0.4, -0.4, -0.6, 0.5] },
    reach: { R: [0.15, -0.18, -0.48, 0.1, 0, 0.2, 0.2], L: [-0.32, -0.75, -0.45, 0, 0, 0, 0.3] },
  }

  class Hands {
    constructor(world) {
      this.world = world
      this.cam = world.fpCam
      this.pose = 'hidden'
      this.reachTarget = null
      this.pressT = 0
      this.stroke = 0
      this.R = this.makeHand(1)
      this.L = this.makeHand(-1)
      this.cur = { R: [...POSES.hidden.R], L: [...POSES.hidden.L] }
      // 소품 (오른손)
      this.props = {
        clicker: this.makeClicker(),
        treat: this.makeTreat(),
        ball: this.makeBall(),
        leash: this.makeHandle(),
      }
      Object.values(this.props).forEach((p) => { p.visible = false; this.R.grip.add(p) })
      world.add((dt, t) => this.update(dt, t))
    }

    makeHand(sx) {
      const skin = toon(SKIN), sleeve = toon(SLEEVE)
      const root = group({ parent: this.cam })
      const wrist = group({ parent: root })
      // 소매 (손목 뒤로 길게)
      mesh(capsule(0.05, 0.2, 4, 12), sleeve, { rot: [Math.PI / 2, 0, 0], pos: [0, -0.005, 0.19], cast: false, receive: false, parent: wrist })
      mesh(cyl(0.056, 0.056, 0.04, 14), toon(0xdccbb0), { rot: [Math.PI / 2, 0, 0], pos: [0, -0.005, 0.08], cast: false, receive: false, parent: wrist })
      // 손바닥 (손등 위)
      mesh(box(0.085, 0.032, 0.095), skin, { pos: [0, 0, 0], cast: false, receive: false, parent: wrist })
      mesh(sphere(0.045, 12, 8), skin, { pos: [0, 0, 0.03], scale: [1, 0.4, 1], cast: false, receive: false, parent: wrist })
      // 손가락 4개 (마디 2개)
      const fingers = []
      for (let i = 0; i < 4; i++) {
        const x = (-0.03 + i * 0.02) * sx
        const len = [0.04, 0.046, 0.044, 0.034][sx > 0 ? i : 3 - i]
        const base = group({ pos: [x, 0, -0.047], parent: wrist })
        mesh(capsule(0.0095, len * 0.5, 3, 8), skin, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, -len * 0.35], cast: false, receive: false, parent: base })
        const mid = group({ pos: [0, 0, -len * 0.7], parent: base })
        mesh(capsule(0.009, len * 0.45, 3, 8), skin, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, -len * 0.3], cast: false, receive: false, parent: mid })
        fingers.push({ base, mid })
      }
      const thumb = group({ pos: [-0.045 * sx, -0.005, -0.005], rot: [0, 0.6 * sx, 0], parent: wrist })
      mesh(capsule(0.011, 0.035, 3, 8), skin, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, -0.025], cast: false, receive: false, parent: thumb })
      const grip = group({ pos: [0, -0.03, -0.04], parent: wrist })
      return { root, wrist, fingers, thumb, grip, sx }
    }
    makeClicker() {
      const g = group()
      mesh(box(0.045, 0.02, 0.065), toon(0xef8a7c), { cast: false, receive: false, parent: g })
      mesh(box(0.03, 0.006, 0.035), toon(0xd9d9d9), { pos: [0, 0.012, -0.008], cast: false, receive: false, parent: g })
      this.clickBtn = mesh(cyl(0.008, 0.008, 0.008, 10), toon(0x444444), { pos: [0, 0.016, 0.018], cast: false, receive: false, parent: g })
      return g
    }
    makeTreat() {
      const g = group({ pos: [0, -0.012, 0] })
      mesh(capsule(0.012, 0.05, 3, 8), toon(0xe9b86e), { rot: [0, 0, Math.PI / 2], cast: false, receive: false, parent: g })
      ;[-1, 1].forEach((s) => [-1, 1].forEach((u) => mesh(sphere(0.012, 6, 6), toon(0xe9b86e), { pos: [s * 0.034, 0, u * 0.009], cast: false, receive: false, parent: g })))
      return g
    }
    makeBall() {
      const g = group({ pos: [0, -0.01, -0.03] })
      mesh(sphere(0.045, 16, 12), toon(0xffd34d), { cast: false, receive: false, parent: g })
      mesh(torus(0.045, 0.006, 6, 20), toon(0x7cc46b), { rot: [0.4, 0, 0], cast: false, receive: false, parent: g })
      return g
    }
    makeHandle() {
      const g = group()
      mesh(torus(0.03, 0.01, 6, 16), toon(0x4cc06a), { rot: [0, Math.PI / 2, 0], pos: [0, 0, 0.01], cast: false, receive: false, parent: g })
      this.leashAnchor = group({ pos: [0, -0.02, -0.03], parent: g })
      return g
    }

    setPose(p) {
      this.pose = p
      if (p !== 'reach' && p !== 'pet') this.reachTarget = null
      const show = { clicker: 'clicker', treat: 'treat', ball: 'ball', leash: 'leash' }[p]
      Object.entries(this.props).forEach(([k, o]) => (o.visible = k === show))
      return this
    }
    // 세계 좌표의 한 점으로 오른손을 뻗는다 (문손잡이, 강아지 머리)
    reach(worldPoint, pose = 'reach') {
      this.setPose(pose)
      this.reachTarget = worldPoint.clone()
      return this
    }
    setVisible(v) { this.R.root.visible = this.L.root.visible = v; return this }
    press() { this.pressT = 0.18; HG.sfx.clicker(); return this }
    pet(on) { this.stroke = on ? 1 : 0; return this }
    // 리드줄 고리의 세계 좌표 (리드줄이 손에서 시작)
    anchorWorld(v = new T.Vector3()) {
      return (this.props.leash.visible ? this.leashAnchor : this.R.grip).getWorldPosition(v)
    }
    // 오른손이 쥔 소품의 세계 좌표 (던지기 시작점)
    gripWorld(v = new T.Vector3()) { return this.R.grip.getWorldPosition(v) }

    update(dt, t) {
      const P = POSES[this.pose] || POSES.rest
      const tR = [...P.R]
      if (this.reachTarget) {
        const local = this.cam.worldToLocal(this.reachTarget.clone())
        const len = local.length()
        if (len > 0.62) local.multiplyScalar(0.62 / len) // 팔 길이 한계
        tR[0] = local.x + 0.02
        tR[1] = local.y - 0.03
        tR[2] = local.z + 0.08
        if (this.pose === 'pet') {
          tR[3] = 0.55
          tR[6] = 0.1
          tR[2] += Math.sin(t * 7) * 0.035 * this.stroke
          tR[1] += Math.abs(Math.sin(t * 7)) * 0.012 * this.stroke
        }
      }
      // 걷는 동안 손도 살짝 흔들린다
      const sway = this.world.player.walking ? Math.sin(t * 9) * 0.012 : Math.sin(t * 1.4) * 0.003
      tR[1] += sway
      const tL = [...P.L]
      tL[1] -= sway
      if (this.pressT > 0) { this.pressT -= dt; tR[1] -= 0.01; this.clickBtn.position.y = 0.012 } else this.clickBtn.position.y = 0.016

      const k = 10
      for (let i = 0; i < 7; i++) {
        this.cur.R[i] = K.damp(this.cur.R[i], tR[i], k, dt)
        this.cur.L[i] = K.damp(this.cur.L[i], tL[i], k, dt)
      }
      this.apply(this.R, this.cur.R)
      this.apply(this.L, this.cur.L)
    }
    apply(h, v) {
      h.root.position.set(v[0], v[1], v[2])
      h.wrist.rotation.set(v[3], v[4], v[5])
      const c = v[6]
      h.fingers.forEach((f) => { f.base.rotation.x = -c * 1.3; f.mid.rotation.x = -c * 1.5 })
      h.thumb.rotation.x = -c * 0.8
    }
  }

  HG.Hands = Hands
})()
