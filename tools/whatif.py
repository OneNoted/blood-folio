import io
import json
import math
import random
import subprocess
import tempfile
from pathlib import Path

from oracle import folio
from protocol import frame, response


def roots(root):
    path = root/"cases.folio"
    path.write_text("[Results]\nA1 =Inputs!B2^3+Inputs!B2\nA2 =52-Inputs!B2*7\n[Inputs]\nB2 1")
    rng = random.Random(251)
    expected = []
    queries = []
    for _ in range(50):
        x = rng.uniform(-12,12)
        y = x**3+x
        expected.append((x,True))
        queries.append(f"seek\n0\nA1\nInputs!B2 {y:.17g} -15 15")
        goal = rng.randint(-100,150)
        expected.append((round((52-goal)/7),(52-goal)%7==0))
        queries.append(f"seek\n0\nA2\nInputs!B2 {goal} -20 30 integer")
    commands = ["folio\n0\n\n",*queries,"folio\n0\n\n"]
    proc = subprocess.run(["transfusion","run","--","worker",path],
                          input=b"".join(frame(s.encode()) for s in commands),
                          check=True,timeout=20,capture_output=True)
    stream = io.BytesIO(proc.stdout)
    before = response(stream)
    for x,matched in expected:
        ok,data = response(stream)
        assert ok==b"ok",data
        report = json.loads(data)
        best = report["attempts"][report["chosen"]]
        assert math.isclose(x,best["x"],rel_tol=1e-8,abs_tol=1e-8),best
        assert report["matched"]==matched
    assert response(stream)==before and not stream.read()


def kiln():
    source = "examples/kiln.folio"
    data = json.loads(folio("sweep",source,"B17","Batches","2","16","15","Energy","15","33","10"))
    rate = .075/12
    payment = 6000*rate/(1-(1+rate)**-24)
    factor = 1+.08/12
    for i,volume in enumerate(range(2,17)):
        for j,cost in enumerate(range(15,35,2)):
            flow = volume*(62-cost)-payment
            savings = sum(flow/factor**t for t in range(1,25))+3500/factor**24-3000
            assert math.isclose(data["results"][i][j]["n"],savings,abs_tol=1e-8)
    report = json.loads(folio("seek",source,"B17","Batches","0","1","11","integer"))
    assert not report["matched"] and report["attempts"][report["chosen"]]["x"]==7


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as d:
        roots(Path(d))
    kiln()
    print("100 continuous and integer goals plus 150 independent kiln scenarios passed")
