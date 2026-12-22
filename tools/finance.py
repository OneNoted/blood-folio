from decimal import Decimal as D, getcontext
import math
import random
import sys
import tempfile
from pathlib import Path

from compare import check
from oracle import folio, table


def annuities(rng):
    for _ in range(40):
        principal = D(rng.randrange(1000,30000))
        rate = D(rng.randrange(5,160))/10000
        term = rng.randrange(3,60)
        due = rng.randrange(2)
        balloon = -D(rng.randrange(0,int(principal)//2))
        factor = 1+rate
        total = sum(factor**(term-i+due) for i in range(1,term+1))
        payment = -(principal*factor**term+balloon)/total
        yield f"PMT({rate},{term},{principal},{balloon},{due})",float(payment)
        yield f"PV({rate},{term},{payment},{balloon},{due})",float(principal)
        yield f"FV({rate},{term},{payment},{principal},{due})",float(balloon)
        yield f"NPER({rate},{payment},{principal},{balloon},{due})",term
        yield f"RATE({term},{payment},{principal},{balloon},{due},1%)",float(rate)
        i = rng.randrange(1,term+1)
        balance = principal
        for j in range(1,i+1):
            interest = D(0) if due and j==1 else -balance*rate
            balance += payment-interest
        spec = f"{rate},{i},{term},{principal},{balloon},{due}"
        yield f"IPMT({spec})",float(interest)
        yield f"PPMT({spec})",float(payment-interest)


def returns(rng,flows):
    for i in range(30):
        rate = D(rng.randrange(-40,300))/1000
        data = [D(rng.randrange(500,1000)) for _ in range(6)]
        start = -sum(amount/(1+rate)**t for t,amount in enumerate(data,1))
        values = [start,*data]
        first = i*7+1
        flows.extend(f"A{first+j} {v}" for j,v in enumerate(values))
        source = f"Flows!A{first}:A{first+6}"
        pv = sum(v/D("1.05")**t for t,v in enumerate(values,1))
        receipts = sum(v*D("1.03")**t for t,v in enumerate(reversed(data)))
        modified = (-receipts/start)**(D(1)/6)-1
        yield f"IRR({source})",float(rate)
        yield f"NPV(5%,{source})",float(pv)
        yield f"MIRR({source},7%,3%)",float(modified)


def ledger():
    with tempfile.TemporaryDirectory() as d:
        path = Path(d)/"kiln.xlsx"
        folio("xlsx","examples/kiln.folio",path)
        ledger = table(path,"Ledger!A3:G26")
        debt = 6000.
        rate = .075/12
        payment = debt*rate/(1-(1+rate)**-24)
        for i,row in enumerate(ledger,1):
            interest = debt*rate
            principal = payment-interest
            flow = 451-payment+(3500 if i==24 else 0)
            for cell,expected in zip(row,[i,debt,interest,principal,debt-principal,451,flow],strict=True):
                assert math.isclose(float(cell),expected,abs_tol=1e-8), (cell,expected)
            debt -= principal
        assert len(ledger)==24 and abs(debt)<1e-8


if __name__=="__main__":
    getcontext().prec = 35
    rng = random.Random(401)
    flows = ["[Flows]"]
    cases = [*annuities(rng),*returns(rng,flows)]
    check(cases,"\n".join(flows),external="--libreoffice" in sys.argv)
    ledger()
    print("All 24 payments and operating flows reconciled after XLSX import")
