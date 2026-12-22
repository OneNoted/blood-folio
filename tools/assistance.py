import io
import json
import random
import subprocess

from protocol import frame, response


def length(text):
    return len(text.encode("utf-16-le")) // 2


def main():
    commands = ["functions\n0\n\n","folio\n0\n\n"]
    rng = random.Random(2315)
    cases = []
    for _ in range(120):
        text = "".join(rng.choices("é🐙,()北\"! ", k=rng.randrange(1,20))).replace('"','""')
        prefix = f'=IF(TRUE,"{text}", SUM(2,'
        stem = rng.choice(["sum","STDEV","Fore","Entry","Tic"])
        proposal = prefix+stem+"x))"
        commands.append(f"assist\n0\n{length(prefix+stem)}\n{proposal}")
        cases.append((length(prefix),stem))
    for value in range(1,51):
        commands.append(f"preview\n0\nEntry\n={value}*2")
    commands += ["folio\n0\n\n","view\n0\nA1:B9\n"]
    proc = subprocess.run(["transfusion","run","--","worker","examples/market.folio"],
                          input=b"".join(frame(s.encode()) for s in commands),
                          check=True,capture_output=True,timeout=20)
    output = io.BytesIO(proc.stdout)

    def read():
        status,body = response(output)
        assert status==b"ok",body
        return body

    directory = json.loads(read())
    names = {item["name"] for item in directory}
    assert len(names)==len(directory) and {"SUM","MEDIAN","TEXTJOIN"}<=names
    before = read()
    for start,stem in cases:
        info = json.loads(read())
        assert (info["start"],info["end"]) == (start,start+len(stem)+1),info
        assert (info["function"],info["argument"]) == ("SUM",2)
        assert info["suggestions"] and all(s["name"].upper().startswith(stem.upper()) for s in info["suggestions"])
    for value in range(1,51):
        info = json.loads(read())
        assert info["display"] == str(value*2) and info["downstream"] == 4
    assert before == read()
    view = json.loads(read())
    assert view["undo"] == view["revision"] == view["redo"] == 0
    assert not output.read()
    print(f"{len(names)} functions, {len(cases)} Unicode completions and 50 isolated edit previews passed")


if __name__ == "__main__":
    main()
