# Of the answers read for a week: how many list a page of genrank.com among their grounds, by surface and by trade. Counts only.
# run: ../data/.venv/bin/python -I seoul/cited.py [../cache/wYYYY-MM-DD]     -> seoul/x/cited.json (make-full.mjs puts it into full.json)
import json,glob,collections,os,sys
W=sys.argv[1] if len(sys.argv)>1 else max(glob.glob('../cache/w20*'))
def cites(r): return any((c.get('domain') or '')=='genrank.com' or (c.get('domain') or '').endswith('.genrank.com') for c in r.get('citations') or [])
Q=0; S=collections.defaultdict(lambda:[0,0]); T=collections.defaultdict(lambda:[0,0])
for f in glob.glob(W+'/*/*.json'):
    Q+=1; t=os.path.basename(f)[:-5]
    for r in json.load(open(f)).get('responses',[]):
        if not r.get('citations'): continue
        m=r['model_id']; hit=cites(r); S[m][0]+=1; S[m][1]+=hit
        if 'naver-ai-overview' in m: T[t][0]+=1; T[t][1]+=hit
brief=next(m for m in S if 'naver-ai-overview' in m); tab=next((m for m in S if 'naver-ai-mode' in m),None)
pick=lambda t: dict(answers=T[t][0],cited=T[t][1]) if t in T else None
json.dump(dict(week=os.path.basename(W)[1:],questions=Q,briefing=dict(answers=S[brief][0],cited=S[brief][1]),tab=S[tab][1] if tab else 0,
  others=max([v[1] for m,v in S.items() if m not in(brief,tab)]+[0]),dining=pick('places-dining'),orthopedics=pick('services-health-orthopedics'),ophthalmology=pick('services-health-ophthalmology'),oriental=pick('services-health-oriental')),open('seoul/x/cited.json','w'))
