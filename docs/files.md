# Files

Folio reads and writes `.xlsx`, `.ods`, `.csv`, `.tsv` and its own `.folio`. The ending decides. `.xlsm` workbooks and `.xltx` templates open like `.xlsx`, and save as `.xlsx` without macros.

```sh
folio convert examples/market.folio market.ods
folio convert market.ods market.xlsx
folio get market.xlsx Payout
```

The last command prints 594. Formulas stay formulas on the way.

`convert` writes a new file with what Folio knows about the workbook. Everything else is lost, so keep the original.

## Excel and OpenDocument

| | |
| --- | --- |
| Kept | Values, formulas, sheet order, hidden sheets, named ranges, column widths, number, money, percent, date and time formats, the colours of Folio's own cell styles, and rules for inputs |
| Kept unchecked | Drop-down lists filled from cells, and rules other than "between". Folio writes them back in their own format but does not check inputs against them; converting to the other format with `--partial` leaves them out and lists them |
| Lost | Charts, comments, pictures, macros, frozen panes, hidden rows and columns, hyperlinks, autofilters, conditional formatting, other colours and fonts, and print areas |
| Unknown | Array formulas, merged cells, links to other workbooks, and names for anything but one fixed range |

A number format keeps its kind and takes Folio's look: `dd.mm.yyyy` becomes a date such as 2026-12-30, and `#,##0.00 €` a number with two decimals.

## Files that hold more than Folio does

`folio` refuses a file with one of the unknown things, so that a script cannot lose a formula without anybody noticing. With `--partial` before the command it opens the file and says what is different. Merged cells are left out this way, with the text in the first cell. Saving in another format with `--partial` also leaves out rules that format cannot hold, and lists them. [workshops.xlsx](../examples/workshops.xlsx) was written by LibreOffice:

```
$ folio get examples/workshops.xlsx F9
folio: examples/workshops.xlsx: Workshops!A1:F1: merged cells cannot be represented
  --partial opens it all the same and lists what is missing
$ folio --partial get examples/workshops.xlsx F9 F10
folio: examples/workshops.xlsx: merging of cells: left out (Workshops!A1:F1)
folio: examples/workshops.xlsx: the function SUBTOTAL(): 1 cell keeps its last result (Workshops!F9)
folio: examples/workshops.xlsx: the function TODAY(): 1 cell keeps its last result (Workshops!F11)
2350
780
```

The drop-down list filled from cells stays but Folio does not check inputs against it. A cell that keeps its last result is a plain value from then on and does not change with the others. When the file has no stored result for such a cell, it opens as `#N/A` and is listed as having no stored result. The editor always opens files this way and shows the list. The list also names fractions and other number formats without a kind in Folio, hidden rows and columns, comments, hyperlinks, autofilters, conditional formatting and frozen panes when it finds them.

Without `--partial`, a function that Folio does not have opens as `#NAME?` and keeps its formula, but the workbook cannot be saved as `.xlsx` or `.ods` until it is gone. The same is true for `#CYCLE!`. Workbooks that count dates from 1904, damaged files and files with a password are refused in both ways.

## How it is checked

Folio calculates a file itself and does not trust stored results. `mise run libreoffice` writes 633 formulas to both formats, lets LibreOffice calculate them and compares. It also sends the example workbooks through LibreOffice and back. The files have not been tried in Excel.

## CSV and TSV

Files are UTF-8, separated by commas or tabs. `--separator ';'` and `--decimal ','` read tables with semicolons and decimal commas ([Command line and scripts](scripts.md#tables-in-and-out)). Numbers, percentages, dates, times, TRUE and FALSE are recognised. Dates and times are written as Folio shows them, such as `2026-12-30`, `10:15:00` or `2026-12-30 10:15:00`, and reading that exact form gives a date again; `2026-12` and `1-2` stay text. `007`, numbers with more than 15 digits and cells that start with `=` stay text.

A saved table holds the results of the first sheet. If you open a CSV of untrusted text in another program, that program may take a cell that starts with `=` for a formula.

## The .folio format

A text file, so that a workbook can be read, compared and kept in Git:

```text
@name Price 'Price list'!B1

[Order]
@width A 14
A1 Copies
B1@input 30
A2@total Total
B2@total.money =B1*Price

[Price list]
A1 Each
B1@money 3.50
```

- `[Name]` starts a sheet. Without one the cells are on `Sheet1`.
- `@hidden` after `[Name]` hides a sheet, and `@very-hidden` marks it very hidden. They are written only for sheets that are not visible.
- A line is a cell, a space and what you would type into it. `'007` and `'=x` are text.
- `@` after the cell gives its style: `header`, `total`, `note` or `input`, and `integer`, `decimal`, `money`, `percent`, `date`, `time` or `datetime`, joined by a point.
- `@width A 24` sets a column width, `@name` a name and `@validate D2:D20 integer 1 500` a rule ([Rules](scripts.md#rules-for-inputs)). Settings that differ from the defaults follow a tab as a JSON object, such as `{"error_style":"warning"}`.
- `A1: "two\nlines"` holds text with line breaks, tabs or spaces at the ends.

## Limits

A workbook has at most 256 sheets, 100,000 cells and 16 MB of input, a sheet 1,048,576 rows and 16,384 columns. A packed file and its parts can have 32 MB.
