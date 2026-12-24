import {spawn} from "node:child_process"
import {once} from "node:events"
import {mkdtemp, mkdir, rm, writeFile, readFile} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join,resolve} from "node:path"
import assert from "node:assert/strict"
import {setTimeout as delay} from "node:timers/promises"
import {serve} from "./serve.mjs"

const profile = await mkdtemp(join(tmpdir(),"folio-"))
const {server,url} = await serve(process.argv[2])
const browserArgs = [
  "--headless","--disable-gpu","--disable-background-networking","--disable-sync",
  "--disable-default-apps","--disable-extensions","--disable-background-timer-throttling","--disable-renderer-backgrounding","--no-first-run",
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

async function click(selector,count=1,modifiers=0) {
  const rect = await evaluate("document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect().toJSON()")
  const position = {x:rect.x+rect.width/2,y:rect.y+rect.height/2,button:"left",clickCount:count,modifiers}
  await call("Input.dispatchMouseEvent",{type:"mousePressed",...position})
  await call("Input.dispatchMouseEvent",{type:"mouseReleased",...position})
}

async function key(key,modifiers=0) {
  await call("Input.dispatchKeyEvent",{type:"keyDown",key,modifiers})
  await call("Input.dispatchKeyEvent",{type:"keyUp",key,modifiers})
}

const idle = "document.querySelector('#sheet').ariaBusy==='false'"

async function jump(location) {
  await waitFor(idle)
  await evaluate("document.getElementById('address').focus()")
  await call("Input.insertText",{text:location})
  await key("Enter")
  await waitFor("document.activeElement.id==='sheet' && document.getElementById('address').value==="+JSON.stringify(location)+" && "+idle)
}

async function edit(text) {
  await key("F2")
  await evaluate("document.getElementById('formula').select()")
  await call("Input.insertText",{text})
  await key("Enter")
}

async function arrange(op,answer) {
  await evaluate("document.querySelector('#structure').value='"+op+"'; document.querySelector('#structure').dispatchEvent(new Event('change'))")
  if (answer !== undefined) {
    await waitFor("document.querySelector('#entry').open")
    await call("Input.insertText",{text:answer})
    await click("#entry .primary")
  }
}

async function choose(file) {
  const {root} = await call("DOM.getDocument")
  const {nodeId} = await call("DOM.querySelector",{nodeId:root.nodeId,selector:"#file"})
  await call("DOM.setFileInputFiles",{nodeId,files:[file]})
}

async function saved(name) {
  for (let i=0;i<60;i++) {
    try { return await readFile(name) }
    catch (err) {
      if (err.code!=="ENOENT") throw err
      await delay(50)
    }
  }
  throw new Error("Missing browser download")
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
      } else if (message.method==="Page.javascriptDialogOpening") call("Page.handleJavaScriptDialog",{accept:true})
    }
  })
  const {targetInfos} = await call("Target.getTargets")
  const targetId = targetInfos.find(t=>t.type==="page").targetId
  sessionId = (await call("Target.attachToTarget",{targetId,flatten:true})).sessionId
  await call("Runtime.enable")
  await call("Page.enable")
  await dimensions(1360,820)
  await call("Page.navigate",{url})
  await waitFor("document.querySelector('#open')?.disabled===false")
  const net = "document.querySelector('.editions [data-at=G14]').textContent"
  await click("#more")
  await waitFor(net+"==='$4,039.60'")
  await click(".editions [data-at=G2]")
  await waitFor("document.querySelectorAll('#story .from').length===2")
  await click("#reset")
  await waitFor(net+"==='$3,922.30'")
  await evaluate("document.querySelector('#use').click()")
  await waitFor("document.querySelector('.rates [data-at=B5]').textContent==='$4.93'")
  await evaluate("document.querySelector('#carry').click()")
  await waitFor("location.pathname.endsWith('/editor/') && document.querySelector('#cell-G2')?.textContent==='$600.35'")
  await call("Page.navigate",{url})
  await waitFor("document.querySelector('#open')?.disabled===false")
  await choose(resolve("examples/workshops.xlsx"))
  await waitFor("location.pathname.endsWith('/editor/') && document.querySelector('#losses')?.open")
  assert.equal(await evaluate("document.querySelectorAll('#missing li').length"),4)
  await capture("missing.png")
  await click("#losses .primary")
  assert.equal(await evaluate("document.querySelector('#cell-F9').textContent"),"$2,350.00")
  await jump("D6")
  await edit("20")
  await waitFor("document.querySelector('#cell-F10').textContent==='$960.00'")
  await jump("C:C")
  await jump("H1")
  await edit("="+"IF(TRUE,".repeat(60)+"7"+")".repeat(60))
  await waitFor("document.querySelector('#cell-H1').textContent==='7'")
  await call("Page.navigate",{url:url+"editor/"})
  await waitFor("document.querySelector('#details h2')?.textContent==='$3,922.30'")
  await capture("editor.png")
  assert.equal(await evaluate("document.querySelectorAll('#details .bars button').length"),12)
  await click(".chart-options button:last-child")
  assert.equal(await evaluate("document.querySelectorAll('.bin').length"),3)
  await jump("E2:F13")
  await waitFor("document.querySelectorAll('.scatter circle').length===12")
  await waitFor("document.querySelector('.trend')")
  await capture("fit.png")
  await evaluate("document.querySelector('.scatter circle').dispatchEvent(new MouseEvent('click'))")
  await waitFor("document.querySelector('#address').value==='E2'")
  await jump("F2")
  await arrange("study")
  await waitFor("document.querySelector('#study').open")
  await evaluate("for (const [id,val] of Object.entries({'row-ref':'D2','goal-value':'450','row-first':'50','row-last':'150'})) document.getElementById(id).value=val")
  await click("#study-calc")
  await waitFor("document.querySelector('#study-info').textContent.includes('Matched')")
  await click("#study-apply")
  await waitFor("document.querySelector('#cell-D2').textContent==='100'")
  await click("#undo")
  await waitFor("document.querySelector('#cell-D2').textContent==='155'")
  await jump("G2")
  await arrange("study")
  await waitFor("document.querySelector('#study').open")
  await evaluate("for (const [id,val] of Object.entries({'study-mode':'pair','row-ref':'D2','row-first':'110','row-last':'170','col-ref':'Rates!B5','col-first':'4','col-last':'6'})) document.getElementById(id).value=val")
  await click("#study-calc")
  await waitFor("document.querySelectorAll('#study-result td').length===25")
  await capture("study.png")
  await click("#study [data-close]")
  await jump("B20")
  await key("F2")
  await call("Input.insertText",{text:"=su"})
  await waitFor("document.querySelector('#completion-0 strong')?.textContent==='SUM('")
  await capture("suggestions.png")
  await key("Tab")
  await waitFor("document.querySelector('.signature b')?.textContent==='number'")
  await click("#cell-B2",1,1)
  await waitFor("document.querySelector('#formula').value==='=SUM(B2'")
  await key("F4")
  await waitFor("document.querySelector('#formula').value==='=SUM($B$2'")
  await call("Input.insertText",{text:",1)"})
  await key("F9")
  await waitFor("document.querySelector('.preview-value')?.textContent==='181'")
  assert.equal(await evaluate("document.querySelector('#cell-B20').textContent"),"")
  await click("#cancel")
  await click("#fx")
  await waitFor("document.querySelector('#library').open")
  await call("Input.insertText",{text:"percentile"})
  await key("Enter")
  await waitFor("document.querySelector('#formula').value==='=PERCENTILE('")
  await click("#cancel")
  await key("f",2)
  await waitFor("document.querySelector('#search').open")
  await call("Input.insertText",{text:"Ferry"})
  await key("Enter")
  await waitFor("document.querySelector('.hit strong')?.textContent==='Editions!A2'")
  await click("#replacement")
  await call("Input.insertText",{text:"train"})
  await click("#review")
  await waitFor("document.querySelector('.sample ins')?.textContent==='Night train'")
  await capture("replace.png")
  await click("#replace-all")
  await waitFor("document.querySelector('#cell-A2').textContent==='Night train'")
  await click("#undo")
  await waitFor("document.querySelector('#cell-A2').textContent==='Night ferry'")
  await click("#cell-D2")
  await key("1")
  await call("Input.insertText",{text:"20"})
  await key("Enter")
  await waitFor("document.querySelector('#cell-G2')?.textContent==='$376.20'")
  await click("#undo")
  await waitFor("document.querySelector('#cell-G2')?.textContent==='$533.70'")
  await click("#redo")
  await waitFor("document.querySelector('#cell-G2')?.textContent==='$376.20'")
  await click("#cell-G2")
  await waitFor("document.querySelector('#details .link')?.textContent.includes('F2')")
  await click("#details .diagnose")
  await waitFor("document.querySelector('#diagnostics').open && document.querySelectorAll('.step').length>5")
  await click("[data-check='audit']")
  await waitFor("document.querySelector('#diagnostic-caption').textContent.includes('0 errors')")
  await click("[data-check='profile']")
  await waitFor("document.querySelector('.profile-row meter')?.value>0")
  await click("[data-mode='workbook']")
  await waitFor("document.querySelector('#diagnostic-body').textContent.includes('Full workbook')")
  await click(".profile-options input")
  await call("Input.insertText",{text:"17"})
  await evaluate("document.querySelector('.profile-options').requestSubmit()")
  await waitFor("document.querySelector('#diagnostic-body').textContent.includes('to 17 in a temporary copy')")
  await click("[data-check='impact']")
  await waitFor("document.querySelector('#diagnostic-body .step button:last-child')")
  await click("#diagnostic-body .step button:last-child")
  await waitFor("document.querySelector('.sequence')")
  await click("#diagnostics [data-close]")
  await waitFor("document.querySelector('#sheet').ariaBusy==='false'")
  await click("#details .link")
  await waitFor("document.querySelector('#address').value==='F2'")
  await click("#tabs button:last-child")
  await waitFor("document.querySelector('#cell-A1')?.textContent==='Print settings'")
  await click("#cell-B5")
  await edit("5")
  await waitFor("document.querySelector('#cell-B5')?.textContent==='$5.00'")
  await click("#tabs button")
  await waitFor("document.querySelector('#cell-G2')?.textContent==='$436.20'")
  await jump("B20")
  await edit("=B2*2")
  await waitFor("document.querySelector('#cell-B20').textContent==='360'")
  await jump("B20:B22")
  await click("#fill-down")
  await waitFor("document.querySelector('#cell-B22').textContent==='180'")
  await click("#money")
  await waitFor("document.querySelector('#cell-B22').textContent==='$180.00'")
  await click("#sum")
  await waitFor("document.querySelector('#cell-B23').textContent==='820'")
  await edit("=bad(")
  await waitFor("document.querySelector('#notice:not([hidden])')?.textContent.includes('expected a value')")
  assert.equal(await evaluate("document.querySelector('#cell-B23').textContent"),"820")
  await key("Escape")
  await jump("XFD1048576")
  await edit("=B23")
  await waitFor("document.querySelector('#cell-XFD1048576')?.textContent==='820'")
  await jump("A1")
  await call("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:profile})
  for (const ext of ["xlsx","ods"]) {
    await click("#save")
    await click("[data-save="+ext+"]")
    const filename = join(profile,"Harbor editions."+ext)
    const bytes = await saved(filename)
    assert.equal(bytes.subarray(0,2).toString(),"PK")
    await click("#new")
    await waitFor("document.querySelector('#entry').open")
    await click("#entry .primary")
    await waitFor("document.querySelector('#cell-A1')?.textContent===''")
    await choose(filename)
    await waitFor("document.querySelector('#cell-B22')?.textContent==='$180.00'")
    await waitFor("document.querySelector('#cell-G2')?.textContent==='$436.20'")
    await jump("XFD1048576")
    await waitFor("document.querySelector('#cell-XFD1048576')?.textContent==='820'")
    await jump("A1")
  }
  await jump("B20")
  await evaluate("window.transfer = new DataTransfer(); document.querySelector('#sheet').dispatchEvent(new ClipboardEvent('copy',{clipboardData:transfer,cancelable:true}))")
  await jump("C20")
  await evaluate("document.querySelector('#sheet').dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,cancelable:true}))")
  await waitFor("document.querySelector('#formula').value==='=C2*2'")
  await jump("C21")
  await evaluate("transfer.setData('text/plain','=2+4'); document.querySelector('#sheet').dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,cancelable:true}))")
  await waitFor("document.querySelector('#cell-C21')?.textContent==='=2+4'")
  await jump("A1")
  await jump("A2:H13")
  await arrange("sort","-G")
  await waitFor("document.querySelector('#cell-A2').textContent==='Blue hour'")
  await jump("A2")
  await arrange("insert-rows")
  await waitFor("document.querySelector('#notice').textContent.includes('off the grid')")
  await jump("XFD1048576")
  await key("Delete")
  await waitFor("document.querySelector('#cell-XFD1048576').textContent===''")
  await jump("A2")
  await arrange("insert-rows")
  await waitFor("document.querySelector('#cell-A3').textContent==='Blue hour'")
  await arrange("delete-rows")
  await waitFor("document.querySelector('#confirm').open")
  await click("#confirm .primary")
  await waitFor("document.querySelector('#cell-A2').textContent==='Blue hour'")
  await arrange("duplicate","Test sheet")
  await waitFor("document.querySelector('#tabs .active').textContent==='Test sheet'")
  await arrange("rename","April")
  await waitFor("document.querySelector('#tabs .active').textContent==='April'")
  await arrange("remove")
  await waitFor("document.querySelector('#confirm').open")
  await click("#confirm .primary")
  await waitFor("document.querySelectorAll('#tabs button').length===2")
  await jump("B2:B5")
  await arrange("names")
  await waitFor("document.querySelector('#names').open")
  await click("#name-this")
  await waitFor("document.querySelector('#entry').open")
  await call("Input.insertText",{text:"Stock"})
  await click("#entry .primary")
  await waitFor("document.activeElement.id==='sheet' && document.querySelector('#sheet').ariaBusy==='false'")
  await jump("J16")
  await edit("=SUM(Stock)")
  await waitFor("document.querySelector('#cell-J16').textContent.match(/^[0-9]+$/)")
  await arrange("names")
  await waitFor("document.querySelector('#names').open")
  await click('#names [value="rename"]')
  await waitFor("document.querySelector('#entry').open")
  await call("Input.insertText",{text:"Printed"})
  await click("#entry .primary")
  await waitFor("document.activeElement.id==='sheet' && document.querySelector('#sheet').ariaBusy==='false'")
  await jump("J16")
  await waitFor("document.querySelector('#formula').value==='=SUM(Printed)'")
  await evaluate("document.getElementById('address').focus()")
  await call("Input.insertText",{text:"printed"})
  await key("Enter")
  await waitFor("document.querySelector('#address').value==='B2:B5'")
  await jump("A1")
  await jump("B22:B24")
  await arrange("validation")
  await waitFor("document.querySelector('#validation').open")
  await click("#choices")
  await call("Input.insertText",{text:"Amber,Blue,007,=3+4"})
  await click("#save-rule")
  await waitFor("document.querySelector('#cell-B24 .dropdown')")
  await evaluate("const dropdown = document.querySelector('#cell-B24 .dropdown'); dropdown.focus(); dropdown.value='=3+4'; dropdown.dispatchEvent(new Event('change'))")
  await waitFor("document.querySelector('#cell-B24 span')?.textContent==='=3+4'")
  await waitFor("document.querySelector('#address').value==='B24'")
  await edit("Unknown")
  await waitFor("document.querySelector('#notice').textContent.includes('breaks its rule')")
  await click("#cancel")
  await click("#undo")
  await waitFor("!document.querySelector('#cell-B24 span')")
  await click("#undo")
  await waitFor("!document.querySelector('#cell-B24 .dropdown')")
  await jump("A1")
  await dimensions(390,750)
  await evaluate("document.querySelector('#hide').click()")
  await evaluate("document.querySelector('#notice').hidden=true")
  await capture("mobile.png")
  assert.equal(await evaluate("document.documentElement.scrollWidth"),390)
  await evaluate("navigator.serviceWorker.ready.then(() => true)")
  server.close()
  server.closeAllConnections()
  await call("Page.navigate",{url})
  await waitFor("document.querySelector('#open')?.disabled===false")
  assert.equal(await evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth"),0)
  await call("Page.navigate",{url:url+"editor/"})
  await waitFor("document.querySelector('#cell-G14')?.textContent==='$3,922.30'")
  assert.deepEqual(failures,[])
  console.log("Live sheet, handover, editor chart, keyboard edits, history, linked sheets, fill, formatting, grid edge, failed edits, XLSX and ODS downloads and work without a server passed.")
} finally {
  await stop(chromium,"SIGTERM")
  server.close()
  await rm(profile,{recursive:true,force:true,maxRetries:3})
}
