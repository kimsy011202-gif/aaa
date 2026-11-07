/* 산책 장소: 경기도 광명시 소하동 「소하로」 길거리.
   js/core/soha.js(OpenStreetMap API에서 받은 실제 지도 데이터)를 읽어 소하로 한 구간을 3D로 세운다.
     - 건물 순서·이름·층수는 실측 데이터 그대로, 소하로를 따라 잰 거리는 게임용으로 0.3배로 줄인다
     - 우리 집 단지(소하휴먼시아 3단지)의 담장·정문·아파트 동, 건너편 4단지
     - 1층 상가 간판(OSM에 등록된 실제 가게 + 일반 업종), 위층 학원·병원 간판, 옥상 건물 이름
     - 왕복 4차로(중앙 황색 실선·차선·횡단보도·신호등), 오가는 자동차, 은행나무 가로수, 가로등, 도로명판
   좌표: park 그룹 로컬(그룹 원점 = W.PARK). x = 소하로 진행 방향, z = 길을 가로지르는 방향.
   산책 동선(트랙)은 z = TRACK_R(11) 직선이며, z가 작은 쪽이 우리 집·상가, 큰 쪽이 차도다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const { mesh, group, toon, std, box, cyl, sphere } = K

  const Z = {
    facade: 8.75, // 가까운 쪽 건물 앞면 · 단지 담장
    walk0: 8.55, walk1: 12.25, // 보도 (보도블록 + 점자블록, 건물 밑까지 깐다)
    strip: 12.62, // 가로수·가로등 띠 중심
    curb: 13.0, // 연석
    road1: 27.0, // 건너편 연석
    far1: 30.4, // 건너편 보도 끝
    farFacade: 30.6,
  }
  const X0 = -72, X1 = 72
  const S_ORIGIN = 545, S_SCALE = 0.3 // 소하로 거리 s(m) → 게임 x = (s − 545) × 0.3
  const sx = (s) => (s - S_ORIGIN) * S_SCALE
  const LEVEL_H = 3.3

  // 일반 업종 간판 (특정 상호가 아니라 동네 상가에 흔한 업종 이름)
  const GROUND = [['편의점', '#2b7de9'], ['약국', '#1f9d55'], ['부동산', '#c8452c'], ['베이커리', '#b06b2c'], ['분식', '#e0612f'], ['치킨', '#e8a50f'], ['안경', '#3a4fa8'], ['꽃집', '#d8487a'], ['세탁소', '#2a9fb8'], ['반찬가게', '#6a8f2a'], ['휴대폰', '#e23b3b'], ['미용실', '#8a4fc8'], ['카페', '#5b3a29'], ['정육점', '#b52a2a']]
  const UPPER = [['수학학원', '#1f5fbf'], ['영어학원', '#d9432f'], ['태권도', '#c62828'], ['피아노', '#6b3fa0'], ['치과', '#0f8d8a'], ['내과의원', '#2b6cb0'], ['한의원', '#7a5a2a'], ['소아청소년과', '#2f9e44'], ['필라테스', '#c2185b'], ['미술학원', '#f08c00'], ['스터디카페', '#37474f'], ['독서실', '#455a64'], ['세무회계', '#1e3a8a'], ['안과', '#0b7285'], ['헤어', '#9c36b5'], ['노래연습장', '#d6336c']]

  /* ---------- 텍스처 ---------- */
  const FONT = "'Jua','Malgun Gothic','Apple SD Gothic Neo',sans-serif"
  function fitText(g, text, maxW, size, weight = 'bold') {
    g.font = `${weight} ${size}px ${FONT}`
    while (g.measureText(text).width > maxW && size > 8) { size -= 2; g.font = `${weight} ${size}px ${FONT}` }
    return size
  }
  function signTex(text, bg, fg = '#fff', { w = 512, h = 128, sub, border } = {}) {
    return K.canvasTex(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h)
      if (border) { g.strokeStyle = border; g.lineWidth = Math.max(4, h * 0.06); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth) }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'
      fitText(g, text, w * 0.88, Math.round(h * (sub ? 0.5 : 0.66)))
      g.fillText(text, w / 2, sub ? h * 0.38 : h * 0.53)
      if (sub) { fitText(g, sub, w * 0.8, Math.round(h * 0.24), 'normal'); g.fillText(sub, w / 2, h * 0.78) }
    })
  }
  // 상가 건물 외벽: 위층마다 창 띠 + 업종 간판 띠, 옥상 테두리. 1층은 3D 가게 앞면이 덮는다
  function plazaTex(floors, wallColor, seed) {
    const r = K.rng(seed)
    const W = 512, H = Math.round(512 * Math.min(2, floors / 4))
    return K.canvasTex(W, H, (g) => {
      g.fillStyle = wallColor; g.fillRect(0, 0, W, H)
      const fh = H / floors
      for (let f = 1; f < floors; f++) {
        const y = H - (f + 1) * fh
        g.fillStyle = '#5d7d99'; g.fillRect(W * 0.04, y + fh * 0.3, W * 0.92, fh * 0.52) // 창 띠
        g.fillStyle = 'rgba(255,255,255,.35)'
        for (let k = 0; k < 6; k++) g.fillRect(W * (0.04 + k * 0.153), y + fh * 0.3, 3, fh * 0.52) // 창살
        g.fillStyle = 'rgba(210,235,255,.45)'; g.fillRect(W * 0.06, y + fh * 0.34, W * 0.3, fh * 0.12)
        if (r() < 0.85) {
          const [txt, col] = UPPER[Math.floor(r() * UPPER.length)]
          g.fillStyle = col; g.fillRect(W * 0.06, y + fh * 0.05, W * 0.88, fh * 0.22) // 가로 간판 띠
          g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'
          fitText(g, txt, W * 0.8, Math.round(fh * 0.18))
          g.fillText(txt, W / 2, y + fh * 0.165)
        }
      }
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, W, 6) // 옥상 난간 그림자
    })
  }
  // 아파트 동 외벽: 베이지 벽 + 층마다 창·발코니, 위쪽에 단지 브랜드 글자
  function aptTex(levels, cols, brand, seed) {
    const r = K.rng(seed)
    const W = 256, H = Math.min(1024, levels * 40 + 60)
    return K.canvasTex(W, H, (g) => {
      g.fillStyle = '#efe7d8'; g.fillRect(0, 0, W, H)
      const top = 60, fh = (H - top) / levels, cw = W / cols
      for (let y = 0; y < levels; y++) for (let x = 0; x < cols; x++) {
        const px = x * cw, py = top + y * fh
        g.fillStyle = r() < 0.12 ? '#f6dc8a' : r() < 0.5 ? '#8fb0c8' : '#a6c0d3'
        g.fillRect(px + cw * 0.12, py + fh * 0.18, cw * 0.76, fh * 0.55)
        g.fillStyle = '#d8ceba'; g.fillRect(px + cw * 0.08, py + fh * 0.74, cw * 0.84, fh * 0.1) // 발코니 난간
      }
      g.fillStyle = '#d9cfbc'
      for (let x = 1; x < cols; x++) g.fillRect(x * cw - 2, top, 4, H - top)
      if (brand) {
        g.fillStyle = '#2f7d4a'; g.textAlign = 'center'; g.textBaseline = 'middle'
        fitText(g, brand, W * 0.86, 34)
        g.fillText(brand, W / 2, 30)
      }
    })
  }
  // 아파트 측벽: 창 없이 단지 브랜드 글자를 세로로 크게, 아래쪽은 짙은 띠
  function aptEndTex(levels, brand) {
    const W = 128, H = 512
    return K.canvasTex(W, H, (g) => {
      g.fillStyle = '#eee6d6'; g.fillRect(0, 0, W, H)
      g.fillStyle = '#d8ccb4'; g.fillRect(0, H - 40, W, 40)
      g.fillStyle = '#c9bea8'; g.fillRect(W * 0.46, 0, W * 0.08, H - 40)
      if (brand) {
        g.fillStyle = '#2f7d4a'; g.textAlign = 'center'; g.textBaseline = 'middle'
        const chars = [...brand]
        g.font = `bold 46px ${FONT}`
        chars.forEach((c, i) => g.fillText(c, W / 2, 50 + i * 52))
      }
    })
  }
  // 아스팔트 (자잘한 골재 점)
  const asphaltTex = (rep) => K.canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#55585d'; g.fillRect(0, 0, w, h)
    const r = K.rng(31)
    for (let i = 0; i < 1400; i++) { const v = 70 + Math.floor(r() * 50); g.fillStyle = `rgba(${v},${v},${v + 4},.55)`; g.fillRect(r() * w, r() * h, 2, 2) }
  }, rep)

  /* ---------- 소품 ---------- */
  const trunk = toon(0x7d5b3e)
  function ginkgo(parent, x, z, s, r) {
    const t = group({ pos: [x, 0, z], parent })
    mesh(cyl(0.1 * s, 0.16 * s, 2.6 * s, 10), trunk, { pos: [0, 1.3 * s, 0], parent: t })
    const c = [0xd9c84a, 0xcbd34c, 0x9cc85a][Math.floor(r() * 3)]
    const m1 = mesh(sphere(1, 14, 10), toon(c), { pos: [0, 3.6 * s, 0], scale: [0.95 * s, 1.7 * s, 0.95 * s], parent: t })
    const m2 = mesh(sphere(1, 12, 8), toon(c), { pos: [0.3 * s, 2.8 * s, 0.15 * s], scale: [0.65 * s, 0.8 * s, 0.65 * s], parent: t })
    if (HG.world && HG.world.foliage) HG.world.foliage.push({ kind: 'ginkgo', base: c, meshes: [m1, m2] })
    return t
  }
  function zelkova(parent, x, z, s, r) {
    const t = group({ pos: [x, 0, z], parent })
    mesh(cyl(0.16 * s, 0.24 * s, 1.9 * s, 10), trunk, { pos: [0, 0.95 * s, 0], parent: t })
    const c = [0x6fb35a, 0x7cc46b, 0x62a850][Math.floor(r() * 3)]
    const z1 = mesh(sphere(1, 14, 10), toon(c), { pos: [0, 2.9 * s, 0], scale: [1.5 * s, 0.95 * s, 1.5 * s], parent: t })
    const z2 = mesh(sphere(1, 12, 8), toon(c), { pos: [0.9 * s, 2.5 * s, 0.3 * s], scale: [0.95 * s, 0.7 * s, 0.95 * s], parent: t })
    const z3 = mesh(sphere(1, 12, 8), toon(c), { pos: [-0.85 * s, 2.6 * s, -0.35 * s], scale: [0.9 * s, 0.7 * s, 0.9 * s], parent: t })
    if (HG.world && HG.world.foliage) HG.world.foliage.push({ kind: 'zelkova', base: c, meshes: [z1, z2, z3] })
    return t
  }
  function car(parent, color) {
    const c = group({ parent })
    const body = toon(color)
    mesh(box(4.2, 0.62, 1.78), body, { pos: [0, 0.55, 0], parent: c })
    mesh(box(2.3, 0.62, 1.6), body, { pos: [-0.25, 1.15, 0], parent: c })
    const glass = toon(0x2c3a48)
    mesh(box(2.32, 0.46, 1.62), glass, { pos: [-0.25, 1.17, 0], scale: [1, 1, 1.001], parent: c })
    mesh(box(0.05, 0.42, 1.5), glass, { pos: [0.9, 1.15, 0], rot: [0, 0, -0.5], parent: c })
    ;[[1.35, 0.9], [-1.35, 0.9], [1.35, -0.9], [-1.35, -0.9]].forEach(([x, z]) => mesh(cyl(0.34, 0.34, 0.24, 14), toon(0x222428), { pos: [x, 0.34, z], rot: [Math.PI / 2, 0, 0], parent: c }))
    mesh(box(0.06, 0.16, 1.5), toon(0xfff6d8, { emissive: 0x444030 }), { pos: [2.1, 0.62, 0], parent: c }) // 전조등
    mesh(box(0.06, 0.14, 1.5), toon(0xd8443a), { pos: [-2.1, 0.66, 0], parent: c }) // 후미등
    return c
  }

  /* =========================================================
     짓기
     ========================================================= */
  function build(W, park) {
    const D = HG.soha || { street: '소하로', home: { name: '소하휴먼시아 3단지아파트' }, buildings: [], shops: [] }
    const STREET = D.street
    const HOME = D.home.name.replace(/아파트$/, '')
    const r = K.rng(17)
    const pillars = []
    const P = (x, z, rad = 0.12) => pillars.push({ x: W.PARK.x + x, z: W.PARK.z + z, r: rad })
    const G = -Math.PI / 2

    // 바닥: 단지 잔디 · 아스팔트 차도 · 보도
    mesh(new T.PlaneGeometry(160, 70), std(0xffffff, { map: K.grassTex([40, 18]) }), { rot: [G, 0, 0], pos: [0, 0, -26], cast: false, parent: park })
    mesh(new T.PlaneGeometry(160, 70), toon(0xb7b2a8), { rot: [G, 0, 0], pos: [0, 0, Z.far1 + 35], cast: false, parent: park })
    mesh(new T.PlaneGeometry(X1 - X0, Z.road1 - Z.curb), std(0xffffff, { map: asphaltTex([36, 4]) }), { rot: [G, 0, 0], pos: [0, 0.005, (Z.curb + Z.road1) / 2], cast: false, parent: park })
    const walkW = Z.curb - Z.walk0
    mesh(new T.PlaneGeometry(X1 - X0, walkW), std(0xffffff, { map: K.pavingTex([(X1 - X0) / 1.2, walkW / 1.2]) }), { rot: [G, 0, 0], pos: [0, 0.02, (Z.walk0 + Z.curb) / 2], cast: false, parent: park })
    mesh(new T.PlaneGeometry(X1 - X0, Z.far1 - Z.road1), std(0xffffff, { map: K.pavingTex([(X1 - X0) / 1.2, (Z.far1 - Z.road1) / 1.2]) }), { rot: [G, 0, 0], pos: [0, 0.02, (Z.road1 + Z.far1) / 2], cast: false, parent: park })
    // 화강석 연석 (높이 15cm)
    const curbMat = toon(0xc9c5bc)
    mesh(box(X1 - X0, 0.15, 0.2), curbMat, { pos: [0, 0.075, Z.curb], parent: park })
    mesh(box(X1 - X0, 0.15, 0.2), curbMat, { pos: [0, 0.075, Z.road1], parent: park })
    // 보도 중앙의 노란 점자블록(선형 유도)
    const tactile = std(0xffffff, { map: K.tactileTex([1, 3]) })
    for (let x = X0 + 0.5; x < X1; x += 1) mesh(box(0.3, 0.018, 1.0), tactile, { pos: [x, 0.03, 10.05], rot: [0, Math.PI / 2, 0], cast: false, parent: park }) // 줄무늬가 걷는 방향과 나란하다

    // 차선: 중앙 황색 복선 · 흰 점선 · 정지선 · 횡단보도
    const mid = (Z.curb + Z.road1) / 2
    const yellow = toon(0xf2c31b), white = toon(0xf4f2ea)
    ;[-0.12, 0.12].forEach((o) => mesh(box(X1 - X0, 0.012, 0.12), yellow, { pos: [0, 0.012, mid + o], cast: false, parent: park }))
    ;[mid - 3.5, mid + 3.5].forEach((z) => { for (let x = X0 + 2; x < X1; x += 8) mesh(box(3, 0.012, 0.13), white, { pos: [x, 0.012, z], cast: false, parent: park }) })
    const CW = 15 // 횡단보도 위치 (한빛프라자 앞)
    for (let z = Z.curb + 0.6; z < Z.road1 - 0.4; z += 0.95) mesh(box(4.0, 0.014, 0.5), white, { pos: [CW, 0.014, z], cast: false, parent: park })
    mesh(box(0.35, 0.014, (Z.road1 - Z.curb) / 2 - 0.3), white, { pos: [CW - 3.0, 0.014, Z.curb + (Z.road1 - Z.curb) / 4], cast: false, parent: park }) // 정지선
    mesh(box(0.35, 0.014, (Z.road1 - Z.curb) / 2 - 0.3), white, { pos: [CW + 3.0, 0.014, Z.road1 - (Z.road1 - Z.curb) / 4], cast: false, parent: park })
    ;[Z.walk1 - 0.15, Z.road1 + 0.55].forEach((z) => mesh(box(3.6, 0.02, 0.6), std(0xffffff, { map: K.tactileTex([4, 1]) }), { pos: [CW, 0.031, z], cast: false, parent: park })) // 횡단보도 앞 점형 블록

    /* ---------- 가로수 · 가로등 · 볼라드 · 도로명판 · 신호등 ---------- */
    const IRON = toon(0x3c4a43)
    for (let x = X0 + 4; x < X1; x += 8) {
      if (Math.abs(x - CW) < 3) continue
      ;[[Z.strip, 1], [Z.road1 + 0.8, -1]].forEach(([z, side]) => {
        mesh(box(1.1, 0.03, 1.1), toon(0x6f6a62), { pos: [x, 0.03, z], cast: false, parent: park }) // 철제 가로수 보호판
        mesh(box(0.9, 0.035, 0.9), toon(0x6b5440), { pos: [x, 0.035, z], cast: false, parent: park })
        ginkgo(park, x, z, side > 0 ? 0.95 : 0.9, r) // 소하로 가로수: 은행나무
        P(x, z, 0.2)
      })
    }
    const lampMat = toon(0x7b8591)
    for (let x = X0 + 8; x < X1; x += 16) {
      ;[[Z.strip + 0.1, 1], [Z.road1 + 0.45, -1]].forEach(([z, s]) => {
        const l = group({ pos: [x, 0, z], parent: park })
        mesh(cyl(0.07, 0.11, 7.5, 10), lampMat, { pos: [0, 3.75, 0], parent: l })
        mesh(box(0.05, 0.05, 1.9), lampMat, { pos: [0, 7.45, s * 0.9], parent: l })
        mesh(box(0.32, 0.12, 0.7), toon(0x8b95a0), { pos: [0, 7.4, s * 1.8], parent: l })
        mesh(box(0.26, 0.012, 0.56), K.basic(0xfff3c8), { pos: [0, 7.33, s * 1.8], cast: false, receive: false, parent: l })
        P(x, z, 0.12)
      })
    }
    for (let x = CW - 2; x <= CW + 2; x += 1) mesh(cyl(0.08, 0.09, 0.8, 10), toon(0x9aa2aa), { pos: [x, 0.4, Z.walk1 + 0.25], parent: park }) // 볼라드
    // 도로명판(파란 바탕 흰 글씨): "소하로"
    {
      const g = group({ pos: [-3.2, 0, Z.strip + 0.1], parent: park })
      mesh(cyl(0.05, 0.05, 3.2, 8), lampMat, { pos: [0, 1.6, 0], parent: g })
      const tex = signTex(STREET, '#1f4fa8', '#fff', { w: 512, h: 160, sub: STREET === '소하로' ? 'Soha-ro' : '', border: '#ffffff' })
      mesh(box(1.5, 0.48, 0.04), [lampMat, lampMat, lampMat, lampMat, K.basic(0xffffff, { map: tex }), K.basic(0xffffff, { map: tex })], { pos: [0, 3.0, 0], rot: [0, Math.PI / 2, 0], parent: g })
      P(-3.2, Z.strip + 0.1, 0.06)
    }
    // 보행 신호등 + 차량 신호등 (횡단보도)
    ;[[CW + 2.4, Z.walk1 + 0.2, 1], [CW - 2.4, Z.road1 + 0.35, -1]].forEach(([x, z, s]) => {
      const g = group({ pos: [x, 0, z], parent: park })
      mesh(cyl(0.06, 0.07, 3.0, 8), toon(0x5d6670), { pos: [0, 1.5, 0], parent: g })
      mesh(box(0.3, 0.6, 0.22), toon(0x2b2f33), { pos: [0, 2.6, 0], parent: g })
      mesh(box(0.2, 0.2, 0.02), K.basic(0x2fd36a), { pos: [0, 2.45, s * 0.12], cast: false, parent: g })
      mesh(box(0.2, 0.2, 0.02), K.basic(0x5a2020), { pos: [0, 2.75, s * 0.12], cast: false, parent: g })
      mesh(cyl(0.08, 0.1, 6.2, 10), toon(0x5d6670), { pos: [0, 3.1, s * -0.15], parent: g })
      mesh(box(0.08, 0.08, 5), toon(0x5d6670), { pos: [0, 6.1, s * 2.4], parent: g })
      const head = group({ pos: [0, 6.0, s * 4.6], parent: g })
      mesh(box(0.3, 0.32, 1.1), toon(0x2b2f33), { parent: head })
      ;[[0xd84a3a, -0.36], [0xf2b024, 0], [0x2fd36a, 0.36]].forEach(([c, o], i) => mesh(sphere(0.1, 10, 8), i === 0 ? K.basic(c) : toon(c), { pos: [s * -0.16, 0, o], parent: head }))
      P(x, z, 0.1)
    })

    /* ---------- 건물 ---------- */
    const near = D.buildings.filter((b) => b.d < 0), far = D.buildings.filter((b) => b.d > 0)
    const shopsFor = (b, side) => (D.shops || []).filter((p) => (p.d < 0) === (side < 0) && Math.abs(p.s - b.s) < Math.max(18, b.w * 0.6))
    const used = new Set()
    // 한 줄(같은 편) 건물을 x 순서대로 겹치지 않게 놓는다: 폭은 실측 폭을 줄이되 옆 건물과 닿지 않게
    function row(list, side) {
      const items = list.map((b) => ({ b, x: sx(b.s) })).filter((o) => o.x > X0 - 8 && o.x < X1 + 8).sort((a, b) => a.x - b.x)
      items.forEach((o, i) => {
        const prev = items[i - 1], next = items[i + 1]
        const room = Math.min(prev ? o.x - prev.x : 30, next ? next.x - o.x : 30)
        o.w = K.clamp(Math.min(o.b.w * 0.5, room - 1.6), 6, 24)
      })
      return items
    }
    const facadeZ = (side, set) => (side < 0 ? Z.facade - set : Z.farFacade + set)
    const wallColors = ['#e9dfcf', '#d7d2c8', '#c9a58a', '#efe9dd', '#d8c3a5', '#b9c3c9']

    function commercial({ b, x, w }, side, k) {
      const floors = Math.max(3, Math.min(11, b.levels || 4))
      const h = floors * LEVEL_H + 0.6
      const dep = K.clamp(b.dep * 0.5, 8, 16)
      const set = Math.abs(b.d) > 60 ? 6 : 0 // 소하로에서 한 줄 뒤에 있는 건물은 뒤로 물린다
      const fz = facadeZ(side, set)
      const g = group({ name: 'bld:' + (b.name || 'plaza'), pos: [x, 0, fz - (side < 0 ? dep / 2 : -dep / 2)], parent: park })
      const wall = wallColors[k % wallColors.length]
      const front = K.basic(0xffffff, { map: plazaTex(floors, wall, 40 + k) })
      const sideM = toon(new T.Color(wall).getHex())
      const mats = side < 0 ? [sideM, sideM, sideM, sideM, front, sideM] : [sideM, sideM, sideM, sideM, sideM, front]
      mesh(box(w, h, dep), mats, { pos: [0, h / 2, 0], parent: g })
      mesh(box(w + 0.3, 0.35, dep + 0.3), toon(0xb8b2a6), { pos: [0, h + 0.17, 0], parent: g }) // 옥상 난간
      const fs = side < 0 ? 1 : -1 // 앞면 방향 (+z 또는 −z)
      const fzLocal = fs * dep / 2
      // 옥상 건물 이름 간판
      if (b.name) {
        const tex = signTex(b.name, '#ffffff', '#1d2a44', { w: 512, h: 112, border: '#1d2a44' })
        mesh(box(Math.min(w * 0.7, b.name.length * 1.1 + 1.5), 1.1, 0.12), K.basic(0xffffff, { map: tex }), { pos: [0, h + 1.0, fzLocal - fs * 0.6], rot: [0, side < 0 ? 0 : Math.PI, 0], parent: g })
      }
      // 1층 가게: 유리 앞면 · 출입문 · 차양 · 간판
      const real = shopsFor(b, side).filter((p) => !used.has(p.name))
      const units = Math.max(2, Math.round(w / 3.6))
      const uw = w / units
      for (let u = 0; u < units; u++) {
        const ux = -w / 2 + uw * (u + 0.5)
        let name, col
        if (real.length && (u === 1 || u === units - 1)) { const p = real.shift(); used.add(p.name); name = p.name; col = p.kind === 'cafe' ? '#5b3a29' : '#b5452b' }
        else [name, col] = GROUND[Math.floor(r() * GROUND.length)]
        const z0 = fzLocal + fs * 0.02
        mesh(box(uw - 0.25, 2.5, 0.06), toon(0x35505f), { pos: [ux, 1.35, z0], parent: g }) // 쇼윈도
        mesh(box(uw * 0.85, 1.4, 0.07), K.basic(0x9fc7dc, { transparent: true, opacity: 0.55 }), { pos: [ux, 1.45, z0 + fs * 0.01], cast: false, parent: g })
        mesh(box(0.9, 2.15, 0.08), toon(0x2a3a44), { pos: [ux + uw * 0.28, 1.08, z0 + fs * 0.02], parent: g }) // 출입문
        const tex = signTex(name, col, '#fff', { w: 512, h: 128 })
        mesh(box(uw - 0.3, 0.75, 0.16), [sideM, sideM, sideM, sideM, K.basic(0xffffff, { map: tex }), K.basic(0xffffff, { map: tex })], { pos: [ux, 3.0, z0 + fs * 0.1], parent: g }) // 간판
        if (u % 2 === 0) mesh(box(uw - 0.4, 0.06, 0.9), toon(new T.Color(col).getHex()), { pos: [ux, 2.55, z0 + fs * 0.45], rot: [fs * 0.28, 0, 0], parent: g }) // 차양
        // 세로 돌출 간판 (위층 학원 등)
        if (u === units - 1 && floors > 3) {
          const [t2, c2] = UPPER[Math.floor(r() * UPPER.length)]
          const vt = K.canvasTex(96, 384, (cg, cw, ch) => {
            cg.fillStyle = c2; cg.fillRect(0, 0, cw, ch)
            cg.fillStyle = '#fff'; cg.textAlign = 'center'; cg.textBaseline = 'middle'
            const chars = [...t2].slice(0, 6)
            const fsz = Math.min(76, (ch - 20) / chars.length)
            cg.font = `bold ${fsz}px ${FONT}`
            chars.forEach((c, i) => cg.fillText(c, cw / 2, 14 + fsz * (i + 0.5)))
          })
          mesh(box(0.14, 3.6, 0.9), K.basic(0xffffff, { map: vt }), { pos: [w / 2 - 0.25, 6.4, fzLocal + fs * 0.5], parent: g })
        }
      }
      if (side < 0) P(x - w / 2, fz, 0.1)
    }

    // 소하휴먼시아 동은 소하로에 옆면(측벽)을 보이고 길게 안쪽으로 뻗어 있다(실측 폭 ≈12m, 깊이 ≈39m).
    // 길 쪽 측벽에는 창 대신 단지 브랜드 글자, 양 옆 긴 면에는 층마다 창·발코니가 있다
    function apartment({ b, x, w }, side, brand) {
      const lv = Math.max(8, Math.min(20, b.levels || 15))
      const h = lv * 2.9 + 1.5
      const dep = K.clamp((b.dep || 39) * 0.5, 12, 20)
      const set = K.clamp(Math.abs(b.d) * 0.22, 8, 13) // 단지 안쪽으로 물러선 동
      const fz = facadeZ(side, set)
      const endM = K.basic(0xffffff, { map: aptEndTex(lv, brand) })
      const longM = K.basic(0xffffff, { map: aptTex(lv, Math.max(4, Math.round(dep / 3.4)), '', 70 + Math.round(x * 3)) })
      const sideM = toon(0xe7decd)
      const mats = side < 0 ? [longM, longM, sideM, sideM, endM, sideM] : [longM, longM, sideM, sideM, sideM, endM]
      const g = group({ name: 'apt', pos: [x, 0, fz - (side < 0 ? dep / 2 : -dep / 2)], parent: park })
      mesh(box(w, h, dep), mats, { pos: [0, h / 2, 0], parent: g })
      mesh(box(w * 0.6, 2.6, dep * 0.3), toon(0xd5ccba), { pos: [0, h + 1.3, 0], parent: g }) // 옥탑
      mesh(box(w + 0.2, 0.4, dep + 0.2), toon(0xc9bfa9), { pos: [0, h, 0], parent: g })
    }

    // 우리 집 단지: 담장 · 생울타리 · 정문 · 단지 안 조경
    const homeItems = row(near.filter((b) => b.kind === 'apartments'), -1)
    const nearShops = row(near.filter((b) => b.kind !== 'apartments' && Math.abs(b.d) < 40), -1)
    const shopStart = nearShops.length ? nearShops[0].x - nearShops[0].w / 2 : 0
    const homeStart = X0
    const SIDE_ROAD = [shopStart - 7.5, shopStart - 1.5] // 단지와 상가 사이 골목길
    const fenceEnd = SIDE_ROAD[0]
    const GATE = [fenceEnd - 9, fenceEnd - 4] // 정문 (차량·보행 출입구)
    const fenceZ = Z.facade
    const fenceSeg = (a, b2) => {
      const len = b2 - a
      if (len < 0.5) return
      const cx = (a + b2) / 2
      mesh(box(len, 0.45, 0.3), toon(0xcfc7b8), { pos: [cx, 0.22, fenceZ], parent: park }) // 콘크리트 기단
      mesh(box(len, 0.05, 0.05), IRON, { pos: [cx, 1.45, fenceZ], parent: park })
      mesh(box(len, 0.05, 0.05), IRON, { pos: [cx, 0.85, fenceZ], parent: park })
      for (let x = a + 0.15; x < b2; x += 0.3) mesh(box(0.025, 1.05, 0.025), IRON, { pos: [x, 0.95, fenceZ], cast: false, parent: park })
      mesh(box(len, 1.0, 0.8), toon(0x4f8f4a), { pos: [cx, 0.5, fenceZ - 0.75], parent: park }) // 회양목 생울타리
    }
    fenceSeg(homeStart, GATE[0])
    fenceSeg(GATE[1], fenceEnd)
    // 골목길: 보도를 가로질러 안쪽으로 이어지는 이면도로 (보도는 턱 없이 이어진다)
    mesh(new T.PlaneGeometry(SIDE_ROAD[1] - SIDE_ROAD[0], 40), std(0xffffff, { map: asphaltTex([2, 10]) }), { rot: [G, 0, 0], pos: [(SIDE_ROAD[0] + SIDE_ROAD[1]) / 2, 0.008, Z.facade - 20], cast: false, parent: park })
    ;[SIDE_ROAD[0], SIDE_ROAD[1]].forEach((x) => mesh(box(0.15, 0.15, 40), curbMat, { pos: [x, 0.075, Z.facade - 20], parent: park }))
    // 정문 기둥 + 단지 이름 간판 + 경비실 + 차단기
    ;[GATE[0] - 0.4, GATE[1] + 0.4].forEach((x, i) => {
      mesh(box(0.8, 2.6, 0.8), toon(0xb9a68a), { pos: [x, 1.3, fenceZ], parent: park })
      if (i === 0) {
        const tex = signTex(HOME, '#2f6b46', '#fff', { w: 768, h: 128 })
        mesh(box(4.2, 0.62, 0.1), [IRON, IRON, IRON, IRON, K.basic(0xffffff, { map: tex }), K.basic(0xffffff, { map: tex })], { pos: [x + 0.2, 2.15, fenceZ + 0.45], parent: park })
      }
      P(x, fenceZ, 0.45)
    })
    {
      const gb = group({ pos: [GATE[1] + 2.0, 0, fenceZ - 2.2], parent: park }) // 경비실
      mesh(box(2.4, 2.6, 2.2), toon(0xe9e1d2), { pos: [0, 1.3, 0], parent: gb })
      mesh(box(1.4, 0.8, 0.05), K.basic(0x9fc7dc), { pos: [0, 1.6, 1.11], cast: false, parent: gb })
      mesh(box(2.8, 0.15, 2.6), toon(0x9a8c78), { pos: [0, 2.68, 0], parent: gb })
      const tex = signTex('경비실', '#ffffff', '#2f3b46', { w: 256, h: 96 })
      mesh(box(1.0, 0.36, 0.04), K.basic(0xffffff, { map: tex }), { pos: [0, 2.2, 1.12], parent: gb })
      mesh(box(4.0, 0.08, 0.08), toon(0xe0473a), { pos: [(GATE[0] + GATE[1]) / 2 - GATE[1] - 2.0 + 0.6, 1.0, 1.6], parent: gb }) // 차단기
    }
    // 단지 안 도로·조경수
    mesh(new T.PlaneGeometry(GATE[1] - GATE[0], 18), toon(0x8a8d90), { rot: [G, 0, 0], pos: [(GATE[0] + GATE[1]) / 2, 0.01, fenceZ - 9], cast: false, parent: park })
    for (let i = 0; i < 16; i++) {
      const x = homeStart + 4 + r() * (fenceEnd - homeStart - 8)
      if (x > GATE[0] - 1.5 && x < GATE[1] + 1.5) continue
      zelkova(park, x, fenceZ - 2.5 - r() * 3.5, 0.75 + r() * 0.4, r)
    }
    homeItems.forEach((o) => apartment(o, -1, '휴먼시아'))
    // 우리 집 단지 앞에 아파트가 데이터에 모자라면(먼 쪽 끝) 같은 단지 동을 이어 세운다
    for (let x = homeItems.length ? Math.min(...homeItems.map((o) => o.x - o.w / 2)) - 14 : -30; x > X0 - 10; x -= 15) apartment({ b: { levels: 15, d: -50 }, x, w: 11 }, -1, '휴먼시아')

    // 소하로 남쪽 상가 줄 (웅신아트 · 신성 · 한빛 · 제일 · 청학프라자 · 선우퓨처마크 …)
    nearShops.forEach((o, k) => commercial(o, -1, k))
    // 건너편: 4단지 아파트, 노블클래식 · 골든프라자 · 아이플렉스 · 광장프라자 · E-Mart …
    const farApt = row(far.filter((b) => b.kind === 'apartments'), 1)
    farApt.forEach((o) => apartment(o, 1, '휴먼시아'))
    for (let x = farApt.length ? Math.min(...farApt.map((o) => o.x - o.w / 2)) - 14 : -30; x > X0 - 10; x -= 15) apartment({ b: { levels: 12, d: 50 }, x, w: 11 }, 1, '휴먼시아')
    row(far.filter((b) => b.kind !== 'apartments' && Math.abs(b.d) < 50), 1).forEach((o, k) => commercial(o, 1, k + 3))
    // 먼 배경: 단지 너머로 보이는 아파트 숲 (안개에 잠긴다)
    for (let i = 0; i < 14; i++) {
      const x = X0 + 6 + i * 10 + r() * 4
      const h = 30 + r() * 18
      ;[[-48 - r() * 10, -1], [72 + r() * 10, 1]].forEach(([z]) => mesh(box(12, h, 9), toon(0xd9d2c2), { pos: [x, h / 2, z], cast: false, receive: false, parent: park }))
    }

    /* ---------- 오가는 자동차 (우측통행 왕복 4차로) ---------- */
    const lanes = [[mid - 5.2, -1], [mid - 1.8, -1], [mid + 1.8, 1], [mid + 5.2, 1]] // −x로 가는 차는 가까운 쪽, +x로 가는 차는 먼 쪽
    const cars = []
    const colors = [0xf2f2f0, 0x9aa1a8, 0x23262b, 0x2f5fa8, 0xf2f2f0, 0xa83232, 0x3d4a3f, 0xd8d4c8]
    for (let i = 0; i < 8; i++) {
      const [z, dir] = lanes[i % 4]
      const c = car(park, colors[i])
      c.position.set(X0 + ((i * 37) % (X1 - X0)), 0, z)
      c.rotation.y = dir > 0 ? 0 : Math.PI
      cars.push({ c, v: dir * (7 + (i % 3) * 1.6) })
    }
    W.add((dt) => {
      if (W.location !== 'park') return
      for (const o of cars) {
        let x = o.c.position.x + o.v * dt
        if (x > X1 + 6) x = X0 - 6
        if (x < X0 - 6) x = X1 + 6
        o.c.position.x = x
      }
    })

    return {
      pillars,
      // 관찰 카메라 CAM 03: 상가 건물 외벽(2층 높이)에 달려 가로수에 가리지 않고 보도를 비스듬히 내려다본다
      cctv: { pos: [W.PARK.x - 7.0, 4.4, W.PARK.z + Z.facade + 0.35], at: [W.PARK.x + 1.0, 0.45, W.PARK.z + 11.0] },
      walk: { x0: W.PARK.x + X0 + 6, x1: W.PARK.x + X1 - 6, z0: W.PARK.z + Z.facade + 0.1, z1: W.PARK.z + Z.walk1 - 0.05 },
      home: HOME, street: STREET,
    }
  }

  HG.street = { build, Z }
})()
