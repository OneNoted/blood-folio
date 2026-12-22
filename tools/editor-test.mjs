import {spawn} from "node:child_process"
import {once} from "node:events"
import {mkdtemp, mkdir, rm, writeFile, readFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join, resolve} from "node:path"
import {createInterface} from "node:readline"
import assert from "node:assert/strict"
import {setTimeout as delay} from "node:timers/promises"

const profile = await mkdtemp(join(tmpdir(),"folio-"))
const server = spawn("python",["tools/editor.py"],{stdio:["ignore","pipe","inherit"]})
const output = createInterface({input:server.stdout})
const browserArgs = [
  "--headless","--disable-gpu","--disable-background-networking","--disable-sync",
  "--disable-default-apps","--disable-extensions","--no-first-run",
  "--no-default-browser-check","--renderer-process-limit=1","--remote-debugging-pipe",
  "--user-data-dir="+profile,"about:blank",
]
let chromium
const pending = new Map()
const failures = []
let id = 0, sessionId

function call(method,params={},session=sessionId) {
  return new Promise((resolve,reject) => {
    const n = ++id
    const timeout = setTimeout(() => reject(new Error("Timeout in "+method)),10000)
    pending.set(n,result => {
      clearTimeout(timeout)
      if (result.error) reject(new Error(result.error.message))
      else resolve(result.result)
    })
    chromium.stdio[3].write(JSON.stringify({id:n,method,params,sessionId:session})+"\0")
  })
}

async function evaluate(expression) {
  const {result,exceptionDetails} = await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true})
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text)
  return result.value
}

async function waitFor(expression) {
  for (let i=0;i<80;i++) {
    if (await evaluate(expression)) return
    await delay(50)
  }
  const notice = await evaluate("document.getElementById('notice')?.textContent")
  throw new Error("Missing "+expression+" · "+notice+" · "+failures.join(" "))
}

async function capture(file) {
  const image = await call("Page.captureScreenshot",{format:"png"})
  await mkdir("build",{recursive:true})
  await writeFile("build/"+file,Buffer.from(image.data,"base64"))
}

async function dimensions(width,height) {
  await call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false})
}

async function click(selector,count=1) {
  const rect = await evaluate("document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect().toJSON()")
  const position = {x:rect.x+rect.width/2,y:rect.y+rect.height/2,button:"left",clickCount:count}
  await call("Input.dispatchMouseEvent",{type:"mousePressed",...position})
  await call("Input.dispatchMouseEvent",{type:"mouseReleased",...position})
}

async function key(key,modifiers=0) {
  await call("Input.dispatchKeyEvent",{type:"keyDown",key,modifiers})
  await call("Input.dispatchKeyEvent",{type:"keyUp",key,modifiers})
}

async function stop(proc,signal) {
  if (!proc || proc.exitCode!==null || proc.signalCode) return
  const exit = once(proc,"exit")
  proc.kill(signal)
  const timer = setTimeout(() => proc.kill("SIGKILL"),3000)
  await exit
  clearTimeout(timer)
}

try {
  const [url] = await once(output,"line")
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/$/)
  chromium = spawn(process.env.CHROMIUM || "chromium",browserArgs,{stdio:["ignore","ignore","pipe","pipe","pipe"]})
  chromium.stderr.on("data",b=>{if(process.env.VERBOSE) process.stderr.write(b)})
  let text = ""
  chromium.stdio[4].setEncoding("utf8")
  chromium.stdio[4].on("data",chunk => {
    text += chunk
    while (text.includes("\0")) {
      const index = text.indexOf("\0")
      const message = JSON.parse(text.slice(0,index))
      text = text.slice(index+1)
      if (message.id !== undefined) {
        pending.get(message.id)?.(message)
        pending.delete(message.id)
      } else if (message.method==="Runtime.exceptionThrown") {
        failures.push(message.params.exceptionDetails.exception?.description)
      }
    }
  })
  const {targetInfos} = await call("Target.getTargets")
  const targetId = targetInfos.find(t=>t.type==="page").targetId
  sessionId = (await call("Target.attachToTarget",{targetId,flatten:true})).sessionId
  await call("Runtime.enable")
  await call("Page.enable")
  await dimensions(1360,820)
  await call("Page.navigate",{url})
  await waitFor("document.querySelector('#details h2')?.textContent==='$3,922.30'")
  await capture("editor.png")
  assert.equal(await evaluate("document.querySelectorAll('#details .bars button').length"),12)
  await click("#cell-D2")
  await key("1")
  await call("Input.insertText",{text:"20"})
  await key("Enter")
  await waitFor("document.querySelector('#cell-G2')?.textContent==='$376.20'")
  await click("#undo")
  await waitFor("document.querySelector('#cell-G2')?.textContent==='$533.70'")
  await click("#redo")
  await waitFor("document.querySelector('#cell-G2')?.textContent==='$376.20'")
  await dimensions(390,750)
  await evaluate("document.querySelector('#hide').click()")
  await capture("mobile.png")
  assert.equal(await evaluate("document.documentElement.scrollWidth"),390)
  assert.deepEqual(failures,[])
  console.log("The editor opened, rendered a selection chart, edited the grid and traversed history.")
} finally {
  await stop(chromium,"SIGTERM")
  await stop(server,"SIGINT")
  await rm(profile,{recursive:true,force:true,maxRetries:3})
}
