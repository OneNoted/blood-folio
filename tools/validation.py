import io
import json
import random
import subprocess
import tempfile
from datetime import date, timedelta
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from exchange import FIRST
from oracle import folio
from protocol import frame, response

SOURCE = Path("examples/intake.folio")


def cases():
    rng = random.Random(64)
    for _ in range(50):
        value = rng.uniform(-5,120)
        yield "E5",str(value),0.1 <= value <= 100
        value = rng.randrange(0,600)/rng.choice([1,1,1,2])
        yield "D5",str(value),1 <= value <= 500 and value.is_integer()
        value = rng.choice(["Gallery","library","CAFÉ & SHOP","Depot","Gallery Annex"])
        yield "B5",value,value.lower() in ["gallery","library","café & shop"]
        day = date(2028,2,14)+timedelta(days=rng.randrange(70))
        yield "C5",day.isoformat(),day.month==3
        text = rng.choice(["🐙","Å","a"])*rng.randrange(1,16)
        yield "A5",text,3 <= len(text) <= 12


def check_worker(book, observations):
    commands = [f"preview\n0\n{at}\n{value}" for at,value,_ in observations]
    commands += ["table\n0\nA5\nPL-289\tGallery\t2028-03-19\t18\t1.1\nPL-290\tDepot\t2028-03-20\t4\t3",
                 "view\n0\nA5:E6\n",
                 "table\n0\nA5\nPL-289\tGallery\t2028-03-19\t18\t1.1\nPL-290\tLibrary\t2028-03-20\t4\t3",
                 "view\n1\nA5:G6\n","undo\n1\n\n","view\n2\nA5:E6\n"]
    proc = subprocess.run(["transfusion","run","--","worker",book],
                          input=b"".join(frame(s.encode()) for s in commands),
                          check=True,capture_output=True,timeout=20)
    output = io.BytesIO(proc.stdout)
    for at,value,valid in observations:
        status,body = response(output)
        assert (status==b"ok")==valid, (at,value,valid,body)
    bad = response(output)
    assert bad[0]==b"error" and b"Intake!B6" in bad[1]
    before = json.loads(response(output)[1])
    assert before["revision"]==0 and not any(c["input"] for c in before["cells"])
    assert response(output)==(b"ok",b"1")
    view = json.loads(response(output)[1])
    assert [c["label"] for c in view["cells"] if c["address"] in ("F5","F6")]==["$19.80","$12.00"]
    assert response(output)==(b"ok",b"2")
    after = json.loads(response(output)[1])
    assert before["cells"]==after["cells"] and after["rules"]==before["rules"]
    assert not output.read()


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as d:
        path = Path(d)/"intake.xlsx"
        folio("xlsx",SOURCE,path)
        with ZipFile(path) as archive:
            sheet = ET.fromstring(archive.read(FIRST))
        rules = {el.get("type"):el for el in sheet.findall(".//{*}dataValidation")}
        assert set(rules)=={"whole","decimal","list","date","textLength"}
        assert rules["list"].findtext("{*}formula1")=='"Gallery,Library,Café & shop"'
        assert rules["whole"].get("sqref")=="D2:D20"
        assert rules["date"].findtext("{*}formula1")==str((date(2028,3,1)-date(1899,12,30)).days)
        assert folio("rules",SOURCE)==folio("rules",path)
        for book in [SOURCE,path]:
            check_worker(book,list(cases()))
    print("500 constrained previews, batch rollback, undo and five Excel rule types passed")
