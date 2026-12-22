# Folio

An offline spreadsheet with a Blood calculation engine, browser editor and command line. Work across linked sheets, trace dependencies and exchange live formulas with XLSX and ODS.

![Folio showing the Harbor editions workbook with a selection chart](docs/editor.png)

## Build

Install [mise](https://mise.jdx.dev/) and review [mise.toml](mise.toml). Mise builds the pinned [Transfusion](https://github.com/AfkaraLP/transfusion) interpreter once and shares it between projects.

```sh
mise trust
mise install
mise run test
mise run run -- --help
```

## Browser editor

Run `mise run editor` and open the printed loopback address. Start with [Harbor editions](examples/harbor.folio) or pass a local workbook with `mise run editor -- my.xlsx`. One Blood process holds the workbook in memory. Download changes before closing the server. Your original file stays untouched.

Type to replace a cell, press F2 to edit or use the formula bar. Drag a range for statistics and a chart. Click a single cell to trace its dependencies. Use the address box to jump beyond the current 60 × 24 window. The [editor guide](docs/releases/v0.5.0.md) covers formatting and clipboard behavior. `mise run browser` needs Chromium and runs in a temporary profile.

## Estimate a print run

Run `mise run demo` to calculate [three editions](examples/press.folio) using material and selling prices on a second sheet. The shop needs 255 sheets, has 45 left over and expects a surplus of 624.90 if every copy sells. Change Rates B6 to 200 to see the status change to Order paper.

```sh
mise run run -- calc '=ROUND(120*(0.4+0.12*2)+18,2)'
mise run run -- get examples/press.folio F5 B7 B8
mise run run -- source examples/press.folio D2
mise run run -- csv examples/press.folio 'Rates!A1:B6'
mise run run -- copy '=B2*Rates!$B$5' 3 0
mise run run -- shift "'Print runs'!A1:F4" 1 1
mise run oracle
```

`get` prints one result per address. `source` retrieves raw input. `csv` exports calculated values with CRLF row endings. A missing range selects the first sheet’s used rectangle. Unqualified addresses refer to the first sheet on the command line and the containing sheet in a formula. `copy` moves every reference in a formula by the given row and column offsets. `shift` translates a single address or range.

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

`mise run oracle` checks the print budget against Python decimal arithmetic and compares 200 generated range results against independent list calculations.

## Editing

Run `mise run reprint` for a complete scenario. The [editing guide](docs/releases/v0.2.0.md) covers incremental calculations, range copies and script assertions. Use `mise run scenarios` to check cache behavior against an independent model.

```sh
mise run run -- inputs examples/press.folio D2
mise run run -- dependents examples/press.folio Rates!B3
mise run run -- run examples/press.folio examples/reprint.plan build/reprint.folio
```

The native writer sorts cells by row and column, preserving sheet order and formulas. Use the escaped form `A1: "text\nwith a line break"` for inputs with significant outer whitespace, tabs or line breaks. It accepts backslash escapes for double quote, backslash, n, r and t.

## OpenDocument interchange

Use `mise run run -- ods examples/market.folio settlement.ods` to export a linked spreadsheet, or open .ods files directly in the editor and CLI. Keep the original file when converting. The [OpenDocument guide](docs/releases/v0.19.0.md) covers supported formats, omitted features and the independent checks in `mise run odf` and `mise run calc-odf`.

## XLSX interchange

```sh
mise run run -- xlsx examples/press.folio estimate.xlsx
mise run run -- get estimate.xlsx F5
mise run run -- run estimate.xlsx examples/reprint.plan revised.xlsx
mise run run -- import revised.xlsx revised.folio
mise run exchange
```

All commands can open .xlsx files. Use a fresh destination. Folio preserves supported cell values and formulas, including a limited set of styles and widths. Other workbook features can be lost. See the [interchange guide](docs/releases/v0.3.0.md) for limitations and the independent LibreOffice recalculation test.

## Tables and editor integration

Open a CSV or TSV file wherever you would use a workbook path. To populate an existing model, use `mise run run -- paste examples/press.folio Rates!B2 prices.csv result.xlsx`. Automatic import keeps formulas literal. See the [table and selection guide](docs/releases/v0.4.0.md) for other modes.

Use `view FILE RANGE` for sparse JSON data, `inspect FILE RANGE` for statistics, or the [worker protocol](docs/worker.md) to keep edits, recalculation state and undo history in memory. Run `mise run protocol` for a pipe and table integration test.

## Lookups and conditional summaries

Run `mise run dispatch` or `mise run editor -- examples/dispatch.folio` for an eight-stop delivery manifest. The [lookup guide](docs/releases/v0.6.0.md) covers exact and approximate matches, INDEX, conditional totals, wildcards, logic and reference functions. Run `mise run queries` for the Python comparison.

## Arrange rows, columns and sheets

Use the Arrange menu or run `mise run priority` for a scripted copy, sort, insertion and rename. The [structural editing guide](docs/releases/v0.7.0.md) explains how references move and when edits fail. Run `mise run structure` to check against independent row and column models.

## Schedules

Try `mise run editor -- examples/bindery.folio` or `mise run schedule` to see holiday-aware deadlines. Use `label FILE CELL` for formatted results and `get` for numeric serials. The [calendar guide](docs/releases/v0.8.0.md) covers date and time entry, month boundaries and business days. `mise run dates` checks 280 expressions against Python.

## Named ranges

Run `mise run market` or open `mise run editor -- examples/market.folio` and type Tickets in the address box. Use **Arrange → Named ranges** to choose, rename or reassign a range. The [names guide](docs/releases/v0.9.0.md) covers formula uses, scripted edits, tracing, and Excel import limits.

## Cleaning imported records

Try `mise run crates` to turn a mixed CSV manifest into packing labels. The [text guide](docs/releases/v0.10.0.md) covers Unicode positions, case mapping, cleanup, joins, replacement, search and export. Use `mise run strings` to check 250 expressions against Python.

## Statistics and charts

Run `mise run calibration` for a printing-time estimate. Open `mise run editor -- examples/calibration.folio` and select A2:B13 to explore the fitted line. See the [statistics guide](docs/releases/v0.11.0.md) for histogram bins, paired observations and workbook formulas. Run `mise run statistics` for independent comparisons.

## Formula tools

Use **ƒx** in the editor or `mise run run -- functions regression` to search by purpose. Press F4 over a reference to cycle anchors and F9 to preview a draft. The [formula editing guide](docs/releases/v0.12.0.md) covers suggestions, keyboard use and dependency impact. Run `mise run assistance` for worker-level verification.

## Find and replace

Press Ctrl F in the grid or try `mise run run -- find examples/dispatch.folio Dock`. The [search guide](docs/releases/v0.13.0.md) covers previews, scoped replacement and simultaneous dictionary mapping. Run `mise run search` to verify the workflow with CSV and XLSX.

## Diagnose formulas

Open `mise run editor -- examples/checklist.folio` for a broken estimate. Choose **Arrange → Review workbook**, or select a cell to inspect Trace, Impact and Audit in Details. The [diagnostics guide](docs/releases/v0.14.0.md) covers live cycles, static graph paths and the repair script. Run `mise run audit` to verify the workflow.

## Validate inputs

Open `mise run editor -- examples/intake.folio` and choose a destination in column B. Use **Arrange → Validate inputs** to set ranges, or list them with `mise run run -- rules examples/intake.folio`. The [validation guide](docs/releases/v0.15.0.md) covers batch acceptance, audits and Excel restrictions. Run `mise run validation` to test native and XLSX forms.

## Measure recalculation

Run `mise run run -- profile examples/intake.folio D2 45` to see which formulas would recalculate after changing the copy count. Use **Work** in workbook review for a clickable ranking. Scripts accept `profile`, `profile CELL` and `profile-edit CELL INPUT` for a tabular report. See the [profiling guide](docs/releases/v0.16.0.md) for the meaning of the counters and `mise run depth` for deep dependency tests.

## Model periodic cash flows

Run `mise run editor -- examples/kiln.folio` for a fictional studio’s two-year kiln study. Run `mise run kiln` to check a production change and a zero-interest scenario. The [cash-flow guide](docs/releases/v0.17.0.md) covers ten functions, signs, timing, numerical limits and `mise run finance`.

## What-if analysis

Select a formula and choose **Arrange → What if** to vary one or two inputs or seek a particular output. Run `mise run whatif` to check the [scenario guide](docs/releases/v0.18.0.md) examples and independent numerical models.

![A two-input sensitivity grid](docs/study.png)
