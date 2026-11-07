/* HumanoidCharacter: 곡선 위주의 다관절 3D 사람 (훈련사 · 보호자 · 손님).
   관절 트리 (캐릭터는 +z를 바라본다)
     CharacterGroup(root)
     └─ pelvis(골반)
        ├─ hip L/R(고관절) → thigh(허벅지) → calf(종아리·무릎) → foot(발)
        └─ spine(상체·가슴) ─┬─ neck(목) → head(머리: 머리카락·귀·코·눈·눈꺼풀·눈썹·입)
                              └─ shoulder L/R(어깨) → upperArm(상완) → forearm(전완·팔꿈치) → hand(손바닥·손가락 뭉치)
   회전 규칙: 팔·다리 x 회전이 -면 앞으로, +면 뒤로. 무릎(calf)은 +가 굽힘, 팔꿈치(forearm)는 -가 굽힘. 벌림(abd)은 바깥쪽이 +.

   매 프레임 목표 자세(POSES) + 걷기/달리기 사이클 + 절차적 동작(호흡·체중 이동·눈 깜빡임·시선)을
   지수 감쇠(damp)로 섞어서, 자세가 바뀌어도 끊기지 않는다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const K = HG.kit
  const T = THREE
  const { mesh, group, toon, sphere, capsule, box, cyl, torus, cone } = K

  const SKIN = 0xf4c9a0
  const LOOKS = {
    // 훈련사: 네이비 카라 셔츠(긴팔) + 차콜 포켓 조끼 + 호루라기 + 테이퍼드 카고 슬랙스 + 흰 스니커즈 + 이마를 드러낸 슬릭백
    trainer: { shirt: 0x34507a, shirtDark: 0x27405f, vest: 0x454b55, vestDark: 0x30353d, pants: 0x5a5a56, pantsDark: 0x454542, shoes: 0xf6f6f3, sole: 0xb9bec4, hair: 0x1c1613, hairStyle: 'slick', vestOn: true, collar: true, rolled: false, beard: false, boots: false },
    // 보호자: 크림색 후드티 + 청바지 + 스니커즈 + 올림머리
    guardian: { shirt: 0xf1e3cc, shirtDark: 0xdcc9ab, pants: 0x5f84b8, pantsDark: 0x4c6d9c, shoes: 0xfbfaf7, sole: 0xe07a6a, hair: 0x6b3f25, hairStyle: 'bun', hoodie: true },
    // 손님(택배 기사·친구): 하늘색 재킷 + 캡모자
    guest: { shirt: 0x6fa3d8, shirtDark: 0x5689c0, pants: 0x4a4f5a, pantsDark: 0x3a3f48, shoes: 0x3b3b3b, sole: 0x222222, hair: 0x2d2a33, hairStyle: 'cap' },
    // 가족: 할머니(카디건 + 회색 올림머리) · 동생(노란 티셔츠, 작게 그린다)
    grandma: { shirt: 0xb86b7a, shirtDark: 0x9a5462, pants: 0x6d6152, pantsDark: 0x564c40, shoes: 0x8a6a52, sole: 0x5a4636, hair: 0xc9c6c2, hairStyle: 'bun', hoodie: false },
    kid: { shirt: 0xf6c94a, shirtDark: 0xdcae33, pants: 0x4f7fc4, pantsDark: 0x3d67a6, shoes: 0xe85a4a, sole: 0xffffff, hair: 0x2a1d16, hairStyle: 'short' },
    // 동물병원 수의사: 흰 가운 느낌
    vet: { shirt: 0xf7f8fa, shirtDark: 0xdfe3e8, pants: 0x6a8fb0, pantsDark: 0x557795, shoes: 0xffffff, sole: 0xc9cfd6, hair: 0x2b2420, hairStyle: 'short', collar: true },
  }

  // 자세표. arm = [벌림, 앞뒤 흔들기, 팔꿈치, 손목, 손가락 굽힘], leg = [허벅지, 무릎, 발목, 벌림]
  const P = (o) => ({ hipsY: 0, spine: 0.02, spineZ: 0, neck: 0, head: 0, arms: [[0.12, 0.04, -0.18, 0, 0.35], [0.12, 0.04, -0.18, 0, 0.35]], legs: [[0, 0, 0, 0.03], [0, 0, 0, 0.03]], ...o })
  const POSES = {
    idle: P({}),
    // 보디블로킹 스텝: 무릎을 낮추고 넓게 서서, 손바닥을 세워 앞으로
    block: P({ hipsY: -0.1, spine: 0.16, head: -0.12, legs: [[-0.42, 0.62, -0.2, 0.2], [0.22, 0.38, -0.14, 0.18]], arms: [[0.55, -0.45, -0.35, 0, 0.3], [0.08, -1.25, -0.06, -1.25, 0]] }),
    // 단호한 제지 시그널: 팔꿈치를 펴고 손바닥을 세운다
    palm: P({ spine: 0.06, legs: [[-0.12, 0.12, 0, 0.08], [0.06, 0.06, 0, 0.06]], arms: [[0.12, 0.04, -0.2, 0, 0.35], [0.05, -1.45, -0.02, -1.45, 0]] }),
    // 무릎 굽혀 교감: 한쪽 무릎을 꿇고 강아지 눈높이로
    kneel: P({ hipsY: -0.47, spine: 0.22, head: -0.18, legs: [[-1.5, 1.55, 0.05, 0.12], [-0.12, 1.62, 0.6, 0.1]], arms: [[0.2, -0.2, -1.1, 0, 0.3], [0.1, -0.85, -0.45, 0.2, 0.2]] }),
    kneelPet: P({ hipsY: -0.47, spine: 0.32, head: 0.15, legs: [[-1.5, 1.55, 0.05, 0.12], [-0.12, 1.62, 0.6, 0.1]], arms: [[0.2, -0.2, -1.1, 0, 0.3], [0.08, -1.05, -0.35, 0.5, 0.05]] }),
    sit: P({ hipsY: -0.47, spine: -0.1, head: 0.05, legs: [[-1.5, 1.5, 0, 0.06], [-1.5, 1.5, 0, 0.06]], arms: [[0.15, -0.3, -0.9, 0, 0.3], [0.15, -0.3, -0.9, 0, 0.3]] }),
    phone: P({ hipsY: -0.47, spine: 0.05, head: 0.42, legs: [[-1.5, 1.5, 0, 0.06], [-1.5, 1.5, 0, 0.06]], arms: [[0.05, -0.55, -1.6, 0, 0.5], [0.05, -0.55, -1.6, 0, 0.5]] }),
    scold: P({ spine: 0.12, head: 0.18, legs: [[-0.15, 0.1, 0, 0.06], [0.1, 0.05, 0, 0.06]], arms: [[0.25, 0.05, -0.5, 0, 0.4], [0.2, -2.2, -0.3, 0, 0]] }),
    hug: P({ hipsY: -0.47, spine: 0.42, head: 0.2, legs: [[-1.5, 1.55, 0.05, 0.15], [-0.12, 1.62, 0.6, 0.12]], arms: [[0.2, -1.2, -0.9, 0, 0.2], [0.2, -1.2, -0.9, 0, 0.2]] }),
    reach: P({ hipsY: -0.18, spine: 0.55, head: 0.25, legs: [[-0.5, 0.6, -0.1, 0.08], [0.1, 0.25, 0, 0.08]], arms: [[0.15, 0.1, -0.2, 0, 0.35], [0.1, -1.1, -0.1, 0, 0.1]] }),
    leash: P({ head: 0.1, arms: [[0.12, 0.04, -0.18, 0, 0.35], [0.08, -0.55, -0.7, 0, 1]] }),
    pulled: P({ hipsY: -0.03, spine: 0.3, head: -0.1, legs: [[-0.3, 0.2, 0, 0.05], [0.25, 0.1, 0, 0.05]], arms: [[0.3, 0.1, -0.3, 0, 0.3], [0.05, -1.3, -0.05, 0, 1]] }),
    treat: P({ spine: 0.12, head: 0.2, arms: [[0.12, 0.04, -0.18, 0, 0.35], [0.1, -0.9, -0.5, 1.2, 0.2]] }),
    clicker: P({ head: 0.12, arms: [[0.12, 0.04, -0.18, 0, 0.35], [0.1, -0.6, -1.0, 0, 0.8]] }),
    // 강아지를 가슴에 마주 안고 선 자세: 무게를 살짝 뒤로 실어 상체를 세우고, 고개를 숙여 강아지를 내려다본다.
    // 팔은 IK(엉덩이 받치기 · 등 감싸기)가 덮어쓰고, 여기 값은 손을 놓을 때 돌아갈 기본값이다
    liftHold: P({ spine: -0.07, neck: 0.12, head: 0.26, legs: [[-0.05, 0.1, 0, 0.1], [-0.02, 0.06, 0, 0.1]], arms: [[0.25, -0.75, -1.6, 0, 0.5], [0.25, -0.75, -1.6, 0, 0.5]] }),
  }
  const IK_P = new T.Vector3()
  const IK_OUT = [0, 0, 0]
  const IK_P2 = new T.Vector3()

  class Human {
    constructor(world, look = 'trainer') {
      this.world = world
      this.L = LOOKS[look]
      this.look = look
      this.root = group({ name: 'CharacterGroup:' + look })
      world.scene.add(this.root)
      this.pose = 'idle'
      this.mood = 'normal'
      this.speed = 0
      this.ext = null // 외부(플레이어 조작)에서 주는 이동 속도
      this.phase = 0
      this.talking = false
      this.move = null
      this.cur = null
      this.lookTarget = null
      this.soothe = false // true면 안은 채로 몸을 좌우로 천천히 흔들며 달랜다 (어떤 포즈 위에도 겹쳐 쓴다)
      this.crouch = 0 // 웅크림 레이어 목표 (0 서기 ~ 1 쪼그려 앉기). 어떤 포즈 위에도 겹쳐 쓴다
      this.reach = [{ t: null, cw: 0, wrist: 0 }, { t: null, cw: 0, wrist: 0 }] // 팔별 IK 목표 (월드 좌표 또는 함수)
      this.blinkT = 2 + Math.random() * 2
      this.build()
      world.add((dt, t) => this.update(dt, t))
    }

    /* ---------- 모델링 ---------- */
    build() {
      const L = this.L
      const skin = toon(SKIN)
      const shirt = toon(L.shirt)
      const shirtDark = toon(L.shirtDark || L.shirt)
      const pants = toon(L.pants)
      const pantsDark = toon(L.pantsDark)
      const shoe = toon(L.shoes)
      const sole = toon(L.sole)
      const J = {} // 관절 이름표 (테스트·디버그용)

      const pelvis = group({ name: 'Pelvis', pos: [0, 0.94, 0], parent: this.root })
      J.pelvis = this.pelvis = pelvis
      mesh(sphere(1, 20, 14), pants, { scale: [0.165, 0.12, 0.125], parent: pelvis })
      if (L.belt) {
        mesh(torus(0.155, 0.018, 8, 28), toon(0x3b2a1e), { rot: [Math.PI / 2, 0, 0], pos: [0, 0.07, 0], scale: [1, 0.82, 1], parent: pelvis })
        mesh(box(0.05, 0.035, 0.012), toon(0xc9a24a), { pos: [0, 0.07, 0.128], parent: pelvis })
        // 간식 파우치
        const pouch = group({ pos: [0.15, 0.0, 0.06], rot: [0, 0.5, 0], parent: pelvis })
        mesh(capsule(0.045, 0.05, 4, 10), toon(0x4a3a2a), { rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.75], parent: pouch })
        mesh(capsule(0.03, 0.06, 4, 8), toon(0xc58a2a), { rot: [0, 0, Math.PI / 2], pos: [0, 0.04, 0.012], scale: [1, 0.4, 0.6], parent: pouch })
      }

      // 다리: 고관절 → 허벅지 → 종아리 → 발
      this.legs = [1, -1].map((sx) => {
        const hip = group({ name: (sx > 0 ? 'L' : 'R') + 'Hip', pos: [sx * 0.095, -0.03, 0], parent: pelvis })
        const thigh = group({ name: (sx > 0 ? 'L' : 'R') + 'Thigh', parent: hip })
        mesh(cyl(0.083, 0.064, 0.4, 16), pants, { pos: [0, -0.2, 0], parent: thigh })
        mesh(sphere(0.083, 14, 10), pants, { pos: [0, -0.01, 0], parent: thigh })
        if (this.look === 'trainer') {
          mesh(capsule(0.035, 0.07, 4, 8), pantsDark, { pos: [sx * 0.07, -0.22, 0.01], scale: [0.6, 1, 1.4], parent: thigh }) // 카고 주머니
          mesh(box(0.012, 0.02, 0.05), pantsDark, { pos: [sx * 0.078, -0.16, 0.01], parent: thigh })
        }
        const calf = group({ name: (sx > 0 ? 'L' : 'R') + 'Calf', pos: [0, -0.41, 0], parent: thigh })
        mesh(sphere(0.066, 12, 10), pants, { parent: calf })
        mesh(cyl(0.064, 0.048, 0.38, 14), pants, { pos: [0, -0.19, 0], parent: calf })
        mesh(capsule(0.048, 0.04, 4, 10), L.boots ? shoe : skin, { pos: [0, -0.37, 0], parent: calf }) // 발목
        const foot = group({ name: (sx > 0 ? 'L' : 'R') + 'Foot', pos: [0, -0.39, 0], parent: calf })
        mesh(sphere(1, 16, 12), shoe, { pos: [0, -0.03, 0.045], scale: [0.062, 0.045, 0.125], parent: foot })
        mesh(sphere(1, 14, 8), sole, { pos: [0, -0.06, 0.045], scale: [0.066, 0.016, 0.13], parent: foot })
        if (L.boots) mesh(cyl(0.056, 0.06, 0.09, 14), shoe, { pos: [0, 0.01, 0], parent: foot })
        return { hip, thigh, calf, foot, sx }
      })

      // 상체
      const spine = group({ name: 'Spine', pos: [0, 0.08, 0], parent: pelvis })
      J.spine = this.spine = spine
      const chest = group({ parent: spine })
      this.chest = chest
      this.holdSocket = group({ name: 'HoldSocket', pos: [0, 0.12, 0], parent: chest }) // 안아 든 물건·강아지가 붙는 자리
      mesh(cyl(0.15, 0.16, 0.16, 18), shirt, { pos: [0, 0.07, 0], scale: [1, 1, 0.78], parent: chest }) // 허리
      mesh(sphere(1, 22, 16), shirt, { pos: [0, 0.27, 0], scale: [0.205, 0.235, 0.14], parent: chest }) // 가슴
      if (L.vestOn) {
        const vest = toon(L.vest), vd = toon(L.vestDark)
        // 조끼 몸판: 가슴보다 조금 큰 곡면 + 앞 가운데는 셔츠가 보이도록 V자 안감
        mesh(sphere(1, 22, 16), vest, { pos: [0, 0.25, -0.004], scale: [0.218, 0.225, 0.152], parent: chest })
        mesh(cone(0.06, 0.2, 3), shirt, { pos: [0, 0.4, 0.13], rot: [Math.PI + 0.25, 0, 0], scale: [1, 1, 0.3], parent: chest })
        // 멀티 포켓
        ;[[-1, 0.16], [1, 0.16], [-1, 0.3], [1, 0.3]].forEach(([sx, y], i) => {
          const pk = group({ pos: [sx * 0.095, y, 0.135 - (y - 0.16) * 0.15], rot: [-0.15 + (y > 0.2 ? -0.25 : 0), sx * 0.25, 0], parent: chest })
          mesh(capsule(0.03, 0.035, 4, 8), vd, { rot: [0, 0, Math.PI / 2], scale: [1, i > 1 ? 0.8 : 1.15, 0.4], parent: pk })
          mesh(box(0.075, 0.012, 0.02), vd, { pos: [0, 0.03, 0.006], parent: pk })
        })
        mesh(box(0.012, 0.22, 0.01), toon(0x3a3f28), { pos: [0.045, 0.22, 0.142], rot: [-0.05, 0, 0], parent: chest }) // 지퍼
        mesh(cyl(0.028, 0.028, 0.008, 16), toon(0xf3dca8), { rot: [Math.PI / 2 - 0.3, 0, 0], pos: [-0.1, 0.36, 0.13], parent: chest }) // 발바닥 패치
        // 호루라기 + 목줄
        mesh(torus(0.085, 0.006, 6, 24, Math.PI), toon(0xd84a3a), { rot: [0.25, 0, Math.PI], pos: [0, 0.43, 0.06], scale: [1, 1.5, 1], parent: chest })
        const whistle = group({ pos: [0.0, 0.31, 0.15], parent: chest })
        mesh(capsule(0.014, 0.03, 4, 8), toon(0xe9e9ef), { rot: [0, 0, Math.PI / 2], parent: whistle })
        mesh(cyl(0.008, 0.008, 0.02, 8), toon(0xe9e9ef), { rot: [0, 0, Math.PI / 2], pos: [0.03, 0.005, 0], parent: whistle })
      }
      if (L.collar) {
        // 카라 셔츠: 목을 감싸는 칼라 두 장 + 단추 여밈
        const cl = toon(0x3d5c8c)
        ;[-1, 1].forEach((sx) => mesh(box(0.075, 0.02, 0.07), cl, { pos: [sx * 0.045, 0.462, 0.1], rot: [0.55, sx * -0.42, sx * 0.3], parent: chest }))
        mesh(torus(0.068, 0.016, 8, 20), cl, { rot: [Math.PI / 2 - 0.25, 0, 0], pos: [0, 0.455, -0.01], parent: chest })
        mesh(box(0.014, 0.1, 0.008), shirtDark, { pos: [0, 0.4, 0.143], parent: chest })
        ;[0.43, 0.39].forEach((y) => mesh(sphere(0.006, 6, 6), K.basic(0xf0f0f0), { pos: [0, y, 0.147], cast: false, parent: chest }))
      }
      if (L.hoodie) {
        // 후드: 목 뒤로 늘어진 모자 + 끈 + 캥거루 주머니
        mesh(sphere(1, 18, 12), shirtDark, { pos: [0, 0.44, -0.1], scale: [0.15, 0.1, 0.1], parent: chest })
        mesh(torus(0.1, 0.03, 8, 20), shirtDark, { rot: [Math.PI / 2 - 0.35, 0, 0], pos: [0, 0.46, -0.01], parent: chest })
        ;[-1, 1].forEach((sx) => mesh(capsule(0.006, 0.1, 3, 6), toon(0xffffff), { pos: [sx * 0.035, 0.34, 0.135], rot: [0.15, 0, 0], parent: chest }))
        mesh(capsule(0.05, 0.13, 4, 10), shirtDark, { rot: [0, 0, Math.PI / 2], pos: [0, 0.13, 0.115], scale: [1, 1, 0.4], parent: chest })
        mesh(torus(0.16, 0.02, 6, 24), shirtDark, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.0, 0], scale: [1, 0.8, 1], parent: chest }) // 밑단 시보리
      }

      // 목 → 머리
      const neck = group({ name: 'Neck', pos: [0, 0.47, 0], parent: spine })
      J.neck = this.neck = neck
      mesh(cyl(0.05, 0.058, 0.1, 12), skin, { pos: [0, 0.03, 0], parent: neck })
      const head = group({ name: 'Head', pos: [0, 0.08, 0.005], parent: neck })
      J.head = this.head = head
      this.buildHead(head, skin)

      // 팔: 어깨 → 상완 → 전완 → 손
      this.arms = [1, -1].map((sx) => {
        const shoulder = group({ name: (sx > 0 ? 'L' : 'R') + 'Shoulder', pos: [sx * 0.2, 0.42, 0], parent: spine })
        mesh(sphere(0.062, 14, 12), L.vestOn ? toon(L.vest) : shirt, { scale: [1.0, 0.9, 1], parent: shoulder }) // 둥근 어깨
        const upper = group({ name: (sx > 0 ? 'L' : 'R') + 'UpperArm', parent: shoulder })
        mesh(cyl(0.056, 0.05, 0.27, 14), shirt, { pos: [0, -0.14, 0], parent: upper })
        const fore = group({ name: (sx > 0 ? 'L' : 'R') + 'Forearm', pos: [0, -0.28, 0], parent: upper })
        mesh(sphere(0.05, 12, 10), L.rolled ? shirt : shirt, { parent: fore })
        if (L.rolled) {
          // 걷어 올린 소매 + 맨팔
          mesh(torus(0.05, 0.018, 8, 18), shirtDark, { rot: [Math.PI / 2, 0, 0], pos: [0, -0.025, 0], parent: fore })
          mesh(cyl(0.044, 0.036, 0.24, 12), skin, { pos: [0, -0.13, 0], parent: fore })
        } else {
          mesh(cyl(0.05, 0.044, 0.22, 12), shirt, { pos: [0, -0.11, 0], parent: fore })
          mesh(torus(0.04, 0.012, 6, 16), shirtDark, { rot: [Math.PI / 2, 0, 0], pos: [0, -0.22, 0], parent: fore }) // 소맷부리
          mesh(cyl(0.034, 0.034, 0.04, 10), skin, { pos: [0, -0.245, 0], parent: fore })
        }
        const hand = group({ name: (sx > 0 ? 'L' : 'R') + 'Hand', pos: [0, -0.27, 0], parent: fore })
        // 손바닥(손등이 바깥) + 손가락 뭉치 + 엄지
        mesh(sphere(1, 14, 10), skin, { pos: [0, -0.045, 0], scale: [0.042, 0.052, 0.022], parent: hand })
        const fingers = group({ pos: [0, -0.085, 0], parent: hand })
        for (let f = 0; f < 4; f++) mesh(capsule(0.0095, 0.035, 3, 6), skin, { pos: [-0.024 + f * 0.016, -0.02, 0], parent: fingers })
        const thumb = group({ pos: [sx * -0.035, -0.035, 0.012], rot: [0.3, 0, sx * 0.6], parent: hand })
        mesh(capsule(0.011, 0.03, 3, 6), skin, { pos: [0, -0.02, 0], parent: thumb })
        return { shoulder, upper, fore, hand, fingers, thumb, sx }
      })
      // 오른손에 쥐는 물건 자리 (리드줄 등)
      this.grip = group({ pos: [0, -0.1, 0.02], parent: this.arms[1].hand })
      this.joints = J
    }

    buildHead(head, skin) {
      const L = this.L
      const hair = toon(L.hair)
      mesh(sphere(1, 24, 18), skin, { pos: [0, 0.14, 0.01], scale: [0.148, 0.16, 0.15], parent: head })
      mesh(sphere(1, 16, 12), skin, { pos: [0, 0.075, 0.05], scale: [0.11, 0.08, 0.1], parent: head }) // 턱선
      ;[-1, 1].forEach((sx) => {
        mesh(sphere(1, 10, 8), skin, { pos: [sx * 0.145, 0.13, 0], scale: [0.025, 0.04, 0.03], parent: head }) // 귀
        mesh(sphere(1, 8, 6), toon(0xe8ad8a), { pos: [sx * 0.15, 0.13, 0.004], scale: [0.012, 0.022, 0.015], parent: head })
      })
      // 얼굴
      const face = group({ name: 'Face', pos: [0, 0.13, 0.142], parent: head })
      this.face = face
      mesh(sphere(1, 10, 8), toon(0xe9b08a), { pos: [0, -0.02, 0.012], scale: [0.017, 0.022, 0.018], parent: face }) // 코
      this.eyes = [-1, 1].map((sx) => {
        const e = group({ pos: [sx * 0.05, 0.015, 0], parent: face })
        mesh(sphere(1, 12, 10), toon(0x2a1c16), { scale: [0.017, 0.024, 0.01], parent: e })
        mesh(sphere(0.0065, 6, 6), K.basic(0xffffff), { pos: [-0.005, 0.009, 0.008], cast: false, parent: e })
        const lid = mesh(sphere(1, 12, 8), skin, { pos: [0, 0.012, 0.004], scale: [0.021, 0.004, 0.012], parent: e })
        return { e, lid }
      })
      ;[-1, 1].forEach((sx) => mesh(sphere(1, 8, 6), toon(0xffa08f), { pos: [sx * 0.085, -0.035, -0.012], scale: [0.022, 0.012, 0.008], cast: false, parent: face })) // 볼
      const browMat = toon(L.hair)
      this.brows = [-1, 1].map((sx) => mesh(capsule(this.look === 'trainer' ? 0.008 : 0.005, 0.035, 3, 6), browMat, { pos: [sx * 0.05, 0.056, 0.002], rot: [0, 0, Math.PI / 2], parent: face }))
      // 입: 웃음(호) · 일자 · 찡그림(호 뒤집기) · 벌림(말하기)
      const lip = toon(0x9a4a3a)
      this.mouth = {
        smile: mesh(torus(0.022, 0.0055, 6, 14, Math.PI), lip, { pos: [0, -0.045, 0.004], rot: [0, 0, Math.PI], parent: face }),
        line: mesh(capsule(0.005, 0.03, 3, 6), lip, { pos: [0, -0.052, 0.004], rot: [0, 0, Math.PI / 2], parent: face }),
        frown: mesh(torus(0.02, 0.0055, 6, 14, Math.PI), lip, { pos: [0, -0.06, 0.004], parent: face }),
        open: mesh(sphere(1, 10, 8), toon(0x7a2f26), { pos: [0, -0.052, 0.003], scale: [0.018, 0.014, 0.006], parent: face }),
      }
      if (L.beard) mesh(K.geo('SphereGeometry', 1, 16, 10, Math.PI / 2 - 1.0, 2.0, Math.PI * 0.5, Math.PI * 0.32), toon(0x6a5040, { transparent: true, opacity: 0.45 }), { pos: [0, 0.115, 0.012], scale: [0.152, 0.16, 0.152], cast: false, parent: head }) // 짧은 수염
      // 머리카락 (앞머리·뒷머리 볼륨)
      if (L.hairStyle === 'short') {
        mesh(K.geo('SphereGeometry', 1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, { pos: [0, 0.155, -0.005], scale: [0.158, 0.165, 0.162], parent: head })
        ;[-0.06, -0.02, 0.02, 0.06].forEach((x, i) => mesh(sphere(1, 10, 8), hair, { pos: [x, 0.265 - Math.abs(x) * 0.25, 0.115], scale: [0.04, 0.028, 0.035], rot: [0.4, 0, (i - 1.5) * 0.15], parent: head }))
        ;[-1, 1].forEach((sx) => mesh(capsule(0.012, 0.04, 3, 6), hair, { pos: [sx * 0.142, 0.15, 0.03], parent: head })) // 구레나룻
        mesh(sphere(1, 16, 12), hair, { pos: [0, 0.14, -0.06], scale: [0.15, 0.13, 0.11], parent: head }) // 뒷머리
      } else if (L.hairStyle === 'slick') {
        // 이마가 단정히 드러나는 슬릭백: 정수리에서 뒤로 눕힌 볼륨 + 짧게 정리한 옆머리
        mesh(K.geo('SphereGeometry', 1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.43), hair, { pos: [0, 0.16, -0.02], rot: [-0.32, 0, 0], scale: [0.157, 0.168, 0.165], parent: head })
        mesh(sphere(1, 14, 10), hair, { pos: [0, 0.285, 0.015], rot: [-0.25, 0, 0], scale: [0.105, 0.05, 0.125], parent: head }) // 윗머리 볼륨
        ;[-1, 1].forEach((sx) => mesh(capsule(0.011, 0.05, 3, 6), hair, { pos: [sx * 0.14, 0.17, 0.02], parent: head })) // 짧은 구레나룻
        mesh(sphere(1, 16, 12), hair, { pos: [0, 0.14, -0.065], scale: [0.15, 0.125, 0.105], parent: head }) // 뒷머리
        mesh(sphere(1, 12, 8), hair, { pos: [0, 0.2, -0.1], scale: [0.12, 0.1, 0.08], parent: head })
      } else if (L.hairStyle === 'bun') {
        mesh(sphere(1, 22, 16), hair, { pos: [0, 0.165, -0.03], scale: [0.162, 0.165, 0.158], parent: head })
        mesh(sphere(1, 14, 10), hair, { pos: [0, 0.26, 0.07], scale: [0.13, 0.05, 0.08], rot: [0.5, 0, 0], parent: head }) // 앞머리
        ;[-1, 1].forEach((sx) => mesh(capsule(0.02, 0.09, 4, 8), hair, { pos: [sx * 0.13, 0.12, 0.06], rot: [0, 0, sx * 0.15], parent: head }))
        mesh(sphere(0.07, 14, 12), hair, { pos: [0, 0.31, -0.08], parent: head }) // 올림머리
        mesh(torus(0.04, 0.012, 6, 16), toon(0xf6c86b), { rot: [Math.PI / 2 + 0.6, 0, 0], pos: [0, 0.27, -0.065], parent: head })
      } else {
        const capMat = toon(0x3b6fb0)
        mesh(K.geo('SphereGeometry', 1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat, { pos: [0, 0.17, 0], scale: [0.16, 0.13, 0.16], parent: head })
        mesh(cyl(0.11, 0.11, 0.012, 20), capMat, { pos: [0, 0.175, 0.13], scale: [1, 1, 0.7], parent: head }) // 챙
        mesh(sphere(1, 12, 8), hair, { pos: [0, 0.13, -0.11], scale: [0.13, 0.08, 0.06], parent: head })
      }
    }

    /* ---------- 외부 조작 ---------- */
    setPose(p) { if (POSES[p]) this.pose = p; return this }
    setCrouch(v) { this.crouch = K.clamp(v, 0, 1); return this }
    // 손 뻗기: arm 0 = 왼손, 1 = 오른손. target = Vector3 | (out)=>Vector3(살아 있는 좌표) | null(놓기)
    reachTo(arm, target, wrist = 0) { const r = this.reach[arm]; r.t = target; r.wrist = wrist; return this }
    releaseArms() { this.reach.forEach((r) => (r.t = null)); return this }

    // 2본 IK: 팔은 어깨 z축(벌림) → 상완 x축(앞뒤) → 팔꿈치 x축 순서로만 접힌다. 월드 목표점을 관절 값으로 푼다
    solveArm(i, wp, out) {
      const L1 = 0.28, L2 = 0.27
      const a = this.arms[i]
      this.spine.updateWorldMatrix(true, false)
      const v = this.spine.worldToLocal(IK_P.copy(wp)).sub(a.shoulder.position)
      const rr = Math.hypot(v.x, v.y)
      // 팔이 도는 면: 목표가 거의 정면이면 수직면(σ→0)으로 눌러서 팔꿈치가 옆으로 꺾이지 않게 한다
      const w = K.clamp(rr / (0.35 * Math.max(0.2, Math.hypot(rr, v.z))), 0, 1)
      const sigma = rr > 1e-4 ? Math.atan2(v.x, -v.y) * w : 0
      const r = Math.max(0, v.x * Math.sin(sigma) - v.y * Math.cos(sigma))
      const d = K.clamp(Math.hypot(r, v.z), 0.14, (L1 + L2) * 0.985)
      const psi = Math.atan2(-v.z, r)
      const al = Math.acos(K.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1))
      const be = Math.PI - Math.acos(K.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1))
      out[0] = sigma * a.sx // 벌림 (적용할 때 sx를 곱한다)
      out[1] = psi + al // 상완 앞뒤
      out[2] = -be // 팔꿈치
      return out
    }
    setMood(m) { this.mood = m; return this }
    lookAt(target) { this.lookTarget = target; return this }
    place(x, z, yaw = 0) {
      this.root.position.set(x, 0, z)
      this.root.rotation.set(0, yaw, 0)
      this.yawT = yaw
      this.move = null
      this.speed = 0
      return this
    }
    faceTo(p, instant) {
      const d = new T.Vector3().subVectors(p, this.root.position)
      this.yawT = Math.atan2(d.x, d.z)
      if (instant) this.root.rotation.set(0, this.yawT, 0)
      return this
    }
    show(v) { this.root.visible = v; return this }
    // 1인칭: 내 머리·팔은 숨기고(카메라·1인칭 손이 대신함) 몸통과 다리는 보이게
    setFirstPerson(on) {
      this.head.visible = !on
      this.arms.forEach((a) => (a.shoulder.visible = !on))
      return this
    }

    // 가감속이 있는 경로 걷기
    walkTo(path, opts = {}) {
      const pts = (Array.isArray(path) ? path : [path]).map((p) => new T.Vector3(p.x, 0, p.z))
      const start = this.root.position.clone()
      const curve = pts.length === 1 ? new T.LineCurve3(start, pts[0]) : new T.CatmullRomCurve3([start, ...pts], false, 'centripetal')
      const len = curve.getLength()
      const ep = this.world.epoch
      return new Promise((res) => {
        if (len < 0.02) return res()
        this.move = { curve, len, s: 0, res, ep, max: opts.max || 1.2, accel: opts.accel || 2.5, face: opts.face, back: !!opts.back }
      })
    }

    /* 보디블로킹 스텝: 지정한 지점으로 미끄러지듯 끼어든다 (Vector3 lerp + 방향 보간 + 옆걸음 다리)
       방향은 yaw 각도 하나로만 보간한다. 쿼터니언을 slerp한 뒤 rotation.y를 읽으면 90°를 넘는 방향에서
       오일러 각이 (π, π-yaw, π)로 뒤집혀, 이후 걷기에서 몸이 거꾸로 돌아 뒷걸음질처럼 보였다 */
    slideTo(p, dur = 0.55, face) {
      const from = this.root.position.clone()
      const to = new T.Vector3(p.x, 0, p.z)
      this.root.rotation.set(0, this.root.rotation.y, 0)
      const y0 = this.root.rotation.y
      let y1 = face ? Math.atan2(face.x - to.x, face.z - to.z) : y0
      while (y1 - y0 > Math.PI) y1 -= Math.PI * 2
      while (y1 - y0 < -Math.PI) y1 += Math.PI * 2
      this.move = null
      this.stepT = dur
      return this.world.tween(dur, (t, e) => {
        this.root.position.lerpVectors(from, to, e)
        this.root.rotation.set(0, y0 + (y1 - y0) * e, 0)
        this.yawT = this.root.rotation.y
      }, K.ease.out)
    }

    /* ---------- 매 프레임 ---------- */
    update(dt, t) {
      const mv = this.move
      if (mv) {
        const remain = mv.len - mv.s
        if (remain < (this.speed * this.speed) / (2 * mv.accel) + 0.02) this.speed = Math.max(0.3, this.speed - mv.accel * dt)
        else this.speed = Math.min(mv.max, this.speed + mv.accel * dt)
        mv.s = Math.min(mv.len, mv.s + this.speed * dt)
        const u = mv.s / mv.len
        const p = mv.curve.getPointAt(u)
        this.root.position.set(p.x, 0, p.z)
        const tan = mv.curve.getTangentAt(Math.min(0.999, u))
        this.yawT = Math.atan2(tan.x, tan.z) + (mv.back ? Math.PI : 0)
        if (mv.s >= mv.len - 1e-3) {
          this.move = null
          this.speed = 0
          if (mv.face) this.faceTo(mv.face)
          if (mv.ep === this.world.epoch) mv.res()
        }
      } else if (this.ext != null) this.speed = this.ext
      else this.speed = K.damp(this.speed, 0, 8, dt)
      if (this.yawT != null && !(this.stepT > 0) && this.ext == null) {
        let d = this.yawT - this.root.rotation.y
        while (d > Math.PI) d -= Math.PI * 2
        while (d < -Math.PI) d += Math.PI * 2
        this.root.rotation.y += d * (1 - Math.exp(-7 * dt))
      }

      const base = POSES[this.pose] || POSES.idle
      const tgt = JSON.parse(JSON.stringify(base))
      const upperBusy = !['idle', 'leash', 'pulled'].includes(this.pose)
      // Idle ↔ Walk ↔ Run ↔ Interact 를 0.25초 크로스페이드: 걸음 진폭을 가중치로 섞어 순간 전환·발 튐을 없앤다
      const bl = this.blend || (this.blend = HG.useAnimationBlender({ fade: 0.25 }))
      bl.drive(this.speed, { walkAt: 0.08, runAt: 2.2, busy: upperBusy }).update(dt)
      const wm = bl.move // 걷기+달리기 가중치
      const wr = bl.weight('run')
      const moving = wm > 0.02
      if (moving) {
        // 걷기/달리기: 팔·다리가 반대 위상으로, 무릎·팔꿈치가 굽혀지며 위아래로 튄다
        this.phase += this.speed * dt * K.lerp(5.6, 4.6, wr) * (mv && mv.back ? -1 : 1)
        const a = Math.min(K.lerp(0.55, 0.85, wr), 0.22 + this.speed * 0.28) * wm
        const s = Math.sin(this.phase), c = Math.cos(this.phase)
        const swing = K.lerp(0.1, 0.9, wr)
        tgt.legs[0][0] = s * a
        tgt.legs[1][0] = -s * a
        tgt.legs[0][1] = Math.max(0, -c) * a * 1.7 + 0.08 * wm
        tgt.legs[1][1] = Math.max(0, c) * a * 1.7 + 0.08 * wm
        tgt.legs[0][2] = -Math.max(0, s) * 0.25 * wm
        tgt.legs[1][2] = -Math.max(0, -s) * 0.25 * wm
        if (!upperBusy) {
          tgt.arms[0][1] = -s * a * 0.9
          tgt.arms[0][2] = K.lerp(tgt.arms[0][2], -0.25 - swing - Math.abs(s) * 0.15, wm)
          if (this.pose === 'idle') {
            tgt.arms[1][1] = s * a * 0.9
            tgt.arms[1][2] = K.lerp(tgt.arms[1][2], -0.25 - swing - Math.abs(s) * 0.15, wm)
          }
        }
        tgt.hipsY = (tgt.hipsY || 0) + (Math.abs(c) * K.lerp(0.025, 0.05, wr) - wr * 0.03) * wm
        tgt.spine += K.lerp(0.04, 0.18, wr) * wm
        tgt.spineZ = s * 0.03 * wm
      }
      if (this.pose === 'idle' && wm < 0.5) {
        // 대기: 느린 체중 이동 (걷기에서 멈추는 동안 서서히 켜진다)
        const idleW = 1 - wm
        tgt.spineZ += Math.sin(t * 0.55) * 0.025 * idleW
        tgt.legs[0][3] += Math.max(0, Math.sin(t * 0.55)) * 0.03 * idleW
      }
      if (this.stepT > 0) {
        this.stepT -= dt
        const k = Math.sin(this.stepT * 18)
        tgt.legs[0][3] += Math.max(0, k) * 0.35
        tgt.legs[1][3] += Math.max(0, -k) * 0.35
        tgt.hipsY -= 0.04
      }
      if (this.pose === 'scold') tgt.arms[1][1] += Math.sin(t * 12) * 0.35
      if (this.pose === 'kneelPet') { tgt.arms[1][1] += Math.sin(t * 6) * 0.12; tgt.arms[1][3] += Math.sin(t * 6) * 0.2 }
      if (this.talking && !moving && this.pose === 'idle') {
        tgt.arms[1][1] = -0.55 + Math.sin(t * 3) * 0.15
        tgt.arms[1][2] = -1.1
        tgt.head += Math.sin(t * 7) * 0.04
      }
      // 웅크림 레이어(안아 들기 예비 동작·자세 낮추기): 무게중심(골반)을 낮추고 무릎·발목을 접는다
      this.crouchV = K.damp(this.crouchV || 0, this.crouch, 6, dt) // 서서히 내려가는 예비 동작
      const cr = this.crouchV
      if (cr > 0.002) {
        tgt.hipsY += -0.49 * cr
        for (let i = 0; i < 2; i++) {
          tgt.legs[i][0] = K.lerp(tgt.legs[i][0], -1.35, cr)
          tgt.legs[i][1] = K.lerp(tgt.legs[i][1], 1.9, cr)
          tgt.legs[i][2] = K.lerp(tgt.legs[i][2], -0.55, cr) // 발바닥은 바닥에 평평하게
          tgt.legs[i][3] = K.lerp(tgt.legs[i][3], 0.16, cr) // 무릎을 살짝 벌려 안정감
        }
        tgt.spine += 0.38 * cr
      }
      // 달래기 레이어: 아기를 어르듯 2.4초 주기로 체중을 좌우로 옮기고(골반 기울기·무릎 반동), 상체를 살짝 비튼다
      this.sootheW = K.damp(this.sootheW || 0, this.soothe ? 1 : 0, 2.5, dt)
      const sw = this.sootheW
      let sway = 0
      if (sw > 0.003) {
        const ph = t * 2.6
        const sn = Math.sin(ph)
        sway = sn * 0.11 * sw
        tgt.spineZ += sn * 0.045 * sw
        tgt.legs[0][3] += Math.max(0, sn) * 0.07 * sw
        tgt.legs[1][3] += Math.max(0, -sn) * 0.07 * sw
        tgt.legs[0][1] += (0.06 + Math.max(0, -sn) * 0.08) * sw
        tgt.legs[1][1] += (0.06 + Math.max(0, sn) * 0.08) * sw
        tgt.hipsY -= (0.012 + Math.abs(Math.cos(ph)) * 0.012) * sw
        tgt.head += 0.05 * sw
      }
      // 시선: 목과 머리가 나눠서 돌아간다
      let lookYaw = 0, lookPitch = 0
      if (this.lookTarget) {
        const lp = this.lookTarget.isObject3D ? this.lookTarget.getWorldPosition(new T.Vector3()) : this.lookTarget
        const local = this.root.worldToLocal(lp.clone())
        lookYaw = K.clamp(Math.atan2(local.x, local.z), -1.1, 1.1)
        lookPitch = K.clamp(-Math.atan2(local.y - 1.55, Math.hypot(local.x, local.z)), -0.5, 0.7)
      }

      if (!this.cur) this.cur = { ...JSON.parse(JSON.stringify(tgt)), ly: 0, lp: 0 }
      const c = this.cur
      const k = bl.rate + wm * 4 // 포즈 전환은 fade(0.25초) 안에 95% 도달, 걸을 땐 조금 더 민첩하게
      for (const key of ['hipsY', 'spine', 'spineZ', 'neck', 'head']) c[key] = K.damp(c[key] || 0, tgt[key] || 0, k, dt)
      c.ly = K.damp(c.ly, lookYaw, 6, dt)
      c.lp = K.damp(c.lp, lookPitch, 6, dt)
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 4; j++) c.legs[i][j] = K.damp(c.legs[i][j], tgt.legs[i][j], k, dt)
        for (let j = 0; j < 5; j++) c.arms[i][j] = K.damp(c.arms[i][j], tgt.arms[i][j], k, dt)
      }

      // 손 뻗기(IK): 지정한 월드 좌표로 손을 보낸다. 가중치로 서서히 켜지고 꺼진다 → 팔이 튀지 않는다
      for (let i = 0; i < 2; i++) {
        const rch = this.reach[i]
        rch.cw = K.damp(rch.cw, rch.t ? 1 : 0, 8, dt)
        if (!rch.t || rch.cw < 0.004) continue
        this.solveArm(i, typeof rch.t === 'function' ? rch.t(IK_P2) : rch.t, IK_OUT)
        for (let j = 0; j < 3; j++) c.arms[i][j] = K.lerp(c.arms[i][j], IK_OUT[j], rch.cw)
        c.arms[i][3] = K.lerp(c.arms[i][3], rch.wrist, rch.cw)
      }

      // 적용
      const breath = Math.sin(t * 2.1)
      this.pelvis.position.y = 0.94 + c.hipsY
      this.pelvis.rotation.z = c.spineZ * 0.5
      this.spine.rotation.set(c.spine + c.lp * 0.1, c.ly * 0.22 + sway, c.spineZ) // 상체가 시선 쪽으로 살짝 따라 돈다 (+ 달래기 비틀기)
      this.chest.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.012)
      this.neck.rotation.set(c.neck + c.lp * 0.4, c.ly * 0.35, 0)
      this.head.rotation.set(c.head + c.lp * 0.6 + Math.sin(t * 1.1) * 0.012, c.ly * 0.45, 0)
      this.legs.forEach((l, i) => {
        l.hip.rotation.set(0, 0, l.sx * c.legs[i][3])
        l.thigh.rotation.x = c.legs[i][0]
        l.calf.rotation.x = c.legs[i][1]
        l.foot.rotation.x = c.legs[i][2]
      })
      this.arms.forEach((a, i) => {
        a.shoulder.rotation.set(0, 0, a.sx * c.arms[i][0])
        a.upper.rotation.x = c.arms[i][1]
        a.fore.rotation.x = c.arms[i][2]
        a.hand.rotation.x = c.arms[i][3]
        a.fingers.rotation.x = -c.arms[i][4] * 1.4
        a.thumb.rotation.x = 0.3 - c.arms[i][4] * 0.6
      })
      // 눈 깜빡임
      this.blinkT -= dt
      if (this.blinkT < -0.12) this.blinkT = 2.4 + Math.random() * 2.8
      const shut = this.blinkT < 0 ? 1 : this.mood === 'warm' ? 0.45 : 0
      this.eyes.forEach(({ lid }) => { lid.scale.y = 0.004 + shut * 0.022; lid.position.y = 0.012 - shut * 0.01 })
      // 눈썹 · 입 (감정)
      const m = this.mood
      const tilt = m === 'serious' ? 0.3 : m === 'concern' ? -0.32 : m === 'thinking' ? -0.12 : 0
      this.brows[0].rotation.z = Math.PI / 2 + tilt
      this.brows[1].rotation.z = Math.PI / 2 - tilt
      const by = 0.056 + (m === 'warm' ? 0.006 : m === 'serious' ? -0.006 : m === 'concern' ? 0.004 : 0)
      this.brows.forEach((b) => (b.position.y = by))
      const open = this.talking && Math.sin(t * 18) > 0
      this.mouth.open.visible = open
      this.mouth.smile.visible = !open && (m === 'normal' || m === 'warm')
      this.mouth.smile.scale.setScalar(m === 'warm' ? 1.25 : 1)
      this.mouth.line.visible = !open && (m === 'serious' || m === 'thinking')
      this.mouth.frown.visible = !open && m === 'concern'
    }
  }

  Human.POSES = POSES
  Human.LOOKS = LOOKS
  HG.Human = Human
  HG.HumanoidCharacter = Human
})()
