import {createServer} from "node:http"
import {readFile} from "node:fs/promises"
import {extname,join,normalize} from "node:path"

const types = {
  ".html":"text/html",".js":"text/javascript",".css":"text/css",".wasm":"application/wasm",
  ".svg":"image/svg+xml",".png":"image/png",".woff2":"font/woff2",".webmanifest":"application/manifest+json",
}

export function serve(folder,port = 0) {
  const server = createServer(async (request,response) => {
    const {pathname} = new URL(request.url,"http://localhost")
    const name = pathname.endsWith("/") ? pathname+"index.html" : pathname
    try {
      const body = await readFile(join(folder,normalize(decodeURIComponent(name))))
      response.writeHead(200,{"Content-Type":types[extname(name)] ?? "text/plain; charset=utf-8","Cache-Control":"no-store"})
      response.end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  return new Promise(resolve => server.listen(port,"127.0.0.1",() => resolve({server,url:"http://127.0.0.1:"+server.address().port+"/"})))
}

if (import.meta.main) {
  const {url} = await serve(process.argv[2],Number(process.argv[3] ?? 0))
  console.log(url)
}
