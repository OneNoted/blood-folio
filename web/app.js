import {scenarios} from "./scenario.js"
import {ruleDialog,decorateRules} from "./rules.js"
import {diagnose} from "./audit.js"
import {findDialog} from "./find.js"
import {formulaTools} from "./formulas.js"
import {rpc,download} from "./client.js"
import {Grid, $, node, address, cell, letters, parseLocation, point, prefix, selection, windowFor, within, ROWS, HEIGHT} from "./grid.js"
import {drawIcons} from "./icons.js"
import {details} from "./details.js"

drawIcons()
const grid = new Grid()
const sheet = $("sheet")
const formula = $("formula")
let view
let start = cell(1,1), end = start
let revision = 0, busy = false, editing = false, dirty = false
let clipboard, valuesOnly = false, dragging, resize
let noticeTimer, inspection, selectionId = 0

const current = () => view.sheets[view.window.tab]
const qualified = location => prefix(current().name)+location
const range = () => selection(start,end)
const active = () => grid.data.get(address(start))
const focus = () => sheet.focus({preventScroll:true})

const tools = formulaTools(() => ({
  revision, editing, address:view ? qualified(address(start)) : ""
}),begin,announce)

function announce(message) {
  $("notice").textContent = message
  $("notice").hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => $("notice").hidden = true,4200)
}

function togglePanel(show) {
  $("panel").hidden = !show
  $("inspector").setAttribute("aria-pressed",String(show))
}

function ask(title,initial="") {
  return new Promise(resolve => {
    const box = $("entry")
    $("question").textContent = title
    $("answer").value = initial
    $("answer").setAttribute("aria-label",title)
    box.returnValue = ""
    box.onclose = () => resolve(box.returnValue === "ok" ? $("answer").value.trim() : null)
    box.querySelector("form").onsubmit = e => { e.preventDefault(); box.close("ok") }
    box.showModal()
    $("answer").select()
  })
}

function confirmDelete(title) {
  return new Promise(resolve => {
    const box = $("confirm")
    $("confirm-title").textContent = title
    box.returnValue = ""
    box.onclose = () => resolve(box.returnValue === "ok")
    box.showModal()
  })
}

async function manageNames() {
  const box = $("names")
  const list = $("definitions")
  const target = qualified(range().name)
  $("name-this").textContent = "Name " + target
  list.replaceChildren(...view.names.map(d => new Option(d.name+"   ·   "+d.reference,d.name)))
  if (list.length) list.selectedIndex = 0
  else list.append(new Option("No names yet"))
  list.disabled = view.names.length===0
  for (const b of box.querySelectorAll(".actions button")) b.disabled = list.disabled
  box.returnValue = ""
  const choice = await new Promise(resolve => {
    box.onclose = () => resolve(box.returnValue)
    list.ondblclick = () => box.close("go")
    box.showModal()
  })
  const name = list.value
  if (choice==="go") await jump(name)
  if (choice==="new") {
    const next = await ask("Name this selection")
    if (!next) return
    if (findName(next)) throw new Error("Name already exists. Choose Use selection to move it.")
    await change("define",next,target)
  }
  if (choice==="replace") await change("define",name,target)
  if (choice==="rename") {
    const next = await ask("Rename “"+name+"”",name)
    if (next) await change("rename-name",name,next)
  }
  if (choice==="delete" && await confirmDelete("Delete name “"+name+"”?")) await change("undefine",name)
}

function findName(text) {
  return view.names.find(d => d.name.toUpperCase()===text.trim().toUpperCase())
}

async function review(tab) {
  if (editing) await commit()
  const point = await diagnose(revision,qualified(address(start)),tab)
  if (point) await jump(point)
  else focus()
}

async function arrange(op) {
  if (op === "study") {
    if (editing) await commit()
    const proposal = await scenarios(revision,qualified(address(start)),text =>
      !text || text.includes("!") || findName(text) ? text : qualified(text))
    if (proposal) await change("set",proposal.input,proposal.value)
    else focus()
    return
  }
  if (op === "validation") {
    const request = await ruleDialog(range().name,view.rules)
    if (request) await edit(request.op,request.spec,request.target)
    focus()
    return
  }
  if (op === "audit") return review(op)
  if (op === "names") return manageNames()
  const title = current().name
  const area = range()
  if (op === "rename" || op === "duplicate") {
    const other = await ask(op === "rename" ? "Rename sheet" : "Name the copy",op === "rename" ? title : title + " copy")
    if (other) await change(op,title,other,other,start)
  } else if (op === "remove") {
    if (await confirmDelete("Delete sheet “"+title+"”?")) await change(op,title,"","",cell(1,1))
  } else if (op === "sort") {
    const spec = await ask("Sort "+area.name+" by columns · e.g. A -D",letters(area.a.x))
    if (spec) await edit(op,spec)
  } else if (op.startsWith("delete-")) {
    const which = op==="delete-rows" ? "rows "+area.a.y+"–"+area.b.y : "columns "+letters(area.a.x)+"–"+letters(area.b.x)
    if (await confirmDelete("Delete entire "+which+"?")) await edit(op)
  } else if (op) await edit(op)
  focus()
}

async function action(task) {
  if (busy) return
  busy = true
  sheet.setAttribute("aria-busy","true")
  try {
    await task()
  } catch (err) {
    announce(err.message)
    if (err.message.includes("stale edit")) {
      editing = false
      await refresh().catch(() => {})
    }
  } finally {
    busy = false
    sheet.setAttribute("aria-busy","false")
  }
}

function inspect() {
  clearTimeout(inspection)
  const id = ++selectionId
  const area = range()
  inspection = setTimeout(async () => {
    try {
      const stats = await rpc("inspect",revision,qualified(area.name))
      if (id === selectionId) details(area,stats,grid,text => action(() => jump(text)),tab => action(() => review(tab)))
    } catch (err) {
      if (id === selectionId) $("details").textContent = err.message
    }
  },55)
}

function mark(scroll=false) {
  tools.dismiss()
  const area = range()
  grid.mark(start,area)
  $("address").value = area.name
  const item = active()
  formula.value = item?.input ?? ""
  formula.scrollLeft = 0
  $("tone").value = item?.style.tone ?? "plain"
  $("format").value = item?.style.format ?? "general"
  $("fill-down").disabled = area.height < 2
  $("fill-right").disabled = area.width < 2
  $("bar").classList.remove("editing")
  editing = false
  if (scroll) grid.cells.get(address(end))?.scrollIntoView({block:"nearest",inline:"nearest"})
  inspect()
}

function tabs() {
  const host = $("tabs")
  host.replaceChildren()
  view.sheets.forEach((s,i) => {
    const button = node("button",i===view.window.tab?"active":"",s.name)
    button.onclick = () => action(async () => {
      if (editing) await commit()
      await navigate(i,cell(1,1))
    })
    host.append(button)
  })
  host.querySelector(".active").scrollIntoView({block:"nearest",inline:"nearest"})
}

async function refresh(tabName=view ? current().name : "", anchor=start) {
  const location = (tabName ? prefix(tabName) : "") + windowFor(anchor)
  try {
    view = await rpc("view",revision,location)
  } catch (err) {
    if (err.message.includes("view too large")) {
      view = await rpc("view",revision,(tabName ? prefix(tabName) : "") + address(anchor))
      announce("Large cell contents, showing a single cell")
    } else if (tabName && err.message.includes("unknown sheet")) {
      start = end = cell(1,1)
      view = await rpc("view",revision,windowFor(start))
      sheet.scrollTo(0,0)
    } else throw err
  }
  revision = view.revision
  $("undo").disabled = !view.undo
  $("redo").disabled = !view.redo
  $("prev").disabled = view.window.top === 1
  $("next").disabled = view.window.bottom === ROWS
  grid.draw(view)
  decorateRules(view,grid,(p,value) => action(async () => {
    if (editing) await commit()
    await edit("choose",value,address(p))
    await navigate(view.window.tab,p)
  }))
  tabs()
  mark()
  $("state").textContent = "Ready · "+view.recalculated+" recalculated"
}

async function navigate(tab,a,b=a) {
  const previous = {start,end}
  start = a
  end = b
  if (view.window.tab !== tab || !within(view.window,start)) {
    try {
      await refresh(view.sheets[tab].name,start)
    } catch (err) {
      start = previous.start
      end = previous.end
      throw err
    }
    sheet.scrollTo(0,0)
  }
  mark(true)
  focus()
}

async function jump(text) {
  const named = findName(text)
  if (named?.reference==="#REF!") throw new Error("Use Named ranges to choose a new target for "+named.name)
  const target = parseLocation(named?.reference ?? text,view.sheets,view.window.tab)
  await navigate(target.tab,target.start,target.end)
  if (innerWidth<=780) togglePanel(false)
}

async function change(op,location="",payload="",tabName=current().name,anchor=start) {
  const result = await rpc(op,revision,location,payload)
  const next = op==="replace" ? result.revision : result
  if (op==="replace") announce("Changed "+result.report.changed+" cells")
  if (next!==revision) dirty = true
  if (tabName !== current().name) {
    start = end = anchor
    sheet.scrollTo(0,0)
  }
  revision = next
  await refresh(tabName,anchor)
  focus()
}

async function edit(op,data="",dest=range().name) {
  await change(op,qualified(dest),data)
}

async function move(dx,dy,extend=false) {
  const origin = extend ? end : start
  const p = cell(origin.x+dx,origin.y+dy)
  if (extend && !within(view.window,p)) {
    announce("Use the address box to select across windows")
    return
  }
  await navigate(view.window.tab,extend ? start : p,p)
}

function writing() {
  editing = true
  $("bar").classList.add("editing")
  tools.update()
}

function begin(initial) {
  formula.focus()
  if (initial !== undefined) formula.value = initial
  formula.setSelectionRange(formula.value.length,formula.value.length)
  writing()
}

async function commit(dx=0,dy=0) {
  if (editing && formula.value !== (active()?.input ?? "")) {
    try {
      await edit("set",formula.value,address(start))
    } catch (err) {
      formula.focus()
      throw err
    }
  } else { mark(); focus() }
  if (dx || dy) await move(dx,dy)
}

function copy() {
  const area = range()
  const text = grid.clipboard(area)
  clipboard = {text,location:qualified(area.name),revision}
  announce("Copied "+area.name)
  return text
}

async function paste(text,literal) {
  if (!literal && clipboard && clipboard.revision===revision && text===clipboard.text) {
    await edit("paste",clipboard.location,address(start))
  } else if (text) {
    await edit("literal",text,address(start))
  }
}

async function fill(down) {
  const {a,b} = range()
  const source = selection(a,down ? cell(b.x,a.y) : cell(a.x,b.y))
  await edit("fill",qualified(source.name))
}

async function save(type) {
  const s = current()
  if (type==="csv" && (!s.rows || !s.columns)) throw new Error("This sheet is empty")
  const where = type==="csv" ? qualified("A1:"+address(cell(s.columns,s.rows))) : ""
  const blob = await rpc(type,revision,where,"",true)
  download(blob,$("title").value,type)
  if (type==="folio") dirty = false
  announce("Downloaded "+type.toUpperCase()+" · revision "+revision)
}

async function openFile(file) {
  const type = file.name.split(".").pop().toLowerCase()
  if (!["xlsx","ods","folio","tsv","csv"].includes(type)) throw new Error("Choose a Folio, XLSX, ODS, CSV or TSV file")
  if (file.size>33554432) throw new Error("File exceeds 32 MiB")
  await change("open",type,file,"",cell(1,1))
  $("title").value = file.name.slice(0,-type.length-1)
  dirty = false
}

const commands = {
  find: async () => {
    const choice = await findDialog(revision,qualified("A1:XFD1048576"),qualified(range().name))
    if (choice?.address) await jump(choice.address)
    else if (choice) await change("replace",choice.mode,choice.payload)
    else focus()
  },
  undo: () => change("undo"),
  redo: () => change("redo"),
  copy: () => navigator.clipboard.writeText(copy()),
  paste: async () => paste(await navigator.clipboard.readText(),false),
  money: () => edit("style","money"),
  percent: () => edit("style","percent"),
  clear: () => edit("clear"),
  "fill-down": () => fill(true),
  "fill-right": () => fill(false),
  sum: async () => {
    const r = range()
    const dest = cell(r.a.x,r.b.y+1)
    if (dest.y===r.b.y || !within(view.window,dest)) throw new Error("Choose a range with space below it")
    if (grid.data.get(address(dest))?.input) throw new Error("Clear "+address(dest)+" before inserting a sum")
    await edit("set","=SUM("+r.name+")",address(dest))
    await navigate(view.window.tab,dest)
  },
  width: async () => {
    const width = current().widths.find(w=>w.column===start.x)?.chars ?? 13
    const input = await ask("Column width · 4–80, or 0 to reset",width)
    if (input) await edit("width",input)
  },
  add: async () => {
    const name = await ask("New sheet name","Sheet"+(view.sheets.length+1))
    if (name) await change("sheet","",name,name,cell(1,1))
  },
  new: async () => {
    const title = await ask("Name this workbook","Untitled")
    if (title) {
      await change("open","folio","","",cell(1,1))
      $("title").value = title
    }
  },
  open: () => $("file").click(),
  prev: () => navigate(view.window.tab,cell(start.x,view.window.top-HEIGHT)),
  next: () => navigate(view.window.tab,cell(start.x,view.window.bottom+1)),
  inspector: () => togglePanel($("panel").hidden),
  hide: () => togglePanel(false),
  help: () => $("guide").showModal(),
}

for (const [id,command] of Object.entries(commands)) {
  $(id).onclick = () => action(async () => {
    if (editing) await commit()
    await command()
  })
}
for (const id of ["format","tone"]) {
  $(id).onchange = e => {
    const spec = e.target.value
    action(async () => {
      if (editing) await commit()
      await edit("style",spec)
    })
  }
}
$("structure").onchange = e => {
  const op = e.target.value
  e.target.value = ""
  action(async () => {
    if (editing) await commit()
    await arrange(op)
  })
}
$("file").onchange = e => {
  const file = e.target.files[0]
  e.target.value = ""
  if (file) action(() => openFile(file))
}
$("save").onclick = () => menu($("save-menu").hidden)
function menu(open) {
  $("save-menu").hidden = !open
  $("save").setAttribute("aria-expanded",String(open))
}
document.addEventListener("pointerdown",e => { if (!e.target.closest(".menu-anchor")) menu(false) })
for (const b of document.querySelectorAll("[data-close]")) b.onclick = () => b.closest("dialog").close()
for (const b of document.querySelectorAll("[data-save]")) {
  b.onclick = () => action(async () => {
    menu(false)
    if (editing) await commit()
    await save(b.dataset.save)
  })
}

$("address").onfocus = () => $("address").select()
$("address").onkeydown = e => {
  if (e.key==="Enter") {
    const destination = e.target.value
    action(async () => {
      if (editing) await commit()
      await jump(destination)
    })
  }
  if (e.key==="Escape") { mark(); focus() }
}
formula.oninput = writing
formula.onkeydown = e => {
  if (tools.key(e)) return
  if (e.key==="Escape") { mark(); focus() }
  if (!e.isComposing && (e.key==="Tab" || (e.key==="Enter" && !e.altKey))) {
    e.preventDefault()
    const step = e.shiftKey ? -1 : 1
    action(() => e.key==="Tab" ? commit(step,0) : commit(0,step))
  }
}
$("apply").onclick = () => action(() => commit())
$("cancel").onclick = () => { mark(); focus() }
sheet.oncopy = e => {
  e.preventDefault()
  try { e.clipboardData.setData("text/plain",copy()) } catch (err) { announce(err.message) }
}
sheet.onpaste = e => {
  e.preventDefault()
  const text = e.clipboardData.getData("text/plain")
  action(() => paste(text,valuesOnly))
  valuesOnly = false
}
sheet.onkeydown = e => {
  if (busy || e.isComposing) return
  const meta = e.ctrlKey || e.metaKey
  const key = e.key.toLowerCase()
  if (meta) {
    if (key==="v") { valuesOnly = e.shiftKey; return }
    const shortcuts = {f:"find",z:e.shiftKey?"redo":"undo",y:"redo",d:"fill-down",r:"fill-right",g:"address",s:"save"}
    if (!shortcuts[key]) return
    e.preventDefault()
    if (key==="g") $("address").focus()
    else if (key==="s") action(() => save("folio"))
    else $(shortcuts[key]).click()
    return
  }
  const step = e.shiftKey ? -1 : 1
  const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],Enter:[0,step],Tab:[step,0]}
  if (directions[e.key]) {
    e.preventDefault()
    action(() => move(...directions[e.key],e.shiftKey && key.startsWith("arrow")))
  } else if (e.key==="Delete" || e.key==="Backspace") {
    e.preventDefault()
    action(() => edit("clear"))
  } else if (e.key==="F2") { e.preventDefault(); begin() }
  else if (e.key.length===1 && !e.altKey) { e.preventDefault(); begin(e.key) }
}

sheet.onpointerdown = e => {
  if (!view || busy || e.button!==0) return
  if (e.target.closest(".dropdown")) return
  const handle = e.target.closest(".resize")
  if (handle) {
    e.preventDefault()
    resize = {x:Number(handle.dataset.x),width:handle.parentNode.offsetWidth,left:e.clientX}
    return
  }
  const td = e.target.closest("td")
  if (!td) return
  e.preventDefault()
  const p = point(td)
  if (editing && e.altKey && formula.value.startsWith("=")) {
    tools.insert(address(p))
    return
  }
  if (editing) {
    action(async () => { await commit(); await navigate(view.window.tab,p) })
    return
  }
  focus()
  if (!e.shiftKey) start = p
  end = p
  dragging = e.pointerId
  mark()
}
document.addEventListener("pointermove",e => {
  if (resize) {
    const pixels = resize.width+e.clientX-resize.left
    resize.chars = Math.max(4,Math.min(80,Math.round((pixels-17)/7.5)))
    $("state").textContent = letters(resize.x)+" · "+resize.chars+" characters"
  }
  if (dragging !== e.pointerId) return
  const td = document.elementFromPoint(e.clientX,e.clientY)?.closest("td")
  if (!td) return
  const p = point(td)
  if (end.x!==p.x || end.y!==p.y) { end = p; mark() }
})
document.addEventListener("pointerup",() => {
  dragging = undefined
  const size = resize
  resize = undefined
  if (size?.chars) action(() => edit("width",String(size.chars),letters(size.x)+"1"))
})
document.addEventListener("pointercancel",() => { dragging = resize = undefined })
sheet.ondblclick = e => { if (e.target.closest("td")) begin() }
document.addEventListener("keydown",e => { if (e.key==="Escape") menu(false) })
window.addEventListener("beforeunload",e => {
  if (dirty || editing) { e.preventDefault(); e.returnValue = true }
})
togglePanel(innerWidth>780)
action(async () => {
  const config = await (await fetch("/start.json")).json()
  await refresh("",start)
  if (revision===0) {
    $("title").value = config.title
    if (innerWidth>1000) {
      const target = parseLocation(config.selection,view.sheets,0)
      start = target.start
      end = target.end
      mark()
    }
  }
  focus()
})
