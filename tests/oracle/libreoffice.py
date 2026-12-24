import csv
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
FOLIO = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "build/folio").resolve()
EXAMPLES = ["bindery", "harbor", "intake", "kiln", "market", "press"]
ROWS = 12


def folio(*words):
    done = subprocess.run([FOLIO, *map(str, words)], cwd=ROOT, capture_output=True, text=True)
    if done.returncode:
        raise SystemExit(done.stderr)
    return done.stdout


def data_sheet(rng):
    lines = ["[Data]"]
    for row in range(1, ROWS + 1):
        lines += [
            f"A{row} {row * 3 - 2}",
            f"B{row} {round(rng.uniform(-90, 90), 2)}",
            f"C{row} {rng.randrange(1, 9)}",
            f"D{row} {rng.choice(['north', 'south', 'east quay', 'west', 'Åre'])}",
            f"E{row} {-1000 if row == 1 else rng.randrange(80, 160)}",
        ]
    return lines


def random_formulas(rng):
    number = lambda: round(rng.uniform(-500, 500), rng.randrange(4))
    positive = lambda: round(rng.uniform(0.1, 500), 2)
    date = lambda: f"DATE({rng.randrange(1901, 2200)},{rng.randrange(1, 13)},{rng.randrange(1, 29)})"
    column = lambda: rng.choice("ABCE")
    line = lambda letter: f"Data!{letter}1:{letter}{ROWS}"
    word = lambda: rng.choice(["Harbour", "Åre köping", "a-b-c-b", "  two  words ", "x"])
    test = lambda: rng.choice(['">3"', '"<=5"', '"<>4"', '4', '"=2"'])
    makers = [
        lambda: f"ROUND({number()},{rng.randrange(-2, 4)})",
        lambda: f"ROUNDUP({number()},{rng.randrange(-2, 4)})",
        lambda: f"ROUNDDOWN({number()},{rng.randrange(-2, 4)})",
        lambda: f"MOD({number()},{positive()})",
        lambda: f"MOD({positive()},-{positive()})",
        lambda: f"INT({number()})+TRUNC({number()},1)",
        lambda: f"CEILING({positive()},{positive()})+FLOOR({positive()},{positive()})",
        lambda: f"LOG({positive()},{rng.randrange(2, 20)})+LN({positive()})+EXP({rng.uniform(-3, 3):.3f})",
        lambda: f"POWER({positive()},{rng.uniform(-3, 3):.2f})-SQRT({positive()})",
        lambda: f"{rng.choice(['SUM', 'AVERAGE', 'MIN', 'MAX', 'STDEV', 'STDEVP', 'VAR', 'VARP', 'MEDIAN', 'DEVSQ', 'AVEDEV', 'COUNT', 'COUNTA'])}({line(column())},{number()})",
        lambda: f"{rng.choice(['GEOMEAN', 'HARMEAN', 'PRODUCT'])}({line('A')})",
        lambda: f"PERCENTILE({line(column())},{rng.random():.3f})+QUARTILE({line(column())},{rng.randrange(5)})",
        lambda: f"LARGE({line(column())},{rng.randrange(1, 13)})-SMALL({line(column())},{rng.randrange(1, 13)})",
        lambda: f"RANK(Data!A{rng.randrange(1, 13)},{line('A')},{rng.randrange(2)})+TRIMMEAN({line(column())},{rng.random():.2f})",
        lambda: f"{rng.choice(['CORREL', 'SLOPE', 'INTERCEPT', 'RSQ', 'STEYX', 'COVAR'])}({line('B')},{line('A')})",
        lambda: f"FORECAST({number()},{line('E')},{line('A')})+SUMPRODUCT({line('A')},{line('C')})",
        lambda: f"SUMIF({line('C')},{test()},{line('B')})+COUNTIF({line('C')},{test()})",
        lambda: f"SUMIFS({line('B')},{line('C')},{test()},{line('A')},\">6\")+COUNTIFS({line('C')},{test()},{line('A')},\">6\")",
        lambda: f"SUM(Data!{column()}:{column()})-SUMIF(Data!C:C,{test()},Data!B:B)+MATCH({rng.randrange(1, 34)},Data!$A:$A)",
        lambda: f"COUNTIF(Data!D:D,{rng.choice(['\"\"', '\"<>\"', '\"åre\"', '\"*s*\"'])})+COUNTBLANK(Data!{rng.randrange(1, 9)}:{rng.randrange(9, 20)})+COUNT(1/0,Data!B:C)",
        lambda: f"MAXIFS({line('B')},{line('A')},\">{rng.randrange(20)}\")-MINIFS({line('B')},{line('A')},\">{rng.randrange(20)}\")",
        lambda: f"COUNTIF({line('D')},\"*{rng.choice('nsaq')}*\")",
        lambda: f"MATCH({rng.randrange(1, 40)},{line('A')})+INDEX(Data!A1:C{ROWS},{rng.randrange(1, 13)},{rng.randrange(1, 4)})",
        lambda: f"VLOOKUP({rng.randrange(1, 40)},Data!A1:E{ROWS},{rng.randrange(2, 6)})",
        lambda: f"VLOOKUP({rng.randrange(1, 34)},Data!A1:E{ROWS},2,FALSE)",
        lambda: f"YEAR({date()})+MONTH({date()})+DAY({date()})+WEEKDAY({date()},{rng.randrange(1, 4)})",
        lambda: f"EDATE({date()},{rng.randrange(-40, 40)})-EOMONTH({date()},{rng.randrange(-40, 40)})",
        lambda: f"NETWORKDAYS({date()},{date()})+WORKDAY({date()},{rng.randrange(-300, 300)})",
        lambda: f"DAYS({date()},{date()})+TIME({rng.randrange(30)},{rng.randrange(90)},{rng.randrange(90)})",
        lambda: f"PMT({rng.uniform(0, .1):.4f},{rng.randrange(2, 60)},{positive()},{number()},{rng.randrange(2)})",
        lambda: f"FV({rng.uniform(0, .1):.4f},{rng.randrange(2, 60)},{number()},{number()},{rng.randrange(2)})+PV({rng.uniform(0, .1):.4f},{rng.randrange(2, 60)},{number()},{number()})",
        lambda: f"IPMT({rng.uniform(0.001, .1):.4f},{rng.randrange(1, 9)},9,{positive()})+PPMT({rng.uniform(0.001, .1):.4f},{rng.randrange(1, 9)},9,{positive()})",
        lambda: f"NPER({rng.uniform(0.001, .02):.4f},-{positive() + 100},{positive()})+RATE({rng.randrange(12, 40)},-{rng.randrange(60, 90)},1000)",
        lambda: f"NPV({rng.uniform(0.001, .1):.4f},{line('E')})+IRR({line('E')})+MIRR({line('E')},{rng.random() / 5:.3f},{rng.random() / 5:.3f})",
        lambda: f"LEFT(\"{word()}\",{rng.randrange(6)})&MID(\"{word()}\",{rng.randrange(1, 6)},{rng.randrange(5)})&RIGHT(\"{word()}\",{rng.randrange(5)})",
        lambda: f"UPPER(\"{word()}\")&LOWER(\"{word()}\")&TRIM(\"{word()}\")&REPT(\"{word()}\",{rng.randrange(3)})",
        lambda: f"SUBSTITUTE(\"{word()}\",\"b\",\"+\")&REPLACE(\"{word()}\",{rng.randrange(1, 5)},{rng.randrange(4)},\"#\")&LEN(\"{word()}\")",
        lambda: f"IFERROR(FIND(\"b\",\"{word()}\"),-1)+IFERROR(SEARCH(\"?b\",\"{word()}\"),-1)",
        lambda: f"TEXTJOIN(\"/\",TRUE,{line('D')})&CONCAT({line('C')})",
        lambda: f"IF({number()}>{number()},\"yes\",\"no\")&CHOOSE({rng.randrange(1, 4)},\"a\",\"b\",\"c\")",
        lambda: f"IFS({number()}>0,1,TRUE,2)+SWITCH({rng.randrange(4)},1,10,2,20,30)+XOR({number()}>0,{number()}>0)",
        lambda: f"{number()}*{number()}-{positive()}/{positive()}^2+{rng.randrange(90)}%",
    ]
    return ["=" + maker() for maker in makers for _ in range(12)]


def without_results(source, target):
    with zipfile.ZipFile(source) as old, zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as new:
        for name in old.namelist():
            text = old.read(name).decode()
            if name.startswith("xl/worksheets/"):
                text = re.sub(r"(</f>)<v>[^<]*</v>", r"\1", text)
            new.writestr(name, text)


def office(root, kind, *files):
    subprocess.run(
        ["soffice", f"-env:UserInstallation={(root / 'profile').as_uri()}", "--headless", "--norestore",
         "--convert-to", kind, "--outdir", str(root / "out"), *map(str, files)],
        env={**os.environ, "SAL_USE_VCLPLUGIN": "svp"}, capture_output=True, check=True, timeout=100)


def first_column(file):
    space = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    with zipfile.ZipFile(file) as package:
        strings = ["".join(part.text or "" for part in item.iter(space + "t"))
                   for item in ET.fromstring(package.read("xl/sharedStrings.xml"))]
        sheet = ET.fromstring(package.read("xl/worksheets/sheet1.xml"))
    values = {}
    for cell in sheet.iter(space + "c"):
        value = cell.findtext(space + "v") or ""
        kind = cell.get("t")
        values[int(cell.get("r")[1:])] = strings[int(value)] if kind == "s" else {"0": "FALSE", "1": "TRUE"}[value] if kind == "b" else value
    return values


def same(ours, theirs):
    if ours == theirs:
        return True
    try:
        a, b = float(ours), float(theirs)
    except ValueError:
        return False
    return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)


def compare_formulas(root):
    rng = random.Random(20)
    formulas = random_formulas(rng) + [
        entry["example"].replace("A1:A4", "Data!A1:A4").replace("B1:B4", "Data!B1:B4")
        for entry in json.loads(folio("functions", "--json")) if entry["name"] not in ("IRR", "MIRR", "ROW", "COLUMN")
    ]
    book = root / "formulas.folio"
    lines = ["[Formulas]", *(f"A{row} {text}" for row, text in enumerate(formulas, 1)), *data_sheet(rng)]
    book.write_text("\n".join(lines))
    wrong = 0
    for kind in ("xlsx", "ods"):
        file = root / f"{kind}.{kind}"
        folio("convert", book, file)
        if kind == "xlsx":
            without_results(file, root / "bare.xlsx")
            file = root / "bare.xlsx"
        office(root, "xlsx", file)
        theirs = first_column(root / "out" / f"{file.stem}.xlsx")
        ours = csv.reader(folio("csv", book, f"A1:A{len(formulas)}").splitlines())
        for row, (formula, (a,)) in enumerate(zip(formulas, ours, strict=True), 1):
            b = theirs.get(row, "")
            if not same(a, b):
                wrong += 1
                print(f"{kind} {formula}\n  Folio {a}\n  Calc  {b}")
    print(f"{len(formulas)} formulas calculated by LibreOffice from XLSX and ODS, {wrong} differ")
    return wrong


def compare_files(root):
    wrong = 0
    for kind in ("xlsx", "ods"):
        files = []
        for name in EXAMPLES:
            files.append(root / f"{name}.{kind}")
            folio("convert", f"examples/{name}.folio", files[-1])
        office(root, kind, *files)
        for file in files:
            saved, back = root / "saved.folio", root / "back.folio"
            folio("convert", file, saved)
            folio("convert", root / "out" / file.name, back)
            survivors = set(back.read_text().splitlines())
            lost = [line for line in saved.read_text().splitlines() if line not in survivors and not line.endswith(': ""')]
            if lost:
                wrong += 1
                print(f"{file.name} lost these lines when LibreOffice saved it:", *lost, sep="\n  ")
    print(f"{2 * len(EXAMPLES)} example files saved by LibreOffice, {wrong} lost something")
    return wrong


with tempfile.TemporaryDirectory() as folder:
    sys.exit(1 if compare_formulas(Path(folder)) + compare_files(Path(folder)) else 0)
