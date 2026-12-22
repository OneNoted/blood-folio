import io
import json
import random
import subprocess
import tempfile
from collections import defaultdict, deque
from pathlib import Path

from oracle import folio
from protocol import frame, response


def shortest(graph,source):
    distances = {source:0}
    queue = deque([source])
    while queue:
        node = queue.popleft()
        for other in graph[node]:
            if other not in distances:
                distances[other] = distances[node]+1
                queue.append(other)
    del distances[source]
    return distances


def check_graph(source):
    rng = random.Random(351)
    graph = defaultdict(set)
    cells = ["A1 5"]
    for row in range(2,161):
        start = rng.randrange(1,row)
        end = min(start+rng.randrange(5),row-1)
        extra = rng.randrange(1,row)
        cells.append(f"A{row} =SUM(A{start}:A{end})+IF(TRUE,0,A{extra})")
        for prior in [*range(start,end+1),extra]:
            graph[prior].add(row)
    source.write_text("\n".join(cells))
    commands,checks = [],[]
    for node in range(1,161,9):
        distances = shortest(graph,node)
        for offset in range(0,max(1,len(distances)),50):
            commands.append(f"impact\n0\nA{node}\n{offset}")
        for target in [12,84,160]:
            commands.append(f"path\n0\nA{node}\nA{target}")
        checks.append((node,distances))
    p = subprocess.run(["transfusion","run","--","worker",source],input=b"".join(frame(v.encode()) for v in commands),
                       timeout=30,check=True,capture_output=True)
    stream = io.BytesIO(p.stdout)

    def reply():
        status,body = response(stream)
        assert status==b"ok"
        return json.loads(body)

    def index(address):
        return int(address.removeprefix("Sheet1!A"))

    for node,distances in checks:
        actual = {}
        for offset in range(0,max(1,len(distances)),50):
            info = reply()
            assert info["total"] == len(distances) and not info["feedback"]
            for entry in info["entries"]:
                row = index(entry["address"])
                actual[row] = entry["distance"]
                assert row in graph[index(entry["via"])]
        assert actual==distances
        for target in [12,84,160]:
            path = list(map(index,reply()))
            if target not in distances:
                assert not path
            else:
                assert path[0]==node and path[-1]==target
                assert len(path)==distances[target]+1
                assert all(y in graph[x] for x,y in zip(path,path[1:]))
    assert not stream.read()
    print(f"{len(commands)} graph pages and shortest paths verified on 160 linked cells")


def check_repair(destination):
    original = "examples/checklist.folio"
    info = json.loads(folio("audit",original))
    assert info["errors"]==5 and info["warnings"]==2
    trace = json.loads(folio("trace",original,"B7"))
    assert trace["cycle"]==["Estimate!B4","Estimate!B3","Estimate!B4"]
    folio("run",original,"examples/repair.plan",destination)
    final = json.loads(folio("audit",destination))
    assert final["errors"]==final["warnings"]==0 and not final["broken_names"]
    print("Cyclic, unresolved and inactive references repaired before formula-preserving XLSX export")


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as d:
        check_graph(Path(d)/"links.folio")
        check_repair(Path(d)/"estimate.xlsx")
