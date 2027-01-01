# Checking a workbook

[checklist.folio](../examples/checklist.folio) is an estimate in which every formula has something wrong with it. This page finds out what and repairs it.

## What is wrong?

```
$ folio audit examples/checklist.folio
26 cells, 7 formulas, 5 errors, 2 warnings
name UnitPrice: the cells behind it were deleted
Estimate!B3: #CYCLE!  =ROUND(B4*10%,0)
  It leads into a circle of formulas: trace it to see the path
Estimate!B4: #CYCLE!  =B2+B3
  It leads into a circle of formulas: trace it to see the path
Estimate!B5: 0  =IFERROR(UnitPrice,0)
  The cells behind 'UnitPrice' were deleted
...
```

A warning is a formula that shows a number but should not be trusted. B5 shows 0 because IFERROR hides a deleted cell. B9 uses a name that does not exist, which only matters for orders of 500 sheets or more. The audit looks at both sides of an IF, so it finds that before such an order comes in.

It also lists unknown functions, missing sheets, values that break a rule, and numbers stored as text in a range that SUM, AVERAGE, MIN, MAX or SUMIF adds up. It cannot tell whether the formulas say what you meant.

## Where does a value come from?

```
$ folio trace examples/checklist.folio B7
Estimate!B7 =B4*B5+B6
    Estimate!B2  read  200
      Estimate!B4  read  #CYCLE!
      Estimate!B3  *  #CYCLE!
      Estimate!B3  ROUND()  #CYCLE!
    Estimate!B3  read  #CYCLE!
    Estimate!B4  +  #CYCLE!
  Estimate!B4  read  #CYCLE!
  Estimate!B7  *  #CYCLE!
  Estimate!B7  +  #CYCLE!
cycle: Estimate!B4 -> Estimate!B3 -> Estimate!B4
= #CYCLE!
```

The waste in B3 is a tenth of the total in B4, which contains the waste. A trace shows the cells that were really read and the steps that were calculated, up to 256 of them, with the inputs further to the right. The branch of an IF that was not taken is left out, and so are the rows a lookup never reached.

## What depends on it?

```
$ folio impact examples/market.folio Entry
Settings!B2 feeds 4 formulas, 1 of them directly
Summary!B3
Summary!B5  after 2 steps, through Summary!B3
Summary!B6  after 3 steps, through Summary!B5
Summary!B7  after 3 steps, through Summary!B5
$ folio path examples/market.folio Entry Payout
Settings!B2 -> Summary!B3 -> Summary!B5 -> Summary!B6
```

`preview` tries an input and saves nothing:

```
$ folio preview examples/market.folio Payout '=ROUND(B5*0.8,2)'
$633.60
feeds 1 formula
```

## Repairing it

[repair.plan](../examples/repair.plan) takes the waste from the ordered sheets, points the fee and the two prices at the Rates sheet, and checks the results:

```sh
folio run examples/checklist.folio examples/repair.plan repaired.xlsx
folio audit repaired.xlsx
```

The second command reports `0 errors, 0 warnings`.

## What costs the time?

`profile` counts the work behind a workbook, a cell or a change. Only what depends on a change is calculated again:

```
$ folio profile examples/intake.folio D2 45
after a change of D2 to 45: 5 formulas, 16 operations, 66 cells read, 16 of them blank
Intake!G21  2 operations  19 reads  =COUNTIF(G2:G20,"Ready")  = 3
...
```

It counts operations and reads, not seconds.

In the editor all of this is in **Details** and under **Arrange**, **Review workbook**.
