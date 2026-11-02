/* Three.js 공용 도구: 툰 재질, 메시 생성, 보간(damp/ease), 절차적 캔버스 텍스처, 이모지 텍스처.
   모든 3D 모델은 외부 파일 없이 이 도구로 기본 도형을 조립해서 만든다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE

  // 3단계 명암 그라데이션 → 닌텐도풍 셀 셰이딩
  let grad = null
  function gradientMap() {
    if (!grad) {
      grad = new T.DataTexture(new Uint8Array([95, 175, 245]), 3, 1, T.RedFormat)
      grad.minFilter = grad.magFilter = T.NearestFilter
      grad.generateMipmaps = false
      grad.needsUpdate = true
    }
    return grad
  }

  const cache = new Map()
  function toon(color, o = {}) {
    const key = 't' + color + JSON.stringify(o)
    if (!o.unique && cache.has(key)) return cache.get(key)
    const { unique, ...rest } = o
    const m = new T.MeshToonMaterial({ color, gradientMap: gradientMap(), ...rest })
    if (!unique) cache.set(key, m)
    return m
  }
  function std(color, o = {}) {
    const key = 's' + color + JSON.stringify(o)
    if (!o.unique && cache.has(key)) return cache.get(key)
    const { unique, ...rest } = o
    const m = new T.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...rest })
    if (!unique) cache.set(key, m)
    return m
  }
  const basic = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o })

  // 자주 쓰는 지오메트리는 공유한다
  const geoCache = new Map()
  function geo(kind, ...a) {
    const key = kind + a.join(',')
    if (geoCache.has(key)) return geoCache.get(key)
    const g = new T[kind](...a)
    geoCache.set(key, g)
    return g
  }
  const sphere = (r = 1, w = 20, h = 14) => geo('SphereGeometry', r, w, h)
  const box = (x = 1, y = 1, z = 1) => geo('BoxGeometry', x, y, z)
  const cyl = (rt, rb, h, s = 18) => geo('CylinderGeometry', rt, rb, h, s)
  const capsule = (r, len, cs = 6, rs = 14) => geo('CapsuleGeometry', r, len, cs, rs)
  const cone = (r, h, s = 16) => geo('ConeGeometry', r, h, s)
  const torus = (r, tube, rs = 10, ts = 24, arc = Math.PI * 2) => geo('TorusGeometry', r, tube, rs, ts, arc)

  function mesh(g, mat, o = {}) {
    const m = new T.Mesh(g, mat)
    if (o.pos) m.position.set(...o.pos)
    if (o.rot) m.rotation.set(...o.rot)
    if (o.scale != null) typeof o.scale === 'number' ? m.scale.setScalar(o.scale) : m.scale.set(...o.scale)
    m.castShadow = o.cast !== false
    m.receiveShadow = o.receive !== false
    if (o.name) m.name = o.name
    if (o.parent) o.parent.add(m)
    return m
  }
  function group(o = {}) {
    const g = new T.Group()
    if (o.pos) g.position.set(...o.pos)
    if (o.rot) g.rotation.set(...o.rot)
    if (o.name) g.name = o.name
    if (o.parent) o.parent.add(g)
    return g
  }

  /* ---------- 보간 ---------- */
  // 프레임 속도와 무관하게 부드럽게 따라가는 지수 감쇠
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
  const lerp = (a, b, t) => a + (b - a) * t
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const ease = {
    linear: (t) => t,
    inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t,
    back: (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) },
  }
  // 결정적 의사난수 (같은 씨앗이면 같은 배치)
  function rng(seed = 1) {
    let s = seed >>> 0
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  }

  /* ---------- 절차적 텍스처 ---------- */
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new T.CanvasTexture(c)
    if (repeat) {
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.repeat.set(...repeat)
    }
    t.anisotropy = 4
    return t
  }
  const woodTex = (repeat) => canvasTex(256, 256, (g, w, h) => {
    const r = rng(7)
    const rows = 8
    for (let i = 0; i < rows; i++) {
      const tint = 200 + Math.floor(r() * 30)
      g.fillStyle = `rgb(${tint},${Math.floor(tint * 0.68)},${Math.floor(tint * 0.42)})`
      g.fillRect(0, (i * h) / rows, w, h / rows)
      g.strokeStyle = 'rgba(110,70,30,.35)'
      g.lineWidth = 2
      g.strokeRect(0, (i * h) / rows, w, h / rows)
      const off = r() * w
      g.beginPath(); g.moveTo(off, (i * h) / rows); g.lineTo(off, ((i + 1) * h) / rows); g.stroke()
      g.strokeStyle = 'rgba(120,80,40,.12)'
      for (let k = 0; k < 4; k++) {
        const y = (i * h) / rows + 4 + r() * (h / rows - 8)
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 3, w * 0.6, y - 3, w, y); g.stroke()
      }
    }
  }, repeat)
  const tileTex = (repeat, a = '#dcd2c2', b = '#cfc3b0') => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h)
    g.fillStyle = b; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2)
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeRect(0, 0, w / 2, h / 2)
  }, repeat)
  const grassTex = (repeat) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8fd07a'; g.fillRect(0, 0, w, h)
    const r = rng(3)
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(120,190,100,.6)' : 'rgba(170,225,140,.6)'
      g.fillRect(r() * w, r() * h, 2, 5)
    }
  }, repeat)
  const rugTex = () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f7d9a8'; g.fillRect(0, 0, w, h)
    g.strokeStyle = '#e9b973'; g.lineWidth = 10
    for (let i = 1; i < 5; i++) { g.beginPath(); g.arc(w / 2, h / 2, i * 26, 0, Math.PI * 2); g.stroke() }
    g.fillStyle = '#fff3dc'
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 118, h / 2 + Math.sin(a) * 118, 5, 0, 7); g.fill() }
  })

  /* ---------- 한국 생활 환경 텍스처 ---------- */
  // 밝은 오크 톤 강화마루: 긴 판재가 엇갈려 이어진다
  const laminateTex = (repeat) => canvasTex(256, 256, (g, w, h) => {
    const r = rng(5)
    const rows = 6
    for (let i = 0; i < rows; i++) {
      const y = (i * h) / rows
      const tint = 214 + Math.floor(r() * 18)
      g.fillStyle = `rgb(${tint},${Math.floor(tint * 0.82)},${Math.floor(tint * 0.6)})`
      g.fillRect(0, y, w, h / rows)
      g.strokeStyle = 'rgba(150,110,70,.10)'
      g.lineWidth = 1
      for (let k = 0; k < 5; k++) { const gy = y + 3 + r() * (h / rows - 6); g.beginPath(); g.moveTo(0, gy); g.bezierCurveTo(w * 0.3, gy + 2, w * 0.7, gy - 2, w, gy); g.stroke() }
      g.strokeStyle = 'rgba(120,85,50,.35)'
      g.lineWidth = 2
      g.strokeRect(0, y, w, h / rows)
      const off = (i % 2 ? 0.35 : 0.8) * w
      g.beginPath(); g.moveTo(off, y); g.lineTo(off, y + h / rows); g.stroke()
    }
  }, repeat)
  // 소형 고압 콘크리트 보도블록 (정사각 + 줄눈)
  const pavingTex = (repeat) => canvasTex(256, 256, (g, w, h) => {
    const n = 4, s = w / n, r = rng(21)
    g.fillStyle = '#8d8a84'; g.fillRect(0, 0, w, h)
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 176 + Math.floor(r() * 22)
      g.fillStyle = `rgb(${v},${v - 3},${v - 9})`
      g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4)
      g.fillStyle = 'rgba(90,86,80,.18)'
      for (let k = 0; k < 14; k++) g.fillRect(i * s + 3 + r() * (s - 8), j * s + 3 + r() * (s - 8), 2, 2)
    }
  }, repeat)
  // 시각장애인용 노란 점자블록 (선형 유도 블록)
  const tactileTex = (repeat) => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f3c614'; g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffe36a'
    for (let i = 0; i < 4; i++) g.fillRect(w * (0.12 + i * 0.22), 6, w * 0.1, h - 12)
    g.fillStyle = 'rgba(140,100,0,.35)'
    for (let i = 0; i < 4; i++) g.fillRect(w * (0.22 + i * 0.22), 6, 3, h - 12)
    g.strokeStyle = 'rgba(120,85,0,.5)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h)
  }, repeat)
  // 횡단보도: 아스팔트 + 흰 줄무늬
  const crosswalkTex = (repeat) => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#5b5e63'; g.fillRect(0, 0, w, h)
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h * 0.55)
  }, repeat)
  // 아파트 단지 외벽: 베이지 벽 + 창 격자
  const aptTex = (repeat) => canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#ece4d4'; g.fillRect(0, 0, w, h)
    for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y * 3) % 7 === 0 ? '#f6dc8a' : '#9db6c9'
      g.fillRect(x * 32 + 6, y * 16 + 4, 20, 10)
    }
    g.fillStyle = '#c9bfa9'; g.fillRect(0, h - 10, w, 10)
  }, repeat)
  // 배변패드: 흰 바탕 + 하늘색 격자
  const padTex = () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#fbfdff'; g.fillRect(0, 0, w, h)
    g.strokeStyle = '#a8d4f0'; g.lineWidth = 2
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo((i * w) / 8, 0); g.lineTo((i * w) / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, (i * h) / 8); g.lineTo(w, (i * h) / 8); g.stroke() }
    g.strokeStyle = '#7fb7e0'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6)
  })
  // 롤매트(디딤매트): 베이지 바탕에 굵은 골
  const rollMatTex = (repeat) => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#d8b98a'; g.fillRect(0, 0, w, h)
    g.fillStyle = '#c9a572'
    for (let i = 0; i < 8; i++) g.fillRect(0, i * 16 + 10, w, 4)
    g.fillStyle = 'rgba(255,255,255,.18)'
    for (let i = 0; i < 8; i++) g.fillRect(0, i * 16 + 4, w, 2)
  }, repeat)

  // 이모지 → 스프라이트용 텍스처 (감정 표현)
  const emojiCache = new Map()
  function emojiTex(e) {
    if (emojiCache.has(e)) return emojiCache.get(e)
    const t = canvasTex(128, 128, (g, w, h) => {
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = "96px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif"
      g.fillText(e, w / 2, h / 2 + 6)
    })
    emojiCache.set(e, t)
    return t
  }

  HG.kit = { T, toon, std, basic, sphere, box, cyl, capsule, cone, torus, geo, mesh, group, damp, lerp, clamp, ease, rng, canvasTex, woodTex, tileTex, grassTex, rugTex, laminateTex, pavingTex, tactileTex, crosswalkTex, aptTex, padTex, rollMatTex, emojiTex }
})()
