const CACHE_NAME = "rabi-crop-doctor-v11";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./styles/app.css",
  "./styles/farmer.css",
  "./img/hero_rabi_banner.jpg",
  "./img/survey_empty_art.jpg",
  "./js/rabi_data.js",
  "./js/d3.min.js",
  "./js/pdi_chart.js",
  "./js/weather_risk.js",
  "./js/history_store.js",
  "./js/ai_vision.js",
  "./js/app.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (!event.request.url.startsWith(self.location.origin)) {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
