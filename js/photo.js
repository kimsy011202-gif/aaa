/* 꾸미기 · 포토 모드 · 공유 카드
   - 꾸미기: 목줄 색, 액세서리(반다나·리본·모자·꽃 화관), 이름표. 강아지 모델을 다시 만들어도(dog.styleFn) 그대로 입혀진다
   - 포토 모드: 포즈 시키기 → 줌 → 프레임(폴라로이드·하트·계절) + 스티커 → 셔터. 앨범(extras.album)에 저장
   - 공유 카드: 처음 사진 · 지금 사진 · 이름 · 수료 결과를 한 장(1080×1350 PNG)으로 만들어 내려받기 */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const K = HG.kit
  const { mesh, group, toon, box, cyl, sphere, cone, torus } = K

  const COLLARS = [['blue', '파랑', 0x3b78c8, 0x4b8fdc], ['red', '빨강', 0xd8453a, 0xe86a55], ['green', '초록', 0x3fa66a, 0x5cc488], ['pink', '분홍', 0xe678a6, 0xf39cc0], ['yellow', '노랑', 0xe8b42a, 0xf5cf55], ['black', '검정', 0x2c2c30, 0x47474d]]
  const ACCS = [['none', '없음', ''], ['bandana', '반다나', '🧣'], ['ribbon', '리본', '🎀'], ['hat', '고깔모자', '🥳'], ['flower', '꽃 화관', '🌼']]
  // 옷: 몸통을 감싸는 껍데기 + 옷마다 다른 장식. 계절·견종에 따라 도움이 되기도, 불편하기도 하다
  const OUTFITS = [
    ['none', '없음', '', 0, ''],
    ['tee', '줄무늬 티셔츠', '👕', 0x6fa3d8, '얇은 티셔츠는 실내에서 털 날림을 줄이는 정도예요. 더운 날엔 벗겨 주세요.'],
    ['hoodie', '후드티', '🧥', 0xe678a6, '모자(후드)가 눈을 가리지 않게 접어 주세요. 처음엔 간식과 함께 짧게 입혀요.'],
    ['padding', '겨울 패딩', '🧣', 0x3c8fd8, '작은 견종·털이 짧은 강아지·노견은 추운 날 산책에 패딩이 도움이 돼요. 실내에선 벗겨요.'],
    ['raincoat', '노란 우비', '☔', 0xf5cf35, '장마철 산책엔 우비가 털이 젖는 걸 줄여 줘요. 다녀오면 발과 배를 잘 말려요.'],
    ['hanbok', '꼬까 한복', '🎎', 0xe24a5a, '명절 사진용으로 잠깐! 오래 입히면 답답해해요. 사진 찍고 바로 벗겨 줘요.'],
    ['patrol', '순찰 조끼', '🦺', 0xf28c28, '반려견 순찰대 조끼예요. 밤 순찰 땐 반사띠가 잘 보여 안전해요.'],
  ]
  const OUTFIT_TIP = {
    spring: '봄엔 진드기 체크가 먼저! 얇은 옷이면 충분해요.',
    summer: '여름엔 옷이 열을 가둬요. 사진만 찍고 벗겨 주세요.',
    monsoon: '장마철 산책엔 우비가 좋아요. 다녀오면 잘 말려 주세요.',
    autumn: '쌀쌀한 아침저녁 산책엔 얇은 후드티 정도면 좋아요.',
    winter: '작은 견종·털이 짧은 강아지·노견은 추운 날 산책에 패딩이 도움이 돼요.',
  }
  const FRAMES = [['none', '없음'], ['polaroid', '폴라로이드'], ['heart', '하트'], ['season', '계절']]
  const STICKERS = ['', '🐾', '💕', '⭐', '🌸', '🦴', '👑']
  const POSES = [['sit', '앉아'], ['down', '엎드려'], ['bow', '인사'], ['paw', '손'], ['stand', '서'], ['rear', '두 발']]

  HG.Photo = function (W, cast, ctx) {
    const { dog, hands } = cast
    const { U, F, esc, hold, save, fun, album, season } = ctx
    const sfx = HG.sfx
    const style = () => { const S = ctx.getS(); return (S && S.style) || { collar: 'blue', acc: 'none', tag: false, outfit: 'none' } }

    // 강아지에게 입히기 (모델을 다시 만들 때마다 dog.styleFn으로 불린다)
    function apply(d = dog) {
      if (!d.collar) return
      const st = style()
      const c = COLLARS.find((x) => x[0] === st.collar) || COLLARS[0]
      d.band.material = toon(c[2])
      d.scarf.material = toon(c[3])
      d.scarf.visible = st.acc !== 'bandana'
      if (d.acc) { d.acc.parent && d.acc.parent.remove(d.acc); d.acc = null }
      const g = group({ name: 'acc' })
      if (st.acc === 'bandana') {
        mesh(cone(0.13, 0.17, 3), toon(c[3]), { pos: [0, -0.09, 0.07], rot: [Math.PI, 0, 0], scale: [1.4, 1, 0.45], parent: g })
        ;[0.03, -0.05].forEach((y) => mesh(sphere(0.012, 6, 5), toon(0xffffff), { pos: [0.02, y - 0.06, 0.12], parent: g }))
        d.collar.add(g)
      } else if (st.acc === 'ribbon') {
        ;[-1, 1].forEach((sx) => mesh(cone(0.045, 0.08, 4), toon(0xff6fa8), { pos: [sx * 0.045, 0.255, 0.0], rot: [0, 0, sx * Math.PI / 2], parent: g }))
        mesh(sphere(0.022, 8, 6), toon(0xff4f90), { pos: [0, 0.255, 0], parent: g })
        d.head.add(g)
      } else if (st.acc === 'hat') {
        mesh(cone(0.075, 0.2, 16), toon(0x5aa0ff), { pos: [0.02, 0.33, 0.0], rot: [0, 0, -0.18], parent: g })
        mesh(sphere(0.025, 8, 6), toon(0xffd34d), { pos: [0.04, 0.44, 0], parent: g })
        mesh(torus(0.07, 0.012, 6, 18), toon(0xffd34d), { pos: [0.005, 0.235, 0], rot: [Math.PI / 2, 0, 0.18], parent: g })
        d.head.add(g)
      } else if (st.acc === 'flower') {
        for (let i = 0; i < 7; i++) {
          const a = -1.2 + (i * 2.4) / 6
          mesh(sphere(0.026, 8, 6), toon([0xffffff, 0xffd34d, 0xff9ec4][i % 3]), { pos: [Math.sin(a) * 0.13, 0.2 + Math.cos(a) * 0.05, -0.02 + Math.cos(a) * 0.03], parent: g })
        }
        d.head.add(g)
      }
      if (d.tagG) { d.tagG.parent && d.tagG.parent.remove(d.tagG); d.tagG = null }
      if (st.tag) {
        const t = group({ name: 'tag' })
        mesh(cyl(0.028, 0.028, 0.008, 14), toon(0xf2c94c), { pos: [0, -0.1, 0.075], rot: [Math.PI / 2 - 0.3, 0, 0], parent: t })
        d.collar.add(t)
        d.tagG = t
      }
      d.acc = g.parent ? g : null
      dressOutfit(d, st.outfit || 'none', c)
    }
    function dressOutfit(d, id, c) {
      if (d.outfit) { d.outfit.parent && d.outfit.parent.remove(d.outfit); d.outfit = null }
      const o = OUTFITS.find((x) => x[0] === id)
      if (!o || id === 'none' || !d.body) return
      const col = o[3]
      const g = group({ name: 'outfit', pos: [0, 0.075, 0.0] })
      const thick = id === 'padding' ? 0.185 : 0.168
      // 몸통 껍데기 (몸통 캡슐보다 조금 크고 짧게: 꼬리·엉덩이는 내놓는다)
      mesh(K.capsule(thick, 0.16, 6, 16), toon(col), { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.03], parent: g })
      // 앞다리 소매
      ;[0.085, -0.085].forEach((x) => mesh(cyl(0.056, 0.058, 0.07, 10), toon(col), { pos: [x, -0.11, 0.17], parent: g }))
      if (id === 'tee') [-0.12, -0.02, 0.08, 0.18].forEach((z) => mesh(torus(thick + 0.002, 0.012, 6, 22), toon(0xffffff), { pos: [0, 0, z], parent: g }))
      if (id === 'padding') [-0.1, 0.0, 0.1, 0.2].forEach((z) => mesh(torus(thick, 0.016, 6, 22), toon(0x2c6cb0), { pos: [0, 0, z], parent: g }))
      if (id === 'hoodie' || id === 'raincoat') {
        // 등 뒤로 넘긴 후드
        mesh(sphere(0.09, 12, 8), toon(col), { pos: [0, 0.16, 0.2], scale: [1.15, 0.6, 0.9], parent: g })
        if (id === 'raincoat') ;[-0.08, 0.06].forEach((z) => mesh(box(0.03, 0.03, 0.03), toon(0x3a3a3a), { pos: [0, thick - 0.01, z], parent: g })) // 단추
      }
      if (id === 'patrol') [-0.06, 0.12].forEach((z) => mesh(torus(thick + 0.003, 0.018, 6, 22), toon(0xf4f6f8, { emissive: 0x666666 }), { pos: [0, 0, z], parent: g })) // 반사띠
      if (id === 'hanbok') {
        mesh(torus(thick + 0.003, 0.03, 6, 22), toon(0x3c6fd8), { pos: [0, 0, 0.16], parent: g }) // 색동 깃
        mesh(torus(thick + 0.003, 0.02, 6, 22), toon(0xf2c94c), { pos: [0, 0, 0.1], parent: g })
        ;[-1, 1].forEach((sx) => mesh(K.cone(0.04, 0.08, 4), toon(0xff6fa8), { pos: [sx * 0.04, -0.08, 0.27], rot: [0, 0, sx * Math.PI / 2], parent: g })) // 고름
      }
      d.body.add(g)
      d.outfit = g
      const gi = d.girth || 1
      g.scale.set(gi, 1 + (gi - 1) * 0.6, 1)
    }
    dog.styleFn = (d) => { if (ctx.getS()) apply(d) }

    /* ---------- 꾸미기 패널 ---------- */
    async function dress() {
      const S = ctx.getS()
      S.style = { ...style() }
      const html = () => {
        const st = S.style
        return `<div class="gc-head">🎀 ${esc(F('{name}'))} 꾸미기</div>
          <div class="ph-row"><b>목줄</b>${COLLARS.map(([id, label, c]) => `<button type="button" class="ph-chip ${st.collar === id ? 'on' : ''}" data-collar="${id}"><i style="background:#${c.toString(16).padStart(6, '0')}"></i>${label}</button>`).join('')}</div>
          <div class="ph-row"><b>옷</b>${OUTFITS.map(([id, label, ic]) => `<button type="button" class="ph-chip ${(st.outfit || 'none') === id ? 'on' : ''}" data-outfit="${id}">${ic} ${label}</button>`).join('')}</div>
          ${season ? `<p class="rp-note">${season.now().icon} ${esc(OUTFIT_TIP[season.now().id] || '')}</p>` : ''}
          <div class="ph-row"><b>액세서리</b>${ACCS.map(([id, label, ic]) => `<button type="button" class="ph-chip ${st.acc === id ? 'on' : ''}" data-acc="${id}">${ic} ${label}</button>`).join('')}</div>
          <div class="ph-row"><b>이름표</b><button type="button" class="ph-chip ${st.tag ? 'on' : ''}" data-tag="1">🏷 금색 이름표 ${st.tag ? 'ON' : 'OFF'}</button></div>
          <p class="rp-note">옷이나 액세서리를 싫어하는 강아지도 있어요. 실제로는 간식과 함께 짧게 익숙해지게 해 주세요.</p>
          <button type="button" class="btn btn-honey" data-ph="done">완성!</button>`
      }
      dog.setPose('sit', 'happy').lookAt(W.fpCam)
      const p = U.showPanel('grade-card great dress-view', html())
      await U.gate((done) => {
        p.onclick = (e) => {
          const b = e.target.closest('[data-collar],[data-acc],[data-tag],[data-ph],[data-outfit]')
          if (!b) return
          if (b.dataset.ph) { p.onclick = null; return done() }
          if (b.dataset.collar) S.style.collar = b.dataset.collar
          if (b.dataset.acc) S.style.acc = b.dataset.acc
          if (b.dataset.tag) S.style.tag = !S.style.tag
          if (b.dataset.outfit) {
            S.style.outfit = b.dataset.outfit
            const o = OUTFITS.find((x) => x[0] === b.dataset.outfit)
            const sens = HG.rules.traits(S).sens
            if (o[0] !== 'none' && !(S.style.worn || []).includes(o[0])) {
              // 처음 입는 옷: 예민한 강아지는 잠깐 몸이 굳는다 → 간식과 함께 천천히
              S.style.worn = (S.style.worn || []).concat([o[0]])
              if (sens >= 1.1) { dog.setPose('stand', 'anxious'); cast.fx.emote(dog.emoteAnchor, 'anxious', { particles: false }); U.toast(`${o[2]} 처음 입는 옷이라 ${F('{name:이/가}')} 몸이 굳었어요. 간식을 주며 짧게 입혔다 벗기기를 반복해 주세요.`, 3200); setTimeout(() => dog.setPose('sit', 'happy'), 1400) }
              else U.toast(`${o[2]} ${o[4]}`, 3200)
            } else if (o[0] !== 'none') U.toast(`${o[2]} ${o[4]}`, 2600)
          }
          sfx.pop()
          apply()
          p.innerHTML = html()
        }
      })
      U.hidePanel()
      save()
      fun('dress')
      cast.fx.emote(dog.emoteAnchor, 'love')
    }

    /* ---------- 포토 모드 ---------- */
    function compose(src, opt) {
      const w = 640, h = Math.round((w * src.height) / Math.max(1, src.width))
      const pad = opt.frame === 'polaroid' ? 28 : opt.frame === 'none' ? 0 : 22
      const bottom = opt.frame === 'polaroid' ? 90 : pad
      const cv = document.createElement('canvas')
      cv.width = w + pad * 2
      cv.height = h + pad + bottom
      const g = cv.getContext('2d')
      const s = season ? season.now() : { icon: '🌸', id: 'spring' }
      g.fillStyle = opt.frame === 'heart' ? '#ffd3e2' : opt.frame === 'season' ? ({ spring: '#ffe4ef', summer: '#d8f3ff', monsoon: '#dfe8f2', autumn: '#ffe7c2', winter: '#eef6ff' }[s.id] || '#fff') : '#ffffff'
      g.fillRect(0, 0, cv.width, cv.height)
      g.drawImage(src, pad, pad, w, h)
      const emo = (t, x, y, size) => { g.font = `${size}px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y) }
      if (opt.frame === 'heart') for (let i = 0; i < 14; i++) emo('💗', (i / 13) * cv.width, i % 2 ? 12 : cv.height - 12, 22)
      if (opt.frame === 'season') for (let i = 0; i < 12; i++) emo(s.icon, (i / 11) * cv.width, i % 2 ? 12 : cv.height - 12, 20)
      if (opt.sticker) { emo(opt.sticker, pad + w - 52, pad + 52, 64); emo(opt.sticker, pad + 44, pad + h - 44, 46) }
      if (opt.frame === 'polaroid') {
        g.fillStyle = '#5a3a22'
        g.font = "34px 'Jua','Malgun Gothic',sans-serif"
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        const d = new Date()
        g.fillText(`${F('{name}')} · ${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, cv.width / 2, h + pad + bottom / 2)
      }
      // 앨범 용량을 아끼려고 저장본은 작게
      const out = document.createElement('canvas')
      out.width = 360
      out.height = Math.round((360 * cv.height) / cv.width)
      out.getContext('2d').drawImage(cv, 0, 0, out.width, out.height)
      try { return out.toDataURL('image/jpeg', 0.8) } catch (e) { return '' }
    }
    async function photoMode() {
      const opt = { frame: 'polaroid', sticker: '🐾', pose: 'sit' }
      const fov0 = W.player.fovT
      const sk = document.getElementById('skill')
      const draw = () => {
        sk.hidden = false
        sk.dataset.want = 'shoot'
        sk.innerHTML = `<div class="sk-title">📸 포토 모드</div>
          <div class="ph-row"><b>포즈</b>${POSES.map(([id, l]) => `<button type="button" class="ph-chip ${opt.pose === id ? 'on' : ''}" data-pose="${id}">${l}</button>`).join('')}</div>
          <div class="ph-row"><b>프레임</b>${FRAMES.map(([id, l]) => `<button type="button" class="ph-chip ${opt.frame === id ? 'on' : ''}" data-frame="${id}">${l}</button>`).join('')}</div>
          <div class="ph-row"><b>스티커</b>${STICKERS.map((s) => `<button type="button" class="ph-chip ${opt.sticker === s ? 'on' : ''}" data-st="${s}">${s || '없음'}</button>`).join('')}</div>
          <div class="sk-btns"><button type="button" data-zoom="-8">🔍 줌 인</button><button type="button" data-zoom="8">🔎 줌 아웃</button><button type="button" class="big" data-in="shoot">📸 찰칵!</button><button type="button" data-in="close">닫기</button></div>`
      }
      dog.setPose(opt.pose, 'happy').lookAt(W.fpCam)
      draw()
      const shots = await U.gate((done) => {
        let n = 0
        sk.onclick = (e) => {
          const b = e.target.closest('button')
          if (!b) return
          if (b.dataset.pose) { opt.pose = b.dataset.pose; dog.setPose(opt.pose, 'happy'); sfx.tick() }
          if (b.dataset.frame) opt.frame = b.dataset.frame
          if (b.dataset.st !== undefined) opt.sticker = b.dataset.st
          if (b.dataset.zoom) W.player.fovT = Math.max(30, Math.min(80, W.player.fovT + +b.dataset.zoom))
          if (b.dataset.in === 'close') { sk.onclick = null; return done(n) }
          if (b.dataset.in === 'shoot') {
            sk.hidden = true // 패널은 캔버스에 찍히지 않지만, 셔터 느낌을 위해 잠깐 숨긴다
            W.renderer.render(W.scene, W.active)
            const img = compose(W.renderer.domElement, opt)
            const s = ctx.getS()
            const l = album.add({ img, at: Date.now(), name: s.dog.name, where: (ctx.placeLabel && ctx.placeLabel()) || '우리 집', frame: opt.frame })
            const fl = document.createElement('div')
            fl.className = 'snap-flash'
            document.getElementById('app').appendChild(fl)
            setTimeout(() => fl.remove(), 600)
            sfx.pop()
            fun('photo')
            n++
            U.toast(`📸 찰칵! 앨범 ${l.length}장`, 1200)
            setTimeout(() => { if (sk.onclick) { sk.hidden = false } }, 250)
            sk.dataset.want = 'close'
            return
          }
          draw()
        }
      })
      sk.hidden = true
      sk.innerHTML = ''
      sk.dataset.want = 'none'
      W.player.fovT = fov0
      dog.setPose('sit', 'happy')
      return shots
    }

    /* ---------- 공유 카드 ---------- */
    function loadImg(src) { return new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src }) }
    async function shareCard() {
      const S = ctx.getS()
      const l = album.list().filter((p) => p.img)
      const [a, b] = await Promise.all([loadImg(l[0] && l[0].img), loadImg(l.length > 1 ? l[l.length - 1].img : null)])
      const cv = document.createElement('canvas')
      cv.width = 1080
      cv.height = 1350
      const g = cv.getContext('2d')
      const grd = g.createLinearGradient(0, 0, 0, 1350)
      grd.addColorStop(0, '#fff3d6'); grd.addColorStop(1, '#ffd9b8')
      g.fillStyle = grd
      g.fillRect(0, 0, 1080, 1350)
      g.fillStyle = '#5a3a22'
      g.textAlign = 'center'
      g.font = "64px 'Jua','Malgun Gothic',sans-serif"
      g.fillText('우리 강아지 행복하개?', 540, 120)
      g.font = "48px 'Jua','Malgun Gothic',sans-serif"
      g.fillText(`${F('{name}')} (${HG.data.BREEDS[S.dog.breed].label})`, 540, 200)
      const put = (img, x, label) => {
        g.fillStyle = '#ffffff'
        g.fillRect(x - 10, 260, 470, 540)
        if (img) { const h = Math.min(440, (450 * img.height) / img.width); g.drawImage(img, x, 270, 450, h) } else { g.fillStyle = '#f1e6d3'; g.fillRect(x, 270, 450, 440); g.fillStyle = '#b39a7a'; g.font = '80px sans-serif'; g.fillText('📷', x + 225, 520) }
        g.fillStyle = '#5a3a22'
        g.font = "36px 'Jua','Malgun Gothic',sans-serif"
        g.fillText(label, x + 225, 770)
      }
      put(a, 60, '처음 만난 날')
      put(b, 570, '지금')
      const ev = S.result || {}
      const lines = [
        `🎓 ${ctx.problemLabel ? ctx.problemLabel() : ''} 교정 ${ev.label || ''}`,
        `⭐ 교정도 ${Math.round(S.before.progress)} → ${Math.round(S.g.progress)}   ❤️ 호감도 ${Math.round(S.before.bond)} → ${Math.round(S.g.bond)}`,
        S.streak ? `🔥 일일 미션 ${S.streak.n}일 연속` : '🐾 오늘도 함께해요',
      ]
      g.font = "40px 'Jua','Malgun Gothic',sans-serif"
      lines.forEach((t, i) => g.fillText(t, 540, 900 + i * 70))
      g.font = "30px 'Gowun Dodum','Malgun Gothic',sans-serif"
      g.fillStyle = '#8a6a4a'
      g.fillText('www.1q2w3e4r5t.com', 540, 1270)
      let url = ''
      try { url = cv.toDataURL('image/png') } catch (e) {}
      fun('card')
      return url
    }

    return { apply, dress, photoMode, shareCard, compose, COLLARS, ACCS }
  }
})()
