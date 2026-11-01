/* 3D 곡선 리드줄: 손(또는 사람 손)과 강아지 목줄 고리를 CatmullRomCurve3 + TubeGeometry로 매 프레임 잇는다.
   - 거리가 줄 길이보다 짧으면 아래로 처진 J자 곡선이 되고, 살짝 출렁인다 → 초록색
   - 줄 길이에 가까워질수록 곧게 펴지며 붉게 변한다 (텐션 경고)
   tension: 0(느슨) ~ 1(팽팽) */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE

  const SLACK = new T.Color(0x3fbf62)
  const TAUT = new T.Color(0xe5483b)

  class Leash {
    constructor(world, length = 2.1) {
      this.world = world
      this.length = length
      this.from = null // () => Vector3
      this.to = null
      this.tension = 0
      this.mat = new T.MeshToonMaterial({ color: SLACK.clone(), gradientMap: null })
      this.mesh = new T.Mesh(new T.BufferGeometry(), this.mat)
      this.mesh.castShadow = true
      this.mesh.frustumCulled = false
      this.mesh.visible = false
      world.scene.add(this.mesh)
      this.wob = 0
      world.add((dt, t) => this.update(dt, t))
    }
    attach(from, to, length) {
      this.from = from
      this.to = to
      if (length) this.length = length
      this.mesh.visible = true
      return this
    }
    detach() { this.from = this.to = null; this.mesh.visible = false; this.tension = 0; return this }

    update(dt, t) {
      if (!this.from || !this.to) return
      const a = this.from()
      const b = this.to()
      const dist = a.distanceTo(b)
      const L = this.length
      const target = K.clamp((dist - L * 0.72) / (L * 0.26), 0, 1)
      this.tension = K.damp(this.tension, target, 10, dt)
      // 줄 길이가 남는 만큼 아래로 처진다 (J자). 출렁임은 느슨할수록 크다
      const slack = Math.sqrt(Math.max(0, L * L - dist * dist)) * 0.5
      this.wob += dt * 5
      const pts = []
      const N = 7
      for (let i = 0; i <= N; i++) {
        const u = i / N
        const p = new T.Vector3().lerpVectors(a, b, u)
        const bell = Math.sin(u * Math.PI)
        // 손 쪽이 높으니 처짐의 가장 낮은 곳은 강아지 쪽으로 치우친다 → J자
        const skew = Math.sin(Math.pow(u, 0.75) * Math.PI)
        p.y -= slack * skew * (1 - this.tension)
        p.y = Math.max(0.015, p.y)
        p.x += Math.sin(this.wob + u * 4) * 0.02 * bell * (1 - this.tension)
        p.z += Math.cos(this.wob * 0.8 + u * 3) * 0.02 * bell * (1 - this.tension)
        pts.push(p)
      }
      const curve = new T.CatmullRomCurve3(pts)
      const g = new T.TubeGeometry(curve, 40, 0.011, 6, false)
      this.mesh.geometry.dispose()
      this.mesh.geometry = g
      this.mat.color.copy(SLACK).lerp(TAUT, this.tension)
      this.mat.emissive = this.mat.emissive || new T.Color()
      this.mat.emissive.copy(TAUT).multiplyScalar(this.tension > 0.85 ? 0.25 + Math.sin(t * 20) * 0.15 : 0)
    }
  }

  HG.Leash = Leash
})()
