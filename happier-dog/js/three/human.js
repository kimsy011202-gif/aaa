/* 관절이 살아 있는 3D 사람 (훈련사 · 보호자 · 손님).
   계층: root → hips → [골반, 다리 L/R(엉덩이→무릎→발), spine → [상체, 조끼, head, 팔 L/R(어깨→팔꿈치→손)]]
   캐릭터는 +z를 바라본다. 팔·다리 rotation.x 가 -면 앞으로, +면 뒤로. 팔 벌림(abd)은 바깥쪽이 +.
   자세는 목표값만 바꾸고, 매 프레임 damp로 따라가 끊김 없이 이어진다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const { mesh, group, toon, sphere, capsule, box, cyl, torus } = K

  const SKIN = 0xf6cfa8
  const LOOKS = {
    // 훈련사: 남색 티셔츠 + 카키 훈련 조끼(주머니·패치) + 카고 팬츠 + 간식 파우치
    trainer: { shirt: 0x2f3b52, vest: 0x6f7a4a, vestDark: 0x58613a, pants: 0x8a8166, pantsDark: 0x6d6650, shoes: 0x2b2b2e, hair: 0x1f1a19, hairStyle: 'short', vestOn: true, pouch: true, brows: 0x1f1a19 },
    guardian: { shirt: 0xf3e8d5, vest: null, pants: 0x6f93c4, pantsDark: 0x5b7aa8, shoes: 0xfbfaf7, hair: 0x6b3f25, hairStyle: 'bun', hood: true, brows: 0x6b3f25 },
    guest: { shirt: 0x6fa3d8, vest: null, pants: 0x4a4f5a, pantsDark: 0x3a3f48, shoes: 0x3b3b3b, hair: 0x2d2a33, hairStyle: 'cap', brows: 0x2d2a33 },
  }

  // 자세: hipsY, spine(숙임), head, legs [L, R] = [허벅지, 무릎, 벌림], arms [L, R] = [어깨 앞뒤, 벌림, 팔꿈치, 손목]
  const POSES = {
    idle: { hipsY: 0, spine: 0.02, head: 0, legs: [[0, 0, 0.02], [0, 0, 0.02]], arms: [[0.05, 0.1, -0.2, 0], [0.05, 0.1, -0.2, 0]] },
    block: { hipsY: -0.08, spine: 0.16, head: -0.1, legs: [[-0.35, 0.55, 0.16], [0.15, 0.3, 0.14]], arms: [[-0.5, 0.45, -0.3, 0], [-1.3, 0.12, -0.15, -1.2]] },
    palm: { hipsY: -0.02, spine: 0.08, head: 0, legs: [[-0.1, 0.15, 0.1], [0.05, 0.1, 0.08]], arms: [[0.05, 0.12, -0.2, 0], [-1.35, 0.1, -0.1, -1.3]] },
    kneel: { hipsY: -0.52, spine: 0.3, head: -0.25, legs: [[-1.55, 2.2, 0.1], [-0.15, 2.0, 0.12]], arms: [[-0.2, 0.15, -1.0, 0], [-0.9, 0.05, -0.4, 0]] },
    sit: { hipsY: -0.46, spine: -0.12, head: 0.08, legs: [[-1.5, 1.45, 0.06], [-1.5, 1.45, 0.06]], arms: [[-0.3, 0.12, -0.9, 0], [-0.3, 0.12, -0.9, 0]] },
    phone: { hipsY: -0.46, spine: 0.05, head: 0.45, legs: [[-1.5, 1.45, 0.06], [-1.5, 1.45, 0.06]], arms: [[-0.55, 0.05, -1.6, 0], [-0.55, 0.05, -1.6, 0]] },
    scold: { hipsY: 0, spine: 0.12, head: 0.2, legs: [[-0.15, 0.1, 0.06], [0.1, 0.05, 0.06]], arms: [[0.05, 0.25, -0.5, 0], [-2.2, 0.2, -0.3, 0]] },
    hug: { hipsY: -0.5, spine: 0.45, head: 0.2, legs: [[-1.5, 2.2, 0.15], [-1.5, 2.2, 0.15]], arms: [[-1.2, 0.2, -0.9, 0], [-1.2, 0.2, -0.9, 0]] },
    reach: { hipsY: -0.2, spine: 0.6, head: 0.3, legs: [[-0.5, 0.6, 0.08], [0.1, 0.25, 0.08]], arms: [[0.1, 0.15, -0.2, 0], [-1.1, 0.1, -0.1, 0]] },
    leash: { hipsY: 0, spine: 0.04, head: 0.1, legs: [[0, 0, 0.02], [0, 0, 0.02]], arms: [[0.05, 0.1, -0.2, 0], [-0.55, 0.08, -0.7, 0]] },
    pulled: { hipsY: -0.03, spine: 0.3, head: -0.1, legs: [[-0.3, 0.2, 0.05], [0.25, 0.1, 0.05]], arms: [[0.1, 0.3, -0.3, 0], [-1.3, 0.05, -0.05, 0]] },
  }

  class Human {
    constructor(world, look = 'trainer') {
      this.world = world
      this.L = LOOKS[look]
      this.look = look
      this.root = group({ name: look })
      world.scene.add(this.root)
      this.pose = 'idle'
      this.mood = 'normal'
      this.speed = 0
      this.phase = 0
      this.talking = false
      this.move = null
      this.cur = null
      this.build()
      world.add((dt, t) => this.update(dt, t))
    }

    build() {
      const L = this.L
      const shirt = toon(L.shirt), pants = toon(L.pants), pantsDark = toon(L.pantsDark), skin = toon(SKIN), shoe = toon(L.shoes)
      const hips = group({ name: 'hips', pos: [0, 0.92, 0], parent: this.root })
      this.hips = hips
      mesh(capsule(0.16, 0.12, 4, 12), pants, { rot: [0, 0, Math.PI / 2], pos: [0, 0, 0], scale: [1, 1, 0.75], parent: hips })
      // 다리
      this.legs = [1, -1].map((sx) => {
        const hip = group({ pos: [sx * 0.1, -0.04, 0], parent: hips })
        mesh(capsule(0.075, 0.3, 4, 10), pants, { pos: [0, -0.21, 0], parent: hip })
        if (this.look === 'trainer') mesh(box(0.05, 0.14, 0.12), pantsDark, { pos: [sx * 0.075, -0.24, 0], parent: hip }) // 카고 주머니
        const knee = group({ pos: [0, -0.43, 0], parent: hip })
        mesh(capsule(0.065, 0.3, 4, 10), pants, { pos: [0, -0.2, 0], parent: knee })
        mesh(box(0.13, 0.08, 0.26), shoe, { pos: [0, -0.43, 0.05], parent: knee })
        return { hip, knee, sx }
      })
      // 상체
      const spine = group({ name: 'spine', pos: [0, 0.06, 0], parent: hips })
      this.spine = spine
      mesh(capsule(0.19, 0.3, 6, 14), shirt, { pos: [0, 0.27, 0], scale: [1, 1, 0.72], parent: spine })
      if (L.vestOn) {
        const vest = toon(L.vest), vd = toon(L.vestDark)
        mesh(capsule(0.205, 0.22, 6, 14), vest, { pos: [0, 0.3, 0], scale: [1, 1, 0.76], parent: spine })
        ;[-1, 1].forEach((sx) => {
          mesh(box(0.11, 0.1, 0.03), vd, { pos: [sx * 0.09, 0.2, 0.15], parent: spine })
          mesh(box(0.08, 0.07, 0.03), vd, { pos: [sx * 0.1, 0.38, 0.145], parent: spine })
        })
        mesh(box(0.02, 0.4, 0.02), toon(0x3a3f28), { pos: [0, 0.3, 0.158], parent: spine })
        mesh(cyl(0.04, 0.04, 0.01, 14), toon(0xf3dca8), { rot: [Math.PI / 2, 0, 0], pos: [-0.1, 0.42, 0.16], parent: spine }) // 발바닥 패치
      }
      if (L.hood) mesh(torus(0.13, 0.05, 8, 18), toon(0xdccbb0), { rot: [Math.PI / 2 - 0.3, 0, 0], pos: [0, 0.52, -0.04], parent: spine })
      if (L.pouch) {
        mesh(box(0.14, 0.12, 0.09), toon(0x4a3a2a), { pos: [0.2, -0.02, 0.06], parent: hips })
        mesh(box(0.15, 0.03, 0.1), toon(0xc58a2a), { pos: [0.2, 0.05, 0.06], parent: hips })
      }
      // 머리
      const head = group({ name: 'head', pos: [0, 0.6, 0], parent: spine })
      this.head = head
      mesh(cyl(0.06, 0.07, 0.1, 12), skin, { pos: [0, -0.03, 0], parent: head })
      mesh(sphere(0.15, 20, 16), skin, { pos: [0, 0.12, 0.01], scale: [0.95, 1.05, 0.95], parent: head })
      ;[-1, 1].forEach((sx) => mesh(sphere(0.035, 8, 8), skin, { pos: [sx * 0.14, 0.11, 0], parent: head }))
      const hair = toon(L.hair)
      if (L.hairStyle === 'short') {
        mesh(K.geo('SphereGeometry', 0.155, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), hair, { pos: [0, 0.14, -0.005], scale: [1, 0.85, 1.02], parent: head })
        mesh(box(0.22, 0.05, 0.08), hair, { pos: [0, 0.24, 0.1], rot: [0.4, 0, 0], parent: head })
      } else if (L.hairStyle === 'bun') {
        mesh(sphere(0.158, 18, 12), hair, { pos: [0, 0.16, -0.025], scale: [1, 0.9, 1], parent: head })
        mesh(sphere(0.075, 12, 10), hair, { pos: [0, 0.3, -0.07], parent: head })
      } else {
        mesh(sphere(0.157, 18, 12), toon(0x3b6fb0), { pos: [0, 0.18, 0], scale: [1, 0.7, 1], parent: head })
        mesh(box(0.2, 0.02, 0.12), toon(0x3b6fb0), { pos: [0, 0.18, 0.16], parent: head })
      }
      // 얼굴: 눈, 눈썹(표정), 입(웃음/일자), 볼
      const face = group({ pos: [0, 0.12, 0.135], parent: head })
      ;[-1, 1].forEach((sx) => {
        mesh(sphere(0.022, 10, 8), toon(0x2e211b), { pos: [sx * 0.05, 0.01, 0], scale: [1, 1.2, 0.5], parent: face })
        mesh(sphere(0.007, 6, 6), K.basic(0xffffff), { pos: [sx * 0.05 - 0.006, 0.02, 0.01], cast: false, parent: face })
        mesh(sphere(0.02, 8, 6), toon(0xffa08f), { pos: [sx * 0.085, -0.04, -0.01], scale: [1, 0.55, 0.4], cast: false, parent: face })
      })
      this.browL = mesh(box(0.06, this.look === 'trainer' ? 0.02 : 0.012, 0.012), toon(L.brows), { pos: [0.05, 0.06, 0.005], parent: face })
      this.browR = mesh(box(0.06, this.look === 'trainer' ? 0.02 : 0.012, 0.012), toon(L.brows), { pos: [-0.05, 0.06, 0.005], parent: face })
      mesh(sphere(0.015, 8, 6), toon(0xe8b08a), { pos: [0, -0.02, 0.015], parent: face })
      this.smile = mesh(torus(0.03, 0.007, 6, 12, Math.PI), toon(0x8a4636), { pos: [0, -0.05, 0.004], rot: [0, 0, Math.PI], parent: face })
      this.line = mesh(box(0.05, 0.008, 0.01), toon(0x8a4636), { pos: [0, -0.06, 0.004], parent: face })
      this.mouthO = mesh(sphere(0.018, 8, 6), toon(0x7a2f26), { pos: [0, -0.06, 0.004], scale: [1.2, 1, 0.4], parent: face })
      // 팔
      this.arms = [1, -1].map((sx) => {
        const sh = group({ pos: [sx * 0.24, 0.47, 0], parent: spine })
        mesh(sphere(0.07, 10, 8), shirt, { parent: sh })
        mesh(capsule(0.055, 0.2, 4, 10), shirt, { pos: [0, -0.15, 0], parent: sh })
        const el = group({ pos: [0, -0.3, 0], parent: sh })
        mesh(capsule(0.045, 0.2, 4, 10), this.look === 'trainer' ? skin : shirt, { pos: [0, -0.13, 0], parent: el })
        const wr = group({ pos: [0, -0.28, 0], parent: el })
        // 손: 손바닥 + 손가락 4개 + 엄지 (손바닥 펴기 제지용)
        const hand = group({ parent: wr })
        mesh(box(0.08, 0.09, 0.03), skin, { pos: [0, -0.045, 0], parent: hand })
        for (let f = 0; f < 4; f++) mesh(capsule(0.009, 0.045, 3, 6), skin, { pos: [-0.03 + f * 0.02, -0.11, 0], parent: hand })
        mesh(capsule(0.01, 0.035, 3, 6), skin, { pos: [sx * -0.05, -0.05, 0.01], rot: [0, 0, sx * 0.7], parent: hand })
        return { sh, el, wr, hand, sx }
      })
      // 오른손에 쥐는 물건 자리
      this.grip = group({ pos: [0, -0.1, 0.03], parent: this.arms[1].wr })
    }

    setPose(p) { if (POSES[p]) this.pose = p; return this }
    setMood(m) { this.mood = m; return this }
    place(x, z, yaw = 0) {
      this.root.position.set(x, 0, z)
      this.root.rotation.set(0, yaw, 0)
      this.yawT = yaw
      this.move = null
      this.speed = 0
      return this
    }
    faceTo(p, instant) {
      const d = new T.Vector3().subVectors(p, this.root.position)
      this.yawT = Math.atan2(d.x, d.z)
      if (instant) this.root.rotation.y = this.yawT
      return this
    }
    show(v) { this.root.visible = v; return this }

    // 걷기: 가감속이 있는 경로 이동
    walkTo(path, opts = {}) {
      const pts = (Array.isArray(path) ? path : [path]).map((p) => new T.Vector3(p.x, 0, p.z))
      const start = this.root.position.clone()
      const curve = pts.length === 1 ? new T.LineCurve3(start, pts[0]) : new T.CatmullRomCurve3([start, ...pts], false, 'centripetal')
      const len = curve.getLength()
      const ep = this.world.epoch
      return new Promise((res) => {
        if (len < 0.02) return res()
        this.move = { curve, len, s: 0, res, ep, max: opts.max || 1.2, accel: opts.accel || 2.5, face: opts.face, back: !!opts.back }
      })
    }

    /* 보디블로킹 스텝: 지정한 지점으로 미끄러지듯 끼어든다 (Vector3 lerp + 방향 slerp + 옆걸음 다리) */
    slideTo(p, dur = 0.55, face) {
      const from = this.root.position.clone()
      const to = new T.Vector3(p.x, 0, p.z)
      const q0 = this.root.quaternion.clone()
      const q1 = new T.Quaternion()
      if (face) q1.setFromEuler(new T.Euler(0, Math.atan2(face.x - to.x, face.z - to.z), 0))
      else q1.copy(q0)
      this.move = null
      this.stepT = dur
      return this.world.tween(dur, (t, e) => {
        this.root.position.lerpVectors(from, to, e)
        this.root.quaternion.slerpQuaternions(q0, q1, e)
        this.yawT = this.root.rotation.y
      }, K.ease.out)
    }

    update(dt, t) {
      const mv = this.move
      if (mv) {
        const remain = mv.len - mv.s
        if (remain < (this.speed * this.speed) / (2 * mv.accel) + 0.02) this.speed = Math.max(0.3, this.speed - mv.accel * dt)
        else this.speed = Math.min(mv.max, this.speed + mv.accel * dt)
        mv.s = Math.min(mv.len, mv.s + this.speed * dt)
        const u = mv.s / mv.len
        const p = mv.curve.getPointAt(u)
        this.root.position.set(p.x, 0, p.z)
        const tan = mv.curve.getTangentAt(Math.min(0.999, u))
        this.yawT = Math.atan2(tan.x, tan.z) + (mv.back ? Math.PI : 0)
        if (mv.s >= mv.len - 1e-3) {
          this.move = null
          this.speed = 0
          if (mv.face) this.faceTo(mv.face)
          if (mv.ep === this.world.epoch) mv.res()
        }
      } else this.speed = K.damp(this.speed, 0, 8, dt)
      if (this.yawT != null && !(this.stepT > 0)) {
        let d = this.yawT - this.root.rotation.y
        while (d > Math.PI) d -= Math.PI * 2
        while (d < -Math.PI) d += Math.PI * 2
        this.root.rotation.y += d * (1 - Math.exp(-7 * dt))
      }

      const P = POSES[this.pose] || POSES.idle
      const tgt = JSON.parse(JSON.stringify(P))
      const moving = this.speed > 0.05
      if (moving) {
        this.phase += this.speed * dt * 5.5 * (mv && mv.back ? -1 : 1)
        const a = Math.min(0.55, 0.2 + this.speed * 0.3)
        tgt.legs[0][0] = Math.sin(this.phase) * a
        tgt.legs[1][0] = -Math.sin(this.phase) * a
        tgt.legs[0][1] = Math.max(0, -Math.cos(this.phase)) * a * 1.3
        tgt.legs[1][1] = Math.max(0, Math.cos(this.phase)) * a * 1.3
        if (this.pose === 'idle') {
          tgt.arms[0][0] = -Math.sin(this.phase) * a * 0.8
          tgt.arms[1][0] = Math.sin(this.phase) * a * 0.8
        }
        tgt.hipsY = (tgt.hipsY || 0) + Math.abs(Math.cos(this.phase)) * 0.02
      }
      // 보디블로킹 옆걸음: 짧은 시간 다리를 번갈아 벌린다
      if (this.stepT > 0) {
        this.stepT -= dt
        const k = Math.sin(this.stepT * 18)
        tgt.legs[0][2] += Math.max(0, k) * 0.35
        tgt.legs[1][2] += Math.max(0, -k) * 0.35
        tgt.hipsY -= 0.04
      }
      if (this.pose === 'scold') tgt.arms[1][0] += Math.sin(t * 12) * 0.35
      // 말할 때 손짓 · 고개 끄덕임
      if (this.talking && !moving && this.pose === 'idle') {
        tgt.arms[1][0] = -0.6 + Math.sin(t * 3) * 0.15
        tgt.arms[1][2] = -1.1
        tgt.head += Math.sin(t * 7) * 0.04
      }

      if (!this.cur) this.cur = JSON.parse(JSON.stringify(tgt))
      const c = this.cur
      const k = moving ? 16 : 9
      c.hipsY = K.damp(c.hipsY, tgt.hipsY, k, dt)
      c.spine = K.damp(c.spine, tgt.spine, k, dt)
      c.head = K.damp(c.head, tgt.head, k, dt)
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 3; j++) c.legs[i][j] = K.damp(c.legs[i][j], tgt.legs[i][j], k, dt)
        for (let j = 0; j < 4; j++) c.arms[i][j] = K.damp(c.arms[i][j], tgt.arms[i][j], k, dt)
      }

      this.hips.position.y = 0.92 + c.hipsY
      this.spine.rotation.x = c.spine
      this.head.rotation.x = c.head + Math.sin(t * 1.1) * 0.015
      this.legs.forEach((l, i) => {
        l.hip.rotation.set(c.legs[i][0], 0, l.sx * c.legs[i][2])
        l.knee.rotation.x = c.legs[i][1]
      })
      this.arms.forEach((a, i) => {
        a.sh.rotation.set(c.arms[i][0], 0, a.sx * c.arms[i][1])
        a.el.rotation.x = c.arms[i][2]
        a.wr.rotation.x = c.arms[i][3]
      })
      // 표정
      const m = this.mood
      const browTilt = m === 'serious' ? 0.28 : m === 'concern' ? -0.3 : m === 'thinking' ? -0.1 : 0
      this.browL.rotation.z = -browTilt
      this.browR.rotation.z = browTilt
      this.browL.position.y = this.browR.position.y = 0.06 + (m === 'warm' ? 0.008 : m === 'serious' ? -0.006 : 0)
      const open = this.talking && Math.sin(t * 18) > 0
      this.smile.visible = !open && (m === 'normal' || m === 'warm')
      this.line.visible = !open && (m === 'serious' || m === 'thinking' || m === 'concern')
      this.line.rotation.z = m === 'concern' ? 0.15 : 0
      this.mouthO.visible = open
    }
  }

  Human.POSES = POSES
  HG.Human = Human
})()
