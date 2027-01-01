import {loadFolio} from "../folio.js"

const workbook = loadFolio(fetch("../folio.wasm"))

export const ask = async request => (await workbook).ask(request)
export const openBook = async (kind,file) => (await workbook).open(kind,file)
export const saveBook = async (kind,range) => (await workbook).save(kind,range)
export const saveLosses = async () => (await workbook).saveLosses()

export function download(bytes, title, type) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([bytes]))
  link.download = (title.trim() || "Workbook") + "." + type
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
