import {$,node} from "./grid.js"
import {ask} from "./client.js"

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
  const data = info.results.flat().filter(c => c.number!==null).map(c => c.number)
  const min = Math.min(...data), max = Math.max(...data)
  const headers = info.columns.length ? info.columns.map(x=>String(x)) : [info.target]
  const body = heading(table,[info.row_cell,...headers])
  for (const [i,cells] of info.results.entries()) {
    const row = body.insertRow()
    const title = node("th","",String(info.rows[i]))
    title.scope = "row"
    row.append(title)
    for (const item of cells) {
      const td = row.insertCell()
      td.textContent = item.label
      td.title = item.text
      if (item.number!==null && max>min) {
        const f = (item.number-min)/(max-min)
        td.style.backgroundColor = "hsl("+(f<0.5?265:155)+" 54% "+(98-Math.abs(2*f-1)*17)+"%)"
      }
      if (item.kind==="error") td.className = "error"
    }
  }
  const axes = info.column_cell ? "Columns vary "+info.column_cell+". " : ""
  $("study-info").textContent = axes+"Showing "+info.target+". Low values are purple, high values green."
}

function goalTable(info,table) {
  const body = heading(table,[info.cell,info.target,"Difference"])
  for (const [i,item] of info.attempts.entries()) {
    const row = body.insertRow()
    row.insertCell().textContent = String(item.input)
    const result = row.insertCell()
    result.textContent = item.label
    result.title = String(item.result)
    row.insertCell().textContent = item.gap.toPrecision(5)
    row.classList.toggle("chosen",i===info.chosen)
  }
  const point = info.attempts[info.chosen]
  const verdict = info.matched ? "Matched" : "Nearest integer, goal not met"
  $("study-info").textContent = verdict+". Set "+info.cell+" to "+point.input+" for "+point.label+"."
  return {cell:info.cell,input:String(point.input)}
}

export function scenarios(target,resolveInput) {
  const box = $("study")
  const form = $("study-form")
  const mode = $("study-mode")
  const info = $("study-info")
  const result = $("study-result")
  const apply = $("study-apply")
  let generation = 0, pending, selected
  const read = id => $(id).value.trim()
  const number = id => {
    const text = read(id)
    const value = text.endsWith("%") ? Number(text.slice(0,-1))/100 : Number(text)
    if (!text || Number.isNaN(value)) throw new Error("Enter a number in every visible field.")
    return value
  }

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
      const series = side => ({
        cell:resolveInput(read(side+"-ref")),first:number(side+"-first"),last:number(side+"-last"),count:number(side+"-count"),
      })
      const report = await ask(goal
        ? {ask:"seek",goal:{
            target,cell:resolveInput(read("row-ref")),wanted:number("goal-value"),
            low:number("row-first"),high:number("row-last"),whole:$("whole-numbers").checked,
          }}
        : {ask:"sweep",target,across:series("row"),down:mode.value==="pair" ? series("col") : null})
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
