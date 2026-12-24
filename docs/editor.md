# The editor

Open <https://onenoted.github.io/blood-folio/editor/>. It starts with an example, a print shop with twelve editions and its rates on a second sheet. **Open** reads one of your files, and so does dropping it on the page. The file is read in the page and sent nowhere. If it holds something Folio does not have, such as merged cells or TODAY, a list says what came out differently ([Files](files.md#files-that-hold-more-than-folio-does)). After the first visit the page also opens without a connection.

**Download** writes an `.xlsx`, `.ods` or `.folio` file, or the current sheet as `.csv`. Nothing is stored for you, so download your work before you close the page.

## Moving and typing

| To do this | Press |
| --- | --- |
| Replace a cell | Type, then Enter or Tab |
| Edit a cell | F2 or a double click |
| Cancel | Esc |
| Select a range | Drag, or Shift and the arrows |
| Jump to a cell, range or name | Ctrl G |
| Undo, redo | Ctrl Z, Ctrl Shift Z |
| Fill down, fill right | Ctrl D, Ctrl R |
| Copy, paste, paste values | Ctrl C, Ctrl V, Ctrl Shift V |
| Find and replace | Ctrl F |

A copied cell keeps its formula and its references move with it. Text from another program is pasted as values, and a cell that starts with `=` stays text. Type a formula in the formula bar to enter it.

The page shows 60 rows and 24 columns at a time. The arrows at the bottom go on to the next rows, and the address box reaches any cell up to XFD1048576.

## Writing formulas

Type `=su` and the bar offers SUM, SUMIF and the other matches. Choose with the arrows and insert with Tab. While you type, the argument you are at is marked.

- Alt and a click on a cell inserts its address.
- F4 turns `A1` into `$A$1`, `A$1`, `$A1` and back.
- F9 shows the result and how many formulas depend on the cell, before anything changes.
- **ƒx** searches the 133 functions by name or purpose, such as "weekday" or "correlation".

## Looking at a selection

**Details** shows the sum, average, median, sample deviation and a chart of what you select. **Bins** groups the numbers. Two columns of numbers give a scatter chart with a fitted line: open [calibration.folio](../examples/calibration.folio) and select A2:B13. The charts are for looking and are not saved.

For one cell, Details lists what it reads and what reads it, with **Trace**, **Impact** and **Audit** ([Checking a workbook](checking.md)).

## The Arrange menu

- **Validate inputs** limits a range to a list, whole numbers, decimals, dates or a text length. Lists become a menu in the cell. Try [intake.folio](../examples/intake.folio).
- **What if** looks for the input that gives a wanted result, or tries many inputs at once ([What if](what-if.md)).
- **Review workbook** opens the audit.
- **Named ranges** gives cells a name for formulas and for the address box.
- **Insert, delete, sort** change whole rows and columns, and references follow. Sort takes column letters such as `-G A`: G from high to low, then A.
- **Rename, duplicate, remove** work on the current sheet.

Each of them is one step to undo. Folio keeps up to 64 steps.
