# Changelog

## 0.20.0

Folio builds with [Blood](https://blood-lang.org) itself, and the editor runs in a [web page](https://onenoted.github.io/blood-folio/) without a server.

New:

- The page has a live sheet: drag a number and see every cell that follows from it, or click a result to see where it comes from.
- The editor calculates in the page, works without a connection after the first visit, and opens files that you drop on it.
- 24 functions: ABS, SIGN, INT, TRUNC, MOD, SQRT, POWER, EXP, LN, LOG, LOG10, PI, ROUNDUP, ROUNDDOWN, CEILING, FLOOR, IFNA, IFS, SWITCH, XOR, DAYS, MAXIFS, MINIFS and XLOOKUP. There are 133 now.
- `--help` for every command, `--json` for reports, and `-` for standard input.
- `folio.wasm` and `folio.js` for your own pages.
- Programs for Linux and macOS.

Changed:

- A cell without a format shows 15 digits, so `=0.1+0.2` shows 0.3.
- `ROUND(-1.005,2)` is -1.01, as in Excel. It was -1.
- `AVERAGE()` without arguments is `#VALUE!`. It was `#DIV/0!`.
- `SUMIFS` and its relatives give `#VALUE!` if the ranges have different shapes. They gave 0.
- `seek` finds exact answers in linear models, such as 140 instead of 140.00000000116.
- Wildcards in ODS files mean the same in LibreOffice.
- `source` and `label` are `get --show input` and `get --show label`.
- `xlsx`, `ods` and `import` are `convert`, and `map` is `translate`.
- `inputs` is `trace`, `dependents` is `impact`, and `uses NAME` is `names FILE NAME`.
- Scripts print `calculated 15` instead of `recalculated 15`.

Gone:

- `worker`, the server behind the old editor.
- `copy`, `shift` and `view`, which served the old test scripts and the editor.
- Peak stack, pauses and restarts in `profile`.

## Earlier versions

- 0.19.0: OpenDocument spreadsheets
- 0.18.0: what-if tables and goal seeking
- 0.17.0: loans and cash flows
- 0.16.0: long chains of formulas, and a profile of the work
- 0.15.0: rules for inputs, with drop-down lists
- 0.14.0: audit, trace, impact and paths
- 0.13.0: find, replace and translation by a table
- 0.12.0: function search, suggestions and previews
- 0.11.0: statistics, fitted lines and charts of a selection
- 0.10.0: text functions
- 0.9.0: named ranges
- 0.8.0: dates, times and working days
- 0.7.0: inserting, deleting and sorting rows, columns and sheets
- 0.6.0: lookups and conditional sums
- 0.5.0: the editor in the browser
- 0.4.0: CSV and TSV tables, and undo
- 0.3.0: Excel workbooks
- 0.2.0: edits that calculate only what depends on them, and scripts
- 0.1.0: linked sheets with formulas
