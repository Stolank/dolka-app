const prefix = "dolka-" + self.registration.scope + "-";
const version = prefix + "13";
const files = [
  "./",
  "./index.html",
  "./style.css",
  "./Manrope.ttf",
  "./core.js",
  "./foods.js",
  "./catalogue.js",
  "./measures.js",
  "./art.js",
  "./app.js",
  "./voice.js",
  "./reply.js",
  "./reply.mp3",
  "./mic.js",
  "./install.js",
  "./logo.svg",
  "./garden.svg",
  "./mobile.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./manifest.webmanifest",
];
async function prepare() {
  const cache = await caches.open(version);
  const urls = files.map((file) => new URL(file, self.registration.scope).href);
  const stored = new Set((await cache.keys()).map((request) => request.url));
  const missing = urls.filter((url) => !stored.has(url));
  if (missing.length) await cache.addAll(missing.map((url) => new Request(url, { cache: "reload" })));
}
// После полной загрузки новая версия доступна при следующем открытии,
// даже если старая вкладка ещё открыта. Текущую форму не перезагружаем.
self.addEventListener("install", (event) => event.waitUntil(prepare().then(() => self.skipWaiting())));
self.addEventListener("message", (event) => {
  if (event.data !== "check-offline" || !event.ports[0]) return;
  const report = (ready) => event.ports[0].postMessage(ready);
  event.waitUntil(
    prepare().then(
      () => report(true),
      () => report(false),
    ),
  );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith(prefix) && key !== version).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(self.registration.scope)) return;
  // Большой пакет нужен только при включении диктовки. Модель Vosk хранит в IndexedDB.
  if (event.request.url === new URL("vosk-0.0.8.js", self.registration.scope).href) {
    event.respondWith(
      (async () => {
        const cache = await caches.open("voice-" + self.registration.scope);
        const cached = await cache.match(event.request);
        if (cached) return cached;
        const response = await fetch(event.request);
        if (response.ok) await cache.put(event.request, response.clone());
        return response;
      })(),
    );
    return;
  }
  event.respondWith(
    caches
      .open(version)
      .then(
        async (cache) => (await cache.match(event.request, { ignoreSearch: true })) || fetch(event.request),
      ),
  );
});
