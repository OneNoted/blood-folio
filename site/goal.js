import {dollars} from "./sheet.js"

const $ = id => document.getElementById(id)

export function goal(sheet) {
  const edition = $("edition"), wanted = $("wanted"), price = $("price"), use = $("use")
  let found, frame

  function seek() {
    const target = "Editions!G"+(edition.selectedIndex+2)
    const text = wanted.value.trim().replace(/[$,]/g,"")
    found = undefined
    price.className = "none"
    if (!text || !Number.isFinite(Number(text))) price.value = "Type a number of dollars."
    else {
      try {
        const answer = sheet.book.ask({ask:"seek",goal:{target,cell:"Rates!B5",wanted:Number(text),low:0,high:1000,whole:false}})
        const {input,label} = answer.attempts[answer.chosen]
        found = answer.matched ? input : undefined
        price.className = answer.matched ? "" : "none"
        price.value = answer.matched ? dollars.format(input) : "No price does that. The nearest result is "+label+"."
      } catch (error) {
        price.value = "No price from $0 to $1,000 does that."
      }
    }
    use.disabled = found===undefined
  }

  function sweep() {
    const target = "Editions!G"+(edition.selectedIndex+2)
    document.querySelector(".sweep caption b").textContent = edition.value
    let table
    try {
      table = sheet.book.ask({
        ask:"sweep",target,
        across:{cell:target.replace("G","D"),first:110,last:170,count:5},
        down:{cell:"Rates!B5",first:4,last:6,count:5},
      })
    } catch {
      return
    }
    const numbers = table.results.flat().map(result => result.number).filter(number => number!==null)
    const least = Math.min(...numbers), most = Math.max(...numbers)
    const cells = document.querySelectorAll(".sweep td")
    for (const [i,result] of table.results.flat().entries()) {
      cells[i].textContent = result.label
      const place = most>least && result.number!==null ? 2*(result.number-least)/(most-least)-1 : 0
      cells[i].style.backgroundColor = `hsl(${place<0 ? 32 : 155} 62% ${98-Math.abs(place)*18}%)`
    }
  }

  function refresh() {
    frame ??= requestAnimationFrame(() => {
      frame = undefined
      seek()
      sweep()
    })
  }

  edition.disabled = false
  wanted.readOnly = false
  edition.onchange = refresh
  wanted.oninput = refresh
  use.onclick = () => {
    if (!sheet.set("Rates!B5",String(Math.round(found*100)/100))) return
    sheet.choose("Rates!B5")
    $("sheet").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"})
  }
  refresh()
  return refresh
}
