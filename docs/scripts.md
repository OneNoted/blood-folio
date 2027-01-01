# Command line and scripts

`folio --help` lists the 22 commands, and `folio COMMAND --help` explains one. Every command opens `.folio`, `.xlsx`, `.ods`, `.csv` and `.tsv` files, and `-` stands for a `.folio` workbook on standard input.

```
$ folio get examples/press.folio F5 B7 Rates!B6
624.9
45
300
$ folio get examples/press.folio D5 --show input
=ROUND(SUM(D2:D4),2)
```

A cell without a sheet is on the first one. `--show label` prints the value as the cell shows it, such as `$624.90` for a cell with a money format.

`folio --partial` opens a file although Folio cannot hold all of it, and prints what is missing to standard error ([Files](files.md#files-that-hold-more-than-folio-does)).

Reports are text. With `--json` before the command, `inspect`, `find`, `audit`, `trace`, `impact`, `path`, `profile`, `preview`, `sweep`, `seek`, `replace`, `translate`, `names` and `functions` print JSON.

The exit status is 0, 1 if a file cannot be read or written, and 2 for a mistake in the command, the workbook or the script.

## Tables in and out

```sh
folio csv examples/press.folio 'Rates!A1:B6' > rates.csv
folio paste examples/press.folio A12 examples/crates.csv more.xlsx
folio find examples/dispatch.folio dock --whole-cell --range B2:B9
folio replace examples/dispatch.folio Dock Hill moved.xlsx --range B2:B9
folio translate examples/dispatch.folio examples/zones.csv rotated.xlsx --range B2:B9
```

`folio sheets examples/press.folio` lists each sheet and its used range, such as `Rates!A1:B6`; a sheet without cells is just its name. `folio csv examples/press.folio --sheet Rates` prints a whole sheet, and `folio convert examples/press.folio rates.csv --sheet Rates` saves one sheet to CSV or TSV. A whole row such as `1:1` stops at the last used column.

`--separator ';'` and `--decimal ','` read a table with semicolons and decimal commas, for `convert`, `csv`, `get` and `paste`. For `paste` they apply to the table and not to the workbook. With that decimal sign `1.234,56` is 1234.56, and `007` stays text. When the first line has semicolons but no commas or tabs, folio prints a hint to standard error.

`paste` recognises numbers, percentages, dates and times, and keeps 007 and cells that start with `=` as text. `--reading text` keeps everything as text, and `--reading formulas` accepts formulas: use that only for tables you trust.

`translate` replaces whole texts by a table with two columns, all at once. In [zones.csv](../examples/zones.csv) Dock becomes Old Town, Old Town becomes Hill and Hill becomes Dock.

## Scripts

A script is a text file with one command on a line. It changes a copy, checks it and saves it if all went well:

```
set Rates!B6 250
expect B8 Order paper
set Rates!B5 4
expect F5 752.4
csv A1:F5
```

```sh
folio run examples/press.folio examples/reprint.plan reprint.xlsx
```

If a line fails, for example an `expect` that does not hold, Folio names the line, writes nothing and ends with status 2. That makes a script a test for a workbook.

| Command | Does |
| --- | --- |
| `set B2 =B1*2` | Enter a value or a formula |
| `clear A2:A5` | Empty cells |
| `fill B5 D5:F5` | Repeat a cell and its style over a range, moving references |
| `paste A1:F4 Second!A1` | Copy a range and its style |
| `insert-rows A4:A5`, `delete-rows`, `insert-cols`, `delete-cols` | Change whole rows or columns |
| `sort A2:G9 -G A` | Sort rows by G from high to low, then by A |
| `style G14 total.money`, `width A1 24` | Change the looks |
| `sheet New`, `rename Old New`, `duplicate Old New`, `remove Old` | Change sheets |
| `define Price Rates!B5`, `rename-name Price Fee`, `undefine Fee` | Change names |
| `validate D2:D20 integer 1 500`, `unvalidate D2:D20` | Change rules |
| `choose B5 Library` | Pick an entry of a list as literal text |
| `solve G2 Rates!B5 600 1 10` | Set B5 so that G2 becomes 600 |
| `expect F5 624.9`, `expect-label F5 $624.90` | Stop if the cell shows something else |
| `recalc 2` | Calculate now, and stop unless that took 2 formulas |
| `get`, `label`, `source`, `csv` | Print cells |
| `names`, `uses`, `rules`, `inputs`, `dependents`, `profile`, `profile-edit`, `sweep`, `seek` | Print reports |

When rows move, references in all sheets move with them. A range grows if you insert inside it. A deleted cell leaves `#REF!`.

## Rules for inputs

```
validate A2:A20 length 3 12
validate B2:B20 list Gallery,Library,Café & shop
validate C2:C20 date 2028-03-01 2028-03-31
validate D2:D20 integer 1 500
validate E2:E20 decimal 0.1 100
```

An edit that breaks a rule is refused as a whole. Blank cells are allowed. A rule does not look at values that are already there: `folio audit` finds those. Rules Folio does not check, such as a list filled from cells or a rule with one bound, are kept in files and written back, and `rules` shows them starting with `raw`.
