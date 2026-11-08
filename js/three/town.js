/* 소하동 동네 장소 (오픈 월드 확장): 자유 교감의 🗺 동네 지도에서 골라 이동한다
   - 반려견 놀이터(dogpark) : 울타리 친 잔디밭, 벤치, 허들·터널, 다른 강아지 두 마리 → 놀이 신호 읽기 · 이리 와(리콜)
   - 동물병원(vet)          : 진료실, 체중계, 진료대, 수의사 → 진료대 둔감화(한 단계씩)
   - 엘리베이터 홀(hall)     : 우리 집 8층 복도 → 이웃과 마주치기 펫티켓
   실제 가게·병원 이름은 쓰지 않는다(가상의 장소). 소하로 산책길(park)은 street.js가 맡는다.
   장소는 서로 멀리 떨어진 좌표에 짓고 world.setLocation(id)이 하늘·안개·해를, world.zones가 걸을 수 있는 구역을 맡는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit
  const { mesh, group, toon, box, cyl, sphere, cone, torus } = K
  const V = (x, z) => new T.Vector3(x, 0, z)

  const DOGPARK = new T.Vector3(0, 0, 420)
  const VET = new T.Vector3(0, 0, -420)

  function sign(text, w, h, bg, fg) {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = Math.round((512 * h) / w)
    const g = c.getContext('2d')
    g.fillStyle = bg
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = fg
    g.font = `bold ${Math.round(c.height * 0.5)}px 'Jua', 'Malgun Gothic', sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, c.width / 2, c.height / 2)
    const t = new T.CanvasTexture(c)
    return K.basic(0xffffff, { map: t })
  }

  function buildDogpark(W) {
    const root = group({ name: 'dogpark', pos: [DOGPARK.x, 0, DOGPARK.z] })
    W.scene.add(root)
    mesh(box(60, 0.1, 60), toon(0x9ccf78), { pos: [0, -0.06, 0], parent: root, cast: false }) // 바깥 잔디
    mesh(box(22, 0.02, 16), toon(0x8cc466), { pos: [0, 0.0, 0], parent: root, cast: false }) // 놀이터 잔디
    mesh(box(3, 0.03, 16), toon(0xd8c39a), { pos: [-12.6, 0.0, 0], parent: root, cast: false }) // 산책로
    // 울타리
    const post = toon(0x8a6a4a), rail = toon(0xb08a5e)
    const fence = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 1.6))
      for (let i = 0; i <= n; i++) mesh(cyl(0.05, 0.05, 1.0, 8), post, { pos: [x0 + ((x1 - x0) * i) / n, 0.5, z0 + ((z1 - z0) * i) / n], parent: root })
      const a = Math.atan2(x1 - x0, z1 - z0)
      ;[0.35, 0.8].forEach((y) => mesh(box(0.05, 0.06, len), rail, { pos: [(x0 + x1) / 2, y, (z0 + z1) / 2], rot: [0, a, 0], parent: root }))
    }
    fence(-11, -8, 11, -8); fence(11, -8, 11, 8); fence(-11, 8, 11, 8); fence(-11, -8, -11, -1.2); fence(-11, 1.2, -11, 8)
    mesh(box(0.12, 2.2, 0.12), post, { pos: [-11, 1.1, -1.2], parent: root }); mesh(box(0.12, 2.2, 0.12), post, { pos: [-11, 1.1, 1.2], parent: root })
    mesh(box(0.1, 0.5, 2.6), sign('반려견 놀이터', 2.6, 0.5, '#2f7d4a', '#ffffff'), { pos: [-11, 2.05, 0], rot: [0, Math.PI / 2, 0], parent: root })
    // 벤치 · 허들 · 터널 · 음수대 · 배변봉투함
    const bench = (x, z, a) => {
      const b = group({ pos: [x, 0, z], rot: [0, a, 0], parent: root })
      mesh(box(1.6, 0.08, 0.45), toon(0xc58a52), { pos: [0, 0.45, 0], parent: b })
      mesh(box(1.6, 0.4, 0.06), toon(0xc58a52), { pos: [0, 0.7, -0.2], parent: b })
      ;[-0.7, 0.7].forEach((sx) => mesh(box(0.08, 0.45, 0.4), toon(0x55504a), { pos: [sx, 0.22, 0], parent: b }))
    }
    bench(-6, 7.2, Math.PI); bench(2, 7.2, Math.PI); bench(10.2, 2, -Math.PI / 2)
    ;[[3, -3], [6, -3]].forEach(([x, z]) => {
      ;[-0.5, 0.5].forEach((sz) => mesh(cyl(0.04, 0.04, 0.7, 8), toon(0xffffff), { pos: [x, 0.35, z + sz], parent: root }))
      mesh(cyl(0.03, 0.03, 1.0, 8), toon(0xe24a3a), { pos: [x, 0.45, z], rot: [Math.PI / 2, 0, 0], parent: root })
    })
    mesh(cyl(0.45, 0.45, 2.4, 18, 1, true), toon(0x3c8fd8, { side: T.DoubleSide }), { pos: [-3, 0.45, -4.6], rot: [0, 0, Math.PI / 2], parent: root })
    mesh(cyl(0.12, 0.16, 0.9, 10), toon(0x9aa3ab), { pos: [8.6, 0.45, 6.4], parent: root })
    mesh(box(0.35, 0.5, 0.25), toon(0x2f7d4a), { pos: [-10.3, 0.8, 2.2], parent: root })
    // 나무 (계절 색이 바뀐다)
    ;[[-8, -6], [8.5, -6.3], [-8.6, 5.8], [12.5, 5], [-14, -8], [14, -9], [0, 10.5], [-5, -10]].forEach(([x, z], i) => {
      const t = group({ pos: [x, 0, z], parent: root })
      mesh(cyl(0.14, 0.2, 2.0, 10), toon(0x7d5b3e), { pos: [0, 1.0, 0], parent: t })
      const c = [0x6fb35a, 0x7cc46b, 0x62a850][i % 3]
      const a = mesh(sphere(1.3, 14, 10), toon(c), { pos: [0, 2.9, 0], scale: [1, 0.85, 1], parent: t })
      const b = mesh(sphere(0.9, 12, 8), toon(c), { pos: [0.7, 2.4, 0.3], parent: t })
      W.foliage.push({ kind: 'zelkova', base: c, meshes: [a, b] })
    })
    // 뒤쪽 아파트 (소하동 분위기)
    ;[[-18, -22, 15], [-6, -24, 18], [7, -23, 15], [19, -21, 12]].forEach(([x, z, f]) => {
      mesh(box(9, f * 2.8, 5), toon(0xf1ece2), { pos: [x, (f * 2.8) / 2, z], parent: root, cast: false })
      mesh(box(9.05, 1.2, 5.05), toon(0x6d8fb3), { pos: [x, f * 2.8 - 0.6, z], parent: root, cast: false })
    })
    W.placeSky.dogpark = { bg: 0xbfe6fb, fog: 0xd6effb, near: 30, far: 90, sun: [DOGPARK.x + 10, 16, DOGPARK.z + 12], at: [DOGPARK.x, 0, DOGPARK.z] }
    W.zones.dogpark = { x0: DOGPARK.x - 10.9, x1: DOGPARK.x + 10.9, z0: DOGPARK.z - 7.9, z1: DOGPARK.z + 7.9, obst: [[DOGPARK.x - 4.3, DOGPARK.x - 1.7, DOGPARK.z - 5.1, DOGPARK.z - 4.1], [DOGPARK.x + 9.9, DOGPARK.x + 10.6, DOGPARK.z + 1.1, DOGPARK.z + 2.9]] }
    return root
  }

  function buildVet(W) {
    const root = group({ name: 'vet', pos: [VET.x, 0, VET.z] })
    W.scene.add(root)
    const wall = toon(0xeef4f6), floor = toon(0xdfe7ea)
    mesh(box(8, 0.1, 6), floor, { pos: [0, -0.05, 0], parent: root, cast: false })
    ;[[0, -3, 8, 0.1], [0, 3, 8, 0.1], [-4, 0, 0.1, 6], [4, 0, 0.1, 6]].forEach(([x, z, w, d]) => mesh(box(w, 2.8, d), wall, { pos: [x, 1.4, z], parent: root, cast: false }))
    mesh(box(8, 0.1, 6), toon(0xffffff), { pos: [0, 2.85, 0], parent: root, cast: false })
    mesh(box(7.9, 0.12, 0.02), toon(0x5fb3a8), { pos: [0, 1.0, -2.94], parent: root }) // 벽 띠
    mesh(box(2.2, 0.5, 0.05), sign('🐾 진료실', 2.2, 0.5, '#5fb3a8', '#ffffff'), { pos: [0, 2.2, -2.93], parent: root })
    // 진료대 · 체중계 · 약장 · 의자 · 포스터
    const table = group({ pos: [0.9, 0, -1.2], parent: root })
    mesh(box(1.3, 0.06, 0.7), toon(0xc9d2d8), { pos: [0, 0.82, 0], parent: table })
    mesh(cyl(0.08, 0.12, 0.8, 10), toon(0x9aa3ab), { pos: [0, 0.4, 0], parent: table })
    mesh(box(0.9, 0.04, 0.6), toon(0x4aa0d8), { pos: [-1.9, 0.02, 0.4], parent: root }) // 바닥 체중계
    // 체중계 화면: 강아지가 올라가면 숫자가 바뀐다 (W.vetScale(텍스트))
    const sc = document.createElement('canvas')
    sc.width = 256; sc.height = 184
    const sTex = new T.CanvasTexture(sc)
    W.vetScale = (text) => {
      const g = sc.getContext('2d')
      g.fillStyle = '#11181f'; g.fillRect(0, 0, sc.width, sc.height)
      g.fillStyle = '#7dffb0'
      g.font = "bold 72px 'Jua', 'Malgun Gothic', sans-serif"
      g.textAlign = 'center'; g.textBaseline = 'middle'
      g.fillText(text, sc.width / 2, sc.height / 2)
      sTex.needsUpdate = true
    }
    W.vetScale('0.0kg')
    mesh(box(0.25, 0.18, 0.05), K.basic(0xffffff, { map: sTex }), { pos: [-1.9, 0.12, 0.08], rot: [-0.6, 0, 0], parent: root })
    mesh(box(1.6, 1.9, 0.5), toon(0xf7f8fa), { pos: [-2.9, 0.95, -2.6], parent: root })
    mesh(box(1.4, 0.04, 0.45), toon(0xb8c4cc), { pos: [-2.9, 1.2, -2.38], parent: root })
    mesh(box(1.0, 0.7, 0.03), sign('예방접종 안내', 1.0, 0.7, '#fff6e3', '#5a3a22'), { pos: [3.95, 1.6, -0.6], rot: [0, -Math.PI / 2, 0], parent: root })
    mesh(box(0.5, 0.45, 0.5), toon(0x6d8fb3), { pos: [3.3, 0.22, 2.2], parent: root })
    W.placeSky.vet = { bg: 0xeef4f6, fog: 0xeef4f6, near: 12, far: 30, sun: [VET.x + 2, 10, VET.z + 3], at: [VET.x, 0, VET.z] }
    W.zones.vet = { x0: VET.x - 3.9, x1: VET.x + 3.9, z0: VET.z - 2.9, z1: VET.z + 2.9, obst: [[VET.x + 0.2, VET.x + 1.6, VET.z - 1.6, VET.z - 0.8], [VET.x - 3.7, VET.x - 2.1, VET.z - 2.9, VET.z - 2.3]] }
    return root
  }

  HG.Town = function (W, cast, ctx) {
    const { dog, fx, other, guest, leash, hands } = cast
    const { U, R, F, esc, hold, save, fun, player } = ctx
    const sfx = HG.sfx
    W.placeSky = W.placeSky || {}
    W.zones = W.zones || {}
    const dp = buildDogpark(W)
    const vt = buildVet(W)
    const pals = [new HG.Dog(W, { breed: 'poodle' }), new HG.Dog(W, { breed: 'corgi' })]
    pals.forEach((d) => { d.root.visible = false })
    const vet = new HG.Human(W, 'vet')
    vet.show(false)
    const emo = (d, k, o) => fx.emote(d.emoteAnchor, k, o)
    const wait = (s) => hold(W.wait(s))
    const D = (x, z) => V(DOGPARK.x + x, DOGPARK.z + z)
    const Vt = (x, z) => V(VET.x + x, VET.z + z)
    const sk = document.getElementById('skill')

    // 놀이터 친구들은 한가할 때 잔디밭을 이리저리 돌아다닌다
    let roam = true
    W.add((dt) => {
      if (W.location !== 'dogpark' || !roam) return
      pals.forEach((d, i) => {
        if (d.move) return
        d.wanderT = (d.wanderT || 0) - dt
        if (d.wanderT > 0) return
        d.wanderT = 2 + ((i * 1.7 + W.time) % 3)
        const a = W.time * 0.7 + i * 2.1
        const p = D(Math.cos(a) * (3 + i * 2), Math.sin(a * 1.3) * 3.5)
        d.setPose(i ? 'sniff' : 'stand', 'happy')
        d.moveTo(p, { max: 1.1 + i * 0.4 }).then(() => d.setPose('sit', 'calm'))
      })
    })

    const PLACES = [
      { id: 'house', icon: '🏠', label: '우리 집 거실', sub: '소하휴먼시아 3단지 802호' },
      { id: 'hall', icon: '🛗', label: '엘리베이터 홀', sub: '8층 복도 · 이웃 펫티켓' },
      { id: 'park', icon: '🚶', label: '소하로 산책길', sub: '상가 거리 · 펫티켓 미션' },
      { id: 'dogpark', icon: '🌳', label: '동네 반려견 놀이터', sub: '놀이 신호 읽기 · 이리 와!' },
      { id: 'vet', icon: '🏥', label: '동네 동물병원', sub: '진료대 둔감화 연습' },
    ]

    function enter(id) {
      leave()
      if (id === 'dogpark') {
        W.setLocation('dogpark')
        W.placePlayer(D(-9, 0), new T.Vector3(DOGPARK.x, 0.6, DOGPARK.z))
        dog.place(DOGPARK.x - 8.3, DOGPARK.z + 0.6, Math.PI / 2).setPose('stand', 'excited')
        pals.forEach((d, i) => { d.root.visible = true; d.place(DOGPARK.x + 2 + i * 3, DOGPARK.z - 1 + i * 2, -Math.PI / 2).setPose('stand', 'happy') })
        hands.setPose('rest')
      } else if (id === 'vet') {
        W.setLocation('vet')
        W.placePlayer(Vt(-1.6, 2.0), new T.Vector3(VET.x + 0.9, 0.8, VET.z - 1.2))
        dog.place(VET.x - 0.9, VET.z + 1.2, Math.PI).setPose('sit', 'anxious')
        vet.show(true).place(VET.x + 2.0, VET.z - 1.3, -Math.PI / 2).setPose('idle').setMood('warm')
        hands.setPose('leash')
        leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 1.6)
      } else if (id === 'hall') {
        W.setLocation('house')
        W.doorHinge.rotation.y = -1.72
        W.placePlayer(V(0.6, -8.2), new T.Vector3(-1.0, 1.2, -9.9))
        dog.place(-0.1, -8.0, Math.PI).setPose('sit', 'calm')
        hands.setPose('leash')
        leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 1.6)
      }
    }
    function leave() {
      pals.forEach((d) => { d.stop(); d.root.visible = false })
      vet.show(false)
      guest.show(false)
      roam = true
    }

    // 지금 장소에서 할 수 있는 활동 (자유 교감 독에 버튼으로 붙는다)
    const ACTIONS = {
      dogpark: [{ id: 'playread', icon: '🐕', label: '놀이 신호 읽기', small: '놀이 vs 과열' }, { id: 'recall', icon: '📣', label: '이리 와!', small: '놀다가 부르기' }],
      vet: [{ id: 'vetcare', icon: '🩺', label: '진료대 연습', small: '한 단계씩' }],
      hall: [{ id: 'neighbor', icon: '🛗', label: '이웃 만나기', small: '엘리베이터 펫티켓' }],
    }

    /* ---------- 놀이 신호 읽기 ---------- */
    const PLAYS = [
      {
        id: 'good', title: '두 강아지가 서로 쫓고 쫓기며 놀아요',
        stage: async () => {
          const [a, b] = pals
          a.setPose('bow', 'excited'); b.setPose('bow', 'excited'); emo(a, '🎵', { particles: false })
          await wait(0.8)
          a.moveTo(D(4, 2), { max: 2.4 }); await hold(b.moveTo(D(3.4, 1.6), { max: 2.2 }))
          b.setPose('sit', 'happy'); a.setPose('stand', 'happy'); await wait(0.5) // 잠깐 쉬기
          b.moveTo(D(0, -1), { max: 2.4 }); await hold(a.moveTo(D(0.6, -0.6), { max: 2.2 })) // 역할 바꾸기
        },
        ok: 'keep',
        tip: '플레이 바우로 시작해서 쫓는 쪽·쫓기는 쪽이 번갈아 바뀌고, 중간중간 스스로 쉬어요. 건강한 놀이예요. 그대로 즐기게 두고 지켜봐 주세요.',
      },
      {
        id: 'hot', title: '한 강아지가 계속 올라타고, 다른 강아지는 꼬리를 말고 피하려 해요',
        stage: async () => {
          const [a, b] = pals
          b.setPose('crouch', 'anxious'); emo(b, 'anxious')
          a.setPose('rear', 'excited')
          for (let i = 0; i < 3; i++) { await hold(b.moveTo(D(1 + i, -2 + i * 0.4), { max: 1.8 })); a.moveTo(D(0.7 + i, -2 + i * 0.4), { max: 2.2 }); await wait(0.4) }
          b.setPose('crouch', 'anxious')
        },
        ok: 'break',
        tip: '한쪽만 계속 쫓고 올라타고, 상대는 꼬리를 말고 숨으려 하면 놀이가 과열된 거예요. 잠깐 불러서 떨어뜨리고 쉬게 해 주세요(타임아웃). 쉰 뒤 둘 다 다시 다가오면 놀아도 돼요.',
      },
      {
        id: 'ours', title: '우리 {name:이/가} 고개를 돌리는 강아지에게 자꾸 뛰어들어요',
        stage: async () => {
          const b = pals[1]
          b.setPose('sit', 'calm').lookAt(null)
          dog.setPose('stand', 'excited')
          await hold(dog.moveTo(D(1.2, 1.0), { max: 2.4 }))
          dog.setPose('rear', 'excited'); b.lookAt(new T.Vector3(DOGPARK.x - 5, 0.4, DOGPARK.z + 6)); b.yawn(); emo(b, 'yawn', { particles: false })
          await wait(1.2)
        },
        ok: 'call',
        tip: '상대가 고개를 돌리고 하품하는 건 "지금은 싫어"라는 신호예요. 우리 강아지를 불러서 떨어뜨리고, 오면 칭찬해 주세요. 놀이는 서로 원할 때만!',
      },
    ]
    async function playread() {
      roam = false
      pals.forEach((d) => d.stop())
      let score = 0
      for (const p of PLAYS) {
        pals[0].place(DOGPARK.x + 1, DOGPARK.z + 0.5, -Math.PI / 2)
        pals[1].place(DOGPARK.x + 2.2, DOGPARK.z + 0.5, Math.PI / 2)
        if (p.id !== 'ours') dog.place(DOGPARK.x - 6.5, DOGPARK.z + 1.5, Math.PI / 2).setPose('sit', 'curious').lookAt(pals[0].head)
        W.placePlayer(D(-8, 0), new T.Vector3(DOGPARK.x + 1.5, 0.4, DOGPARK.z + 0.5))
        await p.stage()
        U.showLine({ who: 'sys', text: `🐕 ${p.title}. 어떻게 할까요?` }, { hold: true })
        const o = await U.choose([
          { id: 'keep', text: '건강한 놀이예요. 그대로 지켜본다', ok: p.ok === 'keep' },
          { id: 'break', text: '과열됐어요. 잠깐 불러서 떨어뜨리고 쉬게 한다', ok: p.ok === 'break' },
          { id: 'call', text: '우리 강아지를 불러 떨어뜨리고, 오면 칭찬한다', ok: p.ok === 'call' },
        ])
        U.hideDialog()
        const good = o.id === p.ok
        if (good) score++
        ;(good ? sfx.good : sfx.bad)()
        await U.say([{ who: 'sys', text: (good ? '⭕ ' : '❌ ') + p.tip }])
        U.hideDialog()
        pals.forEach((d) => { d.stop(); d.setPose('sit', 'calm') })
      }
      roam = true
      fun('playread')
      U.renderGauges(R.addGauges(ctx.getS(), { bond: score, stress: -score }))
      await U.say([{ who: 'sys', text: `🐕 놀이 신호 ${score}/${PLAYS.length}. ${score === PLAYS.length ? '완벽해요! 놀이와 과열을 구분하는 눈이 생겼어요.' : '플레이 바우·역할 바꾸기·스스로 쉬기는 좋은 놀이, 한쪽만 쫓고 꼬리 말기는 과열 신호예요.'}` }])
      U.hideDialog()
      return score
    }

    /* ---------- 이리 와! (놀다가 부르기) ---------- */
    async function recall() {
      await U.say([{ who: 'sys', text: '📣 놀이 중에 부르기: {name:이/가} 놀다가 잠깐 나를 쳐다볼 때(👀) 부르면 성공률이 높아요. 오면 크게 칭찬하고 다시 놀러 보내 주세요 — "부르면 놀이가 끝난다"가 되지 않게!' }])
      U.hideDialog()
      let hits = 0, open = false, pressed = false
      const kd = (e) => { if (!U.isField(e.target) && (e.key === 'c' || e.key === 'C' || e.key === ' ')) { e.preventDefault(); pressed = true } }
      const pd = (e) => { if (e.target.closest('[data-in=call]')) { e.preventDefault(); pressed = true } }
      document.addEventListener('keydown', kd)
      sk.addEventListener('pointerdown', pd)
      const draw = (msg) => {
        sk.hidden = false
        sk.innerHTML = `<div class="sk-title">📣 이리 와!</div><div class="sk-dots">${[0, 1, 2].map((i) => `<i class="${i < hits ? 'hit' : ''}"></i>`).join('')}</div><div class="sk-fb">${msg}</div><div class="sk-btns"><button type="button" class="big" data-in="call">📣 "${esc(F('{name}'))}, 이리 와!" <kbd>C</kbd></button></div>`
        sk.dataset.want = open ? 'click' : 'none'
      }
      for (let i = 0; i < 5 && hits < 3; i++) {
        dog.setPose('stand', 'excited').lookAt(null)
        draw('신나게 노는 중… 쳐다볼 때를 기다려요')
        await hold(dog.moveTo(D(2 + (i % 2) * 2, -1 + i), { max: 2.2 }))
        pressed = false
        await wait(0.4 + (i % 3) * 0.3)
        if (pressed) { draw('🙈 아직 놀이에 푹 빠져 있어요. 쳐다볼 때 불러요'); pressed = false; await wait(0.6); continue }
        dog.lookAt(W.fpCam).setPose('alert', 'curious'); emo(dog, 'look', { particles: false })
        open = true
        draw('👀 지금이에요!')
        const t0 = W.time
        await hold(new Promise((res) => { const off = W.add(() => { if (pressed || W.time - t0 > 1.0) { off(); res() } }) }))
        open = false
        if (pressed) {
          hits++
          sfx.chime()
          dog.setPose('stand', 'happy')
          await hold(dog.moveTo(V(W.player.pos.x + 0.7, W.player.pos.z), { max: 2.8, face: W.player.pos }))
          dog.setPose('sit', 'happy'); hands.setPose('treat'); sfx.crunch(); emo(dog, 'love')
          draw('⭐ 왔어요! 간식 주고 "가서 놀아!"')
          await wait(0.8)
          hands.setPose('rest')
        } else draw('놓쳤어요… 다시 놀이에 빠졌어요')
        pressed = false
        await wait(0.4)
      }
      document.removeEventListener('keydown', kd)
      sk.removeEventListener('pointerdown', pd)
      sk.hidden = true
      sk.innerHTML = ''
      sk.dataset.want = 'none'
      fun('recall')
      await U.say([{ who: 'sys', text: hits >= 3 ? '📣 3번 모두 불러왔어요! 부르면 좋은 일이 생긴다는 걸 배우고 있어요.' : `📣 ${hits}번 불러왔어요. 쳐다보는 순간을 놓치지 않는 게 핵심이에요.` }])
      U.hideDialog()
      return hits
    }

    /* ---------- 진료대 둔감화 ---------- */
    const VSTEPS = [
      { id: 'smell', icon: '👃', label: '진료실 냄새 맡기', go: async () => { dog.setPose('sniff', 'curious'); await hold(dog.moveTo(Vt(-0.4, 0.2), { max: 0.8 })) } },
      { id: 'scale', icon: '⚖️', label: '체중계에 올라가기', go: async () => { dog.setPose('stand', 'curious'); await hold(dog.moveTo(Vt(-1.9, 0.4), { max: 0.8 })); dog.setPose('sit', 'calm') } },
      { id: 'table', icon: '🛏', label: '진료대 위에 서기', go: async () => { dog.place(VET.x + 0.9, VET.z - 1.2, Math.PI / 2); dog.root.position.y = 0.86; dog.setPose('stand', 'anxious') } },
      { id: 'steth', icon: '🩺', label: '청진기 대 보기', go: async () => { vet.walkTo(Vt(1.6, -1.2), { max: 0.6 }); vet.lookAt(dog.head); await wait(0.6) } },
      { id: 'touch', icon: '🦻', label: '귀·발 만지기', go: async () => { vet.setPose('palm'); await wait(0.8) } },
    ]
    async function vetcare() {
      await U.say([{ who: 'vet', text: '안녕하세요! 오늘은 아프지 않은 날 놀러 오는 "기분 좋은 병원 방문" 연습이에요. 한 단계씩, {name:이/가} 편안할 때만 다음으로 가요.' }])
      U.hideDialog()
      const S = ctx.getS()
      const k = (HG.data.BREEDS[S.dog.breed] || {}).sens || 1
      let stress = 1.0 * k, done = 0, forced = false
      for (const st of VSTEPS) {
        const lv = R.ladderLevel(stress)
        U.showLine({ who: 'sys', text: `${st.icon} 다음 단계: ${st.label} · 지금 {name}: ${R.LADDER[lv].icon} ${R.LADDER[lv].label}` }, { hold: true })
        const o = await U.choose([
          { id: 'slow', ok: lv <= 2, text: '간식을 주며 천천히 다음 단계로' },
          { id: 'force', text: '빨리 끝내자, 번쩍 올려서 진행' },
          { id: 'stop', ok: lv >= 3, text: '불편해 보이니 오늘은 여기까지, 좋은 기억으로 마무리' },
        ])
        U.hideDialog()
        if (o.id === 'stop') break
        if (o.id === 'force') { forced = true; stress += 2.2 * k; sfx.bad(); emo(dog, 'anxious') } else { stress = Math.max(0, stress + 0.7 * k - 0.9); hands.setPose('treat'); sfx.crunch(); emo(dog, 'love', { particles: false }) }
        await st.go()
        const nl = R.ladderLevel(stress)
        if (nl === 1) dog.lick()
        if (nl === 2) dog.yawn()
        if (nl >= 3) { dog.setPose('crouch', 'anxious'); emo(dog, 'anxious') }
        done++
        await wait(0.6)
        if (nl >= 5) { await U.say([{ who: 'vet', text: '몸을 떨고 있어요. 오늘은 여기서 멈출게요. 억지로 하면 다음엔 병원 문 앞에서부터 무서워할 수 있어요.' }]); U.hideDialog(); break }
      }
      vet.setPose('idle').lookAt(null)
      dog.root.position.y = 0
      dog.place(VET.x - 0.9, VET.z + 1.2, Math.PI).setPose('sit', stress < 3 ? 'happy' : 'anxious')
      S.vet = { best: Math.max((S.vet && S.vet.best) || 0, done), last: done, calm: stress < 3 && !forced }
      save()
      fun('vetcare')
      await U.say([{ who: 'vet', text: forced ? '빨리 끝내려고 억지로 올리면 진료대가 무서운 곳이 돼요. 간식과 함께 한 단계씩 천천히 다시 해 봐요.' : `${done}단계까지 왔어요! ${stress < 3 ? '편안하게 잘 해냈어요. 이렇게 즐거운 방문이 쌓이면 진짜 진료 날도 훨씬 수월해요.' : '불편해할 때 멈춘 건 아주 잘한 선택이에요. 다음에 한 단계 앞에서 다시 시작해요.'}` }])
      U.hideDialog()
      return done
    }

    /* ---------- 엘리베이터 홀: 이웃 만나기 ---------- */
    async function neighbor() {
      guest.show(true)
      guest.place(-1.1, -9.6, 0).setMood('normal').setPose('idle')
      sfx.chime() // 엘리베이터 도착
      await hold(guest.walkTo(V(-0.9, -8.6), { max: 0.8 }))
      dog.setPose('stand', 'excited').lookAt(guest.head)
      const QS = [
        { text: '🛗 엘리베이터에서 이웃이 내려요. {name:이/가} 반가워서 다가가려 해요', options: [
          { ok: true, text: '줄을 짧게 잡고 강아지를 벽 쪽에 앉힌 뒤, 이웃이 먼저 지나가게 기다린다', tip: '강아지를 좋아하지 않거나 무서워하는 이웃도 있어요. 좁은 복도에선 강아지를 벽 쪽에 두고 먼저 지나가시게 하는 게 기본 펫티켓이에요.' },
          { text: '반가워하니 다가가서 인사하게 둔다', tip: '이웃이 원하는지 먼저 물어봐야 해요. 갑자기 다가오는 강아지는 아이나 어르신에게 위협이 될 수 있어요.' },
          { text: '"우리 애는 안 물어요~" 하고 그냥 지나간다', tip: '"안 물어요"보다 "잠시만요, 먼저 지나가세요"가 이웃을 배려하는 말이에요.' },
        ] },
        { text: '🛗 이제 엘리베이터를 타요. 안에 다른 사람이 있어요', options: [
          { ok: true, text: '강아지를 안거나 줄을 아주 짧게 잡고 구석에 서서, 이웃에게 양해를 구한다', tip: '엘리베이터처럼 좁은 곳에선 안거나 줄을 짧게! 문틈에 줄이 끼지 않게 꼭 조심해 주세요.' },
          { text: '줄을 길게 두고 강아지가 자유롭게 냄새 맡게 둔다', tip: '긴 줄은 문에 끼거나 다른 사람 발에 엉킬 수 있어 위험해요.' },
          { text: '사람이 있으니 다음 엘리베이터를 기다린다', ok: true, tip: '좋은 배려예요! 다음 엘리베이터를 기다리는 것도 훌륭한 선택이에요.' },
        ] },
      ]
      let score = 0
      for (const q of QS) {
        U.showLine({ who: 'sys', text: q.text }, { hold: true })
        const o = await U.choose(q.options)
        U.hideDialog()
        if (o.ok) { score++; sfx.good(); dog.setPose('sit', 'calm').lookAt(W.fpCam) } else sfx.bad()
        await U.say([{ who: 'sys', text: (o.ok ? '⭕ ' : '❌ ') + o.tip }])
        U.hideDialog()
        if (q === QS[0]) await hold(guest.walkTo(V(1.8, -7.0), { max: 0.9 }))
      }
      guest.show(false)
      fun('neighbor')
      await U.say([{ who: 'neighbor', text: score === QS.length ? '배려해 주셔서 고마워요. 강아지가 참 얌전하네요!' : '(이웃이 살짝 놀란 표정으로 지나갔어요…)' }])
      U.hideDialog()
      return score
    }

    return {
      PLACES, ACTIONS, enter, leave, pals, vet, DOGPARK, VET, setRoam: (v) => { roam = v },
      run: { playread, recall, vetcare, neighbor },
      label: (id) => (PLACES.find((p) => p.id === id) || {}).label,
    }
  }
  HG.Town.DOGPARK = DOGPARK
  HG.Town.VET = VET
})()
