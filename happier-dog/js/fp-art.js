/* 1인칭 모드 전용 SVG: 보호자의 손, 현관(문틀·문짝·바깥 복도), 훈련사 얼굴 초상.
   강아지·훈련사 전신·배경은 art.js 것을 그대로 쓴다. */
(function () {
  const HG = (window.HG = window.HG || {})
  HG.fp = HG.fp || {}
  const A = HG.art
  let uid = 0

  const SKIN = { base: '#f8d4b0', light: '#fde6cf', dark: '#e0aa83' }
  const SLEEVE = { base: '#f3e8d5', dark: '#dccbb0' }

  /* ---------- 보호자의 손 (손등이 보이는 1인칭 구도) ---------- */
  function handSVG(kind = 'open') {
    const p = 'hd' + ++uid
    const defs = `<defs><radialGradient id="${p}s" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="${SKIN.light}"/><stop offset=".75" stop-color="${SKIN.base}"/><stop offset="1" stop-color="${SKIN.dark}"/></radialGradient>
      <linearGradient id="${p}c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${SLEEVE.dark}"/><stop offset=".5" stop-color="${SLEEVE.base}"/><stop offset="1" stop-color="${SLEEVE.dark}"/></linearGradient></defs>`
    const sleeve = `<path d="M44,320 L58,196 Q100,178 142,196 L156,320 Z" fill="url(#${p}c)"/><rect x="54" y="186" width="92" height="28" rx="13" fill="${SLEEVE.dark}"/>`
    const finger = (x, y, h, r = 0) => `<rect x="${x}" y="${y}" width="21" height="${h}" rx="10.5" fill="url(#${p}s)" transform="rotate(${r} ${x + 10} ${y + h})"/><path d="M${x + 5},${y + 14} h11" stroke="${SKIN.dark}" stroke-width="1.6" opacity=".5" stroke-linecap="round"/>`
    const palm = `<path d="M60,192 C52,150 60,104 100,98 C140,104 148,150 140,192 Z" fill="url(#${p}s)"/>`
    const knuckles = `<path d="M70,112 q6,-5 12,0 M90,106 q6,-5 12,0 M110,108 q6,-5 12,0" stroke="${SKIN.dark}" stroke-width="1.8" fill="none" opacity=".45" stroke-linecap="round"/>`
    let body = ''
    if (kind === 'fist' || kind === 'leash') {
      body = `${sleeve}<path d="M60,196 C54,160 60,118 100,112 C140,118 146,160 140,196 Z" fill="url(#${p}s)"/>
        <rect x="58" y="96" width="84" height="44" rx="21" fill="url(#${p}s)"/>
        <path d="M76,100 v36 M96,98 v38 M116,100 v36" stroke="${SKIN.dark}" stroke-width="1.8" opacity=".45" stroke-linecap="round"/>
        <path d="M58,128 C40,120 38,100 50,94 C60,90 70,104 72,118 Z" fill="url(#${p}s)"/>
        ${kind === 'leash' ? `<path d="M88,96 C84,70 112,60 112,96" stroke="#e46f5a" stroke-width="9" fill="none" stroke-linecap="round"/><rect x="82" y="112" width="40" height="14" rx="6" fill="#e46f5a"/>` : ''}`
    } else if (kind === 'treat') {
      body = `${sleeve}${palm}${finger(64, 52, 66, -8)}${finger(86, 40, 72, -2)}${finger(108, 44, 68, 4)}${finger(126, 62, 56, 12)}
        <path d="M60,150 C38,140 34,112 46,104 C56,98 68,116 72,136 Z" fill="url(#${p}s)"/>
        <g transform="translate(100 44) rotate(-18)"><rect x="-26" y="-8" width="52" height="16" rx="8" fill="#e9b86e"/><circle cx="-26" cy="-7" r="9" fill="#e9b86e"/><circle cx="-26" cy="7" r="9" fill="#e9b86e"/><circle cx="26" cy="-7" r="9" fill="#e9b86e"/><circle cx="26" cy="7" r="9" fill="#e9b86e"/><path d="M-16,-2 h32" stroke="#c98f45" stroke-width="3" stroke-linecap="round"/></g>${knuckles}`
    } else {
      // open / pet / block: 손가락을 편 손
      body = `${sleeve}${palm}${finger(62, 46, 74, -10)}${finger(84, 30, 82, -3)}${finger(106, 34, 78, 4)}${finger(126, 54, 62, 13)}
        <path d="M60,156 C36,148 28,118 40,108 C52,98 66,120 72,142 Z" fill="url(#${p}s)"/>${knuckles}`
    }
    return `<svg class="hand-svg hand-${kind}" viewBox="0 0 200 320" aria-hidden="true">${defs}${body}</svg>`
  }

  /* ---------- 설문용 클립보드 받침 ---------- */
  const clipSVG = `<svg class="clip-svg" viewBox="0 0 140 60" aria-hidden="true"><rect x="20" y="14" width="100" height="40" rx="10" fill="#b9c1cc" stroke="#8b94a1" stroke-width="3"/><rect x="44" y="4" width="52" height="22" rx="11" fill="none" stroke="#8b94a1" stroke-width="6"/><circle cx="70" cy="34" r="5" fill="#8b94a1"/></svg>`

  /* ---------- 현관 1인칭: 벽 + 문틀 + (문짝은 HTML) + 바닥 ---------- */
  function entryWallSVG() {
    return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="fpWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf4e3"/><stop offset="1" stop-color="#f1dcbc"/></linearGradient>
        <linearGradient id="fpTile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9cdbb"/><stop offset="1" stop-color="#c7b8a1"/></linearGradient>
        <linearGradient id="fpWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcae74"/><stop offset="1" stop-color="#bd8650"/></linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#fpWall)"/>
      <g opacity=".5" stroke="#ecd7b6" stroke-width="2">${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 100 + 50},0 V700"/>`).join('')}</g>
      <rect x="560" y="70" width="480" height="680" rx="10" fill="#b9864f"/>
      <rect x="580" y="88" width="440" height="662" rx="6" fill="#2c2620"/>
      <g transform="translate(1110 330)"><rect width="70" height="110" rx="14" fill="#f7f7f7" stroke="#c9c2b6" stroke-width="4"/><rect x="12" y="14" width="46" height="36" rx="6" fill="#9fc9e5"/><circle class="fp-bell-led" cx="35" cy="80" r="12" fill="#f39a7b"/></g>
      <g transform="translate(150 180)"><rect width="320" height="14" rx="6" fill="#c08d5b"/><g stroke="#8a6440" stroke-width="6" stroke-linecap="round"><path d="M60,14 v28 M160,14 v28 M260,14 v28"/></g>
        <path d="M160,42 C130,90 140,150 170,180" stroke="#4b8fdc" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="170" cy="186" r="12" fill="#2f6db8"/>
        <path d="M50,42 C24,74 34,160 66,182 L90,42 Z" fill="#f0b7a4"/><path d="M260,42 L236,160 L290,160 Z" fill="#9fd0ee"/></g>
      <g transform="translate(1240 160)"><rect width="200" height="260" rx="14" fill="#fffaf0" stroke="#d2ac7a" stroke-width="7"/><rect x="24" y="24" width="152" height="150" rx="8" fill="#e8f4fb"/><circle cx="100" cy="100" r="44" fill="#ffd25e"/><path d="M60,150 Q100,110 140,150" fill="#8fd17f"/><text x="100" y="222" text-anchor="middle" font-size="26" fill="#7b5534" font-family="Jua, 'Malgun Gothic', sans-serif">우리 집</text></g>
      <rect x="0" y="700" width="1600" height="200" fill="url(#fpTile)"/>
      <path d="M0,700 L1600,700" stroke="#a9967a" stroke-width="6"/>
      <g stroke="#b8a68b" stroke-width="3" opacity=".7"><path d="M0,770 H1600 M0,850 H1600 M260,700 L120,900 M560,700 L480,900 M800,700 V900 M1040,700 L1120,900 M1340,700 L1480,900"/></g>
      <rect x="0" y="690" width="1600" height="16" fill="url(#fpWood)"/>
      <g transform="translate(620 760)"><rect width="360" height="70" rx="26" fill="#9fcde8"/><text x="180" y="47" text-anchor="middle" font-size="30" fill="#fff" font-family="Jua, 'Malgun Gothic', sans-serif">어서 와요</text></g>
      <g transform="translate(250 780)"><ellipse cx="0" cy="22" rx="64" ry="12" fill="#000" opacity=".1"/><path d="M-60,16 C-60,-6 -10,-10 6,0 C20,8 40,10 40,20 C40,28 -60,28 -60,16 Z" fill="#fbfaf7"/><path d="M-50,8 h60" stroke="#f3a9a0" stroke-width="5"/></g>
      <g transform="translate(1320 790)"><ellipse cx="0" cy="22" rx="70" ry="12" fill="#000" opacity=".1"/><path d="M-60,16 C-60,-4 -14,-8 4,2 C24,10 44,8 44,20 C44,28 -60,28 -60,16 Z" fill="#6b4a33"/><path d="M-50,10 h50" stroke="#4a3122" stroke-width="5"/></g>
    </svg>`
  }

  // 문 너머 아파트 복도 (문이 열리면 보인다)
  const hallSVG = `<svg viewBox="0 0 440 662" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="fpHall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef3f6"/><stop offset="1" stop-color="#d9e3ea"/></linearGradient>
    <radialGradient id="fpLamp" cx="50%" cy="0%" r="70%"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/></radialGradient></defs>
    <rect width="440" height="662" fill="url(#fpHall)"/>
    <path d="M0,0 L120,150 L320,150 L440,0 Z" fill="#f7fafc"/>
    <path d="M120,150 L120,470 L0,662 L0,0 Z" fill="#dfe8ee"/><path d="M320,150 L320,470 L440,662 L440,0 Z" fill="#d4dee6"/>
    <rect x="120" y="150" width="200" height="320" fill="#e9eff3"/>
    <path d="M120,470 L320,470 L440,662 L0,662 Z" fill="#c9d1d7"/>
    <g stroke="#b7c0c7" stroke-width="2"><path d="M60,566 L380,566 M90,520 L350,520"/></g>
    <rect x="190" y="210" width="60" height="120" rx="4" fill="#9fb3c3"/><circle cx="244" cy="272" r="4" fill="#f2c45c"/>
    <ellipse cx="220" cy="10" rx="200" ry="160" fill="url(#fpLamp)"/>
    <rect x="198" y="0" width="44" height="10" rx="4" fill="#fff"/>
  </svg>`

  // 문짝(앞면): 3D 회전은 CSS가 맡는다
  const doorSVG = `<svg viewBox="0 0 440 662" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="fpDoor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a36b3f"/><stop offset=".5" stop-color="#b47a4a"/><stop offset="1" stop-color="#9a6439"/></linearGradient></defs>
    <rect width="440" height="662" rx="6" fill="url(#fpDoor)"/>
    <rect x="44" y="44" width="352" height="250" rx="14" fill="#b77b4b" stroke="#94603a" stroke-width="4"/>
    <rect x="44" y="330" width="352" height="290" rx="14" fill="#b77b4b" stroke="#94603a" stroke-width="4"/>
    <circle cx="220" cy="140" r="16" fill="#3a2a20" stroke="#d9b36a" stroke-width="5"/>
    <rect x="160" y="250" width="120" height="26" rx="6" fill="#d9b36a"/><text x="220" y="270" text-anchor="middle" font-size="18" fill="#7a5530" font-family="Jua, 'Malgun Gothic', sans-serif">101호</text>
  </svg>`

  const knobSVG = `<svg viewBox="0 0 90 120" aria-hidden="true"><rect x="16" y="0" width="58" height="120" rx="14" fill="#e3e6ea" stroke="#9aa3ad" stroke-width="3"/><rect x="26" y="12" width="38" height="30" rx="5" fill="#2d3540"/><g fill="#7fe0a8"><circle cx="36" cy="24" r="2.5"/><circle cx="45" cy="24" r="2.5"/><circle cx="54" cy="24" r="2.5"/><circle cx="36" cy="32" r="2.5"/><circle cx="45" cy="32" r="2.5"/><circle cx="54" cy="32" r="2.5"/></g><rect x="6" y="60" width="78" height="20" rx="10" fill="#c9ced4" stroke="#8f98a3" stroke-width="3"/></svg>`

  // 훈련사 얼굴 초상: 전신 SVG의 viewBox만 머리 쪽으로 잘라 쓴다
  function trainerPortrait() {
    return A.trainerSVG().replace('viewBox="0 0 300 560"', 'viewBox="62 26 176 200"')
  }

  HG.fp.art = { handSVG, clipSVG, entryWallSVG, hallSVG, doorSVG, knobSVG, trainerPortrait }
})()
