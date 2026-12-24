import {ask} from "./client.js"
import {$,node} from "./grid.js"

export function diagnose(address,initial) {
  const box = $("diagnostics")
  const host = $("diagnostic-body")
  const caption = $("diagnostic-caption")
  const heading = $("diagnostic-title")
  const pager = $("diagnostic-page")
  let generation = 0, target

  function link(name) {
    const button = node("button","cell-link",name)
    button.onclick = () => { target = name; box.close() }
    return button
  }

  function section(title) {
    host.append(node("h3","",title))
  }

  function path(names) {
    const sequence = node("div","sequence")
    for (const [i,name] of names.entries()) {
      if (i) sequence.append(" → ")
      sequence.append(link(name))
    }
    host.append(sequence)
  }

  function pagerFor(tab,page,total) {
    pager.hidden = total<=50
    $("diagnostic-offset").textContent = (page+1)+"–"+Math.min(page+50,total)+" of "+total
    $("diagnostic-previous").disabled = page===0
    $("diagnostic-next").disabled = page+50>=total
    $("diagnostic-previous").onclick = () => load(tab,page-50)
    $("diagnostic-next").onclick = () => load(tab,page+50)
  }

  function inspection(info,page) {
    caption.textContent = info.checked+" cells · "+info.formulas+" formulas · "+info.errors+" errors · "+info.warnings+" warnings"
    if (info.broken_names.length) {
      section("Broken workbook names")
      host.append(node("p","",info.broken_names.join(", ")))
    }
    if (!info.errors && !info.warnings) host.append(node("p","","No cell errors or missing references found."))
    for (const issue of info.issues) {
      const row = node("div","diagnosis "+issue.severity)
      row.append(link(issue.address),node("strong","",issue.result),node("code","",issue.input))
      for (const note of issue.notes) row.append(node("p","",note))
      host.append(row)
    }
    pagerFor("audit",page,info.errors+info.warnings)
  }

  function trace(info) {
    caption.textContent = info.address+"   →   "+(info.result || "Blank")
    if (info.formula) host.append(node("code","formula-source",info.formula))
    if (info.cycle.length) {
      section("Cycle reached")
      path(info.cycle)
    }
    section("Calculation order")
    for (const step of info.steps) {
      const row = node("div","step")
      row.title = "Depth "+step.depth+" · "+step.kind
      row.append(link(step.address),node("code","",step.operation),
        node("span",step.kind,step.result || "Blank"))
      host.append(row)
    }
    if (info.omitted) host.append(node("p","",info.omitted+" later steps omitted"))
  }

  function impact(info,page) {
    caption.textContent = info.source+" · "+info.direct+" direct · "+info.total+" total downstream"
    host.append(node("p","","Includes references in inactive branches. Select Path to see a shortest route."))
    if (info.feedback) {
      const cycle = node("button","feedback","Show static feedback path")
      cycle.onclick = () => route(info.source)
      host.append(cycle)
    }
    for (const item of info.entries) {
      const row = node("div","step")
      const via = item.distance===1 ? "Direct" : item.distance+" steps via "+item.via
      const button = node("button","","Path")
      button.onclick = () => route(item.address)
      row.append(link(item.address),node("span","",via),button)
      host.append(row)
    }
    pagerFor("impact",page,info.total)
  }

  async function route(to) {
    const id = ++generation
    try {
      const result = await ask({ask:"path",from:address,to})
      if (id!==generation) return
      host.replaceChildren()
      pager.hidden = true
      caption.textContent = result.length-1+" dependency steps"
      path(result)
      const back = node("button","","← All dependents")
      back.onclick = () => load("impact",0)
      host.append(back)
    } catch (err) {
      if (id===generation) caption.textContent = err.message
    }
  }

  function profile(info) {
    const choices = node("form","profile-options")
    for (const [mode,title] of [["cell","This cell"],["workbook","Workbook"]]) {
      const button = node("button","",title)
      button.type = "button"
      button.setAttribute("aria-pressed",String(mode===info.after.kind))
      button.dataset.mode = mode
      button.onclick = () => load("profile",0,mode)
      choices.append(button)
    }
    const input = node("input")
    input.placeholder = "Proposed value"
    input.setAttribute("aria-label","Proposed input for "+address)
    input.value = proposal
    const test = node("button","","Test edit")
    test.setAttribute("aria-pressed",String(info.after.kind==="change"))
    choices.append(input,test)
    choices.onsubmit = e => {
      e.preventDefault()
      proposal = input.value
      load("profile",0,"change")
    }
    host.append(choices)
    caption.textContent = info.formulas+" formulas · "+info.nodes+" operations · "+info.reads+" reads · "+info.blanks+" blank · "+info.errors+" errors"
    const summary = info.after.kind==="change" ? "After changing "+info.after.cell+" to "+(info.result || "blank")+" in a temporary copy" :
      info.after.kind==="workbook" ? "Full workbook, from the start" : info.after.cell+" → "+(info.result || "blank")+", from the start"
    host.append(node("p","",summary+"."))
    if (!info.hotspots.length) {
      host.append(node("p","","No formulas needed recalculation."))
      return
    }
    section("Most work by operations + reads")
    const first = info.hotspots[0]
    for (const item of info.hotspots) {
      const row = node("div","profile-row")
      const bar = node("meter")
      bar.max = first.nodes+first.reads
      bar.value = item.nodes+item.reads
      bar.setAttribute("aria-label","Work units for "+item.address)
      const details = item.nodes+" operations · "+item.reads+" reads · "+item.blanks+" blank"
      row.append(link(item.address),node("small","",details),node("code","",item.input+" → "+item.result),bar)
      host.append(row)
    }
  }

  let proposal = ""
  async function load(tab,page=0,mode="cell") {
    const id = ++generation
    for (const b of box.querySelectorAll("[data-check]")) {
      b.setAttribute("aria-pressed",String(tab===b.dataset.check))
    }
    heading.textContent = tab==="audit" ? "Workbook review" : address
    if (mode!=="change") host.replaceChildren()
    caption.textContent = "Reading workbook…"
    pager.hidden = true
    try {
      const result = await ask({
        trace:{ask:"trace",cell:address},
        impact:{ask:"impact",cell:address,skip:page},
        audit:{ask:"audit",skip:page},
        profile:{ask:"profile",work:{kind:mode,cell:address,input:proposal}},
      }[tab])
      if (id!==generation) return
      if (tab==="profile") {
        host.replaceChildren()
        profile(result)
      }
      if (tab==="audit") inspection(result,page)
      if (tab==="trace") trace(result)
      if (tab==="impact") impact(result,page)
      host.scrollTop = 0
    } catch (err) {
      if (id===generation) caption.textContent = err.message
    }
  }

  for (const button of box.querySelectorAll("[data-check]")) button.onclick = () => load(button.dataset.check)
  box.showModal()
  load(initial)
  return new Promise(resolve => {
    box.onclose = () => { ++generation; resolve(target) }
  })
}
