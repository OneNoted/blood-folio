const place = new URL("carried",import.meta.url).href

export async function leave(name,file) {
  const box = await caches.open("folio-carried")
  await box.put(place,new Response(file,{headers:{"X-Name":encodeURIComponent(name)}}))
}

export async function take() {
  try {
    const box = await caches.open("folio-carried")
    const found = await box.match(place)
    if (!found) return
    await box.delete(place)
    return {name:decodeURIComponent(found.headers.get("X-Name")),bytes:new Uint8Array(await found.arrayBuffer())}
  } catch {
    return
  }
}
