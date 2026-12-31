import pandas as pd,numpy as np,pickle,sys
X='seoul/x/'; q=pd.read_pickle(X+'surv.pkl')
# next year's closings after a fall in sales
a=q[q.y==2024][['d','k','rg','n']].merge(q[q.y==2025][['d','k','c','e','n']],on=['d','k'],suffixes=('','2'))
a['b']=pd.cut(a.rg,[0,.6,.8,.9,1,1.1,1.25,1.5,5]); t=a.groupby('b',observed=True).agg(c=('c','sum'),e=('e','sum'));t['ratio']=t.c/t.e;t['se']=np.sqrt(t.c)/t.e;print('closings in 2025 after the change 2023-24\n',t.round(3))
# how unequal is business per shop between neighbourhoods (visits per shop): lower bound for what a shop can handle
sys.path.insert(0,'seoul'); from fit import M
rd=lambda f:pd.read_csv(X+f,encoding='cp949'); K=['행정동_코드','서비스_업종_코드_명']
s=rd('sales_dong_2025.csv').groupby(K)['당월_매출_건수'].mean(); n=rd('stores_dong_2025.csv').groupby(K)['유사_업종_점포_수'].mean()
j=pd.concat([s,n],axis=1).dropna(); j.columns=['v','n']; j=j[j.n>=10]; j['p']=j.v/j.n/13; rows=[]
for k,g in j.reset_index().groupby('서비스_업종_코드_명'):
    if k in M and len(g)>40:
        o=np.sort(g.p.values); w=np.average(g.p,weights=g.n); rows.append((k,len(g),w,np.quantile(o,.5),np.quantile(o,.9)/w,np.quantile(o,.95)/w,np.quantile(o,.99)/w))
r=pd.DataFrame(rows,columns=['k','dongs','mean_visits_week','median','p90/mean','p95/mean','p99/mean']); print(r.round(2).to_string()); r.to_csv(X+'cap.csv',index=False)
