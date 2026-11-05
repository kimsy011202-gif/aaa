/* LiftingController: 사람(훈련사·보호자)이 강아지를 안아 올려 품에 안고 달래는 전체 시퀀스.

   ① 접근    강아지 옆구리(정면이 아니라 측면)로 걸어가며 계속 강아지 머리를 본다 (Human.lookAt → 머리·목·척추가 나눠 돈다)
   ② 예비    무릎을 굽히고 상체를 숙여 무게중심(골반)을 낮춘다 (Human.setCrouch: 서서히 내려가는 예비 동작)
   ③ 지지    양손을 2점(가슴 아래 / 엉덩이·뒷다리)에 댄다. 팔은 2본 IK로 강아지 몸의 "살아 있는 좌표"를 따라간다
   ④ 들기    강아지를 사람 가슴 소켓에 Object3D.attach()로 붙이고(월드 자세 유지 → 튀지 않음),
             하체 힘으로 일어서며 품으로 끌어당긴다. 들어 올리는 동안 강아지를 사람 쪽으로 돌려 가슴에 마주 기대게 하고,
             손은 따라 옮겨 간다: 엉덩이 손 → 엉덩이 아래(받쳐 앉히기), 가슴 손 → 등(감싸 안기)
   ⑤ 달래기  품에 안은 채 체중을 좌우로 옮기며 천천히 흔들고(Human.soothe), 등에 댄 손으로 토닥인다. 강아지는 귀가 눕고 눈이 감긴다
   ⑥ 내려놓기 반대로 무릎을 굽히며 사람 앞 바닥에 내려놓는다

   손 위치는 강아지 body 로컬 좌표다 (몸 크기·방향이 바뀌어도 따라간다). */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE

  // 강아지 body 로컬 지지점: 가슴(앞다리 사이 흉골 아래) / 엉덩이·뒷다리 / 엉덩이 아래(받친 팔이 닿는 곳) / 등(어깨뼈 뒤)
  const POINTS = { chest: [0, -0.1, 0.16], hip: [0, -0.08, -0.2], seat: [0, -0.2, -0.13], back: [0, 0.17, -0.02] }
  const TILT = 1.0 // 안긴 강아지 몸이 세워지는 각도(라디안): 가슴을 사람 가슴에 기대고 머리가 어깨 쪽으로 올라온다

  class LiftingController {
    constructor(world, human, dog, { fx, sfx } = {}) {
      this.W = world
      this.human = human
      this.dog = dog
      this.fx = fx
      this.sfx = sfx || HG.sfx
      this.side = 'left'
      this.guides = null
      this.heldTo = null
      this.wrap = 0 // 0 = 들기 전 손 자리(가슴·엉덩이) ~ 1 = 안은 손 자리(등·엉덩이 아래)
      this.pat = 0 // 등 토닥이기 세기
      this.tmp = new T.Vector3()
      this.tmp2 = new T.Vector3()
    }

    /* ---------- 지지점 · 서는 자리 · 안긴 자리 ---------- */
    chestPoint(out = new T.Vector3()) { return this.dog.body.localToWorld(out.set(...POINTS.chest)) }
    hipPoint(out = new T.Vector3()) { return this.dog.body.localToWorld(out.set(...POINTS.hip)) }
    // 손이 실제로 가는 자리: wrap에 따라 들기 자리 → 안은 자리로 옮겨 가고, 등 손은 토닥일 때 위아래로 들썩인다
    handPoint(part, out = new T.Vector3()) {
      const b = this.dog.body
      const w = this.wrap
      if (part === 'chest') {
        const tap = this.pat * Math.abs(Math.sin((this.W.time || 0) * 6.5)) * 0.045 // 등에서 손을 살짝 뗐다가 다시 댄다
        b.localToWorld(out.set(...POINTS.chest))
        b.localToWorld(this.tmp2.set(POINTS.back[0], POINTS.back[1] + tap, POINTS.back[2]))
      } else {
        b.localToWorld(out.set(...POINTS.hip))
        b.localToWorld(this.tmp2.set(...POINTS.seat))
      }
      return out.lerp(this.tmp2, w)
    }

    // 강아지 옆구리 자리. bearing: 강아지가 바라보는 방향을 0°로 왼쪽(+x)으로 잰 각도 (측면 80° 부근)
    standSpot(side = 'left', dist = 0.74, bearingDeg = 80) {
      const d = this.dog.root.position
      const yaw = this.dog.root.rotation.y
      const b = T.MathUtils.degToRad(bearingDeg) * (side === 'left' ? 1 : -1)
      const lx = Math.sin(b) * dist, lz = Math.cos(b) * dist
      return new T.Vector3(d.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), 0, d.z - lx * Math.sin(yaw) + lz * Math.cos(yaw))
    }

    // 소켓(가슴 앞) 기준 안긴 자세: 강아지가 사람을 마주 보고 몸을 TILT만큼 세워 배를 사람 가슴에 기댄다.
    // 머리는 다가간 쪽 어깨(왼쪽에서 안으면 왼쪽 어깨) 위로, 엉덩이는 반대 팔 위에 앉는다
    heldLocal(side = this.side) {
      const s = this.dog.size || 1
      const sg = side === 'left' ? 1 : -1
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI - sg * 0.3, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(-TILT, 0, 0)))
      // 몸통 중심: 사람 가슴 앞면(z≈0.13)에 배가 닿도록, 몸통 반지름(0.15·s)만큼 앞 · 위로 띄운다
      const body = new T.Vector3(sg * 0.06 * s, 0.07 + 0.065 * s, 0.13 + 0.14 * s)
      const hc = (this.dog.hipH + 0.02) * s // root 원점(발 높이)에서 몸통 중심까지 (cuddle 포즈 y=0)
      const pos = body.sub(new T.Vector3(0, hc, 0).applyQuaternion(q))
      return { pos, quat: q }
    }

    /* ---------- 손 ---------- */
    // 왼쪽에서 다가가면 왼손이 머리 쪽(가슴), 오른손이 엉덩이를 받친다. 오른쪽이면 반대
    armFor(part, side = this.side) { return (part === 'chest') === (side === 'left') ? 0 : 1 }
    reach(part, on = true, side = this.side) {
      const arm = this.armFor(part, side)
      if (!on) this.human.reachTo(arm, null)
      else this.human.reachTo(arm, (o) => this.handPoint(part, o), part === 'chest' ? 0.25 : -0.35)
      return this
    }
    setHands(side = this.side) { this.reach('chest', true, side); this.reach('hip', true, side); return this }

    /* ---------- 안내 링 (가슴·엉덩이 지지점) ---------- */
    showGuides(on) {
      if (!on) {
        if (this.guides) { this.guides.off(); this.W.scene.remove(this.guides.group); this.guides = null }
        return this
      }
      if (this.guides) return this
      const group = new T.Group()
      const mk = (color, text) => {
        const ring = new T.Mesh(new T.RingGeometry(0.075, 0.105, 40), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: T.DoubleSide }))
        ring.renderOrder = 30
        const tex = K.canvasTex(256, 96, (g, w, h) => {
          g.fillStyle = 'rgba(30,24,20,.72)'; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 24); g.fill()
          g.fillStyle = '#fff'; g.font = "bold 44px 'Jua','Malgun Gothic',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2)
        })
        const label = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }))
        label.scale.set(0.3, 0.11, 1)
        label.renderOrder = 31
        group.add(ring, label)
        return { ring, label }
      }
      const a = mk(0x42d6c8, '가슴 받치기')
      const b = mk(0xff8fb1, '엉덩이 받치기')
      this.W.scene.add(group)
      const p = new T.Vector3()
      const off = this.W.add((dt, t) => {
        const pulse = 1 + Math.sin(t * 5) * 0.12
        ;[[a, this.chestPoint(p)], [b, this.hipPoint(p)]].forEach(([m, pt]) => {
          m.ring.position.copy(pt)
          m.ring.quaternion.copy(this.W.active.quaternion) // 항상 카메라를 향한다
          m.ring.scale.setScalar(pulse)
          m.label.position.set(pt.x, pt.y + 0.17, pt.z)
        })
      })
      this.guides = { group, off }
      return this
    }

    /* ---------- 전체 시퀀스 (시범·자동 안기) ---------- */
    // opts: side, slow(1=보통, 0.6=슬로우 시범), guides(안내 링), onStage(이름 알림)
    async pickUp({ side = 'left', slow = 1, guides = false, onStage = () => {} } = {}) {
      const { human, dog, W } = this
      const k = 1 / slow
      this.side = side
      human.lookAt(dog.head) // 안아 올리는 전 과정에서 강아지 머리를 본다
      dog.setPose('stand', 'calm').lookAt(human.head)

      onStage('approach') // ① 정면이 아니라 옆으로
      await human.walkTo(this.standSpot(side), { max: 0.95 * slow, face: dog.root.position })
      await W.wait(0.3 * k)

      onStage('crouch') // ② 무릎을 굽혀 무게중심을 낮춘다
      human.setCrouch(0.85)
      await W.wait(0.9 * k)

      onStage('hands') // ③ 양손 2점 지지
      if (guides) this.showGuides(true)
      this.setHands(side)
      await W.wait(1.0 * k)
      this.sfx.pop()

      onStage('lift') // ④ 소켓에 붙이고, 일어서며 사람 쪽으로 돌려 가슴에 기대게 한다
      this.beginLift(side)
      human.setPose('liftHold')
      W.wait(0.15 * k).then(() => human.setCrouch(0)) // 강아지가 떠오르기 시작한 뒤 하체 힘으로 일어난다
      await W.tween(1.3 * k, (t, e) => this.liftTo(e), K.ease.inOut)
      await W.wait(0.3 * k)
      this.showGuides(false)

      onStage('hold') // 품에 안김
      dog.setMood('calm').lookAt(null)
      this.fx && this.fx.emote(dog.emoteAnchor, 'love')
      this.sfx.chime()
      return true
    }

    // ⑤ 달래기: 안은 채로 몸을 좌우로 천천히 흔들고 등을 토닥인다. sec초 뒤에 멈춘다(그동안 강아지는 점점 편안해진다)
    async soothe(sec = 3, { mood = 'warm' } = {}) {
      const { human, dog, W } = this
      if (!dog.held) return
      human.soothe = true
      human.setMood(mood).lookAt(dog.head)
      const ep = W.epoch
      await W.tween(0.6, (t) => (this.pat = t))
      dog.setMood('calm')
      await W.wait(Math.max(0, sec - 1.2) * 0.5)
      if (ep !== W.epoch || !dog.held || !human.soothe) return // 그사이 내려놓았으면 그만둔다
      dog.setMood('sleepy') // 귀가 눕고 눈이 스르르 감긴다
      this.fx && this.fx.emote(dog.emoteAnchor, 'comfy', { particles: false, size: 0.26 })
      await W.wait(Math.max(0, sec - 1.2) * 0.5)
      if (!dog.held || !human.soothe) return
      await W.tween(0.6, (t) => (this.pat = 1 - t))
      human.soothe = false
    }

    async putDown({ slow = 1 } = {}) {
      const { human, dog, W } = this
      const k = 1 / slow
      human.soothe = false
      this.pat = 0
      human.setCrouch(0.7)
      W.tween(0.7 * k, (t, e) => this.liftTo(1 - e * 0.6)) // 내려가며 강아지를 다시 바닥 쪽으로 눕힌다
      await W.wait(0.7 * k)
      await dog.release(W.scene, 0.9 * k)
      this.wrap = 0
      dog.setPose('stand', 'happy')
      human.releaseArms()
      human.setCrouch(0)
      human.setPose('idle')
      await W.wait(0.5 * k)
    }

    /* ---------- 수동 진행(실습용): 진행도 e로 직접 끌어올린다 ---------- */
    beginLift(side = this.side) {
      this.side = side
      this.heldTo = this.heldLocal(side)
      this.dog.holdOn(this.human.holdSocket) // attach: 월드 자세 유지
      this.dog.setPose('cuddle', 'calm') // 마주 안긴 포즈로 크로스페이드
      this.wrap = 0
      return this
    }
    liftTo(e) {
      e = K.clamp(e, 0, 1)
      this.dog.holdBlend(this.heldTo, e)
      this.wrap = K.clamp((e - 0.25) / 0.6, 0, 1) // 들어 올리는 도중에 손이 등·엉덩이 아래로 옮겨 간다
      return this
    }
    cancelLift() {
      this.wrap = 0
      this.human.soothe = false
      return this.dog.release(this.W.scene, 0.6).then(() => this.dog.setPose('stand', 'calm'))
    }
  }

  HG.LiftingController = LiftingController
})()
