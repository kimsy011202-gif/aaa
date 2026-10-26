import { fillName } from './josa'
import { EMOTE, SCENARIOS, type Choice, type PetAnim, type PetKind } from './scenarios'
import { createSfx } from './sfx'

const T = '강형욱 훈련사'

type Note = { tip: string; ok: boolean }
type Option<V> = { t: string; v?: V } & Partial<Choice>

// root(#game) 안의 마크업(components/game/pet-translator.tsx)을 직접 조작하며 게임을 진행한다.
// 반환값은 정리 함수: 리스너를 떼고, 진행 중인 연출을 멈춘다.
export function createGame(root: HTMLElement) {
  const $ = <E extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as E
  const sfx = createSfx()
  const state = { pet: 'dog' as PetKind, name: '콩이', bond: 0, notes: [] as Note[] }
  let dead = false
  let typing: ReturnType<typeof setInterval> | undefined
  let toastTimer: ReturnType<typeof setTimeout> | undefined
  let advance: (() => void) | null = null
  let keyChoose: ((i: number) => void) | null = null

  // 정리된 뒤에는 resolve되지 않아 진행 중인 play()가 그대로 멈춘다.
  const sleep = (ms: number) => new Promise<void>(r => setTimeout(() => { if (!dead) r() }, ms))
  const fill = (t: string) => fillName(t, state.name)

  /* ---------- 대화 / 선택 ---------- */
  function say(speaker: string, text: string) {
    return new Promise<void>(resolve => {
      const box = $('#dialog'), sp = $('#speaker'), el = $('#text'), tr = $('#trainer')
      box.hidden = false
      box.classList.toggle('narration', !speaker)
      sp.hidden = !speaker
      sp.textContent = fill(speaker)
      sp.className = 'speaker' + (speaker === '???' ? ' mystery' : speaker && speaker !== T ? ' pet-voice' : '')
      const t = fill(text)
      el.textContent = ''
      $('#next').hidden = true
      if (speaker === T) tr.classList.add('talking')
      let i = 0, done = false
      const finish = () => {
        clearInterval(typing)
        el.textContent = t
        done = true
        $('#next').hidden = false
        tr.classList.remove('talking')
      }
      typing = setInterval(() => { el.textContent = t.slice(0, ++i); if (i >= t.length) finish() }, 28)
      advance = () => {
        if (!done) { finish(); return }
        advance = null
        resolve()
      }
    })
  }

  function hint(text: string) {
    const box = $('#dialog')
    box.hidden = false
    box.classList.add('narration')
    $('#speaker').hidden = true
    $('#next').hidden = true
    $('#text').textContent = text
  }

  const hideDialog = () => { $('#dialog').hidden = true }

  function choose<V>(opts: Option<V>[], big = false) {
    return new Promise<Option<V>>(resolve => {
      const box = $('#choices')
      box.innerHTML = ''
      box.hidden = false
      box.classList.toggle('big', big)
      $('#next').hidden = true
      const pick = (i: number) => {
        box.hidden = true
        keyChoose = null
        sfx.click()
        resolve(opts[i])
      }
      opts.forEach((o, i) => {
        const b = document.createElement('button')
        b.className = 'choice'
        if (!big) {
          const k = document.createElement('span')
          k.className = 'key'
          k.textContent = String(i + 1)
          b.append(k)
        }
        const s = document.createElement('span')
        s.textContent = fill(o.t)
        b.append(s)
        b.addEventListener('click', e => { e.stopPropagation(); pick(i) })
        box.append(b)
      })
      keyChoose = i => { if (i < opts.length) pick(i) }
    })
  }

  function askName(def: string) {
    return new Promise<string>(resolve => {
      const box = $('#choices')
      box.classList.remove('big')
      box.innerHTML = '<form class="name-form"><input maxlength="8" autocomplete="off"><button type="submit">결정!</button></form>'
      box.hidden = false
      const f = box.querySelector('form')!, inp = f.querySelector('input')!
      inp.placeholder = def
      f.addEventListener('click', e => e.stopPropagation())
      f.addEventListener('submit', e => {
        e.preventDefault()
        sfx.click()
        box.hidden = true
        resolve(inp.value.trim() || def)
      })
      setTimeout(() => inp.focus(), 50)
    })
  }

  function waitDoor() {
    return new Promise<void>(resolve => {
      const d = $('#door')
      d.classList.add('ready')
      d.onclick = e => {
        e.stopPropagation()
        d.classList.remove('ready')
        d.onclick = null
        resolve()
      }
    })
  }

  /* ---------- 연출 도우미 ---------- */
  const setMood = (m: 'normal' | 'happy' | 'concern') => { $('#trainer').dataset.mood = m }

  function setPet(anim: PetAnim = 'idle', prop = '') {
    $('#pet').dataset.anim = anim
    $('#petEmote').textContent = EMOTE[anim] ?? ''
    $('#petProp').textContent = prop
  }

  function toast(text: string, kind: 'good' | 'bad' | 'note') {
    const t = $('#toast')
    t.textContent = text
    t.className = 'toast ' + kind
    requestAnimationFrame(() => t.classList.add('show'))
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => t.classList.remove('show'), 1300)
  }

  function addBond(n: number) {
    state.bond = Math.min(100, state.bond + n)
    $('#bondFill').style.width = state.bond + '%'
    $('#bondNum').textContent = String(state.bond)
    const h = $('#heart')
    h.classList.remove('beat')
    void h.offsetWidth
    h.classList.add('beat')
  }

  async function translate(text: string) {
    const dev = $('#device')
    dev.classList.add('active')
    $('#devStatus').textContent = '🔍 몸짓 분석 중…'
    $('#devText').textContent = ''
    sfx.beep()
    await sleep(1100)
    dev.classList.remove('active')
    $('#devStatus').textContent = '✅ 번역 완료'
    $('#devText').textContent = '"' + fill(text) + '"'
    await say('🐾 {name}의 속마음', text)
  }

  function resetDevice() {
    $('#devStatus').textContent = '대기 중…'
    $('#devText').textContent = ''
  }

  function shuffle<X>(a: X[]) {
    a = a.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }

  /* ---------- 게임 진행 ---------- */
  function resetScene() {
    Object.assign(state, { bond: 0, notes: [] })
    $('#door').className = 'door'
    $('#trainer').className = 'trainer'
    setMood('normal')
    $('#pet').hidden = true
    setPet()
    $('#device').className = 'device'
    resetDevice()
    $('#hud').hidden = true
    $('#bondFill').style.width = '0%'
    $('#bondNum').textContent = '0'
    $('#choices').hidden = true
    hideDialog()
  }

  async function play() {
    resetScene()
    await sleep(500)
    await say('', '반려동물과 함께 산 지 딱 일주일째 되는 날.')
    await say('', '사랑은 넘치는데… 이 아이가 대체 무슨 생각을 하는지 하나도 모르겠다.')
    hideDialog()
    await sleep(600)

    // 똑똑똑
    $('#door').classList.add('knock')
    sfx.knock()
    await sleep(900)
    $('#door').classList.remove('knock')
    await say('???', '똑똑똑! 계세요~? 보호자님, 방문 교육 왔습니다!')
    hint('👆 문을 눌러서 열어주세요.')
    await waitDoor()
    hideDialog()

    // 문 열고 입장
    sfx.creak()
    $('#door').classList.add('open')
    await sleep(800)
    const tr = $('#trainer')
    tr.classList.add('at-door')
    await sleep(600)
    tr.classList.add('in', 'walk')
    await sleep(1700)
    tr.classList.remove('walk')
    $('#door').classList.remove('open')

    setMood('happy')
    await say(T, '안녕하세요, 보호자님! 훈련사 강형욱입니다.')
    setMood('normal')
    await say(T, '반려동물이랑 사는 게 처음이시라고요? 괜찮아요. 처음엔 다들 서툴러요.')
    await say(T, '아이들은 말 대신 몸으로 이야기해요. 우리가 그걸 못 알아들을 뿐이에요.')
    $('#device').classList.add('show')
    sfx.beep()
    await say(T, '그래서 오늘은 이걸 가져왔어요. 반려동물 통역기! 아이 속마음을 살짝 들어볼 수 있어요.')
    await say(T, '자, 우리 집 아이는 누구예요?')

    const pick = await choose<PetKind>([{ t: '🐶 강아지', v: 'dog' }, { t: '🐱 고양이', v: 'cat' }], true)
    state.pet = pick.v!
    $('#petFace').textContent = state.pet === 'dog' ? '🐶' : '🐱'
    const pet = $('#pet')
    pet.hidden = false
    pet.classList.remove('pop')
    void pet.offsetWidth
    pet.classList.add('pop')

    await say(T, state.pet === 'dog' ? '오~ 강아지 친구네요. 이름이 뭐예요?' : '오~ 고양이 친구네요. 이름이 뭐예요?')
    state.name = await askName(state.pet === 'dog' ? '콩이' : '나비')

    setMood('happy')
    await say(T, '{name:이}구나! 이름 예쁘네요. 안녕, {name:아야}~')
    setMood('normal')
    if (state.pet === 'cat') await say(T, '고양이도 강아지랑 똑같아요. 몸으로 다 말하고 있어요. 우리가 잘 봐야 할 뿐이죠.')
    await say(T, '지금부터 집에서 자주 생기는 상황 다섯 가지를 같이 볼 거예요.')
    await say(T, '시험 아니에요. 아이 입장에서 생각해 보는 연습이에요. 편하게 골라 보세요.')

    // 상황 진행
    const list = SCENARIOS[state.pet]
    $('#hud').hidden = false
    for (let i = 0; i < list.length; i++) {
      const s = list[i]
      $('#stageLabel').textContent = `상황 ${i + 1} / ${list.length}`
      resetDevice()
      setPet(s.anim, s.prop)
      await say('', s.situation)
      await say(T, s.ask)
      await translate(s.translate)
      await say(T, '자, 보호자님이라면 어떻게 하시겠어요?')

      const c = await choose(shuffle(s.choices))
      if (c.ok) { sfx.ding(); toast('⭕ 아이 마음을 읽었어요!', 'good'); addBond(20); setMood('happy') }
      else { sfx.buzz(); toast('❌ 아이고~', 'bad'); setMood('concern') }
      state.notes.push({ tip: s.tip, ok: !!c.ok })
      await say(T, c.react!)
      setMood('normal')
      await say(T, s.explain)
      toast('📒 훈련 노트에 기록!', 'note')
      setPet('idle')
    }

    // 마무리
    $('#hud').hidden = true
    resetDevice()
    const b = state.bond
    if (b === 100) { setMood('happy'); await say(T, '보호자님, 다섯 번 다 {name} 마음을 읽으셨어요. 처음이라더니, 벌써 좋은 보호자예요!') }
    else if (b >= 60) { setMood('happy'); await say(T, '반 넘게 맞히셨어요! 틀린 것도 괜찮아요. 오늘 알게 됐으니까요.') }
    else { setMood('normal'); await say(T, '오늘 많이 틀리셨죠? 괜찮아요. 처음엔 다 몰라요. 중요한 건 알려고 하는 그 마음이에요.') }
    setMood('normal')
    await say(T, '기억하세요. 아이가 이유 없이 하는 행동은 없어요. 늘 뭔가를 말하고 있는 거예요.')
    await say(T, '사실 진짜 통역기는 이 기계가 아니에요. 아이를 가만히 지켜보는 보호자님의 눈이에요.')
    setMood('happy')
    await say(T, '{name:이랑} 행복하세요! 그럼 저는 이만~')
    hideDialog()

    // 퇴장
    $('#device').classList.remove('show')
    $('#door').classList.add('open')
    sfx.creak()
    tr.classList.add('walk')
    tr.classList.remove('in')
    await sleep(1700)
    tr.classList.remove('walk', 'at-door')
    await sleep(500)
    $('#door').classList.remove('open')
    await sleep(700)
    showEnding()
  }

  function showEnding() {
    const b = state.bond
    const [grade, sub] =
      b === 100 ? ['🏅 우리 집 최고 보호자', '{name}의 마음을 완벽하게 읽었어요!'] :
      b >= 60 ? ['🌱 쑥쑥 자라는 보호자', '{name:과와} 점점 더 가까워지고 있어요.'] :
      ['🐾 이제 막 시작한 보호자', '오늘부터 {name:을를} 천천히 관찰해 봐요.']
    $('#grade').textContent = grade
    $('#certSub').textContent = fill(sub)
    $('#finalBond').textContent = String(b)
    const ol = $('#notesList')
    ol.innerHTML = ''
    state.notes.forEach(n => {
      const li = document.createElement('li')
      li.className = n.ok ? 'hit' : 'miss'
      li.textContent = n.tip
      ol.append(li)
    })
    $('#endScreen').hidden = false
    sfx.fanfare()
  }

  /* ---------- 입력 ---------- */
  const onMute = (e: Event) => {
    e.stopPropagation()
    sfx.init()
    $('#mute').textContent = sfx.toggleMute() ? '🔇' : '🔊'
  }
  const onStage = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, input, form')) return
    advance?.()
  }
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return
    if (keyChoose && /^[1-9]$/.test(e.key)) { keyChoose(+e.key - 1); return }
    if ((e.key === ' ' || e.key === 'Enter') && advance) { e.preventDefault(); advance() }
  }
  const onStart = (e: Event) => {
    e.stopPropagation()
    sfx.init()
    sfx.click()
    $('#title').hidden = true
    play()
  }
  const onAgain = (e: Event) => {
    e.stopPropagation()
    sfx.click()
    $('#endScreen').hidden = true
    play()
  }

  const stage = root
  $('#mute').addEventListener('click', onMute)
  stage.addEventListener('click', onStage)
  document.addEventListener('keydown', onKey)
  $('#startBtn').addEventListener('click', onStart)
  $('#againBtn').addEventListener('click', onAgain)

  return () => {
    dead = true
    clearInterval(typing)
    clearTimeout(toastTimer)
    advance = null
    keyChoose = null
    $('#mute').removeEventListener('click', onMute)
    stage.removeEventListener('click', onStage)
    document.removeEventListener('keydown', onKey)
    $('#startBtn').removeEventListener('click', onStart)
    $('#againBtn').removeEventListener('click', onAgain)
    $('#door').onclick = null
    sfx.close()
  }
}
