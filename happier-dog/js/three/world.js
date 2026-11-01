/* 3D 월드: 렌더러, 조명, 실내 가정집, 야외 산책로, 1인칭 카메라, 관찰 카메라 3대, 낮/밤, 업데이트 루프.
   좌표 단위는 미터, 위쪽이 +y.
   - 거실: x -5~5, z -4.8~4. 현관(신발장 공간): x -1.6~1.6, z -6~-4.8. 현관문은 z=-6, 경첩은 x=-0.5
   - 복도(집 밖): z -10~-6
   - 산책로: 중심 PARK=(80,0,0), 반지름 11의 원형 트랙 */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const { mesh, group, toon, std, box, cyl, sphere, capsule, cone } = K

  const params = new URLSearchParams(location.search)
  const FAST = params.has('fast')
  const HQ = params.has('hq') // 캡처용: 빠른 진행 + 정상 화질
  const TIMER = FAST || params.has('timer') // 헤드리스 테스트·캡처용 타이머 루프
  const PARK = new T.Vector3(80, 0, 0)
  const TRACK_R = 11
  const EYE = 1.55

  const W = {
    FAST, PARK, TRACK_R, EYE,
    timeScale: FAST ? 4 : 1,
    epoch: 0, // reset()마다 바뀐다. 이전 epoch에서 시작한 트윈·이동은 끝나도 Promise를 풀지 않는다(취소)
    updaters: new Set(),
    tweens: new Set(),
    pickables: [],
    location: 'house',
  }

  /* =========================================================
     렌더러 · 장면 · 조명
     ========================================================= */
  function initRenderer(canvas) {
    const r = new T.WebGLRenderer({ canvas, antialias: !FAST, powerPreference: 'high-performance', preserveDrawingBuffer: TIMER })
    r.setPixelRatio(FAST && !HQ ? 0.25 : Math.min(window.devicePixelRatio || 1, 2))
    r.shadowMap.enabled = !FAST || HQ
    r.shadowMap.type = T.PCFSoftShadowMap
    W.renderer = r

    const scene = new T.Scene()
    W.scene = scene
    scene.background = new T.Color(0xf6e3c4)
    scene.fog = new T.Fog(0xf6e3c4, 14, 34)

    W.hemi = new T.HemisphereLight(0xfff6e6, 0x9c7a5a, 0.55)
    scene.add(W.hemi)
    const sun = new T.DirectionalLight(0xfff0d4, 0.62)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const sc = sun.shadow.camera
    sc.left = -11; sc.right = 11; sc.top = 11; sc.bottom = -11; sc.near = 1; sc.far = 40
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.02
    scene.add(sun, sun.target)
    W.sun = sun
    // 실내 천장 조명 (밤에 밝아진다)
    W.lamps = [new T.PointLight(0xffd9a0, 0.25, 9, 1.6), new T.PointLight(0xffd9a0, 0.2, 6, 1.6), new T.PointLight(0xfff2d0, 0.4, 7, 1.6)]
    W.lamps[0].position.set(0, 2.55, 0)
    W.lamps[1].position.set(0, 2.45, -5.3)
    W.lamps[2].position.set(0, 2.35, -8) // 복도
    W.lamps.forEach((l) => scene.add(l))

    /* 1인칭 카메라: 플레이어(위치·시선) → 카메라 → 손 */
    const cam = new T.PerspectiveCamera(70, 1, 0.03, 120)
    cam.rotation.order = 'YXZ'
    scene.add(cam)
    W.fpCam = cam
    W.player = { pos: new T.Vector3(1.6, EYE, 2.3), yaw: 0, pitch: 0, yawT: 0, pitchT: 0, bob: 0, fovT: 70, walking: 0, look: null }

    /* 관찰 카메라 3대 */
    const mk = (pos, at, fov) => {
      const c = new T.PerspectiveCamera(fov, 1, 0.05, 120)
      c.position.set(...pos)
      c.lookAt(...at)
      c.userData.base = c.quaternion.clone()
      return c
    }
    W.cctv = {
      living: mk([4.4, 2.62, 3.5], [-0.8, 0.2, -0.4], 74),
      entry: mk([1.45, 2.45, -2.9], [-0.1, 0.55, -5.6], 72),
      park: mk([PARK.x - 3.5, 3.4, PARK.z + 17.5], [PARK.x - 0.5, 0.4, PARK.z + 10.4], 62),
    }
    W.active = cam

    buildHouse(scene)
    buildPark(scene)
    setLocation('house')
    setDay(1)
    resize()
    window.addEventListener('resize', resize)
  }

  function resize() {
    const c = W.renderer.domElement
    const w = c.clientWidth || window.innerWidth
    const h = c.clientHeight || window.innerHeight
    W.renderer.setSize(w, h, false)
    const all = [W.fpCam, ...Object.values(W.cctv)]
    all.forEach((cam) => { cam.aspect = w / h; cam.updateProjectionMatrix() })
  }

  /* =========================================================
     실내 가정집
     ========================================================= */
  const H = 2.8 // 천장 높이
  function wallBox(parent, x0, x1, z0, z1, y0 = 0, y1 = H, mat) {
    const m = mesh(box(Math.max(0.01, x1 - x0), y1 - y0, Math.max(0.01, z1 - z0)), mat, { pos: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], cast: false })
    parent.add(m)
    return m
  }

  function buildHouse(scene) {
    const house = group({ name: 'house', parent: scene })
    W.house = house
    const wallMat = toon(0xfbefd9)
    const wallMat2 = toon(0xf4e2c4)
    const trimMat = toon(0xc9935c)
    const T2 = 0.12 // 벽 두께

    // 바닥: 원목 마루 / 현관 타일 / 복도 타일
    const wood = std(0xffffff, { map: K.woodTex([3, 3]) })
    mesh(new T.PlaneGeometry(10, 8.8), wood, { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -0.4], cast: false, parent: house })
    mesh(new T.PlaneGeometry(3.2, 1.2), std(0xffffff, { map: K.tileTex([4, 1.5]) }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.004, -5.4], cast: false, parent: house })
    mesh(box(3.2, 0.03, 0.08), trimMat, { pos: [0, 0.015, -4.8], parent: house })
    mesh(new T.PlaneGeometry(5, 4), std(0xffffff, { map: K.tileTex([4, 3], '#d9dee3', '#cdd3d9') }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -8], cast: false, parent: house })
    // 천장
    mesh(box(10.2, 0.1, 9), toon(0xfffaf0), { pos: [0, H + 0.05, -0.4], cast: false, parent: house })
    mesh(box(5.2, 0.1, 4.2), toon(0xf3f6f8), { pos: [0, 2.65, -8], cast: false, parent: house })

    // 거실 벽 (남쪽 벽에는 창문 구멍)
    wallBox(house, -5 - T2, -5, -4.8, 4, 0, H, wallMat)
    wallBox(house, 5, 5 + T2, -4.8, 4, 0, H, wallMat)
    wallBox(house, -5, 0.5, 4, 4 + T2, 0, H, wallMat)
    wallBox(house, 3.5, 5, 4, 4 + T2, 0, H, wallMat)
    wallBox(house, 0.5, 3.5, 4, 4 + T2, 0, 0.9, wallMat)
    wallBox(house, 0.5, 3.5, 4, 4 + T2, 2.3, H, wallMat)
    // 북쪽 벽 (가운데가 현관 통로)
    wallBox(house, -5, -1.6, -4.8 - T2, -4.8, 0, H, wallMat2)
    wallBox(house, 1.6, 5, -4.8 - T2, -4.8, 0, H, wallMat2)
    wallBox(house, -1.6, 1.6, -4.8 - T2, -4.8, 2.4, H, wallMat2)
    // 현관 좌우 벽 + 현관문 벽 (문 구멍 x -0.5~0.5, 높이 2.1)
    wallBox(house, -1.6 - T2, -1.6, -6, -4.8, 0, H, wallMat2)
    wallBox(house, 1.6, 1.6 + T2, -6, -4.8, 0, H, wallMat2)
    wallBox(house, -1.6, -0.5, -6 - T2, -6, 0, H, wallMat2)
    wallBox(house, 0.5, 1.6, -6 - T2, -6, 0, H, wallMat2)
    wallBox(house, -0.5, 0.5, -6 - T2, -6, 2.1, H, wallMat2)
    // 걸레받이
    const base = toon(0xd7a46c)
    ;[[-5, -4.8, 4], [5, -4.8, 4]].forEach(([x, z0, z1]) => mesh(box(0.04, 0.1, z1 - z0), base, { pos: [x + (x < 0 ? 0.02 : -0.02), 0.05, (z0 + z1) / 2], cast: false, parent: house }))

    // 창문: 창틀 + 바깥 하늘(낮/밤에 따라 색이 바뀜) + 바깥 나무 실루엣
    W.skyMat = K.basic(0x9fd6f5)
    mesh(new T.PlaneGeometry(3.6, 2), W.skyMat, { pos: [2, 1.6, 4.5], rot: [0, Math.PI, 0], cast: false, receive: false, parent: house })
    const silMat = K.basic(0x8cc9a0)
    W.silMat = silMat
    ;[[1.2, 1.1, 0.5], [2.4, 1.3, 0.7], [3.1, 1.0, 0.45]].forEach(([x, y, r]) => mesh(sphere(r, 12, 8), silMat, { pos: [x, y, 4.42], cast: false, receive: false, parent: house }))
    const frame = toon(0xffffff)
    mesh(box(3.1, 0.08, 0.16), frame, { pos: [2, 0.9, 4], parent: house })
    mesh(box(3.1, 0.08, 0.16), frame, { pos: [2, 2.3, 4], parent: house })
    mesh(box(0.08, 1.4, 0.16), frame, { pos: [0.5, 1.6, 4], parent: house })
    mesh(box(0.08, 1.4, 0.16), frame, { pos: [3.5, 1.6, 4], parent: house })
    mesh(box(0.05, 1.4, 0.1), frame, { pos: [2, 1.6, 4], parent: house })
    mesh(box(3.2, 0.06, 0.3), toon(0xe9d3b0), { pos: [2, 0.88, 3.9], parent: house })
    // 커튼
    const curtain = toon(0xf6c3b0)
    mesh(box(0.35, 1.7, 0.06), curtain, { pos: [0.3, 1.55, 3.92], parent: house })
    mesh(box(0.35, 1.7, 0.06), curtain, { pos: [3.7, 1.55, 3.92], parent: house })

    /* ---------- 현관문 (경첩 피벗) ---------- */
    const hinge = group({ name: 'doorHinge', pos: [-0.5, 0, -6.02], parent: house })
    W.doorHinge = hinge
    const doorMat = toon(0xa86d40)
    const leaf = mesh(box(1, 2.08, 0.07), doorMat, { pos: [0.5, 1.04, 0], parent: hinge })
    const panel = toon(0xb9814f)
    mesh(box(0.74, 0.8, 0.02), panel, { pos: [0.5, 1.5, 0.045], parent: hinge })
    mesh(box(0.74, 0.75, 0.02), panel, { pos: [0.5, 0.55, 0.045], parent: hinge })
    mesh(box(0.74, 0.8, 0.02), panel, { pos: [0.5, 1.5, -0.045], parent: hinge })
    // 손잡이 (도어락 + 레버) — 클릭 대상
    const knob = group({ name: 'knob', pos: [0.86, 1.0, 0.06], parent: hinge })
    W.knobMat = toon(0xe3e6ea, { unique: true, emissive: 0x000000 })
    mesh(box(0.1, 0.24, 0.04), W.knobMat, { pos: [0, 0.06, 0], parent: knob })
    mesh(box(0.06, 0.06, 0.012), K.basic(0x2d3540), { pos: [0, 0.12, 0.022], parent: knob })
    mesh(capsule(0.016, 0.1, 4, 8), toon(0xc9ced4), { rot: [0, 0, Math.PI / 2], pos: [-0.05, -0.02, 0.04], parent: knob })
    W.knob = knob
    knob.traverse((o) => { if (o.isMesh) W.pickables.push(o) })
    leaf.userData.door = true
    // 문틀
    mesh(box(0.08, 2.2, 0.2), trimMat, { pos: [-0.54, 1.1, -6], parent: house })
    mesh(box(0.08, 2.2, 0.2), trimMat, { pos: [0.54, 1.1, -6], parent: house })
    mesh(box(1.16, 0.08, 0.2), trimMat, { pos: [0, 2.14, -6], parent: house })
    // 초인종 (밖) + 인터폰 (안)
    mesh(box(0.14, 0.22, 0.04), toon(0xf7f7f7), { pos: [0.85, 1.35, -6.1], parent: house })
    mesh(box(0.2, 0.26, 0.04), toon(0xf2f2f2), { pos: [1.15, 1.45, -5.95], parent: house })
    mesh(box(0.14, 0.1, 0.01), K.basic(0x9fc9e5), { pos: [1.15, 1.5, -5.925], parent: house })

    // 현관 소품: 신발장, 신발, 매트, 실내화, 리드줄 걸이
    mesh(box(0.42, 1.0, 1.0), toon(0xe2c08c), { pos: [1.36, 0.5, -5.35], parent: house })
    mesh(box(0.02, 0.9, 0.44), toon(0xd4ae74), { pos: [1.14, 0.5, -5.6], parent: house })
    mesh(box(0.02, 0.9, 0.44), toon(0xd4ae74), { pos: [1.14, 0.5, -5.1], parent: house })
    mesh(box(1.1, 0.012, 0.6), toon(0x9fcde8), { pos: [0, 0.01, -4.5], parent: house })
    const shoe = (x, z, c, r = 0) => {
      const s = group({ pos: [x, 0, z], rot: [0, r, 0], parent: house })
      mesh(capsule(0.05, 0.16, 4, 8), toon(c), { rot: [Math.PI / 2, 0, 0], pos: [0, 0.05, 0], scale: [1, 1, 0.7], parent: s })
    }
    shoe(-1.1, -5.7, 0xfbfaf7, 0.2); shoe(-0.95, -5.72, 0xfbfaf7, 0.1); shoe(-1.25, -5.3, 0x6b4a33, -0.3)
    W.slipper = group({ pos: [-0.9, 0, -4.7], parent: house })
    mesh(capsule(0.045, 0.14, 4, 8), toon(0xf3a9a0), { rot: [Math.PI / 2, 0, 0], pos: [0, 0.035, 0], scale: [1.2, 1, 0.5], parent: W.slipper })
    mesh(box(0.5, 0.04, 0.04), toon(0xc08d5b), { pos: [-1.55, 1.6, -5.4], rot: [0, Math.PI / 2, 0], parent: house })
    const leashHang = new T.CatmullRomCurve3([new T.Vector3(-1.56, 1.6, -5.4), new T.Vector3(-1.5, 1.1, -5.35), new T.Vector3(-1.56, 1.55, -5.25)])
    mesh(new T.TubeGeometry(leashHang, 16, 0.012, 6), toon(0x4cc06a), { parent: house })

    /* ---------- 거실 가구 ---------- */
    // 러그
    mesh(new T.CircleGeometry(1, 48), std(0xffffff, { map: K.rugTex() }), { rot: [-Math.PI / 2, 0, 0], pos: [-0.6, 0.006, 0.6], scale: [1.9, 1.45, 1], cast: false, parent: house })
    // 소파 (서쪽 벽, +x를 바라봄)
    const sofa = group({ pos: [-4.45, 0, 0.6], parent: house })
    const sofaMat = toon(0x8fbfe3)
    const sofaDark = toon(0x77a9d2)
    mesh(box(0.95, 0.42, 2.3), sofaMat, { pos: [0, 0.25, 0], parent: sofa })
    mesh(box(0.28, 0.85, 2.3), sofaDark, { pos: [-0.36, 0.48, 0], parent: sofa })
    mesh(box(0.95, 0.6, 0.24), sofaDark, { pos: [0, 0.35, 1.2], parent: sofa })
    mesh(box(0.95, 0.6, 0.24), sofaDark, { pos: [0, 0.35, -1.2], parent: sofa })
    mesh(box(0.7, 0.14, 1.0), toon(0xa8d0ee), { pos: [0.08, 0.53, 0.53], parent: sofa })
    mesh(box(0.7, 0.14, 1.0), toon(0xa8d0ee), { pos: [0.08, 0.53, -0.53], parent: sofa })
    W.cushion = mesh(box(0.14, 0.38, 0.38), toon(0xffd9cc), { pos: [-0.12, 0.75, 0.6], rot: [0, 0, -0.2], parent: sofa })
    mesh(box(0.14, 0.38, 0.38), toon(0xfff3d6), { pos: [-0.12, 0.75, -0.55], rot: [0, 0, -0.2], parent: sofa })
    // 낮은 테이블
    const table = group({ pos: [-2.75, 0, 0.6], parent: house })
    mesh(cyl(0.5, 0.5, 0.06, 28), toon(0xe0b47e), { pos: [0, 0.4, 0], parent: table })
    mesh(cyl(0.06, 0.08, 0.4, 10), toon(0xc08d5b), { pos: [0, 0.2, 0], parent: table })
    mesh(cyl(0.08, 0.07, 0.1, 12), toon(0xffffff), { pos: [0.15, 0.48, 0.1], parent: table })
    // TV + 거실장 (동쪽 벽)
    const tv = group({ pos: [4.7, 0, 0.6], parent: house })
    mesh(box(0.5, 0.45, 2.2), toon(0xe9c999), { pos: [0, 0.225, 0], parent: tv })
    mesh(box(0.06, 0.85, 1.5), toon(0x2b2f36), { pos: [0.12, 1.05, 0], parent: tv })
    W.tvScreen = mesh(new T.PlaneGeometry(1.4, 0.76), K.basic(0x3a4a5c), { pos: [0.085, 1.05, 0], rot: [0, -Math.PI / 2, 0], cast: false, parent: tv })
    mesh(box(0.2, 0.06, 0.4), toon(0x2b2f36), { pos: [0.1, 0.48, 0], parent: tv })
    // 켄넬 (강아지 하우스): 동남쪽, 입구는 -x 방향
    const kennel = group({ name: 'kennel', pos: [3.75, 0, 2.9], parent: house })
    W.kennel = kennel
    const kMat = toon(0xf3d9a6)
    mesh(box(1.0, 0.72, 0.08), kMat, { pos: [0, 0.36, 0.46], parent: kennel })
    mesh(box(1.0, 0.72, 0.08), kMat, { pos: [0, 0.36, -0.46], parent: kennel })
    mesh(box(0.08, 0.72, 1.0), kMat, { pos: [0.46, 0.36, 0], parent: kennel })
    mesh(box(0.08, 0.72, 0.22), kMat, { pos: [-0.46, 0.36, 0.39], parent: kennel })
    mesh(box(0.08, 0.72, 0.22), kMat, { pos: [-0.46, 0.36, -0.39], parent: kennel })
    mesh(box(0.08, 0.16, 0.6), kMat, { pos: [-0.46, 0.64, 0], parent: kennel })
    const roof = toon(0xef8a7c)
    mesh(box(1.15, 0.06, 0.72), roof, { pos: [0, 0.92, 0.27], rot: [0.62, 0, 0], parent: kennel })
    mesh(box(1.15, 0.06, 0.72), roof, { pos: [0, 0.92, -0.27], rot: [-0.62, 0, 0], parent: kennel })
    mesh(cyl(0.38, 0.4, 0.08, 24), toon(0x86b5e5), { pos: [0.05, 0.05, 0], parent: kennel })
    // 밥그릇 · 물그릇 (부엌 앞)
    W.bowl = group({ name: 'bowl', pos: [-1.25, 0, 3.35], parent: house })
    mesh(cyl(0.16, 0.12, 0.08, 24), toon(0xf08c6c), { pos: [0, 0.04, 0], parent: W.bowl })
    mesh(cyl(0.13, 0.13, 0.02, 20), toon(0x8b5a32), { pos: [0, 0.075, 0], parent: W.bowl })
    const water = group({ pos: [-0.85, 0, 3.4], parent: house })
    mesh(cyl(0.14, 0.11, 0.07, 24), toon(0x7fb7e0), { pos: [0, 0.035, 0], parent: water })
    mesh(cyl(0.12, 0.12, 0.01, 20), K.basic(0xd6efff), { pos: [0, 0.07, 0], parent: water })
    // 부엌 조리대 · 냉장고
    mesh(box(2.9, 0.9, 0.62), toon(0xf2deb9), { pos: [-3.55, 0.45, 3.65], parent: house })
    mesh(box(2.96, 0.05, 0.66), toon(0xfffaf0), { pos: [-3.55, 0.92, 3.65], parent: house })
    mesh(box(2.9, 0.6, 0.36), toon(0xf7e7cd), { pos: [-3.55, 2.1, 3.8], parent: house })
    mesh(box(0.8, 1.9, 0.7), toon(0xbfe6dd), { pos: [-1.7, 0.95, 3.6], parent: house })
    // 책장 · 화분 · 스탠드 · 액자
    const shelf = group({ pos: [3.4, 0, -4.55], parent: house })
    mesh(box(1.4, 1.8, 0.4), toon(0xe9c999), { pos: [0, 0.9, 0], parent: shelf })
    ;[0.45, 0.95, 1.45].forEach((y, i) => {
      mesh(box(1.3, 0.04, 0.36), toon(0xd8b07c), { pos: [0, y - 0.2, 0.02], parent: shelf })
      for (let k = 0; k < 6; k++) mesh(box(0.08, 0.3, 0.26), toon([0x8fc3e6, 0xf4c76a, 0xf29a86, 0xa9d79a][(k + i) % 4]), { pos: [-0.5 + k * 0.17, y - 0.03, 0.04], parent: shelf })
    })
    const plant = (x, z, s = 1) => {
      const p = group({ pos: [x, 0, z], parent: house })
      mesh(cyl(0.2 * s, 0.15 * s, 0.35 * s, 16), toon(0xe7a873), { pos: [0, 0.175 * s, 0], parent: p })
      ;[[0, 0.75, 0, 0.28], [0.15, 0.6, 0.08, 0.2], [-0.14, 0.62, -0.06, 0.21], [0.02, 0.95, 0.04, 0.18]].forEach(([a, b, c, r]) => mesh(sphere(r * s, 12, 10), toon(0x6fbb63), { pos: [a * s, b * s, c * s], parent: p }))
    }
    plant(4.55, -4.3, 1.2); plant(-4.55, -4.35, 1); plant(-4.6, 3.55, 0.9)
    const lamp = group({ pos: [-4.55, 0, 2.3], parent: house })
    mesh(cyl(0.16, 0.18, 0.04, 16), toon(0x8a6a4a), { pos: [0, 0.02, 0], parent: lamp })
    mesh(cyl(0.02, 0.02, 1.5, 8), toon(0x8a6a4a), { pos: [0, 0.77, 0], parent: lamp })
    mesh(cyl(0.18, 0.26, 0.3, 16, 1, true), toon(0xfff1c4, { emissive: 0x6b5a2a }), { pos: [0, 1.55, 0], parent: lamp })
    const frameArt = (x, y, z, ry, c) => {
      const f = group({ pos: [x, y, z], rot: [0, ry, 0], parent: house })
      mesh(box(0.7, 0.55, 0.04), toon(0xd2ac7a), { parent: f })
      mesh(box(0.56, 0.42, 0.01), toon(c), { pos: [0, 0, 0.025], parent: f })
    }
    frameArt(-4.93, 1.75, 0.6, Math.PI / 2, 0xffd25e)
    frameArt(-1.3, 1.7, -4.75, 0, 0x9fd0ee)
    frameArt(-2.4, 1.6, -4.75, 0, 0xf6c3b0)
    // 천장 등
    mesh(cyl(0.35, 0.35, 0.06, 24), toon(0xffffff, { emissive: 0x777766 }), { pos: [0, H - 0.03, 0], cast: false, parent: house })
    mesh(cyl(0.22, 0.22, 0.05, 20), toon(0xffffff, { emissive: 0x777766 }), { pos: [0, H - 0.03, -5.3], cast: false, parent: house })

    // 장난감
    W.toy = group({ name: 'toy', pos: [0.2, 0, 1.2], parent: house })
    mesh(capsule(0.035, 0.18, 4, 8), toon(0xf2e2c0), { rot: [0, 0, Math.PI / 2], pos: [0, 0.035, 0], parent: W.toy })
    ;[-0.12, 0.12].forEach((x) => mesh(sphere(0.045, 10, 8), toon(0xf2e2c0), { pos: [x, 0.04, 0], parent: W.toy }))

    /* ---------- 복도 (집 밖) ---------- */
    const hall = group({ name: 'hall', parent: house })
    const hallMat = toon(0xe9eff3)
    wallBox(hall, -2.5 - T2, -2.5, -10, -6, 0, 2.65, hallMat)
    wallBox(hall, 2.5, 2.5 + T2, -10, -6, 0, 2.65, hallMat)
    wallBox(hall, -2.5, 2.5, -10 - T2, -10, 0, 2.65, toon(0xdfe8ee))
    mesh(box(0.06, 2.0, 0.95), toon(0x9fb3c3), { pos: [2.47, 1.0, -8.4], parent: hall })
    mesh(box(0.9, 2.0, 0.06), toon(0x9fb3c3), { pos: [0, 1.0, -9.96], parent: hall })
    mesh(cyl(0.18, 0.18, 0.04, 16), toon(0xffffff, { emissive: 0x888877 }), { pos: [0, 2.62, -8], cast: false, parent: hall })
    // 택배 상자
    mesh(box(0.45, 0.3, 0.35), toon(0xd9a86c), { pos: [-1.6, 0.15, -7], rot: [0, 0.3, 0], parent: hall })
  }

  /* =========================================================
     야외 산책로
     ========================================================= */
  function buildPark(scene) {
    const park = group({ name: 'park', pos: [PARK.x, 0, PARK.z], parent: scene })
    W.park = park
    mesh(new T.PlaneGeometry(90, 90), std(0xffffff, { map: K.grassTex([18, 18]) }), { rot: [-Math.PI / 2, 0, 0], cast: false, parent: park })
    // 원형 산책 트랙
    mesh(new T.RingGeometry(TRACK_R - 1.1, TRACK_R + 1.1, 96), toon(0xefdcb2), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.01, 0], cast: false, parent: park })
    mesh(new T.RingGeometry(TRACK_R + 1.1, TRACK_R + 1.25, 96), toon(0xd9c08d), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.012, 0], cast: false, parent: park })
    // 가운데 연못
    mesh(new T.CircleGeometry(4, 40), toon(0x7fc6e8), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.015, 0], cast: false, parent: park })
    mesh(new T.RingGeometry(4, 4.4, 40), toon(0xd8d2c4), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.02, 0], cast: false, parent: park })
    const r = K.rng(11)
    const tree = (x, z, s) => {
      const t = group({ pos: [x, 0, z], parent: park })
      mesh(cyl(0.16 * s, 0.22 * s, 1.6 * s, 10), toon(0x9a6b45), { pos: [0, 0.8 * s, 0], parent: t })
      const c = [0x8fcf78, 0x7cc46b, 0x9fd88a][Math.floor(r() * 3)]
      mesh(sphere(1.1 * s, 14, 10), toon(c), { pos: [0, 2.1 * s, 0], parent: t })
      mesh(sphere(0.8 * s, 12, 8), toon(c), { pos: [0.6 * s, 1.8 * s, 0.3 * s], parent: t })
      mesh(sphere(0.75 * s, 12, 8), toon(c), { pos: [-0.5 * s, 2.5 * s, -0.2 * s], parent: t })
    }
    for (let i = 0; i < 34; i++) {
      const a = r() * Math.PI * 2
      const d = 15 + r() * 18
      tree(Math.cos(a) * d, Math.sin(a) * d, 0.9 + r() * 0.6)
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3
      tree(Math.cos(a) * 6.4, Math.sin(a) * 6.4, 0.7)
    }
    // 벤치 · 가로등 · 꽃
    const bench = (a) => {
      const b = group({ pos: [Math.cos(a) * (TRACK_R + 2.2), 0, Math.sin(a) * (TRACK_R + 2.2)], rot: [0, -a - Math.PI / 2, 0], parent: park })
      const wd = toon(0xc08d5b)
      mesh(box(1.6, 0.06, 0.45), wd, { pos: [0, 0.45, 0], parent: b })
      mesh(box(1.6, 0.4, 0.06), wd, { pos: [0, 0.72, -0.22], parent: b })
      ;[-0.7, 0.7].forEach((x) => mesh(box(0.06, 0.45, 0.4), toon(0x6d7a86), { pos: [x, 0.22, 0], parent: b }))
    }
    ;[Math.PI / 2 + 0.25, Math.PI * 1.2, -0.4].forEach(bench)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const l = group({ pos: [Math.cos(a) * (TRACK_R + 1.6), 0, Math.sin(a) * (TRACK_R + 1.6)], parent: park })
      mesh(cyl(0.05, 0.07, 2.8, 8), toon(0x6d7a86), { pos: [0, 1.4, 0], parent: l })
      mesh(sphere(0.18, 12, 10), toon(0xfff5c8, { emissive: 0x554422 }), { pos: [0, 2.85, 0], parent: l })
    }
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2
      const d = TRACK_R + 2 + r() * 2.5
      mesh(sphere(0.07, 8, 6), toon([0xffb3c1, 0xffffff, 0xffd75e, 0xc9a8ff][i % 4]), { pos: [Math.cos(a) * d, 0.08, Math.sin(a) * d], cast: false, parent: park })
    }
    // 울타리
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2
      mesh(box(0.08, 0.6, 0.08), toon(0xe8d3ad), { pos: [Math.cos(a) * 34, 0.3, Math.sin(a) * 34], parent: park })
    }
  }

  // 트랙 위의 점과 진행 방향 (각도 a, 반지름 오프셋 off)
  function trackPoint(a, off = 0) {
    return new T.Vector3(PARK.x + Math.cos(a) * (TRACK_R + off), 0, PARK.z + Math.sin(a) * (TRACK_R + off))
  }

  /* =========================================================
     충돌 판정: 걸을 수 있는 구역(사각형 합) − 가구 상자 (AABB)
     ========================================================= */
  const REGIONS = [[-4.75, 4.75, -4.55, 3.72], [-1.38, 1.38, -5.8, -4.5]]
  const HALL = [[-0.42, 0.42, -6.35, -5.7], [-2.27, 2.27, -9.75, -6.25]] // 현관문이 열려야 들어갈 수 있다
  const OBST = [
    [-4.95, -3.95, -0.6, 1.85], // 소파
    [-3.28, -2.22, 0.08, 1.12], // 낮은 테이블
    [4.4, 5, -0.55, 1.75], // TV 거실장
    [3.2, 4.3, 2.4, 3.4], // 켄넬
    [-5, -2.1, 3.32, 4], // 조리대
    [-2.12, -1.28, 3.24, 4], // 냉장고
    [2.68, 4.12, -4.8, -4.32], // 책장
    [1.12, 1.6, -5.9, -4.82], // 신발장
    [4.3, 4.8, -4.6, -4.0], [-4.8, -4.3, -4.6, -4.1], [-4.85, -4.35, 3.3, 3.8], // 화분
    [-4.78, -4.32, 2.08, 2.52], // 스탠드
  ]
  const doorOpen = () => W.doorHinge.rotation.y < -0.9
  // 반지름 r인 원이 (x,z)에 설 수 있는가
  function free(x, z, r = 0.24) {
    if (W.location === 'park') {
      const d = Math.hypot(x - PARK.x, z - PARK.z)
      return d > 4.4 + r && d < 33 - r
    }
    const regs = doorOpen() ? REGIONS.concat(HALL) : REGIONS
    // 몸 둘레(중심 + 네 끝점)가 모두 어느 구역 안에 있어야 한다 → 구역 사이 통로도 자연스럽게 지나간다
    const inAny = (px, pz) => regs.some(([x0, x1, z0, z1]) => px >= x0 && px <= x1 && pz >= z0 && pz <= z1)
    if (![[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => inAny(x + a, z + b))) return false
    return !OBST.some(([x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r)
  }
  // 이동 시도: 축마다 따로 막아서 벽을 따라 미끄러진다
  function slide(pos, dx, dz, r) {
    if (free(pos.x + dx, pos.z + dz, r)) { pos.x += dx; pos.z += dz; return true }
    let moved = false
    if (free(pos.x + dx, pos.z, r)) { pos.x += dx; moved = true }
    if (free(pos.x, pos.z + dz, r)) { pos.z += dz; moved = true }
    return moved
  }

  /* =========================================================
     장소 · 낮/밤
     ========================================================= */
  function setLocation(loc) {
    W.location = loc
    const s = W.scene
    if (loc === 'park') {
      s.background.set(0xbfe6fb)
      s.fog.color.set(0xd6effb)
      s.fog.near = 22; s.fog.far = 60
      W.sun.position.set(PARK.x + 8, 14, PARK.z + 10)
      W.sun.target.position.set(PARK.x, 0, PARK.z + 8)
      W.lamps.forEach((l) => (l.visible = false))
    } else {
      s.background.set(0xf6e3c4)
      s.fog.color.set(0xf6e3c4)
      s.fog.near = 14; s.fog.far = 34
      W.sun.position.set(3, 12, 4)
      W.sun.target.position.set(0, 0, -1.5)
      W.lamps.forEach((l) => (l.visible = true))
    }
    W.sun.target.updateMatrixWorld()
  }

  const DAY = { sky: new T.Color(0x9fd6f5), sil: new T.Color(0x8cc9a0) }
  const NIGHT = { sky: new T.Color(0x1c2550), sil: new T.Color(0x24345a) }
  const DUSK = new T.Color(0xf6a26b)
  // v: 1 = 한낮, 0 = 한밤
  function setDay(v) {
    W.day = v
    const dusk = Math.max(0, 1 - Math.abs(v - 0.35) / 0.2) * 0.6
    W.skyMat.color.copy(NIGHT.sky).lerp(DAY.sky, v).lerp(DUSK, dusk)
    W.silMat.color.copy(NIGHT.sil).lerp(DAY.sil, v)
    W.hemi.intensity = 0.25 + 0.3 * v
    W.sun.intensity = 0.12 + 0.5 * v
    W.sun.color.setHSL(0.09, 0.6 + 0.3 * (1 - v), 0.75 + 0.2 * v)
    W.lamps[0].intensity = 0.25 + 0.75 * (1 - v)
    W.lamps[1].intensity = 0.2 + 0.4 * (1 - v)
    if (W.location === 'house') W.scene.background.setRGB(0.96 - 0.6 * (1 - v), 0.89 - 0.6 * (1 - v), 0.77 - 0.45 * (1 - v))
  }

  /* =========================================================
     1인칭 카메라 제어
     ========================================================= */
  function lookAt(p, instant) {
    const pl = W.player
    const d = new T.Vector3().subVectors(p, pl.pos)
    pl.yawT = Math.atan2(-d.x, -d.z)
    pl.pitchT = Math.atan2(d.y, Math.hypot(d.x, d.z))
    // 가장 짧은 방향으로 돌도록
    while (pl.yawT - pl.yaw > Math.PI) pl.yawT -= Math.PI * 2
    while (pl.yawT - pl.yaw < -Math.PI) pl.yawT += Math.PI * 2
    if (instant) { pl.yaw = pl.yawT; pl.pitch = pl.pitchT }
  }
  // 사람이 따라가듯 계속 바라볼 대상 (Object3D 또는 함수)
  function follow(target) { W.player.look = target }

  function placePlayer(pos, look) {
    W.player.pos.set(pos.x, EYE, pos.z)
    W.player.look = null
    if (look) lookAt(look, true)
  }

  // 걷는 반동(head-bobbing)과 발소리를 내며 이동
  function walkTo(p, { speed = 1.6, look } = {}) {
    const pl = W.player
    const from = pl.pos.clone()
    const to = new T.Vector3(p.x, EYE, p.z)
    const dist = from.distanceTo(to)
    const dur = Math.max(0.3, dist / speed)
    let stepAt = 0
    pl.walking = 1
    pl.scripted = (pl.scripted || 0) + 1
    return tween(dur, (t, e) => {
      pl.pos.lerpVectors(from, to, e)
      if (look) lookAt(look)
      const ph = t * dur * speed * 3.2
      pl.bob = Math.sin(ph * Math.PI) * 0.035
      if (ph - stepAt >= 1) { stepAt = Math.floor(ph); HG.sfx.step() }
    }, K.ease.inOut).then(() => { pl.bob = 0; pl.walking = 0; pl.scripted = Math.max(0, pl.scripted - 1) })
  }

  /* ---------- 카메라 흔들림 · 줌 펀치 ---------- */
  let shakeAmp = 0
  function shake(a = 0.05) { shakeAmp = Math.max(shakeAmp, a) }
  function punch(fov = 60, back = 70) {
    W.player.fovT = fov
    setTimeout(() => { W.player.fovT = back }, 260 / W.timeScale)
  }

  /* =========================================================
     루프 · 트윈 · 피킹
     ========================================================= */
  function add(fn) { W.updaters.add(fn); return () => W.updaters.delete(fn) }

  // dur초 동안 fn(t, eased) 호출. epoch가 바뀌면(초기화) 조용히 버린다
  function tween(dur, fn, easeFn = K.ease.inOut) {
    const ep = W.epoch
    return new Promise((res) => {
      const tw = { t: 0, dur: Math.max(0.001, dur), fn, easeFn, res, ep }
      W.tweens.add(tw)
    })
  }
  function wait(sec) { return tween(sec, () => {}) }

  function reset() {
    W.epoch += 1
    W.tweens.clear()
    W.player.scripted = 0
    W.player.walking = 0
    W.player.bob = 0
  }

  const ray = new T.Raycaster()
  function pick(clientX, clientY, objects) {
    const c = W.renderer.domElement.getBoundingClientRect()
    const v = new T.Vector2(((clientX - c.left) / c.width) * 2 - 1, -((clientY - c.top) / c.height) * 2 + 1)
    ray.setFromCamera(v, W.active)
    const hit = ray.intersectObjects(objects, true)
    return hit[0] || null
  }

  let last = 0
  const tmpQ = new T.Quaternion()
  function frame(now) {
    const realDt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    const dt = realDt * W.timeScale
    W.time = (W.time || 0) + dt

    for (const tw of [...W.tweens]) {
      tw.t += dt
      const t = Math.min(1, tw.t / tw.dur)
      tw.fn(t, tw.easeFn(t))
      if (t >= 1) {
        W.tweens.delete(tw)
        if (tw.ep === W.epoch) tw.res()
      }
    }
    for (const fn of [...W.updaters]) fn(dt, W.time)

    // 1인칭 카메라
    const pl = W.player
    if (pl.look) lookAt(pl.look.isObject3D ? pl.look.getWorldPosition(new T.Vector3()) : pl.look())
    pl.yaw = K.damp(pl.yaw, pl.yawT, 6, dt)
    pl.pitch = K.damp(pl.pitch, pl.pitchT, 6, dt)
    const cam = W.fpCam
    cam.position.copy(pl.pos)
    cam.position.y += pl.bob + Math.sin(W.time * 1.3) * 0.006
    cam.rotation.set(pl.pitch, pl.yaw, Math.sin(W.time * 0.9) * 0.004 + pl.bob * 0.15)
    cam.fov = K.damp(cam.fov, pl.fovT, 9, dt)
    cam.updateProjectionMatrix()
    if (W.camHook) W.camHook(cam, dt)

    // 흔들림은 렌더 직전에만 더했다가 되돌린다
    const act = W.active
    let saved = null
    if (shakeAmp > 0.001) {
      saved = act.quaternion.clone()
      tmpQ.setFromEuler(new T.Euler((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp * 0.5))
      act.quaternion.multiply(tmpQ)
      shakeAmp = K.damp(shakeAmp, 0, 7, dt)
    }
    // 테스트 모드는 로직만 매 프레임 돌리고 그림은 가끔 그린다 (소프트웨어 렌더링이 느려서)
    W.frameNo = (W.frameNo || 0) + 1
    if (!FAST || (!HQ && W.frameNo % 20 === 0)) W.renderer.render(W.scene, act)
    if (saved) act.quaternion.copy(saved)
  }

  function start() {
    last = performance.now()
    if (TIMER) {
      // 테스트·캡처(헤드리스)에서는 rAF가 거의 돌지 않아 타이머로 돈다
      const loop = () => { frame(performance.now()); setTimeout(loop, 33) }
      loop()
      // 캔버스는 화면 갱신 시점에 한 번 더 그려야 캡처에 잡힌다
      if (!FAST || HQ) {
        const paint = () => { W.renderer.render(W.scene, W.active); requestAnimationFrame(paint) }
        requestAnimationFrame(paint)
      }
    } else {
      const loop = (t) => { frame(t); requestAnimationFrame(loop) }
      requestAnimationFrame(loop)
    }
  }

  function useCamera(c) { W.active = c === 'fp' ? W.fpCam : W.cctv[c] }

  Object.assign(W, { free, slide, doorOpen, OBST, initRenderer, start, add, tween, wait, reset, pick, setLocation, setDay, lookAt, follow, placePlayer, walkTo, shake, punch, trackPoint, useCamera, resize })
  HG.world = W
})()
