import json
import random
import tempfile
from pathlib import Path

from oracle import folio


def run_plan(root, workbook, commands):
    plan = root/"test.plan"
    plan.write_text("\n".join(commands)+"\n")
    folio("run",workbook,plan)


def chain(root):
    rng = random.Random(901)
    n = 5000
    book = root/"chain.folio"
    lines = ["[Run]"]
    numbers = [rng.randrange(-999,999) for _ in range(n)]
    for i,delta in enumerate(numbers,1):
        lines.append(f"A{i} =IF(C{i},A{i},A{i+1}+B{i})")
        lines.append(f"B{i} {delta}")
    lines.append(f"A{n+1} =End!A1")
    lines.extend(["[End]","A1 5"])
    book.write_text("\n".join(lines))
    value = sum(numbers)+5
    info = json.loads(folio("profile",book,"A1"))
    assert info["formulas"]==info["peak"]==n+1
    assert info["errors"]==0 and info["suspensions"]>0
    assert info["result"]==str(value)
    assert len(info["hotspots"])==32
    split = n//3
    report = json.loads(folio("profile",book,f"B{split}",str(numbers[split-1]+10)))
    assert report["formulas"]==split and report["errors"]==0
    commands = [f"expect A1 {value}","recalc 0","set End!A1 =Run!A2",
                "expect A1 #CYCLE!","recalc 0","set End!A1 5",f"recalc {n+1}"]
    for _ in range(25):
        row = rng.randint(1,n)
        change = rng.choice([-30,30])
        value += change
        numbers[row-1] += change
        commands.extend([f"set B{row} {numbers[row-1]}",f"recalc {row}",f"expect A1 {value}"])
    run_plan(root,book,commands)


def fanout(root):
    n = 2500
    book = root/"shared.folio"
    book.write_text(f"A1 1\nB1 =IF(FALSE,SUM($A$1:$A${n}),$A$1)\nC1 =SUM(B1:B{n})")
    run_plan(root,book,[f"fill B1 B1:B{n}",f"expect C1 {n}","recalc 0",
                        f"fill A1 A1:A{n}",f"recalc {n+1}",
                        f"clear B2:B{n-1}","recalc 1","expect C1 2",
                        "set A1 7","recalc 3","expect C1 14"])


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as d:
        chain(Path(d))
        fanout(Path(d))
    print("5,000 lazy links, long cycle recovery, 25 incremental edits and 2,500 shared readers passed")
