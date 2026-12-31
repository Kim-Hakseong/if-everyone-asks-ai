# closing rate against sales per shop, neighbourhood x trade, Seoul 2023-2025. run: .venv/bin/python -I seoul/survival.py
import pandas as pd,numpy as np,json
X='seoul/x/'; rd=lambda f:pd.read_csv(X+f,encoding='cp949')
K=['행정동_코드','서비스_업종_코드_명']
st=pd.concat([rd(f'stores_dong_{y}.csv') for y in (2023,2024,2025)]); sa=pd.concat([rd(f'sales_dong_{y}.csv') for y in (2023,2024,2025)])
st['y']=st['기준_년분기_코드']//10; sa['y']=sa['기준_년분기_코드']//10
a=st.groupby(K+['y']).agg(n=('유사_업종_점포_수','mean'),n0=('점포_수','mean'),o=('개업_점포_수','sum'),c=('폐업_점포_수','sum')).reset_index()
b=sa.groupby(K+['y']).agg(w=('당월_매출_금액','sum'),q=('당월_매출_금액','size')).reset_index(); b=b[b.q==4]
d=a.merge(b,on=K+['y'],how='left'); d.columns=['d','k','y','n','n0','o','c','w','q']
city=d[d.n>0].groupby(['k','y']).agg(n=('n','sum'),c=('c','sum'),o=('o','sum')).reset_index(); city['close']=city.c/city.n; city['open']=city.o/city.n
piv=city.pivot(index='k',columns='y',values='close'); print(piv.round(3).to_string()); piv.to_csv(X+'close_by_trade.csv'); city.pivot(index='k',columns='y',values='open').to_csv(X+'open_by_trade.csv')
p=d.dropna(subset=['w']); p=p[p.n>=10].copy(); p['s']=p.w/p.n
# (a) change: sales per shop y vs y-1, closings in y  (b) level: relative to trade mean in y-1, closings in y
q=p.merge(p[['d','k','y','s','n']].assign(y=lambda t:t.y+1).rename(columns=dict(s='s1',n='n1')),on=['d','k','y']); q['g']=q.s/q.s1
m=q.groupby(['k','y']).apply(lambda t:pd.Series(dict(mg=np.average(t.g.clip(0,3),weights=t.n),ms=np.average(t.s1,weights=t.n),h=t.c.sum()/t.n.sum())),include_groups=False).reset_index(); q=q.merge(m,on=['k','y'])
q['rg']=q.g/q.mg; q['rs']=q.s1/q.ms; q['e']=q.h*q.n
def table(col,bins):
    q['b']=pd.cut(q[col],bins); t=q.groupby('b',observed=True).agg(cells=('n','size'),shops=('n','sum'),c=('c','sum'),e=('e','sum')); t['ratio']=t.c/t.e; t['se']=np.sqrt(t.c)/t.e; return t.round(3)
print('closings relative to trade average, by relative change of sales per shop\n',table('rg',[0,.5,.6,.7,.8,.9,1,1.1,1.25,1.5,5]).to_string())
print('by level of sales per shop the year before\n',table('rs',[0,.25,.5,.75,1,1.5,2,4,50]).to_string())
T=table('rg',[0,.5,.6,.7,.8,.9,1,1.1,1.25,1.5,5]); L=table('rs',[0,.25,.5,.75,1,1.5,2,4,50])
json.dump(dict(change=[[str(i)]+list(map(float,r)) for i,r in zip(T.index,T.values)],level=[[str(i)]+list(map(float,r)) for i,r in zip(L.index,L.values)]),open(X+'survival.json','w'))
q.to_pickle(X+'surv.pkl')
