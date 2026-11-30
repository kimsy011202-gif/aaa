/* 오프닝 프롤로그 시네마틱: "문제 행동 → 훈련사의 솔루션 → 달라진 모습".
   첫 접속 때 한 번만 ① 현관 장면을 짧게 보여 준다(기본). 아래 ②~④는 ?scene=이름 으로 볼 수 있는 개발용 장면.
   ① 현관 돌진 → 보디블로킹 → 차분히 앉기
   ② 소하로 산책길 타견 흥분 → 거리 두기 + 눈 맞춤 칭찬 → 느슨한 J자 줄로 함께 걷기
   ③ 귀가 점핑 → 몸 돌려 기다리기(무관심 인사) → 스스로 앉으면 인사
   ④ 거실: 보호자가 강아지를 안아 올려 토닥이고, 훈련사가 지켜본다

   배우·연출은 director.js(ACTS · trainerBlock · door)와 LiftingController를 그대로 쓰고,
   이 파일은 전용 시네마 카메라(천천히 미끄러지는 돌리 + 부드러운 시선 추적)와 막 순서만 맡는다.
   intro.js가 play(caption)/stop()만 부른다. 건너뛰면 stop()이 장면을 원래대로 되돌린다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit

  HG.Prologue = function (W, cast, DR, { restore }) {
    const { dog, trainer, guardian, other, fx, gLeash } = cast
    const sfx = HG.sfx
    const V = (x, z) => new T.Vector3(x, 0, z)
    const V3 = (x, y, z) => new T.Vector3(x, y, z)

    const cam = new T.PerspectiveCamera(46, 1, 0.05, 140)
    W.scene.add(cam)
    let tok = 0
    let shot = null
    const look = new T.Vector3(), lookT = new T.Vector3()
    // 돌리 숏: from → to 로 dur초 동안 천천히 미끄러지고, 시선은 대상(살아 있는 좌표)을 부드럽게 따라간다
    W.add((dt) => {
      if (!shot || W.active !== cam) return
      shot.t += dt
      cam.position.lerpVectors(shot.from, shot.to, K.ease.inOut(Math.min(1, shot.t / shot.dur)))
      shot.at(lookT)
      look.lerp(lookT, 1 - Math.exp(-3 * dt))
      cam.lookAt(look)
    })
    function frame(from, to, dur, at) {
      shot = { from, to, dur, t: 0, at }
      at(look)
      cam.position.copy(from)
      cam.lookAt(look)
    }
    const dogAt = (y = 0.45) => (o) => o.copy(dog.root.position).setY(y)
    const fit = () => {
      const c = W.renderer.domElement
      cam.aspect = (c.clientWidth || innerWidth) / (c.clientHeight || innerHeight)
      cam.fov = cam.aspect < 1 ? 62 : 46 // 세로 화면은 더 넓게
      cam.updateProjectionMatrix()
    }
    window.addEventListener('resize', fit)
    const emo = (k, o) => fx.emote(dog.emoteAnchor, k, o)
    const wait = (s) => W.wait(s)

    /* ① 현관 돌진 → 보디블로킹 */
    async function door(cap) {
      DR.stage('house')
      W.setDay(1)
      frame(V3(1.45, 1.6, 0.9), V3(0.9, 1.4, -1.7), 12, dogAt(0.55))
      cap('bad', '😣 띵동! 초인종만 울리면', '현관으로 돌진해 짖어요')
      await DR.ACTS.bellRush()
      await wait(1.4)
      trainer.show(true).place(0, -7.3, 0).setMood('warm')
      cap('good', '🛡 훈련사의 솔루션', '문 앞을 몸으로 막아 공간을 지켜 주면…')
      await DR.door(true, 0.9)
      await DR.trainerBlock()
      cap('good', '✨ 달라진 모습', '짖지 않고 차분히 앉아 기다려요')
      await wait(1.8)
    }

    /* ② 산책길 타견 흥분 → 거리 두기 · 눈 맞춤 */
    async function walk(cap) {
      const a = Math.PI / 2 - 0.1
      const P = W.PARK
      frame(V3(P.x - 4.6, 1.6, P.z + 12.5), V3(P.x - 2.6, 1.45, P.z + 12.4), 12, dogAt(0.5))
      cap('bad', '😣 산책길에서 다른 강아지를 보면', '짖으며 달려들어요')
      await DR.ACTS.otherLunge()
      await wait(2.4)
      cap('good', '🦮 훈련사의 솔루션', '거리를 벌리고, 나를 보면 바로 칭찬!')
      const tp = W.trackPoint(a + 0.06, -1.15)
      trainer.show(true).place(tp.x, tp.z, 0).faceTo(dog.root.position, true).setPose('clicker').setMood('warm')
      other.moveTo(W.trackPoint(a - 1.3, -0.9), { max: 1.0 })
      guardian.setPose('leash').setMood('normal')
      gLeash.length = 2.4 // 느슨한 J자
      dog.setPose('stand', 'calm').lookAt(null)
      await wait(0.9)
      dog.setPose('sit', 'happy').lookAt(guardian.head)
      emo('look', { particles: false })
      sfx.tick()
      await wait(0.9)
      emo('love')
      cap('good', '✨ 달라진 모습', '느슨한 J자 줄로 나란히 걸어요')
      trainer.setPose('idle')
      dog.setPose('stand', 'happy')
      guardian.walkTo(W.trackPoint(a - 0.55), { max: 0.9 })
      dog.moveTo(W.trackPoint(a - 0.6, 0.25), { max: 0.9 })
      await wait(2.6)
    }

    /* ③ 귀가 점핑 → 무관심 인사 */
    async function jump(cap) {
      frame(V3(1.6, 1.6, -1.8), V3(1.2, 1.45, -2.45), 11, dogAt(0.7))
      cap('bad', '😣 보호자가 집에 오면', '펄쩍펄쩍 뛰어올라 매달려요')
      await DR.ACTS.homeJump()
      await wait(2.3)
      W.reset() // 점핑 반복을 멈춘다 (진행 중인 연출 루프만 끊고 카메라는 그대로)
      cap('good', '🙅 훈련사의 솔루션', '말·눈 맞춤·손길 없이, 몸을 돌려 기다리면…')
      trainer.show(true).place(-0.95, -3.7, 0).faceTo(guardian.root.position, true).setMood('warm')
      guardian.setPose('idle').faceTo(V(3, -5.45))
      guardian.lookAt(V3(3, 1.6, -6))
      dog.lookAt(guardian.head)
      for (let i = 0; i < 3; i++) { dog.setPose(i % 2 ? 'stand' : 'rear', 'excited'); await wait(0.45) }
      dog.setPose('stand', 'curious')
      emo('curious')
      await wait(0.6)
      dog.setPose('sit', 'calm')
      await wait(0.6)
      guardian.lookAt(dog.head).faceTo(dog.root.position)
      guardian.setPose('kneelPet').setMood('warm')
      dog.setMood('happy')
      emo('love')
      sfx.chime()
      cap('good', '✨ 달라진 모습', '스스로 앉으면, 그때 반갑게 인사해요')
      await wait(2.2)
    }

    /* ④ 해피엔딩: 품에 안아 달래기 */
    async function hug(cap) {
      DR.stage('house')
      dog.place(-0.45, 0.6, 0.7).setPose('sit', 'happy')
      guardian.show(true).place(0.55, 1.55, Math.PI + 0.55).setMood('warm')
      trainer.show(true).place(-1.9, 2.4, 0).faceTo(V(-0.2, 1.0), true).setMood('warm')
      frame(V3(2.1, 1.35, 3.0), V3(1.3, 1.3, 2.35), 10, (o) => o.copy(guardian.root.position).setY(1.05))
      cap('', '우리 강아지 행복하개?', '당신의 행동 하나가 강아지의 세상을 바꿉니다')
      const lc = new HG.LiftingController(W, guardian, dog, { fx, sfx })
      await lc.pickUp({ side: 'left' })
      lc.soothe(6)
      await wait(3.2)
      cap('', '', '')
      await wait(0.6)
    }

    return {
      async play(cap) {
        const my = ++tok
        fit()
        W.active = cam
        // 첫 접속 인트로는 짧게: ① 현관 돌진 → 보디블로킹 → 차분히 앉기, 한 장면(약 15초)만 보여 준다.
        // 나머지 장면은 개발용으로 남겨 둔다: ?scene=walk 처럼 주면 그 장면부터 끝까지 재생
        const from = new URLSearchParams(location.search).get('scene')
        const all = [door, walk, jump, hug]
        const at = all.findIndex((f) => f.name === from)
        for (const scene of at >= 0 ? all.slice(at) : [door]) {
          if (my !== tok) return false
          await scene(cap)
        }
        return my === tok
      },
      // 건너뛰기·종료: 진행 중인 연출을 끊고(world.reset) 타이틀용 장면으로 되돌린다
      stop() {
        tok++
        shot = null
        if (W.active === cam) W.active = W.fpCam
        restore()
      },
    }
  }
})()
