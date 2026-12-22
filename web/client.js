let queue = Promise.resolve()

async function send(op, revision, location, body, binary) {
  const request = new Blob([op, "\n", String(revision), "\n", location, "\n", body], {type: "application/octet-stream"})
  const response = await fetch("/command", {method:"POST", body:request})
  if (!response.ok) throw new Error(await response.text() || "Workbook request failed")
  return binary ? response.blob() : response.json()
}

export function rpc(op, revision, location = "", body = "", binary = false) {
  const task = queue.then(() => send(op,revision,location,body,binary))
  queue = task.catch(() => {})
  return task
}

export function download(blob, title, type) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = (title.trim() || "Workbook") + "." + type
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
