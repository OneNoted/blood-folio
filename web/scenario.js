import {$,node} from "./grid.js"
import {rpc} from "./client.js"

function heading(table,columns) {
  const head = table.createTHead().insertRow()
  for (const name of columns) {
    const th = node("th","",name)
    th.scope = "col"
    head.append(th)
  }
  return table.createTBody()
}

function valuesTable(info,table) {
  const data = info.results.flat().filter(c => c.tag==="number").map(c => c.n)
  const min = Math.min(...data), max = Math.max(...data)
  const headers = info.columns.length ? info.columns.map(x=>String(x)) : [info.target]
  const body = heading(table,[info.row_input,...headers])
  for (const [i,cells] of info.results.entries()) {
    const row = body.insertRow()
    const title = node("th","",String(info.rows[i]))
    title.scope = "row"
    row.append(title)
    for (const item of cells) {
      const td = row.insertCell()
      td.textContent = item.label
      td.title = item.result
      if (item.tag==="number" && max>min) {
        const f = (item.n-min)/(max-min)
        td.style.backgroundColor = "hsl("+(f<0.5?265:155)+" 54% "+(98-Math.abs(2*f-1)*17)+"%)"
      }
      if (item.tag==="error") td.className = "error"
    }
  }
  const axes = info.column_input ? "Columns vary "+info.column_input+". " : ""
  $("study-info").textContent = axes+"Showing "+info.target+". Low values are purple, high values green."
}

function goalTable(info,table) {
  const body = heading(table,[info.input,info.target,"Difference"])
  for (const [i,item] of info.attempts.entries()) {
    const row = body.insertRow()
    row.insertCell().textContent = String(item.x)
    const result = row.insertCell()
    result.textContent = item.label
    result.title = String(item.y)
    row.insertCell().textContent = item.gap.toPrecision(5)
    row.classList.toggle("chosen",i===info.chosen)
  }
  const point = info.attempts[info.chosen]
  const verdict = info.matched ? "Matched" : "Nearest integer, goal not met"
  $("study-info").textContent = verdict+". Set "+info.input+" to "+point.x+" for "+point.label+"."
  return {input:info.input,value:String(point.x)}
}

export function scenarios(revision,target,resolveInput) {
  const box = $("study")
  const form = $("study-form")
  const mode = $("study-mode")
  const info = $("study-info")
  const result = $("study-result")
  const apply = $("study-apply")
  let generation = 0, pending, selected
  const read = id => $(id).value.trim()

  function reset() {
    generation++
    pending = null
    apply.hidden = true
    info.textContent = ""
    result.replaceChildren()
    const goal = mode.value==="seek"
    $("study-goal").hidden = !goal
    $("study-steps").hidden = goal
    $("study-column").hidden = mode.value!=="pair"
  }

  form.reset()
  reset()
  $("study-heading").textContent = "What if · "+target
  form.oninput = reset
  form.onsubmit = async event => {
    event.preventDefault()
    reset()
    const id = generation
    const goal = mode.value==="seek"
    info.textContent = "Calculating…"
    try {
      const args = [resolveInput(read("row-ref"))]
      if (goal) args.push(read("goal-value"))
      args.push(read("row-first"),read("row-last"))
      if (!goal) args.push(read("row-count"))
      if (goal && $("whole").checked) args.push("integer")
      if (mode.value==="pair") {
        args.push(resolveInput(read("col-ref")),read("col-first"),read("col-last"),read("col-count"))
      }
      if (args.some(arg=>!arg)) throw new Error("Complete all visible inputs.")
      const report = await rpc(goal?"seek":"sweep",revision,target,args.join(" "))
      if (id!==generation) return
      const table = node("table")
      if (goal) {
        pending = goalTable(report,table)
        apply.textContent = report.matched ? "Apply result" : "Apply nearest"
        apply.hidden = false
      } else valuesTable(report,table)
      result.append(table)
    } catch (error) {
      if (id===generation) info.textContent = error.message
    }
  }
  apply.onclick = () => { selected = pending; box.close() }
  box.showModal()
  return new Promise(resolve => {
    box.onclose = () => { generation++; resolve(selected) }
  })
}
