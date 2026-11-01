/* 한국어 조사 처리. "{name:이/가}"처럼 받침에 따라 달라지는 자리를 채운다.
   {key}는 값 그대로, {key:받침있을때/없을때}는 조사를 붙인다. '으로'는 ㄹ받침이면 '로'. */
(function () {
  const HG = (window.HG = window.HG || {})

  function hasBatchim(word) {
    const ch = String(word || '').trim().slice(-1)
    const code = ch.charCodeAt(0) - 0xac00
    if (code < 0 || code > 11171) return { yes: /[136780lmnr]$/i.test(ch), rieul: /[178l]$/i.test(ch) } // 영문·숫자 끝은 읽는 소리로 대략 처리
    const jong = code % 28
    return { yes: jong !== 0, rieul: jong === 8 }
  }
  // {key} 또는 {key:받침있을때/없을때}
  function fill(text, ctx) {
    return String(text).replace(/\{(\w+)(?::([^/}]+)\/([^}]+))?\}/g, (m, key, a, b) => {
      const v = ctx[key]
      if (v == null) return m
      if (!a) return v
      const bt = hasBatchim(v)
      if (a === '으로') return v + (bt.yes && !bt.rieul ? '으로' : '로')
      return v + (bt.yes ? a : b)
    })
  }

  HG.fill = fill
  HG.hasBatchim = hasBatchim
})()
