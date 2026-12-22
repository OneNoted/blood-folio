import math
import os
import subprocess
import tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

from exchange import FIRST
from oracle import folio


def strip_caches(source, destination):
    with ZipFile(source) as incoming, ZipFile(destination,"w",ZIP_DEFLATED) as outgoing:
        for path in incoming.namelist():
            data = incoming.read(path)
            if path.startswith("xl/worksheets/") and path.endswith(".xml"):
                sheet = ET.fromstring(data)
                for cell in sheet.findall(".//{*}c"):
                    if cell.find("{*}f") is None:
                        continue
                    cached = cell.find("{*}v")
                    if cached is not None:
                        cell.remove(cached)
                data = ET.tostring(sheet,encoding="utf-8")
            outgoing.writestr(path,data)


def formula_values(path):
    with ZipFile(path) as archive:
        sheet = ET.fromstring(archive.read(FIRST))
    values = {}
    for c in sheet.findall(".//{*}c"):
        expression = c.find("{*}f")
        if expression is None:
            continue
        tag = c.get("t","n")
        raw = c.findtext("{*}v")
        assert raw is not None, (c.get("r"),expression.text)
        value = float(raw) if tag=="n" else (raw=="1" if tag=="b" else raw)
        values[c.get("r")] = value
    return values


def compare(actual,expected,formulas,engine):
    assert set(actual) == set(expected), (set(expected)-set(actual),set(actual)-set(expected))
    diffs = []
    for key,value in actual.items():
        target = expected[key]
        if isinstance(value,float) and type(target) in (float,int):
            if math.isclose(value,target,abs_tol=1e-10,rel_tol=1e-11):
                continue
        elif type(value) is type(target) and value == target:
            continue
        diffs.append((key,formulas[key],value,target))
    assert not diffs, (engine,len(diffs),diffs[:5])


def check(cases,extra="",external=True):
    formulas = {f"A{i}":expr for i,(expr,_) in enumerate(cases,1)}
    expected = {f"A{i}":val for i,(_,val) in enumerate(cases,1)}
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        source = root/"test.folio"
        original, stripped = root/"native.xlsx", root/"calculate.xlsx"
        source.write_text("[Checks]\n"+"".join(f"{key} ={expr}\n" for key,expr in formulas.items())+extra)
        folio("xlsx",source,original)
        compare(formula_values(original),expected,formulas,"Folio")
        print(f"{len(cases)} formulas match the independent model")
        if not external:
            return
        strip_caches(original,stripped)
        result = root/"out"
        result.mkdir()
        profile = (root/"lo").as_uri()
        subprocess.run(["libreoffice",f"-env:UserInstallation={profile}","--headless",
                        "--norestore","--nodefault","--convert-to","xlsx","--outdir",
                        result,stripped], env={**os.environ,"SAL_USE_VCLPLUGIN":"svp"},
                       capture_output=True,check=True,timeout=40)
        compare(formula_values(result/stripped.name),expected,formulas,"LibreOffice")
        print(f"LibreOffice recalculated {len(cases)} expressions without caches")
