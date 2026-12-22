import random
import sys
from compare import check


def queries():
    rng = random.Random(3186)
    places = ["Harbor","Harbor East","Station","Library"]
    data = [(i,rng.choice(places),rng.randrange(1,7),rng.randrange(1,50)) for i in range(1,41)]
    extra = "[Data]\n"
    for row,(key,place,qty,price) in enumerate(data,1):
        extra += f"A{row} {key}\nB{row} {place}\nC{row} {qty}\nD{row} {price}\n"
    extra += "[Threshold]\nA1 1\nB1 10\nC1 20\nA2 Low\nB2 Medium\nC2 High\n"
    names, qty, price = [f"Data!{c}1:{c}40" for c in "BCD"]
    tests = []
    for place in places:
        orders = [r for r in data if r[1]==place]
        total = sum(r[3] for r in orders)
        tests += [(f'COUNTIF({names},"{place}")',len(orders)),
                  (f'SUMIF({names},"{place}",{price})',total),
                  (f'AVERAGEIF({names},"{place}",{price})',total/len(orders))]
        for cutoff in (1,3,5,7):
            selected = [r[3] for r in orders if r[2]>=cutoff]
            args = f'{names},"{place}",{qty},">="&{cutoff}'
            tests += [(f'COUNTIFS({args})',len(selected)),
                      (f'SUMIFS({price},{args})',sum(selected)),
                      (f'IFERROR(AVERAGEIFS({price},{args}),-1)',sum(selected)/len(selected) if selected else -1)]
    for key,name,quantity,cost in data:
        tests += [(f'VLOOKUP({key},Data!A1:D40,4,FALSE)',cost),
                  (f'INDEX({names},MATCH({key},Data!A1:A40,0))',name),
                  (f'HLOOKUP({key},Threshold!A1:C2,2,TRUE)',"High" if key>=20 else "Medium" if key>=10 else "Low")]
    tests += [(f'SUMPRODUCT({qty},{price})',sum(r[2]*r[3] for r in data)),
              (f'COUNTIF({names},"harb*")',sum(r[1].startswith("Harbor") for r in data)),
              (f'COUNTIF({names},"???????")',sum(len(r[1])==7 for r in data)),
              ('AND(ISNUMBER(1),ISBLANK(Data!E1),ISTEXT(Data!B1),ISNA(NA()))',True),
              ('ISERR(NA())',False),
              ('CHOOSE(2,1,7,3)',7),
              ('COLUMNS(Data!B1:D4)*ROWS(Data!A1:A4)',12)]
    return tests,extra


if __name__ == "__main__":
    check(*queries(),external="--libreoffice" in sys.argv)
