# Folio

An offline spreadsheet with a Blood calculation engine, browser editor and command line. Work across linked sheets, trace dependencies and exchange live formulas with XLSX and ODS.

![Folio showing the Harbor editions workbook with a selection chart](docs/editor.png)

## Build

Install [Blood](https://blood-lang.org). The tasks in [mise.toml](mise.toml) are optional short names for the same commands.

```sh
blood pkg update
mkdir -p build && blood build -o build/folio
build/folio --help
blood test
```

## Browser editor

Run `mise run editor` and open the printed address. It builds the page into `build/site`, which any static web server can host. The page starts with [Harbor editions](examples/harbor.folio), and **Open** reads a file of yours. The same Blood engine as in the command line runs in the page as WebAssembly and holds the workbook in memory. Download changes before closing the page. Your original file stays untouched.

Type to replace a cell, press F2 to edit or use the formula bar. Drag a range for statistics and a chart. Click a single cell to trace its dependencies. Use the address box to jump beyond the current 60 × 24 window. The [editor guide](docs/releases/v0.5.0.md) covers formatting and clipboard behavior. `mise run browser` needs Chromium and runs in a temporary profile.

## Estimate a print run

Run `build/folio csv examples/press.folio` to calculate [three editions](examples/press.folio) using material and selling prices on a second sheet. The shop needs 255 sheets, has 45 left over and expects a surplus of 624.90 if every copy sells. Change Rates B6 to 200 to see the status change to Order paper.

```sh
build/folio calc '=ROUND(120*(0.4+0.12*2)+18,2)'
build/folio get examples/press.folio F5 B7 B8
build/folio get examples/press.folio D2 --show input
build/folio csv examples/press.folio 'Rates!A1:B6'
```

`get` prints one result per address. `--show input` prints the raw input and `--show label` the formatted result. `csv` exports calculated values with CRLF row endings. A missing range selects the first sheet’s used rectangle. Unqualified addresses refer to the first sheet on the command line and the containing sheet in a formula.

## Write a workbook

```text
[Order]
A1 Copies
B1 30
A2 Total
B2 =B1*'Price list'!$B$1

[Price list]
A1 Each
B1 3.50
```

Each nonempty row is a sheet header or a cell address followed by whitespace and input. Omit the first header to start in Sheet1. Surround sheet names containing spaces with single quotes in formulas and double any apostrophe inside. Assign each location once. Input is trimmed. Use an initial apostrophe for literal text such as `'007` or `'=not a formula`. Other inputs can be decimals, percentages, TRUE, FALSE, errors, plain text or formulas beginning with =.

Formulas use double-quoted strings, arithmetic operators, postfix percent, comparisons and & for concatenation. Operators of equal precedence associate left to right. Unary signs bind before powers. Use SUM, PRODUCT, MIN, MAX, AVERAGE, COUNT, COUNTA, COUNTBLANK, ROUND, IF and IFERROR. Aggregates ignore referenced text and logical values for arithmetic. IF calculates only the selected branch. A circular reference reports #CYCLE! and cannot be masked by IFERROR. Calculation errors are cell values. Invalid source files and command arguments exit with status 2.

## Scope

Numbers are binary64. Rounding can differ from decimal arithmetic near ties. Text comparisons and sheet lookup ignore ASCII case. A workbook can have up to 256 sheets and 100,000 stored cells on a sparse A1 to XFD1048576 grid. Each aggregate or CSV selection accepts up to 100,000 locations. Formulas have limits of 1,024 nodes and 64 nested levels. Deep dependency chains use an explicit stack. Workbooks and CSV output are limited to 16 MiB. CSV contains literal text as entered, so review untrusted input before opening exported CSV in software that interprets formulas.

`mise run libreoffice` compares 609 formulas and six workbooks with LibreOffice.

## Editing

Run the last command below for a complete scenario. The [editing guide](docs/releases/v0.2.0.md) covers incremental calculations, range copies and script assertions.

```sh
build/folio trace examples/press.folio D2
build/folio impact examples/press.folio Rates!B3
build/folio run examples/press.folio examples/reprint.plan build/reprint.folio
```

The native writer sorts cells by row and column, preserving sheet order and formulas. Use the escaped form `A1: "text\nwith a line break"` for inputs with significant outer whitespace, tabs or line breaks. It accepts backslash escapes for double quote, backslash, n, r and t.

## OpenDocument interchange

Use `build/folio convert examples/market.folio settlement.ods` to export a linked spreadsheet, or open .ods files directly in the editor and CLI. Keep the original file when converting. The [OpenDocument guide](docs/releases/v0.19.0.md) covers supported formats and omitted features.

## XLSX interchange

```sh
build/folio convert examples/press.folio estimate.xlsx
build/folio get estimate.xlsx F5
build/folio run estimate.xlsx examples/reprint.plan revised.xlsx
build/folio convert revised.xlsx revised.folio
```

All commands can open .xlsx files. Use a fresh destination. Folio preserves supported cell values and formulas, including a limited set of styles and widths. Other workbook features can be lost. See the [interchange guide](docs/releases/v0.3.0.md) for limitations and the independent LibreOffice recalculation test.

## Tables and editor integration

Open a CSV or TSV file wherever you would use a workbook path. To populate an existing model, use `build/folio paste examples/press.folio Rates!B2 prices.csv result.xlsx`. Automatic import keeps formulas literal. See the [table and selection guide](docs/releases/v0.4.0.md) for other modes.

Use `inspect FILE RANGE` for statistics. Every report command prints JSON with `--json`. The [engine guide](docs/engine.md) shows how a web page keeps a workbook, its results and its undo history in memory.

## Lookups and conditional summaries

Run `build/folio csv examples/dispatch.folio` or open that file in the editor for an eight-stop delivery manifest. The [lookup guide](docs/releases/v0.6.0.md) covers exact and approximate matches, INDEX, conditional totals, wildcards, logic and reference functions.

## Arrange rows, columns and sheets

Use the Arrange menu or run `build/folio run examples/dispatch.folio examples/priority.plan` for a scripted copy, sort, insertion and rename. The [structural editing guide](docs/releases/v0.7.0.md) explains how references move and when edits fail.

## Schedules

Open `examples/bindery.folio` in the editor or run `build/folio run examples/bindery.folio examples/closure.plan` to see holiday-aware deadlines. Use `get FILE CELL --show label` for formatted results and `get` alone for numeric serials. The [calendar guide](docs/releases/v0.8.0.md) covers date and time entry, month boundaries and business days.

## Named ranges

Run `build/folio run examples/market.folio examples/market.plan` or open `examples/market.folio` in the editor and type Tickets in the address box. Use **Arrange → Named ranges** to choose, rename or reassign a range. The [names guide](docs/releases/v0.9.0.md) covers formula uses, scripted edits, tracing, and Excel import limits.

## Cleaning imported records

Try `build/folio run examples/crates.csv examples/crates.plan` to turn a mixed CSV manifest into packing labels. The [text guide](docs/releases/v0.10.0.md) covers Unicode positions, case mapping, cleanup, joins, replacement, search and export.

## Statistics and charts

Run `build/folio run examples/calibration.folio examples/calibration.plan` for a printing-time estimate. Open `examples/calibration.folio` in the editor and select A2:B13 to explore the fitted line. See the [statistics guide](docs/releases/v0.11.0.md) for histogram bins, paired observations and workbook formulas.

## Formula tools

Use **ƒx** in the editor or `build/folio functions regression` to search by purpose. Press F4 over a reference to cycle anchors and F9 to preview a draft. The [formula editing guide](docs/releases/v0.12.0.md) covers suggestions, keyboard use and dependency impact.

## Find and replace

Press Ctrl F in the grid or try `build/folio find examples/dispatch.folio Dock`. The [search guide](docs/releases/v0.13.0.md) covers previews, scoped replacement and simultaneous dictionary mapping.

## Diagnose formulas

Open `examples/checklist.folio` in the editor for a broken estimate. Choose **Arrange → Review workbook**, or select a cell to inspect Trace, Impact and Audit in Details. The [diagnostics guide](docs/releases/v0.14.0.md) covers live cycles, static graph paths and the repair script.

## Validate inputs

Open `examples/intake.folio` in the editor and choose a destination in column B. Use **Arrange → Validate inputs** to set ranges, or list them with `build/folio rules examples/intake.folio`. The [validation guide](docs/releases/v0.15.0.md) covers batch acceptance, audits and Excel restrictions.

## Measure recalculation

Run `build/folio profile examples/intake.folio D2 45` to see which formulas would recalculate after changing the copy count. Use **Work** in workbook review for a clickable ranking. Scripts accept `profile`, `profile CELL` and `profile-edit CELL INPUT` for a tabular report. See the [profiling guide](docs/releases/v0.16.0.md) for the meaning of the counters.

## Model periodic cash flows

Open `examples/kiln.folio` in the editor for a fictional studio’s two-year kiln study. Run `build/folio run examples/kiln.folio examples/kiln.plan` to check a production change and a zero-interest scenario. The [cash-flow guide](docs/releases/v0.17.0.md) covers ten functions, signs, timing and numerical limits.

## What-if analysis

Select a formula and choose **Arrange → What if** to vary one or two inputs or seek a particular output. The [scenario guide](docs/releases/v0.18.0.md) has examples.

![A two-input sensitivity grid](docs/study.png)
