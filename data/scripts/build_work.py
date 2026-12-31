"""workers per 행정동 -> tmp/work.json {dong code: workers}, workers' centre = mean of the shops of the dong.
Seoul: official 직장인구 (서울 상권분석서비스, 2026 Q2). Elsewhere: computed from the workplace register of the National Pension (2026-11), staff per workplace capped at 1,000
(head offices register everybody at one address), times 1.51 = Seoul official / Seoul computed. In Seoul the computed values correlate 0.90 with the official ones (414 dongs)."""
import csv,json,duckdb,numpy as np
D=json.load(open('tmp/dongs.json')); codes={d['code'] for d in D}
R=list(csv.DictReader(open('raw/seoul/OA-22184.csv',encoding='cp949'))); k=list(R[0]); q=max(r[k[0]] for r in R); W={r[k[1]]:int(float(r[k[3]])) for r in R if r[k[0]]==q}
c=duckdb.connect(); H=[h[0] for h in c.execute("describe select * from read_csv('tmp/nps.csv',all_varchar=true,ignore_errors=true)").fetchall()]
n=c.execute(f"""select "{H[8]}",sum(least(try_cast("{H[18]}" as int),1000)) from read_csv('tmp/nps.csv',all_varchar=true,ignore_errors=true) where "{H[3]}"='1' group by 1""").fetchall()
N={}; lost=0
for h,v in n:
    if not h: lost+=v; continue
    t=h if h in codes else h[:7]+'000' if h[:7]+'000' in codes else h[:5]+'66000' if h=='4122068000' else None
    if t is None: lost+=v; continue
    N[t]=N.get(t,0)+int(v)
f=sum(W.values())/sum(v for a,v in N.items() if a[:2]=='11'); out={}
for d in D:
    a=d['code']
    if a[:2]=='11' and a[:8] in W: out[a]=[W[a[:8]],'official']
    else: out[a]=[round(N.get(a,0)*f),'computed']
print('factor',round(f,3),'workers',sum(x[0] for x in out.values()),'lost',lost,'zero',sum(x[0]==0 for x in out.values())); json.dump(out,open('tmp/work.json','w'))
