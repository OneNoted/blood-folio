import csv
import io
import random
import subprocess
import tempfile
from decimal import Decimal
from pathlib import Path


def folio(*args, expected=0):
    p = subprocess.run(["transfusion", "run", "--", *args], capture_output=True, timeout=30)
    assert p.returncode == expected, (args, p.returncode, p.stderr.decode())
    return p.stdout.decode()


def table(*args):
    return list(csv.reader(io.StringIO(folio("csv", *args))))


def press():
    rows = table("examples/press.folio")
    total = [Decimal(0)]*3
    for row in rows[1:4]:
        count, inks = map(Decimal, row[1:3])
        cost = count*(Decimal("0.4")+inks*Decimal("0.12"))+9*inks
        revenue = Decimal("3.5")*count
        expected = [cost, revenue, revenue-cost]
        total = [x+y for x, y in zip(expected, total)]
        assert list(map(Decimal,row[3:])) == expected
    assert list(map(Decimal,rows[4][3:])) == total
    assert rows[6][1] == "45" and rows[7][1] == "Ready"


def selections(root):
    rng = random.Random(3052)
    values = [[rng.randrange(-999, 1000) for _ in range(10)] for _ in range(20)]
    cells = ["[Readings]"]
    for row, vector in enumerate(values, 1):
        for col, value in enumerate(vector):
            cells.append(f"{chr(65+col)}{row} {value}")
    cells.append("[Stats]")
    expected = []
    for i in range(50):
        left, right = sorted(rng.sample(range(10), 2))
        top, bottom = sorted(rng.sample(range(20), 2))
        ref = f"Readings!{chr(65+left)}{top+1}:{chr(65+right)}{bottom+1}"
        group = [n for vector in values[top:bottom+1] for n in vector[left:right+1]]
        expected.append([sum(group), min(group), max(group), len(group)])
        for j, fn in enumerate(["SUM","MIN","MAX","COUNT"]):
            cells.append(f"{chr(65+j)}{i+1} ={fn}({ref})")
    book = root/"data.folio"
    book.write_text("\n".join(cells)+"\n")
    actual = [[int(v) for v in row] for row in table(book, "Stats!A1:D50")]
    assert actual == expected


if __name__ == "__main__":
    press()
    with tempfile.TemporaryDirectory() as d:
        selections(Path(d))
    print("Print budget and 200 independent rectangular aggregates matched")
