/* 3D 연출 감독: 배우(강아지·훈련사·보호자·손님·다른 강아지)를 무대에 세우고 움직인다.
   - 관찰 카메라 장면(act): data.js의 cctv[].act 이름과 같다
   - 현관 돌발 상황(doorReact), 훈련사 시범(trainerBlock / trainerKneel)
   모든 연출은 Promise를 돌려주며, world.reset() 뒤에는 이전 연출이 조용히 멈춘다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const V = (x, z) => new T.Vector3(x, 0, z)

  function Director(W, cast) {
    const { dog, trainer, guardian, guest, other, fx, gLeash } = cast
    const sfx = HG.sfx
    const wait = (s) => W.wait(s)
    const ep = () => W.epoch
    // 반복 연출(짖기 등)은 epoch가 바뀌면 멈춘다
    function loop(sec, fn, times = 99) {
      const e = ep()
      let n = 0
      const tick = () => {
        if (e !== ep() || n++ >= times) return
        fn(n)
        W.wait(sec).then(tick)
      }
      tick()
    }

    /* ---------- 현관문 ---------- */
    function door(open, dur = 1.1) {
      const h = W.doorHinge
      const from = h.rotation.y
      const to = open ? -1.72 : 0
      if (open) sfx.door()
      return W.tween(dur, (t, e) => { h.rotation.y = from + (to - from) * e }, HG.kit.ease.inOut).then(() => { if (!open) sfx.latch() })
    }
    function ring() {
      sfx.bell()
      const h = W.doorHinge
      return W.tween(0.7, (t) => { h.rotation.y = Math.sin(t * Math.PI * 10) * 0.012 * (1 - t) })
    }

    /* ---------- 배변 실수 자국 (노란 웅덩이: 천천히 번진다) ---------- */
    const puddles = []
    const PEN = V(-3.0, -4.0) // 배변패드 울타리 (world.js peePen, 오른쪽이 열려 있다)
    function puddle(x, z, size = 1) {
      const K = HG.kit
      const m = K.mesh(K.cyl(0.17 * size, 0.17 * size, 0.004, 22), K.toon(0xf0d468, { transparent: true, opacity: 0.72 }), { pos: [x, 0.016, z], cast: false })
      m.scale.set(0.2, 1, 0.2)
      W.house.add(m)
      puddles.push(m)
      W.tween(1.1, (t) => { const s = 0.2 + 0.8 * t; m.scale.set(s, 1, s * 0.82) })
      return m
    }
    function clearPuddles() { while (puddles.length) W.house.remove(puddles.pop()) }
    // 볼일 보는 자세: 냄새 맡고 → 빙그르 돌고 → 웅크려 앉는다
    async function squat(x, z, mood = 'calm', size = 1) {
      dog.setPose('sniff', 'curious')
      await wait(0.6)
      const y0 = dog.root.rotation.y
      await W.tween(0.7, (t) => { dog.root.rotation.y = y0 + t * Math.PI * 1.2; dog.yawT = dog.root.rotation.y })
      dog.setPose('crouch', mood)
      await wait(0.5)
      const back = dog.root.rotation.y
      puddle(x + Math.sin(back) * 0.18, z + Math.cos(back) * 0.18, size)
      await wait(1.0)
    }

    /* ---------- 무대 초기화 ---------- */
    function stage(loc = 'house') {
      W.setLocation(loc)
      clearPuddles()
      fx.clearEmotes()
      gLeash.detach()
      ;[trainer, guardian, guest].forEach((h) => { h.show(false).setPose('idle').setMood('normal').releaseArms().setCrouch(0).lookAt(null); h.soothe = false })
      other.root.visible = false
      other.stop()
      dog.stop().setPose('stand', 'calm').lookAt(null)
      if (dog.carry) dog.drop(W.house)
      W.toy.parent || W.house.add(W.toy)
      W.toy.position.set(0.2, 0, 1.2)
      W.slipper.parent !== W.house && W.house.add(W.slipper)
      W.slipper.position.set(-0.9, 0, -4.7)
      W.doorHinge.rotation.y = 0
    }

    const emo = (k, o) => fx.emote(dog.emoteAnchor, k, o)
    // 보호자가 강아지를 안아 올려 달래는 연출 (LiftingController: 옆으로 다가가기 → 무릎 굽히기 → 두 손 받치기 → 품에 안기)
    const lifter = (h = guardian) => new HG.LiftingController(W, h, dog, { fx, sfx })
    const at = (h, x, z, yaw = 0) => h.show(true).place(x, z, yaw)

    /* =========================================================
       관찰 카메라 장면
       ========================================================= */
    const ACTS = {
      async napRug() {
        stage()
        dog.place(-0.6, 0.6, 0.6).setPose('down', 'sleepy')
        emo('sleep', { dur: 2.5 })
      },
      async bellRush() {
        stage()
        dog.place(-0.4, 0.2, Math.PI).setPose('down', 'sleepy')
        await wait(0.6)
        ring()
        dog.setPose('alert', 'angry')
        emo('alert')
        await wait(0.4)
        dog.setPose('lunge', 'angry')
        await dog.moveTo([V(-0.1, -2.6), V(0, -5.25)], { max: 3.4, accel: 6, decel: 7 })
        dog.setPose('rear', 'angry')
        emo('angry')
        loop(0.8, () => dog.bark(2), 4)
      },
      async guestLunge() {
        stage()
        at(guardian, -0.9, -4.0, Math.PI * 0.9).setMood('concern')
        at(guest, 0, -7.2, 0)
        dog.place(-0.3, -2.8, Math.PI).setPose('alert', 'angry')
        ring()
        await wait(0.5)
        door(true)
        await guest.walkTo(V(0.15, -5.7), { max: 0.9 })
        dog.setPose('lunge', 'angry')
        await dog.moveTo([V(0.1, -4.6), V(0.2, -5.15)], { max: 3.2, accel: 7 })
        dog.setPose('rear', 'angry')
        dog.lookAt(guest.head)
        emo('angry')
        guest.setPose('palm').setMood('concern')
        loop(0.7, () => dog.bark(2, 1.05), 4)
      },
      async stareGuest() {
        stage()
        at(guest, -4.2, 0.2, Math.PI / 2).setPose('sit')
        at(guardian, -4.2, 1.15, Math.PI / 2).setPose('sit').setMood('concern')
        dog.place(-2.0, 1.8, -Math.PI / 2 - 0.4).setPose('alert', 'guard')
        dog.lookAt(guest.head)
        emo('angry', { dur: 2.2 })
        await wait(1.5)
        dog.growl()
      },
      async leashExcite() {
        stage()
        at(guardian, 0.5, -4.4, -Math.PI * 0.8).setPose('leash').setMood('concern')
        dog.place(-0.2, -3.7, Math.PI * 0.85).setPose('rear', 'excited')
        gLeash.attach(() => guardian.grip.getWorldPosition(new T.Vector3()), () => dog.collarWorld(), 1.6)
        emo('alert')
        loop(0.45, (n) => { dog.setPose(n % 2 ? 'rear' : 'stand', 'excited'); if (n % 3 === 0) dog.bark(1, 1.2) }, 14)
      },
      async walkPull() {
        stage('park')
        const a0 = Math.PI / 2 + 0.55
        const gp = W.trackPoint(a0)
        at(guardian, gp.x, gp.z, -Math.PI).setPose('pulled').setMood('concern')
        const dp = W.trackPoint(a0 - 0.2)
        dog.place(dp.x, dp.z, -Math.PI / 2).setPose('lunge', 'excited')
        gLeash.attach(() => guardian.grip.getWorldPosition(new T.Vector3()), () => dog.collarWorld(), 2.0)
        const arc = (from, to, off = 0) => { const pts = []; for (let i = 1; i <= 6; i++) pts.push(W.trackPoint(from + ((to - from) * i) / 6, off)); return pts }
        dog.moveTo(arc(a0 - 0.2, a0 - 1.1, 0.25), { max: 1.15, accel: 3 })
        await wait(0.15)
        await guardian.walkTo(arc(a0, a0 - 0.9), { max: 1.15, accel: 3 })
      },
      async otherFar() {
        stage('park')
        const a = Math.PI / 2 - 0.1
        const gp = W.trackPoint(a + 0.17)
        at(guardian, gp.x, gp.z, -Math.PI).setPose('leash').setMood('normal')
        const dp = W.trackPoint(a, 0.2)
        dog.place(dp.x, dp.z, -Math.PI / 2 + 0.5).setPose('alert', 'guard')
        gLeash.attach(() => guardian.grip.getWorldPosition(new T.Vector3()), () => dog.collarWorld(), 2.0)
        const op = W.trackPoint(a - 0.75, -0.3)
        other.root.visible = true
        other.place(op.x, op.z, Math.PI / 2).setPose('stand', 'happy')
        dog.lookAt(other.head)
        emo('alert')
        other.moveTo(W.trackPoint(a - 0.45, -0.4), { max: 0.7 })
      },
      async otherLunge() {
        stage('park')
        const a = Math.PI / 2 - 0.1
        const gp = W.trackPoint(a + 0.17)
        at(guardian, gp.x, gp.z, -Math.PI).setPose('leash').setMood('concern')
        const dp = W.trackPoint(a, 0.2)
        dog.place(dp.x, dp.z, -Math.PI / 2 + 0.5).setPose('alert', 'angry')
        gLeash.attach(() => guardian.grip.getWorldPosition(new T.Vector3()), () => dog.collarWorld(), 1.9)
        other.root.visible = true
        const op = W.trackPoint(a - 0.4, -0.5)
        other.place(op.x, op.z, Math.PI / 2).setPose('stand', 'anxious')
        dog.lookAt(other.head)
        await wait(0.3)
        dog.setPose('lunge', 'angry')
        guardian.setPose('pulled')
        await dog.moveTo(W.trackPoint(a - 0.13, 0.1), { max: 2.8, accel: 8 })
        dog.setPose('rear', 'angry')
        emo('angry')
        loop(0.6, () => dog.bark(3), 4)
        other.moveTo(W.trackPoint(a - 0.6, -0.8), { max: 1.6, back: true })
      },
      async followGuardian() {
        stage()
        at(guardian, -2.0, 2.8, 0)
        dog.place(-2.4, 1.8, 0).setPose('stand', 'anxious')
        dog.lookAt(guardian.head)
        emo('anxious')
        const route = [V(-3.4, 3.0), V(-1.5, 0.2), V(0.3, -2.6), V(-1.5, 1.6)]
        for (const p of route) {
          const g = guardian.walkTo(p, { max: 1.1 })
          await wait(0.35)
          dog.moveTo(V(p.x + 0.7, p.z + 0.5), { max: 1.2 })
          await g
        }
      },
      async bigGoodbye() {
        stage()
        at(guardian, 0.1, -4.7, 0).setMood('concern')
        dog.place(0.15, -3.9, Math.PI).setPose('sit', 'anxious')
        dog.lookAt(guardian.head)
        emo('anxious')
        await wait(0.6)
        // "금방 올게, 미안해~" — 안아 올려 한참 달래 준다
        const lc = lifter()
        await lc.pickUp({ side: 'left' })
        await lc.soothe(3.2, { mood: 'concern' })
        await lc.putDown()
        dog.setPose('sit', 'anxious').lookAt(guardian.head)
        emo('anxious', { particles: false })
        // 손잡이를 잡고 문을 열고 나가며, 돌아서서 한 번 더 손을 흔든다
        await exitDoor(guardian, { wave: true })
        dog.setPose('alert', 'anxious')
        dog.lookAt(null)
        dog.moveTo(V(0.05, -5.1), { max: 1.6 })
      },
      async howlDoor() {
        stage()
        dog.place(0.05, -5.15, Math.PI).setPose('howl', 'anxious')
        emo('anxious', { dur: 2.4 })
        sfx.howl()
        loop(2.2, () => sfx.howl(), 2)
      },
      async kennelRefuse() {
        stage()
        dog.place(2.4, 2.4, Math.PI / 2).setPose('stand', 'anxious')
        emo('anxious')
        await dog.moveTo(V(2.95, 2.8), { max: 0.8 })
        await wait(0.4)
        await dog.moveTo(V(2.3, 2.2), { max: 0.9, back: true })
        await dog.moveTo([V(0, 1.6), V(-3.75, 1.25)], { max: 1.6 })
        dog.faceTo(V(-4.6, 1.25))
        dog.setPose('crouch', 'angry')
        loop(0.3, (n) => { dog.head.rotation.y = 0; dog.cur && (dog.cur.hz = (n % 2 ? 0.4 : -0.4)) }, 12)
      },
      async eatGuard() {
        stage()
        dog.place(-1.25, 2.85, 0).setPose('eat', 'calm')
        at(guardian, -3.6, 1.6, Math.PI / 2)
        await wait(0.5)
        guardian.walkTo([V(-2.0, 2.2), V(0.4, 2.0)], { max: 0.8 })
        await wait(1.2)
        dog.setPose('crouch', 'guard')
        emo('angry')
        dog.growl()
      },
      async growlReach() {
        stage()
        dog.place(-1.25, 2.85, 0).setPose('crouch', 'guard')
        at(guardian, -1.05, 2.0, 0.1).setPose('reach').setMood('concern')
        dog.lookAt(guardian.head)
        await wait(0.3)
        emo('angry')
        dog.growl()
        loop(1.3, () => dog.growl(), 2)
      },
      async snapToy() {
        stage()
        dog.place(-0.4, 0.8, 0.4).setPose('down', 'guard')
        dog.hold(W.toy)
        at(guardian, 0.1, 1.6, Math.PI + 0.4).setPose('reach')
        dog.lookAt(guardian.head)
        await wait(0.8)
        dog.setPose('lunge', 'angry')
        dog.bark(1, 0.9)
        emo('angry')
        await wait(0.35)
        dog.setPose('crouch', 'guard')
        guardian.setPose('idle').setMood('concern')
        guardian.walkTo(V(0.6, 2.3), { max: 1.4, back: true })
      },
      async bondIgnore() {
        stage()
        at(guardian, -4.2, 0.6, Math.PI / 2).setPose('phone')
        dog.place(0.6, 1.4, -Math.PI / 2)
        dog.hold(W.toy)
        dog.setPose('stand', 'happy')
        await dog.moveTo(V(-3.2, 0.8), { max: 1.2, face: V(-4.2, 0.6) })
        dog.setPose('sit', 'curious')
        dog.lookAt(guardian.head)
        emo('curious')
        await wait(2.2)
        dog.drop(W.house)
        dog.setPose('down', 'sleepy')
        dog.lookAt(null)
      },
      /* ----- 점핑 ----- */
      async homeJump() {
        stage()
        at(guardian, 0, -7.2, 0).setMood('normal')
        dog.place(0.1, -4.2, Math.PI).setPose('sit', 'curious')
        await wait(0.5)
        sfx.latch() // 도어락 소리
        door(true, 0.9)
        dog.setPose('alert', 'excited')
        emo('alert')
        await guardian.walkTo(V(0.05, -5.45), { max: 0.9 })
        guardian.faceTo(V(0, -3))
        dog.setPose('lunge', 'excited')
        await dog.moveTo(V(0.1, -4.85), { max: 2.6, accel: 7, face: guardian.root.position })
        dog.lookAt(guardian.head)
        emo('love', { particles: false })
        guardian.setMood('concern')
        loop(0.42, (n) => { dog.setPose(n % 2 ? 'rear' : 'stand', 'excited'); if (n % 3 === 0) sfx.whine() }, 12)
      },
      async jumpGuest() {
        stage()
        at(guest, -4.2, 0.2, Math.PI / 2).setPose('sit').setMood('normal')
        at(guardian, -4.2, 1.15, Math.PI / 2).setPose('sit').setMood('concern')
        dog.place(-1.6, 0.4, -Math.PI / 2).setPose('stand', 'excited')
        await dog.moveTo(V(-3.5, 0.25), { max: 2.2, face: V(-4.2, 0.2) })
        dog.lookAt(guest.head)
        guest.setMood('concern')
        emo('alert')
        loop(0.45, (n) => { dog.setPose(n % 2 ? 'rear' : 'stand', 'excited'); if (n % 4 === 1) dog.bark(1, 1.2) }, 12)
      },
      /* ----- 소리 경계 짖음 ----- */
      async hallNoise() {
        stage()
        dog.place(-0.6, 0.6, 0.6).setPose('down', 'sleepy')
        await wait(0.8)
        loop(0.35, () => sfx.step(), 5) // 복도 발소리
        await wait(0.6)
        dog.setPose('alert', 'angry').faceTo(V(0, -6))
        emo('alert')
        await wait(0.7)
        sfx.chime() // 엘리베이터 도착음
        dog.bark(1)
        dog.setPose('lunge', 'angry')
        await dog.moveTo([V(0.2, -1.8), V(0.1, -4.6)], { max: 3, accel: 6 })
        dog.setPose('rear', 'angry')
        emo('angry')
        loop(0.75, () => dog.bark(2), 4)
      },
      async doorBark() {
        stage()
        dog.place(0.05, -5.1, Math.PI).setPose('rear', 'angry')
        at(guardian, -1.6, 0.4, Math.PI * 0.9).setMood('concern')
        emo('angry')
        loop(0.7, (n) => { dog.bark(2); dog.setPose(n % 2 ? 'rear' : 'alert', 'angry') }, 6)
        await wait(3.6)
        sfx.bell() // 경비실 인터폰
        await guardian.walkTo(V(-0.6, -3.9), { max: 1.2 })
      },
      /* ----- 입질 놀이 ----- */
      async playBite() {
        stage()
        dog.place(-0.5, 0.7, 0.9).setPose('stand', 'excited')
        at(guardian, 0.1, 1.45, Math.PI + 0.67).setPose('kneelPet').setMood('warm')
        dog.lookAt(guardian.arms[1].hand)
        await wait(0.9)
        dog.setPose('lunge', 'excited')
        dog.bark(1, 1.3)
        emo('alert')
        loop(0.4, (n) => { dog.setPose(n % 2 ? 'lunge' : 'stand', 'excited'); dog.barkT = 0.2 }, 8) // 소리 없이 앙앙 무는 입
        await wait(2.0)
        guardian.setPose('idle').setMood('concern') // "아야!" 하고 일어선다
      },
      async chaseFeet() {
        stage()
        at(guardian, -2.6, 2.4, Math.PI / 2).setMood('concern')
        dog.place(-1.6, 1.4, 0).setPose('stand', 'excited')
        const g = guardian.walkTo([V(-0.6, 2.2), V(1.4, 1.2), V(2.0, -1.2)], { max: 1.0 })
        await wait(0.3)
        dog.setPose('lunge', 'excited')
        emo('alert')
        // 걸어가는 발 뒤꿈치를 계속 쫓아간다
        loop(0.35, (n) => {
          const q = guardian.root.position, yaw = guardian.root.rotation.y
          dog.moveTo(V(q.x - Math.sin(yaw) * 0.45, q.z - Math.cos(yaw) * 0.45), { max: 1.7, accel: 6 })
          dog.barkT = 0.2
          if (n % 3 === 0) dog.bark(1, 1.3)
        }, 14)
        await g
        emo('angry', { particles: false })
      },
      /* ----- 배변 실수 · 마킹 ----- */
      // 볼일 신호: 바닥 냄새를 맡으며 빙빙 돈다 (보호자는 못 봤다)
      async sniffCircle() {
        stage()
        at(guardian, -4.2, 0.6, Math.PI / 2).setPose('phone')
        dog.place(0.6, 1.6, Math.PI).setPose('sniff', 'curious')
        await dog.moveTo([V(0.0, 0.9), V(-0.9, 1.3), V(-0.4, 2.0), V(0.4, 1.4)], { max: 0.7 })
        emo('curious')
        const y0 = dog.root.rotation.y
        await W.tween(1.2, (t) => { dog.root.rotation.y = y0 + t * Math.PI * 2; dog.yawT = dog.root.rotation.y })
        dog.setPose('sniff', 'curious')
      },
      // 패드 울타리 바로 옆, 현관 복도 바닥에 실수한다
      async pottyMiss() {
        stage()
        dog.place(-0.6, 0.6, Math.PI).setPose('stand', 'calm')
        await dog.moveTo([V(-1.2, -2.0), V(-1.95, -3.2)], { max: 1.1 })
        await squat(-1.95, -3.2, 'anxious')
        dog.setPose('stand', 'anxious')
        emo('anxious')
        await dog.moveTo(V(-0.9, -1.4), { max: 1.4 })
        dog.setPose('down', 'anxious')
      },
      // 손님 신발 냄새를 맡고 신발장 앞에 마킹한다
      async markShoes() {
        stage()
        W.slipper.position.set(0.7, 0, -5.05)
        dog.place(0.2, -3.2, Math.PI).setPose('stand', 'curious')
        await dog.moveTo(V(0.62, -4.7), { max: 0.9, face: V(0.7, -5.05) })
        dog.setPose('sniff', 'curious')
        emo('curious')
        await wait(1.0)
        dog.setPose('crouch', 'calm')
        await wait(0.4)
        puddle(0.72, -5.0, 0.8)
        await wait(0.9)
        dog.setPose('stand', 'happy')
        await dog.moveTo(V(-0.2, -3.0), { max: 1.2 })
      },
      // 보호자 대처 장면 (문제·대처 방식마다 다르다)
      async response(beat, S) {
        const r = beat.response
        const loc = beat.cam === 'park' ? 'park' : 'house'
        stage(loc)
        let dp, gp, yaw
        if (loc === 'park') { dp = W.trackPoint(Math.PI / 2, 0.2); gp = W.trackPoint(Math.PI / 2 + 0.1); yaw = -Math.PI }
        else if (beat.cam === 'entry') { dp = V(0.1, -4.9); gp = V(-0.5, -3.9); yaw = Math.PI * 0.85 }
        else { dp = S.dog.problem === 'guard' ? V(-1.25, 2.85) : V(-0.5, 0.7); gp = V(dp.x + 0.6, dp.z - 0.9); yaw = -0.6 }
        dog.place(dp.x, dp.z, yaw + Math.PI)
        at(guardian, gp.x, gp.z, yaw)
        if (loc === 'park') gLeash.attach(() => guardian.grip.getWorldPosition(new T.Vector3()), () => dog.collarWorld(), 1.5)
        guardian.faceTo(dp)
        dog.lookAt(guardian.head)
        if (r === 'scold') {
          guardian.setPose('scold').setMood('serious')
          dog.setPose(S.dog.problem === 'guard' ? 'crouch' : 'sit', S.dog.problem === 'guard' ? 'guard' : 'anxious')
          emo(S.dog.problem === 'guard' ? 'angry' : 'anxious')
          if (S.dog.problem === 'guard') dog.growl()
        } else if (r === 'soothe') {
          if (S.dog.problem === 'guard') {
            // 밥그릇을 지키는 강아지는 안아 올리지 않는다: 놀라서 물러나며 "알았어, 알았어" 달랜다
            guardian.setPose('palm').setMood('concern')
            dog.setPose('crouch', 'guard')
            emo('angry')
            dog.growl()
            const away = V(gp.x + (gp.x - dp.x) * 0.9, gp.z + (gp.z - dp.z) * 0.9)
            await guardian.walkTo(away, { max: 0.6, back: true, face: dp })
            guardian.setPose('idle')
          } else {
            // 흥분한 강아지를 번쩍 안아 올려 "괜찮아, 괜찮아" 하며 흔들어 달랜다
            guardian.setMood('warm')
            dog.setPose('rear', 'excited')
            emo('alert', { particles: false })
            const lc = lifter()
            await lc.pickUp({ side: 'left' })
            emo('love', { particles: false })
            await lc.soothe(4.5)
          }
        } else if (r === 'ignore') {
          dog.setPose('alert', 'curious')
          await guardian.walkTo(V(gp.x - 1.6, gp.z + 1.2), { max: 1 })
          emo('curious')
        } else if (S.dog.problem === 'guard') {
          guardian.setPose('reach').setMood('warm')
          dog.setPose('crouch', 'guard')
          await wait(1.2)
          guardian.setPose('scold').setMood('serious')
          dog.growl()
          emo('angry')
        } else {
          // 처음엔 안아 올려 달래다가, 결국 내려놓고 소리를 지른다
          guardian.setMood('warm')
          dog.setPose('stand', 'excited')
          const lc = lifter()
          await lc.pickUp({ side: 'left', slow: 1.3 })
          await lc.soothe(1.6)
          await lc.putDown({ slow: 1.3 })
          guardian.faceTo(dog.root.position)
          guardian.setPose('scold').setMood('serious')
          dog.setPose('sit', 'anxious').lookAt(guardian.head)
          emo('anxious')
        }
      },
    }

    /* =========================================================
       방문 솔루션: 현관 돌발 상황과 훈련사 시범
       ========================================================= */
    const P = () => W.player.pos
    async function doorReact(kind) {
      const toward = V(0.1, -5.65)
      if (kind === 'barkCharge') {
        dog.setPose('lunge', 'angry')
        emo('angry')
        await dog.moveTo(toward, { max: 3.3, accel: 7, decel: 8 })
        dog.setPose('rear', 'angry').lookAt(trainer.head)
        loop(0.7, () => dog.bark(2), 3)
      } else if (kind === 'dashOut') {
        dog.setPose('lunge', 'excited')
        emo('alert')
        await dog.moveTo([V(0.15, -5.2), V(0.1, -5.8)], { max: 3.6, accel: 8, decel: 9 })
        dog.setPose('rear', 'excited')
        dog.bark(1, 1.2)
      } else if (kind === 'jumpGreet') {
        dog.setPose('lunge', 'excited')
        const near = V(P().x + 0.05, P().z - 0.65)
        await dog.moveTo(near, { max: 2.6, accel: 7, face: P() })
        dog.setPose('rear', 'excited').lookAt(W.fpCam)
        emo('love', { particles: false })
        W.shake(0.03)
        HG.sfx.whine()
        await wait(0.9)
        dog.lookAt(trainer.head)
        await dog.moveTo(toward, { max: 2.4, accel: 6 })
        dog.setPose('rear', 'excited')
        emo('alert')
      } else if (kind === 'nipPants') {
        // 훈련사 바짓단에 달려들어 앙앙 문다
        dog.setPose('lunge', 'excited')
        emo('alert')
        await dog.moveTo(V(0.1, -5.7), { max: 2.8, accel: 7, face: trainer.root.position })
        dog.lookAt(trainer.root)
        loop(0.32, (n) => { dog.setPose(n % 2 ? 'lunge' : 'crouch', 'excited'); dog.barkT = 0.2; if (n % 3 === 0) dog.bark(1, 1.25) }, 10)
      } else if (kind === 'excitePee') {
        // 반가움에 달려와 몸을 낮추더니 현관 매트에 오줌을 지린다 (흥분성 배뇨)
        dog.setPose('lunge', 'excited')
        emo('alert')
        await dog.moveTo(V(0.1, -5.25), { max: 2.6, accel: 7, face: trainer.root.position })
        dog.lookAt(trainer.head)
        for (let i = 0; i < 3; i++) { dog.setPose(i % 2 ? 'stand' : 'rear', 'excited'); await wait(0.4) }
        dog.setPose('crouch', 'excited')
        HG.sfx.whine()
        puddle(0.1, -5.0, 0.9)
        await wait(0.6)
      } else if (kind === 'guardSlipper') {
        dog.hold(W.slipper)
        dog.setPose('crouch', 'guard').lookAt(trainer.head)
        await dog.moveTo(V(0.2, -5.0), { max: 1.2 })
        dog.faceTo(trainer.root.position)
        dog.setPose('crouch', 'guard')
        emo('angry')
        dog.growl()
      }
    }

    /* ---------- 사람 동선: 강아지를 피해 돌아가기 ---------- */
    // from→to 직선이 강아지(c) 곁 clear 안쪽을 지나면, 강아지 반대편으로 비켜 가는 경유점 두 개를 넣는다
    function detour(from, to, c, clear) {
      const ab = new T.Vector3(to.x - from.x, 0, to.z - from.z)
      const L = ab.length()
      if (L < 1e-3) return [V(to.x, to.z)]
      const u = ab.divideScalar(L)
      const t = (c.x - from.x) * u.x + (c.z - from.z) * u.z
      if (t <= -clear || t >= L + clear) return [V(to.x, to.z)]
      const px = from.x + u.x * HG.kit.clamp(t, 0, L), pz = from.z + u.z * HG.kit.clamp(t, 0, L)
      if (Math.hypot(c.x - px, c.z - pz) >= clear) return [V(to.x, to.z)]
      const n = V(-u.z, u.x)
      const side = (c.x - from.x) * n.x + (c.z - from.z) * n.z > 0 ? -1 : 1 // 강아지가 있는 쪽의 반대편
      const w = (k) => V(c.x + n.x * side * clear + u.x * k, c.z + n.z * side * clear + u.z * k)
      return [w(-clear * 0.6), w(clear * 0.6), V(to.x, to.z)]
    }
    function around(h, pts, { clear = 0.85, avoid = dog } = {}) {
      const c = avoid.root.position
      const out = []
      let from = h.root.position
      for (const p of pts) { out.push(...detour(from, p, c, clear)); from = p }
      return out
    }
    // 강아지 곁을 지나가는 동안에는 속도를 늦추고 강아지를 바라본다 (조심조심)
    function careful(h, pts, { max = 1.0, slow = 0.55, near = 1.3, face, clear = 0.85 } = {}) {
      const e = ep()
      const off = W.add(() => {
        if (e !== ep()) return off() // 초기화되면 걷기 Promise가 풀리지 않으므로 여기서 정리한다
        const d = h.root.position.distanceTo(dog.root.position)
        if (h.move) h.move.max = d < near ? slow : max
        h.lookAt(d < near + 0.4 && dog.root.visible ? dog.head : null)
      })
      return h.walkTo(around(h, pts, { clear }), { max, face }).then(() => { off(); h.lookAt(null) })
    }

    /* ---------- 현관문을 손으로 열고 나간다 ----------
       ① 손잡이 앞(문짝이 쓸고 가는 자리 바로 옆)에 서서 ② 오른손으로 손잡이를 잡고 ③ 당겨 열며 반걸음 물러선 뒤
       ④ 문틈으로 정면을 보고 걸어 나가 ⑤ 돌아서서 인사하고 바깥 손잡이를 잡아 문을 닫는다 */
    const KNOB_IN = new T.Vector3(0.86, 0.98, 0.1)
    const KNOB_OUT = new T.Vector3(0.86, 0.98, -0.12)
    const knobAt = (local) => (o) => W.doorHinge.localToWorld(o.copy(local))
    async function exitDoor(h, { wave = true, bye } = {}) {
      h.setPose('idle')
      await careful(h, [V(0.55, -4.35), V(0.36, -5.62)], { max: 0.95, face: V(0.36, -6.4) })
      h.faceTo(V(0.3, -6.4))
      await wait(0.25)
      h.reachTo(1, knobAt(KNOB_IN)) // 오른손으로 손잡이를 잡는다
      await wait(0.55)
      sfx.latch()
      const opening = door(true, 1.25)
      await wait(0.2)
      await h.walkTo(V(0.66, -5.08), { max: 0.55, back: true, face: V(0.2, -6.2) }) // 문을 당기며 반걸음 물러선다
      h.reachTo(1, null)
      await opening
      await h.walkTo([V(0.2, -5.62), V(0.05, -6.35), V(0, -6.85)], { max: 0.9 }) // 문틈으로 정면을 보고 나간다
      h.faceTo(V(0, -4))
      await wait(0.45)
      if (wave) { h.setPose('palm').setMood('warm'); if (bye) await bye(); else await wait(0.9); h.setPose('idle') }
      h.reachTo(1, knobAt(KNOB_OUT)) // 바깥 손잡이를 잡고 닫는다
      await wait(0.4)
      await door(false, 1.0)
      h.reachTo(1, null)
      h.show(false)
    }

    // 훈련사가 현관 문턱에서 강아지 정면에 똑바로 서서 몸으로 막고, 앞으로 걸어 들어가며 공간을 되찾는다.
    // (등을 보이거나 뒷걸음질로 들어오지 않는다 — 몸의 정면이 늘 강아지를 향한다)
    async function trainerBlock() {
      const d = dog.root.position.clone()
      const x = HG.kit.clamp(d.x * 0.6, -0.25, 0.25)
      // ① 강아지 정면 0.7m, 문턱 바깥쪽에 정자세로 선다
      const spot = V(x, Math.min(-5.9, d.z - 0.7))
      trainer.setPose('block').setMood('serious')
      trainer.faceTo(d)
      sfx.whoosh()
      await trainer.slideTo(spot, 0.5, d)
      // 제지 순간: 파동 · 카메라 흔들림 · 줌 펀치
      sfx.block()
      fx.wave(d, { color: 0x8fd0ff })
      W.shake(0.045)
      W.punch(60, 70)
      // ② 강아지: 감속 → 귀를 내리고 → 뒷걸음질. 훈련사는 정면을 본 채 앞으로 걸어 들어가며 공간을 차지한다
      dog.lookAt(trainer.head)
      dog.setPose('stand', 'anxious')
      emo('anxious', { particles: false })
      const back = V(d.x * 0.8, Math.max(d.z + 0.95, -4.75))
      const dogBack = dog.moveTo(back, { max: 0.7, accel: 2, back: true })
      await wait(0.25)
      await trainer.walkTo(V(x, Math.min(back.z - 0.85, -5.3)), { max: 0.6, accel: 2, face: back })
      trainer.faceTo(back)
      await dogBack
      dog.setPose('sit', 'calm')
      await wait(0.5)
      emo('curious')
      trainer.setPose('palm').setMood('normal')
      await wait(0.9)
      dog.setMood('happy')
      emo('love')
      HG.sfx.chime()
    }

    // 무관심 인사: 문턱에 들어선 뒤 몸을 옆으로 돌리고 시선을 거둔다. 강아지가 스스로 앉으면 그때 차분히 인사한다
    async function trainerTurn() {
      const d = dog.root.position.clone()
      trainer.setPose('idle').setMood('normal')
      await trainer.walkTo(V(0, Math.min(-6.2, d.z - 0.75)), { max: 0.7, face: d })
      const tz = trainer.root.position.z
      trainer.faceTo(V(3, tz))
      trainer.lookAt(new T.Vector3(3, 1.7, tz - 1.5))
      sfx.whoosh()
      dog.lookAt(trainer.head)
      for (let i = 0; i < 4; i++) { dog.setPose(i % 2 ? 'stand' : 'rear', 'excited'); await wait(0.45) }
      dog.setPose('stand', 'curious')
      emo('curious')
      await wait(0.6)
      dog.setPose('sit', 'calm')
      await wait(0.5)
      trainer.lookAt(dog.head).faceTo(dog.root.position)
      trainer.setPose('kneelPet').setMood('warm')
      await wait(1.0)
      dog.setMood('happy')
      emo('love')
      HG.sfx.chime()
      trainer.setPose('idle').lookAt(null)
    }

    // 놀이 중단 + 장난감 바꿔 주기: 움직임을 멈췄다가, 무릎을 굽혀 물어도 되는 장난감을 굴려 준다
    async function trainerToy() {
      const d = dog.root.position.clone()
      trainer.setPose('idle').setMood('serious').faceTo(d)
      await wait(0.9)
      dog.setPose('stand', 'curious')
      emo('curious')
      await trainer.walkTo(V(d.x - 0.35, d.z - 0.7), { max: 0.7, face: d })
      trainer.setPose('kneel').setMood('warm')
      await wait(0.5)
      const toy = W.toy
      W.house.add(toy)
      const from = trainer.root.position.clone().setY(0.6)
      const to = V(d.x + 0.35, d.z + 0.2)
      HG.sfx.pop()
      await W.tween(0.55, (t) => { toy.position.lerpVectors(from, to, t); toy.position.y = from.y * (1 - t) + Math.sin(t * Math.PI) * 0.35 })
      toy.position.y = 0
      dog.setPose('sniff', 'happy')
      await dog.moveTo(V(to.x, to.z - 0.15), { max: 1 })
      dog.hold(toy)
      dog.setPose('down', 'happy')
      emo('love')
      HG.sfx.chime()
      trainer.setPose('idle')
    }

    async function trainerKneel() {
      const d = dog.root.position
      await trainer.walkTo(V(d.x - 0.5, d.z - 0.55), { max: 0.8, face: d })
      trainer.setPose('kneel').setMood('warm')
      await wait(0.6)
      // 간식을 포물선으로 굴려 준다
      const treat = HG.kit.mesh(HG.kit.capsule(0.015, 0.05, 3, 8), HG.kit.toon(0xe9b86e), { rot: [0, 0, Math.PI / 2] })
      W.scene.add(treat)
      const from = trainer.root.position.clone().setY(0.6)
      const to = V(d.x + 0.45, d.z + 0.25).setY(0.03)
      HG.sfx.pop()
      await W.tween(0.6, (t) => { treat.position.lerpVectors(from, to, t); treat.position.y = from.y * (1 - t) + 0.03 + Math.sin(t * Math.PI) * 0.4 })
      dog.drop(W.house)
      dog.setPose('sniff', 'curious')
      emo('curious')
      await dog.moveTo(V(to.x, to.z - 0.15), { max: 1 })
      W.scene.remove(treat)
      HG.sfx.crunch()
      dog.setPose('sit', 'happy')
      emo('love')
      HG.sfx.chime()
    }

    return { ACTS, stage, door, ring, doorReact, trainerBlock, trainerKneel, trainerTurn, trainerToy, exitDoor, careful, around, loop, emo, V, puddle, clearPuddles, squat, PEN }
  }

  HG.Director = Director
})()
