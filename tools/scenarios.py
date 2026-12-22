import random
import tempfile
from pathlib import Path
from oracle import folio, table


def run_cases(root):
    rng = random.Random(5291)
    source, plan, out = root/"test.folio", root/"edit.plan", root/"new.folio"
    source.write_text("[Data]\n[View]\nA1 =Data!A1*Data!B1\nB1 =A1+Data!C1\nC1 =SUM(B1:B64)\n")
    lines = ["fill View!A1:B1 View!A2:B64","recalc 129"]
    grid = [[0,0,0] for _ in range(64)]
    for i in range(120):
        row, col = rng.randrange(64), rng.randrange(3)
        address = f"Data!{'ABC'[col]}{row+1}"
        value = rng.randrange(1,100) if i%7 else 0
        changed = value != grid[row][col]
        grid[row][col] = value
        lines.append(f"set {address} {value}" if value else f"clear {address}")
        dirty = (3 if col < 2 else 2) if changed else 0
        lines.append(f"recalc {dirty}")
        total = sum(a*b+c for a,b,c in grid)
        lines.append(f"expect View!C1 {total}")
    plan.write_text("\n".join(lines))
    log = folio("run", source, plan, out)
    assert log.count("recalculated") == 121
    assert folio("get", out, "View!C1") == f"{total}\n"
    actual = table(out, "View!A1:B64")
    assert actual == [[str(a*b),str(a*b+c)] for a,b,c in grid]
    previous = out.read_bytes()
    plan.write_text("clear View!A1\nexpect View!C1 wrong\n")
    folio("run", source, plan, out, expected=2)
    assert out.read_bytes() == previous
    print("120 incremental edits matched full recalculation and the saved workbook")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        run_cases(Path(d))
