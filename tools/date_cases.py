import calendar
import datetime as dt
import random
import sys
from compare import check

EPOCH = dt.date(1899,12,30)
DAY = dt.timedelta(days=1)


def expr(d):
    return f"DATE({d.year},{d.month},{d.day})"


def serial(d):
    return (d-EPOCH).days


def dates():
    rng = random.Random(507)
    cases = []
    for year in (1901,1955,1970,1999,2000,2024,2038,2100,2300,2400):
        for month in (1,2,12):
            d = dt.date(year,month,calendar.monthrange(year,month)[1])
            delta = rng.randrange(-8,9)
            y,m = divmod(d.year*12+d.month-1+delta,12)
            limit = calendar.monthrange(y,m+1)[1]
            shifted = dt.date(y,m+1,min(d.day,limit))
            h,minute,second = rng.randrange(24),rng.randrange(60),rng.randrange(60)
            t = f"TIME({h},{minute},{second})"
            cases.extend([(expr(d),serial(d)),(f"WEEKDAY({expr(d)},2)",d.weekday()+1),
                          (f"EDATE({expr(d)},{delta})",serial(shifted)),
                          (f"EOMONTH({expr(d)},{delta})",serial(dt.date(y,m+1,limit))),
                          (t,(h*3600+minute*60+second)/86400),
                          (f"HOUR({t})+MINUTE({t})+SECOND({t})",h+minute+second)])
    start = dt.date(2024,1,1)
    holidays = [start+DAY*i for i in [0,2,3,7,18,26,32,58,66,79]]
    source = "[Closed]\n"+"".join(f"A{i} ={expr(d)}\n" for i,d in enumerate(holidays,1))

    def open_day(day):
        return day.weekday()<5 and day not in holidays

    for _ in range(50):
        a,b = (start+DAY*rng.randrange(84) for _ in range(2))
        step = 1 if b>=a else -1
        total = step*sum(open_day(a+DAY*i*step) for i in range(abs((b-a).days)+1))
        cases.append((f"NETWORKDAYS({expr(a)},{expr(b)},Closed!A1:A10)",total))
        count = step*rng.randrange(1,38)
        result = a
        remaining = abs(count)
        while remaining:
            result += DAY*step
            if open_day(result):
                remaining -= 1
        cases.append((f"WORKDAY({expr(a)},{count},Closed!A1:A10)",serial(result)))
    return cases,source


if __name__ == "__main__":
    check(*dates(),external="--libreoffice" in sys.argv)
