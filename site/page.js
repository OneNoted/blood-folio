import {loadFolio} from "./folio.js"
import {Sheet} from "./sheet.js"
import {goal} from "./goal.js"
import {functions} from "./functions.js"
import {leave} from "./carry.js"

const $ = id => document.getElementById(id)
const [folio,bakery,book] = await Promise.all([
  loadFolio(fetch("folio.wasm")),
  loadFolio(fetch("folio.wasm")),
  fetch("harbor.folio").then(response => response.arrayBuffer()),
])
folio.open("folio",new Uint8Array(book))
let refresh = () => {}
const sheet = new Sheet(folio,() => refresh())
refresh = goal(sheet)
functions(bakery)

async function carry(name,file) {
  await leave(name,file)
  location.href = "editor/"
}

async function open(file) {
  const kind = file.name.split(".").pop().toLowerCase()
  $("file-note").className = ""
  $("file-note").textContent = "Reading "+file.name
  try {
    if (!["xlsx","ods","csv","tsv","folio"].includes(kind)) throw new Error("choose an .xlsx, .ods, .csv, .tsv or .folio file")
    const reader = await loadFolio(fetch("folio.wasm"))
    reader.open(kind,new Uint8Array(await file.arrayBuffer()))
    await carry(file.name,file)
  } catch (error) {
    $("file-note").className = "wrong"
    $("file-note").textContent = file.name+": "+error.message
  }
}

$("open").disabled = false
$("open").onclick = () => $("file").click()
$("file").onchange = async () => {
  const [file] = $("file").files
  $("file").value = ""
  if (file) await open(file)
}
$("carry").onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return
  event.preventDefault()
  carry("Harbor editions.folio",folio.save("folio"))
}
document.ondragover = event => event.preventDefault()
document.ondrop = event => {
  event.preventDefault()
  const [file] = event.dataTransfer.files
  if (file) open(file)
}

const tabs = new Map([...document.querySelectorAll(".tabs a")].map(tab => [tab.hash.slice(1),tab]))
const seen = new IntersectionObserver(entries => {
  for (const {isIntersecting,target} of entries) {
    if (!isIntersecting) continue
    for (const tab of tabs.values()) tab.removeAttribute("aria-current")
    const tab = tabs.get(target.id)
    tab.setAttribute("aria-current","true")
    const strip = tab.parentNode
    strip.scrollLeft = tab.offsetLeft-strip.clientWidth/2+tab.offsetWidth/2
  }
},{rootMargin:"-45% 0px -54% 0px"})
for (const id of tabs.keys()) seen.observe($(id))

navigator.serviceWorker?.register("offline.js")
