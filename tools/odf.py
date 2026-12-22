from pathlib import Path
import math
import os
import subprocess
import sys
import tempfile
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from oracle import folio

TYPE = "application/vnd.oasis.opendocument.spreadsheet"
BASE = "urn:oasis:names:tc:opendocument:xmlns:"
NS = {name:BASE+name+":1.0" for name in ("office","table","text","manifest")}
NS["of"] = BASE+"of:1.2"
TABLE = "{"+NS["table"]+"}"
OFFICE = "{"+NS["office"]+"}"
SAMPLES = ("harbor","market","intake","bindery","kiln")


def document(path):
    with ZipFile(path) as book:
        assert book.testzip() is None
        first = book.infolist()[0]
        assert first.filename=="mimetype" and not first.extra and first.compress_type==ZIP_STORED
        assert book.read(first)==TYPE.encode()
        manifest = ET.fromstring(book.read("META-INF/manifest.xml"))
        attr = "{"+NS["manifest"]+"}"
        entries = {item.get(attr+"full-path"):item.get(attr+"media-type")
                   for item in manifest.findall("manifest:file-entry",NS)}
        assert entries["/"]==TYPE and entries["content.xml"]=="text/xml"
        return ET.fromstring(book.read("content.xml"))


def independent_file(root):
    path = root/"outside.ods"
    declarations = " ".join(f'xmlns:{key}="{uri}"' for key,uri in NS.items())
    body = f"""<office:document-content {declarations} office:version="1.3">
    <office:body><office:spreadsheet>
      <table:table table:name="Sample">
        <table:table-column table:number-columns-repeated="4"/>
        <table:table-row table:number-rows-repeated="5">
          <table:table-cell table:number-columns-repeated="2" office:value-type="float" office:value="7"/>
          <table:table-cell office:value-type="string"><text:p>Tea<text:s text:c="3"/>leaf</text:p><text:p>☕</text:p></table:table-cell>
        </table:table-row>
        <table:table-row>
          <table:table-cell table:formula="of:=SUM([.A1:.B5])" office:value-type="float" office:value="-999"/>
          <table:table-cell table:formula="of:=IF([.A6]&gt;10;12;13)"/>
        </table:table-row>
      </table:table>
    </office:spreadsheet></office:body></office:document-content>"""
    with ZipFile(path,"w") as archive:
        archive.writestr("mimetype",TYPE)
        archive.writestr("content.xml",body,compress_type=ZIP_DEFLATED)
        archive.writestr("META-INF/manifest.xml",f"""<manifest:manifest xmlns:manifest="{NS["manifest"]}" manifest:version="1.3">
        <manifest:file-entry manifest:full-path="/" manifest:media-type="{TYPE}"/>
        <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
        </manifest:manifest>""")
    assert folio("get",path,"A6","B6","C2").splitlines()==["70","12","Tea   leaf","☕"]
    commands = root/"revise.plan"
    commands.write_text("set A1 10\nexpect A6 73\n")
    new = root/"edited.ods"
    folio("run",path,commands,new)
    assert folio("get",new,"A6").strip()=="73"
    return path


def normalized(path):
    lines = path.read_text().splitlines()
    names = sorted(line for line in lines if line.startswith("@name "))
    rest = [line for line in lines if not line.startswith("@name ") and not line.endswith(': ""')]
    return names+rest


def remove_caches(path):
    for prefix,uri in NS.items():
        ET.register_namespace(prefix,uri)
    for prefix,ns in [("style","style"),("number","datastyle"),("fo","xsl-fo-compatible")]:
        ET.register_namespace(prefix,BASE+ns+":1.0")
    doc = document(path)
    doc.set("xmlns:of",NS["of"])
    count = 0
    for cell in doc.iter(TABLE+"table-cell"):
        if TABLE+"formula" not in cell.attrib:
            continue
        count += 1
        for key in list(cell.attrib):
            if key.startswith(OFFICE):
                del cell.attrib[key]
        for child in list(cell):
            cell.remove(child)
    assert count>150
    uncached = path.with_name("uncached.ods")
    with ZipFile(path) as source, ZipFile(uncached,"w") as out:
        for name in source.namelist():
            content = ET.tostring(doc,encoding="utf-8") if name=="content.xml" else source.read(name)
            out.writestr(name,content)
    return uncached


def recalculate(root,files,external):
    output = root/"recalculated"
    output.mkdir()
    uncached = remove_caches(root/"kiln.ods")
    cmd = ["libreoffice",f"-env:UserInstallation={(root/'profile').as_uri()}","--headless",
           "--norestore","--nodefault","--convert-to","ods","--outdir",output,*files,external,uncached]
    subprocess.run(cmd,check=True,timeout=45,env={**os.environ,"SAL_USE_VCLPLUGIN":"svp"},capture_output=True)
    for path in files:
        back = output/(path.stem+".folio")
        folio("import",output/path.name,back)
        assert normalized(path.with_suffix(".folio"))==normalized(back),path
    xml = document(output/external.name)
    formulas = [e for e in xml.iter(TABLE+"table-cell") if TABLE+"formula" in e.attrib]
    assert [float(e.get(OFFICE+"value")) for e in formulas]==[70,12]
    report = document(output/uncached.name)
    model = report.find(".//table:table",NS)
    values = {e.get(TABLE+"formula"):float(e.get(OFFICE+"value")) for e in model.iter(TABLE+"table-cell")
              if TABLE+"formula" in e.attrib and OFFICE+"value" in e.attrib}
    npv = next(v for k,v in values.items() if "NPV(" in k)
    assert math.isclose(npv,3986.149748977743,abs_tol=1e-8)
    print("LibreOffice reopened five workbooks and recalculated the uncached kiln study and independent form")


def main():
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        files = []
        for name in SAMPLES:
            source = Path("examples")/(name+".folio")
            output = root/(name+".ods")
            folio("ods",source,output)
            xml = document(output)
            formulas = [e.get(TABLE+"formula") for e in xml.iter(TABLE+"table-cell") if TABLE+"formula" in e.attrib]
            assert formulas and all(f.startswith("of:=") for f in formulas)
            if name=="intake":
                assert len(xml.findall(".//table:content-validation",NS))==5
            folio("import",output,output.with_suffix(".folio"))
            assert folio("csv",source)==folio("csv",output)
            files.append(output)
        external = independent_file(root)
        print("Five ODS containers, live formulas, external repeated cells, stale caches and edited exports passed")
        if "--libreoffice" in sys.argv:
            recalculate(root,files,external)


if __name__=="__main__":
    main()
