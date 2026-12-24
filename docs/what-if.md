# What if

The numbers here come from [harbor.folio](../examples/harbor.folio), the sheet on the [page](https://onenoted.github.io/blood-folio/). None of the commands change the file.

## Which input gives this result?

At which price does Night ferry earn 600?

```
$ folio seek examples/harbor.folio G2 'Rates!B5' 600 1 10
matched: Rates!B5 = 4.927741935483871 gives Editions!G2 = 600, off by 0
```

The arguments are the formula, the input to change, the wanted result, and the smallest and largest input to try. The result has to lie between those at the two ends, and should only rise or only fall in between.

`--whole` tries whole numbers. How many firings a month make a kiln pay for itself?

```
$ folio seek examples/kiln.folio B17 Batches 0 1 11 --whole
nearest: Model!B9 = 7 gives Model!B17 = 360.0205973153702, off by 360.0205973153702
```

No whole number gives exactly 0, so Folio names the nearest and says so.

## What do these inputs give?

One input, five steps:

```
$ folio sweep examples/harbor.folio G2 'Rates!B5' 4 6 5
Rates!B5,Editions!G2
4,456.2
4.5,533.7
5,611.2
5.5,688.7
6,766.2
```

Two inputs make a table, copies sold down and the price across:

```
$ folio sweep examples/harbor.folio G2 D2 110 170 3 'Rates!B5' 4 6 3
Editions!D2,Rates!B5=4,Rates!B5=5,Rates!B5=6
110,276.2,386.2,496.2
140,396.2,536.2,676.2
170,516.2,686.2,856.2
```

A series has 2 to 101 steps, and a table at most 1,024 cells. The output is CSV, or JSON with `folio --json sweep`.

The changed cells must be numbers or blank, and the watched cell a formula. In a script, `solve` does what `seek` does and puts the answer in the cell.

In the editor, select a formula and choose **Arrange**, **What if**.
