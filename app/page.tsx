'use client'

import { useState } from 'react'
import { ArrowLeft, Bell, DoorClosed, DoorOpen, Heart, PawPrint, Share2, Volume2 } from 'lucide-react'

type Stage = 'knock' | 'arrival' | 'solution'
type Problem = {
  id: string
  label: string
  icon: string
  cause: string
  steps: string[]
}

const problems: Problem[] = [
  { id: 'bell', label: '초인종만 울리면 미친 듯이 짖어요', icon: '벨', cause: '초인종 소리가 낯선 손님의 신호라서 먼저 경계하고 있는 겁니다. 짖는다고 혼내면 불안만 더 커집니다.', steps: ['초인종 소리와 보호자님의 움직임을 따로 연습하셔야 합니다.', '짖기 전에 매트로 안내하고, 조용해진 순간 바로 보상하세요.', '손님이 들어올 때는 충분한 거리를 주고 절대 억지로 인사시키지 마세요.'] },
  { id: 'bite', label: '가족들 손과 발을 장난감처럼 깨물어요', icon: '손', cause: '놀고 싶은 마음을 사람의 손발로 표현하는 겁니다. 서열 문제가 아니라, 무엇을 물어야 하는지 아직 배우지 못한 상태입니다.', steps: ['손을 확 빼거나 소리 지르지 말고 움직임을 멈춰주세요.', '물어도 되는 장난감을 조용히 내밀어 바꿔주셔야 합니다.', '장난감을 물면 즉시 칭찬하고 짧게 놀아주세요.'] },
  { id: 'walk', label: '산책할 때 다른 강아지만 보면 달려들어요', icon: '산책', cause: '반가움과 긴장이 한꺼번에 올라와 거리를 조절하지 못하는 겁니다. 가까이 붙여서 익숙하게 만들면 안 됩니다.', steps: ['다른 강아지가 보이면 먼저 충분한 거리를 확보하세요.', '보호자님을 바라보는 순간 조용히 보상해 주세요.', '줄을 팽팽하게 당기지 말고, 차분해질 때까지 기다려주세요.'] },
]

export default function Page() {
  const [stage, setStage] = useState<Stage>('knock')
  const [problem, setProblem] = useState<Problem | null>(null)
  const [shared, setShared] = useState(false)

  const chooseProblem = (item: Problem) => { setProblem(item); setStage('solution') }
  const share = async () => {
    if (navigator.share) await navigator.share({ title: '멍냥 마음 통역소', text: '강형욱 훈련사와 함께하는 보호자 미션' })
    else { await navigator.clipboard?.writeText(window.location.href); setShared(true); setTimeout(() => setShared(false), 2200) }
  }

  return (
    <main className="game-shell">
      <div className="game-noise" aria-hidden="true" />
      <header className="game-header">
        <a className="game-brand" href="#game"><span className="brand-paw"><PawPrint size={17} /></span><span>멍냥 마음 통역소</span></a>
        <div className="mission-status"><span className="status-light" /> 보호자 방문 기록 <span className="status-step">{stage === 'knock' ? '01' : stage === 'arrival' ? '02' : '03'} / 03</span></div>
      </header>

      <section className={`game-screen stage-${stage}`} id="game">
        <div className="scene-label"><span>오늘의 미션</span><strong>우리 집에 도착한 훈련사</strong></div>
        {stage === 'knock' && <KnockScene onOpen={() => setStage('arrival')} />}
        {stage === 'arrival' && <ArrivalScene onChoose={chooseProblem} />}
        {stage === 'solution' && problem && <SolutionScene problem={problem} onBack={() => { setProblem(null); setStage('arrival') }} />}
      </section>

      <footer className="game-footer"><span>보호자님, 서두르지 않아도 괜찮습니다.</span><button onClick={share}><Share2 size={14} /> {shared ? '링크가 복사됐어요' : '친구에게 공유'}</button></footer>
    </main>
  )
}

function KnockScene({ onOpen }: { onOpen: () => void }) {
  return <div className="scene-content knock-scene"><div className="room-art"><div className="door-frame"><DoorClosed className="door-icon" size={178} strokeWidth={1.2} /><span className="door-number">101</span></div><div className="plant plant-left" /><div className="plant plant-right" /><div className="rug" /></div><div className="dialogue knock-dialogue"><p className="speaker"><Volume2 size={16} /> 밖에서 들려오는 목소리</p><h1>똑똑똑!</h1><p className="quote">“보호자님, 강형욱입니다.<br />계십니까?”</p><div className="sound-wave" aria-hidden="true"><i /><i /><i /><i /><i /></div><button className="primary-action" onClick={onOpen}><DoorOpen size={21} /> 문 열어드리기 <span>→</span></button></div></div>
}

function ArrivalScene({ onChoose }: { onChoose: (problem: Problem) => void }) {
  return <div className="scene-content arrival-scene"><div className="arrival-art"><div className="open-door"><DoorOpen size={155} strokeWidth={1.1} /></div><div className="trainer"><div className="trainer-head">강</div><div className="trainer-body"><Heart size={24} fill="currentColor" /></div></div><div className="dog-silhouette"><PawPrint size={56} /></div></div><div className="dialogue"><p className="speaker"><span className="speaker-dot" /> 강형욱 훈련사</p><h1>보호자님, 반갑습니다!</h1><p className="quote">“오늘 어떤 친구 때문에<br />저를 부르셨나요?”</p><p className="choice-label">해결하고 싶은 문제를 골라주세요</p><div className="choice-list">{problems.map((item, index) => <button className="choice-button" key={item.id} onClick={() => onChoose(item)}><span className="choice-index">0{index + 1}</span><span className="choice-icon">{item.icon}</span><span>{item.label}</span><span className="choice-arrow">→</span></button>)}</div></div></div>
}

function SolutionScene({ problem, onBack }: { problem: Problem; onBack: () => void }) {
  return <div className="scene-content solution-scene"><div className="solution-art"><div className="trainer large"><div className="trainer-head">강</div><div className="trainer-body"><Heart size={25} fill="currentColor" /></div></div><div className="speech-bubble">절대 서열 문제가<br />아닙니다.</div><div className="solution-paw"><PawPrint size={68} /></div></div><div className="dialogue solution-dialogue"><button className="back-link" onClick={onBack}><ArrowLeft size={16} /> 다른 문제 선택하기</button><p className="speaker"><span className="speaker-dot" /> 강형욱 훈련사의 처방전</p><h1>보호자님, 이건<br /><em>절대 서열 문제가 아닙니다.</em></h1><p className="solution-lead">이렇게 대처하셔야 합니다!</p><div className="solution-card"><div className="solution-card-title"><span>{problem.icon}</span><strong>{problem.label}</strong></div><p>{problem.cause}</p><div className="step-list">{problem.steps.map((step, index) => <div className="solution-step" key={step}><b>{index + 1}</b><span>{step}</span></div>)}</div></div><button className="reset-action" onClick={onBack}>다른 문제 해결하기 <span>↗</span></button></div></div>
}
