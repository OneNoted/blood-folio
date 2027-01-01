# Folio

[![CI](https://github.com/OneNoted/blood-folio/actions/workflows/ci.yml/badge.svg)](https://github.com/OneNoted/blood-folio/actions/workflows/ci.yml)

Folio is an offline spreadsheet for the browser and the command line. It opens and saves Excel, OpenDocument and CSV files, and shows where every number comes from.

[**Try the live sheet**](https://onenoted.github.io/blood-folio/) · [Editor](https://onenoted.github.io/blood-folio/editor/) · [Guides](docs) · [Downloads](https://github.com/OneNoted/blood-folio/releases/latest)

[![A sheet of twelve print editions. The sale price is selected on a second sheet, and the 39 cells that follow from it are green](docs/folio.webp)](https://onenoted.github.io/blood-folio/)

## What you can do with it

- **Open a spreadsheet without uploading it.** Drop an `.xlsx`, `.ods` or `.csv` file on the [editor](https://onenoted.github.io/blood-folio/editor/). It is read in the page, which lists what it could not take over. After the first visit the page works without a connection.
- **See what follows from a number.** Change a price and every cell that depends on it, also on other sheets, is calculated again. `folio impact book.xlsx B5` lists them.
- **Find out why a sheet is wrong.** `folio audit book.xlsx` lists errors, broken references, circular references and values that break a rule. `folio trace` shows each step behind a result. See [Checking a workbook](docs/checking.md).
- **Start from the result.** `folio seek` finds the input that gives the number you want, and `folio sweep` tries a whole table of inputs. See [What if](docs/what-if.md).
- **Work on spreadsheets in scripts.** Convert files, replace text, or run a script of edits that stops if a cell does not show what you expect. See [Command line and scripts](docs/scripts.md).
- **Use 133 functions**, from SUM to XLOOKUP, NETWORKDAYS, FORECAST and IRR. See [Formulas](docs/formulas.md).

## Install

**In the browser:** open <https://onenoted.github.io/blood-folio/>.

**As a program:** download it from the [latest release](https://github.com/OneNoted/blood-folio/releases/latest) for Linux (`folio-linux-x86_64.tar.gz`, `folio-linux-arm64.tar.gz`) or macOS (`folio-macos-arm64.tar.gz`), and unpack it. It is a single file.

**From source:** install [Blood](https://blood-lang.org), which needs Clang 16 or newer.

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh && sh install.sh
export PATH="$HOME/.blood/bin:$PATH"
git clone https://github.com/OneNoted/blood-folio
cd blood-folio
blood pkg update
mkdir -p build
blood build -o build/folio
```

## A first session

```sh
export PATH="$PWD/build:$PATH"
```

[press.folio](examples/press.folio) estimates three print runs. Turn it into an Excel file and ask for the surplus and the status of the paper:

```
$ folio convert examples/press.folio estimate.xlsx
$ folio get estimate.xlsx F5 B8
624.9
Ready
```

Why does it say Ready?

```
$ folio trace estimate.xlsx B8 | tail -6
    'Print runs'!B5  read  255
    'Print runs'!B7  -  45
  'Print runs'!B7  read  45
  'Print runs'!B8  <  FALSE
  'Print runs'!B8  IF()  Ready
= Ready
```

There are 45 sheets left. In another workbook, which sale price makes the first edition earn 600?

```
$ folio seek examples/harbor.folio G2 'Rates!B5' 600 1 10
matched: Rates!B5 = 4.927741935483871 gives Editions!G2 = 600, off by 0
```

And what does it earn at other prices, if 110, 140 or 170 copies sell?

```
$ folio sweep examples/harbor.folio G2 D2 110 170 3 'Rates!B5' 4 6 3
Editions!D2,Rates!B5=4,Rates!B5=5,Rates!B5=6
110,276.2,386.2,496.2
140,396.2,536.2,676.2
170,516.2,686.2,856.2
```

## How it works

| Folder | What is in it |
|---|---|
| [folio](folio) | The engine: `grid` has addresses and styles, `formula` parses, `calc` calculates, `book` edits, `study` answers questions, `files` reads and writes |
| [cli](cli) | The program. Its commands are types, and `cli` derives the parser and the help from them |
| [wasm](wasm) | The library for web pages, with a small [JavaScript class](docs/engine.md) around it |
| [site](site) | The page and the editor |

If you came to read [Blood](https://blood-lang.org), start with [settle.blood](folio/calc/settle.blood). A formula is a pure function of a workbook that does not change. When it meets a cell that has no result yet, it stops, and the loop around it calculates that cell first. So a chain of 20,000 cells needs no deep recursion. A function that touches files, the clock or the network has to say so in its signature, and the compiler checks that. The engine has no such function.

`mise run test` runs the tests, some of them on random workbooks and random edits. `mise run libreoffice` compares 633 formulas with LibreOffice and sends the examples through it and back. `mise run site` builds the page into `build/site`.

## Limits

- Files keep values, formulas, names, number formats, column widths, input rules and hidden sheets. Charts, comments, macros, hidden rows and columns, hyperlinks, autofilters, conditional formatting and most colours are lost, so keep the original. See [Files](docs/files.md).
- No merged cells, pivot tables or array formulas, and no TODAY or INDIRECT. The editor opens such a file with the last results in those cells. `folio` refuses it unless you add `--partial`.
- At most 100,000 cells and 16 MB in a workbook.
- Files are checked against LibreOffice, not against Excel.
- Blood is pre-alpha, and Folio is as young.

## More

- [Changelog](CHANGELOG.md)
- [Quarry](https://github.com/OneNoted/blood-quarry) runs SQL on CSV files, for when a table has outgrown a sheet.
- [Galley](https://github.com/OneNoted/blood-galley) turns plain text into a typeset PDF, for the report around the numbers.
- [All projects of this collection](https://github.com/OneNoted/blood-transfusions-boogaloo)
