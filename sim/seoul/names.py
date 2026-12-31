# how long is the list really? weeks (4) x surfaces (6) as repeated samples of the same question. run: .venv/bin/python -I seoul/names.py
import json,glob,collections,numpy as np,os,sys
R=collections.defaultdict(list); W=sys.argv[1] if len(sys.argv)>1 else max(glob.glob('../cache/w20*'))
for f in glob.glob(W+'/*/*.json'):
    d=json.load(open(f)); t=os.path.basename(f)[:-5]; r=os.path.basename(os.path.dirname(f)); now=set(); per=[]
    for x in d.get('responses',[]):
        e={y['id'] for y in x['entities'] if y.get('role','answer')=='answer'}; now|=e; per.append(len(e))
    inc=collections.Counter(); wk=0; tr={}
    for c in (d.get('cells_4w') or {}).get('cells',[]): inc[c['entity_id']]+=c['mentions']; tr[c['model_id']]=max(tr.get(c['model_id'],0),c['trials'])
    seen={k for k,v in inc.items() if v>0}; T=sum(tr.values()); f1=sum(v==1 for v in inc.values()); f2=sum(v==2 for v in inc.values())
    if not now or T<8: continue
    chao=len(seen)+(T-1)/T*(f1*(f1-1)/(2*(f2+1))) # Chao2, bias corrected: a LOWER bound for the names that repeated asking would bring up
    R[t].append((r,len(now),np.mean(per),len(seen|now),chao,T))
json.dump({t:v for t,v in R.items()},open('seoul/x/names.json','w'))
print('trade, districts | names in one answer | six surfaces, one week | 4 weeks | Chao lower bound | x one week: 4 weeks, Chao')
A=[]
for t,v in sorted(R.items(),key=lambda x:-len(x[1])):
    a=np.array([x[1:] for x in v],float); A+=[(x[3]/x[1],x[4]/x[1]) for x in v]
    if len(v)>=5: print(f'{t:36s}{len(v):3d} | {np.median(a[:,1]):4.1f} | {np.median(a[:,0]):4.0f} | {np.median(a[:,2]):4.0f} | {np.median(a[:,3]):4.0f} | {np.median(a[:,2]/a[:,0]):.1f}  {np.median(a[:,3]/a[:,0]):.1f}')
A=np.array(A); print('all',len(A),'4 weeks x',np.percentile(A[:,0],[10,50,90]).round(2),'Chao x',np.percentile(A[:,1],[10,50,90]).round(2))
json.dump(dict(week=os.path.basename(W)[1:],pairs=len(A),four=round(float(np.median(A[:,0])),2),chao=round(float(np.median(A[:,1])),2)),open('seoul/x/repeat.json','w')) # medians over district x trade, for the method page
