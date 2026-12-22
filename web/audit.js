import {rpc} from "./client.js"
import {$,node} from "./grid.js"

export function diagnose(revision,address,initial) {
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
    const v = info.result
    const result = v.tag==="number" ? v.n : v.tag==="boolean" ? (v.n?"TRUE":"FALSE") :
      v.tag==="blank" ? "Blank" : v.text
    caption.textContent = info.address+"   →   "+result
    if (info.formula) host.append(node("code","formula-source",info.formula))
    if (info.cycle.length) {
      section("Cycle reached")
      path(info.cycle)
    }
    section("Calculation order")
    for (const step of info.steps) {
      const row = node("div","step")
      row.title = "Depth "+step.depth+" · "+step.tag
      row.append(link(step.address),node("code","",step.operation),
        node("span",step.tag,step.tag==="blank"?"Blank":step.result))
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
      const result = await rpc("path",revision,address,to)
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
    for (const [mode,title] of [["target","This cell"],["workbook","Workbook"]]) {
      const button = node("button","",title)
      button.type = "button"
      button.setAttribute("aria-pressed",String(mode===info.mode))
      button.dataset.mode = mode
      button.onclick = () => load("profile",0,mode)
      choices.append(button)
    }
    const input = node("input")
    input.placeholder = "Proposed value"
    input.setAttribute("aria-label","Proposed input for "+address)
    input.value = proposal
    const test = node("button","","Test edit")
    test.setAttribute("aria-pressed",String(info.mode==="edit"))
    choices.append(input,test)
    choices.onsubmit = e => {
      e.preventDefault()
      proposal = input.value
      load("profile",0,"edit")
    }
    host.append(choices)
    caption.textContent = info.formulas+" formulas · "+info.nodes+" nodes · "+info.reads+" reads · "+info.empty+" empty · "+info.errors+" errors"
    const summary = info.mode==="edit" ? "After changing "+info.target+" to "+(info.result || "blank")+" in a temporary copy" :
      info.mode==="workbook" ? "Full workbook, empty cache" : info.target+" → "+(info.result || "blank")+", empty cache"
    host.append(node("p","",summary+". Peak stack "+info.peak+", suspensions "+info.suspensions+", restarts "+info.restarts+"."))
    if (!info.hotspots.length) {
      host.append(node("p","","No formulas needed recalculation."))
      return
    }
    section("Most work by nodes + reads")
    const first = info.hotspots[0]
    for (const item of info.hotspots) {
      const row = node("div","profile-row")
      const bar = node("meter")
      bar.max = first.nodes+first.reads
      bar.value = item.nodes+item.reads
      bar.setAttribute("aria-label","Work units for "+item.address)
      const details = item.nodes+" nodes · "+item.reads+" reads · "+item.empty+" empty · "+item.restarts+" restarts"
      row.append(link(item.address),node("small","",details),node("code","",item.input+" → "+item.result),bar)
      host.append(row)
    }
  }

  let proposal = ""
  async function load(tab,page=0,mode="target") {
    const id = ++generation
    for (const b of box.querySelectorAll("[data-check]")) {
      b.setAttribute("aria-pressed",String(tab===b.dataset.check))
    }
    heading.textContent = tab==="audit" ? "Workbook review" : address
    if (mode!=="edit") host.replaceChildren()
    caption.textContent = "Reading workbook…"
    pager.hidden = true
    try {
      const location = tab==="audit" ? String(page) : mode==="workbook" ? "" : address
      const result = mode==="edit" ? await rpc("profile-edit",revision,address,proposal)
        : await rpc(tab,revision,location,tab==="impact"?String(page):"")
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
