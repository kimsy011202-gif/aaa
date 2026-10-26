export function Trainer() {
  return (
    <div className="trainer" id="trainer" data-mood="normal">
      <svg viewBox="0 0 200 380" aria-label="훈련사">
        {/* 다리 */}
        <rect x="70" y="255" width="27" height="105" rx="10" fill="#3b3f4a" />
        <rect x="103" y="255" width="27" height="105" rx="10" fill="#3b3f4a" />
        <ellipse cx="82" cy="362" rx="22" ry="10" fill="#222" />
        <ellipse cx="118" cy="362" rx="22" ry="10" fill="#222" />
        {/* 팔 */}
        <rect x="34" y="148" width="26" height="102" rx="13" fill="#2f7d57" transform="rotate(10 47 150)" />
        <rect x="140" y="148" width="26" height="102" rx="13" fill="#2f7d57" transform="rotate(-10 153 150)" />
        <circle cx="31" cy="250" r="13" fill="#f1c7a0" />
        <circle cx="169" cy="250" r="13" fill="#f1c7a0" />
        {/* 몸통 */}
        <path d="M52 160 Q52 140 76 136 L124 136 Q148 140 148 160 L145 268 L55 268 Z" fill="#3a9a6a" />
        <path d="M82 136 L100 162 L118 136 Z" fill="#fff" />
        <path d="M90 140 L100 205 L110 140" fill="none" stroke="#ff8a3d" strokeWidth="3" />
        <rect x="92" y="203" width="16" height="9" rx="3" fill="#c9cfd8" stroke="#8a919c" />
        <rect x="60" y="176" width="34" height="15" rx="3" fill="#fff" />
        <text x="77" y="187" fontSize="7.5" textAnchor="middle" fontFamily="sans-serif" fontWeight="700" fill="#2f7d57">TRAINER</text>
        <rect x="114" y="236" width="30" height="24" rx="6" fill="#c98a3e" />
        <text x="129" y="253" fontSize="13" textAnchor="middle">🐾</text>
        {/* 목, 머리 */}
        <rect x="88" y="116" width="24" height="24" fill="#e8b98f" />
        <circle cx="55" cy="84" r="10" fill="#e8b98f" />
        <circle cx="145" cy="84" r="10" fill="#e8b98f" />
        <ellipse cx="100" cy="80" rx="46" ry="50" fill="#f1c7a0" />
        <path d="M56 72 Q56 30 100 28 Q144 30 144 72 Q134 50 100 48 Q66 50 56 72 Z" fill="#2b2420" />
        <path d="M64 104 Q100 140 136 104 Q130 128 100 131 Q70 128 64 104 Z" fill="#2b2420" opacity=".18" />
        {/* 눈썹 */}
        <g className="b b-normal" stroke="#2b2420" strokeWidth="4" strokeLinecap="round">
          <line x1="74" y1="70" x2="90" y2="68" /><line x1="110" y1="68" x2="126" y2="70" />
        </g>
        <g className="b b-concern" stroke="#2b2420" strokeWidth="4" strokeLinecap="round">
          <line x1="74" y1="66" x2="90" y2="71" /><line x1="110" y1="71" x2="126" y2="66" />
        </g>
        <g className="eyes" fill="#2b2420"><circle cx="82" cy="84" r="4.5" /><circle cx="118" cy="84" r="4.5" /></g>
        <ellipse cx="70" cy="98" rx="7" ry="4" fill="#ff9c8a" opacity=".5" />
        <ellipse cx="130" cy="98" rx="7" ry="4" fill="#ff9c8a" opacity=".5" />
        {/* 입 */}
        <path className="m m-normal" d="M87 107 Q100 117 113 107" fill="none" stroke="#7a2e2e" strokeWidth="3.5" strokeLinecap="round" />
        <path className="m m-happy" d="M84 104 Q100 126 116 104 Z" fill="#7a2e2e" />
        <path className="m m-concern" d="M88 112 Q100 105 112 112" fill="none" stroke="#7a2e2e" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    </div>
  )
}
