# Files

Folio reads and writes `.xlsx`, `.ods`, `.csv` and its own `.folio`, and reads `.tsv`. The ending decides.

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
| Kept | Values, formulas, sheet order, named ranges, column widths, number, money, percent, date and time formats, the colours of Folio's own cell styles, and rules for inputs |
| Lost | Charts, comments, pictures, macros, frozen panes, hidden rows, other colours and fonts, and print areas |
| Refused | Array formulas, links to other workbooks, names for anything but one fixed range, drop-down lists filled from cells, rules other than "between", and dates counted from 1904 |

Merged cells in `.xlsx` come apart, with the text in the first one. In `.ods` they are refused.

A function that Folio does not have opens as `#NAME?` and keeps its formula, but the workbook cannot be saved as `.xlsx` or `.ods` until it is gone. The same is true for `#CYCLE!`.

Folio calculates a file itself and does not trust stored results. `mise run libreoffice` writes 609 formulas to both formats, lets LibreOffice calculate them and compares. It also sends the example workbooks through LibreOffice and back. The files have not been tried in Excel.

## CSV and TSV

Files are UTF-8, separated by commas or tabs. Numbers, percentages, TRUE and FALSE are recognised. `007`, numbers with more than 15 digits and cells that start with `=` stay text.

CSV holds the results of one sheet. If you open a CSV of untrusted text in another program, that program may take a cell that starts with `=` for a formula.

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
- A line is a cell, a space and what you would type into it. `'007` and `'=x` are text.
- `@` after the cell gives its style: `header`, `total`, `note` or `input`, and `integer`, `decimal`, `money`, `percent`, `date`, `time` or `datetime`, joined by a point.
- `@width A 24` sets a column width, `@name` a name and `@validate D2:D20 integer 1 500` a rule ([Rules](scripts.md#rules-for-inputs)).
- `A1: "two\nlines"` holds text with line breaks, tabs or spaces at the ends.

## Limits

A workbook has at most 256 sheets, 100,000 cells and 16 MB of input, a sheet 1,048,576 rows and 16,384 columns. A packed file and its parts can have 32 MB.
