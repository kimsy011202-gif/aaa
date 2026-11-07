/* 🐶 강아지 마음 시점: 언제든(상단 버튼 · G 키) 강아지 눈높이로 세상을 본다
   - 카메라가 강아지 머리 앞에 붙어 강아지가 보는 쪽(lookAt 대상)을 본다. 넓은 시야각
   - 색: 강아지는 빨강·초록을 잘 구별하지 못하는 두 가지 색 시각 → SVG 색 행렬 필터로 흉내
   - 소리: 효과음을 크게(sfx.boost) · 강아지 기분에 따라 속마음 말풍선과 두근두근 테두리
   관찰 카메라·실습 패널이 뜨면 저절로 꺼진다(그 장면의 조작을 방해하지 않게). */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit

  const THOUGHT = {
    calm: ['편안해… 보호자 냄새가 나.', '여기가 제일 좋아.'],
    happy: ['좋아! 같이 놀자!', '오늘 산책 가는 거야?'],
    excited: ['누가 왔다!! 신난다!!', '빨리빨리! 못 참겠어!'],
    angry: ['저게 뭐야! 우리 집을 지켜야 해!', '가까이 오지 마!'],
    anxious: ['무서워… 어디 숨을 데 없을까?', '혼자 두지 마…'],
    guard: ['내 거야. 가까이 오지 마…', '그 손, 뭘 하려는 거야?'],
    curious: ['킁킁, 이건 무슨 냄새지?', '저건 뭘까?'],
    sleepy: ['졸려… 조금만 잘래.', '쿨…'],
  }
  const POSE_THOUGHT = { howl: '어디 갔어? 혼자는 싫어…', rear: '나 좀 봐! 나 여기 있어!', crouch: '무서워, 작아지고 싶어…', eat: '냠냠… 이건 내 밥이야.', sniff: '킁킁, 여기 누가 지나갔지?', held: '높다… 꼭 잡아 줘.' }

  HG.DogView = function (W, cast, ctx) {
    const { dog } = cast
    const { player, F, U } = ctx
    const sfx = HG.sfx
    const app = document.getElementById('app')
    const ov = document.createElement('div')
    ov.className = 'dogview'
    ov.hidden = true
    ov.innerHTML = '<div class="dv-tag"></div><div class="dv-think"></div>'
    app.appendChild(ov)
    // 강아지 색 시각(두 가지 색) 흉내: 빨강·초록 → 노랑·회색 계열
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute'
    svg.innerHTML = '<filter id="dogvision"><feColorMatrix type="matrix" values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0"/></filter>'
    document.body.appendChild(svg)

    let on = false, told = false
    const pos = new T.Vector3(), look = new T.Vector3(), tmp = new T.Vector3(), tgt = new T.Vector3()
    let lastThink = '', thinkT = 0
    const blocked = () => app.dataset.mode !== 'world' || !document.getElementById('skill').hidden || app.dataset.state === 'INTRO' || app.dataset.state === 'TITLE' || !player.enabled

    function set(v) {
      if (v && blocked()) { U.toast('🐶 지금은 강아지 시점을 쓸 수 없어요 (관찰 카메라·실습 중)', 1600); return }
      if (v === on) return
      on = v
      ov.hidden = !on
      app.classList.toggle('dogview-on', on)
      sfx.boost(on)
      player.lock(on)
      player.bodyHidden = on // 내 몸·손은 숨긴다
      if (!on) { cast.hands.R.root.visible = true; cast.hands.L.root.visible = true }
      const b = document.getElementById('dogBtn')
      if (b) b.classList.toggle('on', on)
      if (on) {
        dog.headWorld(pos)
        look.copy(pos)
        ov.querySelector('.dv-tag').textContent = F('🐶 {name}의 눈높이 · G로 돌아가기')
        if (!told) { told = true; U.toast('🐶 강아지는 빨강·초록을 잘 구별하지 못하고, 사람보다 소리를 훨씬 잘 들어요. 사람이 거인처럼 보이죠?', 3600) }
        ctx.onUse && ctx.onUse()
      }
    }
    const toggle = () => set(!on)

    // world.camHook 뒤에 붙는다 (game.js가 intro.init 다음에 만든다)
    const prev = W.camHook
    W.camHook = (cam, dt) => {
      if (prev) prev(cam, dt)
      if (!on) return
      if (blocked()) { set(false); return }
      const s = dog.size || 1
      dog.head.getWorldPosition(tmp)
      const yaw = dog.root.rotation.y
      const fx = Math.sin(yaw), fz = Math.cos(yaw)
      tmp.x += fx * 0.3 * s; tmp.z += fz * 0.3 * s; tmp.y += 0.06 * s
      pos.lerp(tmp, 1 - Math.exp(-10 * dt))
      const lt = dog.lookTarget
      if (lt && lt.isObject3D) lt.getWorldPosition(tgt)
      else if (lt && lt.isVector3) tgt.copy(lt)
      else tgt.set(pos.x + fx * 3, pos.y, pos.z + fz * 3)
      look.lerp(tgt, 1 - Math.exp(-5 * dt))
      cast.hands.R.root.visible = false
      cast.hands.L.root.visible = false
      cam.position.copy(pos)
      cam.lookAt(look)
      cam.fov = 92
      cam.updateProjectionMatrix()
      // 속마음: 기분·자세가 바뀌면 말풍선을 바꾼다
      thinkT -= dt
      const m = dog.moodName || 'calm'
      const key = dog.pose + '|' + m
      if (key !== lastThink || thinkT <= 0) {
        lastThink = key
        thinkT = 5
        const list = THOUGHT[m] || THOUGHT.calm
        const t = POSE_THOUGHT[dog.pose] || list[Math.floor(W.time / 5) % list.length]
        ov.querySelector('.dv-think').textContent = '💭 ' + t
      }
      ov.classList.toggle('beat', ['angry', 'anxious', 'guard', 'excited'].includes(m))
    }
    document.addEventListener('keydown', (e) => {
      if (e.repeat || (U.isField && U.isField(e.target))) return
      if (e.key === 'g' || e.key === 'G') toggle()
    })
    return { toggle, set, get on() { return on } }
  }
})()
