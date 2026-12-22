import {node,letters} from "./grid.js"

function histogram(stats,label) {
  const box = node("div","histogram")
  const bins = stats.distribution.bins
  const peak = Math.max(...bins.map(bin => bin.count))
  for (const [i,bin] of bins.entries()) {
    const row = node("div","bin")
    const low = i === 0 ? stats.low : bins[i-1].high
    const caption = "≤ " + label(bin.high)
    row.title = (i === 0 ? "[" : "(") + low + ", " + bin.high + "]"
    const fill = node("span")
    fill.style.width = 100*bin.count/peak+"%"
    row.append(node("small","",caption),fill,node("strong","",bin.count))
    box.append(row)
  }
  return box
}

function svg(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg",tag)
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value)
  return el
}

function scale(min,max) {
  if (min===max) return () => 0.5
  if (Number.isFinite(max-min)) return v => (v-min)/(max-min)
  return v => (v/2-min/2)/(max/2-min/2)
}

function scatter(range,items,fit,jump) {
  const rows = new Map()
  const left = letters(range.a.x), right = letters(range.b.x)
  for (const item of items) {
    const [,column,row] = /^([A-Z]+)(\d+)$/.exec(item.address)
    if (!rows.has(row)) rows.set(row,{})
    rows.get(row)[column] = item
  }
  const pairs = [...rows.values()].filter(row => row[left] && row[right])
  if (pairs.length !== fit.pairs) return null
  const xs = pairs.map(r => +r[left].display), ys = pairs.map(r => +r[right].display)
  const low = Math.min(...xs), high = Math.max(...xs)
  const scaleX = scale(low,high), scaleY = scale(Math.min(...ys),Math.max(...ys))
  const x = value => 9+222*scaleX(value), y = value => 115-106*scaleY(value)
  const target = node("div","scatter")
  const plot = svg("svg",{viewBox:"0 0 240 124",role:"group","aria-label":left+" versus "+right})
  for (const at of [9,62,115]) plot.append(svg("line",{x1:0,x2:240,y1:at,y2:at,class:"guide"}))
  if (fit.slope && fit.intercept) {
    const y1 = y(low*Number(fit.slope)+Number(fit.intercept))
    const y2 = y(high*Number(fit.slope)+Number(fit.intercept))
    if (Number.isFinite(y1) && Number.isFinite(y2)) plot.append(svg("line",{x1:x(low),x2:x(high),y1,y2,class:"trend"}))
  }
  for (const [i,row] of pairs.entries()) {
    const a = row[left], b = row[right]
    const label = a.address+" = "+a.label+", "+b.address+" = "+b.label
    const dot = svg("circle",{cx:x(xs[i]),cy:y(ys[i]),r:4.5,role:"button",tabindex:0,"aria-label":label})
    const tooltip = svg("title")
    tooltip.textContent = label
    dot.append(tooltip)
    dot.onclick = () => jump(a.address)
    dot.onkeydown = e => {
      if (e.key==="Enter" || e.key===" ") { e.preventDefault(); dot.onclick() }
    }
    plot.append(dot)
  }
  target.append(plot,node("small","",left+" on x · "+right+" on y · "+pairs.length+" pairs"))
  return target
}

export function preview(range,numbers,stats,values,jump,label) {
  const modes = new Map()
  if (stats.fit.pairs>=2 && numbers.length===stats.numbers) {
    const graph = scatter(range,numbers,stats.fit,jump)
    if (graph) modes.set("Fit",graph)
  }
  if (values) modes.set("Values",values)
  modes.set("Bins",histogram(stats,label))
  const box = node("div","preview")
  const options = node("div","chart-options")
  const plot = node("div","plot")
  if (modes.size>1) box.append(options)
  box.append(plot)
  for (const [name,content] of modes) {
    const button = node("button","",name)
    button.onclick = () => {
      for (const b of options.children) b.setAttribute("aria-pressed",String(button===b))
      plot.replaceChildren(content)
    }
    options.append(button)
  }
  options.firstChild.click()
  return box
}
