import {rpc} from "./client.js"
import {$,node} from "./grid.js"

export function formulaTools(state,begin,announce) {
  const input = $("formula")
  const popup = $("assistance")
  const picker = $("library")
  const search = $("lookup")
  let signatures, timer, version = 0, selected = 0, answer
  let context

  function directory() {
    if (!signatures) {
      signatures = rpc("functions",state().revision).catch(err => {
        signatures = undefined
        throw err
      })
    }
    return signatures
  }

  function dismiss() {
    clearTimeout(timer)
    version++
    selected = 0
    answer = null
    popup.hidden = true
    input.removeAttribute("aria-activedescendant")
  }

  function insert(text,first=input.selectionStart,last=input.selectionEnd) {
    input.setRangeText(text,first,last,"end")
    input.focus()
    input.dispatchEvent(new Event("input",{bubbles:true}))
  }

  function choose(i) {
    if (!answer || context!==snapshot()) return
    insert(answer.suggestions[i].insert,answer.start,answer.end)
  }

  function highlight(index) {
    const buttons = [...popup.querySelectorAll("button")]
    selected = (index+buttons.length)%buttons.length
    for (const [i,b] of buttons.entries()) b.setAttribute("aria-selected",String(i===selected))
    input.setAttribute("aria-activedescendant",buttons[selected].id)
    buttons[selected].scrollIntoView({block:"nearest"})
  }

  function showCall(signature,number) {
    const text = node("div","signature",signature.name+"(")
    const args = signature.arguments.split(", ")
    for (const [i,name] of args.entries()) {
      if (i>0) text.append(", ")
      const active = number===i+1 || (name==="…" && number>i)
      text.append(node(active?"b":"span","",name))
    }
    text.append(")")
    popup.append(text,node("p","",signature.purpose))
  }

  function showInfo(info,list) {
    answer = info
    popup.replaceChildren()
    const signature = list.find(s => s.name===info.function)
    if (signature) showCall(signature,info.argument)
    if (info.anchor) popup.append(node("p","","F4   →   "+info.anchor))
    if (info.suggestions.length) {
      const choices = node("div","choices")
      choices.setAttribute("role","listbox")
      choices.setAttribute("aria-label","Completions")
      for (const [i,item] of info.suggestions.entries()) {
        const button = node("button")
        button.id = "completion-"+i
        button.setAttribute("role","option")
        button.tabIndex = -1
        const title = item.kind==="function" ? item.name+"(" : item.name
        button.append(node("strong","",title),node("span","",item.description))
        button.onpointerdown = e => e.preventDefault()
        button.onclick = () => choose(i)
        choices.append(button)
      }
      popup.append(choices,node("small","","↑ ↓  Choose     Tab  Insert     Enter  Apply"))
    }
    popup.hidden = popup.childElementCount===0
    if (info.suggestions.length) highlight(0)
  }

  function snapshot() {
    return [state().revision,input.selectionStart,input.selectionEnd,input.value].join(":")
  }

  function assist() {
    return rpc("assist",state().revision,input.selectionStart,input.value)
  }

  function update() {
    dismiss()
    if (!state().editing || !input.value.startsWith("=") || input.selectionStart!==input.selectionEnd) return
    const id = version
    context = snapshot()
    timer = setTimeout(async () => {
      try {
        const list = await directory()
        if (id!==version) return
        const info = await assist()
        if (id===version && snapshot()===context) showInfo(info,list)
      } catch (err) {
        if (id===version) announce(err.message)
      }
    },85)
  }

  function results(list) {
    const needle = search.value.trim().toUpperCase()
    const matches = list.filter(s => s.name.includes(needle) || s.purpose.toUpperCase().includes(needle))
    const host = $("results")
    host.replaceChildren()
    if (!matches.length) host.append(node("p","","No matching functions"))
    for (const item of matches) {
      const button = node("button")
      button.append(node("strong","",item.name+"("+item.arguments+")"),
        node("span","",item.purpose),node("code","",item.example))
      button.onclick = () => {
        picker.close()
        if (!state().editing) begin("=")
        const prefix = input.value.startsWith("=") ? "" : "="
        insert(prefix+item.name+(item.arguments ? "(" : "()"))
      }
      host.append(button)
    }
    host.scrollTop = 0
  }

  async function library() {
    try {
      dismiss()
      const list = await directory()
      search.value = ""
      search.oninput = () => results(list)
      search.onkeydown = e => {
        if (e.key==="Enter") $("results").querySelector("button")?.click()
        if (e.key==="ArrowDown") { e.preventDefault(); $("results").querySelector("button")?.focus() }
      }
      results(list)
      picker.showModal()
      search.focus()
    } catch (err) { announce(err.message) }
  }

  async function preview() {
    dismiss()
    const id = version
    const s = state()
    try {
      const value = await rpc("preview",s.revision,s.address,input.value)
      if (version!==id) return
      popup.replaceChildren(node("p","","Preview · "+s.address),
        node("strong","preview-value",value.label || "Blank"),
        node("p","",value.changed ? "Downstream formulas · "+value.downstream : "No change"))
      if (value.inputs) popup.append(node("p","","Inputs · "+value.inputs.trim().split("\n").join(", ")))
      popup.hidden = false
    } catch (err) {
      if (id===version) announce(err.message)
    }
  }

  async function anchor() {
    const before = snapshot()
    try {
      const h = await assist()
      if (snapshot()!==before || !state().editing) return
      if (h.anchor) insert(h.anchor,h.start,h.end)
      else announce("Place the caret inside a cell reference")
    } catch (err) { announce(err.message) }
  }

  function key(e) {
    if (e.isComposing) return false
    if (e.key==="F4") anchor()
    else if (e.key==="F9") preview()
    else if (e.key==="Escape" && !popup.hidden) dismiss()
    else if (answer?.suggestions.length && e.key==="Tab" && !e.shiftKey) choose(selected)
    else if (answer?.suggestions.length && e.key==="ArrowDown") highlight(selected+1)
    else if (answer?.suggestions.length && e.key==="ArrowUp") highlight(selected-1)
    else return false
    e.preventDefault()
    return true
  }

  $("fx").onclick = library
  $("preview").onpointerdown = e => e.preventDefault()
  $("preview").onclick = preview
  input.addEventListener("selectionchange",() => { if (context!==snapshot()) update() })
  return {update,dismiss,key,insert}
}
