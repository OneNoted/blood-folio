import {preview} from "./charts.js"
import {$,node} from "./grid.js"

function entry(host,label,value) {
  const box = node("div","metric",label)
  box.append(node("strong","",String(value)))
  host.append(box)
}

function connections(host,title,text,jump) {
  if (!text) return
  const refs = text.trimEnd().split("\n")
  host.append(node("h3","",title+" · "+refs.length))
  for (const ref of refs.slice(0,40)) {
    const button = node("button","link",ref)
    button.onclick = () => jump(ref)
    host.append(button)
  }
  if (refs.length>40) host.append(node("p","",String(refs.length-40)+" more"))
}

function chart(items,jump) {
  const values = items.map(c => Number(c.display))
  const max = Math.max(0,...values), min = Math.min(0,...values)
  const scale = 100/(max-min || 1)
  const box = node("div","bars")
  for (const [i,c] of items.entries()) {
    const value = values[i]
    const slot = node("button")
    slot.title = c.address+" · "+c.label
    slot.setAttribute("aria-label",slot.title)
    const bar = node("span",value<0 ? "negative" : "")
    bar.style.height = Math.max(1,Math.abs(value)*scale)+"%"
    bar.style.bottom = Math.max(0,(Math.min(0,value)-min)*scale)+"%"
    slot.append(bar)
    slot.onclick = () => jump(c.address)
    box.append(slot)
  }
  return box
}

export function details(range,stats,grid,jump,review) {
  const single = range.width*range.height === 1
  const items = grid.values(range)
  const numbers = items.filter(c => c.tag === "number")
  const common = numbers.every(c => c.style.format===numbers[0].style.format) && numbers.length===stats.numbers
  const format = common ? numbers[0]?.style.format : "general"
  const style = format === "money" ? {style:"currency",currency:"USD"} :
    format === "percent" ? {style:"percent",maximumFractionDigits:2} : {maximumFractionDigits:4}
  const intl = new Intl.NumberFormat("en-US",style)
  const label = v => v === "" || !Number.isFinite(Number(v)) ? v : intl.format(Number(v))
  const host = $("details")
  const heading = node("div","range",range.name)
  heading.append(node("small","",single ? items[0]?.tag ?? "empty" : range.height+" rows × "+range.width+" col"))
  host.replaceChildren(heading)
  $("summary").textContent = stats.numbers ? "Sum  "+label(stats.total)+"     ·     Average  "+label(stats.average)+"     ·     Count  "+stats.count : "Count  "+stats.count
  if (single) {
    const item = items[0]
    host.append(node("h3","","Value"),node("h2","",item?.label || "—"))
    if (item?.input.startsWith("=")) {
      host.append(node("h3","","Formula"),node("code","",item.input))
    } else if (item && item.label !== item.input) {
      host.append(node("h3","","Input"),node("code","",item.input))
    } else if (!item) {
      host.append(node("p","","Start typing to enter a value or a formula."))
    }
    for (const title of ["Trace","Impact","Audit"]) {
      const button = node("button","diagnose",title)
      button.onclick = () => review(title.toLowerCase())
      host.append(button)
    }
    connections(host,"Inputs",stats.inputs,jump)
    connections(host,"Used by",stats.dependents,jump)
    return
  }
  if (stats.numbers) {
    host.append(node("h3","","Sum"),node("h2","",label(stats.total)))
    if (stats.numbers>=2) {
      const values = numbers.length===stats.numbers && numbers.length<=48 ? chart(numbers,jump) : null
      host.append(preview(range,numbers,stats,values,jump,label))
    }
    if (stats.fit.pairs>=2) {
      const fixed = n => !n ? "—" : Number.isFinite(+n) ? String(+Number(n).toPrecision(6)) : n
      entry(host,"Paired rows",stats.fit.pairs)
      entry(host,"Slope",fixed(stats.fit.slope))
      entry(host,"Intercept",fixed(stats.fit.intercept))
      entry(host,"Correlation",fixed(stats.fit.correlation))
    }
    entry(host,"Average",label(stats.average))
    entry(host,"Median",label(stats.distribution.median))
    if (stats.distribution.deviation) entry(host,"Sample SD",label(stats.distribution.deviation))
    entry(host,"Minimum",label(stats.low))
    entry(host,"Maximum",label(stats.high))
  }
  host.append(node("h3","","Contents"))
  entry(host,"Filled cells",stats.count)
  entry(host,"Numbers",stats.numbers)
  entry(host,"Formulas",stats.formulas)
  entry(host,"Errors",stats.errors)
  if (stats.formulas && items.some(item => item.input.startsWith("="))) {
    const formula = items.find(item => item.input.startsWith("="))
    host.append(node("h3","","Formula in "+formula.address),node("code","",formula.input))
  }
}
