/* 관찰 카메라 모드: 사연 신청서 값으로 "촬영 영상"(장면 목록)을 만든다.
   같은 신청 내용이면 항상 같은 장면이 나온다. DOM에 접근하지 않는다.
   장면 = { t 시각, cam 카메라 이름, scene 배경, dog {mood, x}, guardian {x, mood}|null, other 'far'|'near'|null,
            cap 자막, say 훈련사 해설, tone good|ok|warn|bad, signal 포착할 신호|null, pop 효과 글자, sound 효과음 } */
(function () {
  const HG = (window.HG = window.HG || {})
  const R = HG.rules

  const CAM = {
    living: 'CAM 1 · 거실',
    entry: 'CAM 2 · 현관',
    kitchen: 'CAM 3 · 부엌',
    park: 'CAM 4 · 산책 동행',
  }
  const TONE_MOOD = { good: 'warm', ok: 'normal', warn: 'concern', bad: 'serious' }

  function beat(scene, t, o) {
    return { t, scene, cam: CAM[scene], dog: { mood: 'happy', x: 50 }, guardian: null, other: null, signal: null, pop: null, sound: null, tone: 'ok', ...o }
  }

  // 보호자 대처(response) 장면은 문제마다 자막만 다르고 해설 논리는 같다
  function responseBeat(S, scene, t, caps, gx = 72) {
    const r = S.answers.response
    const common = {
      scold: { tone: 'bad', g: 'flustered', dog: 'anxious', say: '지금 혼나는 이유를 {name:은/는} 정확히 몰라요. 그 상황이 더 무서운 일로 기억될 뿐이에요. 좋지 않아요.' },
      yank: { tone: 'bad', g: 'flustered', dog: 'anxious', say: '급한 마음은 알아요. 그런데 몸을 확 당기거나 들어 올리면 불쾌한 경험만 하나 더 쌓여요.' },
      soothe: { tone: 'warn', g: 'worried', dog: 'excited', say: '달래 주는 마음은 좋아요. 다만 흥분한 순간의 쓰다듬기는 "지금 그대로 해도 돼"로 들릴 수 있어요.' },
      away: { tone: 'good', g: 'relieved', dog: 'calm', say: '좋아요! 이 대처가 정답에 가까워요. 혼내지 않고 상황부터 낮췄어요.' },
      mixed: { tone: 'warn', g: 'flustered', dog: 'alert', say: '보호자님도 당황하셨죠. 대응이 매번 달라지면 {name:은/는} 무엇을 기대해야 할지 몰라요.' },
      take: { tone: 'bad', g: 'flustered', dog: 'guard', say: '빼앗기는 경험이 쌓일수록 지키려는 마음은 더 커져요. 가장 위험한 대처예요.' },
    }[r] || { tone: 'ok', g: 'neutral', dog: 'alert', say: '보호자님의 대처를 함께 보고 있어요.' }
    return beat(scene, t, { cap: caps[r] || caps.mixed, say: common.say, tone: common.tone, dog: { mood: common.dog, x: 46 }, guardian: { x: gx, mood: common.g } })
  }

  const BEFORE = {
    alone(S, sev) {
      const a = S.answers
      const out = [
        beat('living', '08:20', { cap: '출근 준비를 시작하자 {name:이/가} 보호자를 졸졸 따라다녀요.', say: '벌써 시작됐어요. 보호자 동선을 계속 눈으로 쫓고 있죠? 외출 준비 소리만으로 긴장이 올라가는 거예요.', tone: 'warn', dog: { mood: 'alert', x: 36 }, guardian: { x: 70, mood: 'neutral' }, signal: '보호자를 졸졸 따라다님' }),
        a.a_goodbye === 'big'
          ? beat('entry', '08:29', { cap: '보호자가 "미안해, 금방 올게~" 하며 한참 안아 주고 나가요.', say: '저 인사가 문제예요. 보호자님에겐 사랑이지만, {name}에게는 "이제 큰일이 생긴다"는 예고예요.', tone: 'bad', dog: { mood: 'anxious', x: 40 }, guardian: { x: 66, mood: 'worried' } })
          : a.a_goodbye === 'sneak'
            ? beat('entry', '08:29', { cap: '{name:이/가} 다른 곳을 보는 사이, 보호자가 몰래 나가요.', say: '몰래 나가면 보호자가 언제 사라질지 몰라서 더 감시하게 돼요.', tone: 'warn', dog: { mood: 'curious', x: 30 }, guardian: { x: 74, mood: 'thinking' } })
            : beat('entry', '08:29', { cap: '보호자가 조용히 신발을 신고 나가요.', say: '인사가 담담한 건 아주 좋아요. 그런데도 반응이 나온다면 다른 원인도 함께 봐야 해요.', tone: 'ok', dog: { mood: 'alert', x: 40 }, guardian: { x: 70, mood: 'neutral' } }),
        beat('entry', '08:31', { cap: '문이 닫히자 {name:이/가} 현관 앞에서 꼼짝하지 않아요.', say: '입술 핥는 거 보이세요? 불안할 때 나오는 신호예요. 지금 {name}의 머릿속은 "언제 와?"로 가득해요.', tone: 'warn', dog: { mood: 'anxious', x: 58 }, signal: '입술 핥기' }),
        sev >= 55
          ? beat('entry', '08:40', { cap: '{name:이/가} 고개를 들고 길게 울기 시작해요.', say: '분리불안 증세를 보이고 있어요. 좋지 않아요. 이 울음은 떼쓰는 게 아니라 패닉에 가까워요.', tone: 'bad', dog: { mood: 'howl', x: 58 }, signal: '하울링', pop: '아우우~', sound: 'whine' })
          : beat('entry', '08:40', { cap: '{name:이/가} 현관 앞을 왔다 갔다 서성여요.', say: '서성이기는 불안을 몸으로 풀어 보려는 행동이에요. 아직 가볍지만 이 단계에서 잡아야 해요.', tone: 'warn', dog: { mood: 'pace', x: 55 }, signal: '문 앞 서성이기' }),
      ]
      if (sev >= 58 || ['wfew', 'w0'].includes(a.walk))
        out.push(beat('living', '09:15', { cap: '{name:이/가} 방석 귀퉁이를 물어뜯고 있어요.', say: ['wfew', 'w0'].includes(a.walk) ? '에너지는 넘치는데 풀 곳이 없고, 불안까지 겹쳤어요. 물어뜯기로 스스로를 달래는 거예요.' : '물어뜯기는 불안을 달래려는 행동이에요. 버릇이 나빠서가 아니에요.', tone: 'bad', dog: { mood: 'chew', x: 42 }, signal: '물건 물어뜯기', pop: '북북' }))
      else out.push(beat('living', '09:15', { cap: '{name:이/가} 문 쪽을 향해 엎드려 귀만 쫑긋거려요.', say: '조용해 보여도 쉬는 게 아니에요. 계속 문소리를 기다리고 있어요.', tone: 'warn', dog: { mood: 'lie', x: 60 }, signal: '문을 향해 엎드려 대기' }))
      out.push(beat('living', '12:30', { cap: '{name:이/가} 숨을 헐떡이며 바닥에 침을 흘려요.', say: a.a_time === 'long' ? '아직 반나절도 안 지났어요. 8시간 넘게 이런 상태라면 {name}에게 너무 긴 하루예요.' : '헐떡임과 침 흘림은 스트레스가 높다는 몸의 신호예요.', tone: sev >= 55 ? 'bad' : 'warn', dog: { mood: 'anxious', x: 50 }, signal: '헐떡임·침 흘림' }))
      out.push(responseBeat(S, 'entry', '18:40', {
        scold: '귀가한 보호자가 어질러진 집을 보고 큰 소리로 혼내요.',
        yank: '보호자가 매달리는 {name:을/를} 번쩍 들어 켄넬에 넣어요.',
        soothe: '보호자가 "많이 무서웠지~" 하며 한참 안아 줘요.',
        away: '보호자가 차분히 들어와 {name:이/가} 진정한 뒤에 인사해요.',
        mixed: '보호자가 반가웠다가, 어질러진 걸 보고 혼냈다가 해요.',
      }))
      return out
    },

    reactive(S, sev) {
      const a = S.answers
      const lowWalk = ['wfew', 'w0'].includes(a.walk)
      const body = {
        fear: { cap: '{name:이/가} 몸을 낮추고 꼬리를 내린 채 짖어요.', say: '무서우니까 먼저 짖어서 쫓아내려는 거예요. 공격성이 아니라 두려움이에요. 좋지 않아요.', signal: '꼬리를 내림', mood: 'bark' },
        approach: { cap: '{name:이/가} 앞발을 들며 줄을 끌고 달려들어요.', say: '반가움이 넘쳐서 조절이 안 되는 상태예요. 상대 개에겐 위협으로 보일 수 있어요.', signal: '앞으로 쏠린 자세', mood: 'excited' },
        distance: { cap: '5m 안으로 들어오자 {name:이/가} 갑자기 짖기 시작해요.', say: '딱 이 거리예요. {name:이/가} 버틸 수 있는 선을 넘은 거예요.', signal: '갑자기 굳는 몸', mood: 'bark' },
      }[a.r_body] || { cap: '{name:이/가} 짖으며 줄을 당겨요.', say: '반응이 순식간이죠. 그래서 직전 신호를 보는 게 중요해요.', signal: '한 곳을 뚫어지게 응시', mood: 'bark' }
      return [
        beat('park', '07:30', { cap: '산책 출발. 처음엔 냄새도 맡고 기분이 좋아 보여요.', say: lowWalk ? '산책이 오랜만이라 몹시 들떠 있어요. 줄이 계속 팽팽하네요.' : '출발은 좋아요. 이 편안한 표정을 기억해 두세요.', tone: lowWalk ? 'warn' : 'ok', dog: { mood: lowWalk ? 'excited' : 'sniff', x: 44 }, guardian: { x: 20, mood: 'neutral' } }),
        beat('park', '07:36', { cap: '30m 앞에 다른 강아지가 나타났어요.', say: '보세요. 몸이 굳고 시선이 한 곳에 고정됐어요. 이미 반응이 시작된 거예요.', tone: 'warn', dog: { mood: 'alert', x: 44 }, guardian: { x: 20, mood: 'neutral' }, other: 'far', signal: '한 곳을 뚫어지게 응시' }),
        beat('park', '07:37', { cap: body.cap, say: body.say, tone: 'bad', dog: { mood: body.mood, x: 46 }, guardian: { x: 20, mood: 'flustered' }, other: 'near', signal: a.r_body === 'unsure' ? null : body.signal, pop: '멍멍멍!', sound: 'bark' }),
        responseBeat(S, 'park', '07:37', {
          scold: '보호자가 "안 돼!" 하고 크게 소리쳐요.',
          yank: '보호자가 줄을 확 잡아채요.',
          soothe: '보호자가 "괜찮아 괜찮아" 하며 쓰다듬어요.',
          away: '보호자가 바로 방향을 돌려 거리를 벌려요.',
          mixed: '보호자가 당황해서 줄을 당겼다 풀었다 해요.',
        }, 20),
        beat('park', '07:40', { cap: '상대 개가 지나간 뒤에도 {name:이/가} 한참 숨을 헐떡여요.', say: a.r_history === 'attacked' ? '예전에 공격받은 기억 때문인지 회복이 오래 걸려요. 그만큼 무서웠다는 뜻이에요.' : '자극이 사라져도 바로 진정이 안 돼요. 그만큼 스트레스가 컸다는 뜻이에요.', tone: sev >= 60 ? 'bad' : 'warn', dog: { mood: 'anxious', x: 46 }, guardian: { x: 20, mood: 'worried' }, signal: '헐떡임' }),
      ]
    },

    doorbell(S, sev) {
      const a = S.answers
      const react = {
        greet: { say: '반가워서 달려 나가는 흥분형 반응이에요. 짖음 자체보다 흥분이 문제예요.', signal: '현관으로 돌진' },
        fear: { say: '짖으면서도 몸은 뒤로 빠져 있죠? 무서워서 짖는 거예요. 좋지 않아요.', signal: '몸이 뒤로 빠짐' },
        follow: { say: '경계 스위치가 쉽게 꺼지지 않는 타입이에요.', signal: '계속되는 경계 짖음' },
      }[a.d_react] || { say: '소리 하나에 순식간에 반응하죠.', signal: null }
      return [
        beat('living', '14:00', { cap: '조용한 오후. {name:이/가} 거실에서 쉬고 있어요.', say: a.rest === 'follow' ? '쉬는 것 같지만 귀가 계속 현관을 향해 있어요. 깊이 못 쉬는 거예요.' : '평소엔 이렇게 차분한 아이예요. 기억해 두세요.', tone: a.rest === 'follow' ? 'warn' : 'ok', dog: { mood: a.rest === 'follow' ? 'alert' : 'lie', x: 40 }, signal: a.rest === 'follow' ? '귀를 현관 쪽으로 세움' : null }),
        beat('entry', '14:12', { cap: '"딩동!" 택배 초인종이 울려요.', say: react.say, tone: 'bad', dog: { mood: a.d_react === 'fear' ? 'anxious' : 'bark', x: 52 }, signal: react.signal, pop: '딩동!', sound: 'bell' }),
        beat('entry', '14:13', { cap: '택배 기사가 떠난 뒤에도 1분 넘게 짖어요.', say: a.d_freq === 'often' ? '이게 하루에 몇 번씩 반복되면 {name:은/는} 하루 종일 경비 근무 중인 셈이에요.' : '진정까지 시간이 오래 걸리는 게 문제예요.', tone: 'bad', dog: { mood: 'bark', x: 58 }, signal: '현관 앞 서성이기', pop: '멍멍멍!', sound: 'bark' }),
        responseBeat(S, 'entry', '14:14', {
          scold: '보호자가 "조용히!" 하고 크게 외쳐요.',
          yank: '보호자가 짖는 {name:을/를} 번쩍 안아 올려요.',
          soothe: '보호자가 "괜찮아, 아무도 없어~" 하며 쓰다듬어요.',
          away: '보호자가 {name:을/를} 불러 현관에서 먼 방으로 데려가요.',
          mixed: '보호자가 달랬다가, 혼냈다가 해요.',
        }),
        beat('living', '14:20', { cap: '이제 복도 발소리에도 귀를 세우고 낮게 웅얼거려요.', say: '한 번 경계가 켜지면 한동안 예민해져요. 자극 민감도가 올라간 상태예요.', tone: 'warn', dog: { mood: 'alert', x: 50 }, signal: '작은 소리에도 귀 쫑긋' }),
      ]
    },

    jumping(S, sev) {
      const a = S.answers
      const lowWalk = ['wfew', 'w0'].includes(a.walk)
      return [
        beat('entry', '18:30', { cap: '퇴근 시간. {name:이/가} 현관 앞에서 기다려요.', say: lowWalk ? '하루 종일 에너지를 못 썼어요. 이미 터지기 직전이에요.' : '기다리는 건 자연스러워요. 문제는 문이 열린 다음이에요.', tone: lowWalk ? 'warn' : 'ok', dog: { mood: 'curious', x: 50 } }),
        beat('entry', '18:42', { cap: '문이 열리자마자 {name:이/가} 앞발을 들고 뛰어올라요.', say: '흥분이 완전히 넘쳤어요. 이 상태에선 어떤 말도 안 들려요. 좋지 않아요.', tone: 'bad', dog: { mood: 'excited', x: 58 }, guardian: { x: 74, mood: 'flustered' }, signal: '헐떡임이 빨라짐', pop: '깡총!' }),
        beat('entry', '18:42', {
          cap: { accept: '보호자가 "아이고 반가워~" 하며 안아 줘요.', push: '보호자가 무릎으로 밀어내며 "안 돼!" 해요.' }[a.j_people] || '가족마다 반응이 달라요. 누구는 안아 주고, 누구는 밀어내요.',
          say: { accept: '그 순간 {name:은/는} "뛰어오르면 안아 준다"를 또 배웠어요.', push: '밀어내는 손길도 {name}에게는 몸 놀이처럼 느껴질 수 있어요.' }[a.j_people] || '규칙이 사람마다 다르면 {name:은/는} 헷갈려서 일단 더 세게 해 봐요.',
          tone: a.j_people === 'mixed' ? 'warn' : 'bad', dog: { mood: 'excited', x: 58 }, guardian: { x: 72, mood: a.j_people === 'accept' ? 'happy' : 'flustered' },
        }),
        beat('living', '18:50', { cap: '{name:이/가} 쿠션을 물고 거실을 뛰어다녀요.', say: a.j_when === 'play' ? '놀이로 흥분이 오르면 멈추는 브레이크가 없어요.' : '흥분이 쉽게 안 가라앉아요.', tone: 'warn', dog: { mood: 'excited', x: 30 }, signal: '물건 물고 흔들기' }),
        beat('living', '19:12', { cap: '30분이 지나서야 겨우 엎드려요.', say: S.dog.age === 'puppy' ? '아직 어려서 스스로 진정하는 힘이 자라는 중이에요. 이 시간을 줄이는 게 목표예요.' : '진정까지 30분. 이 시간을 줄이는 게 우리 목표예요.', tone: sev >= 60 ? 'warn' : 'ok', dog: { mood: 'lie', x: 46 } }),
      ]
    },

    resource(S, sev) {
      const a = S.answers
      const sig = {
        stiff: { cap: '가족이 옆을 지나가자 {name}의 몸이 굳어요.', say: '이 굳음이 첫 번째 경고예요. 여기서 멈춰 주면 더 갈 일이 없어요.', signal: '몸이 굳음', tone: 'warn', pop: null, sound: null },
        growl: { cap: '가족이 다가가자 {name:이/가} 낮게 으르렁거려요.', say: '"더 오지 마"라는 경고예요. 경고를 해 주는 건 오히려 고마운 일이에요. 혼내면 안 돼요.', signal: '흰자가 보이는 곁눈질', tone: 'bad', pop: '으르릉…', sound: 'growl' },
        bite: { cap: '손이 가까워지자 {name:이/가} 순간적으로 입질을 해요.', say: '위험해요. 오늘부터 먹을 땐 아무도 다가가지 않아야 해요. 전문가 대면 평가도 꼭 받아 보세요.', signal: '흰자가 보이는 곁눈질', tone: 'bad', pop: '왕!', sound: 'bark' },
      }[a.g_signal] || { cap: '가족이 다가가자 {name:이/가} 멈칫해요.', say: '작은 변화도 놓치면 안 돼요.', signal: '몸이 굳음', tone: 'warn' }
      return [
        beat('kitchen', '12:00', { cap: '보호자가 {obj:을/를} 내려놓아요.', say: '먹을 때가 제일 행복한 시간이죠. 여기까진 좋아요.', tone: 'ok', dog: { mood: 'happy', x: 48 } }),
        beat('kitchen', '12:02', { cap: '{name:이/가} 고개를 숙이고 빠르게 먹기 시작해요.', say: '먹는 속도가 갑자기 빨라졌죠? 뺏길까 봐 서두르는 거예요.', tone: 'warn', dog: { mood: 'chew', x: 48 }, signal: '먹는 속도가 빨라짐' }),
        beat('kitchen', '12:03', { cap: sig.cap, say: sig.say, tone: sig.tone, dog: { mood: 'guard', x: 48 }, guardian: { x: 76, mood: 'worried' }, signal: sig.signal, pop: sig.pop, sound: sig.sound }),
        responseBeat(S, 'kitchen', '12:04', {
          scold: '보호자가 "어디서 으르렁거려!" 하고 혼내요.',
          yank: '보호자가 {name:을/를} 번쩍 들어 다른 곳으로 옮겨요.',
          soothe: '보호자가 "괜찮아~" 하며 손을 뻗어 쓰다듬으려 해요.',
          away: '보호자가 한 발 물러나 거리를 둬요.',
          mixed: '보호자가 머뭇거리다 손을 뻗었다 거뒀다 해요.',
          take: '보호자가 {obj:을/를} 빼앗으며 혼내요.',
        }, 74),
        beat('kitchen', '12:10', { cap: '다 먹은 뒤에도 빈 {obj} 옆을 떠나지 않아요.', say: '먹고 나서도 지키는 건 그만큼 잃을까 봐 걱정이 크다는 뜻이에요.', tone: 'warn', dog: { mood: 'guard', x: 48 }, signal: '그릇 위로 몸을 숙임' }),
      ]
    },
  }

  function severity(st) {
    return Math.round((st.excite + st.anxiety + st.sensitivity) / 3)
  }

  function before(S) {
    const sev = severity(S.stats)
    const list = BEFORE[S.dog.problem](S, sev)
    if (S.flags.vet) list.push(beat(list[list.length - 1].scene, '메모', { cap: '(훈련사 메모) 최근 갑자기 심해졌다는 사연', say: '하나 마음에 걸리는 게 있어요. 갑자기 심해졌다면 몸이 아플 수도 있어요. 영상만으로는 알 수 없으니 진료도 꼭 받아 보세요.', tone: 'warn', dog: { ...list[list.length - 1].dog } }))
    return finalize(S, list)
  }

  /* ---------- 2주 후 재촬영 ---------- */
  const AFTER = {
    alone: { scene: 'entry', t0: '08:20', t: '08:31', cap: { great: '보호자가 나가자 {name:이/가} 문을 잠깐 보더니 방석으로 가서 엎드려요.', part: '잠깐 낑낑거리다가 1분쯤 지나 조용해져요.', retry: '아직 문 앞에서 울어요. 그래도 우는 시간이 조금 짧아졌어요.' }, start: '보호자가 외투를 입어도 {name:이/가} 고개만 들었다 다시 내려요.' },
    reactive: { scene: 'park', t0: '07:30', t: '07:36', cap: { great: '30m 앞의 다른 강아지를 보고, {name:이/가} 보호자를 올려다봐요.', part: '다른 강아지를 보고 잠깐 굳었지만, 이름을 부르자 돌아봐요.', retry: '다른 강아지를 보고 여전히 짖어요. 그래도 금방 거리를 벌렸어요.' }, start: '산책 출발. 줄이 느슨하고 냄새 맡기에 집중해요.', other: 'far' },
    doorbell: { scene: 'entry', t0: '14:00', t: '14:12', cap: { great: '"딩동!" {name:이/가} 짖는 대신 매트로 가서 보호자를 봐요.', part: '두세 번 짖고는 "자리" 신호에 매트로 가요.', retry: '여전히 짖지만, 진정하는 시간이 조금 빨라졌어요.' }, start: '조용한 오후. 복도 발소리에도 귀만 한 번 움직여요.', pop: '딩동!' },
    jumping: { scene: 'entry', t0: '18:30', t: '18:42', cap: { great: '문이 열려도 {name:이/가} 네 발로 서서 꼬리를 흔들어요.', part: '한 번 뛰어오르려다, 보호자가 등을 돌리자 앉아요.', retry: '아직 뛰어오르지만, 가라앉는 시간이 짧아졌어요.' }, start: '퇴근 시간. {name:이/가} 방석에서 기다리고 있어요.' },
    resource: { scene: 'kitchen', t0: '12:00', t: '12:03', cap: { great: '가족이 지나가며 간식을 던져 주자 {name:이/가} 꼬리를 흔들며 계속 먹어요.', part: '가족이 지나갈 때 잠깐 멈칫했지만 으르렁거리지 않아요.', retry: '여전히 몸이 굳어요. 그래도 가족이 바로 물러나 줘서 금방 풀렸어요.' }, start: '{name:이/가} 정해진 자리에서 천천히 밥을 먹어요.' },
  }
  const AFTER_MOOD = { great: 'calm', part: 'curious', retry: 'alert' }
  const AFTER_TONE = { great: 'good', part: 'ok', retry: 'warn' }
  const AFTER_SAY = {
    great: '보세요, 완전히 달라졌죠? 이게 {name:이/가} 원래 가진 모습이에요. 보호자님이 바뀌니까 {name}도 바뀐 거예요.',
    part: '아직 흔들리는 순간은 있지만, 회복이 확실히 빨라졌어요. 이 방향이 맞아요.',
    retry: '큰 변화는 아직이에요. 그래도 실패가 아니에요. 강도를 한 단계 낮춰서 다시 해 봐요.',
  }

  function after(S, grade) {
    const A = AFTER[S.dog.problem]
    const mood = AFTER_MOOD[grade]
    const list = [
      beat(A.scene === 'park' ? 'park' : 'living', '2주 후', { cap: '숙제를 2주 동안 꾸준히 했다고 가정하고 같은 상황을 다시 촬영했어요.', say: '자, 2주 뒤 영상이에요. 같은 시간, 같은 상황이에요. 무엇이 달라졌는지 같이 볼게요.', tone: 'ok', dog: { mood: 'happy', x: 44 }, guardian: A.scene === 'park' ? { x: 20, mood: 'neutral' } : null }),
      beat(A.scene === 'park' ? 'park' : 'living', A.t0, { cap: A.start, say: grade === 'retry' ? '시작은 비슷하지만, 조금씩 덜 긴장하고 있어요.' : '시작부터 표정이 편해졌어요. 긴장 신호가 거의 없어요.', tone: grade === 'retry' ? 'ok' : 'good', dog: { mood: grade === 'retry' ? 'alert' : 'sniff', x: 44 }, guardian: A.scene === 'park' ? { x: 20, mood: 'neutral' } : null }),
      beat(A.scene, A.t, { cap: A.cap[grade], say: AFTER_SAY[grade], tone: AFTER_TONE[grade], dog: { mood: mood, x: 50 }, guardian: A.scene === 'park' ? { x: 20, mood: grade === 'retry' ? 'worried' : 'happy' } : null, other: A.other || null, pop: grade === 'great' ? null : A.pop || null }),
      beat(A.scene === 'park' ? 'park' : 'living', '마무리', { cap: '보호자가 연습한 대로 담담하게 대응해요.', say: grade === 'great' ? '여기서 멈추지 말고, 오늘 받은 숙제를 꾸준히 이어 가세요. 한 번의 성공이 습관이 되려면 시간이 필요해요.' : '조급해하지 마세요. 오늘 받은 숙제를 한 단계씩, 성공할 수 있는 강도에서 반복하면 돼요.', tone: 'good', dog: { mood: grade === 'retry' ? 'calm' : 'happy', x: 46 }, guardian: { x: A.scene === 'park' ? 20 : 70, mood: 'relieved' } }),
    ]
    return finalize(S, list)
  }

  // 문장 토큰을 채우고 훈련사 표정을 정한다
  function finalize(S, list) {
    return list.map((b) => ({ ...b, cap: R.f(S, b.cap), say: R.f(S, b.say), tMood: TONE_MOOD[b.tone] }))
  }

  HG.observe = { before, after, severity, CAM }
})()
