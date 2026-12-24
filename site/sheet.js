const $ = id => document.getElementById(id)
const windows = {Rates:"A1:C7",Editions:"A1:H18"}
const hues = ["#c2571a","#2b63c9","#8a3fb0","#8a6a00","#b3325b"]
const still = matchMedia("(prefers-reduced-motion: reduce)")

export const dollars = new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"})

export class Sheet {
  #folio
  #tds = new Map()
  #cells = new Map()
  #chosen = "Rates!B5"
  #marked = []
  #original
  #changed

  constructor(folio,changed) {
    this.#folio = folio
    this.#original = folio.save("folio")
    this.#changed = changed
    for (const td of document.querySelectorAll(".rates [data-at], .editions [data-at]")) {
      this.#tds.set(td.closest("table").dataset.sheet+"!"+td.dataset.at,td)
    }
    this.#read()
    for (const id of this.#tds.keys()) this.#describe(id)
    this.choose(this.#chosen)
    this.#listen()
  }

  get book() { return this.#folio }

  number(id) { return Number(this.#cells.get(id)?.text) }

  label(id) { return this.#cells.get(id)?.label ?? "" }

  title(id) {
    const [sheet,at] = id.split("!")
    const column = at.replace(/\d+/,""), row = Number(at.replace(/\D+/,""))
    if (sheet==="Rates" || row>14) return this.label(sheet+"!A"+row)
    return row===1 || column==="A" ? "" : this.label(sheet+"!A"+row)+", "+this.label(sheet+"!"+column+"1").toLowerCase()
  }

  set(id,input) {
    try {
      this.#folio.ask({ask:"edit",edit:{do:"set",cell:id,input}})
    } catch (error) {
      this.#say(error.message,true)
      return false
    }
    this.#show(this.#read(),id)
    return true
  }

  reset() {
    this.#folio.open("folio",this.#original)
    this.#show(this.#read(),this.#chosen)
    $("reset").hidden = true
  }

  choose(id,focus = false) {
    if (!this.#tds.has(id)) return
    this.#tds.get(this.#chosen).tabIndex = -1
    this.#chosen = id
    const td = this.#tds.get(id)
    td.tabIndex = 0
    if (focus) td.focus({preventScroll:innerWidth>1200})
    this.#mark()
  }

  #read() {
    const changed = []
    for (const [sheet,range] of Object.entries(windows)) {
      const {view} = this.#folio.ask({ask:"view",range:sheet+"!"+range})
      const fresh = new Map(view.cells.map(cell => [sheet+"!"+cell.address,cell]))
      for (const id of this.#tds.keys()) {
        if (!id.startsWith(sheet)) continue
        const cell = fresh.get(id)
        if ((cell?.label ?? "")!==(this.#cells.get(id)?.label ?? "")) changed.push(id)
        if (cell) this.#cells.set(id,cell)
        else this.#cells.delete(id)
      }
    }
    return changed
  }

  #describe(id) {
    const td = this.#tds.get(id), cell = this.#cells.get(id)
    td.setAttribute("role","gridcell")
    td.tabIndex = -1
    const title = this.title(id)
    td.setAttribute("aria-label",[id.split("!")[1],title,title===cell?.label ? "" : cell?.label].filter(Boolean).join(", "))
  }

  #show(changed,cause) {
    const reach = new Map(this.#folio.ask({ask:"impact",cell:cause,skip:0}).entries.map(entry => [entry.address,entry.distance]))
    for (const id of changed) {
      const td = this.#tds.get(id), cell = this.#cells.get(id)
      td.textContent = cell?.label ?? ""
      td.classList.toggle("number",cell?.kind==="number")
      td.classList.toggle("error",cell?.kind==="error")
      this.#describe(id)
      if (id===this.#chosen) td.tabIndex = 0
      const drawn = td.parentNode.querySelector("i")
      if (drawn && td.dataset.at.startsWith("G")) drawn.style.setProperty("--net",this.number(id) || 0)
      if (still.matches) continue
      for (const animation of td.getAnimations()) animation.cancel()
      if (id!==cause) td.animate([{backgroundColor:"#8fdcb8"},{backgroundColor:getComputedStyle(td).backgroundColor}],
        {duration:700,delay:(reach.get(id) ?? 1)*50-50,easing:"ease-out"})
    }
    $("reset").hidden = false
    this.#mark()
    this.#changed()
  }

  #mark() {
    for (const td of this.#marked) {
      td.classList.remove("chosen","follows","refers")
      td.removeAttribute("aria-selected")
      td.style.removeProperty("--ref")
    }
    this.#marked = []
    const id = this.#chosen, cell = this.#cells.get(id)
    const mark = (at,name) => {
      const td = this.#tds.get(at)
      if (!td) return
      td.classList.add(name)
      this.#marked.push(td)
      return td
    }
    mark(id,"chosen").setAttribute("aria-selected","true")
    const impact = this.#folio.ask({ask:"impact",cell:id,skip:0})
    for (const entry of impact.entries) mark(entry.address,"follows")
    const literal = cell?.kind==="number" && !cell.input.startsWith("=")
    $("place").value = id
    if (document.activeElement!==$("entry")) $("entry").value = cell?.input ?? ""
    $("entry").inputMode = literal ? "decimal" : "text"
    $("less").hidden = $("more").hidden = !literal
    $("formula-bar").classList.toggle("number-chosen",literal)
    this.#tell(id,cell,impact.total,mark)
  }

  #tell(id,cell,total,mark) {
    const story = document.createDocumentFragment()
    const say = (tag,text,name = "") => {
      const node = document.createElement(tag)
      node.textContent = text
      node.className = name
      story.append(node)
      return node
    }
    const title = this.title(id)
    const inputs = cell?.input.startsWith("=") ? this.#folio.ask({ask:"inspect",range:id}).inputs : []
    if (title && title!==cell?.label && inputs.length<4) say("strong",title+(inputs.length ? " " : ". "))
    if (inputs.length) {
      story.append(inputs.length<4 ? "comes from" : "Comes from")
      for (const [i,input] of inputs.entries()) {
        const hue = hues[i%hues.length]
        for (const at of spread(input)) mark(at,"refers")?.style.setProperty("--ref",hue)
        const chip = say("button",this.#brief(id,input),"from")
        chip.type = "button"
        chip.title = input
        chip.style.setProperty("--ref",hue)
        chip.onclick = () => this.choose(input.split(":")[0],true)
      }
    } else if (total) {
      say("span",total===1 ? "1 cell" : total+" cells","count")
      story.append(total===1 ? " follows from it." : " follow from it.")
    } else if (cell) story.append("Nothing depends on this cell.")
    else story.append("An empty cell.")
    $("story").className = ""
    $("story").replaceChildren(story)
  }

  #brief(from,input) {
    if (input.includes(":")) return input.split("!")[1]
    const [sheet,at] = input.split("!")
    const row = at.replace(/\D+/,"")
    const near = sheet==="Editions" && sheet+"!"+from.replace(/\D+/g,"")===sheet+"!"+row && Number(row)<15
    const name = near ? this.label("Editions!"+at.replace(/\d+/,"")+"1") : this.title(input) || at
    return name+" "+this.label(input)
  }

  #say(text,wrong) {
    $("story").className = wrong ? "wrong" : ""
    $("story").textContent = text
  }

  #isNumber(id) {
    const cell = this.#cells.get(id)
    return cell?.kind==="number" && !cell.input.startsWith("=")
  }

  step(id,steps,from = this.number(id)) {
    const money = this.#cells.get(id).style.format==="money"
    const size = money ? (from<2 ? .01 : .1) : from>=200 ? 10 : 1
    const next = Math.max(0,Math.round((from+steps*size)/size)*size)
    return String(Number(next.toFixed(2)))
  }

  #nudge(steps) {
    const input = this.step(this.#chosen,steps)
    if (this.set(this.#chosen,input)) $("entry").value = input
  }

  #commit(dx = 0,dy = 0) {
    const input = $("entry").value, cell = this.#cells.get(this.#chosen)
    if (input!==(cell?.input ?? "") && !this.set(this.#chosen,input)) return
    this.#walk(dx,dy)
  }

  #walk(dx,dy) {
    const td = this.#tds.get(this.#chosen)
    td.focus({preventScroll:true})
    const row = td.parentNode, cells = [...row.querySelectorAll("[data-at]")].filter(other => other.offsetWidth)
    const next = dx ? cells[cells.indexOf(td)+dx] : (dy>0 ? row.nextElementSibling : row.previousElementSibling)?.children[td.cellIndex]
    if (next?.dataset.at) this.choose(this.#id(next),true)
  }

  #id(td) { return td.closest("table").dataset.sheet+"!"+td.dataset.at }

  #type(text) {
    const entry = $("entry")
    entry.focus()
    if (text===undefined) entry.select()
    else entry.value = text
  }

  #listen() {
    const entry = $("entry")
    for (const id of ["less","more"]) $(id).disabled = false
    entry.readOnly = false
    entry.onkeydown = event => {
      if (event.key==="Enter") this.#commit(0,event.shiftKey ? -1 : 1)
      else if (event.key==="Tab" && entry.value!==(this.#cells.get(this.#chosen)?.input ?? "")) this.#commit(event.shiftKey ? -1 : 1,0)
      else if (event.key==="Escape") {
        this.#tds.get(this.#chosen).focus()
        this.#mark()
      } else return
      event.preventDefault()
    }
    entry.onblur = event => {
      if (event.relatedTarget?.closest?.("[data-at], .value")) return
      if (entry.value!==(this.#cells.get(this.#chosen)?.input ?? "")) this.set(this.#chosen,entry.value)
    }
    this.#hold($("less"),-1)
    this.#hold($("more"),1)
    $("reset").onclick = () => this.reset()
    for (const table of document.querySelectorAll(".rates, .editions")) this.#attach(table)
  }

  #hold(button,direction) {
    let timer
    const stop = () => clearTimeout(timer)
    button.onclick = event => { if (event.detail===0) this.#nudge(direction) }
    button.onpointerdown = event => {
      if (event.button) return
      const again = wait => {
        this.#nudge(direction)
        timer = setTimeout(() => again(70),wait)
      }
      again(400)
    }
    button.onpointerup = button.onpointerleave = button.onpointercancel = stop
    button.oncontextmenu = event => event.preventDefault()
  }

  #attach(table) {
    table.classList.add("live")
    table.setAttribute("role","grid")
    let drag, frame
    table.onpointerdown = event => {
      const td = event.target.closest("[data-at]")
      if (!td || event.button) return
      const id = this.#id(td)
      if (document.activeElement===$("entry") && !this.#leave(id)) { event.preventDefault(); return }
      this.choose(id,true)
      if (this.#isNumber(id)) {
        drag = {id,x:event.clientX,from:this.number(id),steps:0,moved:false}
        td.setPointerCapture(event.pointerId)
      }
    }
    table.onpointermove = event => {
      if (!drag) return
      const steps = Math.trunc((event.clientX-drag.x)/7)
      if (steps===drag.steps) return
      drag.steps = steps
      drag.moved = true
      frame ??= requestAnimationFrame(() => {
        frame = undefined
        if (drag) this.set(drag.id,this.step(drag.id,drag.steps,drag.from))
      })
    }
    table.onpointerup = () => {
      if (drag?.moved) this.set(drag.id,this.step(drag.id,drag.steps,drag.from))
      drag = undefined
    }
    table.onpointercancel = () => { drag = undefined }
    table.ondblclick = event => { if (event.target.closest("[data-at]")) this.#type() }
    table.onkeydown = event => {
      const moves = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],Enter:[0,1]}
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (moves[event.key]) this.#walk(...moves[event.key])
      else if (event.key==="F2") this.#type()
      else if (event.key==="Delete" || event.key==="Backspace") this.set(this.#chosen,"")
      else if ((event.key==="+" || event.key==="-") && this.#isNumber(this.#chosen)) this.#nudge(event.key==="+" ? 1 : -1)
      else if (event.key.length===1 && event.key!==" ") this.#type(event.key)
      else return
      event.preventDefault()
    }
  }

  #leave(next) {
    const input = $("entry").value
    if (input===(this.#cells.get(this.#chosen)?.input ?? "")) return true
    return this.#chosen===next || this.set(this.#chosen,input)
  }
}

function spread(range) {
  const [sheet,block] = range.split("!")
  const [from,to] = block.split(":")
  if (!to) return [range]
  const parts = at => [at.replace(/\d+/,"").charCodeAt(0),Number(at.replace(/\D+/,""))]
  const [left,top] = parts(from), [right,bottom] = parts(to)
  const found = []
  for (let row = top; row<=Math.min(bottom,18); row++) for (let column = left; column<=Math.min(right,72); column++) found.push(sheet+"!"+String.fromCharCode(column)+row)
  return found
}
