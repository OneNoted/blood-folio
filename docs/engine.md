# Folio in a web page

`site/build.sh` builds the Blood engine as `folio.wasm`. [folio.js](../wasm/folio.js) loads it.

```js
import {loadFolio} from "./folio.js"

const folio = await loadFolio(fetch("folio.wasm"))
folio.open("csv",new TextEncoder().encode("Copies,30\nTotal,"))
folio.ask({ask:"edit",edit:{do:"set",cell:"B2",input:"=B1*3.5"}})
folio.ask({ask:"view",range:"A1:B2"})
const file = folio.save("xlsx")
folio.close()
```

`open` takes folio, xlsx, ods, csv or tsv and the bytes of the file. It returns the history and `losses`, a list of sentences about what the file holds and Folio does not. `save` takes the same names, and a range for csv, and returns bytes. A failed call throws an error with a message for people and leaves the workbook as it was.

`ask` sends one request and returns its answer.

| Request | Fields | Answer |
| --- | --- | --- |
| view | range | cells, sheets, names, rules and history |
| inspect | range | statistics, histogram and fitted line |
| trace | cell | the steps of a calculation |
| audit | skip | errors and warnings |
| impact | cell, skip | cells that depend on it |
| path | from, to | addresses between two cells |
| profile | work | formulas ranked by the work they cause |
| find | search, skip | matching cells |
| propose, replace | search, with | the changes, tried or made |
| preview | cell, input | result and impact of an input |
| assist | draft, caret | suggestions and the argument at the caret |
| functions | | every function with an example |
| sweep | target, across, down | a table of results |
| seek | goal | the attempts and the chosen one |
| edit | edit | history |
| undo, redo | | history |

The history has a `revision` and the number of steps that `undo` and `redo` can take. An edit that changes nothing adds no step.

| Edit | Fields |
| --- | --- |
| set | cell, input |
| choose | cell, choice |
| clear | range |
| style | range, style |
| width | range, characters |
| fill | from, range |
| copy | from, cell |
| paste | cell, table, reading |
| insert_rows, delete_rows, insert_columns, delete_columns | range |
| sort | range, by |
| define | name, range |
| undefine | name |
| rename_name | name, to |
| validate | range, rule |
| unvalidate | range |
| add_sheet | name |
| rename_sheet | sheet, to |
| duplicate_sheet | sheet, name |
| remove_sheet | sheet |

A `search` has `text`, `within`, `match_case`, `whole_cell` and `range`. A `work` is `{kind:"workbook"}`, `{kind:"cell",cell:"B2"}` or `{kind:"change",cell:"B2",input:"45"}`. `across`, `down` and `goal` have the fields that [scenario.js](../site/editor/scenario.js) fills in. The caret of `assist` counts UTF-16 code units, as a text field does.
