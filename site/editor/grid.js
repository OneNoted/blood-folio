export const ROWS = 1048576
export const COLS = 16384
export const HEIGHT = 60
export const WIDTH = 24
export const $ = id => document.getElementById(id)
export function node(tag, name = "", text = "") {
  const el = document.createElement(tag)
  el.className = name
  el.textContent = text
  return el
}

export function letters(column) {
  let name = ""
  while (column > 0) {
    column--
    name = String.fromCharCode(65 + column % 26) + name
    column = Math.floor(column / 26)
  }
  return name
}

export const address = p => letters(p.x) + p.y
export const prefix = name => "'" + name.replaceAll("'", "''") + "'!"
export const cell = (x,y) => ({x:Math.min(COLS,Math.max(1,x)), y:Math.min(ROWS,Math.max(1,y))})
export const point = el => cell(Number(el.dataset.x), Number(el.dataset.y))
export const same = (a,b) => a.x === b.x && a.y === b.y

function parseCell(text,missing) {
  const match = /^\$?([A-Z]{1,3})?\$?([1-9]\d{0,6})?$/i.exec(text)
  if (!match || !(match[1] || missing && match[2]) || !(match[2] || missing)) throw new Error("Enter an address like B12, A2:C6 or B:D")
  const x = match[1] ? [...match[1].toUpperCase()].reduce((v,ch) => 26*v + ch.charCodeAt(0)-64,0) : missing.x
  const y = match[2] ? Number(match[2]) : missing.y
  if (x > COLS || y > ROWS) throw new Error("Address outside A1:XFD1048576")
  return {x,y}
}

export function parseLocation(text, sheets, active) {
  const input = text.trim()
  const at = input.lastIndexOf("!")
  let tab = active
  if (at >= 0) {
    let name = input.slice(0,at)
    if (name.startsWith("'") && name.endsWith("'")) name = name.slice(1,-1).replaceAll("''","'")
    tab = sheets.findIndex(item => item.name === name)
    if (tab < 0) tab = sheets.findIndex(item => item.name.toUpperCase() === name.toUpperCase())
    if (tab < 0) throw new Error("Unknown sheet " + name)
  }
  const parts = input.slice(at+1).split(":")
  if (parts.length > 2) throw new Error("Choose one rectangular range")
  const [first,last] = parts.length===2 ? [cell(1,1),cell(COLS,ROWS)] : []
  return {tab, start:parseCell(parts[0],first), end:parseCell(parts.at(-1),last)}
}

export function selection(start, end) {
  const a = {x:Math.min(start.x,end.x),y:Math.min(start.y,end.y)}
  const b = {x:Math.max(start.x,end.x),y:Math.max(start.y,end.y)}
  const ends = same(a,b) ? [address(a)]
    : a.y===1 && b.y===ROWS ? [letters(a.x),letters(b.x)]
    : a.x===1 && b.x===COLS ? [a.y,b.y] : [address(a),address(b)]
  return {
    a,b,
    name:ends.join(":"),
    width:b.x-a.x+1,
    height:b.y-a.y+1,
  }
}

export function within(view,p) {
  return view.left <= p.x && p.x <= view.right && view.top <= p.y && p.y <= view.bottom
}

export function windowFor(p) {
  const left = Math.min(Math.floor((p.x-1)/WIDTH)*WIDTH+1,COLS-WIDTH+1)
  const top = Math.min(Math.floor((p.y-1)/HEIGHT)*HEIGHT+1,ROWS-HEIGHT+1)
  return address(cell(left,top))+":"+address(cell(left+WIDTH-1,top+HEIGHT-1))
}

function position(el,x,y) {
  el.dataset.x = x
  el.dataset.y = y
}

export class Grid {
  constructor() {
    this.cells = new Map()
    this.data = new Map()
    this.headings = new Map()
    this.rows = new Map()
    this.marked = []
  }

  draw(view) {
    const w = view.window
    const sheet = view.sheets[view.tab]
    this.cells.clear()
    this.marked = []
    this.headings.clear()
    this.rows.clear()
    this.data = new Map(view.cells.map(c => [c.address,c]))
    const widths = new Map(sheet.widths.map(c => [c.column,c.characters]))
    const grid = $("grid")
    const columns = node("colgroup")
    const header = node("thead")
    const tr = node("tr")
    const gutter = Math.max(50, String(w.bottom).length*9+15)
    let total = gutter
    const first = node("col")
    first.style.width = gutter+"px"
    columns.append(first)
    tr.append(node("th"))
    for (let x=w.left;x<=w.right;x++) {
      const col = node("col")
      const width = (widths.get(x) ?? 13)*7.5+17
      total += width
      col.style.width = width+"px"
      columns.append(col)
      const title = node("th","",letters(x))
      const resize = node("div","resize")
      resize.title = "Drag to resize column "+letters(x)
      resize.dataset.x = x
      title.append(resize)
      title.scope = "col"
      this.headings.set(x,title)
      tr.append(title)
    }
    header.append(tr)
    const body = node("tbody")
    for (let y=w.top;y<=w.bottom;y++) {
      const row = node("tr")
      const title = node("th","",String(y))
      title.scope = "row"
      row.append(title)
      this.rows.set(y,title)
      for (let x=w.left;x<=w.right;x++) {
        const name = address({x,y})
        const item = this.data.get(name)
        const td = node("td")
        td.id = "cell-"+name
        position(td,x,y)
        td.setAttribute("aria-label",name+(item ? " "+item.label : ""))
        if (item) {
          td.classList.add(item.kind,item.style.tone)
          td.append(node("span","",item.label))
          td.title = item.label
        }
        row.append(td)
        this.cells.set(name,td)
      }
      body.append(row)
    }
    grid.style.width = total+"px"
    grid.replaceChildren(columns,header,body)
  }

  mark(start,range) {
    for (const el of this.marked) {
      el.classList.remove("current","mark")
      el.removeAttribute("aria-selected")
      delete el.dataset.side
    }
    this.marked = []
    const {a,b} = range
    for (const [x,head] of this.headings) {
      if (x < a.x || x > b.x) continue
      this.marked.push(head)
      head.classList.add("mark")
      for (const [y,row] of this.rows) {
        if (y < a.y || y > b.y) continue
        if (!row.classList.contains("mark")) {
          row.classList.add("mark")
          this.marked.push(row)
        }
        const td = this.cells.get(address({x,y}))
        this.marked.push(td)
        td.setAttribute("aria-selected","true")
        td.dataset.side = [y===a.y?"t":"",y===b.y?"b":"",x===a.x?"l":"",x===b.x?"r":""].join(" ")
        if (x===start.x && y===start.y) td.classList.add("current")
      }
    }
    $("sheet").setAttribute("aria-activedescendant","cell-"+address(start))
  }

  values(range) {
    const items = []
    for (const item of this.data.values()) {
      const {x,y} = point(this.cells.get(item.address))
      if (x>=range.a.x && x<=range.b.x && y>=range.a.y && y<=range.b.y) items.push(item)
    }
    return items.sort((a,b) => {
      const p = point(this.cells.get(a.address)), q = point(this.cells.get(b.address))
      return p.y-q.y || p.x-q.x
    })
  }

  clipboard(range) {
    if (!this.cells.has(address(range.a)) || !this.cells.has(address(range.b))) throw new Error("Copy one visible window at a time")
    const lines = []
    for (let y=range.a.y;y<=range.b.y;y++) {
      const row = []
      for (let x=range.a.x;x<=range.b.x;x++) {
        const value = this.data.get(address({x,y}))?.text ?? ""
        row.push(/[\t\r\n"]/.test(value) ? '"'+value.replaceAll('"','""')+'"' : value)
      }
      lines.push(row.join("\t"))
    }
    return lines.join("\n")
  }
}
