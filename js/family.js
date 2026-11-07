/* 보호자 가족 구성원: 할머니 · 동생이 함께 사는 집
   - 가족 규칙 보드: 간식·점프·명령어·안기·밥 시간 규칙을 가족이 함께 정한다 → 일관성(%)
   - 가족 돌발 상황: 할머니가 식탁에서 몰래 간식, 동생이 꽉 끌어안기, 가족마다 다른 명령어
     숙제 기간 중 하루(중간 고비와 다른 날)와 자유 교감에서 일어난다. 정한 규칙이 없는 것부터 나온다
   훈련은 가족 모두가 같은 방식으로 해야 효과가 있다는 걸 보여 주는 장치다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE
  const V = (x, z) => new T.Vector3(x, 0, z)

  const RULES = [
    { id: 'treat', icon: '🦴', text: '간식은 훈련할 때만, 식탁에서는 주지 않기', who: 'grandma', yes: '그래, 그 녀석 눈빛에 자꾸 져서 그랬지 뭐. 간식통은 너한테 맡길게.' },
    { id: 'jump', icon: '🙅', text: '뛰어오르면 다 같이 몸을 돌리고, 앉으면 인사하기', who: 'kid', yes: '알았어! 뛰면 뒤돌기, 앉으면 쓰담쓰담!' },
    { id: 'word', icon: '🗣', text: '명령어는 다 같이 "앉아"·"기다려" + 같은 손짓으로', who: 'kid', yes: '"앉아!" 한 번만 말하기. 앉으라고~ 앉으라니까~ 이러지 않기!' },
    { id: 'hug', icon: '🤗', text: '싫어할 땐 억지로 안거나 끌어안지 않기', who: 'kid', yes: '고개 돌리고 하품하면 싫다는 거지? 그럼 옆에서 살살 만질게.' },
    { id: 'meal', icon: '🍚', text: '밥은 정해진 시간에, 정해진 양만', who: 'grandma', yes: '불쌍해 보여도 한 숟갈 더 주지 않기, 약속하마.' },
  ]
  const EVENTS = [
    {
      rule: 'treat', who: 'grandma',
      text: '저녁 식탁에서 할머니가 몰래 고기 한 점을 {name}에게 건네고 있어요. {name:은/는} 식탁 옆에서 낑낑 조르는 중이에요',
      options: [
        { ok: true, text: '할머니께 규칙을 다시 부탁드리고, 간식은 훈련 때 쓰도록 작은 통에 덜어 드린다', tip: '할머니의 사랑을 막기보다 "언제 주면 좋은지"를 바꿔 드리는 게 좋아요. 식탁에서 받으면 조르기가 더 심해져요.' },
        { text: '할머니 사랑이니 그냥 둔다', tip: '한 사람만 식탁에서 주면 {name:은/는} 식사 때마다 조르게 돼요. 가족 모두 같은 규칙이어야 해요.' },
        { text: '조르는 {name:을/를} 크게 혼낸다', tip: '조르기는 간식을 받아 본 경험에서 나와요. 강아지보다 규칙을 바꾸는 게 먼저예요.' },
      ],
      stage: (F) => { F.gm.show(true).place(-2.6, 2.2, Math.PI / 2).setPose('sit').setMood('warm'); return { dog: V(-1.9, 2.3), pose: 'sit', mood: 'excited' } },
    },
    {
      rule: 'hug', who: 'kid',
      text: '동생이 {name:을/를} 꽉 끌어안고 볼을 비비고 있어요. {name:이/가} 고개를 돌리고 입술을 핥아요',
      options: [
        { ok: true, text: '"잠깐! 고개 돌리는 건 싫다는 신호야" 하고, 옆에 앉아 가슴을 살살 만지는 법을 알려 준다', tip: '꽉 끌어안기는 많은 강아지가 불편해해요. 신호를 같이 읽는 법을 알려 주면 아이와 강아지 모두 안전해요.' },
        { text: '좋아 보이니 그냥 둔다', tip: '고개 돌리기·입술 핥기는 "불편해요"의 첫 신호예요. 무시하면 으르렁·입질로 커질 수 있어요.' },
        { text: '동생을 크게 혼낸다', tip: '혼내기보다 방법을 알려 주세요. 아이도 강아지를 좋아해서 그런 거예요.' },
      ],
      stage: (F) => { F.kid.show(true).place(-0.2, 0.9, -Math.PI / 2).setPose('kneelPet').setMood('warm'); return { dog: V(-0.75, 0.9), pose: 'sit', mood: 'anxious', signal: 'lick' } },
    },
    {
      rule: 'word', who: 'kid',
      text: '동생이 "앉아! 앉으라고! 싯! 앉아 앉아!" 하고 계속 다른 말을 해요. {name:은/는} 어리둥절해요',
      options: [
        { ok: true, text: '가족 모두 "앉아" 한 번, 같은 손짓으로 통일하자고 한다', tip: '사람마다 말이 다르면 강아지는 무엇을 해야 할지 몰라요. 같은 말·같은 손짓을 한 번만!' },
        { text: '여러 말로 부르면 더 잘 알아들을 테니 둔다', tip: '반복하면 "앉아앉아앉아"를 하나의 신호로 배우거나 무시하게 돼요.' },
        { text: '앉을 때까지 엉덩이를 눌러 앉힌다', tip: '억지로 누르면 손을 싫어하게 될 수 있어요. 간식을 머리 위로 올려 스스로 앉게 해 주세요.' },
      ],
      stage: (F) => { F.kid.show(true).place(0.4, 0.4, -Math.PI / 2).setPose('palm').setMood('normal'); return { dog: V(-0.4, 0.5), pose: 'stand', mood: 'curious' } },
    },
  ]

  HG.Family = function (W, cast, ctx) {
    const { dog, fx } = cast
    const { U, R, F, esc, hold, save, fun } = ctx
    const sfx = HG.sfx
    const gm = new HG.Human(W, 'grandma')
    const kid = new HG.Human(W, 'kid')
    kid.root.scale.setScalar(0.7)
    gm.show(false)
    kid.show(false)
    const me = { gm, kid }
    const fam = () => { const S = ctx.getS(); S.family = S.family || { rules: [], events: 0 }; return S.family }
    const consistency = () => Math.round((fam().rules.length / RULES.length) * 100)

    // 거실 풍경: 할머니는 소파에, 동생은 러그 옆에
    function show(on = true) {
      if (!on) { gm.show(false); kid.show(false); return }
      gm.show(true).place(-4.45, 0.4, Math.PI / 2).setPose('sit').setMood('warm').lookAt(dog.head)
      kid.show(true).place(1.9, -0.6, -Math.PI / 2 - 0.4).setPose('idle').setMood('warm').lookAt(dog.head)
    }

    async function board() {
      const f = fam()
      const sel = new Set(f.rules)
      const html = () => `<div class="gc-head">👪 우리 집 강아지 규칙</div>
        <p class="rp-sub">가족 모두가 같은 규칙을 지켜야 훈련이 통해요. 함께 지킬 규칙을 골라 주세요.</p>
        <div class="fm-rules">${RULES.map((r) => `<button type="button" class="fm-rule ${sel.has(r.id) ? 'on' : ''}" data-rule="${r.id}"><span>${r.icon}</span>${esc(r.text)}<small>${r.who === 'grandma' ? '👵 할머니' : '🧒 동생'}와 약속</small></button>`).join('')}</div>
        <div class="fm-meter">일관성 <b>${Math.round((sel.size / RULES.length) * 100)}%</b></div>
        <button type="button" class="btn btn-honey" data-fm="done">🤝 가족 회의 마치기</button>`
      const p = U.showPanel('grade-card great family-view', html())
      await U.gate((done) => {
        p.onclick = (e) => {
          const r = e.target.closest('[data-rule]')
          if (r) { const id = r.dataset.rule; sel.has(id) ? sel.delete(id) : sel.add(id); sfx.click(); p.innerHTML = html(); return }
          if (e.target.closest('[data-fm=done]')) { p.onclick = null; done() }
        }
      })
      U.hidePanel()
      const added = RULES.filter((r) => sel.has(r.id) && !f.rules.includes(r.id))
      f.rules = RULES.filter((r) => sel.has(r.id)).map((r) => r.id)
      save()
      fun('family')
      for (const r of added.slice(0, 2)) { await U.say([{ who: r.who, text: r.yes }]) }
      await U.say([{ who: 'sys', text: `👪 가족 규칙 ${f.rules.length}/${RULES.length}개 · 일관성 ${consistency()}%. ${consistency() === 100 ? '모두 같은 방식이라 {name:이/가} 헷갈리지 않아요!' : '정하지 않은 규칙은 돌발 상황으로 나타날 수 있어요.'}` }])
      U.hideDialog()
      return consistency()
    }

    // 정한 규칙이 없는 상황부터 일어난다 (모두 정했으면 돌아가며)
    function pickEvent() {
      const f = fam()
      const miss = EVENTS.filter((e) => !f.rules.includes(e.rule))
      const list = miss.length ? miss : EVENTS
      return list[(f.events || 0) % list.length]
    }
    async function event(ev = pickEvent()) {
      const f = fam()
      const st = ev.stage(me)
      dog.place(st.dog.x, st.dog.z, 0).setPose(st.pose, st.mood).lookAt((ev.who === 'grandma' ? gm : kid).head)
      if (st.signal === 'lick') { dog.lick(); fx.emote(dog.emoteAnchor, '💦', { particles: false }) }
      W.placePlayer(V(1.4, 2.6), new T.Vector3(st.dog.x, 0.5, st.dog.z))
      await hold(W.wait(0.6))
      U.showLine({ who: 'sys', text: `👪 ${ev.text}` }, { hold: true })
      const o = await U.choose(ev.options)
      U.hideDialog()
      ;(o.ok ? sfx.good : sfx.bad)()
      const S = ctx.getS()
      U.renderGauges(R.addGauges(S, o.ok ? { progress: 2, bond: 1 } : { progress: -2, stress: 3 }))
      await U.say([{ who: 'sys', text: (o.ok ? '⭕ ' : '❌ ') + o.tip }])
      if (o.ok) {
        const r = RULES.find((x) => x.id === ev.rule)
        if (!f.rules.includes(r.id)) f.rules.push(r.id)
        await U.say([{ who: r.who, text: r.yes }])
      }
      U.hideDialog()
      f.events = (f.events || 0) + 1
      save()
      fun('famev')
      dog.setPose('sit', o.ok ? 'happy' : 'anxious').lookAt(W.fpCam)
      if (ev.who === 'grandma') gm.setPose('sit')
      kid.setPose('idle')
      return o.ok
    }

    // 숙제 기간: 중간 고비와 겹치지 않는 하루에 한 번
    const famDay = (S) => (S.hw.days <= 2 ? 0 : S.hw.eventDay === 2 ? 3 : 2)
    const due = (S) => S.phase === 'homework' && !S.hw.famDone && S.hw.day === famDay(S)
    async function homework(S) {
      S.hw.famDone = true
      show(true)
      await event()
      show(true)
      W.placePlayer(V(1.2, 2.6), new T.Vector3(-0.8, 0.4, 0.9))
      dog.place(-0.6, 0.9, 0.6).faceTo(W.player.pos, true)
    }

    return { gm, kid, show, board, event, due, homework, consistency, RULES, EVENTS }
  }
  HG.Family.RULES = RULES
  HG.Family.EVENTS = EVENTS
})()
