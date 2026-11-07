/* 🚄 동네 기차역(가상) + 고속열차 객실: 반려견 동반 여행 모드의 무대
   - station : 승강장(노란 안전선·선로·열차 옆면·안내판·매표 창구·벤치)
   - train   : 열차 객실(좌석 두 줄·창문·짐 선반). 창밖 풍경(나무·전봇대·산)이 지나간다
   실제 역 이름·회사 로고는 쓰지 않는다. 좌표는 다른 장소와 멀리 떨어진 곳 (world.zones · placeSky) */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit
  const { mesh, group, toon, box, cyl, sphere, cone } = K

  const STATION = new T.Vector3(-420, 0, 0)
  const TRAIN = new T.Vector3(-420, 0, 60)

  function sign(text, w, h, bg, fg) {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = Math.max(32, Math.round((512 * h) / w))
    const g = c.getContext('2d')
    g.fillStyle = bg
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = fg
    g.font = `bold ${Math.round(c.height * 0.46)}px 'Jua', 'Malgun Gothic', sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, c.width / 2, c.height / 2)
    return K.basic(0xffffff, { map: new T.CanvasTexture(c) })
  }

  function buildStation(W) {
    const root = group({ name: 'station', pos: [STATION.x, 0, STATION.z] })
    W.scene.add(root)
    mesh(box(40, 0.1, 40), toon(0xa9b0b6), { pos: [0, -0.4, 0], parent: root, cast: false }) // 바닥(선로 쪽)
    mesh(box(26, 0.5, 6), toon(0xd9d6cf), { pos: [0, -0.2, 0], parent: root, cast: false }) // 승강장
    mesh(box(26, 0.02, 0.25), toon(0xf2c94c), { pos: [0, 0.06, 2.4], parent: root, cast: false }) // 노란 안전선
    mesh(box(26, 0.02, 0.05), toon(0x55606a), { pos: [0, 0.06, 2.75], parent: root, cast: false })
    // 선로
    ;[3.6, 5.0].forEach((z) => mesh(box(40, 0.08, 0.08), toon(0x6b6f74), { pos: [0, -0.3, z], parent: root, cast: false }))
    for (let x = -19; x <= 19; x += 1.2) mesh(box(0.25, 0.06, 2.2), toon(0x7a5c40), { pos: [x, -0.35, 4.3], parent: root, cast: false })
    // 열차 옆면 (흰 차체 + 파란 띠, 창문)
    const tr = group({ pos: [0, 0, 4.3], parent: root })
    mesh(box(22, 2.6, 2.8), toon(0xf4f6f8), { pos: [0, 1.15, 0], parent: tr })
    mesh(box(22.05, 0.25, 2.85), toon(0x2f5fa8), { pos: [0, 0.35, 0], parent: tr })
    mesh(box(22.05, 0.08, 2.85), toon(0xd8453a), { pos: [0, 0.55, 0], parent: tr })
    for (let x = -10; x <= 10; x += 1.6) mesh(box(1.1, 0.6, 0.05), toon(0x2c3e55), { pos: [x, 1.55, -1.42], parent: tr })
    ;[-6, 2.4].forEach((x) => mesh(box(1.0, 1.9, 0.06), toon(0xc9d2d8), { pos: [x, 0.95, -1.43], parent: tr })) // 출입문
    // 지붕 기둥 · 지붕
    for (let x = -11; x <= 11; x += 5.5) mesh(cyl(0.1, 0.1, 3.4, 10), toon(0x5a6672), { pos: [x, 1.7, -1.8], parent: root })
    mesh(box(26, 0.15, 4.4), toon(0x6d8fb3), { pos: [0, 3.45, -0.4], parent: root, cast: false })
    // 안내판 · 매표 창구 · 벤치 · 반려동물 안내 포스터
    mesh(box(3.2, 0.6, 0.06), sign('🚄 3번 승강장 · 고속열차', 3.2, 0.6, '#17324f', '#ffffff'), { pos: [0, 2.85, -1.0], parent: root })
    const booth = group({ pos: [-9.5, 0, -2.2], parent: root })
    mesh(box(2.4, 2.4, 1.2), toon(0xe8e2d6), { pos: [0, 1.2, 0], parent: booth })
    mesh(box(1.6, 0.7, 0.04), toon(0x9fd6f5), { pos: [0, 1.5, 0.61], parent: booth })
    mesh(box(2.0, 0.4, 0.05), sign('승차권 · 안내', 2.0, 0.4, '#2f5fa8', '#ffffff'), { pos: [0, 2.2, 0.62], parent: booth })
    const bench = (x) => {
      const b = group({ pos: [x, 0, -2.4], parent: root })
      mesh(box(1.8, 0.08, 0.45), toon(0x3c8fd8), { pos: [0, 0.45, 0], parent: b })
      mesh(box(1.8, 0.45, 0.06), toon(0x3c8fd8), { pos: [0, 0.72, -0.2], parent: b })
      ;[-0.75, 0.75].forEach((sx) => mesh(box(0.06, 0.45, 0.4), toon(0x55504a), { pos: [sx, 0.22, 0], parent: b }))
    }
    bench(-3); bench(5)
    mesh(box(0.9, 1.2, 0.04), sign('🐾 반려동물은 이동장에', 0.9, 1.2, '#fff6e3', '#5a3a22'), { pos: [8.5, 1.5, -2.7], parent: root })
    // 멀리 보이는 산·아파트
    ;[[-14, -16, 9], [0, -18, 12], [14, -16, 8]].forEach(([x, z, r]) => mesh(cone(r, r * 0.7, 6), toon(0x8cc9a0), { pos: [x, r * 0.35 - 0.4, z], parent: root, cast: false }))
    W.placeSky.station = { bg: 0xbfe0f5, fog: 0xd6ebf7, near: 25, far: 70, sun: [STATION.x + 8, 14, STATION.z - 6], at: [STATION.x, 0, STATION.z] }
    W.zones.station = { x0: STATION.x - 12.8, x1: STATION.x + 12.8, z0: STATION.z - 2.9, z1: STATION.z + 2.3, obst: [[STATION.x - 10.7, STATION.x - 8.3, STATION.z - 2.9, STATION.z - 1.5]] }
    return root
  }

  function buildTrain(W) {
    const root = group({ name: 'train', pos: [TRAIN.x, 0, TRAIN.z] })
    W.scene.add(root)
    const wall = toon(0xf2f2ee)
    mesh(box(3.0, 0.1, 12), toon(0x5d6670), { pos: [0, -0.05, 0], parent: root, cast: false })
    mesh(box(0.7, 0.02, 12), toon(0x8a3b3b), { pos: [0, 0.01, 0], parent: root, cast: false }) // 통로 카펫
    mesh(box(3.0, 0.1, 12), toon(0xfafafa), { pos: [0, 2.35, 0], parent: root, cast: false })
    ;[-1.5, 1.5].forEach((x) => {
      mesh(box(0.08, 0.9, 12), wall, { pos: [x, 0.45, 0], parent: root, cast: false })
      mesh(box(0.08, 0.55, 12), wall, { pos: [x, 2.05, 0], parent: root, cast: false })
      // 창틀 (사이사이 기둥)
      for (let z = -5.5; z <= 5.5; z += 1.1) mesh(box(0.09, 0.9, 0.12), wall, { pos: [x, 1.35, z], parent: root, cast: false })
      mesh(box(0.25, 0.06, 12), toon(0xc9cfd6), { pos: [x * 0.86, 1.95, 0], parent: root, cast: false }) // 짐 선반
    })
    ;[-6, 6].forEach((z) => mesh(box(3, 2.4, 0.1), wall, { pos: [0, 1.2, z], parent: root, cast: false }))
    mesh(box(1.2, 0.3, 0.05), sign('🐾 조용히 · 이동장 안에', 1.2, 0.3, '#17324f', '#ffffff'), { pos: [0, 2.0, -5.93], parent: root })
    // 좌석 두 줄 × 5
    const seat = (x, z) => {
      const s = group({ pos: [x, 0, z], parent: root })
      mesh(box(0.5, 0.12, 0.5), toon(0x2f5fa8), { pos: [0, 0.45, 0], parent: s })
      mesh(box(0.5, 0.7, 0.12), toon(0x2f5fa8), { pos: [0, 0.85, -0.22], rot: [-0.12, 0, 0], parent: s })
      mesh(box(0.42, 0.14, 0.06), toon(0xffffff), { pos: [0, 1.12, -0.27], parent: s })
      mesh(box(0.08, 0.4, 0.4), toon(0x55606a), { pos: [0, 0.2, 0], parent: s })
    }
    for (let z = -4.5; z <= 4.5; z += 1.5) { seat(-1.05, z); seat(-0.55, z); seat(0.55, z); seat(1.05, z) }
    // 창밖 풍경: 나무·전봇대가 뒤로 흘러간다
    const out = group({ parent: root })
    const ground = mesh(box(30, 0.05, 60), toon(0x9ccf78), { pos: [0, -0.6, 0], parent: root, cast: false })
    ground.userData.keep = true
    const items = []
    for (let i = 0; i < 24; i++) {
      const side = i % 2 ? 1 : -1
      const g = group({ pos: [side * (4 + (i % 5) * 1.3), 0, -24 + i * 2.1], parent: out })
      if (i % 3 === 0) mesh(cyl(0.06, 0.06, 3.5, 6), toon(0x7d6a56), { pos: [0, 1.4, 0], parent: g })
      else {
        mesh(cyl(0.12, 0.16, 1.4, 8), toon(0x7d5b3e), { pos: [0, 0.3, 0], parent: g })
        const c = [0x6fb35a, 0x7cc46b, 0x62a850][i % 3]
        const a = mesh(sphere(0.9, 10, 8), toon(c), { pos: [0, 1.6, 0], parent: g })
        W.foliage.push({ kind: 'zelkova', base: c, meshes: [a] })
      }
      items.push(g)
    }
    ;[-1, 1].forEach((side) => [0, 1, 2].forEach((k) => mesh(cone(6 + k * 2, 5 + k, 6), toon(0x86b98e), { pos: [side * (16 + k * 4), 1.5, -18 + k * 16], parent: out, cast: false })))
    W.add((dt) => {
      if (W.location !== 'train' || !W.trainMoving) return
      items.forEach((g) => { g.position.z += dt * 14; if (g.position.z > 26) g.position.z -= 50.4 })
    })
    W.placeSky.train = { bg: 0xbfe0f5, fog: 0xd6ebf7, near: 14, far: 45, sun: [TRAIN.x + 6, 12, TRAIN.z + 2], at: [TRAIN.x, 0, TRAIN.z] }
    W.zones.train = { x0: TRAIN.x - 0.35, x1: TRAIN.x + 0.35, z0: TRAIN.z - 5.8, z1: TRAIN.z + 5.8, obst: [] }
    return root
  }

  HG.Station = {
    STATION, TRAIN,
    build(W) {
      W.placeSky = W.placeSky || {}
      W.zones = W.zones || {}
      W.trainMoving = false
      return { station: buildStation(W), train: buildTrain(W) }
    },
  }
})()
