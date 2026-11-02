/* CameraObserverController: 문제 행동이 나오는 순간 관찰 카메라가 강아지에게 다가가 클로즈업하고,
   0.6배속 슬로우 모션으로 같은 장면을 다시 보여 준 뒤 원래 CCTV 앵글로 돌아온다.

   흐름  observe() → ① 줌인(행동 부위로 lerp) → ② 슬로우 + 포커스 링 + "[관찰 중]" 배너
                   → ③ 같은 연출을 다시 재생(리플레이) → ④ 원래 앵글로 부드럽게 복귀
   - 카메라는 CCTV 카메라 객체(W.cctv[id])를 직접 움직이고 끝나면 정확히 원래 포즈로 되돌린다.
   - 부위 타겟팅: 짖음·입질은 주둥이, 리드줄 당김은 목줄, 응시·경계는 머리, 그 외 몸통.
   - 취소: 앵글을 바꾸거나 건너뛰기를 누르면 즉시 복귀한다 (cancel()).
   - 시간 배율: 슬로우는 W.timeScale을 낮춰서 만든다. 카메라 움직임은 실제 시간 기준이라 슬로우에도 굼뜨지 않는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const $ = (id) => document.getElementById(id)

  const SLOW = 0.6 // 슬로우 모션 배속
  const PASS_MAX_MS = 7000 // 한 번 재생을 보여 주는 최대 시간 (긴 장면은 앞부분만)
  const TAIL_MS = 1600 // 동작이 끝난 뒤 여운 (짖음·으르렁 소리가 이어지는 구간)

  // 장면 → 포커스 부위 · 관찰 알림 문구
  const FOCUS = {
    bellRush: { part: 'mouth', label: '초인종 소리에 반응해 현관으로 돌진하며 경계성 짖음 발생' },
    guestLunge: { part: 'mouth', label: '손님에게 달려들며 입질을 시도' },
    stareGuest: { part: 'head', label: '손님을 노려보며 꼬리와 몸이 굳은 경계 반응' },
    leashExcite: { part: 'neck', label: '리드줄을 보자 펄쩍펄쩍 뛰며 과흥분' },
    walkPull: { part: 'neck', label: '리드줄을 팽팽하게 당기며 앞장서서 끌고 감' },
    otherFar: { part: 'head', label: '다른 강아지를 응시하며 몸이 굳음' },
    otherLunge: { part: 'mouth', label: '다른 강아지를 향해 짖으며 달려듦' },
    followGuardian: { part: 'body', label: '보호자를 졸졸 따라다니는 분리불안 신호' },
    bigGoodbye: { part: 'head', label: '긴 이별 인사 뒤 불안이 커지는 모습' },
    howlDoor: { part: 'mouth', label: '문이 닫히자 길게 하울링 — 분리불안 신호' },
    kennelRefuse: { part: 'mouth', label: '켄넬을 거부하고 쿠션을 물어뜯음' },
    eatGuard: { part: 'head', label: '몸을 낮추고 밥그릇을 지키는 자원 방어' },
    growlReach: { part: 'mouth', label: '손이 다가오자 낮게 으르렁거리는 경고' },
    snapToy: { part: 'mouth', label: '장난감을 치우려는 손을 덥석 무는 입질' },
    bondIgnore: { part: 'head', label: '장난감을 물고 왔지만 보호자가 반응하지 않음' },
    response: { part: 'body', label: '보호자의 대처에 강아지가 보이는 반응' },
  }
  // 부위별 촬영 거리(m, 몸집 1.0 기준) · 카메라 높이 · 화각 · 보는 각도(0이면 원래 CCTV 방향)
  const SHOT = {
    mouth: { dist: 1.45, up: 0.2, fov: 38, side: 0.85 },
    head: { dist: 1.75, up: 0.26, fov: 40, side: 0.7 },
    neck: { dist: 2.1, up: 0.34, fov: 42, side: 0.6 },
    body: { dist: 2.7, up: 0.55, fov: 46, side: 0 },
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d }

  class CameraObserver {
    constructor(world, { dog, sfx, glitch }) {
      this.W = world
      this.dog = dog
      this.sfx = sfx
      this.glitch = glitch || (() => {})
      this.tok = 0
      this.running = false
      this.mode = 'idle' // idle | follow | return
      this.cur = { pos: new T.Vector3(), look: new T.Vector3(), fov: 60, az: 0 }
      this.orig = { pos: new T.Vector3(), quat: new T.Quaternion(), fov: 60 }
      this.cam = null
      this.shot = SHOT.body
      this.tmp = new T.Vector3()
      this.focusPt = new T.Vector3()
      this.baseScale = 1
      this.buildRing()
      world.add((dt, t) => this.update(dt, t))
      const skip = $('ccObsSkip')
      if (skip) skip.addEventListener('click', () => this.cancel())
    }

    /* ---------- 포커스 링 (강아지 발밑에서 펄스) ---------- */
    buildRing() {
      const mat = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, side: T.DoubleSide })
      this.ring = new T.Group()
      const a = new T.Mesh(new T.RingGeometry(0.5, 0.58, 48), mat(0xffc94a, 0.9))
      const b = new T.Mesh(new T.RingGeometry(0.66, 0.69, 48), mat(0xffffff, 0.55))
      a.rotation.x = b.rotation.x = -Math.PI / 2
      a.position.y = b.position.y = 0.04
      a.renderOrder = b.renderOrder = 20
      this.ring.add(a, b)
      this.ring.visible = false
      this.W.scene.add(this.ring)
      this.ringA = a
      this.ringB = b
    }

    /* ---------- 부위 좌표 ---------- */
    partPoint(part, out) {
      const d = this.dog
      if (part === 'mouth') return d.head.localToWorld(out.set(0, 0.05, 0.2))
      if (part === 'head') return d.head.localToWorld(out.set(0, 0.1, 0.06))
      if (part === 'neck') return d.ring.getWorldPosition(out)
      return d.body.localToWorld(out.set(0, 0.1, 0.02))
    }

    // 개의 진행 방향에서 비스듬히 본 위치. 좌/우 중 원래 CCTV 카메라와 가까운 쪽을 고른다
    desired() {
      const d = this.dog
      const s = Math.max(0.5, d.size || 1)
      const sh = this.shot
      const f = this.partPoint(this.info.part, this.focusPt)
      const yaw = d.root.rotation.y
      const toCam = Math.atan2(this.orig.pos.x - f.x, this.orig.pos.z - f.z) // 원래 카메라 방향
      // 좌/우 비스듬한 앵글 두 개 + 원래 CCTV 방향(열려 있는 쪽) + 그 주변 + 뒤쪽. 막힌 곳은 update()가 걸러 낸다
      const cands = sh.side ? [yaw + sh.side, yaw - sh.side] : []
      cands.sort((a, b) => Math.abs(angDiff(a, toCam)) - Math.abs(angDiff(b, toCam)))
      cands.push(toCam, toCam + 0.6, toCam - 0.6, toCam + 1.2, toCam - 1.2, yaw + Math.PI)
      return { f, cands, dist: sh.dist * (0.55 + 0.45 * s), y: f.y + sh.up, fov: sh.fov }
    }

    /* ---------- 공개 API ---------- */
    // opts: { cam, beat, text, run, first, loops }  — 끝나면(원래 앵글 복귀까지) resolve
    async observe({ cam, beat, text, run, first, loops = 2 }) {
      const W = this.W
      if (this.running || !W.cctv[cam]) return
      const tok = ++this.tok
      const alive = () => tok === this.tok
      this.running = true
      this.cam = W.cctv[cam]
      this.camId = cam
      this.info = FOCUS[beat.act] || FOCUS.response
      this.shot = SHOT[this.info.part]
      // 원래 앵글 저장
      this.orig.pos.copy(this.cam.position)
      this.orig.quat.copy(this.cam.quaternion)
      this.orig.fov = this.cam.fov
      this.cur.pos.copy(this.cam.position)
      this.cur.look.copy(this.cam.position).add(this.tmp.set(0, 0, -4).applyQuaternion(this.cam.quaternion))
      this.cur.fov = this.cam.fov
      this.cur.az = Math.atan2(this.cam.position.x - this.dog.root.position.x, this.cam.position.z - this.dog.root.position.z)
      this.cur.r = Math.hypot(this.cam.position.x - this.dog.root.position.x, this.cam.position.z - this.dog.root.position.z)
      this.baseScale = W.timeScale
      W.timeScale = this.baseScale * SLOW
      this.mode = 'follow'
      this.ring.visible = true
      this.showOverlay(text || this.info.label, `1/${loops}`)
      this.sfx.tick()

      let P = first
      for (let i = 1; i <= loops && alive(); i++) {
        if (i > 1) {
          // 리플레이: 같은 연출을 처음부터 다시 (이전 연출은 epoch가 바뀌며 조용히 멈춘다)
          this.glitch()
          this.sfx.tick()
          this.showOverlay(text || this.info.label, `${i}/${loops}`)
          W.reset()
          P = run()
        }
        await Promise.race([P, sleep(PASS_MAX_MS)])
        if (!alive()) break
        await sleep(TAIL_MS)
      }
      if (alive()) await this.finish(tok)
    }

    // 즉시 복귀 (앵글 전환·건너뛰기·초기화)
    cancel() {
      if (!this.running) return
      this.tok++
      this.restoreNow()
    }

    async finish(tok) {
      this.W.timeScale = this.baseScale
      this.hideOverlay()
      this.ring.visible = false
      this.mode = 'return' // 원래 앵글로 부드럽게 날아간다
      while (this.mode === 'return' && tok === this.tok) await sleep(60)
    }

    restoreNow() {
      this.W.timeScale = this.baseScale || this.W.timeScale
      this.hideOverlay()
      this.ring.visible = false
      if (this.cam) {
        this.cam.position.copy(this.orig.pos)
        this.cam.quaternion.copy(this.orig.quat)
        this.cam.fov = this.orig.fov
        this.cam.updateProjectionMatrix()
      }
      this.mode = 'idle'
      this.running = false
    }

    /* ---------- 오버레이 ---------- */
    showOverlay(text, rep) {
      const o = $('ccObs')
      if (!o) return
      o.hidden = false
      $('ccObsText').textContent = text
      $('ccObsRep').textContent = `↻ ${rep} · ${SLOW}배속 슬로우`
      o.classList.remove('flash')
      void o.offsetWidth
      o.classList.add('flash')
    }
    hideOverlay() { const o = $('ccObs'); if (o) o.hidden = true }

    // 포커스 대상의 화면 좌표에 조준 표시를 붙인다
    placeReticle() {
      const r = $('ccReticle')
      if (!r) return
      const v = this.focusPt.clone().project(this.cam)
      const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05
      r.style.opacity = off ? 0 : 1
      r.style.left = ((v.x + 1) / 2) * 100 + '%'
      r.style.top = ((1 - v.y) / 2) * 100 + '%'
    }

    /* ---------- 매 프레임 ---------- */
    update(dt, t) {
      if (this.mode === 'idle' || !this.cam) return
      const W = this.W
      const rdt = dt / W.timeScale // 슬로우와 무관한 실제 시간
      const c = this.cur
      let tp, tl, tf
      if (this.mode === 'follow') {
        const g = this.desired()
        // 각도 후보마다 벽·가구에 막히지 않는 거리를 재고, 가장 멀리 확보되는(지금 각도와도 가까운) 쪽을 고른다
        const room = (a) => { let d = g.dist; for (; d > 0.5; d -= 0.1) if (W.free(g.f.x + Math.sin(a) * d, g.f.z + Math.cos(a) * d, 0.1)) break; return d }
        // 카메라와 강아지 사이에 가로등 기둥이 끼면 감점 (XZ 평면에서 선분–원 거리)
        const blocked = (x, z) => (W.pillars || []).some((p) => {
          const dx = g.f.x - x, dz = g.f.z - z, l2 = dx * dx + dz * dz || 1
          const u = Math.max(0, Math.min(0.92, ((p.x - x) * dx + (p.z - z) * dz) / l2))
          return Math.hypot(p.x - (x + dx * u), p.z - (z + dz * u)) < p.r + 0.15
        })
        let best = null
        for (const a of g.cands) {
          const d = room(a)
          const hide = W.location === 'park' && blocked(g.f.x + Math.sin(a) * d, g.f.z + Math.cos(a) * d) ? 0.7 : 0
          const score = d / g.dist - 0.1 * Math.abs(angDiff(a, c.az)) + (a === g.cands[0] ? 0.05 : 0) - hide
          if (!best || score > best.score) best = { a, d, score }
        }
        c.az += angDiff(best.a, c.az) * (1 - Math.exp(-2.4 * rdt)) // 보는 각도는 느리게 돈다
        c.r = K.damp(c.r, Math.min(best.d, room(c.az)), 4, rdt) // 돌아가는 도중에도 벽을 뚫지 않게 반지름을 맞춘다
        const d = c.r
        tp = this.tmp.set(g.f.x + Math.sin(c.az) * d, g.y + Math.max(0, g.dist - d) * 0.35, g.f.z + Math.cos(c.az) * d)
        tl = g.f
        tf = g.fov
        c.pos.lerp(tp, 1 - Math.exp(-3.2 * rdt))
        c.look.lerp(tl, 1 - Math.exp(-5.5 * rdt))
        c.fov = K.damp(c.fov, tf, 3, rdt)
        this.cam.position.copy(c.pos)
        this.cam.lookAt(c.look)
        this.cam.fov = c.fov
        this.cam.updateProjectionMatrix()
        // 포커스 링: 발밑에서 천천히 커졌다 줄어든다
        const rp = this.dog.root.position
        const s = Math.max(0.6, this.dog.size || 1) * (1 + Math.sin(t * 5) * 0.06)
        this.ring.position.set(rp.x, 0, rp.z)
        this.ring.scale.set(s, 1, s)
        this.ringA.material.opacity = 0.65 + Math.sin(t * 5) * 0.25
        this.ringB.scale.setScalar(1 + ((t * 0.8) % 1) * 0.25)
        this.ringB.material.opacity = 0.6 * (1 - ((t * 0.8) % 1))
        this.placeReticle()
      } else {
        // 복귀: 저장해 둔 원래 앵글(위치·방향·화각)로 부드럽게
        const k = 1 - Math.exp(-4 * rdt)
        c.pos.lerp(this.orig.pos, k)
        c.fov = K.damp(c.fov, this.orig.fov, 4, rdt)
        this.cam.position.copy(c.pos)
        this.cam.quaternion.slerp(this.orig.quat, k)
        this.cam.fov = c.fov
        this.cam.updateProjectionMatrix()
        if (c.pos.distanceTo(this.orig.pos) < 0.02 && Math.abs(c.fov - this.orig.fov) < 0.3 && this.cam.quaternion.angleTo(this.orig.quat) < 0.01) {
          this.restoreNow()
        }
      }
    }
  }

  HG.CameraObserver = CameraObserver
  HG.CameraObserverController = CameraObserver
  HG.observerFocus = FOCUS
})()
