const store = "folio-{{version}}"
const files = "{{files}}".split(" ")

self.addEventListener("install",event => {
  event.waitUntil(caches.open(store).then(cache => cache.addAll(["./",...files].map(file => new Request(file,{cache:"no-cache"})))))
  self.skipWaiting()
})

self.addEventListener("activate",event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith("folio-") && name!==store && name!=="folio-carried")
    .map(name => caches.delete(name)))))
  self.clients.claim()
})

self.addEventListener("fetch",event => {
  if (event.request.method!=="GET") return
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(store)
    return await cache.match(event.request,{ignoreSearch:true}) ?? Response.error()
  }))
})
