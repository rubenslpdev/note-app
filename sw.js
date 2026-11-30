const CACHE_NAME = "note-app-v19";

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/app.js",
  "./js/notesRepository.js",
  "./js/notesService.js",
  "./js/ui.js",
  "./assets/fonts/bodoni-moda-italic.woff2",
  "./assets/fonts/dm-mono-regular.woff2",
  "./assets/fonts/inter-regular.woff2",
  "./assets/icons/Android_icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/back.svg",
  "./assets/icons/delete.svg",
  "./assets/icons/edit.svg",
  "./assets/icons/pin.svg",
  "./assets/icons/save.svg",
  "./assets/icons/search.svg",
  "./assets/icons/share.svg",
  "./assets/icons/unpin.svg",
  "./assets/imgs/empty_space-hero.svg",
  "./assets/imgs/new_entry-icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match("./index.html"))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
    )
  );
});
