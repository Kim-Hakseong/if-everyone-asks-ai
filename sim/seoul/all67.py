# 'the named are full' for every measured district without waiting for the shop matching: needs only distinct names, shops in the pool, room per shop.
# run: ../data/.venv/bin/python seoul/all67.py [week]     (reads ../data/tmp/master.parquet, ../cache). Also writes ../server-data/name-counts.json for make-full.mjs
import json,glob,os,sys,duckdb,collections,re,statistics as st
WEEK=sys.argv[1] if len(sys.argv)>1 else max(os.path.basename(p)[1:] for p in glob.glob('../cache/w20*')); CN={}
T=json.load(open('../web/public/d/trade.json')); by={t['key']:t for t in T}; c=duckdb.connect(); c.execute('set threads=2')
N=collections.defaultdict(int)
for d,t,n in c.execute("select did,trade,count(*) from '../data/tmp/master.parquet' group by all").fetchall(): N[d,t]=n
ec=json.loads(re.search(r'ECON = (\{.*\})',open('src/econ.js').read(),re.S).group(1)); nm={d['id']:d['name'] for d in json.load(open('../web/public/d/districts.json'))['districts']}
# names that are not a shop (a map service, a booking site, an institute) are no places to go: the matcher marks them, they are not counted
NAS={}
for f in glob.glob(f'../data/tmp/match/{WEEK}/*.json'):
    for t,x in json.load(open(f)).items(): NAS[os.path.basename(f)[:-5],t]={re.sub(r'\W','',e['name']) for e in x['ent'] if e['why']=='not_a_shop'}
R=collections.defaultdict(list); ROOM=1.5; sat=lambda k,n,m:(k*ROOM-1)*n/(m-n) if m>k*ROOM*n else None # named shops hold 1.5 times an average one, clinics included here
for f in glob.glob(f'../cache/w{WEEK}/*/*.json'):
    d=os.path.basename(os.path.dirname(f)); t=os.path.basename(f)[:-5]
    if t not in by or t not in ec or re.match('none|poor',by[t].get('coverage') or '') or not re.match('yes|care',(by[t].get('join') or {}).get('use') or ''): continue
    j=json.load(open(f)); n=len({re.sub(r'\W','',e['name']) for r in j['responses'] for e in r['entities'] if e.get('role','answer')=='answer'}-NAS.get((d,t),set())); m=sum(N[d,p] for p in by[t]['pool'])
    if n and m: CN.setdefault(d,{})[t]=[m,n]
    if n and m: k=ec[t]['cap']; R[t].append((sat(k,n,m),n,m,d,sat(10,n,m),sat(k,1.75*n,m),sat(10,1.75*n,m),sat(k,3*n,m),sat(10,3*n,m)))
g=lambda v:9 if v is None else v; P=lambda v:'never' if v is None or v>=1 else f'{100*v:.1f}%'
med=lambda L,i:P(sorted(g(x[i]) for x in L)[len(L)//2])
print('trade | districts | shops, median | names | full at: median [lowest .. highest] | room 10x | list x1.75 | both | list x3 | both | districts where it is full before 25 %, before 100 % ; before 100 % with room 10x and list x3')
out={}
for t,L in sorted(R.items(),key=lambda x:-len(x[1])):
    if len(L)<20: continue
    L.sort(key=lambda x:g(x[0])); out[t]=[(x[3],x[1],x[2],x[0]) for x in L]
    print(f"{t.replace('services-','').replace('places-',''):20s}|{len(L):3d}|{st.median(x[2] for x in L):6.0f}|{st.median(x[1] for x in L):4.0f}| {med(L,0)} [{P(L[0][0])} {nm.get(L[0][3])} .. {P(L[-1][0])} {nm.get(L[-1][3])}, {L[-1][2]} shops] | {med(L,4)} | {med(L,5)} | {med(L,6)} | {med(L,7)} | {med(L,8)} | {sum(g(x[0])<.25 for x in L)}, {sum(g(x[0])<1 for x in L)}; {sum(g(x[8])<1 for x in L)}")
json.dump(out,open('seoul/x/all67.json','w'),ensure_ascii=False); tx=json.load(open('../data/tmp/counts.json')) if os.path.exists('../data/tmp/counts.json') else {}; TX={d:{t:[tx[d][g][0],tx[d][g][1]] for g,t in (('food','places-dining'),('cafe','places-cafes'),('hair','services-beauty-hair'),('dental','services-health-dental'),('oriental','services-health-oriental')) if g in tx[d] and tx[d][g][0] and tx[d][g][1]} for d in tx}
json.dump(dict(week=WEEK,counts=CN,tax=TX),open('../server-data/name-counts.json','w'))
for t in ('places-dining-korean','services-health-ophthalmology','services-health-mental','services-pets-vets'): print(t,[(nm.get(x[3]),x[1],x[2],P(x[0])) for x in R[t]][:6])
G={t:[x for x in L if x[3]=='seoul-gangnam'] for t,L in R.items()}; print('Gangnam check',{t[-12:]:P(v[0][0]) for t,v in G.items() if v and t in('places-dining','places-cafes','places-dining-korean','services-health-dental','services-pets-vets','services-beauty-nails')})
