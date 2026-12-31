# is business PER SHOP higher where the model says so? (test of "best corner"). run: .venv/bin/python seoul/corner.py
import sys,json; sys.path.insert(0,'seoul')
from cv import *
from scipy.stats import spearmanr
rows=[]
for k in M:
    s=shops(k); a,b=field(s); di=s.di.values; n=np.bincount(di,minlength=len(D)); r=[k]
    for t in ['n','won']:
        o=S[S.k==k].set_index('c').reindex(D.index)[t].values; ok=~np.isnan(o)&(n>=8); y=o[ok]/n[ok]
        for p in ([1.5,1.,0.],[1.5,3.,0.],[1.,3.,0.,.4]):
            v=np.bincount(di,weights=model(p,a,b),minlength=len(D))[ok]/n[ok]; r.append(spearmanr(v,y)[0])
            if p==[1.5,3.,0.]: q=v>=np.quantile(v,.8); r.append(np.average(y[q],weights=n[ok][q])/np.average(y,weights=n[ok]))
        if t=='n': r.append(int(ok.sum()))
        # plain rival: number of workers + residents per shop in the same neighbourhood; and simply all shops of any trade nearby
        c=np.bincount(sh.di.values,minlength=len(D))[ok]/D.a.values[ok]; r.append(spearmanr(c,y)[0])
    rows.append(r)
d=pd.DataFrame(rows,columns=['k','n:g(1.5,1)','n:g(1.5,3)','n:lift top fifth','n:dens','dongs','n:busy streets','w:g(1.5,1)','w:g(1.5,3)','w:lift top fifth','w:dens','w:busy streets'])
print(d.round(2).to_string()); print(d.drop(columns='k').median().round(2)); d.round(3).to_json('seoul/x/corner.json',orient='records',force_ascii=False)
