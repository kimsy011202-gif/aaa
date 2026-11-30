/* 오프라인 실행용 서비스 워커
   - 설치 때 게임 파일(HTML·JS·CSS·Three.js·아이콘)을 미리 저장한다
   - 우리 사이트 파일은 "네트워크 먼저": 온라인이면 항상 최신 코드를 받고, 오프라인이면 저장본으로 실행
   - Google Fonts는 "저장본 먼저 + 뒤에서 갱신": 없으면 시스템 글꼴로 대신한다
   - 게임 파일을 바꾸면 VERSION을 올려 예전 저장본을 지운다 */
const VERSION = 'hg3d-v3' // v3: 짧은 인트로 · 예시 강아지로 바로 시작 · 휴대폰 버튼 정리 (v2: /play/ 이전)
const FONT_CACHE = 'hg3d-fonts'
const CORE = [
  './', './index.html', './css/landing.css', './play/', './play/index.html', './manifest.webmanifest',
  './favicon.ico', './icon-192.png', './icon-512.png', './apple-touch-icon.png',
  './vendor/three.min.js',
  './css/style.css', './css/intro.css', './css/observer.css', './css/practice.css',
  './js/core/josa.js', './js/core/soha.js', './js/core/data.js', './js/core/rules.js', './js/core/audio.js',
  './js/three/kit.js', './js/three/blender.js', './js/three/world.js', './js/three/street.js', './js/three/town.js',
  './js/three/station.js', './js/three/dog.js', './js/three/human.js', './js/three/hands.js', './js/three/leash.js',
  './js/three/fx.js', './js/three/lifting.js', './js/three/portrait.js', './js/three/player.js',
  './js/ui.js', './js/director.js', './js/minigames.js', './js/prologue.js', './js/intro.js', './js/observer.js',
  './js/practice.js', './js/extras.js', './js/season.js', './js/family.js', './js/photo.js', './js/dogview.js',
  './js/life.js', './js/adventure.js', './js/more.js', './js/deep.js', './js/game.js',
]

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== FONT_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // 개발·테스트 페이지는 캐시하지 않는다
  if (url.origin === location.origin && /\/(test\.html|dev\/)/.test(url.pathname)) return

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONT_CACHE).then(async (c) => {
        const hit = await c.match(req)
        const net = fetch(req).then((r) => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r }).catch(() => hit)
        return hit || net
      })
    )
    return
  }
  if (url.origin !== location.origin) return

  // 네트워크 먼저, 실패하면 저장본 (저장본도 없는 페이지 이동은 게임 화면으로 대신)
  e.respondWith(
    fetch(req)
      .then((r) => {
        if (r && r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)) }
        return r
      })
      .catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? caches.match('./play/index.html') : Response.error()))
  )
})
