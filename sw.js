"use strict";

const CACHE_NAME = "asense-static-v30";
const STATIC_PATHS = [
  "/manifest.webmanifest",
  "/html/index.html",
  "/html/support.html",
  "/html/about.html",
  "/html/check.html",
  "/html/login.html",
  "/html/map.html",
  "/html/profile.html",
  "/html/register.html",
  "/html/report.html",
  "/html/low-cost-product.html",
  "/html/personalized-treatment.html",
  "/html/gis-data-map.html",
  "/css/style.css",
  "/script/auth.js",
  "/script/check.js",
  "/script/i18n-en.js",
  "/script/i18n.js",
  "/script/map.js",
  "/script/pwa.js",
  "/script/report.js",
  "/script/script.js",
  "/img/logo.png",
  "/img/logo-light.png",
  "/img/icon-192.png",
  "/img/icon-512.png",
  "/img/solution-capture.svg",
  "/img/solution-measure.svg",
  "/img/solution-recommend.svg",
];
const STATIC_PATH_SET = new Set(STATIC_PATHS);
const APP_DOCUMENTS = new Set([
  "/html/index.html",
  "/html/about.html",
  "/html/check.html",
  "/html/login.html",
  "/html/map.html",
  "/html/profile.html",
  "/html/register.html",
  "/html/report.html",
  "/html/low-cost-product.html",
  "/html/personalized-treatment.html",
  "/html/gis-data-map.html",
]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(
        STATIC_PATHS.map((path) => new Request(path, { cache: "reload" })),
      ))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names
          .filter((name) => name.startsWith("asense-static-") && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      ))
      .then(() => self.clients.claim()),
  );
});

function isApiRequest(pathname) {
  return pathname.startsWith("/api/")
    || /^\/(analyze|collect|explain|wells)(\/|$)/.test(pathname)
    || pathname === "/map/cells";
}

function resolveAppDocument(pathname) {
  if (pathname === "/" || pathname === "/html/" || pathname === "/html/support.html") {
    return "/html/index.html";
  }
  return pathname;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || isApiRequest(url.pathname)) return;

  if (request.mode === "navigate") {
    const targetPath = resolveAppDocument(url.pathname);
    if (targetPath !== url.pathname) {
      event.respondWith(Response.redirect(new URL(targetPath, self.location.origin).toString(), 302));
      return;
    }
    if (!APP_DOCUMENTS.has(url.pathname)) return;

    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          event.waitUntil(cache.put(url.pathname, response.clone()));
        }
        return response;
      } catch (error) {
        const cachedPage = await cache.match(url.pathname) || await cache.match("/html/index.html");
        if (cachedPage) return cachedPage;
        throw error;
      }
    })());
    return;
  }

  if (!STATIC_PATH_SET.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(url.pathname, response.clone()));
      return response;
    } catch (error) {
      const cachedAsset = await cache.match(url.pathname);
      if (cachedAsset) return cachedAsset;
      throw error;
    }
  })());
});
