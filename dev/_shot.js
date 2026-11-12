/* 개발용 캡처 (index.html?timer&skipintro&devshot&act=ladder&after=6&tab=train): 자유 교감 상태를 만들어 활동 하나를 열고 시간을 멈춘다 */
(function () {
  const Q = new URLSearchParams(location.search)

  const w = window, doc = document, HG = w.HG, R = HG.rules, D = HG.data
  w.addEventListener('error', (e) => { document.title = 'ERR ' + e.message + ' ' + e.lineno })
  w.addEventListener('unhandledrejection', (e) => { document.title = 'REJ ' + (e.reason && (e.reason.stack || e.reason)) })
  setInterval(() => { document.documentElement.dataset.st = doc.getElementById('app').dataset.state + '|' + doc.getElementById('app').dataset.mode + '|' + (w.HGFP.S && w.HGFP.S.phase) + '|' + w.HGFP.sandbox.isOn() + '|' + w.HG.world.time.toFixed(1) + '|' + (doc.getElementById('dlgText')||{}).textContent }, 200)
  const st = doc.createElement('style'); st.textContent = '.wipe{display:none!important} *{transition:none!important}'; doc.head.appendChild(st)
  const ans = Object.fromEntries(D.QUESTIONS.map((q) => [q.id, q.options[1].id]))
  const S = R.newState({ name: '보리', breed: Q.get('breed') || 'golden', age: 'adult', problem: Q.get('problem') || 'guard', extra: [] }, ans)
  S.phase = 'done'
  S.g = { progress: 88, bond: 82, stress: 22 }
  S.result = R.evaluate(S)
  if (Q.get('outfit')) S.style = { collar: 'red', acc: 'none', tag: true, outfit: Q.get('outfit') }
  if (Q.get('cond')) S.cond = { energy: 50, bored: 85, at: Date.now() - 3 * 3.6e6 }
  if (Q.get('hw')) { S.phase = 'homework' }
  w.localStorage.setItem('hg.3d.v1', JSON.stringify(S))
  const W = HG.world
  let acted = false, t0 = 0
  const tick = () => {
    const dlg = doc.querySelector('#dialog.waiting')
    const sb = w.HGFP.sandbox
    if (!acted && sb.isOn() && !dlg && doc.querySelector('#actions .dock-row')) {
      acted = true
      t0 = W.time
      const tab = Q.get('tab')
      if (tab) doc.querySelector(`[data-tab-go=${tab}]`).click()
      if (Q.get('more')) doc.querySelector('[data-dock-more]').click()
      if (Q.get('park')) { doc.querySelector('[data-act=walk]').click() }
      if (Q.get('place')) { // 동네 지도로 장소 이동 (예: place=기차역)
        doc.querySelector('[data-act=map]').click()
        const pick = () => { const b = [...doc.querySelectorAll('#choices.show button')].find((x) => x.textContent.includes(Q.get('place'))); if (b) b.click(); else setTimeout(pick, 50) }
        pick()
      }
      const a = Q.get('act')
      if (a) setTimeout(() => doc.querySelector(`[data-act=${a}]`).click(), Q.get('park') || Q.get('place') ? 2500 : 50)
    }
    if (dlg && (!acted || Q.get('skipdlg'))) doc.querySelector('#dlgBox').click()
    const ch = doc.querySelector('#choices.show button')
    if (ch && Q.get('pick')) ch.click()
    if (acted && Q.get('near') && !doc.querySelector('#skill').hidden && !tick.moved) {
      tick.moved = true
      const d = +Q.get('near')
      W.player.pos.x = -1.25 + 0.3 * d; W.player.pos.z = 2.85 - 0.95 * d
    }
    if (acted && W.time - t0 >=+(Q.get('after') || 0) && !Q.get('nofreeze')) { W.timeScale = 0; return }
    setTimeout(tick, 60)
  }
  setTimeout(() => { w.HGFP.start(JSON.parse(w.localStorage.getItem('hg.3d.v1'))); tick() }, 300)
})()
