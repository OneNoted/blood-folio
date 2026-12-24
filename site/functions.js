const $ = id => document.getElementById(id)
const styles = {DATE:"date",DATEVALUE:"date",EDATE:"date",EOMONTH:"date",WORKDAY:"date",TIME:"time",TIMEVALUE:"time"}
const table = "1,8,,-1000\n2,12,,600\n3,21,,650\n4,15,,"

export function functions(book) {
  const formula = $("formula"), answer = $("answer"), purpose = $("purpose")
  const names = [...document.querySelectorAll(".names button")]
  const known = new Map(book.ask({ask:"functions"}).map(item => [item.name,item]))
  book.open("csv",new TextEncoder().encode(table))

  function calculate() {
    const input = formula.value.trim().replace(/^(?!=)/,"=")
    const name = /^=([A-Z0-9]+)\(/i.exec(input)?.[1].toUpperCase()
    const item = known.get(name)
    for (const button of names) button.setAttribute("aria-pressed",String(button.textContent===name))
    purpose.replaceChildren()
    if (item) {
      const call = document.createElement("b")
      call.textContent = `${item.name}(${item.arguments})`
      purpose.append(call," "+item.purpose)
    } else if (name) purpose.textContent = `There is no function ${name}.`
    try {
      if (input==="=") { answer.value = ""; return }
      book.ask({ask:"edit",edit:{do:"set",cell:"F1",input}})
      book.ask({ask:"edit",edit:{do:"style",range:"F1",style:styles[name] ?? "general"}})
      const {cells:[cell]} = book.ask({ask:"view",range:"F1"}).view
      answer.value = cell.label
      answer.className = cell.kind
    } catch (error) {
      answer.value = "…"
      answer.className = ""
      if (!item || input.endsWith(")")) purpose.textContent = error.message[0].toUpperCase()+error.message.slice(1)+"."
    }
  }

  formula.readOnly = false
  formula.oninput = calculate
  $("formula").form.onsubmit = event => event.preventDefault()
  for (const [i,button] of names.entries()) {
    button.tabIndex = i ? -1 : 0
    button.onclick = () => {
      formula.value = button.dataset.example
      calculate()
    }
    button.onkeydown = event => {
      const next = names[i+({ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key] ?? 0)]
      if (!next || next===button) return
      event.preventDefault()
      button.tabIndex = -1
      next.tabIndex = 0
      next.focus()
    }
  }
  calculate()
}
