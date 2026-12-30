const CACHE = "najat-v32";
// قشرة التطبيق بس — نص الصفحات والسور بيتخزن وقت ما تفتحها،
// فالتثبيت الأول بقى خفيف بدل ما ينزّل ١.٦ ميجا قبل ما يشتغل.
const APP_SHELL = [
  "./",
  "./index.html",
  "./meta.json",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./privacy.html"
];
// النص الكامل بيتخزن في الخلفية عشان البحث في الآيات يشتغل أوفلاين،
// من غير ما الصفحة تفك ١.٤ ميجا في أول فتحة.
const BACKGROUND = ["./quran.json", "./audio/adhan.mp3"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
      .then(() => caches.open(CACHE))
      .then(cache => Promise.all(BACKGROUND.map(url => cache.match(url).then(hit => hit ? null : cache.add(url).catch(() => {})))))
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(response => {
        if (url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put("./index.html", copy));
        }
        return response;
      }).catch(() => caches.match("./index.html").then(cached => cached || caches.match("./")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy));
      }
      return response;
    }))
  );
});
