# Formulas

A formula starts with `=`. It can use other cells (`B2`), ranges (`B2:B9`), whole columns and rows (`B:B`, `2:4`), other sheets (`Rates!B5`, `'Price list'!B2`), names, numbers, percentages (`8%`) and text in double quotes.

`$` keeps a column or row in place when a formula is copied: `Rates!$B$5`. The operators are `+ - * / ^ %`, `&` to join text, and `= <> < <= > >=`. A minus sign binds before a power, as in Excel: `-2^2` is 4.

```
$ folio calc '=ROUND(120*(0.4+0.12*2)+18,2)'
94.8
```

`folio functions` lists all 133 functions with an example. A word narrows the list:

```
$ folio functions percentile
PERCENTILE(range, fraction)
  Interpolate an inclusive percentile.
  =PERCENTILE(A1:A4,90%)
```

## Looking things up

XLOOKUP, VLOOKUP, HLOOKUP, and INDEX with MATCH find a value in a table. [dispatch.folio](../examples/dispatch.folio) prices deliveries by zone and service:

```
=INDEX(Tariff!$B$2:$D$4,MATCH(B2,Tariff!$A$2:$A$4,0),MATCH(C2,Tariff!$B$1:$D$1,0))
=VLOOKUP(D2,Tariff!$A$7:$B$10,2,TRUE)
```

The `0` in MATCH and FALSE in VLOOKUP ask for an exact match. TRUE takes the last key that is not larger, and needs the keys in ascending order. XLOOKUP takes an optional fifth argument for its match mode: 0 exact, -1 exact or the next smaller key, 1 exact or the next larger key, and 2 wildcards. A sixth argument chooses the search direction: 1 forward (the default) and -1 backward. 2 and -2, for keys in ascending and descending order, give the same answers as 1 and -1. IF, CHOOSE and INDEX can choose a range, as in `=VLOOKUP(2,IF(A1=1,B1:C4,D1:E4),2,FALSE)`.

## Counting and adding with conditions

```
=COUNTIF(B$2:B$9,"Dock")
=SUMIFS(G$2:G$9,B$2:B$9,"Dock",C$2:C$9,"Rush")
=AVERAGEIF(D2:D9,">="&D2,G2:G9)
```

In a condition `*` stands for any text, `?` for one character, and `~` before either takes it literally. Capital and small letters count as the same. All ranges must have the same shape. A date in a condition is written as `2026-06-01`, as in `=SUMIF(A1:A9,">=2026-06-01",B1:B9)`; other date forms are read as text.

## Dates and working days

Dates are numbers of days, as in Excel, and a format shows them as a date. In a cell with a date format you can type `2028-03-15`, `10:15`, `7:05` or `2028-03-15 10:15:00`. Elsewhere use DATE or DATEVALUE.

[bindery.folio](../examples/bindery.folio) plans a job around two closed days with WORKDAY and NETWORKDAYS:

```
$ folio get examples/bindery.folio C8 D8 --show label
12
2028-03-14
```

EDATE adds months and stops at the end of a short month. EOMONTH gives the last day. There are no time zones, and there is no TODAY.

## Text

LEFT, MID, FIND, TRIM, SUBSTITUTE and TEXTJOIN clean up imported lists. [crates.plan](../examples/crates.plan) splits `night  hall / 26` into a name and a number and builds a label from them:

```sh
folio run examples/crates.csv examples/crates.plan
```

Positions count characters, so Å and an emoji are one each. VALUE reads `12.5` and `12.5%`, but no currency signs. Text compares in alphabetical order: base letters first, accents only as a tie-break, and capitals count as small.

## Statistics and loans

MEDIAN, QUARTILE, STDEV, CORREL, SLOPE and FORECAST work on ranges. SUMPRODUCT multiplies matching entries; its arguments may hold comparisons and arithmetic over ranges, as in `=SUMPRODUCT((A1:A9="north")*B1:B9)`. In [calibration.folio](../examples/calibration.folio) twelve timed print runs predict the next one.

PMT, IPMT, PPMT, NPV, IRR, MIRR and RATE handle payments at even intervals. Money you pay is negative. [kiln.folio](../examples/kiln.folio) compares buying a kiln on a loan with paying for each firing.

IRR and RATE search near a guess, 10% unless you give one. If cash flows change sign several times there can be more than one answer.

## Names

A name stands for a range in the whole workbook: `=SUM(Tickets)*Entry`. See [market.folio](../examples/market.folio).

```
$ folio names examples/market.folio Tickets
Summary!B2
Summary!B9
```

Those two cells use it. A name has letters, digits and `_`, and cannot look like a cell.

## Errors

| Shown | Meaning |
| --- | --- |
| `#DIV/0!` | Division by zero |
| `#VALUE!` | Text where a number is needed, or ranges of different shape |
| `#REF!` | The cell or sheet no longer exists |
| `#NAME?` | No such function or name |
| `#N/A` | A lookup found nothing |
| `#NUM!` | No such number, or no answer found |
| `#CYCLE!` | The formula leads back to itself |
| `#LIMIT!` | The formula reads more than 100,000 cells |

IFERROR hides all but the last two. [Checking a workbook](checking.md) shows how to find the cause.

## Limits

A formula can have 64 levels of brackets and 1,024 parts, and a text 32,768 bytes. Numbers are 64-bit floating point. A cell without a format shows 15 digits, comparisons use those 15 digits, and joining a number to text writes those digits, so `=0.1+0.2` shows 0.3 and `=0.1+0.2=0.3` is TRUE, while `folio get` prints all of them. A whole column is read as far down as the workbook goes. There are no array formulas.
