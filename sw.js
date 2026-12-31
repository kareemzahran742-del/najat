const CACHE = "najat-v36";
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
      .then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== "najat-audio-v1").map(key => caches.delete(key))))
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
  // ملف إصدار التطبيق لازم ييجي من الشبكة دايمًا، من غير كاش
  if (url.pathname.endsWith("/version.json")) return;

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

// تذكير الأذكار على الويب: المتصفح بيصحّي الـservice worker دوريًا لو الموقع
// مثبّت والإذن ممنوح. ده مش مضمون لو المتصفح مقفول خالص — التطبيق الأصلي
// هو اللي بيضمن الإشعار والتطبيق مقفول.
const DHIKR_TEXTS=[
  "سُبْحَانَ اللهِ وَبِحَمْدِهِ",
  "سُبْحَانَ اللهِ الْعَظِيمِ",
  "أَسْتَغْفِرُ اللهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ",
  "اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
  "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ",
  "حَسْبُنَا اللهُ وَنِعْمَ الْوَكِيلُ",
  "سُبْحَانَ اللهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللهُ، وَاللهُ أَكْبَرُ",
  "لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ"
];
self.addEventListener("periodicsync", event => {
  if (event.tag !== "adhkar") return;
  const hour = new Date().getHours();
  if (hour >= 23 || hour < 6) return; // ساعات الهدوء
  const text = DHIKR_TEXTS[Math.floor(Math.random() * DHIKR_TEXTS.length)];
  event.waitUntil(self.registration.showNotification("نجاة — ذكر", {
    body: text,
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    tag: "adhkar-reminder"
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    for (const client of list) { if ("focus" in client) return client.focus(); }
    return clients.openWindow("./");
  }));
});
