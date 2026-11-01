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

    /* ---------- 무대 초기화 ---------- */
    function stage(loc = 'house') {
      W.setLocation(loc)
      fx.clearEmotes()
      gLeash.detach()
      ;[trainer, guardian, guest].forEach((h) => h.show(false).setPose('idle').setMood('normal'))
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
        at(guardian, 0.1, -4.6, Math.PI).setPose('hug').setMood('concern')
        dog.place(0.1, -4.0, Math.PI).setPose('sit', 'anxious')
        dog.lookAt(guardian.head)
        emo('anxious')
        await wait(1.8)
        guardian.setPose('idle')
        guardian.faceTo(V(0, -7))
        await door(true, 0.8)
        await guardian.walkTo([V(0, -5.6), V(0, -7.4)], { max: 1 })
        guardian.show(false)
        await door(false, 0.8)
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
          guardian.setPose('hug').setMood('warm')
          await guardian.walkTo(V(dp.x + 0.3, dp.z + 0.3), { max: 0.6 })
          dog.setPose('rear', 'excited')
          emo('love', { particles: false })
          loop(0.5, (n) => dog.setPose(n % 2 ? 'rear' : 'stand', 'excited'), 6)
        } else if (r === 'ignore') {
          dog.setPose('alert', 'curious')
          await guardian.walkTo(V(gp.x - 1.6, gp.z + 1.2), { max: 1 })
          emo('curious')
        } else {
          guardian.setPose('hug').setMood('warm')
          dog.setPose('stand', 'excited')
          await wait(1.2)
          guardian.setPose('scold').setMood('serious')
          dog.setPose('sit', 'anxious')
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

    // 훈련사가 강아지와 목표물 사이로 미끄러지듯 끼어들어 몸으로 막는다
    async function trainerBlock() {
      const d = dog.root.position
      const spot = V(d.x * 0.5, Math.max(-5.75, d.z - 0.62))
      trainer.setPose('block').setMood('serious')
      sfx.whoosh()
      await trainer.slideTo(spot, 0.55, d)
      // 제지 순간: 파동 · 카메라 흔들림 · 줌 펀치
      sfx.block()
      fx.wave(d, { color: 0x8fd0ff })
      W.shake(0.045)
      W.punch(60, 70)
      // 강아지: 감속 → 뒷걸음질 → 귀를 내리고 → 앉기
      dog.lookAt(trainer.head)
      dog.setPose('stand', 'anxious')
      emo('anxious', { particles: false })
      await dog.moveTo(V(d.x * 0.8, d.z + 0.85), { max: 0.7, accel: 2, back: true })
      dog.setPose('sit', 'calm')
      await wait(0.5)
      emo('curious')
      trainer.setPose('palm').setMood('normal')
      await wait(0.9)
      dog.setMood('happy')
      emo('love')
      HG.sfx.chime()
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

    return { ACTS, stage, door, ring, doorReact, trainerBlock, trainerKneel, loop, emo, V }
  }

  HG.Director = Director
})()
