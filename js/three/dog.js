/* 관절이 살아 있는 3D 강아지.
   계층: root(위치·방향) → body(높이·기울기) → [몸통, 목줄, head(귀·주둥이·턱·눈·코), 다리 4개(어깨→무릎→발), tail(2마디)]
   관절 회전 규칙: 다리 rotation.x 가 +면 뒤로, -면 앞으로 / body.rotation.x 가 +면 앞이 숙여짐 / head.rotation.x 가 +면 고개 숙임

   매 프레임: 기본 자세(POSES) + 보행 사이클 + 절차적 동작(꼬리·짖기·떨림)으로 목표 각도를 만들고,
   현재 각도를 지수 감쇠(damp)로 따라가게 해서 자세가 바뀔 때 끊기지 않는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const { mesh, group, toon, sphere, capsule, cone, torus, box, cyl } = K

  // 자세표: y(몸 높이 보정), pitch(몸 기울기), hx(고개), jaw, ear(1 쫑긋 ~ -1 뒤로 젖힘), tail(꼬리 들림), legs [FL, FR, BL, BR] = [어깨, 무릎]
  const POSES = {
    stand: { y: 0, pitch: 0, hx: 0, jaw: 0, ear: 0, tail: -0.95, legs: [[0, 0], [0, 0], [0, 0], [0, 0]] },
    alert: { y: 0.01, pitch: -0.05, hx: -0.15, jaw: 0, ear: 1, tail: -0.15, legs: [[0, 0], [0, 0], [0, 0], [0, 0]] },
    sit: { y: -0.075, pitch: -0.55, hx: 0.42, jaw: 0, ear: 0, tail: -1.9, legs: [[0.55, 0], [0.55, 0], [-0.8, 2.3], [-0.8, 2.3]] },
    down: { y: -0.175, pitch: 0.02, hx: 0.1, jaw: 0, ear: -0.2, tail: -2.0, legs: [[-1.35, 0.25], [-1.35, 0.25], [-1.15, 2.45], [-1.15, 2.45]] },
    rear: { y: 0.05, pitch: -0.8, hx: 0.6, jaw: 0, ear: 0.6, tail: -0.3, legs: [[-0.5, 1.3], [-0.3, 1.1], [0.62, 0.1], [0.62, 0.1]] },
    crouch: { y: -0.07, pitch: 0.16, hx: 0.38, jaw: 0.06, ear: -1, tail: -1.5, legs: [[-0.35, 0.65], [-0.35, 0.65], [-0.5, 1.0], [-0.5, 1.0]] },
    howl: { y: -0.075, pitch: -0.55, hx: -0.35, jaw: 0.4, ear: -0.8, tail: -2.2, legs: [[0.55, 0], [0.55, 0], [-0.8, 2.3], [-0.8, 2.3]] },
    sniff: { y: -0.01, pitch: 0.12, hx: 0.75, jaw: 0, ear: 0, tail: -0.6, legs: [[0, 0], [0, 0], [0, 0], [0, 0]] },
    eat: { y: -0.02, pitch: 0.2, hx: 0.95, jaw: 0, ear: 0, tail: -0.8, legs: [[-0.15, 0.2], [-0.15, 0.2], [0, 0], [0, 0]] },
    lunge: { y: 0, pitch: 0.12, hx: -0.1, jaw: 0.25, ear: -0.4, tail: -0.2, legs: [[0, 0], [0, 0], [0, 0], [0, 0]] },
    // 안긴 자세(Puppy_Held): 네 다리가 힘을 빼고 아래로 늘어지고, 꼬리는 편안히 내려가며 귀는 살짝 눕는다
    held: { y: 0, pitch: -0.08, hx: -0.1, jaw: 0.05, ear: -0.3, tail: -1.45, legs: [[-0.3, 0.62], [-0.2, 0.7], [-0.5, 0.95], [-0.4, 1.0]] },
    // 품에 마주 안긴 자세(Cuddle): 몸을 세워 사람 가슴에 기대고, 앞발은 가슴 앞으로 모아 늘어뜨리고,
    // 뒷다리는 받친 팔 위에 앉듯 접는다. 고개는 숙여 어깨에 턱을 괸다
    // 플레이 바우(같이 놀자!): 앞다리를 쭉 뻗어 가슴을 낮추고 엉덩이는 높이, 꼬리는 위로
    bow: { y: -0.06, pitch: 0.4, hx: -0.3, jaw: 0.18, ear: 0.4, tail: 0.1, legs: [[-1.3, 0.35], [-1.3, 0.35], [0.05, 0], [0.05, 0]] },
    // 손(앉아서 앞발 하나 내밀기)
    paw: { y: -0.075, pitch: -0.55, hx: 0.3, jaw: 0.12, ear: 0.2, tail: -1.8, legs: [[-1.35, 0.7], [0.55, 0], [-0.8, 2.3], [-0.8, 2.3]] },
    cuddle: { y: 0, pitch: 0, hx: 0.78, jaw: 0, ear: -0.55, tail: -2.1, legs: [[0.95, 0.45], [0.75, 0.55], [-1.25, 2.1], [-1.15, 2.0]] },
  }
  const MOOD = {
    // 귀·꼬리 성격 (꼬리 흔들기 진폭/속도, 몸 떨림)
    calm: { wag: 0.25, wagHz: 1.2, ear: 0, tail: 0 },
    happy: { wag: 0.55, wagHz: 3.2, ear: 0.1, tail: 0.3, pant: 1 },
    excited: { wag: 0.75, wagHz: 6, ear: 0.5, tail: 0.5, pant: 1 },
    angry: { wag: 0.08, wagHz: 8, ear: 0.4, tail: 0.6 },
    anxious: { wag: 0, wagHz: 1, ear: -1, tail: -1.2, tremble: 1 },
    guard: { wag: 0, wagHz: 1, ear: -1, tail: -0.6 },
    curious: { wag: 0.3, wagHz: 2, ear: 0.7, tail: 0.2, tilt: 1 },
    sleepy: { wag: 0.1, wagHz: 0.6, ear: -0.3, tail: -0.4, eyes: 0.15 },
  }

  class Dog {
    constructor(world, opts = {}) {
      this.world = world
      this.root = group({ name: 'dog' })
      world.scene.add(this.root)
      this.pose = 'stand'
      this.moodName = 'calm'
      this.speed = 0 // 현재 속도 (m/s)
      this.phase = 0 // 보행 사이클 위상
      this.barkT = 0
      this.cur = null // 현재 관절값 (damp로 따라감)
      this.move = null
      this.lookTarget = null
      this.carry = null
      this.held = false // true면 소켓(사람 품)에 붙어 있어서 스스로 이동·회전하지 않는다
      this.build(opts.breed || 'golden', opts.age)
      world.add((dt, t) => this.update(dt, t))
    }

    build(breedId, age) {
      const B = HG.data.BREEDS[breedId] || HG.data.BREEDS.golden
      this.breed = breedId
      const old = this.body
      if (old) this.root.remove(old)
      const s = B.size * (age === 'puppy' ? 0.74 : 1) // 아기 강아지는 작게
      this.age = age
      this.size = s
      const legLen = B.short ? 0.09 : 0.14
      this.legLen = legLen
      const fur = toon(B.fur), light = toon(B.light), dark = toon(B.dark)
      const muzzleColor = age === 'senior' ? toon(0xf2ede6) : light

      const body = group({ name: 'body' })
      this.body = body
      body.scale.setScalar(s)
      this.root.add(body)
      this.hipH = legLen * 2 + 0.035 // 서 있을 때 어깨 피벗 높이

      // 몸통 (앞뒤로 긴 캡슐) + 배 + 가슴털
      this.torso = [
        mesh(capsule(0.15, 0.3, 6, 16), fur, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.06, 0], parent: body }),
        mesh(sphere(0.135, 16, 12), light, { pos: [0, 0.02, 0.17], scale: [1, 1.05, 0.9], parent: body }),
        mesh(capsule(0.1, 0.22, 4, 10), light, { rot: [Math.PI / 2, 0, 0], pos: [0, -0.04, -0.02], parent: body }),
      ]
      this.torso.forEach((m) => { m.userData.s0 = m.scale.clone() })
      // 목줄 + 스카프 + 리드줄 고리
      const collar = group({ name: 'collar', pos: [0, 0.16, 0.25], rot: [0.55, 0, 0], parent: body })
      this.collar = collar
      this.band = mesh(torus(0.095, 0.018, 8, 26), toon(0x3b78c8), { rot: [Math.PI / 2, 0, 0], parent: collar })
      this.scarf = mesh(cone(0.09, 0.12, 3), toon(0x4b8fdc), { pos: [0, -0.07, 0.06], rot: [Math.PI, 0, 0], scale: [1.3, 1, 0.5], parent: collar })
      this.ring = mesh(torus(0.022, 0.006, 6, 12), toon(0xd9b36a), { pos: [0, 0.02, -0.1], parent: collar })

      // 머리
      const head = group({ name: 'head', pos: [0, 0.2, 0.27], parent: body })
      this.head = head
      mesh(sphere(0.165, 20, 16), fur, { pos: [0, 0.08, 0.03], scale: [1, 0.95, 0.95], parent: head })
      const sn = B.snout
      mesh(sphere(0.09, 16, 12), muzzleColor, { pos: [0, 0.03, 0.15], scale: [1, 0.78, 1.05 * sn], parent: head })
      mesh(sphere(0.034, 12, 10), toon(0x2a1b14), { pos: [0, 0.07, 0.15 + 0.095 * sn], parent: head }) // 코
      mesh(sphere(0.01, 6, 6), K.basic(0xffffff), { pos: [-0.012, 0.085, 0.16 + 0.1 * sn], cast: false, parent: head })
      // 눈 (흰 반사광 포함) + 눈꺼풀(졸릴 때)
      this.eyes = []
      ;[-1, 1].forEach((sx) => {
        const e = group({ pos: [sx * 0.07, 0.12, 0.15], parent: head })
        mesh(sphere(0.03, 12, 10), toon(0x22150e), { scale: [1, 1.1, 0.6], parent: e })
        mesh(sphere(0.009, 6, 6), K.basic(0xffffff), { pos: [-0.008, 0.01, 0.018], cast: false, parent: e })
        const lid = mesh(sphere(0.033, 12, 8), fur, { pos: [0, 0.02, 0], scale: [1.05, 0.2, 0.7], parent: e })
        this.eyes.push({ e, lid })
      })
      // 눈썹 점 (감정 표현)
      this.brows = [-1, 1].map((sx) => mesh(sphere(0.018, 8, 6), light, { pos: [sx * 0.065, 0.175, 0.13], scale: [1.4, 0.6, 0.6], parent: head }))
      // 볼터치
      ;[-1, 1].forEach((sx) => mesh(sphere(0.025, 8, 6), toon(0xff9a8a), { pos: [sx * 0.12, 0.05, 0.11], scale: [1, 0.6, 0.4], cast: false, parent: head }))
      // 턱 (짖을 때 벌어짐) + 혀
      const jaw = group({ name: 'jaw', pos: [0, -0.005, 0.1], parent: head })
      this.jaw = jaw
      mesh(sphere(0.07, 12, 10), muzzleColor, { pos: [0, -0.02, 0.06 * sn], scale: [0.95, 0.42, 1.0 * sn], parent: jaw })
      mesh(sphere(0.06, 10, 8), toon(0x6b2721), { pos: [0, 0.0, 0.05 * sn], scale: [0.85, 0.3, 0.9 * sn], parent: jaw })
      this.tongue = mesh(box(0.05, 0.012, 0.08), toon(0xff8b8e), { pos: [0, -0.01, 0.1 * sn], parent: jaw })
      // 귀
      this.ears = [-1, 1].map((sx) => {
        if (B.ears === 'prick') {
          const p = group({ pos: [sx * 0.09, 0.21, 0.0], rot: [0, 0, sx * -0.25], parent: head })
          mesh(cone(0.06, 0.14, 4), toon(B.dark === 0xdcd2c2 ? B.fur : B.fur), { pos: [0, 0.06, 0], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.55], parent: p })
          mesh(cone(0.035, 0.09, 4), toon(0xf2b6a2), { pos: [0, 0.05, 0.018], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.3], parent: p })
          return { p, sx, prick: true }
        }
        const p = group({ pos: [sx * 0.135, 0.17, 0.0], parent: head })
        mesh(sphere(0.07, 12, 10), dark, { pos: [sx * 0.015, -0.085, 0], scale: [0.55, 1.35, 1.0], parent: p })
        return { p, sx, prick: false }
      })
      // 다리 4개: 어깨(엉덩이) 피벗 → 윗다리 → 무릎 피벗 → 아랫다리 → 발
      const legDefs = [[0.085, 0.17], [-0.085, 0.17], [0.085, -0.15], [-0.085, -0.15]]
      this.legs = legDefs.map(([x, z]) => {
        const hip = group({ pos: [x, -0.02, z], parent: body })
        mesh(capsule(0.048, legLen - 0.04, 4, 10), fur, { pos: [0, -legLen / 2, 0], parent: hip })
        const knee = group({ pos: [0, -legLen, 0], parent: hip })
        mesh(capsule(0.042, legLen - 0.04, 4, 10), fur, { pos: [0, -legLen / 2, 0], parent: knee })
        mesh(sphere(0.05, 12, 8), light, { pos: [0, -legLen - 0.005, 0.015], scale: [1, 0.62, 1.25], parent: knee })
        return { hip, knee }
      })
      // 꼬리 2마디
      const tail = group({ name: 'tail', pos: [0, 0.1, -0.27], parent: body })
      this.tail = tail
      const tailMat = B.tail === 'plume' ? light : fur
      if (B.tail === 'stub') {
        mesh(sphere(0.05, 10, 8), fur, { pos: [0, 0.03, 0], parent: tail })
        this.tail2 = null
      } else {
        mesh(capsule(0.035, 0.12, 4, 8), fur, { pos: [0, 0.08, 0], parent: tail })
        const t2 = group({ pos: [0, 0.16, 0], parent: tail })
        this.tail2 = t2
        mesh(capsule(B.tail === 'plume' ? 0.045 : 0.03, 0.1, 4, 8), tailMat, { pos: [0, 0.07, 0], parent: t2 })
        if (B.tail === 'pom') mesh(sphere(0.06, 10, 8), light, { pos: [0, 0.14, 0], parent: t2 })
      }
      this.tailCurl = B.tail === 'curl'
      // 물고 다니는 물건을 붙이는 입 위치
      this.mouth = group({ pos: [0, -0.01, 0.2 * sn], parent: head })
      // 감정 표현이 뜰 머리 위 기준점
      this.emoteAnchor = group({ pos: [0, 0.42, 0.05], parent: head })
      this.headHit = head
      if (age === 'puppy') head.scale.setScalar(1.12) // 아기 강아지는 머리가 상대적으로 크다
      if (this.girth && this.girth !== 1) this.setGirth(this.girth)
      if (this.styleFn) this.styleFn(this) // 꾸미기(목줄 색·액세서리)를 다시 입힌다 (js/photo.js)
      this.cur = null
    }

    // 체형(⚖️ 급여 관리): 몸통 굵기 배율. 1 = 이상적, 1.3이면 통통하게, 0.85면 홀쭉하게
    setGirth(g = 1) {
      this.girth = g
      if (!this.torso) return this
      this.torso.forEach((m, i) => {
        const s0 = m.userData.s0
        // 캡슐은 X로 눕혀 있어서 로컬 x = 옆 너비, 로컬 z = 위아래 두께. 구(가슴)는 x·y
        if (i === 1) m.scale.set(s0.x * g, s0.y * (1 + (g - 1) * 0.5), s0.z)
        else m.scale.set(s0.x * g, s0.y, s0.z * (1 + (g - 1) * 0.7))
      })
      if (this.outfit) this.outfit.scale.set(g, 1 + (g - 1) * 0.6, 1) // 입은 옷도 같이
      return this
    }
    setBreed(breedId, age) {
      const carry = this.carry
      this.build(breedId, age)
      if (carry) this.hold(carry)
    }

    /* ---------- 외부에서 쓰는 동작 ---------- */
    setPose(name, mood) {
      if (POSES[name]) this.pose = name
      if (mood) this.moodName = mood
      return this
    }
    setMood(m) { this.moodName = m; return this }
    place(x, z, yaw = 0) {
      if (this.held) { this.world.scene.attach(this.root); this.held = false } // 안겨 있었다면 먼저 내려놓는다
      this.root.quaternion.identity()
      this.root.position.set(x, 0, z)
      this.root.rotation.set(0, yaw, 0)
      this.yawT = yaw
      this.move = null
      this.manual = false
      this.speed = 0
      return this
    }
    faceTo(p, instant) {
      const d = new T.Vector3().subVectors(p, this.root.position)
      this.yawT = Math.atan2(d.x, d.z)
      if (instant) this.root.rotation.y = this.yawT
      return this
    }
    lookAt(target) { this.lookTarget = target; return this }

    // 짖기: 턱이 열렸다 닫히고, 몸이 움찔한다
    bark(n = 2, pitch) {
      this.barkT = 0.22 * n
      HG.sfx.bark(n, pitch || 1.15 - this.size * 0.25)
      return this
    }
    growl() { this.growlT = 1.2; HG.sfx.growl(); return this }
    // 하품(카밍 시그널): 입을 크게 벌리며 고개를 들고 눈을 감는다
    yawn() { this.yawnT = 1.4; return this }
    // 코 핥기(카밍 시그널): 혀를 날름날름 두세 번
    lick() { this.lickT = 1.2; return this }

    // 물건 물기
    /* ---------- 안아 들기: 소켓에 붙이기 ----------
       Object3D.attach()는 월드 위치·회전·스케일을 그대로 두고 부모만 바꾼다 → 붙는 순간 강아지가 튀거나 일그러지지 않는다.
       붙은 뒤에는 소켓 기준 로컬 값(pos, quat)을 보간해서 품 안으로 끌어당긴다 */
    holdOn(socket) {
      socket.attach(this.root)
      this.held = true
      this.move = null
      this.speed = 0
      this.manual = false
      this.heldFrom = { pos: this.root.position.clone(), quat: this.root.quaternion.clone() }
      return this
    }
    // e: 0(붙은 순간 자세) ~ 1(품에 안긴 자세)
    holdBlend(to, e) {
      const f = this.heldFrom
      this.root.position.lerpVectors(f.pos, to.pos, e)
      this.root.quaternion.slerpQuaternions(f.quat, to.quat, e)
      return this
    }
    holdTween(to, dur = 0.9) {
      return this.world.tween(dur, (t, e) => this.holdBlend(to, e), K.ease.inOut)
    }
    // 내려놓기: 월드 자세를 유지한 채 장면으로 돌아오고, 바닥에 부드럽게 내려앉는다.
    // 마주 안겨 있으면 root(발 기준점)가 사람 몸 안쪽에 있으므로, 몸통 바로 아래(사람 앞쪽 바닥)에 내려놓는다
    release(parent = this.world.scene, dur = 0.8) {
      const holder = this.held && this.root.parent ? this.root.parent.getWorldPosition(new T.Vector3()) : null
      const bodyW = this.body.getWorldPosition(new T.Vector3())
      parent.attach(this.root)
      const p0 = this.root.position.clone()
      const q0 = this.root.quaternion.clone()
      const yaw = new T.Euler().setFromQuaternion(q0, 'YXZ').y
      const q1 = new T.Quaternion().setFromEuler(new T.Euler(0, yaw, 0))
      const to = new T.Vector3(p0.x, 0, p0.z)
      if (holder) {
        const out = new T.Vector3(bodyW.x - holder.x, 0, bodyW.z - holder.z)
        if (out.lengthSq() < 1e-6) out.set(Math.sin(yaw), 0, Math.cos(yaw)).negate()
        out.normalize()
        // 몸통 아래 + 사람에게서 조금 더 떨어진 자리: 강아지 몸 절반 길이만큼 밀어낸다
        to.set(bodyW.x, 0, bodyW.z).addScaledVector(out, 0.12 * this.size)
        to.x -= parent.position.x
        to.z -= parent.position.z
      }
      return this.world.tween(dur, (t, e) => {
        this.root.position.set(K.lerp(p0.x, to.x, e), p0.y * (1 - e), K.lerp(p0.z, to.z, e))
        this.root.quaternion.slerpQuaternions(q0, q1, e)
      }, K.ease.out).then(() => {
        this.held = false
        this.root.position.set(to.x, 0, to.z)
        this.root.rotation.set(0, yaw, 0)
        this.yawT = yaw
      })
    }

    hold(obj) {
      this.carry = obj
      if (obj) {
        this.mouth.add(obj)
        obj.position.set(0, -0.02, 0.04)
        obj.rotation.set(0, Math.PI / 2, 0)
      }
      return this
    }
    drop(parent) {
      const o = this.carry
      if (!o) return null
      const p = o.getWorldPosition(new T.Vector3())
      parent.add(o)
      o.position.set(p.x - parent.position.x, 0, p.z - parent.position.z)
      o.rotation.set(0, this.root.rotation.y + Math.PI / 2, 0)
      this.carry = null
      return o
    }

    /* 경로 이동: 가속도를 받아 출발하고, 도착 전에 감속한다(순간이동 없음).
       path: Vector3 하나 또는 여러 개 (여러 개면 CatmullRom 곡선)
       opts: max 최고 속도, accel 가속도, back 뒷걸음질(뒤를 보며 이동), face 도착 후 바라볼 점 */
    moveTo(path, opts = {}) {
      const pts = (Array.isArray(path) ? path : [path]).map((p) => new T.Vector3(p.x, 0, p.z))
      const start = this.root.position.clone()
      const curve = pts.length === 1 ? new T.LineCurve3(start, pts[0]) : new T.CatmullRomCurve3([start, ...pts], false, 'centripetal')
      const len = curve.getLength()
      const ep = this.world.epoch
      this.manual = false
      return new Promise((res) => {
        if (len < 0.02) { if (opts.face) this.faceTo(opts.face); return res() }
        this.move = {
          curve, len, s: 0, res, ep,
          max: opts.max || 1.2, accel: opts.accel || 3, decel: opts.decel || opts.accel || 3,
          back: !!opts.back, face: opts.face || null, keep: opts.keepSpeed,
        }
      })
    }
    stop() { this.move = null; this.manual = false; return this }
    // 매 프레임 목표점으로 직접 끌고 간다 (가속 한계 있음). 리드줄 산책·자유 모드에서 쓴다
    steer(target, dt, max = 2.4, accel = 4) {
      this.move = null
      this.manual = true
      const p = this.root.position
      const d = new T.Vector3(target.x - p.x, 0, target.z - p.z)
      const dist = d.length()
      const want = Math.min(max, dist * 2.2)
      this.speed = want > this.speed ? Math.min(want, this.speed + accel * dt) : Math.max(want, this.speed - accel * 1.5 * dt)
      if (dist > 0.01) {
        p.addScaledVector(d.normalize(), Math.min(dist, this.speed * dt))
        if (this.speed > 0.15) this.yawT = Math.atan2(d.x, d.z)
      }
      return this
    }

    collarWorld(v = new T.Vector3()) { return this.ring.getWorldPosition(v) }
    headWorld(v = new T.Vector3()) { return this.emoteAnchor.getWorldPosition(v) }

    /* ---------- 매 프레임 ---------- */
    update(dt, t) {
      if (this.held) { this.move = null; this.speed = 0 } // 안겨 있는 동안 스스로 걷지 않는다
      // 1) 이동 적분
      const mv = this.move
      if (mv) {
        const remain = mv.len - mv.s
        const brake = (this.speed * this.speed) / (2 * mv.decel)
        if (!mv.keep && remain <= brake + 0.01) this.speed = Math.max(0.25, this.speed - mv.decel * dt)
        else this.speed = Math.min(mv.max, this.speed + mv.accel * dt)
        mv.s = Math.min(mv.len, mv.s + this.speed * dt)
        const u = mv.s / mv.len
        const p = mv.curve.getPointAt(u)
        this.root.position.set(p.x, 0, p.z)
        const tan = mv.curve.getTangentAt(Math.min(0.999, u))
        this.yawT = Math.atan2(tan.x, tan.z) + (mv.back ? Math.PI : 0)
        if (mv.s >= mv.len - 1e-3) {
          this.move = null
          if (!mv.keep) this.speed = 0
          if (mv.face) this.faceTo(mv.face)
          if (mv.ep === this.world.epoch) mv.res()
        }
      } else if (!this.manual) {
        this.speed = K.damp(this.speed, 0, 8, dt)
      }
      // 방향은 slerp처럼 부드럽게 돈다
      if (this.yawT != null && !this.held) {
        let d = this.yawT - this.root.rotation.y
        while (d > Math.PI) d -= Math.PI * 2
        while (d < -Math.PI) d += Math.PI * 2
        this.root.rotation.y += d * (1 - Math.exp(-(this.move ? 9 : 6) * dt))
      }

      // 2) 목표 관절값
      // Idle ↔ Walk ↔ Run ↔ Interact 를 0.25초 크로스페이드 (걸음 진폭을 가중치로 섞는다)
      const bl = this.blend || (this.blend = HG.useAnimationBlender({ fade: 0.25 }))
      bl.drive(this.speed, { walkAt: 0.06, runAt: 2, busy: this.pose !== 'stand' }).update(dt)
      const wm = bl.move
      const wr = bl.weight('run')
      const moving = wm > 0.02
      const back = mv && mv.back
      const P = POSES[wm > 0.3 && this.pose !== 'lunge' && this.pose !== 'sniff' ? 'stand' : this.pose] || POSES.stand
      const M = MOOD[this.moodName] || MOOD.calm
      const tgt = {
        y: P.y, pitch: P.pitch, hx: P.hx, hy: 0, hz: 0, jaw: P.jaw,
        ear: K.clamp(P.ear + M.ear, -1, 1), tail: P.tail + M.tail,
        legs: P.legs.map((l) => [l[0], l[1]]),
      }
      if (moving) {
        this.phase += this.speed * dt * K.lerp(11, 9, wr) * (back ? -1 : 1)
        const amp = Math.min(K.lerp(0.6, 0.95, wr), 0.25 + this.speed * 0.35) * wm
        const walkOffs = [0, Math.PI, Math.PI, 0], runOffs = [0, 0.35, Math.PI, Math.PI + 0.35]
        const offs = walkOffs.map((w, i) => K.lerp(w, runOffs[i], wr)) // 걷기 ↔ 달리기 다리 위상도 섞는다
        tgt.legs = tgt.legs.map((l, i) => {
          const ph = this.phase + offs[i]
          const lift = Math.max(0, -Math.cos(ph)) // 다리를 들어 앞으로 옮기는 구간에서 무릎을 굽힌다
          return [l[0] + Math.sin(ph) * amp * 0.8, l[1] + lift * amp * (i < 2 ? 0.9 : 0.7)]
        })
        tgt.y += Math.abs(Math.sin(this.phase)) * 0.018 * Math.min(2, this.speed) * wm
        tgt.pitch += (Math.sin(this.phase) * 0.08 + 0.06) * wr
        if (back) { tgt.hx += 0.25 * wm; tgt.ear = -1 }
      }
      // 짖기·으르렁
      if (this.barkT > 0) {
        this.barkT -= dt
        const k = Math.max(0, Math.sin((this.barkT / 0.22) * Math.PI))
        tgt.jaw = Math.max(tgt.jaw, 0.55 * k)
        tgt.hx -= 0.18 * k
        tgt.y += 0.012 * k
      }
      let yawnK = 0
      if (this.yawnT > 0) {
        this.yawnT -= dt
        yawnK = Math.sin(K.clamp(1 - this.yawnT / 1.4, 0, 1) * Math.PI)
        tgt.jaw = Math.max(tgt.jaw, 0.7 * yawnK)
        tgt.hx -= 0.35 * yawnK
        tgt.ear = Math.min(tgt.ear, -0.4)
      }
      if (this.lickT > 0) {
        this.lickT -= dt
        tgt.jaw = Math.max(tgt.jaw, 0.14 * Math.max(0, Math.sin(this.lickT * 16)))
      }
      if (this.growlT > 0) {
        this.growlT -= dt
        tgt.jaw = Math.max(tgt.jaw, 0.08 + Math.sin(t * 40) * 0.02)
      }
      if (M.pant && !moving && this.barkT <= 0) tgt.jaw = Math.max(tgt.jaw, 0.16 + Math.sin(t * 9) * 0.04)
      if (M.tilt) tgt.hz = Math.sin(t * 0.8) * 0.25
      // 바라보기 (머리 회전 한계 안에서)
      if (this.lookTarget) {
        const lp = this.lookTarget.isObject3D ? this.lookTarget.getWorldPosition(new T.Vector3()) : this.lookTarget
        const local = this.root.worldToLocal(lp.clone())
        tgt.hy = K.clamp(Math.atan2(local.x, local.z), -0.9, 0.9)
        tgt.hx += K.clamp(-Math.atan2(local.y - 0.45 * this.size, Math.hypot(local.x, local.z)), -0.6, 0.5)
      }

      // 3) 현재값이 목표를 따라감
      if (!this.cur) this.cur = JSON.parse(JSON.stringify(tgt))
      const c = this.cur
      const k = bl.rate // 포즈 전환은 fade(0.25초) 안에 95% 도달
      for (const key of ['y', 'pitch', 'hx', 'hy', 'hz', 'jaw', 'ear', 'tail']) c[key] = K.damp(c[key], tgt[key], key === 'jaw' ? 22 : k, dt)
      const kl = K.lerp(k, 18, wm)
      c.legs.forEach((l, i) => { l[0] = K.damp(l[0], tgt.legs[i][0], kl, dt); l[1] = K.damp(l[1], tgt.legs[i][1], kl, dt) })

      // 4) Three 객체에 반영
      const s = this.size
      this.body.position.y = (this.hipH + 0.02 + c.y) * s
      this.body.rotation.x = c.pitch
      this.body.position.x = M.tremble ? Math.sin(t * 60) * 0.004 : 0
      this.head.rotation.set(c.hx, c.hy, c.hz)
      this.jaw.rotation.x = c.jaw
      this.tongue.visible = c.jaw > 0.1
      this.ears.forEach(({ p, sx, prick }) => {
        if (prick) p.rotation.x = c.ear < 0 ? c.ear * 0.9 : 0
        else { p.rotation.z = sx * (0.12 - c.ear * 0.35); p.rotation.x = c.ear < 0 ? c.ear * 0.6 : -c.ear * 0.15 }
      })
      this.brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (this.moodName === 'angry' || this.moodName === 'guard' ? -0.5 : this.moodName === 'anxious' ? 0.5 : 0) })
      // 꼬리
      const wagAmp = moving ? Math.max(M.wag, 0.3) : M.wag
      this.tail.rotation.x = c.tail
      this.tail.rotation.z = Math.sin(t * Math.PI * 2 * M.wagHz) * wagAmp
      if (this.tail2) this.tail2.rotation.x = this.tailCurl ? -1.6 : -0.35 + Math.sin(t * 3) * 0.05
      // 다리
      this.legs.forEach((l, i) => { l.hip.rotation.x = c.legs[i][0]; l.knee.rotation.x = c.legs[i][1] })
      // 눈 깜빡임 · 졸림
      const blink = (t % 4.3) < 0.12 ? 1 : 0
      const sleepy = Math.max(M.eyes != null ? 1 - M.eyes : 0, yawnK)
      this.eyes.forEach(({ lid }) => { lid.scale.y = 0.2 + Math.max(blink, sleepy) * 0.9; lid.position.y = 0.02 - Math.max(blink, sleepy) * 0.012 })
    }
  }

  Dog.POSES = POSES
  Dog.MOOD = MOOD
  HG.Dog = Dog
})()
