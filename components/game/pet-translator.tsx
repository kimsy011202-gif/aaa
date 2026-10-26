'use client'

import { useEffect, useRef } from 'react'
import { createGame } from '@/lib/game/engine'
import { Trainer } from './trainer'

export function PetTranslator() {
  const gameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!gameRef.current) return
    return createGame(gameRef.current)
  }, [])

  return (
    <div id="game" ref={gameRef}>
      <div className="wall" />
      <div className="floor" />
      <div className="rug" />
      <div className="window" />
      <div className="frame">🐾</div>
      <div className="plant">🪴</div>

      <div className="door" id="door">
        <div className="door-outside" />
        <div className="door-panel">
          <div className="p p1" /><div className="p p2" /><div className="knob" />
        </div>
        <div className="door-hint">👆 눌러서 문 열기</div>
      </div>

      <Trainer />

      <div className="pet" id="pet" hidden>
        <div className="shadow" />
        <span className="pet-body" id="petFace">🐶</span>
        <span className="emote" id="petEmote" />
        <span className="prop" id="petProp" />
      </div>

      <div className="device" id="device">
        <div className="antenna" />
        <div className="dev-top"><span>🐾 PET TRANSLATOR</span><span>v1.0</span></div>
        <div className="screen">
          <div className="status" id="devStatus">대기 중…</div>
          <div className="dtext" id="devText" />
          <div className="wave">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
        </div>
      </div>

      <div className="hud" id="hud" hidden>
        <div className="bond"><span className="heart" id="heart">❤</span>유대감<div className="bar"><i id="bondFill" /></div><b id="bondNum">0</b></div>
        <div className="stage-label" id="stageLabel" />
      </div>
      <button className="mute" id="mute" title="소리 켜기/끄기">🔊</button>

      <div className="dialog" id="dialog" hidden>
        <div className="speaker" id="speaker" />
        <div className="text" id="text" />
        <div className="next" id="next">▼</div>
      </div>
      <div className="choices" id="choices" hidden />
      <div className="toast" id="toast" />

      <div className="overlay" id="title">
        <div>
          <div className="logo-paws">🐶 🐾 🐱</div>
          <h1 className="logo">우리 집<br />반려동물 통역기</h1>
          <p className="sub">초보 보호자 방문 교육 편</p>
          <button className="big-btn" id="startBtn">▶ 시작하기</button>
        </div>
        <p className="disclaimer">강형욱 훈련사 컨셉의 팬메이드 교육용 게임이에요. 대사는 실제 인물의 발언이 아니에요. · 클릭 또는 Space로 대화 진행</p>
      </div>

      <div className="overlay" id="endScreen" hidden>
        <div className="cert">
          <div className="cert-title">방문 교육 수료증</div>
          <div className="cert-grade" id="grade" />
          <div className="cert-sub" id="certSub" />
          <div className="cert-bond">❤ 유대감 <b id="finalBond" /> / 100</div>
          <h4>📒 오늘의 훈련 노트</h4>
          <ol id="notesList" />
          <button className="big-btn" id="againBtn">다시 하기</button>
        </div>
      </div>
    </div>
  )
}
