import csv
import io
import json
import random
import struct
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZipFile

from oracle import folio, table


def frame(body):
    return struct.pack("<I", len(body)) + body


def response(reader):
    status, count = reader.readline().split()
    data = reader.read(int(count))
    assert len(data) == int(count)
    return status, data


def check_stream(root):
    book = Path("examples/press.folio")
    content = b"\n" * 140000 + book.read_bytes()
    commands = [
        b"open\n0\nfolio\n" + content,
        b"inspect\n1\nA2:F4\n",
        b"set\n1\nRates!B5\n4",
        b"set\n1\nRates!B5\n42",
        b"table\n2\nA2\nbefore\t=(",
        b"view\n0\nA2:F5\n",
        b"xlsx\n2\n\n",
        b"undo\n2\n\n",
        b"csv\n3\nA1:F8\n",
        b"redo\n3\n\n",
        b"folio\n4\n\n",
    ]
    proc = subprocess.run(["transfusion", "run", "--", "worker"], timeout=20,
                          capture_output=True, check=True, input=b"".join(map(frame,commands)))
    stream = io.BytesIO(proc.stdout)
    replies = [response(stream) for _ in commands]
    assert not stream.read()
    assert [i for i,(status,_) in enumerate(replies) if status == b"error"] == [3,4]
    assert b"stale edit" in replies[3][1]
    stats = json.loads(replies[1][1])
    assert stats["count"] == 18 and stats["formulas"] == 9
    view = json.loads(replies[5][1])
    cells = {entry["address"]:entry for entry in view["cells"]}
    assert cells["A2"]["display"] == "Low Tide" and cells["F5"]["display"] == "752.4"
    assert view["revision"] == 2 and view["undo"] == 2 and view["redo"] == 0
    with ZipFile(io.BytesIO(replies[6][1])) as package:
        assert package.testzip() is None
    assert replies[8][1].decode() == folio("csv", book)
    after = root/"after.folio"
    after.write_bytes(replies[10][1])
    assert folio("get",after,"F5") == "752.4\n"
    for broken in [b"ab",frame(b"a")[:4],struct.pack("<I",2**31)]:
        proc = subprocess.run(["transfusion","run","--","worker"],input=broken,timeout=5,capture_output=True)
        assert proc.returncode == 2 and b"frame" in proc.stderr


def check_tables(root):
    rng = random.Random(58)
    values = ["word","a\tb","x,y",'"with quotes"',"\nline\r\nbreak","'quoted"," café ","=2+2","0008","😀"]
    data = [[rng.choice(values) for _ in range(10)] for _ in range(50)]
    for ext, delimiter in [("csv",","),("tsv","\t")]:
        path = root/f"test.{ext}"
        with path.open("w",newline="",encoding="utf-8-sig") as file:
            csv.writer(file,delimiter=delimiter).writerows(data)
        assert table(path) == data
        out = root/f"{ext}.xlsx"
        folio("paste","examples/press.folio","Rates!B2",path,out,"text")
        assert table(out,"Rates!B2:K51") == data


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        check_stream(Path(d))
        check_tables(Path(d))
    print("Pipelined requests, stale edits, XLSX downloads, history and 1,000 delimited fields passed")
