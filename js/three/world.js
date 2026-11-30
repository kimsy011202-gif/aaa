/* 3D 월드: 렌더러, 조명, 우리 집(광명시 소하동 아파트), 산책 거리(소하로), 1인칭 카메라, 관찰 카메라 3대, 낮/밤, 업데이트 루프.
   좌표 단위는 미터, 위쪽이 +y.
   - 거실: x -5~5, z -4.8~4. 현관(신발장 공간): x -1.6~1.6, z -6~-4.8. 현관문은 z=-6, 경첩은 x=-0.5
   - 아파트 엘리베이터 홀(집 밖): z -10~-6
   - 산책 거리: js/three/street.js가 PARK=(400,0,0)을 원점으로 소하로를 세운다 (집과 서로 카메라 far 밖이라 겹쳐 보이지 않는다).
     산책 동선(트랙)은 z = PARK.z + TRACK_R 의 직선 보도이고, trackPoint(a)는 a가 줄어들수록 +x로 나아간다 */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const { mesh, group, toon, std, box, cyl, sphere, capsule, cone } = K

  const params = new URLSearchParams(location.search)
  const FAST = params.has('fast')
  const HQ = params.has('hq') // 캡처용: 빠른 진행 + 정상 화질
  const TIMER = FAST || params.has('timer') // 헤드리스 테스트·캡처용 타이머 루프
  const FREEZE = +params.get('freeze') || 0 // 개발용 캡처: 월드 시간이 이 초에 이르면 멈춘다
  const PARK = new T.Vector3(400, 0, 0)
  const TRACK_R = 11
  const EYE = 1.55

  const W = {
    FAST, PARK, TRACK_R, EYE,
    timeScale: FAST ? 4 : 1,
    epoch: 0, // reset()마다 바뀐다. 이전 epoch에서 시작한 트윈·이동은 끝나도 Promise를 풀지 않는다(취소)
    updaters: new Set(),
    tweens: new Set(),
    pickables: [],
    foliage: [], // 계절에 따라 색이 바뀌는 나뭇잎 (js/season.js)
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
    W.lamps = [new T.PointLight(0xfff1dc, 0.25, 9, 1.6), new T.PointLight(0xfff1dc, 0.2, 6, 1.6), new T.PointLight(0xfff4e6, 0.4, 7, 1.6)] // 주백색 LED
    W.lamps[0].position.set(0, 2.55, 0)
    W.lamps[1].position.set(0, 2.45, -5.3)
    W.lamps[2].position.set(0, 2.35, -8) // 복도
    W.lamps.forEach((l) => scene.add(l))
    // 베란다 창으로 들어오는 앰비언트 자연광 (낮에 세고 밤엔 꺼진다)
    W.winLight = new T.PointLight(0xe3f0ff, 0.5, 8.5, 1.4)
    W.winLight.position.set(2, 1.7, 3.3)
    scene.add(W.winLight)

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
    // CAM 03은 소하로 가로등 기둥에 달려 있다
    if (W.streetInfo) {
      const c = W.cctv.park
      c.position.set(...W.streetInfo.cctv.pos)
      c.lookAt(...W.streetInfo.cctv.at)
      c.userData.base = c.quaternion.clone()
    }
    setLocation('house')
    setDay(1)
    resize()
    window.addEventListener('resize', resize)
  }

  // 세로 화면 시야 보정: 화면비가 1보다 작을수록 세로 시야각을 키운다 (최대 100°)
  function fitFov(fov, aspect) {
    if (!(aspect < 1)) return fov
    const k = Math.pow(1 / aspect, 0.55)
    const v = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * k) * 180) / Math.PI
    return Math.min(100, v)
  }
  W.fitFov = fitFov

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
    const wallMat = toon(0xf8f4ec) // 화이트 벽지
    const wallMat2 = toon(0xefe4cf) // 베이지 벽지
    const trimMat = toon(0xc9935c)
    const T2 = 0.12 // 벽 두께

    // 바닥: 원목 마루 / 현관 타일 / 복도 타일
    const wood = std(0xffffff, { map: K.laminateTex([3, 3]) }) // 밝은 오크 톤 강화마루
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
    // 걸레받이 몰딩: 거실 네 벽 전부 (현관 통로·베란다 창 구간은 비운다)
    const base = toon(0xf1ead9)
    const baseTop = toon(0xe4dac4)
    ;[[-5, -4.8, 4], [5, -4.8, 4]].forEach(([x, z0, z1]) => {
      const sx = x < 0 ? 1 : -1
      mesh(box(0.03, 0.11, z1 - z0), base, { pos: [x + sx * 0.015, 0.055, (z0 + z1) / 2], cast: false, parent: house })
      mesh(box(0.04, 0.018, z1 - z0), baseTop, { pos: [x + sx * 0.02, 0.118, (z0 + z1) / 2], cast: false, parent: house })
    })
    ;[[-5, -1.6, -4.8, 1], [1.6, 5, -4.8, 1], [-5, 0.5, 4, -1], [3.5, 5, 4, -1]].forEach(([x0, x1, z, sz]) => {
      mesh(box(x1 - x0, 0.11, 0.03), base, { pos: [(x0 + x1) / 2, 0.055, z + sz * 0.015], cast: false, parent: house })
      mesh(box(x1 - x0, 0.018, 0.04), baseTop, { pos: [(x0 + x1) / 2, 0.118, z + sz * 0.02], cast: false, parent: house })
    })

    // 베란다 슬라이딩 이중창: 바닥~2.3m, 알루미늄 프레임 + 반투명 유리 두 짝(레일이 겹친다) + 바깥 베란다·난간·하늘
    // 창밖: 햇살마을(가상의 단지) 우리 집에서 내다본 풍경 — 맞은편 동들, 저 멀리 산 능선, 하늘, 아득히 아래 단지 마당
    W.skyMat = K.basic(0x9fd6f5, { fog: false })
    mesh(new T.PlaneGeometry(260, 140), W.skyMat, { pos: [2, 25, 104], rot: [0, Math.PI, 0], cast: false, receive: false, parent: house })
    const silMat = K.basic(0x8cc9a0, { fog: false })
    W.silMat = silMat
    ;[[-46, 8, 34], [-10, 12, 40], [28, 9, 36], [62, 6, 30]].forEach(([x, y, r]) => mesh(sphere(r, 16, 10), silMat, { pos: [x, y - 21, 98], scale: [1.4, 0.55, 0.3], cast: false, receive: false, parent: house })) // 구름산 쪽 산 능선
    const FLOOR = 21.5 // 우리 집 바닥 높이 (고층)
    mesh(new T.PlaneGeometry(220, 120), K.basic(0x8fae7a, { fog: false }), { rot: [-Math.PI / 2, 0, 0], pos: [2, -FLOOR, 66], cast: false, receive: false, parent: house })
    W.aptMat = K.basic(0xd9d2c2, { map: K.aptTex([2, 3]), fog: false }) // 맞은편 아파트 동 (낮/밤에 따라 어두워진다)
    const sideApt = K.basic(0xcfc6b4, { fog: false })
    W.aptSide = sideApt
    ;[[-18, 14, 52], [6, 15, 46], [30, 13, 58], [-42, 15, 70], [52, 12, 74], [-4, 12, 82]].forEach(([x, lv, z]) => {
      const h = lv * 2.9
      mesh(box(12, h, 10), [sideApt, sideApt, sideApt, sideApt, sideApt, W.aptMat], { pos: [x, h / 2 - FLOOR, z], cast: false, receive: false, parent: house })
      mesh(box(5, 2.4, 4), sideApt, { pos: [x, h - FLOOR + 1.2, z], cast: false, receive: false, parent: house }) // 옥탑
    })
    const alu = toon(0xe9ecef)
    const gmat = K.basic(0xcfe8f7, { transparent: true, opacity: 0.2, depthWrite: false })
    mesh(box(3.1, 0.07, 0.18), alu, { pos: [2, 2.27, 4], parent: house }) // 상부 레일
    mesh(box(3.1, 0.05, 0.18), alu, { pos: [2, 0.025, 4], parent: house }) // 하부 레일(문턱)
    mesh(box(0.07, 2.3, 0.18), alu, { pos: [0.5, 1.15, 4], parent: house })
    mesh(box(0.07, 2.3, 0.18), alu, { pos: [3.5, 1.15, 4], parent: house })
    ;[[1.28, 3.97], [2.72, 4.03]].forEach(([x, z]) => {
      const pane = group({ pos: [x, 1.15, z], parent: house })
      mesh(box(1.5, 2.18, 0.012), gmat, { cast: false, receive: false, parent: pane })
      mesh(box(1.5, 0.05, 0.035), alu, { pos: [0, 1.07, 0], parent: pane })
      mesh(box(1.5, 0.05, 0.035), alu, { pos: [0, -1.07, 0], parent: pane })
      mesh(box(0.05, 2.18, 0.035), alu, { pos: [-0.725, 0, 0], parent: pane })
      mesh(box(0.05, 2.18, 0.035), alu, { pos: [0.725, 0, 0], parent: pane })
    })
    mesh(box(0.025, 0.2, 0.03), toon(0x9aa3ab), { pos: [2.03, 1.1, 3.95], parent: house }) // 잠금 손잡이
    // 베란다
    mesh(box(3.2, 0.06, 1.4), toon(0xb9bec4), { pos: [2, -0.03, 4.75], parent: house })
    mesh(box(3.2, 0.04, 0.04), alu, { pos: [2, 1.0, 5.45], parent: house })
    ;[0.45, 1.1, 1.75, 2.4, 3.05, 3.55].forEach((x) => mesh(box(0.03, 1.0, 0.03), alu, { pos: [x, 0.5, 5.45], parent: house }))
    mesh(box(3.1, 0.7, 0.01), gmat, { pos: [2, 0.62, 5.45], cast: false, receive: false, parent: house })
    mesh(cyl(0.16, 0.12, 0.28, 14), toon(0xe7a873), { pos: [0.8, 0.14, 5.1], parent: house })
    mesh(sphere(0.2, 12, 10), toon(0x6fbb63), { pos: [0.8, 0.42, 5.1], parent: house })
    // 커튼 (바닥까지 내려오는 쉬폰 커튼)
    const curtain = toon(0xf4efe6)
    mesh(box(0.4, 2.3, 0.06), curtain, { pos: [0.3, 1.15, 3.92], parent: house })
    mesh(box(0.4, 2.3, 0.06), curtain, { pos: [3.7, 1.15, 3.92], parent: house })
    mesh(cyl(0.015, 0.015, 3.8, 8), toon(0x8a8f96), { pos: [2, 2.36, 3.9], rot: [0, 0, Math.PI / 2], parent: house }) // 커튼봉

    /* ---------- 현관문 (경첩 피벗) ---------- */
    const hinge = group({ name: 'doorHinge', pos: [-0.5, 0, -6.02], parent: house })
    W.doorHinge = hinge
    // 아파트 현관문: 짙은 회색 철제 방화문 + 디지털 도어락 + 도어 스코프
    const doorMat = toon(0x5d636b)
    const leaf = mesh(box(1, 2.08, 0.07), doorMat, { pos: [0.5, 1.04, 0], parent: hinge })
    const panel = toon(0x6b727b)
    mesh(box(0.8, 1.9, 0.012), panel, { pos: [0.5, 1.04, 0.04], parent: hinge })
    mesh(box(0.8, 1.9, 0.012), panel, { pos: [0.5, 1.04, -0.04], parent: hinge })
    mesh(cyl(0.012, 0.012, 0.09, 10), toon(0xc9ced4), { pos: [0.5, 1.55, 0], rot: [Math.PI / 2, 0, 0], parent: hinge }) // 도어 스코프
    mesh(box(0.95, 0.04, 0.08), toon(0x4a4f56), { pos: [0.5, 2.07, 0], parent: hinge })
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
    // 초인종 (밖) + 호수 표지판 + 월패드 (안: 단지 이름이 뜬다)
    mesh(box(0.14, 0.22, 0.04), toon(0xf7f7f7), { pos: [0.85, 1.35, -6.1], parent: house })
    const HOME_NAME = ((HG.soha && HG.soha.home.name) || '햇살마을 3단지아파트').replace(/아파트$/, '')
    const label = (txt, w, h, bg, fg, px = 0.62) => K.canvasTex(256, Math.round((256 * h) / w), (g, cw, ch) => {
      g.fillStyle = bg; g.fillRect(0, 0, cw, ch)
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = `bold ${Math.round(ch * px)}px 'Jua','Malgun Gothic',sans-serif`; g.fillText(txt, cw / 2, ch / 2 + 2)
    })
    W.label = label
    mesh(box(0.3, 0.11, 0.015), K.basic(0xffffff, { map: label('802호', 0.3, 0.11, '#2f3740', '#f2f2ee') }), { pos: [0.95, 1.85, -6.13], rot: [0, Math.PI, 0], parent: house })
    const wallpad = K.canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = '#1d2733'; g.fillRect(0, 0, w, h)
      g.fillStyle = '#7fd0ff'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.font = "bold 30px 'Jua','Malgun Gothic',sans-serif"; g.fillText(HOME_NAME, w / 2, h * 0.32)
      g.fillStyle = '#ffffff'; g.font = "bold 44px 'Jua','Malgun Gothic',sans-serif"; g.fillText('802호', w / 2, h * 0.62)
      g.fillStyle = '#9fb3c3'; g.font = "22px 'Malgun Gothic',sans-serif"; g.fillText('경기도 광명시 소하동', w / 2, h * 0.86)
    })
    mesh(box(0.26, 0.3, 0.04), toon(0xf2f2f2), { pos: [1.15, 1.45, -5.95], parent: house })
    mesh(box(0.2, 0.15, 0.01), K.basic(0xffffff, { map: wallpad }), { pos: [1.15, 1.5, -5.925], parent: house })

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
    const sofaMat = toon(0xc9c1b3) // 패브릭 소파 (라이트 그레이지)
    const sofaDark = toon(0xb0a797)
    mesh(box(0.95, 0.42, 2.3), sofaMat, { pos: [0, 0.25, 0], parent: sofa })
    mesh(box(0.28, 0.85, 2.3), sofaDark, { pos: [-0.36, 0.48, 0], parent: sofa })
    mesh(box(0.95, 0.6, 0.24), sofaDark, { pos: [0, 0.35, 1.2], parent: sofa })
    mesh(box(0.95, 0.6, 0.24), sofaDark, { pos: [0, 0.35, -1.2], parent: sofa })
    mesh(box(0.7, 0.14, 1.0), toon(0xd9d2c4), { pos: [0.08, 0.53, 0.53], parent: sofa })
    mesh(box(0.7, 0.14, 1.0), toon(0xd9d2c4), { pos: [0.08, 0.53, -0.53], parent: sofa })
    ;[[-0.4, 1.1], [-0.4, -1.1], [0.4, 1.1], [0.4, -1.1]].forEach(([x, z]) => mesh(cyl(0.028, 0.022, 0.1, 8), toon(0x8a6a4a), { pos: [x, 0.04, z], parent: sofa })) // 원목 다리
    W.cushion = mesh(box(0.14, 0.38, 0.38), toon(0xe9b8a4), { pos: [-0.12, 0.75, 0.6], rot: [0, 0, -0.2], parent: sofa })
    mesh(box(0.14, 0.38, 0.38), toon(0x9db6c9), { pos: [-0.12, 0.75, -0.55], rot: [0, 0, -0.2], parent: sofa })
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
    ;[-0.72, 0, 0.72].forEach((z) => mesh(box(0.012, 0.3, 0.64), toon(0xd7b27c), { pos: [-0.256, 0.225, z], parent: tv })) // 서랍 앞판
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
    const shelf = group({ name: 'shelf', pos: [3.4, 0, -4.55], parent: house })
    W.shelf = shelf // 자유 교감: 누르면 📚 가이드 책장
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
    // 천장 LED 직하 조명 (주백색)
    const led = (x, z, w, d) => {
      mesh(box(w + 0.08, 0.03, d + 0.08), toon(0xe9ecef), { pos: [x, H - 0.015, z], cast: false, parent: house })
      mesh(box(w, 0.012, d), K.basic(0xfff6e2), { pos: [x, H - 0.034, z], cast: false, receive: false, parent: house })
    }
    led(0, 0, 1.3, 0.55); led(0, -5.3, 0.7, 0.35); led(-2.6, 0.6, 0.9, 0.4); led(2.6, 0.6, 0.9, 0.4)

    // 반려견용품: 롤매트(디딤매트) 두 곳, 배변패드 + 울타리
    const rollMat = (x, z, w, d, rp) => mesh(box(w, 0.02, d), std(0xffffff, { map: K.rollMatTex(rp) }), { pos: [x, 0.012, z], cast: false, parent: house })
    rollMat(-3.62, 0.7, 0.65, 2.4, [1, 6])
    rollMat(-1.05, 3.2, 1.5, 0.7, [3, 2])
    const pen = group({ name: 'peePen', pos: [-3.0, 0, -4.0], parent: house })
    mesh(box(0.7, 0.012, 0.55), std(0xffffff, { map: K.padTex() }), { pos: [0, 0.008, 0], cast: false, parent: pen })
    const penMat = toon(0xf4f6f8)
    // 오른쪽(거실 쪽)은 강아지가 드나드는 입구라 비워 둔다
    ;[[0, 0.45, 1.1, 0.03], [0, -0.45, 1.1, 0.03], [-0.55, 0, 0.03, 0.9]].forEach(([x, z, w, d]) => {
      mesh(box(w, 0.03, d), penMat, { pos: [x, 0.5, z], cast: false, parent: pen })
      mesh(box(w, 0.03, d), penMat, { pos: [x, 0.05, z], cast: false, parent: pen })
      const n = Math.round((w > d ? w : d) / 0.1)
      for (let k = 0; k <= n; k++) {
        const t = k / n - 0.5
        mesh(box(0.012, 0.45, 0.012), penMat, { pos: [x + (w > d ? t * w : 0), 0.275, z + (w > d ? 0 : t * d)], cast: false, parent: pen })
      }
    })

    // 장난감
    W.toy = group({ name: 'toy', pos: [0.2, 0, 1.2], parent: house })
    mesh(capsule(0.035, 0.18, 4, 8), toon(0xf2e2c0), { rot: [0, 0, Math.PI / 2], pos: [0, 0.035, 0], parent: W.toy })
    ;[-0.12, 0.12].forEach((x) => mesh(sphere(0.045, 10, 8), toon(0xf2e2c0), { pos: [x, 0.04, 0], parent: W.toy }))

    /* ---------- 아파트 엘리베이터 홀 (집 밖) ---------- */
    const hall = group({ name: 'hall', parent: house })
    const hallMat = toon(0xe4e7e9)
    wallBox(hall, -2.5 - T2, -2.5, -10, -6, 0, 2.65, hallMat)
    wallBox(hall, 2.5, 2.5 + T2, -10, -6, 0, 2.65, hallMat)
    wallBox(hall, -2.5, 2.5, -10 - T2, -10, 0, 2.65, toon(0xd6dadd))
    // 우리 집 현관 벽 양옆(엘리베이터 홀 폭이 현관보다 넓은 부분)을 막는다
    wallBox(hall, -2.5, -1.6 - T2, -6.0 - T2, -6.0, 0, 2.8, hallMat)
    wallBox(hall, 1.6 + T2, 2.5, -6.0 - T2, -6.0, 0, 2.8, hallMat)
    mesh(box(5, 0.9, 0.02), toon(0xc3c9ce), { pos: [0, 0.45, -9.985], cast: false, parent: hall }) // 아래쪽 석재 패널
    const steel = toon(0xc8cdd3)
    // 엘리베이터 두 대: 스테인리스 문(가운데 이음매) + 문틀 + 층 표시창 + 호출 버튼
    ;[-0.95, 0.95].forEach((x, i) => {
      mesh(box(1.25, 2.25, 0.08), toon(0x9aa1a8), { pos: [x, 1.125, -9.95], parent: hall })
      mesh(box(1.05, 2.1, 0.05), steel, { pos: [x, 1.05, -9.9], parent: hall })
      mesh(box(0.012, 2.1, 0.06), toon(0x7f868d), { pos: [x, 1.05, -9.88], parent: hall })
      mesh(box(0.42, 0.18, 0.02), K.basic(0xffffff, { map: label(i ? '▲ 12' : '▼ 1', 0.42, 0.18, '#111418', '#ff5a3c', 0.7) }), { pos: [x, 2.42, -9.93], parent: hall })
    })
    mesh(box(0.12, 0.26, 0.03), toon(0xd9dde1), { pos: [0, 1.15, -9.94], parent: hall }) // 호출 버튼
    ;[1.2, 1.1].forEach((y) => mesh(cyl(0.025, 0.025, 0.02, 12), K.basic(0xffe9a8), { pos: [0, y, -9.92], rot: [Math.PI / 2, 0, 0], parent: hall }))
    // 층 표시 "8F" · 옆집 현관문(801호) · 소화전 · 감지등
    mesh(box(0.5, 0.36, 0.02), K.basic(0xffffff, { map: label('8F', 0.5, 0.36, '#2f7d4a', '#ffffff') }), { pos: [-1.9, 2.0, -9.93], parent: hall })
    const nd = group({ pos: [2.47, 0, -8.4], parent: hall })
    mesh(box(0.07, 2.08, 1.0), toon(0x5d636b), { pos: [0, 1.04, 0], parent: nd })
    mesh(box(0.04, 0.26, 0.09), toon(0x2d3540), { pos: [-0.05, 1.05, -0.36], parent: nd })
    mesh(box(0.015, 0.11, 0.3), K.basic(0xffffff, { map: label('801호', 0.3, 0.11, '#2f3740', '#f2f2ee') }), { pos: [-0.04, 1.85, 0.75], parent: nd })
    const hyd = group({ pos: [-2.46, 0, -8.6], parent: hall })
    mesh(box(0.1, 1.1, 0.75), toon(0xd8392b), { pos: [0, 0.9, 0], parent: hyd })
    mesh(box(0.012, 0.18, 0.5), K.basic(0xffffff, { map: label('소화전', 0.5, 0.18, '#d8392b', '#ffffff') }), { pos: [0.06, 1.3, 0], parent: hyd })
    mesh(cyl(0.18, 0.18, 0.04, 16), toon(0xffffff, { emissive: 0x888877 }), { pos: [0, 2.62, -8], cast: false, parent: hall })
    // 택배 상자
    mesh(box(0.45, 0.3, 0.35), toon(0xd9a86c), { pos: [-1.6, 0.15, -7], rot: [0, 0.3, 0], parent: hall })
  }

  /* =========================================================
     산책 거리: 광명시 소하동 소하로 (js/three/street.js · 데이터 js/core/soha.js)
     ========================================================= */
  function buildPark(scene) {
    const park = group({ name: 'park', pos: [PARK.x, 0, PARK.z], parent: scene })
    W.park = park
    const info = HG.street.build(W, park)
    W.pillars = info.pillars // 관찰 카메라가 시야 가림을 피하는 데 쓰는 기둥들 {x, z, r} (월드 좌표)
    W.streetInfo = info
  }

  // 산책 동선 위의 점. a는 예전 원형 트랙의 각도 단위를 그대로 쓴다: a = π/2가 기준점, a가 1 줄면 TRACK_R(m)만큼 +x로.
  // off는 동선에서 옆으로 벗어난 거리(+ = 차도 쪽, − = 건물 쪽)
  function trackPoint(a, off = 0) {
    return new T.Vector3(PARK.x + (Math.PI / 2 - a) * TRACK_R, 0, PARK.z + TRACK_R + off)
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
    [-3.6, -2.4, -4.5, -3.5], // 배변패드 울타리
  ]
  const doorOpen = () => W.doorHinge.rotation.y < -0.9
  // 반지름 r인 원이 (x,z)에 설 수 있는가
  function free(x, z, r = 0.24) {
    // 동네 장소(반려견 놀이터·동물병원 등, js/three/town.js): 사각형 구역 + 장애물
    const zone = W.zones && W.zones[W.location]
    if (zone) {
      if (!(x > zone.x0 + r && x < zone.x1 - r && z > zone.z0 + r && z < zone.z1 - r)) return false
      return !(zone.obst || []).some(([x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r)
    }
    if (W.location === 'park') {
      // 소하로 보도 위만 걸을 수 있다 (가로수·가로등 띠와 차도로는 내려가지 않는다)
      const w = W.streetInfo.walk
      return x > w.x0 + r && x < w.x1 - r && z > w.z0 + r && z < w.z1 - r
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
    const pl = W.placeSky && W.placeSky[loc] // 동네 장소마다 하늘·안개·해 위치 (js/three/town.js)
    if (pl) {
      s.background.set(pl.bg)
      s.fog.color.set(pl.fog)
      s.fog.near = pl.near; s.fog.far = pl.far
      W.sun.position.set(pl.sun[0], pl.sun[1], pl.sun[2])
      W.sun.target.position.set(pl.at[0], pl.at[1], pl.at[2])
      W.lamps.forEach((l) => (l.visible = false))
      W.winLight.visible = false
    } else if (loc === 'park') {
      s.background.set(0xbfe6fb)
      s.fog.color.set(0xd6effb)
      s.fog.near = 30; s.fog.far = 95
      W.sun.position.set(PARK.x + 14, 16, PARK.z + 18) // 차도 쪽에서 비스듬히 드는 오후 햇살 → 보도에 가로수 그림자
      W.sun.target.position.set(PARK.x, 0, PARK.z + 10)
      W.lamps.forEach((l) => (l.visible = false))
      W.winLight.visible = false
    } else {
      s.background.set(0xf6e3c4)
      s.fog.color.set(0xf6e3c4)
      s.fog.near = 14; s.fog.far = 34
      W.sun.position.set(3, 12, 4)
      W.sun.target.position.set(0, 0, -1.5)
      W.lamps.forEach((l) => (l.visible = true))
      W.winLight.visible = true
    }
    W.sun.target.updateMatrixWorld()
    if (W.skyMat) setDay(W.day == null ? 1 : W.day)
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
    const out = W.location === 'park' // 야외는 한낮 햇살을 더 밝고 산뜻하게
    W.hemi.intensity = 0.25 + (out ? 0.42 : 0.3) * v
    W.sun.intensity = 0.12 + (out ? 0.85 : 0.5) * v
    W.sun.color.setHSL(0.1, 0.6 + 0.3 * (1 - v), 0.75 + 0.2 * v)
    W.winLight.intensity = 0.04 + 0.55 * v
    if (W.aptMat) W.aptMat.color.setRGB(0.25 + 0.75 * v, 0.25 + 0.73 * v, 0.3 + 0.66 * v)
    if (W.aptSide) W.aptSide.color.setRGB(0.81 * (0.25 + 0.75 * v), 0.78 * (0.25 + 0.75 * v), 0.71 * (0.3 + 0.7 * v))
    W.lamps[0].intensity = 0.25 + 0.75 * (1 - v)
    W.lamps[1].intensity = 0.2 + 0.4 * (1 - v)
    if (W.location === 'house') W.scene.background.copy(W.skyMat.color) // 집 안에서 배경은 창밖 하늘로만 보인다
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
    if (FREEZE && W.time >= FREEZE) W.timeScale = 0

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
    // fovT는 가로 화면 기준 세로 시야각이다. 세로 화면(휴대폰)에서는 좌우가 너무 좁아져
    // 가구가 화면을 채우고 강아지가 밖으로 밀려나므로, 화면비만큼 세로 시야를 넓혀 좌우 시야를 확보한다
    pl.fovCur = K.damp(pl.fovCur == null ? pl.fovT : pl.fovCur, pl.fovT, 9, dt)
    cam.fov = fitFov(pl.fovCur, cam.aspect)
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
