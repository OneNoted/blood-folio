import {$,node,address,parseLocation} from "./grid.js"

export function decorateRules(view,grid,choose) {
  const w = view.window
  for (const rule of view.rules) {
    const {start,end} = parseLocation(rule.address,view.sheets,w.tab)
    for (let y=Math.max(w.top,start.y);y<=Math.min(w.bottom,end.y);y++) {
      for (let x=Math.max(w.left,start.x);x<=Math.min(w.right,end.x);x++) {
        const name = address({x,y})
        const cell = grid.cells.get(name)
        cell.title = (cell.title ? cell.title+"\n" : "") + rule.spec
        if (!rule.choices.length) continue
        const options = node("select","dropdown")
        options.setAttribute("aria-label","Choose a value for "+name)
        options.title = rule.spec
        options.append(new Option("Choose…",""))
        const populate = () => {
          if (options.length>1) return
          for (const item of rule.choices) options.append(new Option(item,item))
          options.value = grid.data.get(name)?.display ?? ""
        }
        options.onfocus = populate
        options.onpointerdown = populate
        options.onchange = () => {
          if (options.value) choose({x,y},options.value)
        }
        options.onkeydown = e => e.stopPropagation()
        cell.classList.add("constrained")
        cell.append(options)
      }
    }
  }
}

export function ruleDialog(range,rules) {
  const dialog = $("validation")
  const kind = $("rule-kind")
  const start = $("minimum"), stop = $("maximum")
  const choices = $("choices")
  const host = $("rule-list")
  let target = range
  let response = null

  function setType() {
    const list = kind.value==="list"
    $("choice-input").hidden = !list
    $("bounds").hidden = list
    for (const el of [start,stop]) {
      el.required = !list
      el.type = kind.value==="date" ? "date" : "number"
      el.step = kind.value==="decimal" ? "any" : "1"
    }
    choices.required = list
  }

  function edit(name) {
    target = name
    const rule = rules.find(r => r.address===name)
    $("rule-target").textContent = "Validation · "+target
    $("drop-rule").hidden = !rule
    kind.value = rule?.kind ?? "list"
    setType()
    choices.value = rule?.choices.join(",") ?? ""
    const fields = rule?.spec.split(" ") ?? []
    start.value = rule && rule.kind!=="list" ? fields[1] : ""
    stop.value = rule && rule.kind!=="list" ? fields[2] : ""
    for (const b of host.children) b.setAttribute("aria-pressed",String(name===b.dataset.range))
  }

  host.replaceChildren()
  for (const r of rules) {
    const button = node("button","rule")
    button.type = "button"
    button.dataset.range = r.address
    button.append(node("strong","",r.address),node("span","",r.spec))
    button.onclick = () => edit(r.address)
    host.append(button)
  }
  $("use-selection").onclick = () => edit(range)
  $("use-selection").textContent = "Use "+range
  kind.onchange = setType
  dialog.querySelector("form").onsubmit = e => {
    e.preventDefault()
    const spec = kind.value+" "+(kind.value==="list" ? choices.value : start.value+" "+stop.value)
    response = {op:"validate",target,spec}
    dialog.close()
  }
  $("drop-rule").onclick = () => { response = {op:"unvalidate",target,spec:""}; dialog.close() }
  edit(range)
  dialog.showModal()
  return new Promise(resolve => { dialog.onclose = () => resolve(response) })
}
