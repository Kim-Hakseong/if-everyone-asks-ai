"""restaurants, cafes, hair shops per measured district: our register against the tax office (국세청 100대 생활업종, 2026-09) and, in Seoul, the open licences (2026-12). -> tmp/counts.json"""
import csv,collections,duckdb,json,re
con=duckdb.connect()
dm=con.execute("select sg,did,sido,dname,measured from 'tmp/districts.parquet'").fetchall()
nm={}
for sg,sd,sn in con.execute("select distinct sg,sdn,sgn from 'tmp/shops.parquet'").fetchall(): nm[(sd,sn)]=sg
did={a[0]:a[1] for a in dm}; meas={a[1] for a in dm if a[4]}
G={'food':['한식음식점','중식음식점','일식음식점','기타외국식음식점','분식점','패스트푸드점','기타음식점','호프주점','간이주점'],'cafe':['커피음료점','제과점'],'hair':['미용실'],'barber':['이발소'],'realty':['부동산중개업'],'dental':['치과의원'],'oriental':['한방병원ㆍ한의원'],'vet':['동물병원'],'gym':['헬스클럽'],'tax':['세무사','공인회계사']}
inv={x:g for g,l in G.items() for x in l}; N=collections.defaultdict(collections.Counter); lost=collections.Counter()
for r in list(csv.reader(open('raw/15061118/f0.csv',encoding='utf-8-sig')))[1:]:
    g=inv.get(r[0]); 
    if not g: continue
    sg=nm.get((r[1],r[2])) or nm.get((r[1],r[2].strip())); v=int(r[3].replace(',','') or 0)
    if sg is None:
        c=[s for (a,b),s in nm.items() if a==r[1] and b.startswith(r[2]+' ')]   # city given as one unit
        sg=c[0] if c else None
    if sg is None: lost[(r[1],r[2])]+=v; continue
    N[did[sg]][g]+=v
print('not placed',lost.most_common(8))
Q={'food':"k in('places-dining','places-dining-korean','places-dining-chinese','places-dining-japanese','places-dining-western')",'cafe':"k='places-cafes'",'hair':"k='services-beauty-hair'",'barber':"k='services-beauty-barber'",'realty':"k='services-realestate-agents'",'dental':"k='services-health-dental'",'oriental':"k='services-health-oriental'",'vet':"k='services-pets-vets'",'gym':"k in('services-fitness-gyms','services-fitness-pt')",'tax':"k='services-professional-accounting'"}
M=collections.defaultdict(dict)
for g,w in Q.items():
    for d,n in con.execute(f"select did,count(*) from 'tmp/master.parquet' where {w} group by 1").fetchall(): M[d][g]=n
L=collections.defaultdict(collections.Counter)
for kind,typ,road,ji in con.execute("select kind,typ,road,jibun from 'tmp/lic.parquet' where status='영업/정상' and kind in('food','cafe','beauty')").fetchall():
    m=re.search(r'서울특별시 (\S+구)',road or ji or ''); s=m and nm.get(('서울특별시',m[1]))
    if not s: continue
    if kind=='beauty': g='hair' if typ=='일반미용업' else None
    else: g='cafe' if typ in('커피숍','다방','까페','과자점','전통찻집','떡카페','라이브카페','아이스크림') else 'food' if kind=='food' and typ not in('출장조리','이동조리','푸드트럭') else 'food' if typ in('패스트푸드','일반조리판매') else None
    if g: L[did[s]][g]+=1
out={}
for d in sorted(meas): out[d]={g:[M[d].get(g,0),N[d].get(g,0),L[d].get(g) or None] for g in G}
json.dump(out,open('tmp/counts.json','w'))
import statistics as st
for g in G:
    r=[(out[d][g][0]/out[d][g][1],d) for d in out if out[d][g][1]]; v=sorted(x for x,_ in r); a=sum(out[d][g][0] for d in out); b=sum(out[d][g][1] for d in out)
    print(g,f'all {a}/{b}={a/b:.2f} median {st.median(v):.2f} range {v[0]:.2f}-{v[-1]:.2f} off>15%: {sum(abs(x-1)>.15 for x in v)} of {len(v)}')
print('Seoul: ours / tax office / open licences')
for d in ('seoul-gangnam','seoul-mapo','seoul-nowon','seoul-jung','seoul-jongno','gangneung','mokpo'): print(d,{g:out[d][g] for g in('food','cafe','hair')})
for g in('food','cafe','hair'): print(g,'licence/ours',{d[6:]:round(out[d][g][2]/out[d][g][0],2) for d in out if out[d][g][2]})
