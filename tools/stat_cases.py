import math
import random
import statistics as stats
import sys

from compare import check


def cases():
    rng = random.Random(1601)
    tests, rows = [], ["[Observations]"]
    for first in range(1,201,20):
        n = rng.randrange(8,21)
        x = rng.sample(range(1,500),n)
        y = [t*1.25+rng.randrange(-20,21)+30 for t in x]
        for j,(a,b) in enumerate(zip(x,y),first):
            rows.extend([f"A{j} {a}",f"B{j} {b}"])
        domain = f"Observations!A{first}:A{first+n-1}"
        series = f"Observations!B{first}:B{first+n-1}"
        slope,intercept = stats.linear_regression(x,y)
        r = stats.correlation(x,y)
        err = math.sqrt(sum((b-(a*slope+intercept))**2 for a,b in zip(x,y))/(n-2))
        mean = stats.fmean(y)
        ordered = sorted(y)
        tail = n//5
        tests += [(f"{name}({series})",fn(y)) for name,fn in [
            ("STDEVP",stats.pstdev),("STDEV",stats.stdev),("VAR",stats.variance),
            ("VARP",stats.pvariance),("MEDIAN",stats.median),("GEOMEAN",stats.geometric_mean),
            ("HARMEAN",stats.harmonic_mean)]]
        tests += [(f"{name}({series},{domain})",v) for name,v in [
            ("SLOPE",slope),("INTERCEPT",intercept),("RSQ",r*r),("CORREL",r),
            ("PEARSON",r),("STEYX",err),("COVAR",stats.covariance(x,y)*(n-1)/n)]]
        tests += [(f"FORECAST(250,{series},{domain})",250*slope+intercept),
                  (f"RANK({y[0]},{series})",1+sum(v>y[0] for v in y)),
                  (f"RANK({y[0]},{series},1)",1+sum(v<y[0] for v in y)),
                  (f"SMALL({series},3)",ordered[2]),
                  (f"LARGE({series},4)",ordered[-4]),
                  (f"AVEDEV({series})",stats.mean(abs(v-mean) for v in y)),
                  (f"DEVSQ({series})",sum((v-mean)**2 for v in y)),
                  (f"TRIMMEAN({series},0.4)",stats.fmean(ordered[tail:-tail]))]
        tests.extend((f"QUARTILE({series},{i})",q) for i,q in enumerate(stats.quantiles(y,method="inclusive"),1))
        tests.extend((f"PERCENTILE({series},{i/10})",q) for i,q in enumerate(stats.quantiles(y,n=10,method="inclusive"),1))
    return tests,"\n".join(rows)+"\n"


if __name__ == "__main__":
    check(*cases(),external="--libreoffice" in sys.argv)
