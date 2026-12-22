import random
import tempfile
from pathlib import Path
from oracle import folio, table


def address(row,col):
    return chr(65+col)+str(row+1)


def operations(root):
    rng = random.Random(3491)
    source = root/"test.folio"
    script = root/"changes.plan"
    output = root/"out.xlsx"
    height,width = 12,9
    positions = [list(range(height)),list(range(width))]
    values = [[rng.randrange(1,100) for _ in range(width)] for _ in range(height)]
    grid = ["[Source]"] + [f"{address(r,c)} {value}" for r,row in enumerate(values)
                            for c,value in enumerate(row)]
    grid.append("[Summary]")
    cases = []
    for i in range(35):
        a,b = sorted(rng.choices(range(height),k=2))
        left,right = sorted(rng.choices(range(width),k=2))
        cases.append((a,b,left,right))
        grid.append(f"A{i+1} =SUM(Source!{address(a,left)}:{address(b,right)})")
    source.write_text("\n".join(grid))
    commands = []
    for _ in range(40):
        axis = rng.randrange(2)
        keys = positions[axis]
        start = rng.randrange(len(keys))
        insert = rng.random() < 0.54
        if len(keys) <= 5:
            insert = True
        if len(keys) >= 20:
            insert = False
        if insert:
            keys.insert(start,None)
        else:
            keys.pop(start)
        op = ("insert-" if insert else "delete-")+("cols" if axis else "rows")
        target = address(0,start) if axis else address(start,0)
        commands.append(f"{op} {target}")
        for i,(a,b,left,right) in enumerate(cases):
            rows = [r for r in positions[0] if r is not None and a<=r<=b]
            cols = [c for c in positions[1] if c is not None and left<=c<=right]
            expected = sum(values[r][c] for r in rows for c in cols) if rows and cols else "#REF!"
            commands.append(f"expect Summary!A{i+1} {expected}")
    script.write_text("\n".join(commands))
    folio("run",source,script,output)
    final = table(output,f"A1:{address(len(positions[0])-1,len(positions[1])-1)}")
    assert final == [[str(values[r][c]) if r is not None and c is not None else ""
                      for c in positions[1]] for r in positions[0]]
    print("Forty row and column changes, 1,400 linked sums and the final data grid matched")


def sorting(root):
    rng = random.Random(707)
    records = [(rng.choice(["East","west","West","EAST","South"]),
                rng.randrange(1,8),rng.randrange(1,6),i+1) for i in range(200)]
    lines = ["[Jobs]"]
    for row,(place,quantity,rate,index) in enumerate(records,1):
        lines += [f"A{row} {place}",f"B{row} {quantity}",f"C{row} {rate}",
                  f"D{row} =B{row}*C{row}",f"E{row} {index}"]
    source,plan,out = root/"sort.folio",root/"sort.plan",root/"sorted.folio"
    source.write_text("\n".join(lines))
    plan.write_text("sort A1:E200 A -D B")
    folio("run",source,plan,out)
    expected = sorted(records,key=lambda item:(item[0].upper(),-item[1]*item[2],item[1]))
    assert table(out)==[[a,str(b),str(c),str(b*c),str(d)] for a,b,c,d in expected]
    rows = out.read_text().splitlines()
    for i in range(1,201):
        assert f"D{i} =B{i}*C{i}" in rows
    print("200 jobs matched Python stable sort, including ties and translated formulas")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        operations(Path(d))
        sorting(Path(d))
