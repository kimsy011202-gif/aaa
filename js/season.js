/* 계절 이벤트: 실제 날짜(또는 ?season=spring|summer|monsoon|autumn|winter)에 따라
   - 가로수·놀이터 나뭇잎 색 (봄 연두 · 여름 초록 · 가을 은행 노랑/단풍 · 겨울 앙상)
   - 바깥(소하로·반려견 놀이터)에 날리는 입자: 벚꽃잎 · 장맛비 · 은행잎 · 눈
   - 계절마다 한 번씩 해 볼 수 있는 상황(+ 1·2월, 9·10월엔 명절 손님) */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE

  const SEASONS = {
    spring: { id: 'spring', icon: '🌸', label: '봄', ginkgo: 0xa8d86a, zelkova: 0x9bd47a, fx: 'petal' },
    summer: { id: 'summer', icon: '☀️', label: '여름', ginkgo: 0x6cb84e, zelkova: 0x4f9e42, fx: null },
    monsoon: { id: 'monsoon', icon: '🌧', label: '장마', ginkgo: 0x5fa848, zelkova: 0x4a9440, fx: 'rain' },
    autumn: { id: 'autumn', icon: '🍂', label: '가을', ginkgo: 0xf3c823, zelkova: 0xd9843a, fx: 'leaf' },
    winter: { id: 'winter', icon: '❄️', label: '겨울', ginkgo: null, zelkova: null, fx: 'snow' },
  }
  // 날짜 → 계절 (장마는 6월 하순~7월로 잡는다)
  function seasonOf(d) {
    const m = d.getMonth() + 1, day = d.getDate()
    if ((m === 6 && day >= 20) || m === 7) return 'monsoon'
    if (m >= 3 && m <= 5) return 'spring'
    if (m >= 6 && m <= 8) return 'summer'
    if (m >= 9 && m <= 11) return 'autumn'
    return 'winter'
  }
  // 명절 시즌(설·추석 무렵): 날짜가 해마다 달라서 달로만 넓게 잡는다
  const holidayOf = (d) => { const m = d.getMonth() + 1; return m <= 2 ? '설' : m === 9 || m === 10 ? '추석' : null }

  const EVENTS = {
    spring: {
      title: '🌸 봄 산책에서 풀숲을 실컷 누비고 돌아왔어요',
      options: [
        { ok: true, text: '빗질하며 귀 뒤·발가락 사이·겨드랑이를 살펴본다', tip: '봄·여름 풀숲엔 진드기가 많아요. 산책 뒤 빗질하며 살펴보고, 붙어 있으면 억지로 떼지 말고 동물병원에서 떼어 달라고 해요. 예방약도 수의사와 상의해 주세요.' },
        { text: '깨끗해 보이니 그냥 쉬게 한다', tip: '진드기는 작아서 눈에 잘 안 띄어요. 산책 뒤 몸 체크를 습관으로 만들어 주세요.' },
        { text: '진드기가 보이면 손으로 바로 뜯어낸다', tip: '억지로 뜯으면 머리가 피부에 남을 수 있어요. 동물병원에서 안전하게 떼어 주세요.' },
      ],
    },
    summer: {
      title: '☀️ 한여름 오후 2시, 산책을 나가려고 해요',
      options: [
        { ok: true, text: '손등을 바닥에 5초 대 보고, 뜨거우면 이른 아침이나 해 진 뒤로 미룬다', tip: '한낮 아스팔트는 발바닥에 화상을 입힐 만큼 뜨거울 수 있어요. 손등으로 버티기 힘들면 강아지 발도 뜨거워요. 물을 챙기고 그늘로 다녀요.' },
        { text: '짧게 다녀오면 괜찮으니 바로 나간다', tip: '짧아도 뜨거운 바닥과 더위는 위험해요. 헐떡임이 심하고 침을 많이 흘리면 바로 그늘에서 쉬고 물을 주세요.' },
        { text: '차 안에 잠깐 두고 볼일을 보고 온다', tip: '여름 차 안은 몇 분 만에 아주 뜨거워져요. 잠깐이라도 차에 혼자 두지 마세요.' },
      ],
    },
    monsoon: {
      title: '🌧 며칠째 비가 와서 산책을 못 나갔어요. {name:이/가} 집 안을 서성여요',
      options: [
        { ok: true, text: '실내 노즈워크·터그 놀이·짧은 훈련으로 머리와 몸을 쓰게 해 준다', tip: '비 오는 날엔 냄새 찾기 놀이가 최고예요. 짧게 해도 꽤 지쳐요. 잠깐 비가 그치면 짧은 산책도 좋아요.' },
        { text: '어차피 못 나가니 하루 종일 쉬게 둔다', tip: '에너지가 쌓이면 물어뜯기·짖음으로 터질 수 있어요. 실내 놀이로 풀어 주세요.' },
        { text: '우비 없이 빗속을 오래 걷는다', tip: '젖은 채 오래 있으면 피부가 상하기 쉬워요. 다녀오면 털을 잘 말려 주세요.' },
      ],
      cond: 'nose',
    },
    autumn: {
      title: '🍂 은행잎이 수북한 소하로에서 {name:이/가} 뭔가를 주워 먹으려 해요',
      options: [
        { ok: true, text: '"놓아" 하고 더 맛있는 간식과 바꿔 준다', tip: '길에 떨어진 열매·음식물은 탈이 날 수 있어요. 쫓아가 빼앗기보다 간식과 "교환"하면 다음에도 순순히 놓아요.' },
        { text: '입을 억지로 벌려서 꺼낸다', tip: '억지로 빼앗으면 더 빨리 삼키거나 지키려 할 수 있어요. 평소에 "놓아" 교환 연습을 해 두세요.' },
        { text: '"안 돼!" 하고 소리치며 쫓아간다', tip: '쫓아가면 놀이인 줄 알고 물고 도망가요. 멈춰 서서 간식으로 불러 주세요.' },
      ],
    },
    winter: {
      title: '❄️ 눈 쌓인 길을 산책하고 집에 들어왔어요',
      options: [
        { ok: true, text: '미지근한 물로 발바닥을 닦고, 발가락 사이까지 잘 말려 준다', tip: '길에 뿌린 제설제는 발바닥을 자극할 수 있어요. 다녀오면 발을 닦고 잘 말려 주세요. 추위를 많이 타는 아이는 옷도 도움이 돼요.' },
        { text: '눈이 녹으면 마르니 그냥 둔다', tip: '젖은 발과 제설제가 남아 있으면 발바닥이 트거나 핥다가 먹을 수 있어요.' },
        { text: '뜨거운 드라이기 바람을 가까이 대 빨리 말린다', tip: '뜨거운 바람을 가까이 대면 화상을 입을 수 있어요. 미지근한 바람으로 멀리서 말려 주세요.' },
      ],
    },
    holiday: {
      title: '🧧 명절이라 친척들이 잔뜩 놀러 왔어요. 다들 {name:을/를} 안아 보고 싶어 해요',
      options: [
        { ok: true, text: '켄넬·조용한 방에 쉴 곳을 만들어 두고, 억지로 안거나 음식을 주지 말아 달라고 부탁한다', tip: '낯선 사람이 많으면 강아지도 지쳐요. 쉴 곳을 마련하고, 기름지고 짠 명절 음식은 주지 않게 미리 부탁해 주세요.' },
        { text: '모두 돌아가며 안아 주게 둔다', tip: '돌아가며 안기면 피곤하고 무서울 수 있어요. 강아지가 다가올 때만 쓰다듬게 해 주세요.' },
        { text: '명절이니까 전·고기를 조금씩 나눠 준다', tip: '기름진 음식은 배탈이나 췌장염의 원인이 될 수 있어요. 강아지 간식으로 대신해 주세요.' },
      ],
    },
  }

  HG.Season = function (W, cast, ctx) {
    const { dog, fx } = cast
    const { U, R, hold, fun } = ctx
    const sfx = HG.sfx
    const q = new URLSearchParams(location.search).get('season')
    const now = () => SEASONS[q] || SEASONS[seasonOf(new Date())]
    const holiday = () => (q === 'holiday' ? '명절' : q ? null : holidayOf(new Date()))

    // 나뭇잎 색 (재질은 나무마다 한 번만 복제해서 다른 물체와 섞이지 않게)
    function apply() {
      const s = now()
      for (const f of W.foliage) {
        f.meshes.forEach((m) => {
          if (!m.userData.own) { m.material = m.material.clone(); m.userData.own = true }
          const c = s[f.kind] == null ? null : s[f.kind]
          m.visible = c !== null
          m.material.color.setHex(c == null ? f.base : f.kind === 'ginkgo' || s.id !== 'autumn' ? c : (f.base & 1 ? 0xc96a2e : c))
        })
      }
    }

    // 바깥 날씨 입자: 카메라 주변 상자 안에서 떨어지고, 바닥에 닿으면 위로 돌아간다
    const N = 700
    const pos = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 26; pos[i * 3 + 1] = Math.random() * 12; pos[i * 3 + 2] = (Math.random() - 0.5) * 26 }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c) })()
    const FX = {
      snow: { color: 0xffffff, size: 0.12, fall: 0.8, drift: 0.4 },
      rain: { color: 0xa9c8e8, size: 0.06, fall: 9, drift: 0.05 },
      petal: { color: 0xffc2d6, size: 0.1, fall: 0.6, drift: 0.7 },
      leaf: { color: 0xf3c823, size: 0.13, fall: 0.9, drift: 0.8 },
    }
    const mat = new T.PointsMaterial({ size: 0.1, map: dot, transparent: true, depthWrite: false, color: 0xffffff })
    const pts = new T.Points(geo, mat)
    pts.frustumCulled = false
    pts.visible = false
    W.scene.add(pts)
    const OUT = ['park', 'dogpark', 'station']
    W.add((dt, t) => {
      const s = now()
      const f = s.fx && FX[s.fx]
      const on = !!f && OUT.includes(W.location)
      pts.visible = on
      if (!on) return
      mat.color.setHex(f.color)
      mat.size = f.size
      const c = W.active.position
      pts.position.set(c.x, 0, c.z)
      for (let i = 0; i < N; i++) {
        const k = i * 3
        pos[k + 1] -= f.fall * dt * (0.7 + (i % 5) * 0.12)
        pos[k] += Math.sin(t * 0.8 + i) * f.drift * dt
        if (pos[k + 1] < 0) { pos[k + 1] = 11 + Math.random(); pos[k] = (Math.random() - 0.5) * 26; pos[k + 2] = (Math.random() - 0.5) * 26 }
      }
      geo.attributes.position.needsUpdate = true
    })

    async function event(kind) {
      const s = now()
      const id = kind || s.id
      const E = EVENTS[id]
      dog.setPose('sit', 'curious').lookAt(W.fpCam)
      U.showLine({ who: 'sys', text: E.title }, { hold: true })
      const o = await U.choose(E.options)
      U.hideDialog()
      ;(o.ok ? sfx.good : sfx.bad)()
      fx.emote(dog.emoteAnchor, o.ok ? 'love' : 'anxious')
      await U.say([{ who: 'sys', text: (o.ok ? '⭕ ' : '❌ ') + o.tip }])
      U.hideDialog()
      const S = ctx.getS()
      S.seasonLog = S.seasonLog || {}
      S.seasonLog[id] = o.ok ? 'ok' : (S.seasonLog[id] === 'ok' ? 'ok' : 'try')
      if (o.ok) U.renderGauges(R.addGauges(S, { bond: 1 }))
      fun('season')
      return o.ok
    }
    async function pick() {
      const h = holiday()
      if (!h) return event()
      const s = now()
      U.showLine({ who: 'sys', text: `${s.icon} ${s.label}이에요. ${h} 무렵이기도 하네요. 어떤 상황을 연습해 볼까요?` }, { hold: true })
      const o = await U.choose([{ id: s.id, text: `${s.icon} ${s.label} 상황` }, { id: 'holiday', text: `🧧 ${h} 손님 맞이` }])
      U.hideDialog()
      return event(o.id)
    }

    apply()
    return { now, holiday, apply, event, pick, SEASONS, EVENTS, seasonOf, holidayOf }
  }
  HG.Season.seasonOf = seasonOf
  HG.Season.holidayOf = holidayOf
  HG.Season.EVENTS = EVENTS
  HG.Season.SEASONS = SEASONS
})()
