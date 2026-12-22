import csv
import json
import random
import re
import tempfile
from pathlib import Path

from oracle import folio, table


def run(root):
    rng = random.Random(9481)
    source = root/"labels.csv"
    output = root/"relabeled.xlsx"
    options = ["Bay","bAy side","BayBay","İstanbul","夜","École","Pier, 2","Line\nBreak",'dock "B"']
    data = [rng.choices(options,k=4) for _ in range(125)]
    with source.open("w",newline="") as file:
        csv.writer(file).writerows(data)
    pattern = re.compile("bay",re.I)
    expected = [(f"Sheet1!{chr(65+j)}{i}",len(pattern.findall(value)))
                for i,row in enumerate(data,1) for j,value in enumerate(row) if pattern.search(value)]
    matches = []
    for offset in range(0,len(expected),50):
        page = json.loads(folio("find",source,"baY","text","",str(offset)))
        assert (page["cells"],page["occurrences"]) == (len(expected),sum(n for _,n in expected))
        matches.extend((hit["address"],hit["occurrences"]) for hit in page["hits"])
    assert matches==expected
    result = json.loads(folio("replace",source,"Bay","=Dock",output,"text","A1:C100"))
    edited = [[pattern.sub("=Dock",v) if j<3 and i<100 else v for j,v in enumerate(row)] for i,row in enumerate(data)]
    assert result["changed"] == sum(x!=y for r1,r2 in zip(edited,data) for x,y in zip(r1,r2))
    assert table(output)==edited
    assert json.loads(folio("find",output,"Dock","formula"))["cells"]==0
    rules = {"Bay":"École","École":"New","Pier, 2":"=6+3","Line\nBreak":"007","Unused":"A"}
    dictionary = root/"names.tsv"
    with dictionary.open("w",newline="") as file:
        csv.writer(file,delimiter="\t").writerows(rules.items())
    report = json.loads(folio("map",source,"A1:D125",dictionary,output))
    assert table(output)==[[rules.get(v,v) for v in row] for row in data]
    assert report["hits"]==[sum(row.count(v) for row in data) for v in rules]
    assert report["unused"]==1
    before = output.read_bytes()
    folio("replace","examples/dispatch.folio","INDEX(","INDEX())",output,"formula",expected=2)
    assert output.read_bytes()==before
    print(f"{len(matches)} paginated matches, literal replacements, 500 mapped cells and failed formula batch checked")


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as folder:
        run(Path(folder))
