/* 대사창 왼쪽의 훈련사 얼굴 초상. 작은 WebGL 렌더러로 3D 훈련사의 얼굴을 클로즈업해서 그린다.
   표정(mood)과 말하는 입 모양이 게임 속 훈련사와 같은 모델로 움직인다. */
(function () {
  const HG = (window.HG = window.HG || {})
  const T = THREE

  class Portrait {
    constructor(canvas, world) {
      this.canvas = canvas
      this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: world.FAST })
      this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
      this.scene = new T.Scene()
      this.scene.add(new T.HemisphereLight(0xfff6e6, 0x9c7a5a, 0.75))
      const key = new T.DirectionalLight(0xffffff, 0.5)
      key.position.set(1, 2, 3)
      this.scene.add(key)
      // 같은 Human 클래스를 쓰되, 큰 월드가 아닌 초상 전용 장면에 둔다
      const mini = { scene: this.scene, epoch: 0, add: (fn) => { this.fns.push(fn); return () => {} }, tween: world.tween, wait: world.wait }
      this.fns = []
      this.trainer = new HG.Human(mini, 'trainer')
      this.trainer.place(0, 0, 0)
      this.cam = new T.PerspectiveCamera(26, 128 / 146, 0.1, 10)
      this.cam.position.set(0.05, 1.72, 1.15)
      this.cam.lookAt(0, 1.66, 0)
      this.t = 0
      this.visible = false
      this.fast = world.FAST
      world.add((dt) => this.tick(dt))
    }
    set(mood, talking) {
      this.trainer.setMood(mood || 'normal')
      this.trainer.talking = !!talking
    }
    tick(dt) {
      if (!this.visible) return
      this.t += dt
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight
      if (!w) return
      if (this.canvas.width !== Math.round(w * this.r.getPixelRatio())) {
        this.r.setSize(w, h, false)
        this.cam.aspect = w / h
        this.cam.updateProjectionMatrix()
      }
      this.fns.forEach((fn) => fn(dt, this.t))
      if (this.fast && (this.n = (this.n || 0) + 1) % 30) return
      this.r.render(this.scene, this.cam)
    }
  }

  HG.Portrait = Portrait
})()
