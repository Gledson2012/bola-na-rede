/*
 * Service worker único do app.
 *
 * Responsabilidades:
 * 1. Push e clique em notificação (já existia).
 * 2. Cache de assets imutáveis do Next (`/_next/static/*` e imagens), que têm
 *    hash no nome e nunca mudam dentro de um deploy.
 * 3. Fallback offline: se a navegação falhar por falta de rede, mostra
 *    `/offline.html` em vez do erro nativo do WebView.
 *
 * HTML/API não são cacheados: um deploy novo precisa buscar o HTML novo, que
 * referencia os chunks novos. Só os arquivos com hash são servidos do cache.
 */

const VERSION = "3"
const STATIC_CACHE = `bnr-static-${VERSION}`
const OFFLINE_CACHE = `bnr-offline-${VERSION}`
const API_CACHE = "bnr-api-cache"
const OFFLINE_URL = "/offline.html"
const MAX_STATIC_ENTRIES = 120
const MAX_API_ENTRIES = 60

/**
 * Só respostas públicas e não personalizadas entram no cache de API.
 *
 * A versão anterior guardava todo GET /api/*, incluindo /api/auth/*: depois de
 * um logout, o service worker podia servir a resposta antiga (com dados do
 * usuário anterior) e o cache crescia sem limite.
 */
function isCacheableApiRequest(request, url) {
  if (request.cache === "no-store") return false
  return (
    url.pathname.startsWith("/api/proxy/") ||
    url.pathname === "/api/noticias" ||
    url.pathname === "/api/analise"
  )
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== OFFLINE_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys()
  if (keys.length <= maxEntries) return
  await Promise.all(
    keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key))
  )
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE)
  const cached = await cache.match(request)
  if (cached) return cached

  const response = await fetch(request)
  if (response.ok) {
    cache
      .put(request, response.clone())
      .then(() => trimCache(cache, MAX_STATIC_ENTRIES))
      .catch(() => undefined)
  }
  return response
}

async function networkFirstNavigation(request) {
  try {
    return await fetch(request)
  } catch {
    const cache = await caches.open(OFFLINE_CACHE)
    const offline = await cache.match(OFFLINE_URL)
    if (offline) return offline

    return new Response("Sem conexão com a internet.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request))
    return
  }

  const isImmutableAsset =
    url.pathname.startsWith("/_next/static/") ||
    /\.(?:png|jpe?g|gif|svg|ico|webp|woff2?)$/i.test(url.pathname)

  if (isImmutableAsset) {
    event.respondWith(
      cacheFirst(request).catch(() => new Response("", { status: 504 }))
    )
    return
  }

  // Cache de respostas públicas da API para uso offline
  // (stale-while-revalidate). Rotas de autenticação/push ficam de fora.
  if (url.pathname.startsWith("/api/")) {
    if (!isCacheableApiRequest(request, url)) return

    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              cache
                .put(request, response.clone())
                .then(() => trimCache(cache, MAX_API_ENTRIES))
                .catch(() => undefined)
            }
            return response
          })
          .catch(
            () =>
              cached ||
              new Response("{}", {
                status: 503,
                headers: { "Content-Type": "application/json" },
              })
          )
        return cached || fetchPromise
      })
    )
  }
})

self.addEventListener("push", (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = {
      title: "Bola na Rede",
      body: event.data?.text() || "Novo alerta de futebol.",
    }
  }

  const title = payload.title || "Bola na Rede"
  const options = {
    body: payload.body || "Há uma atualização em uma partida ao vivo.",
    icon: payload.icon || "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: payload.url || "/jogos", ...(payload.data || {}) },
    tag: payload.tag || "bola-na-rede-live",
    renotify: true,
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()

  // Nunca navega para fora da origem do app, mesmo que o payload do push
  // traga uma URL absoluta inesperada.
  const requested = event.notification.data?.url || "/jogos"
  const targetUrl = new URL(requested, self.location.origin)
  if (targetUrl.origin !== self.location.origin) {
    targetUrl.href = new URL("/jogos", self.location.origin).href
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const existing = clients.find(
          (client) => new URL(client.url).origin === self.location.origin
        )
        if (existing) {
          existing.navigate(targetUrl.href)
          return existing.focus()
        }
        return self.clients.openWindow(targetUrl.href)
      })
  )
})
