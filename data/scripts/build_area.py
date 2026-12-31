"""floor area (m2) of Seoul restaurants, cafes, hair/nail/skin shops, gyms, vets: licence register joined to the shop register by building + name -> tmp/area.parquet(id, area, opened)"""
import duckdb,re,sys,collections
sys.argv=['x','2026-12-20']; sys.path.insert(0,'scripts'); import match as M
from rapidfuzz import fuzz
con=duckdb.connect(); L=con.execute("select nm,road,area,opened,id,kind from 'tmp/lic.parquet' where status='영업/정상' and kind<>'realty' and area>0 and road is not null").fetchall()
S=con.execute("select id,nm||br,addr,trade from 'tmp/master.parquet' where sido='서울특별시' and src='S'").fetchall(); ix=collections.defaultdict(list)
for s in S:
    r=M.road(s[2] or ''); 
    if r: ix[(s[2].split(' ')[1],r[0])].append(s)
OKT={'food':lambda t:t<=6 or t==120,'cafe':lambda t:t<=6,'beauty':lambda t:M.KEY[t].startswith('services-beauty'),'gym':lambda t:M.KEY[t].startswith('services-fitness'),'vet':lambda t:M.KEY[t].startswith('services-pets')}
out={}; used=0
for nm,ro,ar,op,i,k in L:
    r=M.road(ro)
    if not r: continue
    g=ro.split(' ')[1]; n=M.canon(M.N(nm)); best=None
    for s in ix.get((g,r[0]),()):
        if not OKT[k](s[3]): continue
        m=M.canon(M.N(s[1])); q=100 if n==m else 95 if len(min(n,m,key=len))>=2 and (n in m or m in n) else fuzz.ratio(n,m)
        if q>=85 and (best is None or q>best[0]): best=(q,s[0])
    if best and (best[1] not in out or out[best[1]][0]<best[0]): out[best[1]]=(best[0],ar,op.strip(),k)
import polars as pl
pl.DataFrame([(a,b[1],b[2],b[3]) for a,b in out.items()],schema=['id','area','opened','kind'],orient='row').write_parquet('tmp/area.parquet')
c=collections.Counter(x[5] for x in L); d=collections.Counter(b[3] for b in out.values()); print({k:(c[k],d[k],round(d[k]/c[k],2)) for k in c},'shops with area',len(out))
