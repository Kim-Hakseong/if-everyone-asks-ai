# one setting for ALL trades (no refitting per trade), chosen on training districts, scored on held-out districts. run: .venv/bin/python seoul/grid.py
import sys,json,numpy as np,itertools; sys.path.insert(0,'seoul')
from cv import *
L=[1.,1.5,2.];WW=[.3,1.,3.,5.];DL=[0.,.2,.4]; combos=list(itertools.product(L,WW,DL)); trades=list(M); rows={}
for t in ['n','won']:
    E=np.zeros((len(trades),5,len(combos)+2)); Y=np.zeros((len(trades),5)); B=np.zeros_like(E); LE=[[[] for _ in range(5)] for _ in trades]; preds={}
    for q,k in enumerate(trades):
        s=shops(k); a,b=field(s); di=s.di.values; o=S[S.k==k].set_index('c').reindex(D.index)[t].values; ok=~np.isnan(o)
        pr=lambda v:np.bincount(di,weights=v,minlength=len(D))
        V=[pr(np.ones(len(s))),pr(nearest(s))]+[pr(model([l,w,0.,d],a,b)) for l,w,d in combos]
        for i,v in enumerate(V):
            for f in range(5):
                tr=ok&(fd!=f);te=ok&(fd==f); p=v[te]*o[tr].sum()/v[tr].sum(); E[q,f,i]=np.abs(p-o[te]).sum(); B[q,f,i]=(p-o[te]).sum(); Y[q,f]=o[te].sum()
        preds[k]=(V,o,ok)
    # choose on the other four folds
    out=[]; choice=[]
    for f in range(5):
        tr=[g for g in range(5) if g!=f]; w=(E[:,tr].sum(1)/Y[:,tr].sum(1)[:,None]).mean(0); i=2+int(np.argmin(w[2:])); choice.append(combos[i-2]); j=2+min((c for c in range(len(combos)) if combos[c][2]==0),key=lambda c:w[c+2]); out.append((i,j))
    T=Y.sum(1); wa=lambda sel:np.array([sum(E[q,f,sel(f)] for f in range(5))/T[q] for q in range(len(trades))])
    eq,ne,ga,gn=wa(lambda f:0),wa(lambda f:1),wa(lambda f:out[f][0]),wa(lambda f:out[f][1]); bi=np.array([[B[q,f,out[f][1]]/Y[q,f] for f in range(5)] for q in range(len(trades))])
    print(t,'chosen with density term',choice,'| without',[combos[j-2] for _,j in out]); print(f'mean WAPE equal {eq.mean():.3f} nearest {ne.mean():.3f} gravity {gn.mean():.3f} gravity+density {ga.mean():.3f}; gravity better than equal in {(gn<eq).sum()}/{len(eq)}, with density {(ga<eq).sum()}; default (1.5,1,0) {wa(lambda f:2+combos.index((1.5,1.,0.))).mean():.3f} (1.5,3,0) {wa(lambda f:2+combos.index((1.5,3.,0.))).mean():.3f}')
    print('bias of whole held-out groups of districts, 10/50/90 %',np.percentile(bi,[10,50,90]).round(2))
    rows[t]=[dict(k=k,equal=round(eq[i],3),nearest=round(ne[i],3),gravity=round(gn[i],3),density=round(ga[i],3),biasMax=round(float(np.abs(bi[i]).max()),2)) for i,k in enumerate(trades)]
json.dump(rows,open('seoul/x/grid.json','w'))
