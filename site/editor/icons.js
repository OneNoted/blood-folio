const paths = {
  search: "M16 16l5 5 M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15",
  new: "M5 3h10l4 4v14H5z M14 3v5h5 M9 14h6m-3-3v6",
  folder: "M3 19V5h7l2 3h9v3 M3 19l3-8h16l-3 8z",
  download: "M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5",
  down: "m6 9 6 6 6-6", up: "m6 15 6-6 6 6",
  undo: "M8 5 3 10l5 5 M4 10h10a6 6 0 0 1 6 6v2",
  redo: "m16 5 5 5-5 5 M20 10H10a6 6 0 0 0-6 6v2",
  copy: "M8 8h12v13H8z M15 5V3H4v13h1",
  paste: "M8 5H5v16h14V5h-3 M9 3h6v4H9z M9 12h6m-6 4h4",
  palette: "m3 13 10-10 8 8-10 10z M4 12h15 M6 2l8 8 M20 17q-3 4 0 4t0-4",
  sum: "M18 7V4H6l7 8-7 8h12v-3",
  fillDown: "M4 3h16v5H4z M12 11v10m-4-4 4 4 4-4",
  fillRight: "M3 4h5v16H3z M11 12h10m-4-4 4 4-4 4",
  erase: "m3 14 11-11 7 7-10 10H9z M8 9l7 7 M10 20h11",
  width: "M3 3v18m18-18v18M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3",
  side: "M3 4h18v16H3z M14 4v16 M17 8h1m-1 4h1",
  x: "M6 6l12 12M6 18 18 6", check: "m4 12 5 5L20 6",
  plus: "M12 4v16M4 12h16",
  chart: "M4 20V4m0 16h16M8 16v-4m5 4V6m5 10V9",
  keyboard: "M2 5h20v14H2zM5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15h8",
}

export function drawIcons() {
  const ns = "http://www.w3.org/2000/svg"
  for (const host of document.querySelectorAll("[data-icon]")) {
    const svg = document.createElementNS(ns, "svg")
    svg.setAttribute("viewBox", "0 0 24 24")
    svg.setAttribute("aria-hidden", "true")
    svg.classList.add("icon")
    const path = document.createElementNS(ns, "path")
    path.setAttribute("d", paths[host.dataset.icon])
    svg.append(path)
    host.prepend(svg)
    if (host.title) host.setAttribute("aria-label", host.title)
  }
}
