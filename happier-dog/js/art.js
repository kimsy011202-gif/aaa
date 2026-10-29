/* 캐릭터·배경 SVG 에셋.
   모든 캐릭터는 부위별 <g>로 나뉘어 있어 CSS(data-mood, .talking)만으로 표정·자세를 바꾼다.
   그라데이션 id는 인스턴스마다 접두사를 붙여 같은 화면에 여러 마리를 그려도 충돌하지 않는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  let uid = 0

  /* ---------- 견종 팔레트 (공통 모델 + 색·귀·크기로 확장) ---------- */
  const BREEDS = {
    golden: { label: '골든리트리버', fur: '#eaa851', light: '#f9d796', dark: '#c27a2c', ear: '#d58b38', muzzle: '#fbe2ae', ears: 'flop', size: 1 },
    maltese: { label: '말티즈', fur: '#f6f0e6', light: '#ffffff', dark: '#d8cdbd', ear: '#ece2d3', muzzle: '#fffaf3', ears: 'flop', size: 0.72 },
    poodle: { label: '푸들', fur: '#b0703f', light: '#d39a66', dark: '#7f4a26', ear: '#9c5f33', muzzle: '#d6a477', ears: 'flop', size: 0.76 },
    jindo: { label: '진돗개', fur: '#f2e3c8', light: '#fff7e8', dark: '#d2bb94', ear: '#e9d5b2', muzzle: '#fffaf0', ears: 'prick', size: 0.95 },
    shiba: { label: '시바견', fur: '#dc8a3e', light: '#f2b56c', dark: '#a85d20', ear: '#cf7a30', muzzle: '#fbecd8', ears: 'prick', size: 0.85 },
    corgi: { label: '웰시코기', fur: '#e38d3d', light: '#f6b571', dark: '#b4651f', ear: '#d97f30', muzzle: '#fff4e6', ears: 'prick', size: 0.82 },
    mix: { label: '믹스견', fur: '#c99c6c', light: '#e6c193', dark: '#946a40', ear: '#b4855a', muzzle: '#f1dcc0', ears: 'flop', size: 0.9 },
    schnauzer: { label: '슈나우저', fur: '#8d929c', light: '#b9bdc6', dark: '#5f646e', ear: '#767b85', muzzle: '#e4e6ea', ears: 'flop', size: 0.78 },
  }

  function dogSVG(opt = {}) {
    const b = { ...(BREEDS[opt.breed] || BREEDS.golden) }
    if (opt.age === 'senior') { b.muzzle = '#f4efe8'; b.brow = '#f1ece4' }
    const p = 'dg' + ++uid
    const scarf = opt.scarf || '#4b8fdc'
    const scarfDark = opt.scarfDark || '#2f6db8'
    const ears = b.ears === 'prick'
      ? {
          l: `<g class="d-ear d-ear-l"><path d="M112,92 L92,40 C90,32 97,29 102,33 L140,72 Z" fill="url(#${p}ear)"/><path d="M110,82 L99,48 L128,74 Z" fill="#f2b6a2" opacity=".85"/></g>`,
          r: `<g class="d-ear d-ear-r"><path d="M188,92 L208,40 C210,32 203,29 198,33 L160,72 Z" fill="url(#${p}ear)"/><path d="M190,82 L201,48 L172,74 Z" fill="#f2b6a2" opacity=".85"/></g>`,
          front: false,
        }
      : {
          l: `<g class="d-ear d-ear-l"><path d="M110,76 C86,78 74,104 76,134 C78,156 90,166 101,161 C113,156 118,132 118,110 C118,94 116,82 110,76 Z" fill="url(#${p}ear)"/><path d="M100,92 C92,104 90,124 94,144" stroke="${b.dark}" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/></g>`,
          r: `<g class="d-ear d-ear-r"><path d="M190,76 C214,78 226,104 224,134 C222,156 210,166 199,161 C187,156 182,132 182,110 C182,94 184,82 190,76 Z" fill="url(#${p}ear)"/><path d="M200,92 C208,104 210,124 206,144" stroke="${b.dark}" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/></g>`,
          front: true,
        }
    const brow = b.brow || b.light
    const eye = (cx) => `
      <g class="d-eye">
        <ellipse class="d-sclera" cx="${cx}" cy="113" rx="11.5" ry="12.5" fill="#fffaf2"/>
        <g class="d-pupil">
          <ellipse cx="${cx}" cy="113" rx="9.6" ry="11.2" fill="#2a1b12"/>
          <ellipse cx="${cx}" cy="116" rx="7" ry="7" fill="#4a2e1c" opacity=".55"/>
          <circle cx="${cx - 3.4}" cy="107.8" r="3.6" fill="#fff"/>
          <circle cx="${cx + 2.8}" cy="117" r="1.7" fill="#fff" opacity=".8"/>
        </g>
      </g>`
    return `
<svg class="dog-svg" viewBox="0 0 300 300" aria-hidden="true">
  <defs>
    <radialGradient id="${p}body" cx="42%" cy="30%" r="78%"><stop offset="0" stop-color="${b.light}"/><stop offset=".55" stop-color="${b.fur}"/><stop offset="1" stop-color="${b.dark}"/></radialGradient>
    <radialGradient id="${p}head" cx="44%" cy="32%" r="72%"><stop offset="0" stop-color="${b.light}"/><stop offset=".6" stop-color="${b.fur}"/><stop offset="1" stop-color="${b.dark}"/></radialGradient>
    <linearGradient id="${p}ear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.ear}"/><stop offset="1" stop-color="${b.dark}"/></linearGradient>
    <radialGradient id="${p}muz" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="${b.muzzle}"/></radialGradient>
    <linearGradient id="${p}scarf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${scarf}"/><stop offset="1" stop-color="${scarfDark}"/></linearGradient>
  </defs>
  <ellipse class="d-shadow" cx="150" cy="283" rx="86" ry="12" fill="#5a3a1a" opacity=".16"/>
  <g class="d-all">
    <g class="d-tail">
      <path d="M196,262 C232,262 256,244 266,216 C270,204 260,198 253,207 C244,228 226,242 198,244 Z" fill="url(#${p}body)"/>
      <path d="M252,212 C258,203 268,206 265,217 C262,226 256,232 250,236 C254,228 255,220 252,212 Z" fill="${b.light}" opacity=".8"/>
    </g>
    <g class="d-body">
      <ellipse cx="102" cy="246" rx="42" ry="33" fill="url(#${p}body)"/>
      <ellipse cx="198" cy="246" rx="42" ry="33" fill="url(#${p}body)"/>
      <ellipse cx="80" cy="275" rx="20" ry="8.5" fill="${b.light}"/>
      <ellipse cx="220" cy="275" rx="20" ry="8.5" fill="${b.light}"/>
      <path d="M150,148 C110,148 96,190 98,230 C99,260 116,278 150,278 C184,278 201,260 202,230 C204,190 190,148 150,148 Z" fill="url(#${p}body)"/>
      <path d="M150,168 C130,170 123,200 129,228 C133,247 141,258 150,260 C159,258 167,247 171,228 C177,200 170,170 150,170 Z" fill="${b.muzzle}" opacity=".85"/>
      <path d="M140,190 C136,204 138,220 142,232 M160,190 C164,204 162,220 158,232" stroke="${b.light}" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>
      <rect x="119" y="206" width="26" height="68" rx="13" fill="url(#${p}body)"/>
      <rect x="155" y="206" width="26" height="68" rx="13" fill="url(#${p}body)"/>
      <ellipse cx="132" cy="273" rx="17" ry="9.5" fill="${b.light}"/>
      <ellipse cx="168" cy="273" rx="17" ry="9.5" fill="${b.light}"/>
      <path d="M127,270 L127,276 M134,270 L134,277 M163,270 L163,276 M170,270 L170,277" stroke="${b.dark}" stroke-width="1.6" opacity=".45" stroke-linecap="round"/>
      <g class="d-scarf">
        <path d="M104,154 Q150,176 196,154 L196,167 Q150,190 104,167 Z" fill="${scarfDark}"/>
        <path d="M110,163 Q150,184 190,163 L184,180 Q168,204 150,218 Q132,204 116,180 Z" fill="url(#${p}scarf)"/>
        <path d="M120,172 Q150,188 180,172" stroke="#fff" stroke-width="1.6" fill="none" opacity=".35" stroke-dasharray="3 4"/>
        <g fill="#fff" opacity=".92"><ellipse cx="150" cy="197" rx="6.5" ry="5.6"/><circle cx="142.5" cy="189" r="2.5"/><circle cx="147.5" cy="185.5" r="2.5"/><circle cx="152.5" cy="185.5" r="2.5"/><circle cx="157.5" cy="189" r="2.5"/></g>
        <circle class="d-collar" cx="150" cy="166" r="1" fill="none"/>
      </g>
    </g>
    <g class="d-head">
      ${ears.front ? '' : ears.l + ears.r}
      <path d="M150,56 C190,56 214,84 214,116 C214,150 188,172 150,172 C112,172 86,150 86,116 C86,84 110,56 150,56 Z" fill="url(#${p}head)"/>
      <path d="M96,128 C92,146 102,162 118,168 M204,128 C208,146 198,162 182,168" stroke="${b.light}" stroke-width="5" fill="none" opacity=".55" stroke-linecap="round"/>
      <ellipse cx="136" cy="78" rx="28" ry="12" fill="#fff" opacity=".2"/>
      ${ears.front ? ears.l + ears.r : ''}
      <ellipse class="d-brow d-brow-l" cx="125" cy="93" rx="8.5" ry="4.2" fill="${brow}"/>
      <ellipse class="d-brow d-brow-r" cx="175" cy="93" rx="8.5" ry="4.2" fill="${brow}"/>
      <g class="d-eyes">${eye(126)}${eye(174)}</g>
      <ellipse cx="108" cy="134" rx="11" ry="6.5" fill="#ff8f80" opacity=".33"/>
      <ellipse cx="192" cy="134" rx="11" ry="6.5" fill="#ff8f80" opacity=".33"/>
      <ellipse cx="150" cy="141" rx="32" ry="24" fill="url(#${p}muz)"/>
      <g class="d-mouth">
        <g class="m m-closed"><path d="M150,138 L150,145 M150,145 C146,151 138,151 134,146 M150,145 C154,151 162,151 166,146" stroke="#3a2418" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>
        <g class="m m-smile">
          <path d="M150,138 L150,146" stroke="#3a2418" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M132,145 C136,164 164,164 168,145 C160,150 140,150 132,145 Z" fill="#6b2721"/>
          <path class="d-tongue" d="M141,152 C140,170 160,170 159,152 C154,157 146,157 141,152 Z" fill="#ff8b8e"/>
          <path d="M150,156 L150,165" stroke="#e26a72" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <g class="m m-bark">
          <path d="M150,138 L150,143" stroke="#3a2418" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M130,143 C129,178 171,178 170,143 C160,150 140,150 130,143 Z" fill="#561d18"/>
          <path d="M136,147 L139,153 L142,148 Z M164,147 L161,153 L158,148 Z" fill="#fff"/>
          <ellipse cx="150" cy="168" rx="11" ry="5" fill="#ff8b8e"/>
        </g>
        <g class="m m-howl">
          <path d="M150,138 L150,142" stroke="#3a2418" stroke-width="2.6" stroke-linecap="round"/>
          <ellipse cx="150" cy="152" rx="8" ry="10" fill="#561d18"/>
          <ellipse cx="150" cy="157" rx="5" ry="3.5" fill="#ff8b8e"/>
        </g>
        <g class="m m-tight">
          <path d="M150,138 L150,144 M136,148 C143,145 157,145 164,148" stroke="#3a2418" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          <ellipse class="d-lick" cx="150" cy="149" rx="5" ry="4" fill="#ff8b8e"/>
        </g>
      </g>
      <path d="M137,126 C137,119 163,119 163,126 C163,134 156,139 150,139 C144,139 137,134 137,126 Z" fill="#2b1d16"/>
      <ellipse cx="145" cy="123.5" rx="4.5" ry="2.2" fill="#fff" opacity=".55"/>
    </g>
  </g>
</svg>`
  }

  /* ---------- 사람 캐릭터 공통 조각 ---------- */
  const SKIN = { base: '#f8d4b0', light: '#fde6cf', dark: '#e0aa83', cheek: '#ff9b8f' }

  function trainerSVG() {
    const p = 'tr' + ++uid
    return `
<svg class="person-svg trainer-svg" viewBox="0 0 300 560" aria-hidden="true">
  <defs>
    <linearGradient id="${p}jk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#46505e"/><stop offset=".5" stop-color="#323a46"/><stop offset="1" stop-color="#232930"/></linearGradient>
    <radialGradient id="${p}skin" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="${SKIN.light}"/><stop offset=".7" stop-color="${SKIN.base}"/><stop offset="1" stop-color="${SKIN.dark}"/></radialGradient>
    <linearGradient id="${p}pants" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e5a4c"/><stop offset="1" stop-color="#47443a"/></linearGradient>
    <linearGradient id="${p}hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3230"/><stop offset="1" stop-color="#1f1a19"/></linearGradient>
  </defs>
  <ellipse cx="150" cy="544" rx="104" ry="12" fill="#3b2a1a" opacity=".16"/>
  <g class="p-all">
    <g class="p-legs">
      <path d="M86,392 L82,524 L144,524 L148,410 L152,410 L156,524 L218,524 L214,392 Z" fill="url(#${p}pants)"/>
      <path d="M150,412 L150,520" stroke="#3a3830" stroke-width="2" opacity=".5"/>
      <path d="M78,520 C78,510 148,510 148,522 C148,534 136,538 112,538 C88,538 78,532 78,520 Z" fill="#2b2b2e"/>
      <path d="M152,522 C152,510 222,510 222,520 C222,532 212,538 188,538 C164,538 152,534 152,522 Z" fill="#2b2b2e"/>
      <path d="M80,530 L146,530 M154,530 L220,530" stroke="#e9e4da" stroke-width="3"/>
    </g>
    <g class="p-torso">
      <rect x="133" y="166" width="34" height="34" rx="10" fill="${SKIN.dark}"/>
      <path d="M68,216 C72,196 100,186 150,186 C200,186 228,196 232,216 L242,384 C242,396 232,402 220,402 L80,402 C68,402 58,396 58,384 Z" fill="url(#${p}jk)"/>
      <path d="M126,188 L150,236 L174,188 Z" fill="#1b1d22"/>
      <path d="M112,192 C120,186 130,186 134,188 L150,238 L124,214 Z" fill="#4a5462"/>
      <path d="M188,192 C180,186 170,186 166,188 L150,238 L176,214 Z" fill="#4a5462"/>
      <path d="M150,238 L150,388" stroke="#15181c" stroke-width="3"/>
      <rect x="146" y="246" width="8" height="14" rx="2" fill="#9aa3ad"/>
      <path d="M62,372 L238,372 L240,392 L60,392 Z" fill="#1f242b" opacity=".7"/>
      <path d="M86,300 L120,300 M180,300 L214,300" stroke="#1d2228" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <g class="emblem" transform="translate(194 254)">
        <circle r="17" fill="#2a3039" stroke="#f3dca8" stroke-width="2.4"/>
        <g fill="#f3dca8"><ellipse cx="0" cy="4" rx="6.6" ry="5.6"/><circle cx="-7.4" cy="-3.5" r="2.7"/><circle cx="-2.6" cy="-7.4" r="2.7"/><circle cx="2.6" cy="-7.4" r="2.7"/><circle cx="7.4" cy="-3.5" r="2.7"/></g>
      </g>
    </g>
    <g class="p-arm-l">
      <path d="M74,206 C56,224 50,290 52,344 C53,358 72,360 78,346 C82,302 90,252 100,222 Z" fill="url(#${p}jk)"/>
      <rect x="50" y="336" width="30" height="14" rx="6" fill="#1f242b"/>
      <ellipse cx="64" cy="362" rx="14" ry="16" fill="url(#${p}skin)"/>
    </g>
    <g class="p-arm-r">
      <path d="M226,206 C244,222 250,260 250,292 L222,296 C220,268 214,240 200,222 Z" fill="url(#${p}jk)"/>
      <g class="p-fore-r">
        <path d="M222,284 C222,310 224,330 226,346 C228,358 250,358 252,344 C254,326 252,306 250,284 Z" fill="url(#${p}jk)"/>
        <rect x="222" y="336" width="32" height="14" rx="6" fill="#1f242b"/>
        <path d="M226,350 C222,366 228,380 240,380 C252,380 258,366 254,350 Z" fill="url(#${p}skin)"/>
        <path d="M252,356 C260,352 264,358 258,366" fill="${SKIN.base}" stroke="${SKIN.dark}" stroke-width="1"/>
      </g>
    </g>
    <g class="p-head">
      <ellipse cx="96" cy="124" rx="10" ry="14" fill="${SKIN.dark}"/>
      <ellipse cx="204" cy="124" rx="10" ry="14" fill="${SKIN.dark}"/>
      <path d="M150,58 C192,58 206,90 206,122 C206,160 182,184 150,184 C118,184 94,160 94,122 C94,90 108,58 150,58 Z" fill="url(#${p}skin)"/>
      <g class="face" transform="translate(5 0)">
        <ellipse cx="116" cy="146" rx="11" ry="6" fill="${SKIN.cheek}" opacity=".28"/>
        <ellipse cx="180" cy="146" rx="11" ry="6" fill="${SKIN.cheek}" opacity=".28"/>
        <path class="p-brow p-brow-l" d="M112,103 C120,96 132,96 140,100" stroke="#231d1b" stroke-width="6" fill="none" stroke-linecap="round"/>
        <path class="p-brow p-brow-r" d="M158,100 C166,96 178,96 186,103" stroke="#231d1b" stroke-width="6" fill="none" stroke-linecap="round"/>
        <g class="p-eyes">
          <g class="eo">
            <ellipse cx="126" cy="124" rx="8.2" ry="10.2" fill="#2e211b"/><circle cx="123.4" cy="119.6" r="3.1" fill="#fff"/><circle cx="128.5" cy="128" r="1.4" fill="#fff" opacity=".8"/>
            <ellipse cx="172" cy="124" rx="8.2" ry="10.2" fill="#2e211b"/><circle cx="169.4" cy="119.6" r="3.1" fill="#fff"/><circle cx="174.5" cy="128" r="1.4" fill="#fff" opacity=".8"/>
          </g>
          <g class="ec"><path d="M117,126 C121,118 131,118 135,126 M163,126 C167,118 177,118 181,126" stroke="#2e211b" stroke-width="4" fill="none" stroke-linecap="round"/></g>
        </g>
        <path d="M150,130 C148,139 146,143 150,145 C152,146 155,145 156,143" stroke="#c98a65" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <g class="p-mouth">
          <path class="pm pm-smile" d="M137,157 C144,165 156,165 163,157" stroke="#8a4636" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <path class="pm pm-line" d="M139,160 C146,158 154,158 161,160" stroke="#8a4636" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <path class="pm pm-frown" d="M140,162 C146,157 154,157 160,162" stroke="#8a4636" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <g class="pm pm-open"><path d="M136,155 C139,171 161,171 164,155 C156,159 144,159 136,155 Z" fill="#7a2f26"/><path d="M139,156.5 C146,159.5 154,159.5 161,156.5 L160,160 C153,162 147,162 140,160 Z" fill="#fff"/></g>
        </g>
      </g>
      <g class="p-hair">
        <path d="M92,124 C86,90 98,62 122,52 C120,43 128,37 136,40 C140,29 154,28 160,35 C168,27 183,31 184,41 C195,41 203,50 200,59 C212,72 214,98 208,124 C204,110 199,101 192,96 C190,88 186,82 180,80 C171,89 158,91 147,86 C137,93 123,95 112,90 C104,97 98,108 96,124 Z" fill="url(#${p}hair)"/>
        <path d="M147,84 L138,104 L160,89 Z M118,88 L110,106 L131,93 Z M176,80 L184,100 L190,86 Z" fill="#231d1b"/>
        <path d="M128,50 C142,42 160,42 172,48" stroke="#5a4e48" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
        <path d="M94,110 L101,110 L104,134 L97,131 Z M206,110 L199,110 L196,134 L203,131 Z" fill="#231d1b"/>
      </g>
    </g>
  </g>
</svg>`
  }

  const LOOKS = {
    bun: { label: '올림머리', hair: '#7b4a2b', hairLight: '#9c6640', hoodie: '#f3e8d5', hoodieDark: '#dccbb0', pants: '#6f93c4' },
    short: { label: '짧은 머리', hair: '#2d2a33', hairLight: '#4a4652', hoodie: '#bfe0f4', hoodieDark: '#97c6e3', pants: '#5b6f8f' },
    wave: { label: '긴 웨이브', hair: '#4b2e22', hairLight: '#6e4634', hoodie: '#fbe7a4', hoodieDark: '#efd27c', pants: '#7d8fa8' },
  }

  function guardianSVG(look = 'bun') {
    const L = LOOKS[look] || LOOKS.bun
    const p = 'gd' + ++uid
    const backHair = {
      bun: `<path d="M90,132 C84,80 112,52 150,52 C188,52 216,80 210,132 C208,152 202,162 196,168 L104,168 C98,162 92,152 90,132 Z" fill="url(#${p}hair)"/>
            <circle cx="150" cy="40" r="25" fill="url(#${p}hair)"/><path d="M128,58 C140,50 160,50 172,58" stroke="#f6c86b" stroke-width="5" fill="none" stroke-linecap="round"/>`,
      short: '',
      wave: `<path d="M86,132 C80,78 112,50 150,50 C188,50 220,78 214,132 C218,172 228,212 222,246 C210,256 196,250 190,238 L110,238 C104,250 90,256 78,246 C72,212 82,172 86,132 Z" fill="url(#${p}hair)"/>`,
    }[look] || ''
    const frontHair = {
      bun: `<path d="M98,120 C96,80 120,60 152,60 C184,60 206,82 204,118 C196,100 182,88 162,84 C152,98 128,106 106,108 C102,111 100,115 98,120 Z" fill="url(#${p}hair)"/>
            <path d="M100,112 C96,128 98,144 104,154 M200,112 C204,128 202,144 196,154" stroke="${L.hair}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
      short: `<path d="M94,122 C88,78 116,54 152,54 C188,54 212,78 206,122 C202,102 192,92 180,86 C166,96 136,98 120,90 C108,98 100,108 96,122 Z" fill="url(#${p}hair)"/>
              <path d="M120,62 C136,54 162,54 178,62" stroke="${L.hairLight}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>`,
      wave: `<path d="M96,122 C94,80 120,58 152,58 C186,58 208,80 206,120 C198,98 180,82 158,80 C142,98 118,110 96,122 Z" fill="url(#${p}hair)"/>
             <path d="M98,118 C92,140 96,160 104,174 M202,116 C208,138 204,158 196,172" stroke="${L.hair}" stroke-width="7" fill="none" stroke-linecap="round"/>`,
    }[look] || ''
    return `
<svg class="person-svg guardian-svg" viewBox="0 0 300 560" aria-hidden="true">
  <defs>
    <linearGradient id="${p}hd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L.hoodie}"/><stop offset="1" stop-color="${L.hoodieDark}"/></linearGradient>
    <radialGradient id="${p}skin" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="${SKIN.light}"/><stop offset=".7" stop-color="${SKIN.base}"/><stop offset="1" stop-color="${SKIN.dark}"/></radialGradient>
    <linearGradient id="${p}hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.hairLight}"/><stop offset=".5" stop-color="${L.hair}"/><stop offset="1" stop-color="${L.hair}"/></linearGradient>
  </defs>
  <ellipse cx="150" cy="544" rx="96" ry="12" fill="#3b2a1a" opacity=".16"/>
  <g class="p-all">
    ${look === 'wave' ? `<g class="p-backhair">${backHair}</g>` : ''}
    <g class="p-legs">
      <path d="M92,396 L90,522 L146,522 L148,414 L152,414 L154,522 L210,522 L208,396 Z" fill="${L.pants}"/>
      <path d="M150,416 L150,518" stroke="#000" stroke-width="2" opacity=".12"/>
      <path d="M84,520 C84,508 146,508 146,520 C146,532 134,536 112,536 C92,536 84,530 84,520 Z" fill="#fbfaf7"/>
      <path d="M154,520 C154,508 216,508 216,520 C216,530 208,536 188,536 C166,536 154,532 154,520 Z" fill="#fbfaf7"/>
      <path d="M86,528 L144,528 M156,528 L214,528" stroke="#f3a9a0" stroke-width="3"/>
    </g>
    <g class="p-torso">
      <rect x="135" y="166" width="30" height="34" rx="10" fill="${SKIN.dark}"/>
      <path d="M72,224 C78,202 104,192 150,192 C196,192 222,202 228,224 L238,388 C238,400 228,406 216,406 L84,406 C72,406 62,400 62,388 Z" fill="url(#${p}hd)"/>
      <path d="M102,196 C110,180 190,180 198,196 C186,216 114,216 102,196 Z" fill="${L.hoodieDark}"/>
      <path d="M138,208 L136,252 M162,208 L164,252" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      <circle cx="136" cy="255" r="4" fill="#fff"/><circle cx="164" cy="255" r="4" fill="#fff"/>
      <rect x="104" y="316" width="92" height="50" rx="16" fill="${L.hoodieDark}" opacity=".7"/>
      <path d="M66,378 L234,378 L236,396 L64,396 Z" fill="${L.hoodieDark}"/>
    </g>
    <g class="p-arm-l">
      <path d="M78,212 C60,230 54,292 56,344 C57,358 76,360 82,346 C86,302 94,256 104,228 Z" fill="url(#${p}hd)"/>
      <rect x="54" y="336" width="30" height="14" rx="6" fill="${L.hoodieDark}"/>
      <ellipse cx="68" cy="362" rx="13" ry="15" fill="url(#${p}skin)"/>
    </g>
    <g class="p-arm-r">
      <path d="M222,212 C240,228 246,262 246,294 L218,298 C216,270 210,244 196,228 Z" fill="url(#${p}hd)"/>
      <g class="p-fore-r">
        <path d="M218,286 C218,312 220,332 222,346 C224,358 246,358 248,344 C250,326 248,306 246,286 Z" fill="url(#${p}hd)"/>
        <rect x="218" y="336" width="32" height="14" rx="6" fill="${L.hoodieDark}"/>
        <ellipse cx="234" cy="362" rx="13" ry="15" fill="url(#${p}skin)"/>
        <circle class="leash-hand" cx="234" cy="364" r="1" fill="none"/>
      </g>
    </g>
    <g class="p-head">
      ${look === 'wave' ? '' : backHair}
      <ellipse cx="98" cy="126" rx="9" ry="13" fill="${SKIN.dark}"/>
      <ellipse cx="202" cy="126" rx="9" ry="13" fill="${SKIN.dark}"/>
      <path d="M150,62 C190,62 204,92 204,124 C204,160 182,182 150,182 C118,182 96,160 96,124 C96,92 110,62 150,62 Z" fill="url(#${p}skin)"/>
      <g class="face" transform="translate(-5 0)">
        <ellipse class="g-cheek" cx="118" cy="146" rx="12" ry="7" fill="${SKIN.cheek}" opacity=".4"/>
        <ellipse class="g-cheek" cx="182" cy="146" rx="12" ry="7" fill="${SKIN.cheek}" opacity=".4"/>
        <path class="p-brow p-brow-l" d="M116,104 C122,99 132,99 138,102" stroke="${L.hair}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path class="p-brow p-brow-r" d="M162,102 C168,99 178,99 184,104" stroke="${L.hair}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <g class="p-eyes">
          <g class="eo">
            <path d="M116,114 C120,110 132,110 136,114 M164,114 C168,110 180,110 184,114" stroke="#2e211b" stroke-width="2.6" fill="none" stroke-linecap="round"/>
            <ellipse cx="126" cy="124" rx="8.8" ry="10.8" fill="#3a2820"/><circle cx="123.2" cy="119.4" r="3.4" fill="#fff"/><circle cx="128.6" cy="128.5" r="1.5" fill="#fff" opacity=".85"/>
            <ellipse cx="174" cy="124" rx="8.8" ry="10.8" fill="#3a2820"/><circle cx="171.2" cy="119.4" r="3.4" fill="#fff"/><circle cx="176.6" cy="128.5" r="1.5" fill="#fff" opacity=".85"/>
          </g>
          <g class="ec ec-happy"><path d="M117,127 C121,118 131,118 135,127 M165,127 C169,118 179,118 183,127" stroke="#2e211b" stroke-width="3.6" fill="none" stroke-linecap="round"/></g>
          <g class="ec ec-calm"><path d="M117,122 C121,129 131,129 135,122 M165,122 C169,129 179,129 183,122" stroke="#2e211b" stroke-width="3.6" fill="none" stroke-linecap="round"/></g>
        </g>
        <path d="M150,132 C149,138 148,141 151,142" stroke="#d4936c" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <g class="p-mouth">
          <path class="pm pm-smile" d="M140,156 C145,162 155,162 160,156" stroke="#9a4a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path class="pm pm-frown" d="M141,161 C146,156 154,156 159,161" stroke="#9a4a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path class="pm pm-wavy" d="M138,159 q3,-4 6,0 q3,4 6,0 q3,-4 6,0 q3,4 6,0" stroke="#9a4a3a" stroke-width="2.8" fill="none" stroke-linecap="round"/>
          <ellipse class="pm pm-o" cx="153" cy="159" rx="4" ry="4.6" fill="#8a3a2e"/>
          <g class="pm pm-open"><path d="M137,154 C140,170 160,170 163,154 C155,158 145,158 137,154 Z" fill="#8a3329"/><path d="M143,163 C147,167 153,167 157,163 C153,161 147,161 143,163 Z" fill="#ff9a9a"/></g>
        </g>
        <path class="g-sweat" d="M196,92 C192,100 190,106 194,109 C198,112 202,106 200,100 Z" fill="#9ed4f7" stroke="#6fb6e6" stroke-width="1.2"/>
      </g>
      <g class="p-hair">${frontHair}</g>
    </g>
  </g>
</svg>`
  }

  /* ---------- 소품 ---------- */
  const PROPS = {
    bed: `<svg viewBox="0 0 300 80" aria-hidden="true"><ellipse cx="150" cy="44" rx="146" ry="32" fill="#5e8fc7"/><ellipse cx="150" cy="38" rx="128" ry="24" fill="#86b5e5"/><ellipse cx="150" cy="40" rx="104" ry="16" fill="#a9cdf0"/><g fill="#fff" opacity=".6"><circle cx="64" cy="52" r="3"/><circle cx="236" cy="52" r="3"/><circle cx="150" cy="66" r="3"/></g></svg>`,
    bowl: `<svg viewBox="0 0 120 60" aria-hidden="true"><ellipse cx="60" cy="50" rx="56" ry="8" fill="#000" opacity=".12"/><path d="M10,26 L22,50 L98,50 L110,26 Z" fill="#f08c6c"/><ellipse cx="60" cy="26" rx="50" ry="10" fill="#f6a589"/><ellipse cx="60" cy="25" rx="40" ry="7" fill="#8b5a32"/><g fill="#b07a46"><circle cx="46" cy="23" r="4"/><circle cx="58" cy="21" r="4"/><circle cx="70" cy="23" r="4"/><circle cx="64" cy="26" r="3.5"/></g><path d="M40,38 l5,-4 5,4 M70,38 l5,-4 5,4" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/></svg>`,
    chew: `<svg viewBox="0 0 120 60" aria-hidden="true"><ellipse cx="60" cy="50" rx="48" ry="7" fill="#000" opacity=".12"/><g transform="rotate(-12 60 32)"><rect x="26" y="24" width="68" height="16" rx="8" fill="#f2e2c0"/><circle cx="24" cy="24" r="11" fill="#f2e2c0"/><circle cx="24" cy="40" r="11" fill="#f2e2c0"/><circle cx="96" cy="24" r="11" fill="#f2e2c0"/><circle cx="96" cy="40" r="11" fill="#f2e2c0"/><path d="M34,30 L86,30" stroke="#dcc595" stroke-width="3" stroke-linecap="round"/></g></svg>`,
    toy: `<svg viewBox="0 0 120 60" aria-hidden="true"><ellipse cx="60" cy="52" rx="34" ry="6" fill="#000" opacity=".12"/><circle cx="60" cy="30" r="22" fill="#ffd34d"/><path d="M40,22 C52,30 68,30 80,22 M40,38 C52,30 68,30 80,38" stroke="#7cc46b" stroke-width="5" fill="none"/><circle cx="52" cy="22" r="5" fill="#fff" opacity=".6"/></svg>`,
    spot: `<svg viewBox="0 0 200 70" aria-hidden="true"><rect x="8" y="16" width="184" height="44" rx="20" fill="#e9b7c9"/><rect x="20" y="10" width="160" height="30" rx="14" fill="#f6cfdc"/><g fill="#fff" opacity=".55"><circle cx="60" cy="25" r="3"/><circle cx="100" cy="25" r="3"/><circle cx="140" cy="25" r="3"/></g></svg>`,
    gate: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect x="6" y="20" width="12" height="136" rx="5" fill="#f4f0e8" stroke="#c9bfae" stroke-width="2"/><rect x="182" y="20" width="12" height="136" rx="5" fill="#f4f0e8" stroke="#c9bfae" stroke-width="2"/><rect x="16" y="34" width="168" height="10" rx="5" fill="#fbf8f2" stroke="#c9bfae" stroke-width="2"/><rect x="16" y="138" width="168" height="10" rx="5" fill="#fbf8f2" stroke="#c9bfae" stroke-width="2"/><g stroke="#d7cdbb" stroke-width="5" stroke-linecap="round"><path d="M38,46 V136 M62,46 V136 M86,46 V136 M110,46 V136 M134,46 V136 M158,46 V136"/></g></svg>`,
  }

  /* ---------- 배경 (1600x900, slice) ---------- */
  const pawPath = (x, y, s = 1, fill = '#fff', op = 0.5) =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}" opacity="${op}"><ellipse cx="0" cy="6" rx="10" ry="8.5"/><circle cx="-11" cy="-5" r="4.2"/><circle cx="-4" cy="-11" r="4.2"/><circle cx="4" cy="-11" r="4.2"/><circle cx="11" cy="-5" r="4.2"/></g>`
  const tree = (x, y, s, c1 = '#8fcf78', c2 = '#6fb760') =>
    `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-9" y="0" width="18" height="70" rx="8" fill="#9a6b45"/><circle cx="0" cy="-30" r="58" fill="${c2}"/><circle cx="-26" cy="-14" r="40" fill="${c1}"/><circle cx="22" cy="-50" r="40" fill="${c1}"/><circle cx="-10" cy="-56" r="18" fill="#fff" opacity=".18"/></g>`
  const plant = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-36,0 L-28,64 L28,64 L36,0 Z" fill="#e7a873"/><rect x="-40" y="-8" width="80" height="14" rx="6" fill="#d38f5a"/><g fill="#6fbb63"><ellipse cx="-30" cy="-50" rx="16" ry="40" transform="rotate(-30 -30 -50)"/><ellipse cx="28" cy="-54" rx="16" ry="42" transform="rotate(28 28 -54)"/><ellipse cx="0" cy="-70" rx="17" ry="50"/></g><g fill="#8fd17f"><ellipse cx="-14" cy="-36" rx="10" ry="28" transform="rotate(-14 -14 -36)"/><ellipse cx="14" cy="-38" rx="10" ry="28" transform="rotate(16 14 -38)"/></g></g>`
  const beams = (op = 0.22) =>
    `<g opacity="${op}"><path d="M760,120 L960,120 L1240,900 L700,900 Z" fill="url(#sunbeam)"/><path d="M1020,120 L1200,120 L1560,900 L1150,900 Z" fill="url(#sunbeam)"/></g>`
  const commonDefs = `
    <linearGradient id="sunbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8dc"/><stop offset="1" stop-color="#fff8dc" stop-opacity="0"/></linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd6f5"/><stop offset="1" stop-color="#e6f6ff"/></linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcae74"/><stop offset="1" stop-color="#c18a52"/></linearGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdf4e3"/><stop offset="1" stop-color="#f4e3c6"/></linearGradient>`
  const windowBox = (x, y, w, h) => `
    <g><rect x="${x - 14}" y="${y - 14}" width="${w + 28}" height="${h + 28}" rx="18" fill="#c99d6c"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="url(#sky)"/>
    <g opacity=".9">${tree(x + w * 0.18, y + h * 0.82, 0.9)}${tree(x + w * 0.55, y + h * 0.9, 1.1, '#9fd88a', '#7cc46b')}${tree(x + w * 0.88, y + h * 0.84, 0.8)}</g>
    <ellipse cx="${x + w * 0.3}" cy="${y + h * 0.18}" rx="60" ry="18" fill="#fff" opacity=".8"/><ellipse cx="${x + w * 0.36}" cy="${y + h * 0.14}" rx="36" ry="16" fill="#fff" opacity=".9"/>
    <path d="M${x + w / 3},${y} V${y + h} M${x + (2 * w) / 3},${y} V${y + h} M${x},${y + h * 0.48} H${x + w}" stroke="#c99d6c" stroke-width="12"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#fff" opacity=".08"/></g>`
  const floor = (y, c = 'url(#wood)') => `
    <rect x="0" y="${y}" width="1600" height="${900 - y}" fill="${c}"/>
    <g stroke="#a8743f" stroke-width="2" opacity=".35"><path d="M0,${y + 50} H1600 M0,${y + 110} H1600 M0,${y + 180} H1600"/><path d="M240,${y} v50 M700,${y} v50 M1180,${y} v50 M460,${y + 50} v60 M980,${y + 50} v60 M1420,${y + 50} v60 M180,${y + 110} v70 M780,${y + 110} v70 M1300,${y + 110} v70"/></g>
    <rect x="0" y="${y - 10}" width="1600" height="14" fill="#b98652"/>`

  const SCENES = {
    center: `
      <rect width="1600" height="900" fill="url(#wall)"/>
      <rect x="0" y="560" width="1600" height="90" fill="#e8cb9f"/>
      <g stroke="#d4b07f" stroke-width="3"><path d="M80,570 v70 M300,570 v70 M520,570 v70 M1080,570 v70 M1300,570 v70 M1520,570 v70"/></g>
      ${windowBox(700, 110, 560, 400)}
      <g transform="translate(70 170)">
        <rect width="330" height="16" rx="6" fill="#c08d5b"/><rect y="150" width="330" height="16" rx="6" fill="#c08d5b"/><rect y="300" width="330" height="16" rx="6" fill="#c08d5b"/>
        <g><rect x="20" y="-70" width="22" height="70" rx="4" fill="#8fc3e6"/><rect x="46" y="-60" width="20" height="60" rx="4" fill="#f4c76a"/><rect x="70" y="-74" width="22" height="74" rx="4" fill="#f29a86"/><rect x="96" y="-56" width="18" height="56" rx="4" fill="#a9d79a"/></g>
        <circle cx="180" cy="-22" r="22" fill="#ff8f6b"/><path d="M160,-28 C172,-20 188,-20 200,-28" stroke="#fff" stroke-width="4" fill="none"/>
        <circle cx="240" cy="-18" r="18" fill="#7cc6f0"/><circle cx="286" cy="-20" r="20" fill="#ffd25e"/>
        <g transform="translate(60 120)"><rect x="-30" y="-14" width="60" height="16" rx="8" fill="#f6ead2"/><circle cx="-30" cy="-14" r="10" fill="#f6ead2"/><circle cx="-30" cy="2" r="10" fill="#f6ead2"/><circle cx="30" cy="-14" r="10" fill="#f6ead2"/><circle cx="30" cy="2" r="10" fill="#f6ead2"/></g>
        ${plant(200, 86, 0.9)}
        <g transform="translate(40 230)"><rect width="110" height="70" rx="14" fill="#f3d9a6"/><rect x="10" y="-12" width="90" height="16" rx="8" fill="#e4bf80"/>${pawPath(55, 36, 1, '#c9945a', 0.7)}</g>
        <g transform="translate(200 240)"><path d="M0,60 Q40,-20 80,60" stroke="#e27a6a" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="0" cy="60" r="10" fill="#e27a6a"/></g>
      </g>
      <g transform="translate(470 210)">
        <rect width="190" height="170" rx="16" fill="#fffaf0" stroke="#d2ac7a" stroke-width="8"/>
        <text x="95" y="66" text-anchor="middle" font-size="26" fill="#7b5534" font-family="Jua, 'Malgun Gothic', sans-serif">천천히·함께</text>
        <text x="95" y="102" text-anchor="middle" font-size="26" fill="#7b5534" font-family="Jua, 'Malgun Gothic', sans-serif">꾸준히</text>
        ${pawPath(95, 136, 1.1, '#e6a957', 0.9)}
      </g>
      <g transform="translate(1310 150)">
        <rect width="230" height="16" rx="6" fill="#c08d5b"/><rect y="160" width="230" height="16" rx="6" fill="#c08d5b"/>
        <g transform="translate(60 0)"><rect x="-26" y="-74" width="52" height="74" rx="8" fill="#fff6e4" stroke="#d2ac7a" stroke-width="4"/>${pawPath(0, -36, 0.9, '#7fb7e0', 0.9)}</g>
        ${plant(170, -6, 0.6)}
        <g transform="translate(110 150)"><rect x="-80" y="-60" width="160" height="60" rx="12" fill="#e9f3fa"/><text x="0" y="-22" text-anchor="middle" font-size="22" fill="#4e7ea6" font-family="Jua, 'Malgun Gothic', sans-serif">간식 · 장난감</text></g>
      </g>
      ${floor(650)}
      <ellipse cx="820" cy="800" rx="520" ry="78" fill="#bfdcef"/><ellipse cx="820" cy="800" rx="470" ry="62" fill="#d7ebf7"/>
      <g fill="#fff" opacity=".7">${[0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="${420 + i * 130}" cy="800" r="5"/>`).join('')}</g>
      ${plant(1460, 650, 1.6)}
      <g><path d="M560,0 V70" stroke="#8a6a4a" stroke-width="3"/><path d="M520,70 Q560,30 600,70 Z" fill="#f6c86b"/><circle cx="560" cy="78" r="10" fill="#fff6d4"/></g>
      <g><path d="M1100,0 V60" stroke="#8a6a4a" stroke-width="3"/><path d="M1060,60 Q1100,20 1140,60 Z" fill="#9fd0ee"/><circle cx="1100" cy="68" r="10" fill="#fff6d4"/></g>
      ${beams(0.28)}`,

    park: `
      <rect width="1600" height="900" fill="url(#sky)"/>
      <circle cx="1380" cy="130" r="90" fill="#fff4c2" opacity=".7"/><circle cx="1380" cy="130" r="56" fill="#fff8d8"/>
      <g fill="#fff" opacity=".9"><ellipse cx="300" cy="130" rx="90" ry="26"/><ellipse cx="360" cy="112" rx="60" ry="26"/><ellipse cx="900" cy="90" rx="70" ry="20"/><ellipse cx="950" cy="76" rx="44" ry="20"/></g>
      <path d="M0,470 C200,400 420,420 640,450 C860,410 1120,380 1600,440 V620 H0 Z" fill="#bfe5a8"/>
      <path d="M0,540 C300,480 600,500 900,520 C1200,490 1400,500 1600,520 V900 H0 Z" fill="#a5d98b"/>
      ${tree(120, 470, 1.4)}${tree(330, 480, 1.1, '#9fd88a', '#7cc46b')}${tree(1180, 470, 1.2)}${tree(1420, 480, 1.5, '#9fd88a', '#7cc46b')}${tree(900, 440, 0.8)}
      <g fill="#93cf7b"><ellipse cx="520" cy="560" rx="80" ry="40"/><ellipse cx="1040" cy="560" rx="90" ry="44"/></g>
      <path d="M560,900 C620,760 700,640 760,540 L860,540 C900,640 980,760 1120,900 Z" fill="#efdcb2"/>
      <path d="M760,540 L860,540" stroke="#e1c993" stroke-width="4"/>
      <g fill="#e1c993" opacity=".7"><ellipse cx="760" cy="700" rx="16" ry="5"/><ellipse cx="880" cy="780" rx="20" ry="6"/><ellipse cx="820" cy="620" rx="12" ry="4"/></g>
      <g transform="translate(1240 610)"><rect x="0" y="0" width="200" height="16" rx="6" fill="#c08d5b"/><rect x="0" y="-36" width="200" height="14" rx="6" fill="#c08d5b"/><rect x="14" y="10" width="12" height="44" rx="4" fill="#8a6440"/><rect x="174" y="10" width="12" height="44" rx="4" fill="#8a6440"/></g>
      <g transform="translate(240 600)"><rect x="-6" y="-200" width="12" height="220" rx="5" fill="#6d7a86"/><rect x="-26" y="-226" width="52" height="34" rx="10" fill="#fff5c8" stroke="#6d7a86" stroke-width="5"/></g>
      <g>${[60, 180, 1500, 1380, 980, 640].map((x, i) => `<g transform="translate(${x} ${820 - (i % 2) * 40})"><circle r="7" fill="${['#ffb3c1', '#fff', '#ffd75e'][i % 3]}"/><circle r="3" fill="#ffcc4d"/></g>`).join('')}</g>
      <g stroke="#d9b98c" stroke-width="10" stroke-linecap="round"><path d="M0,640 H420 M1180,640 H1600"/><path d="M40,610 V680 M140,610 V680 M240,610 V680 M340,610 V680 M1220,610 V680 M1320,610 V680 M1420,610 V680 M1520,610 V680"/></g>`,

    entry: `
      <rect width="1600" height="900" fill="url(#wall)"/>
      <rect x="0" y="0" width="1600" height="60" fill="#f2dfbd"/>
      <g transform="translate(980 140)"><rect x="-20" y="-20" width="320" height="560" rx="18" fill="#c08d5b"/><g class="scene-door">
        <rect width="280" height="540" rx="12" fill="#a36b3f"/>
        <rect x="30" y="30" width="220" height="210" rx="12" fill="#b77b4b"/><rect x="30" y="270" width="220" height="230" rx="12" fill="#b77b4b"/>
        <rect x="90" y="60" width="100" height="120" rx="50" fill="url(#sky)" stroke="#8f5c34" stroke-width="6"/>
        <circle cx="240" cy="290" r="14" fill="#f2c45c"/><rect x="232" y="286" width="30" height="8" rx="4" fill="#e0ad3c"/>
      </g></g>
      <g transform="translate(1330 380)"><g class="scene-bell"><rect width="70" height="110" rx="14" fill="#f7f7f7" stroke="#c9c2b6" stroke-width="4"/><rect x="12" y="14" width="46" height="36" rx="6" fill="#9fc9e5"/><circle cx="35" cy="80" r="12" fill="#f39a7b"/></g></g>
      <g transform="translate(140 160)">
        <rect width="300" height="14" rx="6" fill="#c08d5b"/>
        <g stroke="#8a6440" stroke-width="6" stroke-linecap="round"><path d="M50,14 v26 M150,14 v26 M250,14 v26"/></g>
        <path d="M150,40 C120,80 130,140 160,170" stroke="#4b8fdc" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="160" cy="174" r="10" fill="#2f6db8"/>
        <path d="M44,40 C20,70 30,150 60,170 L80,40 Z" fill="#f0b7a4"/>
        <path d="M250,40 L230,150 L280,150 Z" fill="#9fd0ee"/>
      </g>
      <g transform="translate(120 520)"><rect width="380" height="160" rx="16" fill="#d9b07c"/><rect x="18" y="20" width="344" height="16" rx="6" fill="#c0935c"/><rect x="18" y="82" width="344" height="16" rx="6" fill="#c0935c"/>
        <g><ellipse cx="80" cy="12" rx="40" ry="14" fill="#f39a7b"/><ellipse cx="170" cy="12" rx="40" ry="14" fill="#7fb7e0"/><ellipse cx="90" cy="74" rx="40" ry="14" fill="#f7f2e8"/><ellipse cx="260" cy="74" rx="36" ry="14" fill="#ffd25e"/></g></g>
      ${plant(700, 620, 1.1)}
      <rect x="0" y="680" width="1600" height="220" fill="#e8dccb"/>
      <g stroke="#d3c4ad" stroke-width="3"><path d="M0,740 H1600 M0,810 H1600 M200,680 v220 M500,680 v220 M800,680 v220 M1100,680 v220 M1400,680 v220"/></g>
      <rect x="0" y="672" width="1600" height="14" fill="#c9b08a"/>
      <g transform="translate(1000 700)"><rect width="260" height="70" rx="22" fill="#9fcde8"/><text x="130" y="46" text-anchor="middle" font-size="28" fill="#fff" font-family="Jua, 'Malgun Gothic', sans-serif">어서 와요</text></g>`,

    living: `
      <rect width="1600" height="900" fill="#fbf0e3"/>
      <rect x="0" y="560" width="1600" height="90" fill="#efd7b8"/>
      ${windowBox(560, 120, 480, 340)}
      <path d="M520,90 C540,240 540,400 500,500 L560,500 L560,100 Z" fill="#f7c9b8"/><path d="M1080,90 C1060,240 1060,400 1100,500 L1040,500 L1040,100 Z" fill="#f7c9b8"/>
      <rect x="500" y="84" width="600" height="14" rx="6" fill="#c08d5b"/>
      <g transform="translate(140 200)"><rect width="140" height="110" rx="10" fill="#fffaf0" stroke="#d2ac7a" stroke-width="7"/>${pawPath(70, 58, 1.4, '#e6a957', 0.8)}<rect x="170" y="20" width="100" height="80" rx="10" fill="#e8f4fb" stroke="#d2ac7a" stroke-width="7"/><circle cx="220" cy="60" r="20" fill="#ffd25e"/></g>
      <g transform="translate(1200 230)"><rect x="0" y="0" width="220" height="380" rx="16" fill="#e9c999"/><rect x="18" y="20" width="184" height="150" rx="10" fill="#f5dfbd"/><rect x="18" y="200" width="184" height="160" rx="10" fill="#f5dfbd"/><circle cx="110" cy="190" r="8" fill="#b9864f"/></g>
      ${floor(650)}
      <ellipse cx="800" cy="800" rx="560" ry="80" fill="#f7d6a6"/><ellipse cx="800" cy="800" rx="500" ry="62" fill="#fbe5c2"/>
      <g transform="translate(140 470)"><rect x="0" y="40" width="480" height="140" rx="50" fill="#8fbfe3"/><rect x="20" y="0" width="440" height="110" rx="44" fill="#a8d0ee"/><rect x="-14" y="60" width="70" height="130" rx="30" fill="#7fb3db"/><rect x="424" y="60" width="70" height="130" rx="30" fill="#7fb3db"/><rect x="60" y="30" width="110" height="80" rx="30" fill="#fff3d6"/><rect x="190" y="34" width="110" height="76" rx="30" fill="#ffd9cc"/></g>
      <g transform="translate(1320 690)"><path d="M-60,0 L-50,90 L50,90 L60,0 Z" fill="#e7b77c"/><circle cx="-20" cy="-4" r="18" fill="#ff8f6b"/><circle cx="20" cy="-8" r="16" fill="#7cc6f0"/><rect x="-60" y="-6" width="120" height="16" rx="8" fill="#d9a466"/></g>
      ${beams(0.2)}`,

    kitchen: `
      <rect width="1600" height="900" fill="#fdf6ea"/>
      <g fill="#e9f3f6" opacity=".9">${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 160}" y="380" width="150" height="170" rx="4"/>`).join('')}</g>
      ${windowBox(620, 110, 360, 230)}
      <g transform="translate(60 80)"><rect width="500" height="190" rx="16" fill="#f7e7cd"/><rect x="18" y="18" width="220" height="154" rx="10" fill="#fdf3e2"/><rect x="262" y="18" width="220" height="154" rx="10" fill="#fdf3e2"/><rect x="214" y="80" width="10" height="30" rx="4" fill="#c99d6c"/><rect x="276" y="80" width="10" height="30" rx="4" fill="#c99d6c"/></g>
      <g transform="translate(1040 80)"><rect width="500" height="190" rx="16" fill="#f7e7cd"/><rect x="18" y="18" width="220" height="154" rx="10" fill="#fdf3e2"/><rect x="262" y="18" width="220" height="154" rx="10" fill="#fdf3e2"/></g>
      <g transform="translate(0 540)"><rect width="1600" height="30" fill="#d9b07c"/><rect y="30" width="1600" height="140" fill="#f2deb9"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${30 + i * 200}" y="48" width="170" height="104" rx="10" fill="#f8ebd0"/><rect x="${100 + i * 200}" y="60" width="30" height="8" rx="4" fill="#c99d6c"/>`).join('')}</g>
      <g transform="translate(150 380)"><rect width="70" height="140" rx="10" fill="#9fd0ee"/><circle cx="35" cy="40" r="20" fill="#fff" opacity=".7"/></g>
      <g transform="translate(400 470)"><ellipse cx="0" cy="60" rx="50" ry="12" fill="#c99d6c"/><path d="M-40,60 C-40,0 40,0 40,60" fill="#f39a7b"/></g>
      <g transform="translate(1250 300)"><rect width="260" height="400" rx="40" fill="#bfe6dd"/><rect x="0" y="150" width="260" height="8" fill="#a5d6cb"/><rect x="220" y="60" width="12" height="60" rx="6" fill="#fff"/><rect x="220" y="190" width="12" height="80" rx="6" fill="#fff"/></g>
      <rect x="0" y="710" width="1600" height="190" fill="#f6ead6"/>
      <g fill="#ecdcc0">${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 100 + (i % 2) * 50}" y="${740 + (i % 3) * 50}" width="50" height="50"/>`).join('')}</g>
      <rect x="0" y="702" width="1600" height="12" fill="#d9b07c"/>
      <ellipse cx="800" cy="820" rx="300" ry="50" fill="#f7c9b8" opacity=".7"/>`,
  }

  // 관찰 카메라 모니터실 (특정 방송 세트를 본뜨지 않은 일반적인 관제실)
  SCENES.studio = `
    <defs><linearGradient id="stWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3d5c"/><stop offset="1" stop-color="#1e2b43"/></linearGradient>
    <radialGradient id="stGlow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#8fd0ff" stop-opacity=".35"/><stop offset="1" stop-color="#8fd0ff" stop-opacity="0"/></radialGradient></defs>
    <rect width="1600" height="900" fill="url(#stWall)"/>
    <g stroke="#3a4f73" stroke-width="3" opacity=".6"><path d="M0,120 H1600 M0,260 H1600"/></g>
    <ellipse cx="560" cy="380" rx="620" ry="340" fill="url(#stGlow)"/>
    ${[0, 1, 2].map((i) => `<g transform="translate(${1120 + i * 150} ${70 + (i % 2) * 20})"><rect width="130" height="84" rx="8" fill="#0f1726" stroke="#4b6290" stroke-width="5"/><rect x="8" y="8" width="114" height="68" rx="4" fill="${['#6f9fc8', '#8bb88a', '#c9a77a'][i]}" opacity=".55"/><circle cx="114" cy="16" r="4" fill="#ff5a5a"/></g>`).join('')}
    <g transform="translate(1180 230)"><rect width="300" height="54" rx="27" fill="#141d2e" stroke="#ff6b6b" stroke-width="4"/><circle cx="40" cy="27" r="11" fill="#ff5a5a"/><text x="168" y="37" text-anchor="middle" font-size="28" fill="#ffd6d6" font-family="Jua, 'Malgun Gothic', sans-serif">관찰 중</text></g>
    <rect x="0" y="700" width="1600" height="200" fill="#3d2f24"/>
    <rect x="0" y="690" width="1600" height="22" rx="6" fill="#6b5238"/>
    <g fill="#24324c"><rect x="120" y="640" width="180" height="56" rx="10"/><rect x="1240" y="630" width="220" height="66" rx="10"/></g>
    <g fill="#8fd0ff" opacity=".7"><circle cx="160" cy="668" r="5"/><circle cx="184" cy="668" r="5"/><circle cx="1290" cy="662" r="6"/></g>
    <g transform="translate(1530 690)"><path d="M-36,0 L-28,-70 L28,-70 L36,0 Z" fill="#a46e47"/><g fill="#5fae58"><ellipse cx="-20" cy="-120" rx="16" ry="44" transform="rotate(-24 -20 -120)"/><ellipse cx="20" cy="-124" rx="16" ry="44" transform="rotate(24 20 -124)"/><ellipse cx="0" cy="-140" rx="16" ry="50"/></g></g>`

  function sceneSVG(kind) {
    return `<svg class="scene-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>${commonDefs}</defs>${SCENES[kind] || SCENES.center}</svg>`
  }

  /* ---------- 아이콘 ---------- */
  const ICONS = {
    paw: `<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="currentColor"><ellipse cx="16" cy="20" rx="7.5" ry="6.5"/><circle cx="7.5" cy="12" r="3.2"/><circle cx="13" cy="7.5" r="3.2"/><circle cx="19" cy="7.5" r="3.2"/><circle cx="24.5" cy="12" r="3.2"/></g></svg>`,
    A: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#d9eefb"/><path d="M10,24 H38 M10,24 l6,-6 M10,24 l6,6 M38,24 l-6,-6 M38,24 l-6,6" stroke="#3b7fc4" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="34" r="3" fill="#f2a65a"/><circle cx="38" cy="34" r="3" fill="#8d929c"/></svg>`,
    B: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#fff0cc"/><g transform="rotate(-20 24 24)"><rect x="12" y="20" width="24" height="9" rx="4.5" fill="#d79a4f"/><circle cx="12" cy="20" r="5" fill="#d79a4f"/><circle cx="12" cy="29" r="5" fill="#d79a4f"/><circle cx="36" cy="20" r="5" fill="#d79a4f"/><circle cx="36" cy="29" r="5" fill="#d79a4f"/></g><path d="M34,10 l2,4 4,1 -3,3 1,4 -4,-2 -4,2 1,-4 -3,-3 4,-1 Z" fill="#f6c343"/></svg>`,
    C: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#e6f5df"/><path d="M10,24 L24,12 L38,24 V36 H10 Z" fill="#7cc46b"/><rect x="19" y="26" width="10" height="10" rx="3" fill="#fff"/><path d="M8,25 L24,10 L40,25" stroke="#4e9a43" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    D: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#fde3dc"/><path d="M14,36 C18,28 22,30 24,22 C26,14 32,12 34,12" stroke="#e7765b" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-dasharray="1 6"/><circle cx="14" cy="36" r="4" fill="#e7765b"/><path d="M30,8 l6,4 -6,4" fill="#e7765b"/>${'' /* 산책길 */}</svg>`,
  }

  HG.art = { BREEDS, LOOKS, dogSVG, trainerSVG, guardianSVG, sceneSVG, PROPS, ICONS }
})()
