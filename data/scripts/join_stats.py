"""join quality per trade and district -> tmp/join.json, printed table"""
import json,glob,collections,sys
sys.path.insert(0,'scripts'); import trades as T
W=sys.argv[1]; C=['services-health-dental','services-health-dermatology','services-health-orthopedics','services-health-oriental','places-cafes','services-health-ent','services-health-pediatrics','places-dining','services-beauty-hair']
A=collections.defaultdict(collections.Counter); D=collections.defaultdict(collections.Counter); why=collections.Counter(); wc=collections.Counter()
for f in sorted(glob.glob(f'tmp/match/{W}/*.json')):
    d=f.split('/')[-1][:-5]
    for t,x in json.load(open(f)).items():
        a=A[t]; a['q']+=1
        for e in x['ent']:
            w=e['why'] or 'matched'; why[w]+=1
            if t in C: wc[w]+=1
            if w=='not_a_shop': continue
            v=len(e['m']); a['n']+=1; a['v']+=v; a[w]+=1; a['v_'+w]+=v
            if v>=2: a['n2']+=1; a['m2']+=w=='matched'
            if t in C: D[d]['n']+=1; D[d]['v']+=v; D[d]['m']+=w=='matched'; D[d]['vm']+=v*(w=='matched'); D[d]['real']+=w in('matched','outside','far','several')
out={}
for t,a in A.items():
    m=a['v_matched']/a['v']; r=dict(districts=a['q'],names=a['n'],matched=a['matched'],share_names=round(a['matched']/a['n'],3),share_votes=round(m,3),outside=a['outside']+a['far'],several=a['several'],not_found=a['not_found']+a['unsure']+a['other_trade']+a['chain_elsewhere'],closed=a['closed'],two_plus=round(a['m2']/max(1,a['n2']),3))
    cov=next(x for x in T.T if x[0]==t)[3]; r['use']='no' if m<.6 or cov.startswith(('none','poor','name keyword, very')) else 'yes' if m>=.8 else 'care'
    if a['n']<90 and r['use']!='no': r['use']+=', few names yet'
    out[t]=r
json.dump(dict(week=W,trades=out,common={d:dict(names=x['n'],share_names=round(x['m']/x['n'],3),share_votes=round(x['vm']/x['v'],3)) for d,x in D.items()}),open('tmp/join.json','w'),ensure_ascii=False)
n=sum(why.values()); print('ALL',n,{k:f'{v} {v/n:.1%}' for k,v in why.most_common()}); n=sum(wc.values()); print('9 COMMON TRADES',n,{k:f'{v} {v/n:.1%}' for k,v in wc.most_common()})
for t,r in sorted(out.items(),key=lambda z:-z[1]['share_votes']): print(f"{r['use']:4} {t:36} q{r['districts']:3} names {r['names']:5} matched {r['share_names']:.0%} votes {r['share_votes']:.0%} 2+ {r['two_plus']:.0%} outside {r['outside']} several {r['several']} nf {r['not_found']} closed {r['closed']}")
s=sorted((x['m']/x['n'],d) for d,x in D.items()); print('same 9 trades by district: lowest',[(d,round(v,2)) for v,d in s[:6]],'highest',[(d,round(v,2)) for v,d in s[-4:]]); print({d:(round(x['m']/x['n'],2),round(x['vm']/x['v'],2)) for d,x in D.items() if d in('seoul-gangnam','seoul-mapo','seoul-nowon','gangneung','mokpo')})
