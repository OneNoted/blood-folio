import {$,node} from "./grid.js"
import {ask} from "./client.js"

export function findDialog(sheet,selection) {
  const box = $("search")
  const input = $("needle")
  const kind = $("search-in")
  const results = $("matches")
  const status = $("match-count")
  let pending = 0, offset = 0, proposal
  let response = null

  function search() {
    return {
      text:input.value,
      within:kind.value,
      match_case:$("case").checked,
      whole_cell:$("whole-cell").checked,
      range:{all:null,sheet,selection}[$("scope").value],
    }
  }

  function reset() {
    proposal = null
    ++pending
    const editable = kind.value==="text" || kind.value==="formula"
    $("new-text").hidden = !editable
    $("review").hidden = !editable
    $("review").disabled = true
    $("replace-all").hidden = true
    $("pages").hidden = true
    $("locate").disabled = input.value===""
    status.textContent = editable ? "Review replacements before applying." : "Calculated results are read-only."
    results.replaceChildren()
  }

  async function find(start) {
    reset()
    if (!input.value) return
    const id = pending
    status.textContent = "Searching…"
    try {
      const result = await ask({ask:"find",search:search(),skip:start})
      if (id!==pending || !box.open) return
      offset = start
      status.textContent = result.occurrences+" matches · "+result.cells+" cells"
      for (const hit of result.hits) {
        const button = node("button","hit")
        button.append(node("strong","",hit.address),node("span","",hit.excerpt))
        button.onclick = () => { response = {address:hit.address}; box.close() }
        results.append(button)
      }
      $("review").disabled = result.cells===0
      $("pages").hidden = result.cells<=50
      $("earlier").disabled = offset===0
      $("later").disabled = offset+50>=result.cells
      $("page-label").textContent = 1+offset+"–"+(offset+result.hits.length)
      results.scrollTop = 0
    } catch (err) {
      if (id===pending) status.textContent = err.message
    }
  }

  async function review() {
    const id = ++pending
    const data = {search:search(),with:$("replacement").value}
    status.textContent = "Checking replacements…"
    $("review").disabled = true
    try {
      const report = await ask({ask:"propose",...data})
      if (id!==pending || !box.open) return
      status.textContent = report.cells+" cells would change · "+report.downstream+" downstream"
      results.replaceChildren()
      for (const sample of report.examples) {
        const row = node("div","sample")
        row.append(node("strong","",sample.address),node("del","",sample.before),node("ins","",sample.after||"(empty text)"))
        results.append(row)
      }
      if (report.cells>report.examples.length) results.append(node("p","","Showing the first five changes."))
      proposal = data
      $("review").disabled = false
      $("replace-all").textContent = "Replace in "+report.cells+" cells"
      $("replace-all").hidden = report.cells===0
      results.scrollTop = 0
    } catch (err) {
      if (id===pending) status.textContent = err.message
    }
  }

  box.oninput = e => {
    if (e.target.id==="replacement") {
      ++pending
      proposal = null
      $("replace-all").hidden = true
      $("review").disabled = input.value===""
      if (results.querySelector(".sample")) results.replaceChildren()
      status.textContent = "Review replacements before applying."
    } else reset()
  }
  box.onkeydown = e => {
    if (e.key==="Enter" && e.target.tagName==="INPUT") {
      e.preventDefault()
      find(0)
    }
  }
  $("locate").onclick = () => find(0)
  $("review").onclick = review
  $("earlier").onclick = () => find(offset-50)
  $("later").onclick = () => find(offset+50)
  $("replace-all").onclick = () => {
    if (!proposal) return
    response = proposal
    box.close()
  }
  reset()
  box.showModal()
  input.select()
  return new Promise(resolve => {
    box.onclose = () => { ++pending; resolve(response) }
  })
}
