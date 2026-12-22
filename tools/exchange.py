import os
import subprocess
import sys
import tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile

from oracle import folio, table

MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
FIRST = "xl/worksheets/sheet1.xml"
RATES = "xl/worksheets/sheet2.xml"
SOURCE = Path("examples/press.folio")
ET.register_namespace("", MAIN)


def inspect(path):
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        docs = {name: ET.fromstring(archive.read(name)) for name in archive.namelist()
                if name.endswith((".xml",".rels"))}
    names = [e.get("name") for e in docs["xl/workbook.xml"].iter(f"{{{MAIN}}}sheet")]
    assert names == ["Print runs","Rates"]
    cells = {c.get("r"):c for c in docs[FIRST].iter(f"{{{MAIN}}}c")}
    assert len(docs[FIRST].findall(".//{*}f")) == 15
    assert "Rates!$B$5" in cells["E2"].findtext("{*}f")
    return cells


def revise(path, edited, drop_caches):
    with ZipFile(path) as old, ZipFile(edited, "w", ZIP_DEFLATED) as new:
        for name in old.namelist():
            data = old.read(name)
            if name == RATES:
                sheet = ET.fromstring(data)
                sheet.find(".//{*}c[@r='B5']/{*}v").text = "4"
                sheet.find(".//{*}c[@r='B6']/{*}v").text = "250"
                data = ET.tostring(sheet, encoding="utf-8")
            if name == FIRST and drop_caches:
                sheet = ET.fromstring(data)
                for c in sheet.findall(".//{*}c"):
                    if c.find("{*}f") is not None:
                        c.remove(c.find("{*}v"))
                data = ET.tostring(sheet, encoding="utf-8")
            new.writestr(name,data)


def split_native(source):
    definitions, other = [], []
    for line in source.read_bytes().splitlines(keepends=True):
        (definitions if line.startswith(b"@name ") else other).append(line)
    return sorted(definitions), other


def libreoffice(root, edited):
    folder = root/"recalculated"
    folder.mkdir()
    styled = [root/"harbor.xlsx",root/"bindery.xlsx",root/"market.xlsx",root/"intake.xlsx",root/"kiln.xlsx"]
    for path in styled:
        folio("xlsx",Path("examples")/(path.stem+".folio"),path)
    from compare import strip_caches, formula_values
    market = root/"market.xlsx"
    uncached = root/"uncached.xlsx"
    strip_caches(market,uncached)
    uncached.replace(market)
    profile = (root/"profile").as_uri()
    subprocess.run(["libreoffice",f"-env:UserInstallation={profile}","--headless",
                    "--norestore","--nodefault","--convert-to","xlsx","--outdir",
                    folder,edited,*styled], env={**os.environ,"SAL_USE_VCLPLUGIN":"svp"},
                   capture_output=True, check=True, timeout=40)
    values = formula_values(folder/market.name)
    assert values == {"B2":174,"B3":1392,"B4":600,"B5":792,"B6":594,"B7":198,"B9":"Clear"}
    recalculated = folder/edited.name
    cells = inspect(recalculated)
    for address, expected in {"E2":480,"B7":-5,"E5":1020,"F5":752.4}.items():
        assert float(cells[address].findtext("{*}v")) == expected
    assert cells["B8"].findtext("{*}v") == "Order paper"
    assert table(recalculated) == table(edited)
    assert folio("source",recalculated,"D3") == folio("source",SOURCE,"D3")
    for path in styled:
        folio("import",path,root/"before.folio")
        folio("import",folder/path.name,root/"after.folio")
        assert split_native(root/"before.folio") == split_native(root/"after.folio")
        print(f"Styles, widths, cells and formulas survived the {path.name} round trip")
    print("LibreOffice recalculated the revised budget from formulas and Folio read it back")


def run(root, external):
    original, edited, source = root/"press.xlsx", root/"different.xlsx", root/"new.folio"
    folio("xlsx",SOURCE,original)
    cells = inspect(original)
    assert cells["B8"].findtext("{*}v") == "Ready"
    assert cells["F5"].findtext("{*}v") == "624.9"
    assert table(original) == table(SOURCE)
    folio("import",original,source)
    assert table(source) == table(SOURCE)
    for key in ["D2","E3","B8","F5"]:
        assert folio("source",source,key) == folio("source",SOURCE,key)
    folio("run",original,"examples/reprint.plan",edited)
    assert folio("get",edited,"Second!F5") == "387\n"
    revise(original,edited,False)
    assert inspect(edited)["F5"].findtext("{*}v") == "624.9"
    assert folio("get",edited,"F5","B8") == "752.4\nOrder paper\n"
    previous = source.read_bytes()
    corrupt = root/"broken.xlsx"
    corrupt.write_bytes(original.read_bytes().replace(b"Ready",b"Wrong"))
    folio("import",corrupt,source,expected=2)
    assert source.read_bytes() == previous
    print("ZIP, worksheet XML, stale caches, formula edits, native import and bad CRC checked")
    if external:
        revise(original,edited,True)
        libreoffice(root,edited)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        run(Path(d),"--libreoffice" in sys.argv)
