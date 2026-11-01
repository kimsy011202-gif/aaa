/* 1인칭 현장 실습 미니게임. 모두 Promise<'perfect'|'good'|'miss'>를 돌려준다.
   - block   보디블로킹 스텝: A/D로 강아지가 달려오는 줄에 서고, 파란 원 안에 들어오면 Space로 한 발 나선다
   - palm    손바닥 거절 시그널: 강아지가 나를 볼 때(👀) Space/마우스를 누른 채로 버텨 앉힌다
   - leash   리드줄 텐션 조절: 걷다가 줄이 붉게 팽팽해지기 전에 Space/마우스를 눌러 멈춰 선다
   - clicker 클리커 보상: 목표 행동(앉기·눈맞춤·켄넬·내려놓기)이 나온 순간 C/클릭
   #skill 패널의 data-want 속성은 지금 해야 할 입력이다 (자동 테스트가 읽는다). */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const V = (x, z) => new T.Vector3(x, 0, z)

  function Minigames(W, cast, D) {
    const { dog, hands, fx, leash } = cast
    const sfx = HG.sfx
    const el = document.getElementById('skill')
    const K = HG.kit

    // 입력: 키보드 + 패널 버튼(터치/마우스). down/up 상태와 한 번 누름(press) 이벤트
    const input = { down: false, press: null, onKey: null }
    function bindInput(map) {
      const kd = (e) => {
        if (e.repeat) return
        const k = e.key.toLowerCase()
        const act = map[k] || (k === ' ' ? map.space : null)
        if (!act) return
        e.preventDefault()
        if (act === 'hold') input.down = true
        else input.press = act
      }
      const ku = (e) => { const k = e.key.toLowerCase(); if ((map[k] || (k === ' ' ? map.space : null)) === 'hold') input.down = false }
      const pd = (e) => {
        const b = e.target.closest('[data-in]')
        if (!b) return
        e.preventDefault()
        if (b.dataset.in === 'hold') input.down = true
        else input.press = b.dataset.in
      }
      const pu = () => { input.down = false }
      document.addEventListener('keydown', kd)
      document.addEventListener('keyup', ku)
      el.addEventListener('pointerdown', pd)
      window.addEventListener('pointerup', pu)
      return () => {
        document.removeEventListener('keydown', kd)
        document.removeEventListener('keyup', ku)
        el.removeEventListener('pointerdown', pd)
        window.removeEventListener('pointerup', pu)
        input.down = false
        input.press = null
      }
    }
    const take = () => { const p = input.press; input.press = null; return p }

    function panel(title, html) {
      el.hidden = false
      el.innerHTML = `<div class="sk-title">${title}</div>${html}`
      el.dataset.want = 'none'
    }
    function done(grade, unbind, cleanup) {
      unbind()
      if (cleanup) cleanup()
      el.dataset.want = 'none'
      el.dataset.result = grade
      ;(grade === 'miss' ? sfx.bad : grade === 'perfect' ? sfx.chime : sfx.good)()
      return W.wait(0.7).then(() => { el.hidden = true; el.innerHTML = ''; delete el.dataset.result; return grade })
    }
    const dots = (n, hit, miss) => `<div class="sk-dots">${Array.from({ length: n }, (_, i) => `<i class="${i < hit ? 'hit' : i < hit + miss ? 'miss' : ''}"></i>`).join('')}</div>`

    /* =========================================================
       보디블로킹 스텝
       ========================================================= */
    async function block() {
      const LANES = [-0.85, 0, 0.85]
      const order = [2, 0, 1] // 결정적 순서
      const baseZ = -4.55
      let lane = 1
      let hits = 0, perfect = 0, misses = 0
      W.placePlayer(V(0, baseZ), new T.Vector3(0, 0.4, 1))
      hands.setPose('block')
      const unbind = bindInput({ a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', space: 'step' })
      const zone = fx.ring(V(0, baseZ + 1.45), 0.45, 0x3e85c8)
      const ui = () => panel('🛡 보디블로킹 스텝', `${dots(3, hits, misses)}<div class="sk-lanes">${LANES.map((_, i) => `<i class="${i === lane ? 'me' : ''}"></i>`).join('')}</div>
        <div class="sk-btns"><button type="button" data-in="left">◀ A</button><button type="button" class="big" data-in="step">막기! <kbd>Space</kbd></button><button type="button" data-in="right">D ▶</button></div>`)
      ui()
      let px = 0
      const stopMove = W.add((dt) => {
        px = K.damp(px, LANES[lane], 12, dt)
        W.player.pos.x = px
        zone.move(V(px, baseZ + 1.45))
      })
      for (let r = 0; r < 3; r++) {
        const target = order[r]
        const lx = LANES[target]
        dog.place(lx, 1.6, Math.PI).setPose('alert', 'angry')
        dog.lookAt(null)
        fx.emote(dog.emoteAnchor, 'alert')
        dog.bark(1)
        await W.wait(1.0)
        dog.setPose('lunge', 'angry')
        let result = null
        dog.moveTo(V(lx, baseZ + 0.15), { max: 2.6, accel: 4, keepSpeed: true })
        // 매 프레임 판정
        await new Promise((res) => {
          const off = W.add(() => {
            const z = dog.root.position.z
            const dz = z - (baseZ + 1.45)
            const inZone = Math.abs(dz) < 0.45
            const laneOk = lane === target
            el.dataset.want = !laneOk ? (lane < target ? 'right' : 'left') : inZone ? 'space' : 'none'
            const p = take()
            if (p === 'left' && lane > 0) { lane -= 1; ui() }
            if (p === 'right' && lane < 2) { lane += 1; ui() }
            if (p === 'step') {
              if (laneOk && inZone) result = Math.abs(dz) < 0.2 ? 'perfect' : 'good'
              else if (laneOk && dz > 0) result = 'early'
              else result = 'miss'
            }
            if (!result && z < baseZ + 0.75) result = 'miss'
            if (result) { off(); res() }
          })
        })
        dog.stop()
        if (result === 'perfect' || result === 'good') {
          hits++
          if (result === 'perfect') perfect++
          // 한 발 나서며 막는다
          W.walkTo(V(px, baseZ + 0.35), { speed: 2.4 })
          sfx.block()
          fx.wave(dog.root.position)
          W.shake(0.04)
          W.punch(62, 70)
          dog.setPose('stand', 'anxious')
          await dog.moveTo(V(lx, dog.root.position.z + 0.7), { max: 0.8, back: true })
          dog.setPose('sit', 'calm').lookAt(W.fpCam)
          fx.emote(dog.emoteAnchor, 'curious')
          await W.walkTo(V(px, baseZ), { speed: 1.5 })
        } else {
          misses++
          sfx.bad()
          dog.setPose('rear', 'angry')
          dog.bark(2)
          fx.emote(dog.emoteAnchor, 'angry')
          W.shake(0.03)
          await W.wait(0.9)
        }
        ui()
        await W.wait(0.4)
      }
      stopMove()
      zone.remove()
      const grade = hits === 3 && perfect >= 2 ? 'perfect' : hits >= 2 ? 'good' : 'miss'
      return done(grade, unbind)
    }

    /* =========================================================
       손바닥 거절 시그널
       ========================================================= */
    async function palm() {
      const need = 2
      let ok = 0, errors = 0
      dog.place(W.player.pos.x + 0.1, W.player.pos.z - 1.2, Math.PI).setPose('rear', 'excited')
      dog.faceTo(W.player.pos, true)
      hands.setPose('rest')
      const unbind = bindInput({ space: 'hold', h: 'hold' })
      const ui = (holdPct = 0) => panel('✋ 손바닥 거절 시그널', `${dots(need, ok, 0)}<div class="sk-meter"><i style="width:${Math.round(holdPct * 100)}%"></i></div>
        <div class="sk-btns"><button type="button" class="big" data-in="hold">✋ 손바닥 펴기 (누르고 있기) <kbd>Space</kbd></button></div>`)
      ui()
      let t = 0, hold = 0, phase = 'busy', phaseT = 0, cycle = 0
      const meter = () => el.querySelector('.sk-meter i')
      await new Promise((res) => {
        const off = W.add((dt) => {
          t += dt
          phaseT += dt
          // 강아지 상태: busy(펄쩍/딴짓) → look(나를 봄, 1.4초) → busy …
          if (phase === 'busy' && phaseT > 1.6) {
            phase = 'look'; phaseT = 0
            dog.setPose('stand', 'curious').lookAt(W.fpCam)
            fx.emote(dog.emoteAnchor, 'look', { particles: false })
          } else if (phase === 'look' && phaseT > 1.5 && hold <= 0) {
            phase = 'busy'; phaseT = 0; cycle++
            dog.lookAt(null).setPose(cycle % 2 ? 'sniff' : 'rear', 'excited')
          }
          if (phase === 'busy' && Math.floor(phaseT * 2.5) % 2 === 0 && dog.pose === 'rear' && Math.random() < 0.02) dog.bark(1, 1.2)
          // 입력
          if (input.down) {
            hands.setPose('palm')
            if (phase === 'look' || phase === 'holding') {
              phase = 'holding'
              hold += dt / 1.2
              if (hold >= 1) {
                ok++
                hold = 0
                phase = 'reward'; phaseT = 0
                dog.setPose('sit', 'calm')
                fx.emote(dog.emoteAnchor, 'love')
                sfx.chime()
              }
            } else if (phase === 'busy' && phaseT > 0.1) {
              // 딴짓할 때 손바닥은 통하지 않는다
              errors++
              phaseT = 0
              fx.emote(dog.emoteAnchor, 'curious', { particles: false })
              sfx.bad()
              input.down = false
            }
          } else {
            if (phase !== 'reward') hands.setPose('rest')
            if (phase === 'holding') {
              // 너무 일찍 손을 내렸다
              errors++
              hold = 0
              phase = 'busy'; phaseT = 0
              dog.lookAt(null).setPose('rear', 'excited')
              dog.bark(1, 1.25)
            }
          }
          if (phase === 'reward' && phaseT > 1.4) {
            if (ok >= need) { off(); return res() }
            phase = 'busy'; phaseT = 0
            dog.setPose('rear', 'excited').lookAt(null)
            hands.setPose('rest')
          }
          el.dataset.want = phase === 'look' && !input.down ? 'press' : phase === 'holding' ? 'hold' : phase === 'reward' && input.down ? 'release' : 'none'
          const m = meter()
          if (m) m.style.width = Math.round(Math.min(1, hold) * 100) + '%'
          if (el.querySelector('.sk-dots') && el.dataset.ok != String(ok)) { el.dataset.ok = ok; ui(hold) }
          if (t > 40) { off(); res() }
        })
      })
      hands.setPose('rest')
      const grade = ok < need ? 'miss' : errors === 0 ? 'perfect' : errors <= 2 ? 'good' : 'miss'
      return done(grade, unbind)
    }

    /* =========================================================
       리드줄 텐션 조절
       ========================================================= */
    async function leashWalk() {
      W.setLocation('park')
      let a = Math.PI / 2 + 0.6 // 트랙 위 각도 (시계 반대 방향으로 감소하며 걷는다)
      const R = W.TRACK_R
      W.placePlayer(W.trackPoint(a, -0.25), W.trackPoint(a - 0.3, 0))
      const dp = W.trackPoint(a - 0.1, 0.25)
      dog.place(dp.x, dp.z, -Math.PI).setPose('stand', 'excited')
      hands.setPose('leash')
      leash.attach(() => hands.anchorWorld(), () => dog.collarWorld(), 2.1)
      const unbind = bindInput({ space: 'hold', s: 'hold' })
      panel('🦮 리드줄 텐션 조절', `<div class="sk-tension"><span>느슨 J자</span><div class="sk-meter tension"><i></i></div><span>팽팽!</span></div>
        <div class="sk-btns"><button type="button" class="big" data-in="hold">🛑 멈춰 서기 (누르고 있기) <kbd>Space</kbd></button></div>
        <div class="sk-sub">초록 유지 <b class="sk-green">0</b>%</div>`)
      const DUR = 16
      let t = 0, green = 0, red = 0, stoppedT = 0
      // 강아지의 앞서가려는 욕구: 정해진 시점마다 확 당긴다
      const surges = [2.2, 5.6, 9.0, 12.4]
      let lead = 0.9
      await new Promise((res) => {
        const off = W.add((dt) => {
          t += dt
          const stopped = input.down
          if (!stopped) { a -= (0.95 / R) * dt; stoppedT = 0 } else stoppedT += dt
          const p = W.trackPoint(a, -0.25)
          W.player.pos.x = p.x
          W.player.pos.z = p.z
          W.player.walking = stopped ? 0 : 1
          W.player.bob = stopped ? 0 : Math.sin(t * 9) * 0.02
          W.lookAt(W.trackPoint(a - 0.35, 0.1).setY(0.6))
          // 앞서 나가려는 정도
          const surge = surges.some((s) => t > s && t < s + 1.8)
          const want = stopped ? (stoppedT > 0.7 ? 0.45 : Math.min(lead + dt * 1.5, 2.25)) : surge ? 2.4 : 0.95
          lead = K.damp(lead, want, surge && !stopped ? 2.2 : 3, dt)
          if (stopped && stoppedT > 0.7) dog.lookAt(W.fpCam)
          else dog.lookAt(null)
          const target = W.trackPoint(a - lead / R, 0.3)
          dog.steer(target, dt, surge && !stopped ? 2.6 : 1.8, 5)
          dog.setPose(surge && !stopped ? 'lunge' : 'stand', surge && !stopped ? 'excited' : stopped && stoppedT > 0.7 ? 'happy' : 'calm')
          const ten = leash.tension
          if (ten < 0.5) green += dt
          if (ten > 0.9) red += dt
          el.dataset.want = !stopped && ten > 0.42 ? 'hold' : stopped && (stoppedT > 1.0 && ten < 0.35) ? 'go' : stopped ? 'hold' : 'none'
          const m = el.querySelector('.tension i')
          if (m) { m.style.width = Math.round(ten * 100) + '%'; m.style.background = ten > 0.75 ? '#e5483b' : ten > 0.45 ? '#f2b54a' : '#3fbf62' }
          const g = el.querySelector('.sk-green')
          if (g) g.textContent = Math.round((green / Math.max(0.01, t)) * 100)
          if (t >= DUR) { off(); res() }
        })
      })
      dog.stop()
      W.player.walking = 0
      W.player.bob = 0
      const ratio = green / DUR
      const grade = ratio >= 0.78 && red < 1 ? 'perfect' : ratio >= 0.55 ? 'good' : 'miss'
      return done(grade, unbind)
    }

    /* =========================================================
       클리커 보상
       ========================================================= */
    async function clicker(target) {
      const need = 3
      let hits = 0, misses = 0
      hands.setPose('clicker')
      const unbind = bindInput({ c: 'click', space: 'click' })
      const label = { sit: '조용히 앉기', look: '보호자 쳐다보기', kennel: '켄넬에 들어가 엎드리기', drop: '장난감 내려놓기' }[target]
      const ui = () => panel('🔘 클리커 보상', `${dots(need, hits, 0)}<div class="sk-sub">목표 행동: <b>${label}</b></div>
        <div class="sk-btns"><button type="button" class="big" data-in="click">🔘 딸깍! <kbd>C</kbd></button></div>`)
      ui()
      const home = W.player.pos.clone()
      const front = (dx, dz) => V(home.x + dx, home.z + dz)
      let open = false
      // 목표 행동 하나를 연출하고, 그 순간에만 window를 연다
      async function routine(i) {
        if (target === 'sit') {
          dog.setPose('stand', 'excited')
          await dog.moveTo(front(i % 2 ? 0.5 : -0.5, -1.4), { max: 1.2, face: home })
          dog.bark(1, 1.2)
          await W.wait(0.5)
          dog.setPose('sit', 'calm').lookAt(W.fpCam)
          await W.wait(0.35)
        } else if (target === 'look') {
          const op = W.trackPoint(Math.PI / 2 + 0.25 - i * 0.05, -0.9)
          other.root.visible = true
          other.place(op.x, op.z, 0).setPose('stand', 'happy')
          dog.lookAt(other.head).setPose('alert', 'curious')
          await W.wait(1.3)
          dog.lookAt(W.fpCam).setPose('sit', 'happy')
          fx.emote(dog.emoteAnchor, 'look', { particles: false })
          await W.wait(0.2)
        } else if (target === 'kennel') {
          dog.setPose('stand', 'calm').lookAt(null)
          await dog.moveTo([V(2.5, 2.2), V(3.0, 2.9), V(3.7, 2.9)], { max: 1.1 })
          dog.faceTo(V(2.6, 2.9))
          dog.setPose('down', 'calm')
          await W.wait(0.45)
        } else if (target === 'drop') {
          if (!dog.carry) dog.hold(W.toy)
          dog.setPose('stand', 'excited').lookAt(W.fpCam)
          await W.wait(1.1)
          hands.setPose('treat')
          await W.wait(0.5)
          dog.drop(W.house)
          dog.setPose('sit', 'curious')
          await W.wait(0.15)
        }
        open = true
        await W.wait(0.95)
        open = false
      }
      async function reset() {
        if (target === 'kennel') await dog.moveTo([V(2.6, 2.9), V(1.8, 2.2)], { max: 1.2 })
        if (target === 'drop') { await W.wait(0.4); dog.hold(W.toy) }
        if (target === 'sit') { dog.setPose('stand', 'excited'); await dog.moveTo(front(0, -2.2), { max: 1.2 }) }
        hands.setPose('clicker')
      }
      const other = cast.other
      let clicked = false
      const off = W.add(() => {
        el.dataset.want = open && !clicked ? 'click' : 'none'
        const p = take()
        if (p !== 'click') return
        hands.press()
        if (open && !clicked) {
          clicked = true
          hits++
          sfx.chime()
          fx.emote(dog.emoteAnchor, 'love')
          ui()
        } else if (!open) {
          misses++
          fx.emote(dog.emoteAnchor, 'curious', { particles: false })
        }
      })
      for (let i = 0; i < 8 && hits < need; i++) {
        clicked = false
        await routine(i)
        if (clicked) {
          hands.setPose('treat')
          HG.sfx.crunch()
          dog.setMood('happy')
          await W.wait(0.6)
        } else {
          misses++
          fx.emote(dog.emoteAnchor, 'curious', { particles: false })
        }
        if (hits < need) await reset()
      }
      off()
      if (target === 'look') other.root.visible = false
      hands.setPose('rest')
      const grade = hits < need ? 'miss' : misses === 0 ? 'perfect' : misses <= 2 ? 'good' : 'miss'
      return done(grade, unbind)
    }

    return { block, palm, leash: leashWalk, clicker }
  }

  HG.Minigames = Minigames
})()
